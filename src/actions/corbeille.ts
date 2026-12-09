"use server";

import { revalidatePath } from "next/cache";
import { enregistrerLog } from "@/lib/audit";
import { exigerPermissionServeur } from "@/lib/auth-server";
import { prisma } from "@/lib/prisma";
import {
  purgerCorbeilleExpiree,
  type TypeEntiteCorbeille,
} from "@/lib/services/corbeille.service";
import type { ResultatAction } from "./pedagogie";

function erreurInconnue(err: unknown): string {
  return err instanceof Error ? err.message : "Une erreur inattendue est survenue.";
}

export async function restaurerElementCorbeilleAction(
  type: TypeEntiteCorbeille,
  id: string,
): Promise<ResultatAction> {
  try {
    const admin = await exigerPermissionServeur("admin:corbeille:gerer");
    const reset = { deletedAt: null, deletedBy: null, lotSuppressionId: null };

    switch (type) {
      case "APPRENANT": {
        const app = await prisma.apprenant.findUnique({ where: { id } });
        if (!app || !app.deletedAt) return { ok: false, erreur: "Élément introuvable." };

        if (app.matriculeScolaire) {
          const conflit = await prisma.apprenant.findFirst({
            where: {
              matriculeScolaire: app.matriculeScolaire,
              anneeScolaireId: app.anneeScolaireId,
              deletedAt: null,
              NOT: { id: app.id },
            },
          });
          if (conflit) {
            return {
              ok: false,
              erreur: `Restauration impossible : le matricule ${app.matriculeScolaire} est déjà utilisé par un apprenant actif.`,
            };
          }
        }

        await prisma.$transaction(async (tx) => {
          await tx.apprenant.update({ where: { id }, data: reset });
          if (app.lotSuppressionId) {
            await tx.presence.updateMany({
              where: {
                apprenantId: id,
                lotSuppressionId: app.lotSuppressionId,
                seance: { deletedAt: null },
              },
              data: reset,
            });
            await tx.note.updateMany({
              where: {
                apprenantId: id,
                lotSuppressionId: app.lotSuppressionId,
                evaluation: { deletedAt: null },
              },
              data: reset,
            });
          }
        });
        break;
      }

      case "TUTEUR": {
        await prisma.tuteur.update({ where: { id }, data: reset });
        break;
      }

      case "DEPARTEMENT": {
        await prisma.departement.update({ where: { id }, data: reset });
        break;
      }

      case "ENSEIGNANT": {
        const ens = await prisma.enseignant.findUnique({
          where: { id },
          include: { departement: { select: { deletedAt: true } } },
        });
        if (!ens || !ens.deletedAt) return { ok: false, erreur: "Élément introuvable." };
        if (ens.departement.deletedAt) {
          return {
            ok: false,
            erreur: "Restaurez d'abord le département auquel cet enseignant appartient.",
          };
        }
        await prisma.enseignant.update({ where: { id }, data: reset });
        break;
      }

      case "MATIERE": {
        const mat = await prisma.matiere.findUnique({
          where: { id },
          include: { departement: { select: { deletedAt: true } } },
        });
        if (!mat || !mat.deletedAt) return { ok: false, erreur: "Élément introuvable." };
        if (mat.departement.deletedAt) {
          return {
            ok: false,
            erreur: "Restaurez d'abord le département associé à cette matière.",
          };
        }
        await prisma.matiere.update({ where: { id }, data: reset });
        break;
      }

      case "COURS": {
        const cours = await prisma.coursPlanifie.findUnique({
          where: { id },
          include: {
            matiere: { select: { deletedAt: true } },
            enseignant: { select: { deletedAt: true } },
          },
        });
        if (!cours || !cours.deletedAt) return { ok: false, erreur: "Élément introuvable." };
        if (cours.matiere.deletedAt || cours.enseignant.deletedAt) {
          return {
            ok: false,
            erreur: "Restaurez d'abord la matière et l'enseignant de ce cours.",
          };
        }
        await prisma.$transaction(async (tx) => {
          await tx.coursPlanifie.update({ where: { id }, data: reset });
          if (cours.lotSuppressionId) {
            await tx.creneauHoraire.updateMany({
              where: { coursPlanifieId: id, lotSuppressionId: cours.lotSuppressionId },
              data: reset,
            });
          }
        });
        break;
      }

      case "CRENEAU": {
        const cr = await prisma.creneauHoraire.findUnique({
          where: { id },
          include: { coursPlanifie: { select: { deletedAt: true } } },
        });
        if (!cr || !cr.deletedAt) return { ok: false, erreur: "Élément introuvable." };
        if (cr.coursPlanifie.deletedAt) {
          return { ok: false, erreur: "Restaurez d'abord le cours planifié parent." };
        }
        await prisma.creneauHoraire.update({ where: { id }, data: reset });
        break;
      }

      case "SEANCE": {
        const s = await prisma.seance.findUnique({
          where: { id },
          include: { coursPlanifie: { select: { deletedAt: true } } },
        });
        if (!s || !s.deletedAt) return { ok: false, erreur: "Élément introuvable." };
        if (s.coursPlanifie.deletedAt) {
          return { ok: false, erreur: "Restaurez d'abord le cours planifié parent." };
        }
        await prisma.$transaction(async (tx) => {
          await tx.seance.update({ where: { id }, data: reset });
          if (s.lotSuppressionId) {
            await tx.presence.updateMany({
              where: {
                seanceId: id,
                lotSuppressionId: s.lotSuppressionId,
                apprenant: { deletedAt: null },
              },
              data: reset,
            });
          }
        });
        break;
      }

      case "PRESENCE": {
        const p = await prisma.presence.findUnique({
          where: { id },
          include: {
            seance: { select: { deletedAt: true } },
            apprenant: { select: { deletedAt: true } },
          },
        });
        if (!p || !p.deletedAt) return { ok: false, erreur: "Élément introuvable." };
        if (p.seance.deletedAt || p.apprenant.deletedAt) {
          return {
            ok: false,
            erreur: "Restaurez d'abord la séance et l'apprenant associés.",
          };
        }
        await prisma.presence.update({ where: { id }, data: reset });
        break;
      }

      case "EXAMEN": {
        const ex = await prisma.examen.findUnique({ where: { id } });
        if (!ex || !ex.deletedAt) return { ok: false, erreur: "Élément introuvable." };
        await prisma.$transaction(async (tx) => {
          await tx.examen.update({ where: { id }, data: reset });
          if (ex.lotSuppressionId) {
            await tx.evaluation.updateMany({
              where: {
                examenId: id,
                lotSuppressionId: ex.lotSuppressionId,
                coursPlanifie: { deletedAt: null },
              },
              data: reset,
            });
            await tx.note.updateMany({
              where: {
                lotSuppressionId: ex.lotSuppressionId,
                evaluation: { examenId: id, deletedAt: null },
                apprenant: { deletedAt: null },
              },
              data: reset,
            });
          }
        });
        break;
      }

      case "EVALUATION": {
        const ev = await prisma.evaluation.findUnique({
          where: { id },
          include: {
            examen: { select: { deletedAt: true } },
            coursPlanifie: { select: { deletedAt: true } },
          },
        });
        if (!ev || !ev.deletedAt) return { ok: false, erreur: "Élément introuvable." };
        if (ev.examen.deletedAt || ev.coursPlanifie.deletedAt) {
          return {
            ok: false,
            erreur: "Restaurez d'abord l'examen et le cours associés.",
          };
        }
        await prisma.$transaction(async (tx) => {
          await tx.evaluation.update({ where: { id }, data: reset });
          if (ev.lotSuppressionId) {
            await tx.note.updateMany({
              where: {
                evaluationId: id,
                lotSuppressionId: ev.lotSuppressionId,
                apprenant: { deletedAt: null },
              },
              data: reset,
            });
          }
        });
        break;
      }

      case "NOTE": {
        const n = await prisma.note.findUnique({
          where: { id },
          include: {
            evaluation: { select: { deletedAt: true } },
            apprenant: { select: { deletedAt: true } },
          },
        });
        if (!n || !n.deletedAt) return { ok: false, erreur: "Élément introuvable." };
        if (n.evaluation.deletedAt || n.apprenant.deletedAt) {
          return {
            ok: false,
            erreur: "Restaurez d'abord l'évaluation et l'apprenant associés.",
          };
        }
        await prisma.note.update({ where: { id }, data: reset });
        break;
      }
    }

    await enregistrerLog({
      utilisateurId: admin.id,
      message: `Restauration depuis la corbeille (${type} #${id})`,
      api: "restaurerElementCorbeilleAction",
    });

    revalidatePath("/", "layout");
    return { ok: true, message: "Élément restauré avec ses dépendances." };
  } catch (err) {
    return { ok: false, erreur: erreurInconnue(err) };
  }
}

export async function supprimerDefinitivementCorbeilleAction(
  type: TypeEntiteCorbeille,
  id: string,
): Promise<ResultatAction> {
  try {
    const admin = await exigerPermissionServeur("admin:corbeille:gerer");

    await prisma.$transaction(async (tx) => {
      switch (type) {
        case "NOTE":
          await tx.note.delete({ where: { id } });
          break;
        case "EVALUATION":
          await tx.note.deleteMany({ where: { evaluationId: id } });
          await tx.evaluation.delete({ where: { id } });
          break;
        case "EXAMEN": {
          const evals = await tx.evaluation.findMany({
            where: { examenId: id },
            select: { id: true },
          });
          if (evals.length > 0) {
            await tx.note.deleteMany({
              where: { evaluationId: { in: evals.map((e) => e.id) } },
            });
            await tx.evaluation.deleteMany({ where: { examenId: id } });
          }
          await tx.examen.delete({ where: { id } });
          break;
        }
        case "PRESENCE":
          await tx.presence.delete({ where: { id } });
          break;
        case "SEANCE":
          await tx.presence.deleteMany({ where: { seanceId: id } });
          await tx.seance.delete({ where: { id } });
          break;
        case "CRENEAU":
          await tx.creneauHoraire.delete({ where: { id } });
          break;
        case "COURS":
          await tx.creneauHoraire.deleteMany({ where: { coursPlanifieId: id } });
          await tx.coursPlanifie.delete({ where: { id } });
          break;
        case "MATIERE":
          await tx.matiere.delete({ where: { id } });
          break;
        case "APPRENANT":
          await tx.presence.deleteMany({ where: { apprenantId: id } });
          await tx.note.deleteMany({ where: { apprenantId: id } });
          await tx.apprenant.delete({ where: { id } });
          break;
        case "TUTEUR":
          await tx.tuteur.delete({ where: { id } });
          break;
        case "ENSEIGNANT":
          await tx.enseignant.delete({ where: { id } });
          break;
        case "DEPARTEMENT":
          await tx.departement.delete({ where: { id } });
          break;
      }
    });

    await enregistrerLog({
      utilisateurId: admin.id,
      message: `Suppression définitive depuis la corbeille (${type} #${id})`,
      api: "supprimerDefinitivementCorbeilleAction",
    });

    revalidatePath("/admin/corbeille");
    return { ok: true, message: "Élément supprimé définitivement." };
  } catch (err) {
    return {
      ok: false,
      erreur: `Suppression définitive impossible (dépendances existantes) : ${erreurInconnue(err)}`,
    };
  }
}

export async function purgerCorbeilleAction(): Promise<ResultatAction> {
  try {
    const admin = await exigerPermissionServeur("admin:corbeille:gerer");
    const nb = await purgerCorbeilleExpiree();
    await enregistrerLog({
      utilisateurId: admin.id,
      message: `Purge manuelle des éléments expirés de la corbeille (${nb} supprimé(s))`,
      api: "purgerCorbeilleAction",
    });
    revalidatePath("/admin/corbeille");
    return { ok: true, message: `${nb} élément(s) expiré(s) purgé(s) définitivement.` };
  } catch (err) {
    return { ok: false, erreur: erreurInconnue(err) };
  }
}
