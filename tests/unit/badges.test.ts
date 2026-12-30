import { StatutApprenant } from "@prisma/client";
import { describe, expect, it } from "vitest";
import {
  BADGE_TEMPLATE,
  choisirCouleurTexteContraste,
  type ModeleBadgeConfig,
} from "@/lib/badges/template";
import {
  ajusterTexteLong,
  formaterPrenomsBadge,
  mettreEnPageReglementVerso,
} from "@/lib/badges/texte";
import {
  calculerGrilleBadgesA4,
  calculerNombreFeuillesA4,
  decouperEnFeuillesA4,
  deriverNiveauDepuisClasse,
  detecterDonneesManquantesBadge,
  filtrerApprenantsBadges,
  mapperApprenantVersBadgeItem,
  trierApprenantsBadges,
  type BadgeApprenantItem,
  type CritereTriBadge,
  type FiltresBadges,
} from "@/lib/badges/tri";
import { genererPdfBadgesDuplex } from "@/lib/badges/pdf";
import { parametresGenerauxSchema } from "@/lib/validators/admin";
import { validerLignesApprenants } from "@/lib/services/import.service";

function creerItem(
  index: number,
  overrides: Partial<{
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
  }> = {},
): BadgeApprenantItem {
  const num = String(index).padStart(4, "0");
  return mapperApprenantVersBadgeItem({
    id: overrides.id ?? `REM-2026-${num}`,
    nom: overrides.nom ?? `NOM${num}`,
    prenom: overrides.prenom ?? `Prénom${num}`,
    classeLibelle: overrides.classeLibelle ?? "PS",
    specialite: overrides.specialite === undefined ? "C" : overrides.specialite,
    matriculeScolaire:
      overrides.matriculeScolaire === undefined
        ? `26MAT${num}`
        : overrides.matriculeScolaire,
    etablissement: overrides.etablissement ?? "Lycée Général Leclerc",
    tuteurTelephone:
      overrides.tuteurTelephone === undefined ? "677000100" : overrides.tuteurTelephone,
    malade: overrides.malade ?? false,
    detailsMaladie: overrides.detailsMaladie ?? null,
    statut: overrides.statut ?? StatutApprenant.ACTIF,
    aBadge: overrides.aBadge ?? false,
    dateEnregistrementIso: overrides.dateEnregistrementIso ?? "2026-09-15",
    dateEnregistrementFr: "15/09/2026",
  });
}

const CONFIG_TEST: ModeleBadgeConfig = {
  largeurMm: BADGE_TEMPLATE.dimensionsDefaut.largeurMm,
  hauteurMm: BADGE_TEMPLATE.dimensionsDefaut.hauteurMm,
  ecartMm: BADGE_TEMPLATE.dimensionsDefaut.ecartMm,
  reglementTexte: BADGE_TEMPLATE.textes.reglementDefaut,
  contacts: BADGE_TEMPLATE.textes.contactsDefaut,
  signature: BADGE_TEMPLATE.textes.signatureRectoDefaut,
  anneeLibelle: "2026 - 2027",
};

describe("gestion et impression des badges", () => {
  it("découpe correctement en lots de 4 et calcule le nombre de feuilles A4 (0, 1, 4, 5, 40, 41)", () => {
    const cas: Array<[number, number]> = [
      [0, 0],
      [1, 1],
      [4, 1],
      [5, 2],
      [40, 10],
      [41, 11],
    ];
    for (const [nbEleves, nbFeuillesAttendu] of cas) {
      const items = Array.from({ length: nbEleves }, (_, i) => creerItem(i + 1));
      const feuilles = decouperEnFeuillesA4(items);
      expect(calculerNombreFeuillesA4(nbEleves)).toBe(nbFeuillesAttendu);
      expect(feuilles).toHaveLength(nbFeuillesAttendu);
      if (feuilles.length > 0) {
        for (const f of feuilles) {
          expect(f).toHaveLength(4);
        }
      }
    }
  });

  it("fait correspondre les classes socles aux niveaux et spécialités", () => {
    expect(deriverNiveauDepuisClasse("3ème")).toBe("3ème");
    expect(deriverNiveauDepuisClasse("TROISIEME")).toBe("3ème");
    expect(deriverNiveauDepuisClasse("PS")).toBe("Première");
    expect(deriverNiveauDepuisClasse("PA4")).toBe("Première");
    expect(deriverNiveauDepuisClasse("TS")).toBe("Terminale");
    expect(deriverNiveauDepuisClasse("TA4")).toBe("Terminale");

    const item = creerItem(1, { classeLibelle: "PC", specialite: null });
    expect(item.classe).toBe("PS");
    expect(item.niveau).toBe("Première");
    expect(item.specialite).toBe("C");
    expect(item.classeAffichage).toBe("PS C");
  });

  it("trie selon l'ordre logique des classes, en multi-critères et avec départage stable sur l'identifiant", () => {
    const jeud = [
      creerItem(10, { id: "REM-2026-0010", nom: "ZANG", classeLibelle: "TA4", specialite: "ALL" }),
      creerItem(2, { id: "REM-2026-0002", nom: "ATEBA", classeLibelle: "PS", specialite: "C" }),
      creerItem(5, { id: "REM-2026-0005", nom: "ATEBA", classeLibelle: "PS", specialite: "C" }),
      creerItem(3, { id: "REM-2026-0003", nom: "BELLA", classeLibelle: "3ème", specialite: "ESP" }),
      creerItem(7, { id: "REM-2026-0007", nom: "MBARGA", classeLibelle: "TS", specialite: "D" }),
      creerItem(6, { id: "REM-2026-0006", nom: "FOKOU", classeLibelle: "PA4", specialite: "ESP" }),
    ];

    const tries = trierApprenantsBadges(jeud, [
      { champ: "classe", sens: "asc" },
      { champ: "nom", sens: "asc" },
    ]);

    expect(tries.map((x) => `${x.classe}:${x.nom}:${x.id}`)).toEqual([
      "3ème:BELLA:REM-2026-0003",
      "PS:ATEBA:REM-2026-0002",
      "PS:ATEBA:REM-2026-0005",
      "PA4:FOKOU:REM-2026-0006",
      "TS:MBARGA:REM-2026-0007",
      "TA4:ZANG:REM-2026-0010",
    ]);

    const inverse = trierApprenantsBadges(jeud, [{ champ: "classe", sens: "desc" }]);
    expect(inverse[0]!.classe).toBe("TA4");
    expect(inverse[inverse.length - 1]!.classe).toBe("3ème");
  });

  it("exclut par défaut les élèves ayant déjà un badge ainsi que suspendus/exclus, et filtre par niveau/classe/spécialité", () => {
    const population = [
      creerItem(1, { classeLibelle: "3ème", specialite: "ALL", aBadge: false, statut: StatutApprenant.ACTIF }),
      creerItem(2, { classeLibelle: "3ème", specialite: "ALL", aBadge: true, statut: StatutApprenant.ACTIF }),
      creerItem(3, { classeLibelle: "PS", specialite: "C", aBadge: false, statut: StatutApprenant.SUSPENDU }),
      creerItem(4, { classeLibelle: "TS", specialite: "D", aBadge: false, statut: StatutApprenant.ACTIF }),
      creerItem(5, { classeLibelle: "PA4", specialite: "SES", aBadge: false, statut: StatutApprenant.EXCLU }),
    ];

    const defaut = filtrerApprenantsBadges(population, {
      niveau: "TOUS",
      classe: "TOUTES",
      specialite: "TOUTES",
      statutBadge: "SANS",
      statutEleve: "ACTIF_DEFAUT",
      recherche: "",
    });
    expect(defaut.map((x) => x.id)).toEqual(["REM-2026-0001", "REM-2026-0004"]);

    const premiereTousStatuts = filtrerApprenantsBadges(population, {
      niveau: "Première",
      classe: "TOUTES",
      specialite: "TOUTES",
      statutBadge: "TOUS",
      statutEleve: "TOUS",
      recherche: "",
    });
    expect(premiereTousStatuts.map((x) => x.id)).toEqual(["REM-2026-0003", "REM-2026-0005"]);

    const speSes = filtrerApprenantsBadges(population, {
      niveau: "TOUS",
      classe: "PA4",
      specialite: "ses",
      statutBadge: "TOUS",
      statutEleve: "TOUS",
      recherche: "",
    });
    expect(speSes.map((x) => x.id)).toEqual(["REM-2026-0005"]);
  });

  it("calcule la grille A4 centrée, les emplacements verso symétriques et valide les marges minimales", () => {
    const geo = calculerGrilleBadgesA4(88, 125, 12);
    expect(geo.margeMinimaleRespectee).toBe(true);
    expect(geo.margeHorizontaleMm).toBeCloseTo(11, 2);
    expect(geo.margeVerticaleMm).toBeCloseTo(17.5, 2);
    expect(geo.slotsRecto).toHaveLength(4);
    expect(geo.slotsVerso).toHaveLength(4);

    // Vérifier la symétrie horizontale recto <-> verso pour impression bord long
    expect(geo.slotsRecto[0]!.xMm + 88 + geo.slotsVerso[0]!.xMm).toBeCloseTo(210, 4);
    expect(geo.slotsRecto[1]!.xMm + 88 + geo.slotsVerso[1]!.xMm).toBeCloseTo(210, 4);
    expect(geo.slotsRecto[0]!.yMm).toBeCloseTo(geo.slotsVerso[0]!.yMm, 4);

    const tropGrand = parametresGenerauxSchema.safeParse({
      seuil_admission: 10,
      jours_cours: [1],
      nom_commission: "CCRN",
      nom_organisation: "CRECK",
      conservation_logs_jours: 180,
      conservation_corbeille_jours: 30,
      logs_lignes_defaut: 100,
      max_echecs_connexion: 5,
      duree_verrouillage_minutes: 15,
      delai_revocation_session_minutes: 120,
      delai_retard_appel_heures: 24,
      badge_largeur_mm: 94,
      badge_hauteur_mm: 138,
      badge_ecart_mm: 20,
    });
    expect(tropGrand.success).toBe(false);
  });

  it("ajuste les textes longs sans dépasser 2 lignes et tient le règlement dans le verso", () => {
    const longNom = ajusterTexteLong(
      "ESSOMBA MBARGA TCHUENTE JEAN-CHRISTOPHE DE LA CROIX",
      { largeurMax: 392, tailleMax: 23, tailleMin: 13.5, maxLignes: 2, gras: true },
    );
    expect(longNom.lignes.length).toBeGreaterThanOrEqual(1);
    expect(longNom.lignes.length).toBeLessThanOrEqual(2);
    expect(longNom.taillePolice).toBeGreaterThanOrEqual(13.5);

    // Vérification de la maximisation des polices remplies dans les limites des pastilles
    const nomCourt = ajusterTexteLong("MBALLA", {
      largeurMax: 406,
      tailleMax: BADGE_TEMPLATE.tailles.valeurChampMax,
      tailleMaxMultiLignes: BADGE_TEMPLATE.tailles.valeurChampMultiMax,
      tailleMin: BADGE_TEMPLATE.tailles.valeurChampMin,
      maxLignes: 2,
      gras: true,
    });
    expect(nomCourt.lignes).toEqual(["MBALLA"]);
    expect(nomCourt.taillePolice).toBe(BADGE_TEMPLATE.tailles.valeurChampMax);

    const etabCourt = ajusterTexteLong("Lycée de Biyem-Assi", {
      largeurMax: 488,
      tailleMax: BADGE_TEMPLATE.tailles.valeurPastilleMax,
      tailleMaxMultiLignes: BADGE_TEMPLATE.tailles.valeurPastilleMultiMax,
      tailleMin: BADGE_TEMPLATE.tailles.valeurPastilleMin,
      maxLignes: 2,
      gras: true,
    });
    expect(etabCourt.lignes).toEqual(["Lycée de Biyem-Assi"]);
    expect(etabCourt.taillePolice).toBe(BADGE_TEMPLATE.tailles.valeurPastilleMax);

    const longEtab = ajusterTexteLong(
      "COMPLEXE SCOLAIRE BILINGUE INTERNATIONAL LES HIRONDELLES DE YAOUNDE",
      {
        largeurMax: 488,
        tailleMax: BADGE_TEMPLATE.tailles.valeurPastilleMax,
        tailleMaxMultiLignes: BADGE_TEMPLATE.tailles.valeurPastilleMultiMax,
        tailleMin: BADGE_TEMPLATE.tailles.valeurPastilleMin,
        maxLignes: 2,
        gras: true,
      },
    );
    expect(longEtab.lignes.length).toBe(2);
    expect(longEtab.taillePolice).toBeLessThanOrEqual(
      BADGE_TEMPLATE.tailles.valeurPastilleMultiMax,
    );
    expect(longEtab.taillePolice).toBeGreaterThanOrEqual(
      BADGE_TEMPLATE.tailles.valeurPastilleMin,
    );

    expect(formaterPrenomsBadge("jean-claude marie")).toBe("Jean-Claude Marie");

    const verso = mettreEnPageReglementVerso(BADGE_TEMPLATE.textes.reglementDefaut, {
      yDepart: 120,
      yMax: 1126,
      largeurMax: 756,
    });
    expect(verso.lignes.length).toBeGreaterThan(15);
    const derniereY = verso.lignes[verso.lignes.length - 1]!.y;
    expect(derniereY).toBeLessThanOrEqual(1126);

    expect(BADGE_TEMPLATE.couleursNiveauxDefaut).toEqual({
      "3ème": "#EAB308",
      Première: "#DC2626",
      Terminale: "#006BB6",
    });
    expect(choisirCouleurTexteContraste("#EAB308")).toBe("#111111");
    expect(choisirCouleurTexteContraste("#DC2626")).toBe("#FFFFFF");
    expect(choisirCouleurTexteContraste("#006BB6")).toBe("#FFFFFF");

    const manquants = detecterDonneesManquantesBadge(
      creerItem(1, { matriculeScolaire: null, tuteurTelephone: null, etablissement: "" }),
    );
    expect(manquants).toEqual(["Matricule scolaire", "Contact parent", "Établissement"]);
  });

  it("garantit l'identité d'ordre entre liste, aperçu et PDF pour 40 élèves et génère un PDF valide en mémoire", async () => {
    const classes = ["TA4", "3ème", "TS", "PA4", "PS"] as const;
    const specs = ["ALL", "ESP", "C", "D", "SES"] as const;
    const dataset = Array.from({ length: 42 }, (_, idx) => {
      const i = idx + 1;
      return creerItem(i, {
        id: `REM-2026-${String(i).padStart(4, "0")}`,
        nom: `NOM_${String(50 - i).padStart(2, "0")}`,
        prenom: `Prenom${i}`,
        classeLibelle: classes[i % classes.length]!,
        specialite: specs[i % specs.length]!,
        aBadge: i > 40, // 40 actifs sans badge + 2 déjà badgés
        malade: i === 5,
        detailsMaladie: i === 5 ? "Asthme léger" : null,
      });
    });

    const combos: Array<{ filtres: FiltresBadges; tri: CritereTriBadge[] }> = [
      {
        filtres: {
          niveau: "TOUS",
          classe: "TOUTES",
          specialite: "TOUTES",
          statutBadge: "SANS",
          statutEleve: "ACTIF_DEFAUT",
          recherche: "",
        },
        tri: [
          { champ: "classe", sens: "asc" },
          { champ: "nom", sens: "asc" },
        ],
      },
      {
        filtres: {
          niveau: "Première",
          classe: "TOUTES",
          specialite: "TOUTES",
          statutBadge: "SANS",
          statutEleve: "ACTIF_DEFAUT",
          recherche: "",
        },
        tri: [{ champ: "nom", sens: "desc" }],
      },
    ];

    for (const { filtres, tri } of combos) {
      const listeOrdonnee = trierApprenantsBadges(filtrerApprenantsBadges(dataset, filtres), tri);
      const feuillesApercu = decouperEnFeuillesA4(listeOrdonnee);
      const ordreApercu = feuillesApercu
        .flat()
        .filter((x): x is BadgeApprenantItem => x !== null)
        .map((x) => x.id);
      expect(ordreApercu).toEqual(listeOrdonnee.map((x) => x.id));
    }

    // Génération réelle d'un PDF de 40 élèves -> 10 feuilles A4 -> 20 pages (Recto + Verso)
    const quarante = trierApprenantsBadges(
      filtrerApprenantsBadges(dataset, {
        niveau: "TOUS",
        classe: "TOUTES",
        specialite: "TOUTES",
        statutBadge: "SANS",
        statutEleve: "ACTIF_DEFAUT",
        recherche: "",
      }),
      [
        { champ: "classe", sens: "asc" },
        { champ: "nom", sens: "asc" },
      ],
    );
    expect(quarante).toHaveLength(40);

    const pdfBuf = await genererPdfBadgesDuplex({
      apprenants: quarante,
      config: CONFIG_TEST,
    });
    expect(pdfBuf.subarray(0, 5).toString()).toBe("%PDF-");

    // Compter les pages A4 dans le PDF brut : chaque page possède un objet /Type /Page (hors /Pages)
    const pdfLatin1 = pdfBuf.toString("latin1");
    const nbPages = (pdfLatin1.match(/\/Type\s*\/Page\b(?!s)/g) ?? []).length;
    expect(nbPages).toBe(20);
  }, 20_000);

  it("valide la colonne optionnelle a_son_badge lors de l'import Excel des apprenants", () => {
    const apercu = validerLignesApprenants(
      [
        {
          numeroLigne: 2,
          valeurs: {
            nom: "NDONG",
            prenom: "Luc",
            sexe: "M",
            date_naissance: "10/04/2009",
            classe: "PS",
            specialite: "C",
            etablissement: "Lycée de Kong",
            lieu_residence: "Kong",
            a_son_badge: "oui",
            malade: "NON",
          },
        },
        {
          numeroLigne: 3,
          valeurs: {
            nom: "EYENGA",
            prenom: "Marie",
            sexe: "F",
            date_naissance: "12/06/2009",
            classe: "3ème",
            specialite: "ESP",
            etablissement: "Lycée de Kong",
            lieu_residence: "Kong",
            a_son_badge: "PEUT-ETRE",
            malade: "NON",
          },
        },
      ],
      { identites: new Set(), matricules: new Set() },
    );
    expect(apercu.valides).toHaveLength(1);
    expect(apercu.valides[0]?.aBadge).toBe(true);
    expect(apercu.erreurs).toHaveLength(1);
  });
});
