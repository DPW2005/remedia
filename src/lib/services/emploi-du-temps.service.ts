import {
  CLASSES_SOCLES,
  extraireClasseEtSpecialite,
  FILTRE_TRONC_COMMUN,
  JOURS_SEMAINE,
  normaliserSpecialite,
  SPECIALITES_PAR_CLASSE_SOCLE,
  type ClasseNom,
  type ClasseSocleNom,
} from "@/lib/constants";

export interface CreneauEdtDto {
  id: string;
  coursPlanifieId: string;
  jourSemaine: number; // 1..7
  heureDebut: string;
  heureFin: string;
  salle: string | null;
  matiereNom: string;
  classe: ClasseSocleNom;
  specialite: string | null;
  enseignantId: string;
  enseignantNomComplet: string;
  enseignantNom: string;
  departementId: string;
  departementNom: string;
}

export interface LigneClasseSpecialiteEdt {
  cle: string;
  classe: ClasseSocleNom;
  specialite: string | null;
}

/**
 * Construit la liste ordonnée des couples (Classe, Spécialité) à afficher dans l'emploi du temps
 * à partir des 10 filières privilégiées et des spécialités personnalisées présentes dans l'année.
 */
export function construireLignesClasseSpecialiteEdt(params: {
  couplesSupplementaires: Array<{ classe: ClasseNom; specialite?: string | null }>;
  filtreClasse: string;
  filtreSpecialite: string;
}): LigneClasseSpecialiteEdt[] {
  const { couplesSupplementaires, filtreClasse, filtreSpecialite } = params;

  if (filtreSpecialite === FILTRE_TRONC_COMMUN) {
    return CLASSES_SOCLES.filter((c) => filtreClasse === "TOUTES" || c === filtreClasse).map(
      (classe) => ({
        cle: `${classe}::__TRONC__`,
        classe,
        specialite: null,
      }),
    );
  }

  const parClasse = new Map<ClasseSocleNom, Map<string, string>>();
  for (const classe of CLASSES_SOCLES) {
    const mapSpec = new Map<string, string>();
    for (const spec of SPECIALITES_PAR_CLASSE_SOCLE[classe]) {
      mapSpec.set(spec.toUpperCase(), spec);
    }
    parClasse.set(classe, mapSpec);
  }

  for (const item of couplesSupplementaires) {
    const { classe, specialite } = extraireClasseEtSpecialite(item.classe, item.specialite);
    const norm = normaliserSpecialite(specialite);
    if (!norm) continue;
    const mapSpec = parClasse.get(classe);
    if (!mapSpec) continue;
    const cle = norm.toUpperCase();
    if (!mapSpec.has(cle)) {
      mapSpec.set(cle, norm);
    }
  }

  const resultat: LigneClasseSpecialiteEdt[] = [];
  for (const classe of CLASSES_SOCLES) {
    if (filtreClasse !== "TOUTES" && classe !== filtreClasse) continue;
    const mapSpec = parClasse.get(classe)!;
    const baseSet = new Set(SPECIALITES_PAR_CLASSE_SOCLE[classe].map((s) => s.toUpperCase()));
    const baseSpecs = Array.from(mapSpec.values()).filter((s) => baseSet.has(s.toUpperCase()));
    const customSpecs = Array.from(mapSpec.values())
      .filter((s) => !baseSet.has(s.toUpperCase()))
      .sort((a, b) => a.localeCompare(b, "fr"));

    for (const specialite of [...baseSpecs, ...customSpecs]) {
      if (
        filtreSpecialite !== "TOUTES" &&
        specialite.toUpperCase() !== filtreSpecialite.toUpperCase()
      ) {
        continue;
      }
      resultat.push({
        cle: `${classe}::${specialite}`,
        classe,
        specialite,
      });
    }
  }

  return resultat;
}

/**
 * Liste les spécialités disponibles pour le filtre de l'emploi du temps selon la classe socle choisie.
 */
export function listerSpecialitesEdt(
  couplesSupplementaires: Array<{ classe: ClasseNom; specialite?: string | null }>,
  filtreClasse: string,
): string[] {
  const lignes = construireLignesClasseSpecialiteEdt({
    couplesSupplementaires,
    filtreClasse,
    filtreSpecialite: "TOUTES",
  });
  const map = new Map<string, string>();
  for (const l of lignes) {
    if (!l.specialite) continue;
    const cle = l.specialite.toUpperCase();
    if (!map.has(cle)) map.set(cle, l.specialite);
  }
  return Array.from(map.values()).sort((a, b) => a.localeCompare(b, "fr"));
}

/**
 * Retourne les créneaux d'une cellule (ligne Classe/Spécialité + jour de la semaine),
 * en incluant les cours du tronc commun correspondant à la classe socle.
 */
export function getCreneauxCelluleEdt(
  creneaux: CreneauEdtDto[],
  ligne: LigneClasseSpecialiteEdt,
  jourNumero: number,
): CreneauEdtDto[] {
  return creneaux
    .filter((c) => {
      if (c.jourSemaine !== jourNumero || c.classe !== ligne.classe) return false;
      if (ligne.specialite === null) {
        return c.specialite === null;
      }
      if (c.specialite === null) return true;
      return c.specialite.toUpperCase() === ligne.specialite.toUpperCase();
    })
    .sort((a, b) => a.heureDebut.localeCompare(b.heureDebut));
}

/**
 * Retourne les jours de la semaine affichés (Lundi..Samedi + Dimanche uniquement si un créneau existe).
 */
export function getJoursAffichesEdt(creneaux: CreneauEdtDto[]) {
  const aDimanche = creneaux.some((c) => c.jourSemaine === 7);
  return JOURS_SEMAINE.filter((j) => j.numero <= 6 || aDimanche);
}

/**
 * Construit la grille tabulaire partagée entre l'aperçu UI et les exports PDF / Excel.
 */
export function construireGrilleExportEdt(params: {
  creneaux: CreneauEdtDto[];
  lignes: LigneClasseSpecialiteEdt[];
}) {
  const jours = getJoursAffichesEdt(params.creneaux);
  const entetes = ["Classe", "Spécialité", ...jours.map((j) => j.libelle)];

  const lignesFormatees = params.lignes.map((ligne) => {
    const cellules = jours.map((j) => {
      const items = getCreneauxCelluleEdt(params.creneaux, ligne, j.numero);
      if (items.length === 0) return "—";
      return items
        .map((c) => {
          const prefixeTc =
            c.specialite === null && ligne.specialite !== null ? "[TC] " : "";
          return `${prefixeTc}${c.heureDebut}-${c.heureFin} ${c.matiereNom} (${c.enseignantNom}${c.salle ? `, ${c.salle}` : ""})`;
        })
        .join("\n");
    });

    return {
      classe: ligne.classe,
      specialite: ligne.specialite ?? "Tronc commun",
      cellules,
    };
  });

  return { jours, entetes, lignesFormatees };
}
