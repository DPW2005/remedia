import { NextRequest, NextResponse } from "next/server";
import { exigerPermissionServeur } from "@/lib/auth-server";
import { CLASSES_LISTE, type ClasseNom } from "@/lib/constants";
import { chargerResultatsExamenParClasse } from "@/lib/services/examen-query.service";
import { genererClasseurExcel } from "@/lib/services/exports/excel-export.service";
import { genererTableauPdf } from "@/lib/services/exports/pdf-export.service";

export async function GET(req: NextRequest) {
  try {
    await exigerPermissionServeur("metier:exporter");
  } catch {
    return NextResponse.json({ erreur: "Accès refusé" }, { status: 403 });
  }

  const sp = req.nextUrl.searchParams;
  const examenId = sp.get("examenId");
  const classeStr = sp.get("classe");
  const format = sp.get("format") === "xlsx" ? "xlsx" : "pdf";

  if (!examenId || !classeStr || !(CLASSES_LISTE as readonly string[]).includes(classeStr)) {
    return NextResponse.json(
      { erreur: "Paramètres examenId et classe valide requis." },
      { status: 400 },
    );
  }

  const res = await chargerResultatsExamenParClasse(examenId, classeStr as ClasseNom);
  if (!res) {
    return NextResponse.json({ erreur: "Examen introuvable" }, { status: 404 });
  }

  const titre = `Résultats — ${res.examen.nom} (${res.classe})`;
  const sousTitre = `Année ${res.examen.anneeLibelle} · Du ${res.examen.dateDebutFr} au ${res.examen.dateFinFr} · Seuil d'admission : ${res.seuilAdmission}/20`;

  if (format === "xlsx") {
    const colonnes = [
      { header: "ID", key: "id", width: 16 },
      { header: "Noms et Prénoms", key: "nomPrenom", width: 28 },
      ...res.matieres.map((m) => ({
        header: `${m.matiereNom} (c.${m.coefficient})`,
        key: `ev_${m.evaluationId}`,
        width: 16,
      })),
      { header: "Moyenne / 20", key: "moyenne", width: 14 },
      { header: "Rang", key: "rang", width: 10 },
      { header: "Décision", key: "decision", width: 14 },
    ];

    const lignes = res.lignes.map((l) => {
      const row: Record<string, string | number | null> = {
        id: l.apprenantId,
        nomPrenom: `${l.nom} ${l.prenom}`,
        moyenne: l.moyenne !== null ? Number(l.moyenne.toFixed(2)) : "Incomplet",
        rang: l.rang ?? "—",
        decision: l.decision,
      };
      for (const m of res.matieres) {
        const val = l.notes[m.evaluationId];
        row[`ev_${m.evaluationId}`] = val !== null && val !== undefined ? val : "—";
      }
      return row;
    });

    const buf = await genererClasseurExcel({
      titre,
      sousTitre,
      nomFeuille: `Résultats ${res.classe}`,
      colonnes,
      lignes,
    });
    return new NextResponse(new Uint8Array(buf), {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="remedia_resultats_${res.classe}_${res.examen.id}.xlsx"`,
      },
    });
  }

  const entetes = [
    "ID",
    "Noms et Prénoms",
    ...res.matieres.map((m) => `${m.matiereNom}\n(c.${m.coefficient})`),
    "Moyenne\n/ 20",
    "Rang",
    "Décision",
  ];

  const lignesPdf = res.lignes.map((l) => [
    l.apprenantId,
    `${l.nom} ${l.prenom}`,
    ...res.matieres.map((m) => {
      const val = l.notes[m.evaluationId];
      return val !== null && val !== undefined ? val.toFixed(2) : "—";
    }),
    l.moyenne !== null ? l.moyenne.toFixed(2) : "—",
    l.rang !== null ? String(l.rang) : "—",
    l.decision,
  ]);

  const pdf = await genererTableauPdf({
    titre,
    sousTitre,
    orientation: res.matieres.length >= 3 ? "landscape" : "portrait",
    entetes,
    largeurs: [72, "*", ...res.matieres.map(() => 48), 52, 34, 58],
    lignes: lignesPdf,
    resumeBas: [
      `Effectif : ${res.stats.totalApprenants}`,
      `Admis : ${res.stats.admis}`,
      `Refusés : ${res.stats.refuses}`,
      `Incomplets : ${res.stats.incomplets}`,
      `Taux de réussite : ${res.stats.tauxReussite} %`,
    ],
  });

  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="remedia_resultats_${res.classe}_${res.examen.id}.pdf"`,
    },
  });
}
