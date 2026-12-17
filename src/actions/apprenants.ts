"use server";

import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { verifierAnneeModifiable } from "@/lib/annee-scolaire";
import { enregistrerLog } from "@/lib/audit";
import { exigerPermissionServeur } from "@/lib/auth-server";
import { formaterClasseSpecialite } from "@/lib/constants";
import {
  extraireAnneeCodeApprenant,
  genererProchainCodeApprenant,
} from "@/lib/id-generator";
import { classeVersLibelle, libelleVersClasse, NON_SUPPRIME, prisma } from "@/lib/prisma";
import { apprenantFormSchema, tuteurSchema } from "@/lib/validators/apprenants";
import type { ResultatAction } from "./pedagogie";

function erreurInconnue(err: unknown): string {
  return err instanceof Error ? err.message : "Une erreur inattendue est survenue.";
}

function parseDateIsoUtc(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y!, m! - 1, d!));
}

// ============================================================================
// TUTEURS
// ============================================================================

export async function enregistrerTuteurAction(donnees: unknown): Promise<ResultatAction> {
  try {
    const user = await exigerPermissionServeur("metier:ecrire");
    const parsed = tuteurSchema.safeParse(donnees);
    if (!parsed.success) {
      return { ok: false, erreur: parsed.error.issues[0]?.message ?? "Données invalides." };
    }

    const { id, nom, prenom, lieuResidence, telephone } = parsed.data;
    const nomNormalise = nom.toUpperCase();

    if (id) {
      const existant = await prisma.tuteur.findFirst({ where: { id, ...NON_SUPPRIME } });
      if (!existant) return { ok: false, erreur: "Tuteur introuvable." };

      await prisma.tuteur.update({
        where: { id },
        data: { nom: nomNormalise, prenom, lieuResidence, telephone },
      });
      await enregistrerLog({
        utilisateurId: user.id,
        message: `Modification du tuteur « ${nomNormalise} ${prenom} »`,
        api: "enregistrerTuteurAction",
      });
      revalidatePath("/tuteurs");
      revalidatePath("/apprenants");
      return { ok: true, message: "Tuteur mis à jour." };
    }

    await prisma.tuteur.create({
      data: { nom: nomNormalise, prenom, lieuResidence, telephone },
    });
    await enregistrerLog({
      utilisateurId: user.id,
      message: `Création du tuteur « ${nomNormalise} ${prenom} »`,
      api: "enregistrerTuteurAction",
    });
    revalidatePath("/tuteurs");
    revalidatePath("/apprenants");
    return { ok: true, message: "Tuteur créé." };
  } catch (err) {
    return { ok: false, erreur: erreurInconnue(err) };
  }
}

export async function supprimerTuteurAction(id: string): Promise<ResultatAction> {
  try {
    const user = await exigerPermissionServeur("metier:supprimer");
    const tuteur = await prisma.tuteur.findFirst({ where: { id, ...NON_SUPPRIME } });
    if (!tuteur) return { ok: false, erreur: "Tuteur introuvable." };

    const nbApprenants = await prisma.apprenant.count({
      where: { tuteurId: id, ...NON_SUPPRIME },
    });
    if (nbApprenants > 0) {
      return {
        ok: false,
        erreur: `Impossible de supprimer ce tuteur : ${nbApprenants} apprenant(s) actif(s) y sont rattachés.`,
      };
    }

    await prisma.tuteur.update({
      where: { id },
      data: {
        deletedAt: new Date(),
        deletedBy: user.id,
        lotSuppressionId: crypto.randomUUID(),
      },
    });
    await enregistrerLog({
      utilisateurId: user.id,
      message: `Mise à la corbeille du tuteur « ${tuteur.nom} ${tuteur.prenom} »`,
      api: "supprimerTuteurAction",
    });
    revalidatePath("/tuteurs");
    return { ok: true, message: "Tuteur déplacé dans la corbeille." };
  } catch (err) {
    return { ok: false, erreur: erreurInconnue(err) };
  }
}

// ============================================================================
// APPRENANTS
// ============================================================================

export async function enregistrerApprenantAction(
  donnees: unknown,
): Promise<ResultatAction & { apprenantId?: string }> {
  try {
    const user = await exigerPermissionServeur("metier:ecrire");
    const parsed = apprenantFormSchema.safeParse(donnees);
    if (!parsed.success) {
      return { ok: false, erreur: parsed.error.issues[0]?.message ?? "Données invalides." };
    }

    const d = parsed.data;
    await verifierAnneeModifiable(d.anneeScolaireId, user.role);

    if (d.matriculeScolaire) {
      const matriculeExistant = await prisma.apprenant.findFirst({
        where: {
          matriculeScolaire: { equals: d.matriculeScolaire, mode: "insensitive" },
          anneeScolaireId: d.anneeScolaireId,
          ...NON_SUPPRIME,
          ...(d.id ? { NOT: { id: d.id } } : {}),
        },
        select: { id: true, nom: true, prenom: true },
      });
      if (matriculeExistant) {
        return {
          ok: false,
          erreur: `Le matricule scolaire « ${d.matriculeScolaire} » est déjà attribué à ${matriculeExistant.nom} ${matriculeExistant.prenom} (${matriculeExistant.id}).`,
        };
      }
    }

    if (d.modeTuteur === "EXISTANT" && d.tuteurId) {
      const tuteurExiste = await prisma.tuteur.findFirst({
        where: { id: d.tuteurId, ...NON_SUPPRIME },
      });
      if (!tuteurExiste) {
        return { ok: false, erreur: "Le tuteur sélectionné est introuvable." };
      }
    }

    const nomNormalise = d.nom.toUpperCase();
    const dateNaiss = parseDateIsoUtc(d.dateNaissance);
    const classePrisma = libelleVersClasse(d.classe);
    const detailsMaladieFinal = d.malade ? d.detailsMaladie : null;
    const maintenant = new Date();

    if (d.id) {
      const existant = await prisma.apprenant.findFirst({
        where: { id: d.id, ...NON_SUPPRIME },
      });
      if (!existant) return { ok: false, erreur: "Apprenant introuvable." };

      await prisma.$transaction(async (tx) => {
        let tuteurIdFinal = d.modeTuteur === "AUCUN" ? null : d.tuteurId;

        if (d.modeTuteur === "NOUVEAU" && d.nouveauTuteur) {
          const nouveauT = await tx.tuteur.create({
            data: {
              nom: d.nouveauTuteur.nom.toUpperCase(),
              prenom: d.nouveauTuteur.prenom,
              lieuResidence: d.nouveauTuteur.lieuResidence,
              telephone: d.nouveauTuteur.telephone,
            },
          });
          tuteurIdFinal = nouveauT.id;
        }

        await tx.apprenant.update({
          where: { id: existant.id },
          data: {
            nom: nomNormalise,
            prenom: d.prenom,
            sexe: d.sexe,
            etablissement: d.etablissement,
            dateNaissance: dateNaiss,
            classe: classePrisma,
            specialite: d.specialite,
            matriculeScolaire: d.matriculeScolaire,
            malade: d.malade,
            detailsMaladie: detailsMaladieFinal,
            lieuResidence: d.lieuResidence,
            tuteurId: tuteurIdFinal,
            statut: d.statut,
            aBadge: d.aBadge,
          },
        });

        const classeChangee = existant.classe !== classePrisma;
        const specialiteChangee = (existant.specialite ?? null) !== d.specialite;
        const statutChange = existant.statut !== d.statut;
        if (classeChangee || specialiteChangee || statutChange) {
          const ancienLib = formaterClasseSpecialite(
            classeVersLibelle(existant.classe),
            existant.specialite,
          );
          const nouveauLib = formaterClasseSpecialite(d.classe, d.specialite);
          await tx.historiqueApprenant.create({
            data: {
              apprenantId: existant.id,
              anneeScolaireId: existant.anneeScolaireId,
              classe: classePrisma,
              specialite: d.specialite,
              statut: d.statut,
              dateEffet: maintenant,
              motif:
                d.motifChangement ??
                [
                  classeChangee || specialiteChangee
                    ? `Classe / spécialité : ${ancienLib} → ${nouveauLib}`
                    : null,
                  statutChange ? `Statut : ${existant.statut} → ${d.statut}` : null,
                ]
                  .filter(Boolean)
                  .join(" ; "),
              createdBy: user.id,
            },
          });
        }
      });

      // Ne jamais enregistrer les détails médicaux dans les logs
      const badgeModifie = existant.aBadge !== d.aBadge;
      await enregistrerLog({
        utilisateurId: user.id,
        message: `Modification de l'apprenant #${existant.id} (${nomNormalise} ${d.prenom})${
          badgeModifie ? ` — aBadge = ${d.aBadge ? "oui" : "non"}` : ""
        }`,
        api: "enregistrerApprenantAction",
      });
      revalidatePath("/apprenants");
      revalidatePath("/apprenants/badges");
      revalidatePath(`/apprenants/${existant.id}`);
      revalidatePath("/tuteurs");
      revalidatePath("/");
      return { ok: true, message: "Fiche apprenant mise à jour.", apprenantId: existant.id };
    }

    const anneeObj = await prisma.anneeScolaire.findUnique({
      where: { id: d.anneeScolaireId },
      select: { libelle: true, dateDebut: true, dateFin: true },
    });
    const anneeCode = anneeObj
      ? extraireAnneeCodeApprenant(anneeObj)
      : maintenant.getUTCFullYear();

    const creeId = await prisma.$transaction(async (tx) => {
      let tuteurIdFinal = d.modeTuteur === "AUCUN" ? null : d.tuteurId;

      if (d.modeTuteur === "NOUVEAU" && d.nouveauTuteur) {
        const nouveauT = await tx.tuteur.create({
          data: {
            nom: d.nouveauTuteur.nom.toUpperCase(),
            prenom: d.nouveauTuteur.prenom,
            lieuResidence: d.nouveauTuteur.lieuResidence,
            telephone: d.nouveauTuteur.telephone,
          },
        });
        tuteurIdFinal = nouveauT.id;
      }

      const codeId = await genererProchainCodeApprenant(tx, anneeCode);

      const app = await tx.apprenant.create({
        data: {
          id: codeId,
          nom: nomNormalise,
          prenom: d.prenom,
          sexe: d.sexe,
          etablissement: d.etablissement,
          dateNaissance: dateNaiss,
          classe: classePrisma,
          specialite: d.specialite,
          matriculeScolaire: d.matriculeScolaire,
          malade: d.malade,
          detailsMaladie: detailsMaladieFinal,
          lieuResidence: d.lieuResidence,
          tuteurId: tuteurIdFinal,
          statut: d.statut,
          aBadge: d.aBadge,
          dateEnregistrement: maintenant,
          anneeScolaireId: d.anneeScolaireId,
        },
      });

      await tx.historiqueApprenant.create({
        data: {
          apprenantId: app.id,
          anneeScolaireId: d.anneeScolaireId,
          classe: classePrisma,
          specialite: d.specialite,
          statut: d.statut,
          dateEffet: maintenant,
          motif: "Inscription initiale",
          createdBy: user.id,
        },
      });

      return app.id;
    });

    await enregistrerLog({
      utilisateurId: user.id,
      message: `Inscription de l'apprenant #${creeId} (${nomNormalise} ${d.prenom}, ${formaterClasseSpecialite(d.classe, d.specialite)})`,
      api: "enregistrerApprenantAction",
    });
    revalidatePath("/apprenants");
    revalidatePath("/tuteurs");
    revalidatePath("/");
    return {
      ok: true,
      message: `Apprenant inscrit avec le code ${creeId}.`,
      apprenantId: creeId,
    };
  } catch (err) {
    return { ok: false, erreur: erreurInconnue(err) };
  }
}

export async function supprimerApprenantAction(id: string): Promise<ResultatAction> {
  try {
    const user = await exigerPermissionServeur("metier:supprimer");
    const app = await prisma.apprenant.findFirst({ where: { id, ...NON_SUPPRIME } });
    if (!app) return { ok: false, erreur: "Apprenant introuvable." };

    await verifierAnneeModifiable(app.anneeScolaireId, user.role);

    const maintenant = new Date();
    const lot = crypto.randomUUID();

    await prisma.$transaction([
      prisma.presence.updateMany({
        where: { apprenantId: id, ...NON_SUPPRIME },
        data: { deletedAt: maintenant, deletedBy: user.id, lotSuppressionId: lot },
      }),
      prisma.note.updateMany({
        where: { apprenantId: id, ...NON_SUPPRIME },
        data: { deletedAt: maintenant, deletedBy: user.id, lotSuppressionId: lot },
      }),
      prisma.apprenant.update({
        where: { id },
        data: { deletedAt: maintenant, deletedBy: user.id, lotSuppressionId: lot },
      }),
    ]);

    await enregistrerLog({
      utilisateurId: user.id,
      message: `Mise à la corbeille de l'apprenant #${app.id} (${app.nom} ${app.prenom})`,
      api: "supprimerApprenantAction",
    });
    revalidatePath("/apprenants");
    revalidatePath("/tuteurs");
    revalidatePath("/");
    return {
      ok: true,
      message: "Apprenant (ainsi que ses présences et notes) déplacé dans la corbeille.",
    };
  } catch (err) {
    return { ok: false, erreur: erreurInconnue(err) };
  }
}
