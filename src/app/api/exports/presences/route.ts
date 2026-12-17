import { NextRequest, NextResponse } from "next/server";
import { StatutApprenant, StatutPresence } from "@prisma/client";
import { exigerPermissionServeur } from "@/lib/auth-server";
import { getAnneeScolaireCourante } from "@/lib/annee-scolaire";
import {
  CLASSES_LISTE,
  formaterClasseSpecialite,
  type ClasseNom,
} from "@/lib/constants";
import { formaterDate } from "@/lib/dates";
import {
  classeVersLibelle,
  NON_SUPPRIME,
  prisma,
  whereApprenantsPourClasseCours,
} from "@/lib/prisma";
import { calculerTauxPresence } from "@/lib/services/presences.service";
import { parseDateIsoUtc } from "@/lib/services/seances.service";
import { genererClasseurExcel } from "@/lib/services/exports/excel-export.service";
import { genererTableauPdf } from "@/lib/services/exports/pdf-export.service";

const LIBELLE_PRESENCE: Record<StatutPresence, string> = {
  PRESENT: "Présent",
  ABSENT: "Absent",
  ABSENT_JUSTIFIE: "Absent justifié",
};

function reponseFichier(buffer: Buffer, format: string, nomBase: string) {
  if (format === "xlsx") {
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${nomBase}.xlsx"`,
      },
    });
  }
  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${nomBase}.pdf"`,
    },
  });
}

export async function GET(req: NextRequest) {
  try {
    await exigerPermissionServeur("metier:exporter");
  } catch {
    return NextResponse.json({ erreur: "Accès refusé" }, { status: 403 });
  }

  const sp = req.nextUrl.searchParams;
  const format = sp.get("format") === "xlsx" ? "xlsx" : "pdf";
  const mode = sp.get("mode");
  const seanceId = sp.get("seanceId");

  if (seanceId) {
    const seance = await prisma.seance.findFirst({
      where: { id: seanceId, ...NON_SUPPRIME },
      include: {
        coursPlanifie: {
          include: {
            matiere: true,
            enseignant: { select: { nom: true, prenom: true } },
          },
        },
        presences: { where: NON_SUPPRIME },
      },
    });

    if (!seance) {
      return NextResponse.json({ erreur: "Séance introuvable" }, { status: 404 });
    }

    const classeCours = classeVersLibelle(seance.coursPlanifie.matiere.classe);

    const apprenants = await prisma.apprenant.findMany({
      where: {
        ...NON_SUPPRIME,
        anneeScolaireId: seance.anneeScolaireId,
        statut: StatutApprenant.ACTIF,
        ...whereApprenantsPourClasseCours(classeCours, seance.coursPlanifie.matiere.specialite),
      },
      orderBy: [{ nom: "asc" }, { prenom: "asc" }],
    });

    const classeLibelle = formaterClasseSpecialite(
      classeCours,
      seance.coursPlanifie.matiere.specialite,
    );
    const sousTitre = `Séance du ${formaterDate(seance.date)} (${seance.heureDebut}-${seance.heureFin})${seance.salle ? ` · ${seance.salle}` : ""} · Enseignant : ${seance.coursPlanifie.enseignant.nom} ${seance.coursPlanifie.enseignant.prenom}`;

    if (mode === "appel") {
      const pdf = await genererTableauPdf({
        titre: `Fiche d'appel en salle — ${seance.coursPlanifie.matiere.nom} (${classeLibelle})`,
        sousTitre,
        entetes: ["ID", "Noms et Prénoms", "Classe", "Case à cocher"],
        largeurs: [82, "*", 75, 75],
        lignes: apprenants.map((a) => [
          a.id,
          `${a.nom} ${a.prenom}`,
          formaterClasseSpecialite(classeVersLibelle(a.classe), a.specialite),
          { type: "checkbox" },
        ]),
        resumeBas: [
          `Effectif total : ${apprenants.length}`,
          "Signature enseignant : ________________________",
        ],
      });
      return reponseFichier(pdf, "pdf", `remedia_fiche_appel_${seance.id}`);
    }

    const presParApp = new Map(seance.presences.map((p) => [p.apprenantId, p]));
    const lignes = apprenants.map((a) => {
      const p = presParApp.get(a.id);
      return {
        id: a.id,
        nomPrenom: `${a.nom} ${a.prenom}`,
        classe: formaterClasseSpecialite(classeVersLibelle(a.classe), a.specialite),
        statut: p ? LIBELLE_PRESENCE[p.statut] : "Non pointé",
        motif: p?.motif ?? "—",
      };
    });

    const resume = calculerTauxPresence(seance.presences.map((p) => p.statut));
    const titre = `Liste de présence — ${seance.coursPlanifie.matiere.nom} (${classeLibelle})`;

    if (format === "xlsx") {
      const buf = await genererClasseurExcel({
        titre,
        sousTitre,
        nomFeuille: "Présences",
        colonnes: [
          { header: "ID", key: "id", width: 16 },
          { header: "Nom & Prénom", key: "nomPrenom", width: 28 },
          { header: "Classe", key: "classe", width: 12 },
          { header: "Statut", key: "statut", width: 18 },
          { header: "Motif", key: "motif", width: 30 },
        ],
        lignes,
      });
      return reponseFichier(buf, "xlsx", `remedia_presences_${seance.id}`);
    }

    const pdf = await genererTableauPdf({
      titre,
      sousTitre,
      entetes: ["ID", "Nom & Prénom", "Classe", "Statut", "Motif"],
      largeurs: [78, "*", 48, 85, 115],
      lignes: lignes.map((l) => [l.id, l.nomPrenom, l.classe, l.statut, l.motif]),
      resumeBas: [
        `Effectif : ${apprenants.length}`,
        `Présents : ${resume.presents}`,
        `Absents : ${resume.absents}`,
        `Justifiés : ${resume.absentsJustifies}`,
        `Taux de présence : ${resume.tauxPresence} %`,
      ],
    });
    return reponseFichier(pdf, "pdf", `remedia_presences_${seance.id}`);
  }

  // Export par période
  const annee = await getAnneeScolaireCourante();
  if (!annee) {
    return NextResponse.json({ erreur: "Aucune année scolaire active" }, { status: 400 });
  }

  const dateDebutStr = sp.get("dateDebut") ?? annee.dateDebut.toISOString().slice(0, 10);
  const dateFinStr = sp.get("dateFin") ?? annee.dateFin.toISOString().slice(0, 10);
  const classeStr = sp.get("classe");
  const classeFiltre =
    classeStr && (CLASSES_LISTE as readonly string[]).includes(classeStr)
      ? (classeStr as ClasseNom)
      : null;

  const dDebut = parseDateIsoUtc(dateDebutStr);
  const dFin = parseDateIsoUtc(dateFinStr);

  const presences = await prisma.presence.findMany({
    where: {
      ...NON_SUPPRIME,
      seance: {
        ...NON_SUPPRIME,
        anneeScolaireId: annee.id,
        date: { gte: dDebut, lte: dFin },
      },
      apprenant: {
        ...NON_SUPPRIME,
        ...(classeFiltre ? whereApprenantsPourClasseCours(classeFiltre) : {}),
      },
    },
    include: {
      apprenant: true,
      seance: {
        include: { coursPlanifie: { include: { matiere: true } } },
      },
    },
    orderBy: [{ seance: { date: "desc" } }, { apprenant: { nom: "asc" } }],
  });

  const resume = calculerTauxPresence(presences.map((p) => p.statut));
  const titre = `Registre des présences (${annee.libelle})`;
  const sousTitre = `Période du ${formaterDate(dDebut)} au ${formaterDate(dFin)}${classeFiltre ? ` · Classe ${classeFiltre}` : ""}`;

  const lignes = presences.map((p) => ({
    date: formaterDate(p.seance.date),
    cours: `${p.seance.coursPlanifie.matiere.nom} (${classeVersLibelle(p.seance.coursPlanifie.matiere.classe)})`,
    id: p.apprenant.id,
    nomPrenom: `${p.apprenant.nom} ${p.apprenant.prenom}`,
    classe: classeVersLibelle(p.apprenant.classe),
    statut: LIBELLE_PRESENCE[p.statut],
    motif: p.motif ?? "—",
  }));

  if (format === "xlsx") {
    const buf = await genererClasseurExcel({
      titre,
      sousTitre,
      nomFeuille: "Présences période",
      colonnes: [
        { header: "Date", key: "date", width: 13 },
        { header: "Cours", key: "cours", width: 24 },
        { header: "ID Apprenant", key: "id", width: 16 },
        { header: "Nom & Prénom", key: "nomPrenom", width: 26 },
        { header: "Classe", key: "classe", width: 10 },
        { header: "Statut", key: "statut", width: 16 },
        { header: "Motif", key: "motif", width: 24 },
      ],
      lignes,
    });
    return reponseFichier(buf, "xlsx", `remedia_presences_${dateDebutStr}_${dateFinStr}`);
  }

  const pdf = await genererTableauPdf({
    titre,
    sousTitre,
    orientation: "landscape",
    entetes: ["Date", "Cours", "ID", "Nom & Prénom", "Classe", "Statut", "Motif"],
    largeurs: [60, 120, 74, "*", 46, 80, 110],
    lignes: lignes.map((l) => [
      l.date,
      l.cours,
      l.id,
      l.nomPrenom,
      l.classe,
      l.statut,
      l.motif,
    ]),
    resumeBas: [
      `Total pointages : ${resume.total}`,
      `Présents : ${resume.presents}`,
      `Absents : ${resume.absents}`,
      `Justifiés : ${resume.absentsJustifies}`,
      `Taux global : ${resume.tauxPresence} %`,
    ],
  });
  return reponseFichier(pdf, "pdf", `remedia_presences_${dateDebutStr}_${dateFinStr}`);
}
