import { NextRequest, NextResponse } from "next/server";
import { StatutSeance } from "@prisma/client";
import { getAnneeScolaireCourante } from "@/lib/annee-scolaire";
import { exigerPermissionServeur } from "@/lib/auth-server";
import {
  CLASSES_LISTE,
  getClassesSuiviesParApprenant,
  JOURS_SEMAINE,
  resoudreClasseEffectiveApprenant,
} from "@/lib/constants";
import { formaterDate } from "@/lib/dates";
import { classeVersLibelle, NON_SUPPRIME, prisma } from "@/lib/prisma";
import {
  getBornesSemaine,
  jourSemaineIso,
  parseDateIsoUtc,
} from "@/lib/services/seances.service";
import { genererClasseurExcel } from "@/lib/services/exports/excel-export.service";
import { genererTableauPdf } from "@/lib/services/exports/pdf-export.service";

export async function GET(req: NextRequest) {
  try {
    await exigerPermissionServeur("metier:exporter");
  } catch {
    return NextResponse.json({ erreur: "Accès refusé" }, { status: 403 });
  }

  const annee = await getAnneeScolaireCourante();
  if (!annee) {
    return NextResponse.json({ erreur: "Aucune année scolaire" }, { status: 400 });
  }

  const sp = req.nextUrl.searchParams;
  const format = sp.get("format") === "xlsx" ? "xlsx" : "pdf";
  const aujourdHui = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Douala",
  }).format(new Date());
  const semaineParam = sp.get("semaine");
  const dateRef =
    semaineParam && /^\d{4}-\d{2}-\d{2}$/.test(semaineParam) ? semaineParam : aujourdHui;

  const bornes = getBornesSemaine(dateRef);
  const debutUtc = parseDateIsoUtc(bornes.lundiIso);
  const finUtc = parseDateIsoUtc(bornes.dimancheIso);

  const filtreClasse = sp.get("classe") ?? "TOUTES";
  const filtreEns = sp.get("enseignantId") ?? "TOUS";
  const filtreDept = sp.get("departementId") ?? "TOUS";

  const seances = await prisma.seance.findMany({
    where: {
      ...NON_SUPPRIME,
      anneeScolaireId: annee.id,
      date: { gte: debutUtc, lte: finUtc },
    },
    include: {
      coursPlanifie: {
        include: {
          matiere: { include: { departement: true } },
          enseignant: true,
        },
      },
    },
    orderBy: [{ date: "asc" }, { heureDebut: "asc" }],
  });

  const filtrees = seances.filter((s) => {
    if (filtreEns !== "TOUS" && s.coursPlanifie.enseignantId !== filtreEns) return false;
    if (filtreDept !== "TOUS" && s.coursPlanifie.matiere.departementId !== filtreDept) {
      return false;
    }
    return true;
  });

  const aDimanche = filtrees.some((s) => jourSemaineIso(s.date) === 7);
  const jours = bornes.joursDates.filter((j) => j.numero <= 6 || aDimanche);
  const classes =
    filtreClasse !== "TOUTES"
      ? CLASSES_LISTE.filter((c) => c === filtreClasse)
      : [...CLASSES_LISTE];

  const titre = `Emploi du temps hebdomadaire (${annee.libelle})`;
  const sousTitre = `Semaine du ${formaterDate(debutUtc)} au ${formaterDate(parseDateIsoUtc(bornes.samediIso))}`;

  const entetesJours = jours.map((j) => {
    const lib = JOURS_SEMAINE.find((x) => x.numero === j.numero)?.libelle ?? `J${j.numero}`;
    return `${lib}\n${formaterDate(parseDateIsoUtc(j.dateIso))}`;
  });

  const lignesGrille = classes.map((classe) => {
    const suivies = new Set(getClassesSuiviesParApprenant(classe));
    const cellules = jours.map((j) => {
      const items = filtrees
        .filter(
          (s) =>
            jourSemaineIso(s.date) === j.numero &&
            suivies.has(
              resoudreClasseEffectiveApprenant(
                classeVersLibelle(s.coursPlanifie.matiere.classe),
                s.coursPlanifie.matiere.specialite,
              ),
            ),
        )
        .sort((a, b) => a.heureDebut.localeCompare(b.heureDebut));

      if (items.length === 0) return "—";
      return items
        .map((s) => {
          const base = `${s.heureDebut}-${s.heureFin} ${s.coursPlanifie.matiere.nom} (${s.coursPlanifie.enseignant.nom}${s.salle ? `, ${s.salle}` : ""})`;
          return s.statut === StatutSeance.ANNULEE ? `[ANNULÉE] ${base}` : base;
        })
        .join("\n");
    });
    return { classe, cellules };
  });

  if (format === "xlsx") {
    const colonnes = [
      { header: "Classe", key: "classe", width: 12 },
      ...jours.map((j, idx) => ({
        header: entetesJours[idx]!.replace("\n", " "),
        key: `j${j.numero}`,
        width: 28,
      })),
    ];
    const lignes = lignesGrille.map((row) => {
      const obj: Record<string, string> = { classe: row.classe };
      jours.forEach((j, idx) => {
        obj[`j${j.numero}`] = row.cellules[idx] ?? "—";
      });
      return obj;
    });
    const buf = await genererClasseurExcel({
      titre,
      sousTitre,
      nomFeuille: "Emploi du temps",
      colonnes,
      lignes,
    });
    return new NextResponse(new Uint8Array(buf), {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="remedia_edt_${bornes.lundiIso}.xlsx"`,
      },
    });
  }

  const pdf = await genererTableauPdf({
    titre,
    sousTitre,
    orientation: "landscape",
    entetes: ["Classe", ...entetesJours],
    largeurs: [48, ...jours.map(() => "*")],
    lignes: lignesGrille.map((r) => [r.classe, ...r.cellules]),
  });

  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="remedia_edt_${bornes.lundiIso}.pdf"`,
    },
  });
}
