import { APP_IDENTITY } from "./constants";

const TZ = APP_IDENTITY.fuseauHoraire;

const formatDateFr = new Intl.DateTimeFormat("fr-FR", {
  timeZone: TZ,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

const formatHeureFr = new Intl.DateTimeFormat("fr-FR", {
  timeZone: TZ,
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

const formatDateHeureFr = new Intl.DateTimeFormat("fr-FR", {
  timeZone: TZ,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

/** Formate une date au format français jj/mm/aaaa (fuseau Africa/Douala). */
export function formaterDate(date: Date | string | number): string {
  const d = date instanceof Date ? date : new Date(date);
  return formatDateFr.format(d);
}

/** Formate une heure sur 24h (HH:mm) dans le fuseau Africa/Douala. */
export function formaterHeure(date: Date | string | number): string {
  const d = date instanceof Date ? date : new Date(date);
  return formatHeureFr.format(d);
}

/** Formate une date et une heure (jj/mm/aaaa HH:mm) dans le fuseau Africa/Douala. */
export function formaterDateHeure(date: Date | string | number): string {
  const d = date instanceof Date ? date : new Date(date);
  return formatDateHeureFr.format(d);
}

/** Convertit une heure "HH:mm" en minutes depuis minuit pour les comparaisons de créneaux. */
export function heureEnMinutes(hhmm: string): number {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hhmm.trim());
  if (!match) {
    throw new Error(`Format d'heure invalide (attendu HH:mm) : ${hhmm}`);
  }
  const heures = Number(match[1]);
  const minutes = Number(match[2]);
  return heures * 60 + minutes;
}

/** Vérifie si deux intervalles [debutA, finA[ et [debutB, finB[ se chevauchent. */
export function intervallesSeChevauchent(
  debutA: string,
  finA: string,
  debutB: string,
  finB: string,
): boolean {
  const a1 = heureEnMinutes(debutA);
  const a2 = heureEnMinutes(finA);
  const b1 = heureEnMinutes(debutB);
  const b2 = heureEnMinutes(finB);
  if (a2 <= a1 || b2 <= b1) {
    throw new Error("L'heure de fin doit être strictement postérieure à l'heure de début.");
  }
  return a1 < b2 && b1 < a2;
}
