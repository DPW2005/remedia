import { NextRequest, NextResponse } from "next/server";
import { exigerPermissionServeur } from "@/lib/auth-server";
import { enregistrerLog } from "@/lib/audit";
import { NON_SUPPRIME, prisma } from "@/lib/prisma";
import { genererClasseurExcel } from "@/lib/services/exports/excel-export.service";
import { genererTableauPdf } from "@/lib/services/exports/pdf-export.service";

export async function GET(req: NextRequest) {
  let user;
  try {
    user = await exigerPermissionServeur("metier:exporter");
  } catch {
    return NextResponse.json({ erreur: "Accès refusé" }, { status: 403 });
  }

  const format = req.nextUrl.searchParams.get("format") === "xlsx" ? "xlsx" : "pdf";

  const tuteursRaw = await prisma.tuteur.findMany({
    where: NON_SUPPRIME,
    orderBy: [{ nom: "asc" }, { prenom: "asc" }],
    include: {
      _count: {
        select: {
          apprenants: { where: NON_SUPPRIME },
        },
      },
    },
  });

  const sousTitre = `Parents et responsables légaux · ${tuteursRaw.length} tuteur(s) enregistré(s)`;

  if (format === "xlsx") {
    const buffer = await genererClasseurExcel({
      titre: "Liste des tuteurs",
      sousTitre,
      nomFeuille: "Tuteurs",
      colonnes: [
        { header: "Nom", key: "nom", width: 22 },
        { header: "Prénom", key: "prenom", width: 22 },
        { header: "Téléphone", key: "telephone", width: 18 },
        { header: "Lieu de résidence", key: "lieuResidence", width: 24 },
        { header: "Apprenants suivis", key: "nbApprenants", width: 18 },
      ],
      lignes: tuteursRaw.map((t) => ({
        nom: t.nom,
        prenom: t.prenom,
        telephone: t.telephone,
        lieuResidence: t.lieuResidence,
        nbApprenants: t._count.apprenants,
      })),
    });

    await enregistrerLog({
      utilisateurId: user.id,
      message: `Export Excel de la liste des tuteurs (${tuteursRaw.length} ligne(s))`,
      api: "GET /api/exports/tuteurs?format=xlsx",
    });

    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": 'attachment; filename="remedia_tuteurs.xlsx"',
      },
    });
  }

  const pdfBuf = await genererTableauPdf({
    titre: "Liste des tuteurs",
    sousTitre,
    orientation: "portrait",
    entetes: ["Nom & Prénom", "Téléphone", "Lieu de résidence", "Apprenants suivis"],
    largeurs: ["*", 95, 130, 85],
    lignes: tuteursRaw.map((t) => [
      `${t.nom} ${t.prenom}`,
      t.telephone,
      t.lieuResidence,
      String(t._count.apprenants),
    ]),
    resumeBas: [`Total exporté : ${tuteursRaw.length} tuteur(s)`],
  });

  await enregistrerLog({
    utilisateurId: user.id,
    message: `Export PDF de la liste des tuteurs (${tuteursRaw.length} ligne(s))`,
    api: "GET /api/exports/tuteurs?format=pdf",
  });

  return new NextResponse(new Uint8Array(pdfBuf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'attachment; filename="remedia_tuteurs.pdf"',
    },
  });
}
