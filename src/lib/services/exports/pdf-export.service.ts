import fs from "node:fs";
import path from "node:path";
import PdfPrinter from "pdfmake";
import type { Content, TableCell, TDocumentDefinitions } from "pdfmake/interfaces";
import { APP_IDENTITY } from "@/lib/constants";
import { formaterDateHeure } from "@/lib/dates";
import {
  getCreneauxCelluleEdt,
  type CreneauEdtDto,
  type LigneClasseSpecialiteEdt,
} from "@/lib/services/emploi-du-temps.service";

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
    const estJpeg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    const mime = estJpeg ? "image/jpeg" : "image/png";
    return `data:${mime};base64,${buf.toString("base64")}`;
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

/**
 * Génère un PDF A4 paysage soigné pour l'emploi du temps hebdomadaire (créneaux structurés par bloc).
 */
export async function genererEmploiDuTempsPdf(params: {
  anneeLibelle: string;
  sousTitre: string;
  filtresResume?: string;
  jours: Array<{ numero: number; libelle: string }>;
  lignes: LigneClasseSpecialiteEdt[];
  creneaux: CreneauEdtDto[];
}): Promise<Buffer> {
  const printer = creerPrinter();
  const logo = lireLogoBase64();
  const dateGeneration = formaterDateHeure(new Date());

  const headerContent: Content = {
    columns: [
      ...(logo ? [{ image: logo, width: 38, margin: [0, 0, 12, 0] as [number, number, number, number] }] : []),
      {
        width: "*",
        stack: [
          {
            text: `${APP_IDENTITY.nom} — Emploi du temps hebdomadaire (${params.anneeLibelle})`,
            fontSize: 14,
            bold: true,
            color: VERT_CRECK,
          },
          {
            text: params.sousTitre,
            fontSize: 9,
            color: "#4c6356",
            margin: [0, 2, 0, 0],
          },
          ...(params.filtresResume
            ? [
                {
                  text: params.filtresResume,
                  fontSize: 8,
                  italics: true,
                  color: "#0f766e",
                  margin: [0, 2, 0, 0] as [number, number, number, number],
                },
              ]
            : []),
        ],
      },
      {
        width: "auto",
        alignment: "right",
        stack: [
          { text: "CCRN · CRECK", fontSize: 9, bold: true, color: VERT_CRECK },
          { text: "Planning hebdomadaire fixe", fontSize: 7.5, color: "#64748b" },
        ],
      },
    ],
    margin: [0, 0, 0, 8],
  };

  const corps: TableCell[][] = [
    [
      { text: "Classe", style: "th", alignment: "center" },
      { text: "Spécialité", style: "th", alignment: "left" },
      ...params.jours.map(
        (j): TableCell => ({
          text: j.libelle.toUpperCase(),
          style: "th",
          alignment: "center",
        }),
      ),
    ],
    ...params.lignes.map((ligne, idx): TableCell[] => {
      const fondLigne = idx % 2 === 1 ? "#f4f8f5" : "#ffffff";
      return [
        {
          text: ligne.classe,
          bold: true,
          fontSize: 9,
          color: VERT_CRECK,
          fillColor: fondLigne,
          alignment: "center",
          margin: [4, 6, 4, 6],
        },
        {
          text: ligne.specialite ?? "Tronc commun",
          bold: ligne.specialite !== null,
          italics: ligne.specialite === null,
          fontSize: 8,
          color: ligne.specialite === null ? "#64748b" : "#0f172a",
          fillColor: fondLigne,
          margin: [5, 6, 5, 6],
        },
        ...params.jours.map((j): TableCell => {
          const items = getCreneauxCelluleEdt(params.creneaux, ligne, j.numero);
          if (items.length === 0) {
            return {
              text: "—",
              alignment: "center",
              color: "#94a3b8",
              fontSize: 8.5,
              fillColor: fondLigne,
              margin: [4, 6, 4, 6],
            };
          }

          const blocs: Content[] = items.map((c, itemIdx) => {
            const estTc = c.specialite === null && ligne.specialite !== null;
            return {
              stack: [
                {
                  text: [
                    {
                      text: `${c.heureDebut}–${c.heureFin}`,
                      bold: true,
                      fontSize: 7.5,
                      color: "#047857",
                    },
                    ...(estTc
                      ? [
                          {
                            text: "  [TC]",
                            bold: true,
                            fontSize: 6.8,
                            color: "#0f766e",
                          },
                        ]
                      : []),
                  ],
                },
                {
                  text: c.matiereNom,
                  bold: true,
                  fontSize: 8,
                  color: "#0f172a",
                  margin: [0, 1, 0, 0],
                },
                {
                  text: `${c.enseignantNom}${c.salle ? ` · ${c.salle}` : ""}`,
                  fontSize: 6.8,
                  color: "#475569",
                  margin: [0, 0.5, 0, 0],
                },
              ],
              margin: [
                0,
                itemIdx === 0 ? 0 : 4,
                0,
                itemIdx === items.length - 1 ? 0 : 3,
              ] as [number, number, number, number],
            };
          });

          return {
            stack: blocs,
            fillColor: fondLigne,
            margin: [5, 5, 5, 5],
          };
        }),
      ];
    }),
  ];

  const docDef: TDocumentDefinitions = {
    pageSize: "A4",
    pageOrientation: "landscape",
    pageMargins: [22, 24, 22, 30],
    defaultStyle: {
      font: "Roboto",
      fontSize: 8,
      color: "#0f1f17",
    },
    styles: {
      th: {
        bold: true,
        fontSize: 8,
        color: "#ffffff",
        fillColor: VERT_CRECK,
        margin: [4, 6, 4, 6],
      },
    },
    footer: (currentPage: number, pageCount: number) => ({
      columns: [
        {
          text: `${APP_IDENTITY.nom} · ${APP_IDENTITY.signature} · Généré le ${dateGeneration}`,
          fontSize: 7.5,
          color: "#4c6356",
          margin: [22, 0, 0, 0],
        },
        {
          text: `Page ${currentPage} / ${pageCount}`,
          alignment: "right",
          fontSize: 7.5,
          color: "#4c6356",
          margin: [0, 0, 22, 0],
        },
      ],
    }),
    content: [
      headerContent,
      {
        canvas: [
          { type: "line", x1: 0, y1: 0, x2: 798, y2: 0, lineWidth: 1.8, lineColor: VERT_CRECK },
        ],
        margin: [0, 0, 0, 9],
      },
      {
        table: {
          headerRows: 1,
          dontBreakRows: true,
          widths: [38, 60, ...params.jours.map(() => "*")],
          body: corps,
        },
        layout: {
          hLineColor: (i) => (i === 0 || i === 1 ? VERT_CRECK : "#cbd5e1"),
          vLineColor: () => "#d1ddd5",
          hLineWidth: (i) => (i === 0 || i === 1 ? 1.1 : 0.6),
          vLineWidth: () => 0.5,
        },
      },
      {
        margin: [0, 9, 0, 0],
        table: {
          widths: ["*"],
          body: [
            [
              {
                text: `[TC] = Cours de tronc commun partagé   ·   ${params.lignes.length} classe(s) / spécialité(s) affichée(s)   ·   Horaires fixes (Lun/Mar/Jeu/Ven 16h–18h) & variables (Mer/Sam/Dim)`,
                fontSize: 7.8,
                bold: true,
                color: VERT_CRECK,
                fillColor: VERT_CLAIR,
                margin: [7, 5, 7, 5],
              },
            ],
          ],
        },
        layout: "noBorders",
      },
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
