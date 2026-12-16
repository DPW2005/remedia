import fs from "node:fs";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import ExcelJS from "exceljs";
import PdfPrinter from "pdfmake";
import type { Content, TDocumentDefinitions } from "pdfmake/interfaces";
import { getAnneeScolaireCourante } from "@/lib/annee-scolaire";
import { exigerPermissionServeur } from "@/lib/auth-server";
import { APP_IDENTITY } from "@/lib/constants";
import { formaterDateHeure } from "@/lib/dates";
import { genererDonneesRapport } from "@/lib/services/rapport.service";

// eslint-disable-next-line @typescript-eslint/no-require-imports
const vfs = require("pdfmake/build/vfs_fonts") as Record<string, string>;

const VERT_CRECK = "#14532d";
const BORDURE = "#cbd5e1";

function lireLogoBase64(): string | null {
  try {
    const p = path.join(process.cwd(), "public", "logo.png");
    if (!fs.existsSync(p)) return null;
    return `data:image/png;base64,${fs.readFileSync(p).toString("base64")}`;
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  try {
    await exigerPermissionServeur("admin:rapports:generer");
  } catch {
    return NextResponse.json({ erreur: "Accès refusé" }, { status: 403 });
  }

  const annee = await getAnneeScolaireCourante();
  if (!annee) {
    return NextResponse.json({ erreur: "Aucune année scolaire active" }, { status: 400 });
  }

  const sp = req.nextUrl.searchParams;
  const format = sp.get("format") === "xlsx" ? "xlsx" : "pdf";
  const dateDebut = sp.get("dateDebut") ?? annee.dateDebut.toISOString().slice(0, 10);
  const dateFin = sp.get("dateFin") ?? annee.dateFin.toISOString().slice(0, 10);
  const periodeLabel = sp.get("label") ?? "Bilan périodique";
  const filtreClasse = sp.get("classe") ?? "TOUTES";
  const filtreSpecialite = sp.get("specialite") ?? "TOUTES";

  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateDebut) || !/^\d{4}-\d{2}-\d{2}$/.test(dateFin)) {
    return NextResponse.json({ erreur: "Dates invalides" }, { status: 400 });
  }

  const rapport = await genererDonneesRapport({
    anneeScolaireId: annee.id,
    dateDebutIso: dateDebut,
    dateFinIso: dateFin,
    periodeLabel,
    filtreClasse,
    filtreSpecialite,
  });

  if (!rapport) {
    return NextResponse.json({ erreur: "Données introuvables" }, { status: 404 });
  }

  if (format === "xlsx") {
    const wb = new ExcelJS.Workbook();
    wb.creator = `${APP_IDENTITY.nom} — ${APP_IDENTITY.signature}`;

    const sSynth = wb.addWorksheet("Synthèse CRECK");
    sSynth.addRow([`${APP_IDENTITY.nom} — ${rapport.periodeLabel} (${rapport.anneeLibelle})`]);
    sSynth.addRow([`Période : du ${rapport.dateDebutFr} au ${rapport.dateFinFr}`]);
    sSynth.addRow([]);
    sSynth.addRow(["Indicateur", "Valeur"]);
    sSynth.addRow(["Total apprenants", rapport.effectifs.total]);
    sSynth.addRow(["Actifs", rapport.effectifs.actifs]);
    sSynth.addRow(["Suspendus", rapport.effectifs.suspendus]);
    sSynth.addRow(["Exclus", rapport.effectifs.exclus]);
    sSynth.addRow(["Inscriptions sur la période", rapport.effectifs.inscriptionsPeriode]);
    sSynth.addRow(["Badges produits (actifs)", rapport.badges.actifsAvecBadge]);
    sSynth.addRow(["Actifs sans badge", rapport.badges.actifsSansBadge]);
    sSynth.addRow(["Couverture badges actifs (%)", rapport.badges.tauxActifs]);
    sSynth.addRow(["Séances tenues", rapport.seances.tenues]);
    sSynth.addRow(["Séances planifiées", rapport.seances.planifiees]);
    sSynth.addRow(["Séances annulées", rapport.seances.annulees]);
    sSynth.addRow(["Taux de présence global (%)", rapport.presencesGlobal.tauxPresence]);
    sSynth.getColumn(1).width = 32;
    sSynth.getColumn(2).width = 18;

    const sPres = wb.addWorksheet("Présences par classe");
    sPres.addRow([
      "Classe",
      "Spécialité",
      "Effectif actif",
      "Badges produits",
      "Sans badge",
      "Pointages",
      "Présents",
      "Absents",
      "Taux (%)",
    ]);
    for (const r of rapport.presencesParClasse) {
      sPres.addRow([
        r.classe,
        r.specialite ?? "—",
        r.effectifActif,
        r.badgesProduits,
        r.badgesManquants,
        r.totalPointages,
        r.presents,
        r.absents,
        r.tauxPresence,
      ]);
    }

    const sExam = wb.addWorksheet("Examens");
    sExam.addRow([
      "Examen",
      "Classe",
      "Spécialité",
      "Effectif",
      "Admis",
      "Refusés",
      "Incomplets",
      "Réussite (%)",
      "Moyenne",
    ]);
    for (const ex of rapport.examens) {
      for (const cl of ex.resultatsParClasse) {
        sExam.addRow([
          ex.nom,
          cl.classe,
          cl.specialite ?? "—",
          cl.total,
          cl.admis,
          cl.refuses,
          cl.incomplets,
          cl.tauxReussite,
          cl.moyenneClasse ?? "—",
        ]);
      }
    }

    const buf = Buffer.from(await wb.xlsx.writeBuffer());
    return new NextResponse(new Uint8Array(buf), {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="remedia_rapport_${dateDebut}_${dateFin}.xlsx"`,
      },
    });
  }

  // Export PDF exécutif pour le bureau du CRECK
  const printer = new PdfPrinter({
    Roboto: {
      normal: Buffer.from(vfs["Roboto-Regular.ttf"]!, "base64"),
      bold: Buffer.from(vfs["Roboto-Medium.ttf"]!, "base64"),
      italics: Buffer.from(vfs["Roboto-Italic.ttf"]!, "base64"),
      bolditalics: Buffer.from(vfs["Roboto-MediumItalic.ttf"]!, "base64"),
    },
  });

  const logo = lireLogoBase64();
  const entete: Content = logo
    ? {
        columns: [
          { image: logo, width: 38, margin: [0, 0, 12, 0] },
          {
            stack: [
              { text: `${APP_IDENTITY.nom} — ${rapport.periodeLabel}`, style: "titre" },
              {
                text: `Année scolaire ${rapport.anneeLibelle} · Du ${rapport.dateDebutFr} au ${rapport.dateFinFr}`,
                style: "sousTitre",
              },
            ],
          },
        ],
      }
    : {
        stack: [
          { text: `${APP_IDENTITY.nom} — ${rapport.periodeLabel}`, style: "titre" },
          {
            text: `Année scolaire ${rapport.anneeLibelle} · Du ${rapport.dateDebutFr} au ${rapport.dateFinFr}`,
            style: "sousTitre",
          },
        ],
      };

  const examensSections: Content[] = rapport.examens.map((ex) => ({
    stack: [
      {
        text: `${ex.nom} (${ex.dateDebutFr} — ${ex.dateFinFr})`,
        style: "sousSection",
        margin: [0, 8, 0, 4],
      },
      ex.resultatsParClasse.length === 0
        ? { text: "Aucun résultat complet disponible.", style: "texteMuet" }
        : {
            table: {
              headerRows: 1,
              widths: [55, "*", 46, 42, 46, 54, 56, 56],
              body: [
                [
                  "Classe",
                  "Spécialité",
                  "Effectif",
                  "Admis",
                  "Refusés",
                  "Incomplets",
                  "Réussite",
                  "Moyenne",
                ].map((h) => ({ text: h, style: "th" })),
                ...ex.resultatsParClasse.map((c) => [
                  { text: c.classe, style: "td" },
                  { text: c.specialite ?? "—", style: "td" },
                  { text: String(c.total), style: "td" },
                  { text: String(c.admis), style: "td" },
                  { text: String(c.refuses), style: "td" },
                  { text: String(c.incomplets), style: "td" },
                  { text: `${c.tauxReussite} %`, style: "td" },
                  {
                    text: c.moyenneClasse !== null ? `${c.moyenneClasse.toFixed(2)}/20` : "—",
                    style: "td",
                  },
                ]),
              ],
            },
            layout: {
              hLineColor: () => BORDURE,
              vLineColor: () => BORDURE,
              hLineWidth: () => 0.5,
              vLineWidth: () => 0.5,
            },
          },
    ],
  }));

  const docDef: TDocumentDefinitions = {
    pageSize: "A4",
    pageMargins: [32, 34, 32, 38],
    defaultStyle: { font: "Roboto", fontSize: 9, color: "#0f1f17" },
    styles: {
      titre: { fontSize: 15, bold: true, color: VERT_CRECK },
      sousTitre: { fontSize: 9.5, color: "#4c6356", margin: [0, 2, 0, 0] },
      section: { fontSize: 11, bold: true, color: VERT_CRECK, margin: [0, 14, 0, 6] },
      sousSection: { fontSize: 9.5, bold: true, color: "#1e293b" },
      th: { bold: true, fontSize: 8.5, color: "#ffffff", fillColor: VERT_CRECK, margin: [3, 4, 3, 4] },
      td: { fontSize: 8.5, margin: [3, 3, 3, 3] },
      texteMuet: { fontSize: 8.5, italics: true, color: "#64748b" },
    },
    footer: (p, total) => ({
      columns: [
        {
          text: `${APP_IDENTITY.nom} · ${APP_IDENTITY.signature} · Édité le ${formaterDateHeure(new Date())}`,
          fontSize: 7.5,
          color: "#4c6356",
          margin: [32, 0, 0, 0],
        },
        {
          text: `Page ${p} / ${total}`,
          alignment: "right",
          fontSize: 7.5,
          color: "#4c6356",
          margin: [0, 0, 32, 0],
        },
      ],
    }),
    content: [
      entete,
      {
        canvas: [{ type: "line", x1: 0, y1: 0, x2: 531, y2: 0, lineWidth: 1.5, lineColor: VERT_CRECK }],
        margin: [0, 10, 0, 6],
      },
      { text: "1. Synthèse générale (Effectifs, Badges, Séances & Assiduité)", style: "section" },
      {
        table: {
          widths: ["*", "*", "*", "*"],
          body: [
            [
              {
                text: `Effectif total : ${rapport.effectifs.total}\nActifs : ${rapport.effectifs.actifs} · Suspendus : ${rapport.effectifs.suspendus} · Exclus : ${rapport.effectifs.exclus}\nInscriptions période : ${rapport.effectifs.inscriptionsPeriode}`,
                margin: [6, 6, 6, 6],
                fillColor: "#f7faf8",
              },
              {
                text: `Badges d'accès (actifs)\nProduits : ${rapport.badges.actifsAvecBadge} / ${rapport.effectifs.actifs} (${rapport.badges.tauxActifs} %)\nSans badge : ${rapport.badges.actifsSansBadge}`,
                margin: [6, 6, 6, 6],
                fillColor: "#f7faf8",
              },
              {
                text: `Séances période : ${rapport.seances.total}\nTenues : ${rapport.seances.tenues}\nPlanifiées : ${rapport.seances.planifiees} · Reportées : ${rapport.seances.reportees} · Annulées : ${rapport.seances.annulees}`,
                margin: [6, 6, 6, 6],
                fillColor: "#f7faf8",
              },
              {
                text: `Taux de présence global : ${rapport.presencesGlobal.tauxPresence} %\nPointages : ${rapport.presencesGlobal.total}\nPrésents : ${rapport.presencesGlobal.presents} · Absents : ${rapport.presencesGlobal.absents}`,
                margin: [6, 6, 6, 6],
                fillColor: "#f7faf8",
              },
            ],
          ],
        },
        layout: {
          hLineColor: () => BORDURE,
          vLineColor: () => BORDURE,
          hLineWidth: () => 0.5,
          vLineWidth: () => 0.5,
        },
      },
      { text: "2. Effectifs et présence par classe et spécialité", style: "section" },
      {
        table: {
          headerRows: 1,
          widths: [52, "*", 52, 54, 52, 48, 48, 48],
          body: [
            [
              "Classe",
              "Spécialité",
              "Effectif",
              "Badges",
              "Pointages",
              "Présents",
              "Absents",
              "Taux",
            ].map((h) => ({
              text: h,
              style: "th",
            })),
            ...rapport.presencesParClasse.map((c) => [
              { text: c.classe, style: "td" },
              { text: c.specialite ?? "—", style: "td" },
              { text: String(c.effectifActif), style: "td" },
              { text: `${c.badgesProduits}/${c.effectifActif}`, style: "td" },
              { text: String(c.totalPointages), style: "td" },
              { text: String(c.presents), style: "td" },
              { text: String(c.absents), style: "td" },
              { text: `${c.tauxPresence} %`, style: "td" },
            ]),
          ],
        },
        layout: {
          hLineColor: () => BORDURE,
          vLineColor: () => BORDURE,
          hLineWidth: () => 0.5,
          vLineWidth: () => 0.5,
        },
      },
      { text: "3. Bilan des examens", style: "section" },
      ...(examensSections.length > 0
        ? examensSections
        : [{ text: "Aucun examen enregistré pour cette année.", style: "texteMuet" }]),
    ],
  };

  const pdfBuffer = await new Promise<Buffer>((resolve, reject) => {
    const doc = printer.createPdfKitDocument(docDef);
    const chunks: Buffer[] = [];
    doc.on("data", (c: Buffer) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", (e: Error) => reject(e));
    doc.end();
  });

  return new NextResponse(new Uint8Array(pdfBuffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="remedia_rapport_${dateDebut}_${dateFin}.pdf"`,
    },
  });
}
