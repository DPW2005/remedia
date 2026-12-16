import React from "react";
import PDFDocument from "pdfkit";
// eslint-disable-next-line @typescript-eslint/no-require-imports
const SVGtoPDF = require("svg-to-pdfkit") as (
  doc: PDFKit.PDFDocument,
  svg: string,
  x: number,
  y: number,
  options?: {
    width?: number;
    height?: number;
    preserveAspectRatio?: string;
    fontCallback?: (family: string, bold: boolean, italic: boolean) => string;
  },
) => void;
// eslint-disable-next-line @typescript-eslint/no-require-imports
const vfsFonts = require("pdfmake/build/vfs_fonts") as Record<string, string>;

import { BadgeRectoSvg, BadgeVersoSvg } from "@/components/badges/badge-card-svg";
import { lireLogoBadgeDataUrl } from "./logo";
import { BADGE_TEMPLATE, type ModeleBadgeConfig } from "./template";
import {
  calculerGrilleBadgesA4,
  decouperEnFeuillesA4,
  type BadgeApprenantItem,
  type EmplacementSlotA4,
} from "./tri";

const PT_PAR_MM = 72 / 25.4;

export function mmVersPt(mm: number): number {
  return mm * PT_PAR_MM;
}

function selectionnerPolicePdf(family: string, bold: boolean, italic: boolean): string {
  void family;
  if (bold && italic) return "Roboto-BoldItalic";
  if (bold) return "Roboto-Bold";
  if (italic) return "Roboto-Italic";
  return "Roboto";
}

function dessinerReperesCoupeSlot(
  doc: PDFKit.PDFDocument,
  slot: EmplacementSlotA4,
  largeurMm: number,
  hauteurMm: number,
): void {
  const x1 = mmVersPt(slot.xMm);
  const y1 = mmVersPt(slot.yMm);
  const x2 = mmVersPt(slot.xMm + largeurMm);
  const y2 = mmVersPt(slot.yMm + hauteurMm);
  const decal = mmVersPt(BADGE_TEMPLATE.reperesCoupe.decalageMm);
  const long = mmVersPt(BADGE_TEMPLATE.reperesCoupe.longueurMm);

  doc.save();
  doc
    .strokeColor(BADGE_TEMPLATE.couleurs.grisRepere)
    .lineWidth(BADGE_TEMPLATE.reperesCoupe.epaisseurPt);

  // Coin haut-gauche
  doc.moveTo(x1 - decal - long, y1).lineTo(x1 - decal, y1).stroke();
  doc.moveTo(x1, y1 - decal - long).lineTo(x1, y1 - decal).stroke();

  // Coin haut-droit
  doc.moveTo(x2 + decal, y1).lineTo(x2 + decal + long, y1).stroke();
  doc.moveTo(x2, y1 - decal - long).lineTo(x2, y1 - decal).stroke();

  // Coin bas-gauche
  doc.moveTo(x1 - decal - long, y2).lineTo(x1 - decal, y2).stroke();
  doc.moveTo(x1, y2 + decal).lineTo(x1, y2 + decal + long).stroke();

  // Coin bas-droit
  doc.moveTo(x2 + decal, y2).lineTo(x2 + decal + long, y2).stroke();
  doc.moveTo(x2, y2 + decal).lineTo(x2, y2 + decal + long).stroke();

  doc.restore();
}

/**
 * Génère en mémoire un PDF vectoriel A4 portrait (mode Recto et verso uniquement) :
 * pour chaque lot de 4 badges triés, émet une page Recto puis une page Verso symétrique.
 * Aucun fichier n'est écrit sur le disque du serveur.
 */
export async function genererPdfBadgesDuplex(params: {
  apprenants: readonly BadgeApprenantItem[];
  config: ModeleBadgeConfig;
}): Promise<Buffer> {
  const { apprenants, config } = params;
  if (apprenants.length === 0) {
    throw new Error("Aucun apprenant sélectionné pour la génération de badges.");
  }

  const { renderToStaticMarkup } = await import("react-dom/server");
  const logoDataUrl = lireLogoBadgeDataUrl();
  const geometrie = calculerGrilleBadgesA4(
    config.largeurMm,
    config.hauteurMm,
    config.ecartMm,
  );
  const lots = decouperEnFeuillesA4(apprenants);

  const pageWidthPt = mmVersPt(geometrie.pageLargeurMm);
  const pageHeightPt = mmVersPt(geometrie.pageHauteurMm);
  const badgeWidthPt = mmVersPt(geometrie.badgeLargeurMm);
  const badgeHeightPt = mmVersPt(geometrie.badgeHauteurMm);

  const doc = new PDFDocument({
    size: [pageWidthPt, pageHeightPt],
    margin: 0,
    autoFirstPage: false,
    info: {
      Title: "Badges d'accès CRECK / CCRN (Recto et verso)",
      Author: "Remedia — CCRN · CRECK",
      Subject: `Badges d'accès (${apprenants.length} apprenant(s))`,
    },
  });

  doc.registerFont("Roboto", Buffer.from(vfsFonts["Roboto-Regular.ttf"]!, "base64"));
  doc.registerFont("Roboto-Bold", Buffer.from(vfsFonts["Roboto-Medium.ttf"]!, "base64"));
  doc.registerFont("Roboto-Italic", Buffer.from(vfsFonts["Roboto-Italic.ttf"]!, "base64"));
  doc.registerFont(
    "Roboto-BoldItalic",
    Buffer.from(vfsFonts["Roboto-MediumItalic.ttf"]!, "base64"),
  );

  // Le verso est identique pour tous les emplacements : rendu une seule fois en SVG
  const versoSvg = renderToStaticMarkup(
    React.createElement(BadgeVersoSvg, { config, logoDataUrl }),
  );

  const chunks: Buffer[] = [];
  const promesseBuffer = new Promise<Buffer>((resolve, reject) => {
    doc.on("data", (chunk: Buffer | Uint8Array) => chunks.push(Buffer.from(chunk)));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });

  for (const lot of lots) {
    // 1. Page RECTO (jusqu'à 4 badges dans l'ordre du tri)
    doc.addPage({ size: [pageWidthPt, pageHeightPt], margin: 0 });
    for (let i = 0; i < 4; i++) {
      const slot = geometrie.slotsRecto[i]!;
      dessinerReperesCoupeSlot(doc, slot, geometrie.badgeLargeurMm, geometrie.badgeHauteurMm);
      const apprenant = lot[i];
      if (!apprenant) continue;

      const rectoSvg = renderToStaticMarkup(
        React.createElement(BadgeRectoSvg, {
          apprenant,
          config,
          logoDataUrl,
        }),
      );
      SVGtoPDF(doc, rectoSvg, mmVersPt(slot.xMm), mmVersPt(slot.yMm), {
        width: badgeWidthPt,
        height: badgeHeightPt,
        preserveAspectRatio: "xMidYMid meet",
        fontCallback: selectionnerPolicePdf,
      });
    }

    // 2. Page VERSO (4 emplacements symétriques pour impression recto-verso bord long)
    doc.addPage({ size: [pageWidthPt, pageHeightPt], margin: 0 });
    for (let i = 0; i < 4; i++) {
      const slot = geometrie.slotsVerso[i]!;
      dessinerReperesCoupeSlot(doc, slot, geometrie.badgeLargeurMm, geometrie.badgeHauteurMm);
      SVGtoPDF(doc, versoSvg, mmVersPt(slot.xMm), mmVersPt(slot.yMm), {
        width: badgeWidthPt,
        height: badgeHeightPt,
        preserveAspectRatio: "xMidYMid meet",
        fontCallback: selectionnerPolicePdf,
      });
    }
  }

  doc.end();
  return promesseBuffer;
}
