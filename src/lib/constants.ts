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

/** Les 5 classes socles utilisées pour les apprenants. */
export const CLASSES_SOCLES = ["3ème", "PS", "PA4", "TS", "TA4"] as const;

export type ClasseSocleNom = (typeof CLASSES_SOCLES)[number];

/** Spécialités prédéfinies par classe socle (avec possibilité d'en saisir d'autres). */
export const SPECIALITES_PAR_CLASSE_SOCLE: Record<ClasseSocleNom, readonly string[]> = {
  "3ème": ["ESP", "ALL"],
  PA4: ["ESP", "ALL"],
  TA4: ["ESP", "ALL"],
  PS: ["C", "D"],
  TS: ["C", "D"],
};

const SPECIALITES_CANONIQUES = new Set(["ALL", "ESP", "C", "D"]);

export function normaliserSpecialite(brut?: string | null): string | null {
  if (!brut) return null;
  const propre = brut.trim().replace(/\s+/g, " ");
  if (!propre) return null;
  const maj = propre.toUpperCase();
  if (SPECIALITES_CANONIQUES.has(maj)) return maj;
  return propre;
}

const DECOMPOSITION_CLASSE_SPECIALITE: Partial<
  Record<ClasseNom, { classe: ClasseSocleNom; specialite: string }>
> = {
  "3èmeALL": { classe: "3ème", specialite: "ALL" },
  "3èmeESP": { classe: "3ème", specialite: "ESP" },
  PC: { classe: "PS", specialite: "C" },
  PD: { classe: "PS", specialite: "D" },
  PA4ALL: { classe: "PA4", specialite: "ALL" },
  PA4ESP: { classe: "PA4", specialite: "ESP" },
  TC: { classe: "TS", specialite: "C" },
  TD: { classe: "TS", specialite: "D" },
  TA4ALL: { classe: "TA4", specialite: "ALL" },
  TA4ESP: { classe: "TA4", specialite: "ESP" },
};

const COMPOSITION_CLASSE_EFFECTIVE: Record<string, ClasseNom> = {
  "3ème::ALL": "3èmeALL",
  "3ème::ESP": "3èmeESP",
  "PS::C": "PC",
  "PS::D": "PD",
  "PA4::ALL": "PA4ALL",
  "PA4::ESP": "PA4ESP",
  "TS::C": "TC",
  "TS::D": "TD",
  "TA4::ALL": "TA4ALL",
  "TA4::ESP": "TA4ESP",
};

/** Normalise un couple (classe, specialite) vers la classe socle + spécialité. */
export function extraireClasseEtSpecialite(
  classe: ClasseNom,
  specialite?: string | null,
): { classe: ClasseSocleNom; specialite: string | null } {
  const decomp = DECOMPOSITION_CLASSE_SPECIALITE[classe];
  if (decomp) {
    return {
      classe: decomp.classe,
      specialite: normaliserSpecialite(specialite) ?? decomp.specialite,
    };
  }
  return {
    classe: classe as ClasseSocleNom,
    specialite: normaliserSpecialite(specialite),
  };
}

/**
 * Résout la classe effective (parmi les 15 classes de cours/statistiques) d'un apprenant
 * à partir de sa classe socle et de sa spécialité.
 * Les spécialités hors filières privilégiées (ex. Chinoise, Italienne, SES, Technique)
 * se rattachent à leur classe socle (3ème, PS, PA4, TS, TA4).
 */
export function resoudreClasseEffectiveApprenant(
  classe: ClasseNom,
  specialite?: string | null,
): ClasseNom {
  const norm = extraireClasseEtSpecialite(classe, specialite);
  if (!norm.specialite) return norm.classe;
  const cle = `${norm.classe}::${norm.specialite.toUpperCase()}`;
  return COMPOSITION_CLASSE_EFFECTIVE[cle] ?? norm.classe;
}

/** Formate l'affichage lisible « Classe Spécialité » (ex. « 3ème ALL », « PA4 SES »). */
export function formaterClasseSpecialite(
  classe: ClasseNom,
  specialite?: string | null,
): string {
  const norm = extraireClasseEtSpecialite(classe, specialite);
  return norm.specialite ? `${norm.classe} ${norm.specialite}` : norm.classe;
}

export const FILTRE_TRONC_COMMUN = "TRONC_COMMUN" as const;

function extraireItemClasseSpecialite(
  item: ClasseNom | { classe: ClasseNom; specialite?: string | null },
) {
  return typeof item === "string"
    ? extraireClasseEtSpecialite(item)
    : extraireClasseEtSpecialite(item.classe, item.specialite);
}

/**
 * Liste les spécialités (et la présence éventuelle du tronc commun)
 * pour un ensemble de classes de cours/matières filtrées par classe socle.
 */
export function listerSpecialitesPourCours(
  classes: ReadonlyArray<ClasseNom | { classe: ClasseNom; specialite?: string | null }>,
  filtreClasse: string,
): { aTroncCommun: boolean; specialites: string[] } {
  let aTroncCommun = false;
  const map = new Map<string, string>();
  for (const cl of classes) {
    const { classe, specialite } = extraireItemClasseSpecialite(cl);
    if (filtreClasse !== "TOUTES" && classe !== filtreClasse) continue;
    if (!specialite) {
      aTroncCommun = true;
    } else {
      const cle = specialite.toUpperCase();
      if (!map.has(cle)) map.set(cle, specialite);
    }
  }
  return {
    aTroncCommun,
    specialites: Array.from(map.values()).sort((a, b) => a.localeCompare(b, "fr")),
  };
}

/**
 * Indique si une classe de cours/matière correspond aux filtres (classe socle + spécialité).
 */
export function correspondFiltreCoursClasseSpecialite(
  classeItem: ClasseNom | { classe: ClasseNom; specialite?: string | null },
  filtreClasse: string,
  filtreSpecialite: string,
): boolean {
  const { classe, specialite } = extraireItemClasseSpecialite(classeItem);
  if (filtreClasse !== "TOUTES" && classe !== filtreClasse) return false;
  if (filtreSpecialite === "TOUTES") return true;
  if (filtreSpecialite === FILTRE_TRONC_COMMUN) return specialite === null;
  return (specialite ?? "").toUpperCase() === filtreSpecialite.toUpperCase();
}

/** Classes mises en avant prioritairement sur le tableau de bord. */
export const CLASSES_PRIORITAIRES: readonly ClasseNom[] = CLASSES_SOCLES;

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

/**
 * Indique si deux couples (classe, specialite) partagent des élèves
 * (même classe socle et au moins l'un est en tronc commun, ou même spécialité).
 */
export function classesSpecialitesPartagentEleves(
  a: { classe: ClasseNom; specialite?: string | null },
  b: { classe: ClasseNom; specialite?: string | null },
): boolean {
  const na = extraireClasseEtSpecialite(a.classe, a.specialite);
  const nb = extraireClasseEtSpecialite(b.classe, b.specialite);
  if (na.classe !== nb.classe) return false;
  if (!na.specialite || !nb.specialite) return true;
  return na.specialite.toUpperCase() === nb.specialite.toUpperCase();
}

/**
 * Indique si un apprenant inscrit en (classe, specialite) suit une matière/évaluation.
 */
export function apprenantSuitMatiere(
  apprenant: { classe: ClasseNom; specialite?: string | null },
  matiere: { classe: ClasseNom; specialite?: string | null },
): boolean {
  const na = extraireClasseEtSpecialite(apprenant.classe, apprenant.specialite);
  const nm = extraireClasseEtSpecialite(matiere.classe, matiere.specialite);
  if (na.classe !== nm.classe) return false;
  if (!nm.specialite) return true;
  return (na.specialite ?? "").toUpperCase() === nm.specialite.toUpperCase();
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

/** Jours dont l'horaire des créneaux est fixé à 16:00 - 18:00 (Lundi, Mardi, Jeudi, Vendredi). */
export const JOURS_CRENEAU_FIXE = [1, 2, 4, 5] as const;
export const CRENEAU_FIXE_DEBUT = "16:00";
export const CRENEAU_FIXE_FIN = "18:00";

export function estJourCreneauFixe(jourSemaine: number): boolean {
  return (JOURS_CRENEAU_FIXE as readonly number[]).includes(jourSemaine);
}
