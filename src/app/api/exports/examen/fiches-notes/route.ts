import { NextRequest, NextResponse } from "next/server";
import { StatutApprenant } from "@prisma/client";
import { exigerPermissionServeur } from "@/lib/auth-server";
import { enregistrerLog } from "@/lib/audit";
import {
  apprenantSuitMatiere,
  CLASSES_SOCLES,
  extraireClasseEtSpecialite,
  formaterClasseSpecialite,
  type ClasseSocleNom,
} from "@/lib/constants";
import { formaterDate } from "@/lib/dates";
import { classeVersLibelle, NON_SUPPRIME, prisma } from "@/lib/prisma";
import {
  genererFichesReportNotesPdf,
  type FicheReportEvaluationInput,
} from "@/lib/services/exports/pdf-export.service";

const ORDRE_CLASSE = new Map<ClasseSocleNom, number>(CLASSES_SOCLES.map((c, i) => [c, i]));

export async function GET(req: NextRequest) {
  let user;
  try {
    user = await exigerPermissionServeur("metier:exporter");
  } catch {
    return NextResponse.json({ erreur: "Accès refusé" }, { status: 403 });
  }

  const sp = req.nextUrl.searchParams;
  const examenId = sp.get("examenId");
  const format = sp.get("format") === "json" ? "json" : "pdf";
  const classeFiltre = sp.get("classe") ?? "TOUTES";
  const specialiteFiltre = sp.get("specialite") ?? "TOUTES";

  if (!examenId) {
    return NextResponse.json({ erreur: "Paramètre examenId requis." }, { status: 400 });
  }

  const examen = await prisma.examen.findFirst({
    where: { id: examenId, ...NON_SUPPRIME },
    include: {
      anneeScolaire: true,
      evaluations: {
        where: NON_SUPPRIME,
        include: {
          coursPlanifie: {
            include: {
              matiere: true,
              enseignant: { select: { nom: true, prenom: true } },
            },
          },
        },
      },
    },
  });

  if (!examen) {
    return NextResponse.json({ erreur: "Examen introuvable." }, { status: 404 });
  }

  const apprenantsActifs = await prisma.apprenant.findMany({
    where: {
      ...NON_SUPPRIME,
      anneeScolaireId: examen.anneeScolaireId,
      statut: StatutApprenant.ACTIF,
    },
    orderBy: [{ id: "asc" }],
    select: {
      id: true,
      classe: true,
      specialite: true,
    },
  });

  const periodeFr = `${formaterDate(examen.dateDebut)} — ${formaterDate(examen.dateFin)}`;

  // Ordonner les évaluations logiquement par classe socle, spécialité puis matière
  const evaluationsTriees = [...examen.evaluations]
    .filter((ev) => {
      const classeRaw = classeVersLibelle(ev.coursPlanifie.matiere.classe);
      const ext = extraireClasseEtSpecialite(classeRaw, ev.coursPlanifie.matiere.specialite);
      if (classeFiltre !== "TOUTES" && ext.classe !== classeFiltre) return false;
      if (
        specialiteFiltre !== "TOUTES" &&
        (ext.specialite ?? "").toUpperCase() !== specialiteFiltre.toUpperCase()
      ) {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      const ea = extraireClasseEtSpecialite(
        classeVersLibelle(a.coursPlanifie.matiere.classe),
        a.coursPlanifie.matiere.specialite,
      );
      const eb = extraireClasseEtSpecialite(
        classeVersLibelle(b.coursPlanifie.matiere.classe),
        b.coursPlanifie.matiere.specialite,
      );
      const oa = ORDRE_CLASSE.get(ea.classe) ?? 99;
      const ob = ORDRE_CLASSE.get(eb.classe) ?? 99;
      if (oa !== ob) return oa - ob;
      if (ea.specialite === null && eb.specialite !== null) return -1;
      if (ea.specialite !== null && eb.specialite === null) return 1;
      const specCmp = (ea.specialite ?? "").localeCompare(eb.specialite ?? "", "fr");
      if (specCmp !== 0) return specCmp;
      return a.coursPlanifie.matiere.nom.localeCompare(b.coursPlanifie.matiere.nom, "fr");
    });

  if (evaluationsTriees.length === 0) {
    return NextResponse.json(
      { erreur: "Aucune évaluation trouvée pour cet examen." },
      { status: 400 },
    );
  }

  const fiches: FicheReportEvaluationInput[] = evaluationsTriees.map((ev) => {
    const classeCours = classeVersLibelle(ev.coursPlanifie.matiere.classe);
    const specialiteCours = ev.coursPlanifie.matiere.specialite;
    const classeAffichee = formaterClasseSpecialite(classeCours, specialiteCours);

    const concernes = apprenantsActifs
      .filter((a) =>
        apprenantSuitMatiere(
          { classe: classeVersLibelle(a.classe), specialite: a.specialite },
          { classe: classeCours, specialite: specialiteCours },
        ),
      )
      .sort((a, b) => a.id.localeCompare(b.id, "fr", { numeric: true }))
      .map((a) => ({
        id: a.id,
        classeAffichee: formaterClasseSpecialite(classeVersLibelle(a.classe), a.specialite),
      }));

    return {
      evaluationId: ev.id,
      session: examen.nom,
      periodeFr,
      anneeLibelle: examen.anneeScolaire.libelle,
      matiereNom: ev.coursPlanifie.matiere.nom,
      classeAffichee,
      coefficient: Number(ev.coursPlanifie.matiere.coefficient),
      enseignantNomComplet: `${ev.coursPlanifie.enseignant.nom} ${ev.coursPlanifie.enseignant.prenom}`,
      apprenants: concernes,
    };
  });

  if (format === "json") {
    return NextResponse.json({
      examenId: examen.id,
      examenNom: examen.nom,
      fiches,
    });
  }

  const pdf = await genererFichesReportNotesPdf({
    examenNom: examen.nom,
    fiches,
  });

  await enregistrerLog({
    utilisateurId: user.id,
    message: `Export PDF des fiches de report de notes de l'examen « ${examen.nom} » (${fiches.length} évaluation(s))`,
    api: "GET /api/exports/examen/fiches-notes",
  });

  const slugNom = examen.nom.replace(/[^a-zA-Z0-9_-]+/g, "_");
  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="remedia_fiches_notes_${slugNom}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
