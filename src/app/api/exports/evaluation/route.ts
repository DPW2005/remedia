import { NextRequest, NextResponse } from "next/server";
import { StatutApprenant } from "@prisma/client";
import { exigerPermissionServeur } from "@/lib/auth-server";
import { formaterClasseSpecialite } from "@/lib/constants";
import {
  classeVersLibelle,
  NON_SUPPRIME,
  prisma,
  whereApprenantsPourClasseCours,
} from "@/lib/prisma";
import {
  calculerStatsEvaluation,
  trierApprenantsEvaluation,
} from "@/lib/services/notes.service";
import { genererClasseurExcel } from "@/lib/services/exports/excel-export.service";
import { genererTableauPdf } from "@/lib/services/exports/pdf-export.service";

export async function GET(req: NextRequest) {
  try {
    await exigerPermissionServeur("metier:exporter");
  } catch {
    return NextResponse.json({ erreur: "Accès refusé" }, { status: 403 });
  }

  const sp = req.nextUrl.searchParams;
  const evaluationId = sp.get("evaluationId");
  const format = sp.get("format") === "xlsx" ? "xlsx" : "pdf";
  const tri = sp.get("tri");
  if (!evaluationId) {
    return NextResponse.json({ erreur: "Paramètre evaluationId requis" }, { status: 400 });
  }

  const ev = await prisma.evaluation.findFirst({
    where: { id: evaluationId, ...NON_SUPPRIME },
    include: {
      examen: { include: { anneeScolaire: true } },
      coursPlanifie: { include: { matiere: true, enseignant: true } },
      notes: { where: NON_SUPPRIME },
    },
  });

  if (!ev) {
    return NextResponse.json({ erreur: "Évaluation introuvable" }, { status: 404 });
  }

  const classeCours = classeVersLibelle(ev.coursPlanifie.matiere.classe);

  const apprenants = await prisma.apprenant.findMany({
    where: {
      ...NON_SUPPRIME,
      anneeScolaireId: ev.examen.anneeScolaireId,
      statut: StatutApprenant.ACTIF,
      ...whereApprenantsPourClasseCours(classeCours, ev.coursPlanifie.matiere.specialite),
    },
    orderBy: [{ nom: "asc" }, { prenom: "asc" }],
  });

  const notesMap = new Map(
    ev.notes.map((n) => [n.apprenantId, n.valeur !== null ? Number(n.valeur) : null]),
  );

  const lignes = trierApprenantsEvaluation(apprenants, tri).map((a) => {
    const val = notesMap.get(a.id) ?? null;
    return {
      id: a.id,
      nomPrenom: `${a.nom} ${a.prenom}`,
      classe: formaterClasseSpecialite(classeVersLibelle(a.classe), a.specialite),
      note: val,
      noteTexte: val !== null ? val.toFixed(2) : "Manquante",
    };
  });

  const stats = calculerStatsEvaluation(lignes.map((l) => l.note));
  const titre = `Notes — ${ev.coursPlanifie.matiere.nom} (${formaterClasseSpecialite(classeCours, ev.coursPlanifie.matiere.specialite)})`;
  const sousTitre = `${ev.examen.nom} (${ev.examen.anneeScolaire.libelle}) · Coeff. ${Number(ev.coursPlanifie.matiere.coefficient)} · Enseignant : ${ev.coursPlanifie.enseignant.nom} ${ev.coursPlanifie.enseignant.prenom}`;

  if (format === "xlsx") {
    const buf = await genererClasseurExcel({
      titre,
      sousTitre,
      nomFeuille: "Notes évaluation",
      colonnes: [
        { header: "ID", key: "id", width: 16 },
        { header: "Nom & Prénom", key: "nomPrenom", width: 30 },
        { header: "Classe", key: "classe", width: 12 },
        { header: "Note / 20", key: "note", width: 14 },
      ],
      lignes: lignes.map((l) => ({
        id: l.id,
        nomPrenom: l.nomPrenom,
        classe: l.classe,
        note: l.note !== null ? l.note : "Manquante",
      })),
    });
    return new NextResponse(new Uint8Array(buf), {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="remedia_evaluation_${ev.id}.xlsx"`,
      },
    });
  }

  const pdf = await genererTableauPdf({
    titre,
    sousTitre,
    entetes: ["ID", "Nom & Prénom", "Classe", "Note / 20"],
    largeurs: [85, "*", 60, 80],
    lignes: lignes.map((l) => [l.id, l.nomPrenom, l.classe, l.noteTexte]),
    resumeBas: [
      `Notes saisies : ${stats.saisies} / ${apprenants.length}`,
      `Moyenne : ${stats.moyenne !== null ? `${stats.moyenne.toFixed(2)} / 20` : "—"}`,
      `Min : ${stats.min !== null ? stats.min.toFixed(2) : "—"}`,
      `Max : ${stats.max !== null ? stats.max.toFixed(2) : "—"}`,
    ],
  });

  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="remedia_evaluation_${ev.id}.pdf"`,
    },
  });
}
