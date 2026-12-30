"use server";

import { revalidatePath } from "next/cache";
import { StatutAnneeScolaire, StatutApprenant } from "@prisma/client";
import { z } from "zod";
import { enregistrerLog } from "@/lib/audit";
import { exigerPermissionServeur } from "@/lib/auth-server";
import {
  CLASSES_LISTE,
  extraireClasseEtSpecialite,
  normaliserSpecialite,
} from "@/lib/constants";
import { genererProchainCodeApprenant } from "@/lib/id-generator";
import { libelleVersClasse, NON_SUPPRIME, prisma } from "@/lib/prisma";
import { parseDateIsoUtc } from "@/lib/services/seances.service";
import type { ResultatAction } from "./pedagogie";

const anneeSchema = z
  .object({
    id: z.string().optional(),
    libelle: z
      .string()
      .trim()
      .min(4, "Le libellé (ex. 2027-2028) est requis.")
      .max(30),
    dateDebut: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date de début invalide."),
    dateFin: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date de fin invalide."),
    cloturerEnCours: z.boolean().default(true),
  })
  .refine((v) => v.dateFin > v.dateDebut, {
    path: ["dateFin"],
    message: "La date de fin doit être postérieure à la date de début.",
  });

const passageAnneeSchema = z.object({
  anneeSourceId: z.string().min(1),
  anneeCibleId: z.string().min(1),
  reconduireCours: z.boolean().default(true),
  reconduireCreneaux: z.boolean().default(true),
  apprenants: z.array(
    z.object({
      apprenantId: z.string().min(1),
      nouvelleClasse: z.enum(CLASSES_LISTE),
      nouvelleSpecialite: z.string().trim().max(60).optional().nullable(),
    }),
  ),
});

function erreurInconnue(err: unknown): string {
  return err instanceof Error ? err.message : "Une erreur inattendue est survenue.";
}

export async function enregistrerAnneeScolaireAction(
  donnees: unknown,
): Promise<ResultatAction> {
  try {
    const admin = await exigerPermissionServeur("admin:annee_scolaire:gerer");
    const parsed = anneeSchema.safeParse(donnees);
    if (!parsed.success) {
      return { ok: false, erreur: parsed.error.issues[0]?.message ?? "Données invalides." };
    }

    const d = parsed.data;
    const dDebut = parseDateIsoUtc(d.dateDebut);
    const dFin = parseDateIsoUtc(d.dateFin);

    if (d.id) {
      await prisma.anneeScolaire.update({
        where: { id: d.id },
        data: { libelle: d.libelle, dateDebut: dDebut, dateFin: dFin },
      });
      await enregistrerLog({
        utilisateurId: admin.id,
        message: `Modification de l'année scolaire « ${d.libelle} »`,
        api: "enregistrerAnneeScolaireAction",
      });
      revalidatePath("/", "layout");
      return { ok: true, message: "Année scolaire mise à jour." };
    }

    const existante = await prisma.anneeScolaire.findUnique({
      where: { libelle: d.libelle },
    });
    if (existante) {
      return { ok: false, erreur: `L'année « ${d.libelle} » existe déjà.` };
    }

    await prisma.$transaction(async (tx) => {
      const enCours = await tx.anneeScolaire.findFirst({
        where: { statut: StatutAnneeScolaire.EN_COURS },
      });
      if (enCours) {
        if (!d.cloturerEnCours) {
          throw new Error(
            `L'année « ${enCours.libelle} » est toujours en cours. Clôturez-la d'abord.`,
          );
        }
        await tx.anneeScolaire.update({
          where: { id: enCours.id },
          data: { statut: StatutAnneeScolaire.CLOTUREE },
        });
      }

      await tx.anneeScolaire.create({
        data: {
          libelle: d.libelle,
          dateDebut: dDebut,
          dateFin: dFin,
          statut: StatutAnneeScolaire.EN_COURS,
        },
      });
    });

    await enregistrerLog({
      utilisateurId: admin.id,
      message: `Ouverture de la nouvelle année scolaire « ${d.libelle} »`,
      api: "enregistrerAnneeScolaireAction",
    });

    revalidatePath("/", "layout");
    return { ok: true, message: `Année scolaire ${d.libelle} ouverte.` };
  } catch (err) {
    return { ok: false, erreur: erreurInconnue(err) };
  }
}

export async function cloturerAnneeScolaireAction(id: string): Promise<ResultatAction> {
  try {
    const admin = await exigerPermissionServeur("admin:annee_scolaire:gerer");
    const annee = await prisma.anneeScolaire.findUnique({ where: { id } });
    if (!annee) return { ok: false, erreur: "Année scolaire introuvable." };
    if (annee.statut === StatutAnneeScolaire.CLOTUREE) {
      return { ok: false, erreur: "Cette année est déjà clôturée." };
    }

    await prisma.anneeScolaire.update({
      where: { id },
      data: { statut: StatutAnneeScolaire.CLOTUREE },
    });

    await enregistrerLog({
      utilisateurId: admin.id,
      message: `Clôture de l'année scolaire « ${annee.libelle} »`,
      api: "cloturerAnneeScolaireAction",
    });

    revalidatePath("/", "layout");
    return {
      ok: true,
      message: `Année ${annee.libelle} clôturée (données figées en lecture seule).`,
    };
  } catch (err) {
    return { ok: false, erreur: erreurInconnue(err) };
  }
}

export async function passageNouvelleAnneeAction(
  donnees: unknown,
): Promise<ResultatAction> {
  try {
    const admin = await exigerPermissionServeur("admin:annee_scolaire:gerer");
    const parsed = passageAnneeSchema.safeParse(donnees);
    if (!parsed.success) {
      return { ok: false, erreur: parsed.error.issues[0]?.message ?? "Données invalides." };
    }

    const { anneeSourceId, anneeCibleId, reconduireCours, reconduireCreneaux, apprenants } =
      parsed.data;

    if (anneeSourceId === anneeCibleId) {
      return { ok: false, erreur: "L'année source et l'année cible doivent être distinctes." };
    }

    const [source, cible] = await Promise.all([
      prisma.anneeScolaire.findUnique({ where: { id: anneeSourceId } }),
      prisma.anneeScolaire.findUnique({ where: { id: anneeCibleId } }),
    ]);

    if (!source || !cible) {
      return { ok: false, erreur: "Année source ou cible introuvable." };
    }
    if (cible.statut !== StatutAnneeScolaire.EN_COURS) {
      return { ok: false, erreur: "L'année cible doit être au statut EN_COURS." };
    }

    const maintenant = new Date();
    let nbAppReconduits = 0;
    let nbCoursReconduits = 0;

    await prisma.$transaction(async (tx) => {
      if (reconduireCours) {
        const matieresSource = await tx.matiere.findMany({
          where: { ...NON_SUPPRIME, anneeScolaireId: source.id },
          include: {
            coursPlanifies: {
              where: { ...NON_SUPPRIME, anneeScolaireId: source.id },
              include: { creneaux: { where: NON_SUPPRIME } },
            },
          },
        });

        for (const mat of matieresSource) {
          let matCible = await tx.matiere.findFirst({
            where: {
              nom: mat.nom,
              classe: mat.classe,
              specialite: mat.specialite,
              anneeScolaireId: cible.id,
              ...NON_SUPPRIME,
            },
          });

          if (!matCible) {
            matCible = await tx.matiere.create({
              data: {
                nom: mat.nom,
                departementId: mat.departementId,
                classe: mat.classe,
                specialite: mat.specialite,
                coefficient: mat.coefficient,
                anneeScolaireId: cible.id,
              },
            });
          }

          for (const cp of mat.coursPlanifies) {
            let cpCible = await tx.coursPlanifie.findFirst({
              where: {
                matiereId: matCible.id,
                anneeScolaireId: cible.id,
                ...NON_SUPPRIME,
              },
            });
            if (!cpCible) {
              cpCible = await tx.coursPlanifie.create({
                data: {
                  matiereId: matCible.id,
                  enseignantId: cp.enseignantId,
                  anneeScolaireId: cible.id,
                },
              });
              nbCoursReconduits += 1;

              if (reconduireCreneaux) {
                for (const cr of cp.creneaux) {
                  await tx.creneauHoraire.create({
                    data: {
                      coursPlanifieId: cpCible.id,
                      jourSemaine: cr.jourSemaine,
                      heureDebut: cr.heureDebut,
                      heureFin: cr.heureFin,
                      salle: cr.salle,
                    },
                  });
                }
              }
            }
          }
        }
      }

      if (apprenants.length > 0) {
        const sources = await tx.apprenant.findMany({
          where: {
            id: { in: apprenants.map((a) => a.apprenantId) },
            anneeScolaireId: source.id,
            ...NON_SUPPRIME,
          },
        });
        const sourceMap = new Map(sources.map((s) => [s.id, s]));

        for (const item of apprenants) {
          const src = sourceMap.get(item.apprenantId);
          if (!src) continue;

          // Évite de reconduire deux fois le même apprenant sur l'année cible
          const dejaPresent = await tx.apprenant.findFirst({
            where: {
              anneeScolaireId: cible.id,
              ...NON_SUPPRIME,
              OR: [
                ...(src.matriculeScolaire ? [{ matriculeScolaire: src.matriculeScolaire }] : []),
                {
                  nom: src.nom,
                  prenom: src.prenom,
                  dateNaissance: src.dateNaissance,
                },
              ],
            },
          });
          if (dejaPresent) continue;

          const norm = extraireClasseEtSpecialite(
            item.nouvelleClasse,
            item.nouvelleSpecialite ?? src.specialite,
          );
          const classeCible = libelleVersClasse(norm.classe);
          const specialiteCible = normaliserSpecialite(norm.specialite);
          const nouveauCode = await genererProchainCodeApprenant(tx, {
            anneeScolaireId: cible.id,
            classe: classeCible,
            specialite: specialiteCible,
          });

          await tx.apprenant.create({
            data: {
              id: nouveauCode,
              nom: src.nom,
              prenom: src.prenom,
              sexe: src.sexe,
              etablissement: src.etablissement,
              dateNaissance: src.dateNaissance,
              classe: classeCible,
              specialite: specialiteCible,
              matriculeScolaire: src.matriculeScolaire,
              malade: src.malade,
              detailsMaladie: src.detailsMaladie,
              lieuResidence: src.lieuResidence,
              tuteurId: src.tuteurId,
              statut: StatutApprenant.ACTIF,
              dateEnregistrement: maintenant,
              anneeScolaireId: cible.id,
            },
          });

          await tx.historiqueApprenant.create({
            data: {
              apprenantId: nouveauCode,
              anneeScolaireId: cible.id,
              classe: classeCible,
              specialite: specialiteCible,
              statut: StatutApprenant.ACTIF,
              dateEffet: maintenant,
              motif: `Reconduction depuis ${source.libelle}`,
              createdBy: admin.id,
            },
          });

          nbAppReconduits += 1;
        }
      }
    });

    await enregistrerLog({
      utilisateurId: admin.id,
      message: `Passage ${source.libelle} → ${cible.libelle} : ${nbAppReconduits} apprenant(s) et ${nbCoursReconduits} cours reconduit(s)`,
      api: "passageNouvelleAnneeAction",
    });

    revalidatePath("/", "layout");
    return {
      ok: true,
      message: `Passage effectué : ${nbAppReconduits} apprenant(s) et ${nbCoursReconduits} cours reconduit(s) vers ${cible.libelle}.`,
    };
  } catch (err) {
    return { ok: false, erreur: erreurInconnue(err) };
  }
}
