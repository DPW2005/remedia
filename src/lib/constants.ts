export const APP_IDENTITY = {
  nom: "Remedia",
  sousTitre: "Gestion des cours de remise à niveau",
  signature: "CCRN · CRECK — réalisé par la COMTI",
  commissionDefaut: "CCRN",
  organisationDefaut: "CRECK",
  fuseauHoraire: "Africa/Douala",
} as const;

/** Liste officielle ordonnée des classes supportées par Remedia. */
export const CLASSES_LISTE = [
  "3ème",
  "3èmeALL",
  "3èmeESP",
  "PS",
  "PC",
  "PD",
  "PA4",
  "PA4ESP",
  "PA4ALL",
  "TS",
  "TC",
  "TD",
  "TA4",
  "TA4ESP",
  "TA4ALL",
] as const;

export type ClasseNom = (typeof CLASSES_LISTE)[number];

/** Classes mises en avant prioritairement sur le tableau de bord. */
export const CLASSES_PRIORITAIRES: readonly ClasseNom[] = [
  "3ème",
  "PS",
  "PA4",
  "TS",
  "TA4",
];

/**
 * Rattachement au tronc commun :
 * Les élèves d'une filière linguistique (ex. 3èmeALL, 3èmeESP) suivent aussi
 * les cours rattachés à la classe socle correspondante (ex. 3ème).
 */
export const TRONC_COMMUN_PAR_CLASSE: Partial<Record<ClasseNom, ClasseNom>> = {
  "3èmeALL": "3ème",
  "3èmeESP": "3ème",
  PA4ALL: "PA4",
  PA4ESP: "PA4",
  TA4ALL: "TA4",
  TA4ESP: "TA4",
  PC: "PS",
  PD: "PS",
  TC: "TS",
  TD: "TS",
};

/** Spécialisations rattachées à une classe socle. */
export const SPECIALISATIONS_PAR_TRONC: Partial<Record<ClasseNom, readonly ClasseNom[]>> = {
  "3ème": ["3èmeALL", "3èmeESP"],
  PA4: ["PA4ALL", "PA4ESP"],
  TA4: ["TA4ALL", "TA4ESP"],
  PS: ["PC", "PD"],
  TS: ["TC", "TD"],
};

/**
 * Retourne toutes les classes dont un apprenant inscrit en `classeApprenant`
 * suit les cours (sa classe propre + son éventuel tronc commun).
 */
export function getClassesSuiviesParApprenant(classeApprenant: ClasseNom): ClasseNom[] {
  const tronc = TRONC_COMMUN_PAR_CLASSE[classeApprenant];
  return tronc ? [classeApprenant, tronc] : [classeApprenant];
}

/**
 * Retourne toutes les classes d'apprenants concernées par un cours rattaché à `classeCours`
 * (ex. un cours de `3ème` concerne `3ème`, `3èmeALL` et `3èmeESP`).
 */
export function getClassesApprenantsPourCours(classeCours: ClasseNom): ClasseNom[] {
  const specs = SPECIALISATIONS_PAR_TRONC[classeCours];
  return specs ? [classeCours, ...specs] : [classeCours];
}

/**
 * Indique si deux classes partagent des apprenants et ne peuvent donc pas avoir
 * deux créneaux horaires simultanés.
 */
export function classesPartagentEleves(classeA: ClasseNom, classeB: ClasseNom): boolean {
  if (classeA === classeB) return true;
  const elevesA = new Set(getClassesApprenantsPourCours(classeA));
  const elevesB = getClassesApprenantsPourCours(classeB);
  return elevesB.some((c) => elevesA.has(c));
}

export const JOURS_SEMAINE = [
  { numero: 1, libelle: "Lundi", court: "Lun" },
  { numero: 2, libelle: "Mardi", court: "Mar" },
  { numero: 3, libelle: "Mercredi", court: "Mer" },
  { numero: 4, libelle: "Jeudi", court: "Jeu" },
  { numero: 5, libelle: "Vendredi", court: "Ven" },
  { numero: 6, libelle: "Samedi", court: "Sam" },
  { numero: 7, libelle: "Dimanche", court: "Dim" },
] as const;

export const JOURS_COURS_DEFAUT = [1, 2, 3, 4, 5, 6] as const;
