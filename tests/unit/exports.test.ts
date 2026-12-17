import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { genererClasseurExcel } from "@/lib/services/exports/excel-export.service";
import {
  genererEmploiDuTempsPdf,
  genererFichesReportNotesPdf,
  genererTableauPdf,
} from "@/lib/services/exports/pdf-export.service";

describe("exports PDF et Excel — surbrillance rouge des refusés", () => {
  it("applique une surbrillance rouge aux lignes refusées dans l'export Excel", async () => {
    const buffer = await genererClasseurExcel({
      titre: "Résultats — Séquence 1 (3ème ALL)",
      sousTitre: "Seuil d'admission : 10/20",
      nomFeuille: "Résultats 3ème ALL",
      colonnes: [
        { header: "ID", key: "id" },
        { header: "Nom", key: "nom" },
        { header: "Décision", key: "decision" },
      ],
      lignes: [
        { id: "A1", nom: "ADMIS Un", decision: "Admis" },
        { id: "A2", nom: "REFUSE Deux", decision: "Refusé" },
      ],
      lignesStyles: [
        undefined,
        { fillArgb: "FFFEE2E2", fontColorArgb: "FF991B1B", bold: true },
      ],
    });

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(new Uint8Array(buffer) as unknown as ArrayBuffer);
    const ws = wb.worksheets[0]!;

    // Ligne 5 = Admis (pas de surbrillance rouge)
    const rowAdmis = ws.getRow(5);
    expect(rowAdmis.getCell(3).value).toBe("Admis");
    const fillAdmis = rowAdmis.getCell(3).fill as ExcelJS.FillPattern | undefined;
    expect(fillAdmis?.fgColor?.argb).not.toBe("FFFEE2E2");

    // Ligne 6 = Refusé (fond rouge #FEE2E2 et texte rouge foncé #991B1B)
    const rowRefuse = ws.getRow(6);
    expect(rowRefuse.getCell(3).value).toBe("Refusé");
    const fillRefuse = rowRefuse.getCell(3).fill as ExcelJS.FillPattern;
    expect(fillRefuse.fgColor?.argb).toBe("FFFEE2E2");
    expect(rowRefuse.getCell(3).font?.color?.argb).toBe("FF991B1B");
    expect(rowRefuse.getCell(3).font?.bold).toBe(true);
  });

  it("génère un PDF valide avec styles de ligne rouge pour les refusés", async () => {
    const pdf = await genererTableauPdf({
      titre: "Résultats — Séquence 1 (3ème ALL)",
      sousTitre: "Seuil d'admission : 10/20",
      entetes: ["ID", "Nom", "Décision"],
      lignes: [
        ["A1", "ADMIS Un", "Admis"],
        ["A2", "REFUSE Deux", "Refusé"],
      ],
      lignesStyles: [
        undefined,
        { fillColor: "#fee2e2", textColor: "#991b1b", bold: true },
      ],
    });

    expect(pdf.subarray(0, 5).toString("utf8")).toBe("%PDF-");
    expect(pdf.length).toBeGreaterThan(500);
  });

  it("génère un PDF soigné pour l'emploi du temps hebdomadaire", async () => {
    const pdf = await genererEmploiDuTempsPdf({
      anneeLibelle: "2026-2027",
      sousTitre: "Emploi du temps type défini par les créneaux horaires",
      filtresResume: "Filtres appliqués : Classe : 3ème",
      jours: [
        { numero: 1, libelle: "Lundi" },
        { numero: 6, libelle: "Samedi" },
      ],
      lignes: [{ cle: "3ème::ALL", classe: "3ème", specialite: "ALL" }],
      creneaux: [
        {
          id: "cr-1",
          jourSemaine: 1,
          heureDebut: "16:00",
          heureFin: "18:00",
          salle: "Salle A1",
          coursPlanifieId: "c-1",
          matiereNom: "Mathématiques",
          classe: "3ème",
          specialite: null,
          enseignantId: "e-1",
          enseignantNomComplet: "TCHOUNKEU Marcel",
          enseignantNom: "TCHOUNKEU M.",
          departementId: "d-1",
          departementNom: "Mathématiques",
        },
        {
          id: "cr-2",
          jourSemaine: 6,
          heureDebut: "08:00",
          heureFin: "10:00",
          salle: "Salle B2",
          coursPlanifieId: "c-2",
          matiereNom: "Allemand",
          classe: "3ème",
          specialite: "ALL",
          enseignantId: "e-2",
          enseignantNomComplet: "NGA Brigitte",
          enseignantNom: "NGA B.",
          departementId: "d-2",
          departementNom: "Langues",
        },
      ],
    });

    expect(pdf.subarray(0, 5).toString("utf8")).toBe("%PDF-");
    expect(pdf.length).toBeGreaterThan(1000);
  });

  it("génère un PDF multi-pages de fiches de report de notes par évaluation", async () => {
    const pdf = await genererFichesReportNotesPdf({
      examenNom: "Séquence 1",
      fiches: [
        {
          evaluationId: "ev-1",
          session: "Séquence 1",
          periodeFr: "26/10/2026 — 31/10/2026",
          anneeLibelle: "2026-2027",
          matiereNom: "Mathématiques",
          classeAffichee: "3ème (Tronc commun)",
          coefficient: 4,
          enseignantNomComplet: "TCHOUNKEU Marcel",
          apprenants: [
            { id: "REM-2027-0001", classeAffichee: "3ème ALL" },
            { id: "REM-2027-0002", classeAffichee: "3ème ESP" },
          ],
        },
        {
          evaluationId: "ev-2",
          session: "Séquence 1",
          periodeFr: "26/10/2026 — 31/10/2026",
          anneeLibelle: "2026-2027",
          matiereNom: "Allemand",
          classeAffichee: "3ème ALL",
          coefficient: 2,
          enseignantNomComplet: "NGA Brigitte",
          apprenants: [
            { id: "REM-2027-0001", classeAffichee: "3ème ALL" },
          ],
        },
      ],
    });

    expect(pdf.subarray(0, 5).toString("utf8")).toBe("%PDF-");
    const nbPages = (pdf.toString("latin1").match(/\/Type\s*\/Page\b(?!s)/g) ?? []).length;
    expect(nbPages).toBe(2);
  });
});
