import { NextRequest, NextResponse } from "next/server";
import { StatutApprenant } from "@prisma/client";
import { getAnneeScolaireCourante } from "@/lib/annee-scolaire";
import { exigerPermissionServeur } from "@/lib/auth-server";
import { enregistrerLog } from "@/lib/audit";
import { CLASSES_SOCLES, extraireClasseEtSpecialite, type ClasseSocleNom } from "@/lib/constants";
import { formaterDate } from "@/lib/dates";
import { classeVersLibelle, libelleVersClasse, NON_SUPPRIME, prisma } from "@/lib/prisma";
import { genererClasseurExcel } from "@/lib/services/exports/excel-export.service";
import { genererTableauPdf } from "@/lib/services/exports/pdf-export.service";

export async function GET(req: NextRequest) {
  let user;
  try {
    user = await exigerPermissionServeur("metier:exporter");
  } catch {
    return NextResponse.json({ erreur: "Accès refusé" }, { status: 403 });
  }

  const annee = await getAnneeScolaireCourante();
  if (!annee) {
    return NextResponse.json({ erreur: "Aucune année scolaire active" }, { status: 400 });
  }

  const sp = req.nextUrl.searchParams;
  const format = sp.get("format") === "pdf" ? "pdf" : "xlsx";
  const classe = sp.get("classe") ?? "TOUTES";
  const specialite = sp.get("specialite") ?? "TOUTES";
  const etablissement = sp.get("etablissement") ?? "TOUS";
  const statut = sp.get("statut") ?? "TOUS";
  const badge = sp.get("badge") ?? "TOUS";

  const classeValide = (CLASSES_SOCLES as readonly string[]).includes(classe)
    ? libelleVersClasse(classe as ClasseSocleNom)
    : undefined;

  const apprenantsRaw = await prisma.apprenant.findMany({
    where: {
      ...NON_SUPPRIME,
      anneeScolaireId: annee.id,
      ...(classeValide ? { classe: classeValide } : {}),
      ...(statut !== "TOUS" && Object.values(StatutApprenant).includes(statut as StatutApprenant)
        ? { statut: statut as StatutApprenant }
        : {}),
      ...(badge === "AVEC" ? { aBadge: true } : badge === "SANS" ? { aBadge: false } : {}),
    },
    orderBy: [{ id: "asc" }],
    include: {
      tuteur: {
        select: { nom: true, prenom: true, telephone: true, deletedAt: true },
      },
    },
  });

  const filtres = apprenantsRaw.filter((a) => {
    const ext = extraireClasseEtSpecialite(classeVersLibelle(a.classe), a.specialite);
    if (
      specialite !== "TOUTES" &&
      (ext.specialite ?? "").toUpperCase() !== specialite.toUpperCase()
    ) {
      return false;
    }
    if (
      etablissement !== "TOUS" &&
      a.etablissement.trim().toUpperCase() !== etablissement.trim().toUpperCase()
    ) {
      return false;
    }
    return true;
  });

  const lignes = filtres.map((a) => {
    const ext = extraireClasseEtSpecialite(classeVersLibelle(a.classe), a.specialite);
    const tuteur = a.tuteur && !a.tuteur.deletedAt ? a.tuteur : null;
    return {
      id: a.id,
      nom: a.nom,
      prenom: a.prenom,
      sexe: a.sexe,
      dateNaissance: formaterDate(a.dateNaissance),
      classe: ext.classe,
      specialite: ext.specialite ?? "—",
      etablissement: a.etablissement,
      matriculeScolaire: a.matriculeScolaire ?? "—",
      lieuResidence: a.lieuResidence,
      tuteur: tuteur ? `${tuteur.nom} ${tuteur.prenom}` : "—",
      tuteurTel: tuteur?.telephone ?? "—",
      statut: a.statut,
      aBadge: a.aBadge ? "Oui" : "Non",
      dateEnregistrement: formaterDate(a.dateEnregistrement),
    };
  });

  const sousTitre = `Année ${annee.libelle} · ${lignes.length} apprenant(s)`;

  if (format === "pdf") {
    const pdfBuf = await genererTableauPdf({
      titre: "Liste des apprenants",
      sousTitre,
      orientation: "landscape",
      entetes: [
        "ID",
        "Nom & Prénom",
        "Sexe",
        "Classe",
        "Spécialité",
        "Établissement",
        "Matricule",
        "Tuteur",
        "Contact",
        "Statut",
        "Badge",
      ],
      largeurs: [64, "*", 26, 38, 48, 95, 62, 80, 56, 44, 34],
      lignes: lignes.map((l) => [
        l.id,
        `${l.nom} ${l.prenom}`,
        l.sexe,
        l.classe,
        l.specialite,
        l.etablissement,
        l.matriculeScolaire,
        l.tuteur,
        l.tuteurTel,
        l.statut,
        l.aBadge,
      ]),
      resumeBas: [`Total exporté : ${lignes.length} apprenant(s)`],
    });

    await enregistrerLog({
      utilisateurId: user.id,
      message: `Export PDF de la liste des apprenants (${lignes.length} ligne(s))`,
      api: "GET /api/exports/apprenants?format=pdf",
    });

    return new NextResponse(new Uint8Array(pdfBuf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="remedia_apprenants_${annee.libelle}.pdf"`,
      },
    });
  }

  const buffer = await genererClasseurExcel({
    titre: "Liste des apprenants",
    sousTitre,
    nomFeuille: "Apprenants",
    colonnes: [
      { header: "ID", key: "id", width: 16 },
      { header: "Nom", key: "nom", width: 18 },
      { header: "Prénom", key: "prenom", width: 18 },
      { header: "Sexe", key: "sexe", width: 8 },
      { header: "Date naissance", key: "dateNaissance", width: 15 },
      { header: "Classe", key: "classe", width: 10 },
      { header: "Spécialité", key: "specialite", width: 14 },
      { header: "Établissement", key: "etablissement", width: 26 },
      { header: "Matricule scolaire", key: "matriculeScolaire", width: 18 },
      { header: "Lieu de résidence", key: "lieuResidence", width: 18 },
      { header: "Tuteur", key: "tuteur", width: 22 },
      { header: "Contact parent", key: "tuteurTel", width: 16 },
      { header: "Statut", key: "statut", width: 12 },
      { header: "A son badge : oui / non", key: "aBadge", width: 22 },
      { header: "Date inscription", key: "dateEnregistrement", width: 16 },
    ],
    lignes,
  });

  await enregistrerLog({
    utilisateurId: user.id,
    message: `Export Excel de la liste des apprenants (${lignes.length} ligne(s))`,
    api: "GET /api/exports/apprenants?format=xlsx",
  });

  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="remedia_apprenants_${annee.libelle}.xlsx"`,
    },
  });
}
