"use server";

import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { StatutPresence, StatutSeance } from "@prisma/client";
import { verifierAnneeModifiable } from "@/lib/annee-scolaire";
import { enregistrerLog } from "@/lib/audit";
import { exigerPermissionServeur } from "@/lib/auth-server";
import { formaterDate } from "@/lib/dates";
import { classeVersLibelle, NON_SUPPRIME, prisma } from "@/lib/prisma";
import {
  calculerOccurrencesCreneaux,
  detecterConflitSeance,
  filtrerOccurrencesNouvelles,
  formatDateIsoUtc,
  parseDateIsoUtc,
} from "@/lib/services/seances.service";
import {
  enregistrerAppelSchema,
  genererSeancesSchema,
  modifierSeanceSchema,
} from "@/lib/validators/seances";
import type { ResultatAction } from "./pedagogie";

function erreurInconnue(err: unknown): string {
  return err instanceof Error ? err.message : "Une erreur inattendue est survenue.";
}

export async function genererSeancesAction(donnees: unknown): Promise<ResultatAction> {
  try {
    const user = await exigerPermissionServeur("metier:ecrire");
    const parsed = genererSeancesSchema.safeParse(donnees);
    if (!parsed.success) {
      return { ok: false, erreur: parsed.error.issues[0]?.message ?? "Données invalides." };
    }

    const { anneeScolaireId, dateDebut, dateFin, coursPlanifieId } = parsed.data;
    await verifierAnneeModifiable(anneeScolaireId, user.role);

    const creneaux = await prisma.creneauHoraire.findMany({
      where: {
        ...NON_SUPPRIME,
        coursPlanifie: {
          ...NON_SUPPRIME,
          anneeScolaireId,
          ...(coursPlanifieId ? { id: coursPlanifieId } : {}),
        },
      },
      include: {
        coursPlanifie: {
          include: { matiere: true, enseignant: true },
        },
      },
    });

    if (creneaux.length === 0) {
      return {
        ok: false,
        erreur: "Aucun créneau horaire actif trouvé pour générer des séances.",
      };
    }

    const occurrences = calculerOccurrencesCreneaux(
      creneaux.map((c) => ({
        id: c.id,
        coursPlanifieId: c.coursPlanifieId,
        jourSemaine: c.jourSemaine,
        heureDebut: c.heureDebut,
        heureFin: c.heureFin,
        salle: c.salle,
      })),
      dateDebut,
      dateFin,
    );

    if (occurrences.length === 0) {
      return {
        ok: false,
        erreur: "Aucun créneau ne correspond aux jours compris dans cette période.",
      };
    }

    const dateDebutUtc = parseDateIsoUtc(dateDebut);
    const dateFinUtc = parseDateIsoUtc(dateFin);

    const existantes = await prisma.seance.findMany({
      where: {
        ...NON_SUPPRIME,
        anneeScolaireId,
        date: { gte: dateDebutUtc, lte: dateFinUtc },
      },
      select: { coursPlanifieId: true, creneauSourceId: true, date: true },
    });

    const clesExistantes = new Set(
      existantes
        .filter((s) => s.creneauSourceId)
        .map(
          (s) =>
            `${s.coursPlanifieId}::${s.creneauSourceId}::${formatDateIsoUtc(s.date)}`,
        ),
    );

    const nouvelles = filtrerOccurrencesNouvelles(occurrences, clesExistantes);

    if (nouvelles.length === 0) {
      return {
        ok: true,
        message: "Aucune nouvelle séance à créer : toutes les séances de cette période existent déjà.",
      };
    }

    await prisma.seance.createMany({
      data: nouvelles.map((o) => ({
        coursPlanifieId: o.coursPlanifieId,
        creneauSourceId: o.creneauSourceId,
        anneeScolaireId,
        date: parseDateIsoUtc(o.dateIso),
        heureDebut: o.heureDebut,
        heureFin: o.heureFin,
        salle: o.salle,
        statut: StatutSeance.PLANIFIEE,
      })),
      skipDuplicates: true,
    });

    await enregistrerLog({
      utilisateurId: user.id,
      message: `Génération de ${nouvelles.length} séance(s) du ${formaterDate(dateDebutUtc)} au ${formaterDate(dateFinUtc)}`,
      api: "genererSeancesAction",
    });

    revalidatePath("/seances");
    revalidatePath("/emploi-du-temps");
    return {
      ok: true,
      message: `${nouvelles.length} séance(s) générée(s) (${occurrences.length - nouvelles.length} déjà existante(s)).`,
    };
  } catch (err) {
    return { ok: false, erreur: erreurInconnue(err) };
  }
}

export async function modifierSeanceAction(donnees: unknown): Promise<ResultatAction> {
  try {
    const user = await exigerPermissionServeur("metier:ecrire");
    const parsed = modifierSeanceSchema.safeParse(donnees);
    if (!parsed.success) {
      return { ok: false, erreur: parsed.error.issues[0]?.message ?? "Données invalides." };
    }

    const d = parsed.data;
    const seance = await prisma.seance.findFirst({
      where: { id: d.id, ...NON_SUPPRIME },
      include: {
        coursPlanifie: { include: { matiere: true, enseignant: true } },
      },
    });
    if (!seance) return { ok: false, erreur: "Séance introuvable." };

    await verifierAnneeModifiable(seance.anneeScolaireId, user.role);

    const dateUtc = parseDateIsoUtc(d.date);
    const autresSeances = await prisma.seance.findMany({
      where: {
        ...NON_SUPPRIME,
        anneeScolaireId: seance.anneeScolaireId,
        date: dateUtc,
        id: { not: seance.id },
      },
      include: {
        coursPlanifie: { include: { matiere: true, enseignant: true } },
      },
    });

    const conflit = detecterConflitSeance(
      {
        excludeSeanceId: seance.id,
        dateIso: d.date,
        heureDebut: d.heureDebut,
        heureFin: d.heureFin,
        salle: d.salle,
        statut: d.statut,
        enseignantId: seance.coursPlanifie.enseignantId,
        classe: classeVersLibelle(seance.coursPlanifie.matiere.classe),
        specialite: seance.coursPlanifie.matiere.specialite,
      },
      autresSeances.map((s) => ({
        id: s.id,
        dateIso: formatDateIsoUtc(s.date),
        heureDebut: s.heureDebut,
        heureFin: s.heureFin,
        salle: s.salle,
        statut: s.statut,
        enseignantId: s.coursPlanifie.enseignantId,
        enseignantNomComplet: `${s.coursPlanifie.enseignant.nom} ${s.coursPlanifie.enseignant.prenom}`,
        classe: classeVersLibelle(s.coursPlanifie.matiere.classe),
        specialite: s.coursPlanifie.matiere.specialite,
        matiereNom: s.coursPlanifie.matiere.nom,
      })),
    );

    if (conflit.enConflit) {
      return { ok: false, erreur: conflit.message };
    }

    await prisma.seance.update({
      where: { id: seance.id },
      data: {
        date: dateUtc,
        heureDebut: d.heureDebut,
        heureFin: d.heureFin,
        salle: d.salle,
        statut: d.statut,
        motifAnnulation: d.statut === StatutSeance.ANNULEE ? d.motifAnnulation : null,
      },
    });

    await enregistrerLog({
      utilisateurId: user.id,
      message: `Mise à jour de la séance « ${seance.coursPlanifie.matiere.nom} » du ${formaterDate(dateUtc)} (${d.statut})`,
      api: "modifierSeanceAction",
    });

    revalidatePath("/seances");
    revalidatePath("/emploi-du-temps");
    revalidatePath(`/appel/${seance.id}`);
    revalidatePath("/");
    return { ok: true, message: "Séance mise à jour." };
  } catch (err) {
    return { ok: false, erreur: erreurInconnue(err) };
  }
}

export async function supprimerSeanceAction(id: string): Promise<ResultatAction> {
  try {
    const user = await exigerPermissionServeur("metier:supprimer");
    const seance = await prisma.seance.findFirst({
      where: { id, ...NON_SUPPRIME },
      include: { coursPlanifie: { include: { matiere: true } } },
    });
    if (!seance) return { ok: false, erreur: "Séance introuvable." };

    await verifierAnneeModifiable(seance.anneeScolaireId, user.role);

    const maintenant = new Date();
    const lot = crypto.randomUUID();

    await prisma.$transaction([
      prisma.presence.updateMany({
        where: { seanceId: id, ...NON_SUPPRIME },
        data: { deletedAt: maintenant, deletedBy: user.id, lotSuppressionId: lot },
      }),
      prisma.seance.update({
        where: { id },
        data: { deletedAt: maintenant, deletedBy: user.id, lotSuppressionId: lot },
      }),
    ]);

    await enregistrerLog({
      utilisateurId: user.id,
      message: `Mise à la corbeille de la séance « ${seance.coursPlanifie.matiere.nom} » du ${formaterDate(seance.date)}`,
      api: "supprimerSeanceAction",
    });

    revalidatePath("/seances");
    revalidatePath("/emploi-du-temps");
    revalidatePath("/");
    return { ok: true, message: "Séance et présences associées déplacées dans la corbeille." };
  } catch (err) {
    return { ok: false, erreur: erreurInconnue(err) };
  }
}

export async function enregistrerAppelAction(donnees: unknown): Promise<ResultatAction> {
  try {
    const user = await exigerPermissionServeur("metier:ecrire");
    const parsed = enregistrerAppelSchema.safeParse(donnees);
    if (!parsed.success) {
      return { ok: false, erreur: parsed.error.issues[0]?.message ?? "Données d'appel invalides." };
    }

    const { seanceId, presences } = parsed.data;
    const seance = await prisma.seance.findFirst({
      where: { id: seanceId, ...NON_SUPPRIME },
      include: { coursPlanifie: { include: { matiere: true } } },
    });
    if (!seance) return { ok: false, erreur: "Séance introuvable." };

    await verifierAnneeModifiable(seance.anneeScolaireId, user.role);

    if (seance.statut === StatutSeance.ANNULEE) {
      return {
        ok: false,
        erreur: "Impossible d'enregistrer l'appel sur une séance annulée.",
      };
    }

    await prisma.$transaction(async (tx) => {
      for (const item of presences) {
        await tx.presence.upsert({
          where: {
            seanceId_apprenantId: {
              seanceId,
              apprenantId: item.apprenantId,
            },
          },
          update: {
            statut: item.statut,
            motif: item.statut === StatutPresence.ABSENT_JUSTIFIE ? item.motif : null,
            deletedAt: null,
            deletedBy: null,
            lotSuppressionId: null,
          },
          create: {
            seanceId,
            apprenantId: item.apprenantId,
            statut: item.statut,
            motif: item.statut === StatutPresence.ABSENT_JUSTIFIE ? item.motif : null,
          },
        });
      }

      if (seance.statut === StatutSeance.PLANIFIEE) {
        await tx.seance.update({
          where: { id: seanceId },
          data: { statut: StatutSeance.TENUE },
        });
      }
    });

    await enregistrerLog({
      utilisateurId: user.id,
      message: `Enregistrement de l'appel (${presences.length} élève(s)) pour « ${seance.coursPlanifie.matiere.nom} » du ${formaterDate(seance.date)}`,
      api: "enregistrerAppelAction",
    });

    revalidatePath(`/appel/${seanceId}`);
    revalidatePath("/seances");
    revalidatePath("/emploi-du-temps");
    revalidatePath("/");
    return { ok: true, message: "Appel enregistré avec succès." };
  } catch (err) {
    return { ok: false, erreur: erreurInconnue(err) };
  }
}
