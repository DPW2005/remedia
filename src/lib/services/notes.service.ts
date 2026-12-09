export interface MatiereResultatInput {
  evaluationId: string;
  matiereNom: string;
  coefficient: number;
}

export interface ApprenantResultatInput {
  id: string;
  nom: string;
  prenom: string;
  /** Notes indexées par evaluationId ; null ou absent = note manquante (distincte de 0). */
  notesParEvaluation: Record<string, number | null | undefined>;
}

export type DecisionExamen = "Admis" | "Refusé" | "Incomplet";

export interface LigneResultatExamen {
  apprenantId: string;
  nom: string;
  prenom: string;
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
      if (brut === null || brut === undefined || Number.isNaN(brut)) {
        notes[mat.evaluationId] = null;
        matieresManquantes.push(mat.matiereNom);
      } else {
        const val = Math.round(brut * 100) / 100;
        notes[mat.evaluationId] = val;
        sommePonderee += val * mat.coefficient;
      }
    }

    if (params.matieres.length === 0 || matieresManquantes.length > 0 || totalCoefficients <= 0) {
      incomplets.push({
        apprenantId: app.id,
        nom: app.nom,
        prenom: app.prenom,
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
