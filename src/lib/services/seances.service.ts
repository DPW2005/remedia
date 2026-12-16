import { StatutSeance } from "@prisma/client";
import {
  classesSpecialitesPartagentEleves,
  formaterClasseSpecialite,
  type ClasseNom,
} from "@/lib/constants";
import { intervallesSeChevauchent } from "@/lib/dates";

export interface CreneauPourGeneration {
  id: string;
  coursPlanifieId: string;
  jourSemaine: number; // 1 = Lundi ... 7 = Dimanche
  heureDebut: string;
  heureFin: string;
  salle: string | null;
}

export interface OccurrenceSeance {
  coursPlanifieId: string;
  creneauSourceId: string;
  dateIso: string; // AAAA-MM-JJ
  heureDebut: string;
  heureFin: string;
  salle: string | null;
}

export interface SeancePourConflit {
  id: string;
  dateIso: string;
  heureDebut: string;
  heureFin: string;
  salle: string | null;
  statut: StatutSeance;
  enseignantId: string;
  enseignantNomComplet: string;
  classe: ClasseNom;
  specialite?: string | null;
  matiereNom: string;
}

/** Convertit une date UTC en numéro de jour ISO (1 = Lundi ... 7 = Dimanche). */
export function jourSemaineIso(dateUtc: Date): number {
  const jsDay = dateUtc.getUTCDay(); // 0 = Dimanche, 1 = Lundi ...
  return jsDay === 0 ? 7 : jsDay;
}

export function parseDateIsoUtc(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y!, m! - 1, d!));
}

export function formatDateIsoUtc(dateUtc: Date): string {
  return dateUtc.toISOString().slice(0, 10);
}

/**
 * Calcule toutes les occurrences théoriques de séances sur [dateDebutIso, dateFinIso]
 * en respectant les heures propres à chaque créneau/jour.
 */
export function calculerOccurrencesCreneaux(
  creneaux: CreneauPourGeneration[],
  dateDebutIso: string,
  dateFinIso: string,
): OccurrenceSeance[] {
  if (dateFinIso < dateDebutIso) {
    throw new Error("La date de fin doit être postérieure ou égale à la date de début.");
  }

  const parJour = new Map<number, CreneauPourGeneration[]>();
  for (const cr of creneaux) {
    const liste = parJour.get(cr.jourSemaine) ?? [];
    liste.push(cr);
    parJour.set(cr.jourSemaine, liste);
  }

  const occurrences: OccurrenceSeance[] = [];
  const curseur = parseDateIsoUtc(dateDebutIso);
  const fin = parseDateIsoUtc(dateFinIso);

  while (curseur.getTime() <= fin.getTime()) {
    const jour = jourSemaineIso(curseur);
    const creneauxDuJour = parJour.get(jour);
    if (creneauxDuJour && creneauxDuJour.length > 0) {
      const dateIso = formatDateIsoUtc(curseur);
      for (const cr of creneauxDuJour) {
        occurrences.push({
          coursPlanifieId: cr.coursPlanifieId,
          creneauSourceId: cr.id,
          dateIso,
          heureDebut: cr.heureDebut,
          heureFin: cr.heureFin,
          salle: cr.salle,
        });
      }
    }
    curseur.setUTCDate(curseur.getUTCDate() + 1);
  }

  return occurrences;
}

/**
 * Filtre les occurrences déjà présentes en base (idempotence de génération).
 */
export function filtrerOccurrencesNouvelles(
  occurrences: OccurrenceSeance[],
  clesExistantes: Set<string>,
): OccurrenceSeance[] {
  return occurrences.filter((o) => {
    const cle = `${o.coursPlanifieId}::${o.creneauSourceId}::${o.dateIso}`;
    return !clesExistantes.has(cle);
  });
}

function normaliserSalle(salle: string | null | undefined): string | null {
  const s = salle?.trim().toLowerCase();
  return s ? s : null;
}

/**
 * Détecte tout conflit lors de la modification ou du report d'une séance sur une date donnée.
 * Les séances ANNULEE ne bloquent pas le créneau.
 */
export function detecterConflitSeance(
  candidat: {
    excludeSeanceId?: string;
    dateIso: string;
    heureDebut: string;
    heureFin: string;
    salle: string | null;
    statut: StatutSeance;
    enseignantId: string;
    classe: ClasseNom;
    specialite?: string | null;
  },
  existantes: SeancePourConflit[],
): { enConflit: boolean; message?: string } {
  if (candidat.statut === StatutSeance.ANNULEE) {
    return { enConflit: false };
  }

  const salleCand = normaliserSalle(candidat.salle);

  for (const s of existantes) {
    if (candidat.excludeSeanceId && s.id === candidat.excludeSeanceId) continue;
    if (s.statut === StatutSeance.ANNULEE) continue;
    if (s.dateIso !== candidat.dateIso) continue;
    if (
      !intervallesSeChevauchent(
        candidat.heureDebut,
        candidat.heureFin,
        s.heureDebut,
        s.heureFin,
      )
    ) {
      continue;
    }

    const libEx = formaterClasseSpecialite(s.classe, s.specialite);

    if (s.enseignantId === candidat.enseignantId) {
      return {
        enConflit: true,
        message: `Conflit enseignant : ${s.enseignantNomComplet} a déjà « ${s.matiereNom} (${libEx}) » le ${s.dateIso} de ${s.heureDebut} à ${s.heureFin}.`,
      };
    }

    if (
      classesSpecialitesPartagentEleves(
        { classe: candidat.classe, specialite: candidat.specialite },
        { classe: s.classe, specialite: s.specialite },
      )
    ) {
      return {
        enConflit: true,
        message: `Conflit de classe : ${libEx} a déjà « ${s.matiereNom} » le ${s.dateIso} de ${s.heureDebut} à ${s.heureFin}.`,
      };
    }

    const salleEx = normaliserSalle(s.salle);
    if (salleCand && salleEx && salleCand === salleEx) {
      return {
        enConflit: true,
        message: `Conflit de salle : « ${s.salle} » est déjà occupée par « ${s.matiereNom} (${libEx}) » le ${s.dateIso} de ${s.heureDebut} à ${s.heureFin}.`,
      };
    }
  }

  return { enConflit: false };
}

/**
 * Calcule les bornes Lundi..Dimanche d'une semaine contenant `dateRefIso`.
 */
export function getBornesSemaine(dateRefIso: string): {
  lundiIso: string;
  samediIso: string;
  dimancheIso: string;
  joursDates: Array<{ numero: number; dateIso: string }>;
} {
  const ref = parseDateIsoUtc(dateRefIso);
  const jour = jourSemaineIso(ref); // 1..7
  const lundi = new Date(ref);
  lundi.setUTCDate(ref.getUTCDate() - (jour - 1));

  const joursDates: Array<{ numero: number; dateIso: string }> = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(lundi);
    d.setUTCDate(lundi.getUTCDate() + i);
    joursDates.push({ numero: i + 1, dateIso: formatDateIsoUtc(d) });
  }

  return {
    lundiIso: joursDates[0]!.dateIso,
    samediIso: joursDates[5]!.dateIso,
    dimancheIso: joursDates[6]!.dateIso,
    joursDates,
  };
}

export function decalerDateIso(dateIso: string, deltaJours: number): string {
  const d = parseDateIsoUtc(dateIso);
  d.setUTCDate(d.getUTCDate() + deltaJours);
  return formatDateIsoUtc(d);
}

/**
 * Borne une fenêtre hebdomadaire [lundiIso, dimancheIso] à l'intervalle d'une année scolaire.
 * Retourne `null` si la semaine est entièrement hors de l'année scolaire.
 */
export function calculerFenetreGenerationSemaine(params: {
  lundiIso: string;
  dimancheIso: string;
  anneeDebutIso: string;
  anneeFinIso: string;
}): { debutIso: string; finIso: string } | null {
  const debutIso =
    params.lundiIso > params.anneeDebutIso ? params.lundiIso : params.anneeDebutIso;
  const finIso =
    params.dimancheIso < params.anneeFinIso ? params.dimancheIso : params.anneeFinIso;
  if (debutIso > finIso) return null;
  return { debutIso, finIso };
}
