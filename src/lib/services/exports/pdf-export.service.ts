import fs from "node:fs";
import path from "node:path";
import PdfPrinter from "pdfmake";
import type { Content, TableCell, TDocumentDefinitions } from "pdfmake/interfaces";
import { APP_IDENTITY } from "@/lib/constants";
import { formaterDateHeure } from "@/lib/dates";

// eslint-disable-next-line @typescript-eslint/no-require-imports
const vfs = require("pdfmake/build/vfs_fonts") as Record<string, string>;

const VERT_CRECK = "#14532d";
const VERT_CLAIR = "#e7f0ea";
const BORDURE = "#cbd5e1";

function creerPrinter() {
  const fonts = {
    Roboto: {
      normal: Buffer.from(vfs["Roboto-Regular.ttf"]!, "base64"),
      bold: Buffer.from(vfs["Roboto-Medium.ttf"]!, "base64"),
      italics: Buffer.from(vfs["Roboto-Italic.ttf"]!, "base64"),
      bolditalics: Buffer.from(vfs["Roboto-MediumItalic.ttf"]!, "base64"),
    },
  };
  return new PdfPrinter(fonts);
}

function lireLogoBase64(): string | null {
  try {
    const chemin = path.join(process.cwd(), "public", "logo.png");
    if (!fs.existsSync(chemin)) return null;
    const buf = fs.readFileSync(chemin);
    return `data:image/png;base64,${buf.toString("base64")}`;
  } catch {
    return null;
  }
}

export type CellulePdf = string | { type: "checkbox" };

export interface StyleLignePdf {
  fillColor?: string;
  textColor?: string;
  bold?: boolean;
}

/**
 * Génère un document PDF tabulaire aux couleurs du CRECK avec en-tête et pied de page Remedia.
 */
export async function genererTableauPdf(params: {
  titre: string;
  sousTitre: string;
  orientation?: "portrait" | "landscape";
  entetes: string[];
  largeurs?: Array<string | number>;
  lignes: Array<Array<CellulePdf>>;
  lignesStyles?: Array<StyleLignePdf | undefined>;
  resumeBas?: string[];
}): Promise<Buffer> {
  const printer = creerPrinter();
  const logo = lireLogoBase64();
  const dateGeneration = formaterDateHeure(new Date());

  const headerContent: Content = logo
    ? {
        columns: [
          { image: logo, width: 34, margin: [0, 0, 10, 0] },
          {
            stack: [
              { text: `${APP_IDENTITY.nom} — ${params.titre}`, style: "titre" },
              { text: params.sousTitre, style: "sousTitre" },
            ],
          },
        ],
        margin: [0, 0, 0, 10],
      }
    : {
        stack: [
          { text: `${APP_IDENTITY.nom} — ${params.titre}`, style: "titre" },
          { text: params.sousTitre, style: "sousTitre" },
        ],
        margin: [0, 0, 0, 10],
      };

  const corpsTableau: TableCell[][] = [
    params.entetes.map((h): TableCell => ({ text: h, style: "th" })),
    ...params.lignes.map((row, idx): TableCell[] => {
      const rowStyle = params.lignesStyles?.[idx];
      const fillColor = rowStyle?.fillColor ?? (idx % 2 === 1 ? "#f7faf8" : undefined);
      return row.map((val): TableCell => {
        if (typeof val !== "string") {
          return {
            columns: [
              { width: "*", text: "" },
              {
                width: 11,
                canvas: [
                  {
                    type: "rect",
                    x: 0,
                    y: 0,
                    w: 11,
                    h: 11,
                    lineWidth: 1,
                    lineColor: "#334155",
                  },
                ],
              },
              { width: "*", text: "" },
            ],
            margin: [2, 2.5, 2, 2.5],
            fillColor,
          };
        }
        return {
          text: val,
          style: "td",
          fillColor,
          ...(rowStyle?.textColor ? { color: rowStyle.textColor } : {}),
          ...(rowStyle?.bold ? { bold: true } : {}),
        };
      });
    }),
  ];

  const docDef: TDocumentDefinitions = {
    pageSize: "A4",
    pageOrientation: params.orientation ?? "portrait",
    pageMargins: [28, 32, 28, 36],
    defaultStyle: {
      font: "Roboto",
      fontSize: 8.5,
      color: "#0f1f17",
    },
    styles: {
      titre: { fontSize: 13, bold: true, color: VERT_CRECK },
      sousTitre: { fontSize: 9, color: "#4c6356", margin: [0, 2, 0, 0] },
      th: {
        bold: true,
        fontSize: 8.5,
        color: "#ffffff",
        fillColor: VERT_CRECK,
        margin: [2, 3, 2, 3],
      },
      td: { fontSize: 8, margin: [2, 2.5, 2, 2.5] },
      resume: { fontSize: 8.5, bold: true, color: VERT_CRECK },
    },
    footer: (currentPage: number, pageCount: number) => ({
      columns: [
        {
          text: `${APP_IDENTITY.nom} · ${APP_IDENTITY.signature} · Généré le ${dateGeneration}`,
          fontSize: 7.5,
          color: "#4c6356",
          margin: [28, 0, 0, 0],
        },
        {
          text: `Page ${currentPage} / ${pageCount}`,
          alignment: "right",
          fontSize: 7.5,
          color: "#4c6356",
          margin: [0, 0, 28, 0],
        },
      ],
    }),
    content: [
      headerContent,
      {
        canvas: [
          { type: "line", x1: 0, y1: 0, x2: params.orientation === "landscape" ? 785 : 539, y2: 0, lineWidth: 1.5, lineColor: VERT_CRECK },
        ],
        margin: [0, 0, 0, 10],
      },
      {
        table: {
          headerRows: 1,
          widths: params.largeurs ?? params.entetes.map(() => "*"),
          body: corpsTableau,
        },
        layout: {
          hLineColor: () => BORDURE,
          vLineColor: () => BORDURE,
          hLineWidth: () => 0.5,
          vLineWidth: () => 0.5,
        },
      },
      ...(params.resumeBas && params.resumeBas.length > 0
        ? [
            {
              margin: [0, 10, 0, 0] as [number, number, number, number],
              table: {
                widths: ["*"],
                body: [
                  [
                    {
                      text: params.resumeBas.join("   |   "),
                      style: "resume",
                      fillColor: VERT_CLAIR,
                      margin: [6, 5, 6, 5] as [number, number, number, number],
                    },
                  ],
                ],
              },
              layout: "noBorders",
            } satisfies Content,
          ]
        : []),
    ],
  };

  return new Promise<Buffer>((resolve, reject) => {
    const pdfDoc = printer.createPdfKitDocument(docDef);
    const chunks: Buffer[] = [];
    pdfDoc.on("data", (chunk: Buffer) => chunks.push(chunk));
    pdfDoc.on("end", () => resolve(Buffer.concat(chunks)));
    pdfDoc.on("error", (err: Error) => reject(err));
    pdfDoc.end();
  });
}
