import {
  correspondFiltreCoursClasseSpecialite,
  type ClasseSocleNom,
} from "@/lib/constants";

export interface MatiereResultatInput {
  evaluationId: string;
  matiereNom: string;
  coefficient: number;
}

export interface ApprenantResultatInput {
  id: string;
  nom: string;
  prenom: string;
  classeAffichee?: string;
  /** Notes indexées par evaluationId ; null ou absent = note manquante (distincte de 0). */
  notesParEvaluation: Record<string, number | null | undefined>;
}

export type DecisionExamen = "Admis" | "Refusé" | "Incomplet";

export interface LigneResultatExamen {
  apprenantId: string;
  nom: string;
  prenom: string;
  classeAffichee?: string;
  notes: Record<string, number | null>;
  moyenne: number | null;
  rang: number | null;
  decision: DecisionExamen;
  incomplet: boolean;
  matieresManquantes: string[];
}

/**
 * Calcule les résultats d'un examen pour une classe :
 * - Moyenne pondérée par les coefficients (sur 20, 2 décimales)
 * - Apprenants avec note manquante placés EN HAUT avec mention « Incomplet »
 * - Classement standard avec ex aequo (1, 1, 3...)
 * - Décision « Admis » si moyenne >= seuilAdmission, sinon « Refusé »
 */
export function calculerResultatsExamenClasse(params: {
  matieres: MatiereResultatInput[];
  apprenants: ApprenantResultatInput[];
  seuilAdmission?: number;
  remplacerManquantesParZero?: boolean;
}): LigneResultatExamen[] {
  const seuil = params.seuilAdmission ?? 10;
  const totalCoefficients = params.matieres.reduce((acc, m) => acc + m.coefficient, 0);

  const incomplets: LigneResultatExamen[] = [];
  const complets: LigneResultatExamen[] = [];

  for (const app of params.apprenants) {
    const notes: Record<string, number | null> = {};
    const matieresManquantes: string[] = [];
    let sommePonderee = 0;

    for (const mat of params.matieres) {
      const brut = app.notesParEvaluation[mat.evaluationId];
      const estManquante = brut === null || brut === undefined || Number.isNaN(brut);
      if (estManquante && !params.remplacerManquantesParZero) {
        notes[mat.evaluationId] = null;
        matieresManquantes.push(mat.matiereNom);
      } else {
        const val = estManquante ? 0 : Math.round(brut * 100) / 100;
        notes[mat.evaluationId] = val;
        sommePonderee += val * mat.coefficient;
      }
    }

    if (params.matieres.length === 0 || matieresManquantes.length > 0 || totalCoefficients <= 0) {
      incomplets.push({
        apprenantId: app.id,
        nom: app.nom,
        prenom: app.prenom,
        ...(app.classeAffichee ? { classeAffichee: app.classeAffichee } : {}),
        notes,
        moyenne: null,
        rang: null,
        decision: "Incomplet",
        incomplet: true,
        matieresManquantes,
      });
    } else {
      const moyenne = Math.round((sommePonderee / totalCoefficients) * 100) / 100;
      complets.push({
        apprenantId: app.id,
        nom: app.nom,
        prenom: app.prenom,
        ...(app.classeAffichee ? { classeAffichee: app.classeAffichee } : {}),
        notes,
        moyenne,
        rang: null,
        decision: moyenne >= seuil ? "Admis" : "Refusé",
        incomplet: false,
        matieresManquantes: [],
      });
    }
  }

  incomplets.sort((a, b) =>
    `${a.nom} ${a.prenom}`.localeCompare(`${b.nom} ${b.prenom}`, "fr"),
  );

  complets.sort((a, b) => {
    const diff = (b.moyenne ?? 0) - (a.moyenne ?? 0);
    if (diff !== 0) return diff;
    return `${a.nom} ${a.prenom}`.localeCompare(`${b.nom} ${b.prenom}`, "fr");
  });

  // Classement standard avec ex aequo (1, 1, 3...)
  let dernierRang = 0;
  let derniereMoyenne: number | null = null;
  for (let i = 0; i < complets.length; i++) {
    const ligne = complets[i]!;
    if (derniereMoyenne !== null && ligne.moyenne === derniereMoyenne) {
      ligne.rang = dernierRang;
    } else {
      dernierRang = i + 1;
      ligne.rang = dernierRang;
      derniereMoyenne = ligne.moyenne;
    }
  }

  return [...incomplets, ...complets];
}

export function calculerStatsEvaluation(valeurs: Array<number | null>): {
  saisies: number;
  manquantes: number;
  moyenne: number | null;
  min: number | null;
  max: number | null;
} {
  const valides = valeurs.filter((v): v is number => v !== null && Number.isFinite(v));
  const manquantes = valeurs.length - valides.length;
  if (valides.length === 0) {
    return { saisies: 0, manquantes, moyenne: null, min: null, max: null };
  }
  const somme = valides.reduce((a, b) => a + b, 0);
  return {
    saisies: valides.length,
    manquantes,
    moyenne: Math.round((somme / valides.length) * 100) / 100,
    min: Math.min(...valides),
    max: Math.max(...valides),
  };
}

export type StatutEvaluation = "REMPLIE" | "INCOMPLETE" | "VIDE";

/**
 * Détermine l'état de saisie des notes d'une évaluation selon l'effectif attendu :
 * - VIDE : 0 note saisie
 * - REMPLIE : toutes les notes attendues sont saisies (avec au moins 1 apprenant attendu)
 * - INCOMPLETE : au moins 1 note saisie mais il en manque encore
 */
export function determinerStatutEvaluation(
  nbNotesSaisies: number,
  nbApprenantsAttendus: number,
): StatutEvaluation {
  if (nbNotesSaisies <= 0) return "VIDE";
  if (nbApprenantsAttendus > 0 && nbNotesSaisies >= nbApprenantsAttendus) {
    return "REMPLIE";
  }
  return "INCOMPLETE";
}

/**
 * Filtre les évaluations d'un examen selon la classe socle, la spécialité (ou tronc commun)
 * et l'état de saisie (REMPLIE / INCOMPLETE / VIDE).
 */
export function filtrerEvaluationsExamen<
  T extends {
    classe: ClasseSocleNom;
    specialite: string | null;
    statut: StatutEvaluation;
  },
>(
  evaluations: readonly T[],
  filtres: {
    classe: string;
    specialite: string;
    statut: string;
  },
): T[] {
  return evaluations.filter((ev) => {
    if (!correspondFiltreCoursClasseSpecialite(ev, filtres.classe, filtres.specialite)) {
      return false;
    }
    if (filtres.statut !== "TOUS" && ev.statut !== filtres.statut) {
      return false;
    }
    return true;
  });
}

/**
 * Calcule les indicateurs agrégés d'un tableau de délibération.
 */
export function calculerStatsResultatsExamen(lignes: readonly LigneResultatExamen[]) {
  const admis = lignes.filter((l) => l.decision === "Admis").length;
  const refuses = lignes.filter((l) => l.decision === "Refusé").length;
  const incomplets = lignes.filter((l) => l.incomplet).length;
  const complets = admis + refuses;
  return {
    totalApprenants: lignes.length,
    admis,
    refuses,
    incomplets,
    tauxReussite: complets === 0 ? 0 : Math.round((admis / complets) * 1000) / 10,
  };
}

/**
 * Trie les lignes de résultats selon la colonne et le sens (asc/desc) actifs dans le tableau.
 */
export function trierResultatsExamen(
  lignes: readonly LigneResultatExamen[],
  sortBy?: string | null,
  sortDir?: "asc" | "desc" | null,
): LigneResultatExamen[] {
  const copie = [...lignes];
  if (!sortBy) return copie;
  const dir = sortDir === "desc" ? -1 : 1;

  const comparerNom = (a: LigneResultatExamen, b: LigneResultatExamen) =>
    `${a.nom} ${a.prenom}`.localeCompare(`${b.nom} ${b.prenom}`, "fr");

  return copie.sort((a, b) => {
    let diff = 0;
    if (sortBy === "apprenantId") {
      diff = a.apprenantId.localeCompare(b.apprenantId, "fr");
    } else if (sortBy === "nomComplet") {
      diff = comparerNom(a, b);
    } else if (sortBy.startsWith("ev_")) {
      const evId = sortBy.slice(3);
      diff = (a.notes[evId] ?? -1) - (b.notes[evId] ?? -1);
    } else if (sortBy === "moyenne") {
      diff = (a.moyenne ?? -1) - (b.moyenne ?? -1);
    } else if (sortBy === "rang") {
      diff = (a.rang ?? Number.MAX_SAFE_INTEGER) - (b.rang ?? Number.MAX_SAFE_INTEGER);
    } else if (sortBy === "decision") {
      diff = a.decision.localeCompare(b.decision, "fr");
    }
    if (diff !== 0) return diff * dir;
    return comparerNom(a, b);
  });
}

export type TriSaisieNotes = "nom_asc" | "nom_desc" | "id_asc" | "id_desc";

/**
 * Trie les apprenants d'une évaluation par ID (ordre numérique naturel) ou par Nom,
 * en sens croissant ou décroissant, avec départage stable sur l'ID.
 */
export function trierApprenantsEvaluation<
  T extends { id: string; nom: string; prenom: string },
>(apprenants: readonly T[], tri?: string | null): T[] {
  const copie = [...apprenants];
  const mode: TriSaisieNotes =
    tri === "nom_desc" || tri === "id_asc" || tri === "id_desc" ? tri : "nom_asc";

  return copie.sort((a, b) => {
    if (mode === "id_asc" || mode === "id_desc") {
      const cmp = a.id.localeCompare(b.id, "fr", { numeric: true });
      if (cmp !== 0) return mode === "id_desc" ? -cmp : cmp;
      return `${a.nom} ${a.prenom}`.localeCompare(`${b.nom} ${b.prenom}`, "fr");
    }

    const cmpNom = `${a.nom} ${a.prenom}`.localeCompare(`${b.nom} ${b.prenom}`, "fr");
    if (cmpNom !== 0) return mode === "nom_desc" ? -cmpNom : cmpNom;
    return a.id.localeCompare(b.id, "fr", { numeric: true });
  });
}
