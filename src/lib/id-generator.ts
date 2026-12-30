import { Classe, type Prisma } from "@prisma/client";
import {
  extraireClasseEtSpecialite,
  normaliserSpecialite,
  type ClasseNom,
  type ClasseSocleNom,
} from "./constants";

const PREFIXES_BASE_CLASSE: Record<ClasseSocleNom, string> = {
  "3ème": "3",
  PS: "P",
  PA4: "PA",
  TS: "T",
  TA4: "TA",
};

const CLASSIQUES_PAR_CLASSE: Record<ClasseSocleNom, Record<string, string>> = {
  "3ème": { ALL: "A", ESP: "E" },
  PA4: { ALL: "A", ESP: "E" },
  TA4: { ALL: "A", ESP: "E" },
  PS: { C: "C", D: "D" },
  TS: { C: "C", D: "D" },
};

const PREFIXES_CLASSE_RESERVES = new Set(["PS", "TS", "PA4", "TA4"]);

function echapperRegExp(texte: string): string {
  return texte.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function classeVersSocle(classe: Classe | string): ClasseSocleNom {
  switch (classe) {
    case Classe.TROISIEME:
    case "TROISIEME":
    case "3ème":
      return "3ème";
    case Classe.PS:
    case "PS":
      return "PS";
    case Classe.PA4:
    case "PA4":
      return "PA4";
    case Classe.TS:
    case "TS":
      return "TS";
    case Classe.TA4:
    case "TA4":
      return "TA4";
    default:
      return extraireClasseEtSpecialite(classe as ClasseNom).classe;
  }
}

function socleVersPrisma(socle: ClasseSocleNom): Classe {
  switch (socle) {
    case "3ème":
      return Classe.TROISIEME;
    case "PS":
      return Classe.PS;
    case "PA4":
      return Classe.PA4;
    case "TS":
      return Classe.TS;
    case "TA4":
      return Classe.TA4;
  }
}

function normaliserCleSpecialite(specialite: string): string {
  return (normaliserSpecialite(specialite) ?? specialite)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}

function extrairePrefixeDepuisIdExistant(id: string | undefined): string | null {
  if (!id) return null;
  const match = id.trim().toUpperCase().match(/^([A-Z0-9]+?)(\d{3,})$/);
  if (!match?.[1]) return null;
  // Ignorer l'ancien format REM-AAAA-XXXX (le tiret est de toute façon exclu)
  if (match[1].startsWith("REM")) return null;
  return match[1];
}

function choisirPrefixeLibrePourSpecialite(
  base: string,
  classeSocle: ClasseSocleNom,
  cleSpec: string,
  prefixesPris: Set<string>,
): string {
  const classiques = CLASSIQUES_PAR_CLASSE[classeSocle];
  const abrevClassique = classiques[cleSpec];
  if (abrevClassique) {
    return `${base}${abrevClassique}`;
  }

  // Sigles consacrés (ex. SES -> TSES, PASES, TASES...)
  if (cleSpec === "SES") {
    const cand = `${base}SES`;
    if (!prefixesPris.has(cand)) return cand;
  }

  const lettres = cleSpec || "X";
  for (let len = 1; len <= lettres.length; len++) {
    const cand = `${base}${lettres.slice(0, len)}`;
    if (!prefixesPris.has(cand) && !PREFIXES_CLASSE_RESERVES.has(cand)) {
      return cand;
    }
  }

  let index = 2;
  while (prefixesPris.has(`${base}${lettres}${index}`)) {
    index += 1;
  }
  return `${base}${lettres}${index}`;
}

/**
 * Calcule le préfixe d'identifiant élève pour une classe et une spécialité données
 * (ex. PC, PD, TC, TD, PAA, PAE, TAA, TAE, PAC, TAC, PAI, TAI, TSES, 3A, 3E...).
 * Si deux spécialités d'une même classe partagent la même initiale, une lettre
 * supplémentaire est ajoutée sur la spécialité la plus récente.
 */
export function resoudrePrefixeClasseSpecialite(
  classe: Classe | string,
  specialite?: string | null,
  existants: Array<{ specialite?: string | null; id?: string }> = [],
): string {
  const classeEntree: ClasseNom =
    classe === Classe.TROISIEME || classe === "TROISIEME"
      ? "3ème"
      : (classe as ClasseNom);
  const norm = extraireClasseEtSpecialite(classeEntree, specialite ?? undefined);
  const classeSocle = classeVersSocle(norm.classe);
  const base = PREFIXES_BASE_CLASSE[classeSocle];
  const cleCible = normaliserCleSpecialite(norm.specialite ?? "");

  const assignations = new Map<string, string>();
  const prefixesPris = new Set<string>();

  // Réserver en priorité les classiques de la classe (ALL/ESP ou C/D)
  for (const [specClassique, abrev] of Object.entries(CLASSIQUES_PAR_CLASSE[classeSocle])) {
    const pref = `${base}${abrev}`;
    assignations.set(specClassique, pref);
    prefixesPris.add(pref);
  }

  // Enregistrer les spécialités existantes dans l'ordre chronologique
  for (const item of existants) {
    if (!item.specialite) continue;
    const cleExist = normaliserCleSpecialite(item.specialite);
    if (!cleExist || assignations.has(cleExist)) continue;

    const prefId = extrairePrefixeDepuisIdExistant(item.id);
    if (prefId && prefId.startsWith(base) && !prefixesPris.has(prefId)) {
      assignations.set(cleExist, prefId);
      prefixesPris.add(prefId);
      continue;
    }

    const prefCalcule = choisirPrefixeLibrePourSpecialite(
      base,
      classeSocle,
      cleExist,
      prefixesPris,
    );
    assignations.set(cleExist, prefCalcule);
    prefixesPris.add(prefCalcule);
  }

  const dejaAssigne = assignations.get(cleCible);
  if (dejaAssigne) {
    return dejaAssigne;
  }

  return choisirPrefixeLibrePourSpecialite(base, classeSocle, cleCible, prefixesPris);
}

/**
 * Formate un identifiant apprenant à partir du préfixe classe+spécialité
 * et du rang d'inscription dans cette classe sur 3 chiffres (001 à 999+).
 */
export function formaterCodeApprenantParClasse(
  prefixe: string,
  sequence: number,
): string {
  return `${prefixe}${String(sequence).padStart(3, "0")}`;
}

/**
 * Formate l'ancien format d'identifiant structuré REM-AAAA-0001 (conservé pour compatibilité).
 */
export function formaterCodeApprenant(annee: number, sequence: number): string {
  return `REM-${annee}-${String(sequence).padStart(4, "0")}`;
}

/**
 * Détermine l'année de fin utilisée pour les matricules scolaires ou références annuelles
 * à partir de l'année scolaire active (ex. "2026-2027" -> 2027).
 */
export function extraireAnneeCodeApprenant(
  annee: {
    libelle?: string | null;
    dateFin?: Date | null;
    dateDebut?: Date | null;
  } | null | undefined,
): number {
  if (annee?.libelle) {
    const match = annee.libelle.match(/\b(\d{4})\s*[-/]\s*(\d{4})\b/);
    if (match?.[2]) {
      const deuxiemeAnnee = Number(match[2]);
      if (Number.isInteger(deuxiemeAnnee) && deuxiemeAnnee >= 2000 && deuxiemeAnnee <= 2999) {
        return deuxiemeAnnee;
      }
    }
  }
  if (annee?.dateFin instanceof Date && !Number.isNaN(annee.dateFin.getTime())) {
    return annee.dateFin.getUTCFullYear();
  }
  if (annee?.dateDebut instanceof Date && !Number.isNaN(annee.dateDebut.getTime())) {
    return annee.dateDebut.getUTCFullYear() + 1;
  }
  return new Date().getUTCFullYear();
}

/**
 * Génère atomiquement le prochain identifiant apprenant au format
 * <PREFIXE_CLASSE_SPECIALITE><RANG_3_CHIFFRES> (ex. PC001, PAC002, TSES001)
 * à l'intérieur d'une transaction Prisma.
 */
export async function genererProchainCodeApprenant(
  tx: Prisma.TransactionClient,
  params: {
    anneeScolaireId: string;
    classe: Classe | string;
    specialite?: string | null;
  },
): Promise<string> {
  const classeSocle = classeVersSocle(params.classe);
  const classePrisma = socleVersPrisma(classeSocle);

  const existantsClasse = await tx.apprenant.findMany({
    where: {
      anneeScolaireId: params.anneeScolaireId,
      classe: classePrisma,
    },
    select: {
      id: true,
      specialite: true,
      createdAt: true,
    },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  });

  const prefixe = resoudrePrefixeClasseSpecialite(
    classePrisma,
    params.specialite,
    existantsClasse,
  );

  const regexSeq = new RegExp(`^${echapperRegExp(prefixe)}(\\d+)$`);
  const memesPrefixe = await tx.apprenant.findMany({
    where: { id: { startsWith: prefixe } },
    select: { id: true },
  });

  let maxSeqExistant = 0;
  for (const row of memesPrefixe) {
    const match = row.id.match(regexSeq);
    if (match?.[1]) {
      const n = Number.parseInt(match[1], 10);
      if (Number.isFinite(n) && n > maxSeqExistant) {
        maxSeqExistant = n;
      }
    }
  }

  const cle = `apprenant_classe_${prefixe}`;
  const existantCompteur = await tx.compteurCode.findUnique({ where: { cle } });
  const compteur = !existantCompteur
    ? await tx.compteurCode.create({
        data: { cle, valeur: maxSeqExistant + 1 },
      })
    : existantCompteur.valeur < maxSeqExistant
      ? await tx.compteurCode.update({
          where: { cle },
          data: { valeur: maxSeqExistant + 1 },
        })
      : await tx.compteurCode.update({
          where: { cle },
          data: { valeur: { increment: 1 } },
        });

  return formaterCodeApprenantParClasse(prefixe, compteur.valeur);
}
