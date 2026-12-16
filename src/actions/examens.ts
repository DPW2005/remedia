"use server";

import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { verifierAnneeModifiable } from "@/lib/annee-scolaire";
import { enregistrerLog } from "@/lib/audit";
import { exigerPermissionServeur } from "@/lib/auth-server";
import { classeVersLibelle, NON_SUPPRIME, prisma } from "@/lib/prisma";
import { parseDateIsoUtc } from "@/lib/services/seances.service";
import {
  enregistrerNotesSchema,
  evaluationSchema,
  examenSchema,
} from "@/lib/validators/examens";
import type { ResultatAction } from "./pedagogie";

function erreurInconnue(err: unknown): string {
  return err instanceof Error ? err.message : "Une erreur inattendue est survenue.";
}

export async function enregistrerExamenAction(donnees: unknown): Promise<ResultatAction> {
  try {
    const user = await exigerPermissionServeur("metier:ecrire");
    const parsed = examenSchema.safeParse(donnees);
    if (!parsed.success) {
      return { ok: false, erreur: parsed.error.issues[0]?.message ?? "Données invalides." };
    }

    const { id, nom, dateDebut, dateFin, anneeScolaireId } = parsed.data;
    await verifierAnneeModifiable(anneeScolaireId, user.role);

    const dDebut = parseDateIsoUtc(dateDebut);
    const dFin = parseDateIsoUtc(dateFin);

    if (id) {
      const existant = await prisma.examen.findFirst({ where: { id, ...NON_SUPPRIME } });
      if (!existant) return { ok: false, erreur: "Examen introuvable." };

      await prisma.examen.update({
        where: { id },
        data: { nom, dateDebut: dDebut, dateFin: dFin },
      });
      await enregistrerLog({
        utilisateurId: user.id,
        message: `Modification de l'examen « ${nom} »`,
        api: "enregistrerExamenAction",
      });
      revalidatePath("/examens");
      return { ok: true, message: "Examen mis à jour." };
    }

    await prisma.examen.create({
      data: { nom, dateDebut: dDebut, dateFin: dFin, anneeScolaireId },
    });
    await enregistrerLog({
      utilisateurId: user.id,
      message: `Création de l'examen « ${nom} »`,
      api: "enregistrerExamenAction",
    });
    revalidatePath("/examens");
    return { ok: true, message: "Examen créé." };
  } catch (err) {
    return { ok: false, erreur: erreurInconnue(err) };
  }
}

export async function supprimerExamenAction(id: string): Promise<ResultatAction> {
  try {
    const user = await exigerPermissionServeur("metier:supprimer");
    const examen = await prisma.examen.findFirst({
      where: { id, ...NON_SUPPRIME },
      include: { evaluations: { where: NON_SUPPRIME, select: { id: true } } },
    });
    if (!examen) return { ok: false, erreur: "Examen introuvable." };

    await verifierAnneeModifiable(examen.anneeScolaireId, user.role);

    const maintenant = new Date();
    const lot = crypto.randomUUID();
    const evalIds = examen.evaluations.map((e) => e.id);

    await prisma.$transaction([
      ...(evalIds.length > 0
        ? [
            prisma.note.updateMany({
              where: { evaluationId: { in: evalIds }, ...NON_SUPPRIME },
              data: { deletedAt: maintenant, deletedBy: user.id, lotSuppressionId: lot },
            }),
            prisma.evaluation.updateMany({
              where: { id: { in: evalIds }, ...NON_SUPPRIME },
              data: { deletedAt: maintenant, deletedBy: user.id, lotSuppressionId: lot },
            }),
          ]
        : []),
      prisma.examen.update({
        where: { id },
        data: { deletedAt: maintenant, deletedBy: user.id, lotSuppressionId: lot },
      }),
    ]);

    await enregistrerLog({
      utilisateurId: user.id,
      message: `Mise à la corbeille de l'examen « ${examen.nom} » et de ses évaluations/notes`,
      api: "supprimerExamenAction",
    });
    revalidatePath("/examens");
    revalidatePath("/");
    return { ok: true, message: "Examen déplacé dans la corbeille." };
  } catch (err) {
    return { ok: false, erreur: erreurInconnue(err) };
  }
}

export async function creerEvaluationAction(donnees: unknown): Promise<ResultatAction> {
  try {
    const user = await exigerPermissionServeur("metier:ecrire");
    const parsed = evaluationSchema.safeParse(donnees);
    if (!parsed.success) {
      return { ok: false, erreur: parsed.error.issues[0]?.message ?? "Données invalides." };
    }

    const { examenId, coursPlanifieId } = parsed.data;
    const [examen, cours] = await Promise.all([
      prisma.examen.findFirst({ where: { id: examenId, ...NON_SUPPRIME } }),
      prisma.coursPlanifie.findFirst({
        where: { id: coursPlanifieId, ...NON_SUPPRIME },
        include: { matiere: true },
      }),
    ]);

    if (!examen || !cours) {
      return { ok: false, erreur: "Examen ou cours introuvable." };
    }
    if (examen.anneeScolaireId !== cours.anneeScolaireId) {
      return { ok: false, erreur: "Le cours n'appartient pas à l'année de l'examen." };
    }

    await verifierAnneeModifiable(examen.anneeScolaireId, user.role);

    const existante = await prisma.evaluation.findUnique({
      where: { examenId_coursPlanifieId: { examenId, coursPlanifieId } },
    });

    if (existante && !existante.deletedAt) {
      return {
        ok: false,
        erreur: `Une évaluation existe déjà pour « ${cours.matiere.nom} (${classeVersLibelle(cours.matiere.classe)}) » dans cet examen.`,
      };
    }

    if (existante && existante.deletedAt) {
      await prisma.evaluation.update({
        where: { id: existante.id },
        data: { deletedAt: null, deletedBy: null, lotSuppressionId: null },
      });
    } else {
      await prisma.evaluation.create({
        data: { examenId, coursPlanifieId },
      });
    }

    await enregistrerLog({
      utilisateurId: user.id,
      message: `Ajout de l'évaluation « ${cours.matiere.nom} (${classeVersLibelle(cours.matiere.classe)}) » à l'examen « ${examen.nom} »`,
      api: "creerEvaluationAction",
    });
    revalidatePath("/examens");
    revalidatePath(`/examens/${examenId}/resultats`);
    revalidatePath("/");
    return { ok: true, message: "Évaluation ajoutée." };
  } catch (err) {
    return { ok: false, erreur: erreurInconnue(err) };
  }
}

export async function supprimerEvaluationAction(id: string): Promise<ResultatAction> {
  try {
    const user = await exigerPermissionServeur("metier:supprimer");
    const ev = await prisma.evaluation.findFirst({
      where: { id, ...NON_SUPPRIME },
      include: {
        examen: true,
        coursPlanifie: { include: { matiere: true } },
      },
    });
    if (!ev) return { ok: false, erreur: "Évaluation introuvable." };

    await verifierAnneeModifiable(ev.examen.anneeScolaireId, user.role);

    const maintenant = new Date();
    const lot = crypto.randomUUID();

    await prisma.$transaction([
      prisma.note.updateMany({
        where: { evaluationId: id, ...NON_SUPPRIME },
        data: { deletedAt: maintenant, deletedBy: user.id, lotSuppressionId: lot },
      }),
      prisma.evaluation.update({
        where: { id },
        data: { deletedAt: maintenant, deletedBy: user.id, lotSuppressionId: lot },
      }),
    ]);

    await enregistrerLog({
      utilisateurId: user.id,
      message: `Mise à la corbeille de l'évaluation « ${ev.coursPlanifie.matiere.nom} » (${ev.examen.nom})`,
      api: "supprimerEvaluationAction",
    });
    revalidatePath("/examens");
    revalidatePath("/");
    return { ok: true, message: "Évaluation et notes associées déplacées dans la corbeille." };
  } catch (err) {
    return { ok: false, erreur: erreurInconnue(err) };
  }
}

export async function enregistrerNotesEvaluationAction(
  donnees: unknown,
): Promise<ResultatAction> {
  try {
    const user = await exigerPermissionServeur("metier:ecrire");
    const parsed = enregistrerNotesSchema.safeParse(donnees);
    if (!parsed.success) {
      return { ok: false, erreur: parsed.error.issues[0]?.message ?? "Notes invalides." };
    }

    const { evaluationId, notes } = parsed.data;
    const ev = await prisma.evaluation.findFirst({
      where: { id: evaluationId, ...NON_SUPPRIME },
      include: {
        examen: true,
        coursPlanifie: { include: { matiere: true } },
      },
    });
    if (!ev) return { ok: false, erreur: "Évaluation introuvable." };

    await verifierAnneeModifiable(ev.examen.anneeScolaireId, user.role);

    await prisma.$transaction(async (tx) => {
      for (const item of notes) {
        await tx.note.upsert({
          where: {
            evaluationId_apprenantId: {
              evaluationId,
              apprenantId: item.apprenantId,
            },
          },
          update: {
            valeur: item.valeur,
            deletedAt: null,
            deletedBy: null,
            lotSuppressionId: null,
          },
          create: {
            evaluationId,
            apprenantId: item.apprenantId,
            valeur: item.valeur,
          },
        });
      }
    });

    const nbSaisies = notes.filter((n) => n.valeur !== null).length;
    await enregistrerLog({
      utilisateurId: user.id,
      message: `Saisie de ${nbSaisies} note(s) pour « ${ev.coursPlanifie.matiere.nom} (${classeVersLibelle(ev.coursPlanifie.matiere.classe)}) » — ${ev.examen.nom}`,
      api: "enregistrerNotesEvaluationAction",
    });

    revalidatePath(`/examens/${ev.examenId}/evaluations/${evaluationId}`);
    revalidatePath(`/examens/${ev.examenId}/resultats`);
    revalidatePath("/examens");
    revalidatePath("/");
    return { ok: true, message: `Notes enregistrées (${nbSaisies} saisie(s)).` };
  } catch (err) {
    return { ok: false, erreur: erreurInconnue(err) };
  }
}
