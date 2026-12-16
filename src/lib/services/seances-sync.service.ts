import { StatutAnneeScolaire, StatutSeance } from "@prisma/client";
import { NON_SUPPRIME, prisma } from "@/lib/prisma";
import {
  calculerFenetreGenerationSemaine,
  calculerOccurrencesCreneaux,
  filtrerOccurrencesNouvelles,
  formatDateIsoUtc,
  parseDateIsoUtc,
} from "./seances.service";

/**
 * Crée de manière idempotente les séances manquantes d'une semaine à partir des créneaux actifs.
 * Ignore les occurrences déjà existantes (même si déplacées dans la corbeille) et les années clôturées.
 */
export async function assurerSeancesSemaine(params: {
  anneeScolaireId: string;
  anneeDebut: Date;
  anneeFin: Date;
  anneeStatut: StatutAnneeScolaire;
  lundiIso: string;
  dimancheIso: string;
}): Promise<number> {
  if (params.anneeStatut === StatutAnneeScolaire.CLOTUREE) {
    return 0;
  }

  const fenetre = calculerFenetreGenerationSemaine({
    lundiIso: params.lundiIso,
    dimancheIso: params.dimancheIso,
    anneeDebutIso: formatDateIsoUtc(params.anneeDebut),
    anneeFinIso: formatDateIsoUtc(params.anneeFin),
  });
  if (!fenetre) return 0;

  const creneaux = await prisma.creneauHoraire.findMany({
    where: {
      ...NON_SUPPRIME,
      coursPlanifie: {
        ...NON_SUPPRIME,
        anneeScolaireId: params.anneeScolaireId,
        matiere: NON_SUPPRIME,
        enseignant: NON_SUPPRIME,
      },
    },
    select: {
      id: true,
      coursPlanifieId: true,
      jourSemaine: true,
      heureDebut: true,
      heureFin: true,
      salle: true,
    },
  });

  if (creneaux.length === 0) return 0;

  const occurrences = calculerOccurrencesCreneaux(
    creneaux,
    fenetre.debutIso,
    fenetre.finIso,
  );
  if (occurrences.length === 0) return 0;

  const debutUtc = parseDateIsoUtc(fenetre.debutIso);
  const finUtc = parseDateIsoUtc(fenetre.finIso);

  const existantes = await prisma.seance.findMany({
    where: {
      anneeScolaireId: params.anneeScolaireId,
      date: { gte: debutUtc, lte: finUtc },
    },
    select: { coursPlanifieId: true, creneauSourceId: true, date: true },
  });

  const clesExistantes = new Set(
    existantes
      .filter((s) => s.creneauSourceId)
      .map(
        (s) => `${s.coursPlanifieId}::${s.creneauSourceId}::${formatDateIsoUtc(s.date)}`,
      ),
  );

  const nouvelles = filtrerOccurrencesNouvelles(occurrences, clesExistantes);
  if (nouvelles.length === 0) return 0;

  const res = await prisma.seance.createMany({
    data: nouvelles.map((o) => ({
      coursPlanifieId: o.coursPlanifieId,
      creneauSourceId: o.creneauSourceId,
      anneeScolaireId: params.anneeScolaireId,
      date: parseDateIsoUtc(o.dateIso),
      heureDebut: o.heureDebut,
      heureFin: o.heureFin,
      salle: o.salle,
      statut: StatutSeance.PLANIFIEE,
    })),
    skipDuplicates: true,
  });

  return res.count;
}
