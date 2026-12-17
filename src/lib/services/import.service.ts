import { Sexe } from "@prisma/client";
import ExcelJS from "exceljs";
import {
  CLASSES_LISTE,
  extraireClasseEtSpecialite,
  normaliserSpecialite,
  type ClasseNom,
  type ClasseSocleNom,
} from "@/lib/constants";
import { formaterDate } from "@/lib/dates";

export type TypeImportExcel = "APPRENANTS" | "TUTEURS" | "NOTES";

export interface ErreurLigneImport {
  ligne: number;
  message: string;
}

export interface TuteurImportValide {
  ligne: number;
  nom: string;
  prenom: string;
  telephone: string;
  lieuResidence: string;
}

export interface ApprenantImportValide {
  ligne: number;
  nom: string;
  prenom: string;
  sexe: Sexe;
  dateNaissanceIso: string;
  classe: ClasseSocleNom;
  specialite: string | null;
  etablissement: string;
  matriculeScolaire: string | null;
  lieuResidence: string;
  aBadge: boolean;
  malade: boolean;
  detailsMaladie: string | null;
  tuteur?: {
    nom: string;
    prenom: string;
    telephone: string;
    lieuResidence: string;
  };
}

export interface NoteImportValide {
  ligne: number;
  apprenantId: string;
  evaluationId: string;
  examenNom: string;
  matiereNom: string;
  classe: ClasseNom;
  valeur: number | null;
}

export interface ApercuImport<T, K extends TypeImportExcel = TypeImportExcel> {
  type: K;
  totalLignes: number;
  valides: T[];
  erreurs: ErreurLigneImport[];
  doublons: ErreurLigneImport[];
}

export type ApercuImportResult =
  | ApercuImport<ApprenantImportValide, "APPRENANTS">
  | ApercuImport<TuteurImportValide, "TUTEURS">
  | ApercuImport<NoteImportValide, "NOTES">;

function nettoyerCellule(val: ExcelJS.CellValue): string {
  if (val === null || val === undefined) return "";
  if (val instanceof Date) return formaterDate(val);
  if (typeof val === "object" && "text" in val && typeof val.text === "string") {
    return val.text.trim();
  }
  if (typeof val === "object" && "result" in val && val.result !== undefined) {
    return String(val.result).trim();
  }
  return String(val).trim();
}

/**
 * Convertit une date jj/mm/aaaa ou AAAA-MM-JJ en ISO AAAA-MM-JJ.
 */
export function normaliserDateImport(brut: string): string | null {
  const s = brut.trim();
  const fr = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
  if (fr) {
    const j = Number(fr[1]);
    const m = Number(fr[2]);
    const a = Number(fr[3]);
    if (m >= 1 && m <= 12 && j >= 1 && j <= 31) {
      return `${a}-${String(m).padStart(2, "0")}-${String(j).padStart(2, "0")}`;
    }
    return null;
  }
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (iso) return s;
  return null;
}

export async function lireLignesFeuilleExcel(
  buffer: Buffer,
  nomFeuillePrefere: string,
): Promise<Array<{ numeroLigne: number; valeurs: Record<string, string> }>> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer as unknown as ArrayBuffer);

  const ws =
    wb.getWorksheet(nomFeuillePrefere) ??
    wb.worksheets[0];
  if (!ws) {
    throw new Error("Le fichier Excel ne contient aucune feuille lisible.");
  }

  const headerRow = ws.getRow(1);
  const headers: string[] = [];
  headerRow.eachCell({ includeEmpty: false }, (cell, colNumber) => {
    headers[colNumber] = nettoyerCellule(cell.value).toLowerCase();
  });

  const lignes: Array<{ numeroLigne: number; valeurs: Record<string, string> }> = [];
  for (let r = 2; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    const obj: Record<string, string> = {};
    let aContenu = false;
    headers.forEach((h, colIdx) => {
      if (!h) return;
      const v = nettoyerCellule(row.getCell(colIdx).value);
      if (v.length > 0) aContenu = true;
      obj[h] = v;
    });
    if (aContenu) {
      lignes.push({ numeroLigne: r, valeurs: obj });
    }
  }

  return lignes;
}

export function validerLignesTuteurs(
  lignes: Array<{ numeroLigne: number; valeurs: Record<string, string> }>,
  clesExistantes: Set<string>,
): ApercuImport<TuteurImportValide, "TUTEURS"> {
  const valides: TuteurImportValide[] = [];
  const erreurs: ErreurLigneImport[] = [];
  const doublons: ErreurLigneImport[] = [];
  const vusDansFichier = new Set<string>();

  for (const { numeroLigne, valeurs } of lignes) {
    const nom = (valeurs["nom"] ?? "").trim().toUpperCase();
    const prenom = (valeurs["prenom"] ?? "").trim();
    const telephone = (valeurs["telephone"] ?? "").trim();
    const lieuResidence = (valeurs["lieu_residence"] ?? "").trim();

    if (nom.length < 2 || prenom.length < 2) {
      erreurs.push({ ligne: numeroLigne, message: "Nom et prénom du tuteur requis (min. 2 car.)." });
      continue;
    }
    if (telephone.length < 6) {
      erreurs.push({ ligne: numeroLigne, message: "Téléphone invalide (min. 6 caractères)." });
      continue;
    }
    if (lieuResidence.length < 2) {
      erreurs.push({ ligne: numeroLigne, message: "Lieu de résidence requis." });
      continue;
    }

    const cle = `${nom}::${prenom.toUpperCase()}::${telephone}`;
    if (clesExistantes.has(cle) || vusDansFichier.has(cle)) {
      doublons.push({
        ligne: numeroLigne,
        message: `Tuteur en doublon : ${nom} ${prenom} (${telephone}).`,
      });
      continue;
    }

    vusDansFichier.add(cle);
    valides.push({ ligne: numeroLigne, nom, prenom, telephone, lieuResidence });
  }

  return {
    type: "TUTEURS",
    totalLignes: lignes.length,
    valides,
    erreurs,
    doublons,
  };
}

export function validerLignesApprenants(
  lignes: Array<{ numeroLigne: number; valeurs: Record<string, string> }>,
  existants: {
    identites: Set<string>; // NOM::PRENOM::AAAA-MM-JJ
    matricules: Set<string>;
  },
): ApercuImport<ApprenantImportValide, "APPRENANTS"> {
  const valides: ApprenantImportValide[] = [];
  const erreurs: ErreurLigneImport[] = [];
  const doublons: ErreurLigneImport[] = [];
  const vusIdentites = new Set<string>();
  const vusMatricules = new Set<string>();

  for (const { numeroLigne, valeurs } of lignes) {
    const nom = (valeurs["nom"] ?? "").trim().toUpperCase();
    const prenom = (valeurs["prenom"] ?? "").trim();
    const sexeBrut = (valeurs["sexe"] ?? "").trim().toUpperCase();
    const dateNaissIso = normaliserDateImport(valeurs["date_naissance"] ?? "");
    const classeBrut = (valeurs["classe"] ?? "").trim() as ClasseNom;
    const specialiteBrut = normaliserSpecialite(valeurs["specialite"] ?? "");
    const etablissement = (valeurs["etablissement"] ?? "").trim();
    const matricule = (valeurs["matricule_scolaire"] ?? "").trim() || null;
    const lieuResidence = (valeurs["lieu_residence"] ?? "").trim();
    const aBadgeBrut = (
      valeurs["a_son_badge"] ??
      valeurs["a_badge"] ??
      valeurs["a son badge"] ??
      valeurs["a son badge : oui / non"] ??
      ""
    )
      .trim()
      .toUpperCase();
    const maladeBrut = (valeurs["malade"] ?? "").trim().toUpperCase();
    const detailsMaladie = (valeurs["details_maladie"] ?? "").trim() || null;

    if (nom.length < 2 || prenom.length < 2) {
      erreurs.push({ ligne: numeroLigne, message: "Nom et prénom requis." });
      continue;
    }
    if (sexeBrut !== "M" && sexeBrut !== "F") {
      erreurs.push({ ligne: numeroLigne, message: "Le sexe doit être M ou F." });
      continue;
    }
    if (!dateNaissIso) {
      erreurs.push({
        ligne: numeroLigne,
        message: "Date de naissance invalide (attendu jj/mm/aaaa ou AAAA-MM-JJ).",
      });
      continue;
    }
    if (!(CLASSES_LISTE as readonly string[]).includes(classeBrut)) {
      erreurs.push({ ligne: numeroLigne, message: `Classe inconnue : « ${classeBrut} ».` });
      continue;
    }
    const { classe, specialite } = extraireClasseEtSpecialite(classeBrut, specialiteBrut);
    if (etablissement.length < 2 || lieuResidence.length < 2) {
      erreurs.push({
        ligne: numeroLigne,
        message: "Établissement et lieu de résidence requis.",
      });
      continue;
    }

    let aBadge = false;
    if (aBadgeBrut) {
      if (["OUI", "TRUE", "1", "VRAI", "YES"].includes(aBadgeBrut)) {
        aBadge = true;
      } else if (["NON", "FALSE", "0", "FAUX", "NO"].includes(aBadgeBrut)) {
        aBadge = false;
      } else {
        erreurs.push({
          ligne: numeroLigne,
          message: "La colonne a_son_badge doit valoir OUI ou NON.",
        });
        continue;
      }
    }

    const malade = ["OUI", "TRUE", "1", "VRAI"].includes(maladeBrut);
    if (malade && !detailsMaladie) {
      erreurs.push({
        ligne: numeroLigne,
        message: "Détails médicaux obligatoires lorsque malade = OUI.",
      });
      continue;
    }

    const cleId = `${nom}::${prenom.toUpperCase()}::${dateNaissIso}`;
    if (existants.identites.has(cleId) || vusIdentites.has(cleId)) {
      doublons.push({
        ligne: numeroLigne,
        message: `Doublon apprenant : ${nom} ${prenom} (${dateNaissIso}).`,
      });
      continue;
    }

    if (matricule) {
      const matUpper = matricule.toUpperCase();
      if (existants.matricules.has(matUpper) || vusMatricules.has(matUpper)) {
        doublons.push({
          ligne: numeroLigne,
          message: `Matricule déjà utilisé : ${matricule}.`,
        });
        continue;
      }
      vusMatricules.add(matUpper);
    }

    const tutNom = (valeurs["tuteur_nom"] ?? "").trim().toUpperCase();
    const tutPrenom = (valeurs["tuteur_prenom"] ?? "").trim();
    const tutTel = (valeurs["tuteur_telephone"] ?? "").trim();
    const tutRes = (valeurs["tuteur_residence"] ?? lieuResidence).trim();

    let tuteur: ApprenantImportValide["tuteur"] | undefined;
    if (tutNom || tutPrenom || tutTel) {
      if (tutNom.length < 2 || tutPrenom.length < 2 || tutTel.length < 6) {
        erreurs.push({
          ligne: numeroLigne,
          message: "Informations du tuteur incomplètes (nom, prénom, téléphone).",
        });
        continue;
      }
      tuteur = {
        nom: tutNom,
        prenom: tutPrenom,
        telephone: tutTel,
        lieuResidence: tutRes,
      };
    }

    vusIdentites.add(cleId);
    valides.push({
      ligne: numeroLigne,
      nom,
      prenom,
      sexe: sexeBrut as Sexe,
      dateNaissanceIso: dateNaissIso,
      classe,
      specialite,
      etablissement,
      matriculeScolaire: matricule,
      lieuResidence,
      aBadge,
      malade,
      detailsMaladie: malade ? detailsMaladie : null,
      tuteur,
    });
  }

  return {
    type: "APPRENANTS",
    totalLignes: lignes.length,
    valides,
    erreurs,
    doublons,
  };
}

export function validerLignesNotes(
  lignes: Array<{ numeroLigne: number; valeurs: Record<string, string> }>,
  contexte: {
    apprenantsIds: Set<string>;
    evaluationsParCle: Map<string, string>; // EXAMEN::MATIERE::CLASSE -> evaluationId
  },
): ApercuImport<NoteImportValide, "NOTES"> {
  const valides: NoteImportValide[] = [];
  const erreurs: ErreurLigneImport[] = [];
  const doublons: ErreurLigneImport[] = [];
  const vus = new Set<string>();

  for (const { numeroLigne, valeurs } of lignes) {
    const apprenantId = (valeurs["apprenant_id"] ?? "").trim();
    const examen = (valeurs["examen"] ?? "").trim();
    const matiere = (valeurs["matiere"] ?? "").trim();
    const classe = (valeurs["classe"] ?? "").trim() as ClasseNom;
    const noteBrut = (valeurs["note"] ?? "").trim().replace(",", ".");

    if (!apprenantId || !contexte.apprenantsIds.has(apprenantId)) {
      erreurs.push({
        ligne: numeroLigne,
        message: `Apprenant introuvable pour l'année courante : « ${apprenantId || "?"} ».`,
      });
      continue;
    }

    const cleEval = `${examen.toUpperCase()}::${matiere.toUpperCase()}::${classe.toUpperCase()}`;
    const evaluationId = contexte.evaluationsParCle.get(cleEval);
    if (!evaluationId) {
      erreurs.push({
        ligne: numeroLigne,
        message: `Évaluation introuvable : ${examen} / ${matiere} (${classe}).`,
      });
      continue;
    }

    let valeur: number | null = null;
    if (noteBrut !== "") {
      const n = Number(noteBrut);
      if (!Number.isFinite(n) || n < 0 || n > 20) {
        erreurs.push({
          ligne: numeroLigne,
          message: `Note invalide (« ${noteBrut} », attendu entre 0 et 20).`,
        });
        continue;
      }
      valeur = Math.round(n * 100) / 100;
    }

    const cleNote = `${evaluationId}::${apprenantId}`;
    if (vus.has(cleNote)) {
      doublons.push({
        ligne: numeroLigne,
        message: `Note en double dans le fichier pour ${apprenantId} (${matiere}).`,
      });
      continue;
    }
    vus.add(cleNote);

    valides.push({
      ligne: numeroLigne,
      apprenantId,
      evaluationId,
      examenNom: examen,
      matiereNom: matiere,
      classe,
      valeur,
    });
  }

  return {
    type: "NOTES",
    totalLignes: lignes.length,
    valides,
    erreurs,
    doublons,
  };
}
