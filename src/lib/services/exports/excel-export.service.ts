import ExcelJS from "exceljs";
import { APP_IDENTITY } from "@/lib/constants";

const VERT_CRECK_ARGB = "FF14532D";
const VERT_CLAIR_ARGB = "FFE7F0EA";
const BLANC_ARGB = "FFFFFFFF";

export interface ColonneTableauExport {
  header: string;
  key: string;
  width?: number;
}

export interface StyleLigneExcel {
  fillArgb?: string;
  fontColorArgb?: string;
  bold?: boolean;
}

/**
 * Construit un classeur Excel (.xlsx) mis en forme aux couleurs du CRECK avec en-tête et pied Remedia.
 */
export async function genererClasseurExcel(params: {
  titre: string;
  sousTitre: string;
  nomFeuille: string;
  colonnes: ColonneTableauExport[];
  lignes: Array<Record<string, string | number | null>>;
  lignesStyles?: Array<StyleLigneExcel | undefined>;
}): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = `${APP_IDENTITY.nom} — ${APP_IDENTITY.signature}`;
  wb.created = new Date();

  const nomOnglet = params.nomFeuille.slice(0, 31).replace(/[\\/*?:\[\]]/g, " ");
  const ws = wb.addWorksheet(nomOnglet);

  const nbCols = Math.max(1, params.colonnes.length);
  ws.mergeCells(1, 1, 1, nbCols);
  const cTitre = ws.getCell(1, 1);
  cTitre.value = `${APP_IDENTITY.nom} — ${params.titre}`;
  cTitre.font = { bold: true, size: 13, color: { argb: BLANC_ARGB } };
  cTitre.fill = { type: "pattern", pattern: "solid", fgColor: { argb: VERT_CRECK_ARGB } };
  cTitre.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  ws.getRow(1).height = 26;

  ws.mergeCells(2, 1, 2, nbCols);
  const cSousTitre = ws.getCell(2, 1);
  cSousTitre.value = `${params.sousTitre} | ${APP_IDENTITY.signature}`;
  cSousTitre.font = { italic: true, size: 10, color: { argb: "FF1F2937" } };
  cSousTitre.fill = { type: "pattern", pattern: "solid", fgColor: { argb: VERT_CLAIR_ARGB } };
  cSousTitre.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  ws.getRow(2).height = 20;

  // Ligne 4 : En-têtes colonnes
  const rowHeader = ws.getRow(4);
  params.colonnes.forEach((col, index) => {
    const cell = rowHeader.getCell(index + 1);
    cell.value = col.header;
    cell.font = { bold: true, size: 10, color: { argb: BLANC_ARGB } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: VERT_CRECK_ARGB } };
    cell.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
    cell.border = {
      top: { style: "thin" },
      left: { style: "thin" },
      bottom: { style: "thin" },
      right: { style: "thin" },
    };
    ws.getColumn(index + 1).width = col.width ?? Math.max(14, col.header.length + 4);
  });
  rowHeader.height = 22;

  params.lignes.forEach((ligne, idx) => {
    const r = ws.getRow(5 + idx);
    const rowStyle = params.lignesStyles?.[idx];
    params.colonnes.forEach((col, colIdx) => {
      const cell = r.getCell(colIdx + 1);
      const val = ligne[col.key];
      cell.value = val === null || val === undefined ? "—" : val;
      cell.alignment = { vertical: "middle", wrapText: true };
      cell.border = {
        top: { style: "thin", color: { argb: "FFD5E2DA" } },
        left: { style: "thin", color: { argb: "FFD5E2DA" } },
        bottom: { style: "thin", color: { argb: "FFD5E2DA" } },
        right: { style: "thin", color: { argb: "FFD5E2DA" } },
      };
      if (rowStyle?.fillArgb) {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: rowStyle.fillArgb } };
      } else if (idx % 2 === 1) {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF7FAF8" } };
      }
      if (rowStyle?.fontColorArgb || rowStyle?.bold) {
        cell.font = {
          ...(rowStyle.fontColorArgb ? { color: { argb: rowStyle.fontColorArgb } } : {}),
          ...(rowStyle.bold ? { bold: true } : {}),
        };
      }
    });
  });

  ws.views = [{ state: "frozen", ySplit: 4 }];

  const arrayBuffer = await wb.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}
