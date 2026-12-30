/**
 * Paramètres centralisés de conception des badges CRECK / CCRN.
 * Modifie les couleurs, dimensions, polices, espacements et textes fixes en un seul endroit :
 * l'aperçu à l'écran et le PDF vectoriel consomment exactement ces valeurs.
 */

export const BADGE_REGLEMENT_TEXTE_DEFAUT = `Introduction : Le présent règlement intérieur fixe le cadre disciplinaire des cours du CRECK. Le non-respect dudit règlement se résout en sanction comme il est spécifié.

1. La qualité d'élève s'acquiert par inscription et se perd par démission ou par exclusion.
2. Les cours débutent et s'achèvent par une prière suivant l'orthodoxie de la religion catholique romaine. Ainsi, les cours débutent en semaine (lundi à vendredi) à 16h00 et s'achèvent à 18h00. Et (samedi) à 8h00 et s'achèvent à 14h30.
3. Le retard est de 15min pour les élèves fréquentant les périphéries et de 25min pour les élèves éloignés. Les élèves devront toujours détenir les badges par devers eux sous peine de sanction.
4. Deux semaines d'absences non justifiées se résument à une exclusion définitive de l'élève à la suite une convocation au conseil de discipline.
5. Le silence dans les salles, le respect dû aux camarades et aux encadrants est de rigueur. Chaque élève est tenu de rester dans la salle. Il est strictement interdit de flâner ; même en cas de retard et d'absence de l'encadrant. Les élèves devront le cas échéant s'occuper à faire un travail bénéfique. Tout contrevenant s'expose à des sanctions graves.
6. Tout élève traduit au conseil de discipline plus d'une fois est purement et simplement exclu des cours du CRECK.
7. Les devoirs, la participation aux cours et aux activités organisées par la commission ou initiées par elle son obligatoire. En cas d'empêchement pour motif fondé, une lettre à l'attention de la commission des cours doit être adressée 24H au moins à l'avance.
8. Le port de la tenue (pendant le temps des classes) est obligatoire pour les candidats scolarisés, sauf en cas de motif fondé.
9. Les élèves doivent s'habiller décemment, entièrement couvert (sandales, les collants, culottes, démembrés, DVD…) sont proscrits.
10. Les sonneries de portable ou tout autre élément perturbateur seront sanctionnés avec rigueur.
11. L'apparence physique doit être bien soignée (coiffure décente, tenue propre et présentable et propreté physique).
12. Le non-respect dudit règlement intérieur soumet le contrevenant aux sanctions susmentionnées.`;

export const BADGE_TEMPLATE = {
  /** Dimensions A4 portrait en millimètres */
  a4: {
    largeurMm: 210,
    hauteurMm: 297,
    margeMinMm: 10,
    colonnes: 2,
    lignes: 2,
    parFeuille: 4,
  },
  /** Dimensions par défaut d'un badge (format B7) */
  dimensionsDefaut: {
    largeurMm: 88,
    hauteurMm: 125,
    ecartMm: 12,
  },
  /** Système de coordonnées vectorielles de référence (mm * 10 => 880 x 1250 unités pour B7) */
  viewBox: {
    largeur: 880,
    hauteur: 1250,
  },
  /** Palette fidèle aux maquettes CRECK / CCRN */
  couleurs: {
    fond: "#FFFFFF",
    vert: "#009900",
    vertFonce: "#007A00",
    bleuClasse: "#006BB6",
    sombre: "#2F2F2F",
    noir: "#111111",
    grisTexte: "#222222",
    grisPointille: "#333333",
    grisPointilleClair: "#D6F5D6",
    grisRepere: "#9CA3AF",
    blanc: "#FFFFFF",
    filigraneOpacite: 0.14,
  },
  /** Couleurs par défaut de la pastille CLASSE selon le niveau */
  couleursNiveauxDefaut: {
    "3ème": "#EAB308", // Jaune
    Première: "#DC2626", // Rouge
    Terminale: "#006BB6", // Bleu
  },
  /** Polices embarquées localement (Roboto dans pdfkit/svg-to-pdfkit + sans-serif/Roboto côté navigateur) */
  polices: {
    principale: "Roboto, 'Helvetica Neue', Arial, sans-serif",
    serifEntete: "Georgia, 'Times New Roman', serif",
  },
  textes: {
    organisationLignePrefixe: "Cercle de ",
    organisationMotSurligne: "réflexion",
    organisationLigneSuffixe: " des étudiants Catholiques de KONG",
    titreRecto: "BADGE D’ACCÈS",
    titreVerso: "RÈGLEMENT INTÉRIEUR DES COURS DE REMISE À NIVEAU",
    photoPlaceholder: "P H O T O",
    signaturePrefixePied: "Contacts CRECK :",
    contactsDefaut: "679 869 201 - 692 077 629 - 693 515 115",
    signatureRectoDefaut: "Le Responsable CCRN",
    signatureVerso: "Pour le CRECK, Le responsable de la CCRN",
    nonMaladeLibelle: "Non signalé",
    reglementDefaut: BADGE_REGLEMENT_TEXTE_DEFAUT,
  },
  /** Tailles typographiques de base dans le repère 880 × 1250 */
  tailles: {
    enteteCreck: 25,
    titreBadge: 48,
    libellePastille: 24,
    valeurChampMax: 36,
    valeurChampMultiMax: 22,
    valeurChampMin: 14,
    valeurPastilleMax: 31,
    valeurPastilleMultiMax: 22,
    valeurPastilleMin: 13,
    valeurMaladeMax: 26,
    valeurMaladeMultiMax: 19,
    valeurMaladeMin: 12.5,
    piedPage: 22,
    reglementTitre: 25,
    reglementIntro: 19.5,
    reglementArticle: 18.5,
    signatureVerso: 20,
  },
  reperesCoupe: {
    longueurMm: 4,
    decalageMm: 1.5,
    epaisseurPt: 0.45,
  },
} as const;

export interface CouleursNiveauxBadge {
  "3ème": string;
  Première: string;
  Terminale: string;
}

export function choisirCouleurTexteContraste(hex: string): string {
  const m = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return "#FFFFFF";
  const val = parseInt(m[1]!, 16);
  const r = (val >> 16) & 0xff;
  const g = (val >> 8) & 0xff;
  const b = val & 0xff;
  // Luminance perçue (YIQ) : seuil 155 pour garantir une lecture nette sur Jaune vs Rouge/Bleu
  const yiq = (r * 299 + g * 587 + b * 114) / 1000;
  return yiq >= 155 ? "#111111" : "#FFFFFF";
}

export interface ModeleBadgeConfig {
  largeurMm: number;
  hauteurMm: number;
  ecartMm: number;
  reglementTexte: string;
  contacts: string;
  signature: string;
  anneeLibelle: string;
  couleursNiveaux?: CouleursNiveauxBadge;
}
