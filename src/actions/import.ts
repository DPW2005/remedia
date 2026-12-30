"use server";

import { revalidatePath } from "next/cache";
import { StatutApprenant } from "@prisma/client";
import { getAnneeScolaireCourante, verifierAnneeModifiable } from "@/lib/annee-scolaire";
import { enregistrerLog } from "@/lib/audit";
import { exigerPermissionServeur } from "@/lib/auth-server";
import {
  formaterClasseSpecialite,
  resoudreClasseEffectiveApprenant,
} from "@/lib/constants";
import { genererProchainCodeApprenant } from "@/lib/id-generator";
import { classeVersLibelle, libelleVersClasse, NON_SUPPRIME, prisma } from "@/lib/prisma";
import {
  lireLignesFeuilleExcel,
  validerLignesApprenants,
  validerLignesNotes,
  validerLignesTuteurs,
  type ApercuImportResult,
  type TypeImportExcel,
} from "@/lib/services/import.service";
import { formatDateIsoUtc, parseDateIsoUtc } from "@/lib/services/seances.service";

export interface ResultatImportAction {
  ok: boolean;
  erreur?: string;
  message?: string;
  apercu?: ApercuImportResult;
}

async function construireApercuDepuisFichier(
  buffer: Buffer,
  type: TypeImportExcel,
  anneeScolaireId: string,
): Promise<ApercuImportResult> {
  if (type === "TUTEURS") {
    const lignes = await lireLignesFeuilleExcel(buffer, "Tuteurs");
    const existants = await prisma.tuteur.findMany({
      where: NON_SUPPRIME,
      select: { nom: true, prenom: true, telephone: true },
    });
    const cles = new Set(
      existants.map(
        (t) => `${t.nom.toUpperCase()}::${t.prenom.toUpperCase()}::${t.telephone}`,
      ),
    );
    return validerLignesTuteurs(lignes, cles);
  }

  if (type === "APPRENANTS") {
    const lignes = await lireLignesFeuilleExcel(buffer, "Apprenants");
    const existants = await prisma.apprenant.findMany({
      where: { ...NON_SUPPRIME, anneeScolaireId },
      select: {
        nom: true,
        prenom: true,
        dateNaissance: true,
        matriculeScolaire: true,
      },
    });
    const identites = new Set(
      existants.map(
        (a) =>
          `${a.nom.toUpperCase()}::${a.prenom.toUpperCase()}::${formatDateIsoUtc(a.dateNaissance)}`,
      ),
    );
    const matricules = new Set(
      existants
        .map((a) => a.matriculeScolaire?.trim().toUpperCase())
        .filter((m): m is string => Boolean(m)),
    );
    return validerLignesApprenants(lignes, { identites, matricules });
  }

  // NOTES
  const lignes = await lireLignesFeuilleExcel(buffer, "Notes");
  const [apprenants, evaluations] = await Promise.all([
    prisma.apprenant.findMany({
      where: { ...NON_SUPPRIME, anneeScolaireId },
      select: { id: true },
    }),
    prisma.evaluation.findMany({
      where: {
        ...NON_SUPPRIME,
        examen: { ...NON_SUPPRIME, anneeScolaireId },
      },
      include: {
        examen: { select: { nom: true } },
        coursPlanifie: { include: { matiere: true } },
      },
    }),
  ]);

  const apprenantsIds = new Set(apprenants.map((a) => a.id));
  const evaluationsParCle = new Map<string, string>();
  for (const ev of evaluations) {
    const clBase = classeVersLibelle(ev.coursPlanifie.matiere.classe);
    const spec = ev.coursPlanifie.matiere.specialite;
    const prefixe = `${ev.examen.nom.trim().toUpperCase()}::${ev.coursPlanifie.matiere.nom.trim().toUpperCase()}::`;
    evaluationsParCle.set(
      `${prefixe}${formaterClasseSpecialite(clBase, spec).toUpperCase()}`,
      ev.id,
    );
    evaluationsParCle.set(
      `${prefixe}${resoudreClasseEffectiveApprenant(clBase, spec).toUpperCase()}`,
      ev.id,
    );
  }

  return validerLignesNotes(lignes, { apprenantsIds, evaluationsParCle });
}

export async function previsualiserImportExcelAction(
  formData: FormData,
): Promise<ResultatImportAction> {
  try {
    await exigerPermissionServeur("admin:import:executer");
    const annee = await getAnneeScolaireCourante();
    if (!annee) return { ok: false, erreur: "Aucune année scolaire active." };

    const type = String(formData.get("type") ?? "") as TypeImportExcel;
    if (!["APPRENANTS", "TUTEURS", "NOTES"].includes(type)) {
      return { ok: false, erreur: "Type d'import invalide." };
    }

    const fichier = formData.get("fichier");
    if (!(fichier instanceof File) || fichier.size === 0) {
      return { ok: false, erreur: "Veuillez sélectionner un fichier Excel (.xlsx)." };
    }
    if (fichier.size > 5 * 1024 * 1024) {
      return { ok: false, erreur: "Le fichier ne doit pas dépasser 5 Mo." };
    }

    const buffer = Buffer.from(await fichier.arrayBuffer());
    const apercu = await construireApercuDepuisFichier(buffer, type, annee.id);
    return { ok: true, apercu };
  } catch (err) {
    return {
      ok: false,
      erreur: err instanceof Error ? err.message : "Lecture du fichier Excel impossible.",
    };
  }
}

export async function executerImportExcelAction(
  formData: FormData,
): Promise<ResultatImportAction> {
  try {
    const admin = await exigerPermissionServeur("admin:import:executer");
    const annee = await getAnneeScolaireCourante();
    if (!annee) return { ok: false, erreur: "Aucune année scolaire active." };
    await verifierAnneeModifiable(annee.id, admin.role);

    const type = String(formData.get("type") ?? "") as TypeImportExcel;
    const mode = String(formData.get("mode") ?? "TOUT_OU_RIEN");
    const fichier = formData.get("fichier");

    if (!["APPRENANTS", "TUTEURS", "NOTES"].includes(type)) {
      return { ok: false, erreur: "Type d'import invalide." };
    }
    if (!(fichier instanceof File) || fichier.size === 0) {
      return { ok: false, erreur: "Veuillez sélectionner un fichier Excel (.xlsx)." };
    }

    const buffer = Buffer.from(await fichier.arrayBuffer());
    const apercu = await construireApercuDepuisFichier(buffer, type, annee.id);

    if (
      mode === "TOUT_OU_RIEN" &&
      (apercu.erreurs.length > 0 || apercu.doublons.length > 0)
    ) {
      return {
        ok: false,
        erreur: `Import annulé (mode tout ou rien) : ${apercu.erreurs.length} erreur(s) et ${apercu.doublons.length} doublon(s) détecté(s).`,
        apercu,
      };
    }

    if (apercu.valides.length === 0) {
      return {
        ok: false,
        erreur: "Aucune ligne valide à importer.",
        apercu,
      };
    }

    const maintenant = new Date();

    await prisma.$transaction(async (tx) => {
      if (apercu.type === "TUTEURS") {
        for (const t of apercu.valides) {
          await tx.tuteur.create({
            data: {
              nom: t.nom,
              prenom: t.prenom,
              telephone: t.telephone,
              lieuResidence: t.lieuResidence,
            },
          });
        }
      } else if (apercu.type === "APPRENANTS") {
        for (const a of apercu.valides) {
          let tuteurId: string | null = null;
          if (a.tuteur) {
            const existantT = await tx.tuteur.findFirst({
              where: {
                nom: a.tuteur.nom,
                prenom: { equals: a.tuteur.prenom, mode: "insensitive" },
                telephone: a.tuteur.telephone,
                ...NON_SUPPRIME,
              },
            });
            if (existantT) {
              tuteurId = existantT.id;
            } else {
              const creeT = await tx.tuteur.create({
                data: {
                  nom: a.tuteur.nom,
                  prenom: a.tuteur.prenom,
                  telephone: a.tuteur.telephone,
                  lieuResidence: a.tuteur.lieuResidence,
                },
              });
              tuteurId = creeT.id;
            }
          }

          const classePrisma = libelleVersClasse(a.classe);
          const codeId = await genererProchainCodeApprenant(tx, {
            anneeScolaireId: annee.id,
            classe: classePrisma,
            specialite: a.specialite,
          });
          await tx.apprenant.create({
            data: {
              id: codeId,
              nom: a.nom,
              prenom: a.prenom,
              sexe: a.sexe,
              dateNaissance: parseDateIsoUtc(a.dateNaissanceIso),
              classe: classePrisma,
              specialite: a.specialite,
              etablissement: a.etablissement,
              matriculeScolaire: a.matriculeScolaire,
              lieuResidence: a.lieuResidence,
              aBadge: a.aBadge,
              malade: a.malade,
              detailsMaladie: a.detailsMaladie,
              tuteurId,
              statut: StatutApprenant.ACTIF,
              dateEnregistrement: maintenant,
              anneeScolaireId: annee.id,
            },
          });

          await tx.historiqueApprenant.create({
            data: {
              apprenantId: codeId,
              anneeScolaireId: annee.id,
              classe: classePrisma,
              specialite: a.specialite,
              statut: StatutApprenant.ACTIF,
              dateEffet: maintenant,
              motif: "Import en masse Excel",
              createdBy: admin.id,
            },
          });
        }
      } else if (apercu.type === "NOTES") {
        for (const n of apercu.valides) {
          await tx.note.upsert({
            where: {
              evaluationId_apprenantId: {
                evaluationId: n.evaluationId,
                apprenantId: n.apprenantId,
              },
            },
            update: {
              valeur: n.valeur,
              deletedAt: null,
              deletedBy: null,
              lotSuppressionId: null,
            },
            create: {
              evaluationId: n.evaluationId,
              apprenantId: n.apprenantId,
              valeur: n.valeur,
            },
          });
        }
      }
    });

    await enregistrerLog({
      utilisateurId: admin.id,
      message: `Import Excel (${type}) : ${apercu.valides.length} ligne(s) importée(s)`,
      api: "executerImportExcelAction",
    });

    revalidatePath("/", "layout");
    return {
      ok: true,
      message: `Import réussi : ${apercu.valides.length} ligne(s) enregistrée(s).`,
      apercu,
    };
  } catch (err) {
    return {
      ok: false,
      erreur: err instanceof Error ? err.message : "Échec lors de l'import Excel.",
    };
  }
}
