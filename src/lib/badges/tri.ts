import { StatutApprenant } from "@prisma/client";
import {
  CLASSES_SOCLES,
  extraireClasseEtSpecialite,
  formaterClasseSpecialite,
  type ClasseNom,
  type ClasseSocleNom,
} from "@/lib/constants";
import { BADGE_TEMPLATE } from "./template";

export type NiveauBadge = "3ème" | "Première" | "Terminale";

export const NIVEAUX_BADGE: readonly NiveauBadge[] = ["3ème", "Première", "Terminale"] as const;

export const ORDRE_LOGIQUE_CLASSES: Record<ClasseSocleNom, number> = {
  "3ème": 0,
  PS: 1,
  PA4: 2,
  TS: 3,
  TA4: 4,
};

export const ORDRE_LOGIQUE_NIVEAUX: Record<NiveauBadge, number> = {
  "3ème": 0,
  Première: 1,
  Terminale: 2,
};

/**
 * Dérive le niveau scolaire à partir du code de classe socle.
 */
export function deriverNiveauDepuisClasse(classe: string): NiveauBadge {
  const normalise = classe.trim().toUpperCase();
  if (normalise === "TROISIEME" || normalise.startsWith("TROISIEME_") || normalise.startsWith("3ÈME") || normalise.startsWith("3EME")) {
    return "3ème";
  }
  const { classe: socle } = extraireClasseEtSpecialite(classe as ClasseNom);
  if (socle === "3ème") return "3ème";
  if (socle === "PS" || socle === "PA4") return "Première";
  return "Terminale";
}

export interface BadgeApprenantItem {
  id: string;
  nom: string;
  prenom: string;
  classe: ClasseSocleNom;
  niveau: NiveauBadge;
  specialite: string | null;
  classeAffichage: string;
  matriculeScolaire: string | null;
  etablissement: string;
  tuteurTelephone: string | null;
  malade: boolean;
  detailsMaladie: string | null;
  statut: StatutApprenant;
  aBadge: boolean;
  dateEnregistrementIso: string;
  dateEnregistrementFr: string;
}

export type ChampTriBadge =
  | "nom"
  | "prenom"
  | "classe"
  | "niveau"
  | "specialite"
  | "matricule"
  | "etablissement"
  | "dateEnregistrement";

export type SensTriBadge = "asc" | "desc";

export interface CritereTriBadge {
  champ: ChampTriBadge;
  sens: SensTriBadge;
}

export const CHAMPS_TRI_BADGE_VALIDES: readonly ChampTriBadge[] = [
  "nom",
  "prenom",
  "classe",
  "niveau",
  "specialite",
  "matricule",
  "etablissement",
  "dateEnregistrement",
];

export const LIBELLES_CHAMPS_TRI_BADGE: Record<ChampTriBadge, string> = {
  nom: "Nom",
  prenom: "Prénom",
  classe: "Classe",
  niveau: "Niveau",
  specialite: "Spécialité",
  matricule: "Matricule",
  etablissement: "Établissement",
  dateEnregistrement: "Date d'inscription",
};

export const TRIS_DEFAUT_BADGES: CritereTriBadge[] = [
  { champ: "nom", sens: "asc" },
  { champ: "prenom", sens: "asc" },
];

export interface FiltresBadges {
  niveau: "TOUS" | NiveauBadge;
  classe: "TOUTES" | ClasseSocleNom;
  specialite: "TOUTES" | string;
  statutBadge: "SANS" | "AVEC" | "TOUS";
  statutEleve: "ACTIF_DEFAUT" | "TOUS" | StatutApprenant;
  recherche: string;
}

export const FILTRES_BADGES_DEFAUT: FiltresBadges = {
  niveau: "TOUS",
  classe: "TOUTES",
  specialite: "TOUTES",
  statutBadge: "SANS",
  statutEleve: "ACTIF_DEFAUT",
  recherche: "",
};

function comparerChainesFr(a: string | null | undefined, b: string | null | undefined): number {
  const sa = (a ?? "").trim();
  const sb = (b ?? "").trim();
  if (!sa && !sb) return 0;
  if (!sa) return 1; // Valeurs vides en dernier en tri ascendant
  if (!sb) return -1;
  return sa.localeCompare(sb, "fr", { sensitivity: "base" });
}

function comparerCritere(a: BadgeApprenantItem, b: BadgeApprenantItem, champ: ChampTriBadge): number {
  switch (champ) {
    case "nom":
      return comparerChainesFr(a.nom, b.nom);
    case "prenom":
      return comparerChainesFr(a.prenom, b.prenom);
    case "classe":
      return ORDRE_LOGIQUE_CLASSES[a.classe] - ORDRE_LOGIQUE_CLASSES[b.classe];
    case "niveau":
      return ORDRE_LOGIQUE_NIVEAUX[a.niveau] - ORDRE_LOGIQUE_NIVEAUX[b.niveau];
    case "specialite":
      return comparerChainesFr(a.specialite, b.specialite);
    case "matricule":
      return comparerChainesFr(a.matriculeScolaire, b.matriculeScolaire);
    case "etablissement":
      return comparerChainesFr(a.etablissement, b.etablissement);
    case "dateEnregistrement":
      return a.dateEnregistrementIso.localeCompare(b.dateEnregistrementIso);
  }
}

/**
 * Tri multi-critères partagé entre la liste à l'écran, l'aperçu A4 et l'API PDF serveur.
 * Ajoute systématiquement un départage final stable sur `id` croissant.
 */
export function trierApprenantsBadges<T extends BadgeApprenantItem>(
  liste: readonly T[],
  criteres: readonly CritereTriBadge[],
): T[] {
  const actifs = criteres.length > 0 ? criteres : TRIS_DEFAUT_BADGES;
  return [...liste].sort((a, b) => {
    for (const c of actifs) {
      const diff = comparerCritere(a, b, c.champ);
      if (diff !== 0) {
        return c.sens === "desc" ? -diff : diff;
      }
    }
    return a.id.localeCompare(b.id, "fr");
  });
}

/**
 * Filtre partagé entre l'interface Badges et l'API PDF serveur.
 * Par défaut : apprenants ACTIFS sans badge (`aBadge === false`).
 */
export function filtrerApprenantsBadges<T extends BadgeApprenantItem>(
  liste: readonly T[],
  filtres: FiltresBadges,
): T[] {
  const terme = filtres.recherche.trim().toLowerCase();
  return liste.filter((item) => {
    if (filtres.statutEleve === "ACTIF_DEFAUT") {
      if (item.statut !== StatutApprenant.ACTIF) return false;
    } else if (filtres.statutEleve !== "TOUS") {
      if (item.statut !== filtres.statutEleve) return false;
    }

    if (filtres.statutBadge === "SANS" && item.aBadge) return false;
    if (filtres.statutBadge === "AVEC" && !item.aBadge) return false;

    if (filtres.niveau !== "TOUS" && item.niveau !== filtres.niveau) return false;
    if (filtres.classe !== "TOUTES" && item.classe !== filtres.classe) return false;
    if (
      filtres.specialite !== "TOUTES" &&
      (item.specialite ?? "").toUpperCase() !== filtres.specialite.toUpperCase()
    ) {
      return false;
    }

    if (terme) {
      const cible = `${item.id} ${item.nom} ${item.prenom} ${item.matriculeScolaire ?? ""} ${item.etablissement}`.toLowerCase();
      if (!cible.includes(terme)) return false;
    }

    return true;
  });
}

export function formaterResumeTriBadges(criteres: readonly CritereTriBadge[]): string {
  const actifs = criteres.length > 0 ? criteres : TRIS_DEFAUT_BADGES;
  return actifs
    .map((c) => `${LIBELLES_CHAMPS_TRI_BADGE[c.champ]} ${c.sens === "asc" ? "↑" : "↓"}`)
    .join(", ");
}

export function parserCriteresTriUrl(brut: string | null | undefined): CritereTriBadge[] {
  if (!brut || !brut.trim()) return [...TRIS_DEFAUT_BADGES];
  const result: CritereTriBadge[] = [];
  const vus = new Set<ChampTriBadge>();
  for (const seg of brut.split(",")) {
    const [champRaw, sensRaw] = seg.trim().split(":");
    if (
      (CHAMPS_TRI_BADGE_VALIDES as readonly string[]).includes(champRaw ?? "") &&
      !vus.has(champRaw as ChampTriBadge)
    ) {
      const champ = champRaw as ChampTriBadge;
      vus.add(champ);
      result.push({
        champ,
        sens: sensRaw === "desc" ? "desc" : "asc",
      });
    }
  }
  return result.length > 0 ? result : [...TRIS_DEFAUT_BADGES];
}

export function serialiserCriteresTriUrl(criteres: readonly CritereTriBadge[]): string {
  const actifs = criteres.length > 0 ? criteres : TRIS_DEFAUT_BADGES;
  return actifs.map((c) => `${c.champ}:${c.sens}`).join(",");
}

export function decoderEtatBadgesUrl(searchParams: {
  get: (key: string) => string | null;
}): { filtres: FiltresBadges; tri: CritereTriBadge[] } {
  const niveauRaw = searchParams.get("niveau");
  const niveau: FiltresBadges["niveau"] =
    niveauRaw === "3ème" || niveauRaw === "Première" || niveauRaw === "Terminale"
      ? niveauRaw
      : "TOUS";

  const classeRaw = searchParams.get("classe");
  const classe: FiltresBadges["classe"] =
    classeRaw && (CLASSES_SOCLES as readonly string[]).includes(classeRaw)
      ? (classeRaw as ClasseSocleNom)
      : "TOUTES";

  const specialite = searchParams.get("specialite")?.trim() || "TOUTES";

  const badgeRaw = searchParams.get("badge");
  const statutBadge: FiltresBadges["statutBadge"] =
    badgeRaw === "AVEC" || badgeRaw === "TOUS" || badgeRaw === "SANS" ? badgeRaw : "SANS";

  const statutRaw = searchParams.get("statut");
  const statutEleve: FiltresBadges["statutEleve"] =
    statutRaw === "TOUS" ||
    statutRaw === StatutApprenant.ACTIF ||
    statutRaw === StatutApprenant.SUSPENDU ||
    statutRaw === StatutApprenant.EXCLU
      ? statutRaw
      : "ACTIF_DEFAUT";

  const recherche = searchParams.get("q") ?? "";
  const tri = parserCriteresTriUrl(searchParams.get("tri"));

  return {
    filtres: {
      niveau,
      classe,
      specialite,
      statutBadge,
      statutEleve,
      recherche,
    },
    tri,
  };
}

export function encoderEtatBadgesUrl(
  filtres: FiltresBadges,
  tri: readonly CritereTriBadge[],
): URLSearchParams {
  const sp = new URLSearchParams();
  if (filtres.niveau !== "TOUS") sp.set("niveau", filtres.niveau);
  if (filtres.classe !== "TOUTES") sp.set("classe", filtres.classe);
  if (filtres.specialite !== "TOUTES") sp.set("specialite", filtres.specialite);
  if (filtres.statutBadge !== "SANS") sp.set("badge", filtres.statutBadge);
  if (filtres.statutEleve !== "ACTIF_DEFAUT") sp.set("statut", filtres.statutEleve);
  if (filtres.recherche.trim()) sp.set("q", filtres.recherche.trim());
  const triStr = serialiserCriteresTriUrl(tri);
  if (triStr !== serialiserCriteresTriUrl(TRIS_DEFAUT_BADGES)) {
    sp.set("tri", triStr);
  }
  return sp;
}

/**
 * Découpe une liste ordonnée d'éléments en feuilles A4 de 4 emplacements (sans saut par classe).
 */
export function decouperEnFeuillesA4<T>(items: readonly T[]): Array<Array<T | null>> {
  if (items.length === 0) return [];
  const feuilles: Array<Array<T | null>> = [];
  for (let i = 0; i < items.length; i += 4) {
    const slice: Array<T | null> = [
      items[i] ?? null,
      items[i + 1] ?? null,
      items[i + 2] ?? null,
      items[i + 3] ?? null,
    ];
    feuilles.push(slice);
  }
  return feuilles;
}

export function calculerNombreFeuillesA4(nbBadges: number): number {
  if (nbBadges <= 0) return 0;
  return Math.ceil(nbBadges / BADGE_TEMPLATE.a4.parFeuille);
}

export interface EmplacementSlotA4 {
  index: number;
  ligne: number;
  colonne: number;
  xMm: number;
  yMm: number;
}

export interface GeometrieGrilleA4 {
  pageLargeurMm: number;
  pageHauteurMm: number;
  badgeLargeurMm: number;
  badgeHauteurMm: number;
  ecartMm: number;
  margeHorizontaleMm: number;
  margeVerticaleMm: number;
  margeMinimaleRespectee: boolean;
  slotsRecto: EmplacementSlotA4[];
  /** Emplacements symétriques (retournement sur le bord long / axe vertical centré) */
  slotsVerso: EmplacementSlotA4[];
}

/**
 * Calcule les coordonnées exactes en mm d'une grille 2×2 centrée sur A4 portrait (210 × 297 mm).
 */
export function calculerGrilleBadgesA4(
  badgeLargeurMm: number,
  badgeHauteurMm: number,
  ecartMm: number,
): GeometrieGrilleA4 {
  const pageLargeurMm = BADGE_TEMPLATE.a4.largeurMm;
  const pageHauteurMm = BADGE_TEMPLATE.a4.hauteurMm;
  const largeurTotale = badgeLargeurMm * 2 + ecartMm;
  const hauteurTotale = badgeHauteurMm * 2 + ecartMm;

  const margeHorizontaleMm = (pageLargeurMm - largeurTotale) / 2;
  const margeVerticaleMm = (pageHauteurMm - hauteurTotale) / 2;
  const margeMinimaleRespectee =
    margeHorizontaleMm >= BADGE_TEMPLATE.a4.margeMinMm &&
    margeVerticaleMm >= BADGE_TEMPLATE.a4.margeMinMm;

  const slotsRecto: EmplacementSlotA4[] = [];
  const slotsVerso: EmplacementSlotA4[] = [];

  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 2; col++) {
      const index = row * 2 + col;
      const xRecto = margeHorizontaleMm + col * (badgeLargeurMm + ecartMm);
      const y = margeVerticaleMm + row * (badgeHauteurMm + ecartMm);
      slotsRecto.push({ index, ligne: row, colonne: col, xMm: xRecto, yMm: y });

      // Miroir horizontal par rapport à l'axe vertical central pour impression recto-verso bord long
      const xVerso = pageLargeurMm - (xRecto + badgeLargeurMm);
      slotsVerso.push({
        index,
        ligne: row,
        colonne: 1 - col,
        xMm: xVerso,
        yMm: y,
      });
    }
  }

  return {
    pageLargeurMm,
    pageHauteurMm,
    badgeLargeurMm,
    badgeHauteurMm,
    ecartMm,
    margeHorizontaleMm,
    margeVerticaleMm,
    margeMinimaleRespectee,
    slotsRecto,
    slotsVerso,
  };
}

export function detecterDonneesManquantesBadge(item: BadgeApprenantItem): string[] {
  const manquants: string[] = [];
  if (!item.matriculeScolaire?.trim()) manquants.push("Matricule scolaire");
  if (!item.tuteurTelephone?.trim()) manquants.push("Contact parent");
  if (!item.etablissement?.trim()) manquants.push("Établissement");
  return manquants;
}

export function mapperApprenantVersBadgeItem(app: {
  id: string;
  nom: string;
  prenom: string;
  classeLibelle: string;
  specialite: string | null;
  matriculeScolaire: string | null;
  etablissement: string;
  tuteurTelephone: string | null;
  malade: boolean;
  detailsMaladie: string | null;
  statut: StatutApprenant;
  aBadge: boolean;
  dateEnregistrementIso: string;
  dateEnregistrementFr: string;
}): BadgeApprenantItem {
  const { classe, specialite } = extraireClasseEtSpecialite(
    app.classeLibelle as ClasseNom,
    app.specialite,
  );
  return {
    id: app.id,
    nom: app.nom,
    prenom: app.prenom,
    classe,
    niveau: deriverNiveauDepuisClasse(classe),
    specialite,
    classeAffichage: formaterClasseSpecialite(classe, specialite),
    matriculeScolaire: app.matriculeScolaire,
    etablissement: app.etablissement,
    tuteurTelephone: app.tuteurTelephone,
    malade: app.malade,
    detailsMaladie: app.detailsMaladie,
    statut: app.statut,
    aBadge: app.aBadge,
    dateEnregistrementIso: app.dateEnregistrementIso,
    dateEnregistrementFr: app.dateEnregistrementFr,
  };
}
