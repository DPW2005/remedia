import { StatutApprenant, StatutSeance } from "@prisma/client";
import {
  CLASSES_LISTE,
  resoudreClasseEffectiveApprenant,
  type ClasseNom,
} from "@/lib/constants";
import { formaterDate } from "@/lib/dates";
import { getParametres } from "@/lib/parametres";
import { classeVersLibelle, NON_SUPPRIME, prisma } from "@/lib/prisma";
import { calculerResultatsExamenClasse } from "./notes.service";
import { calculerTauxPresence } from "./presences.service";
import { parseDateIsoUtc } from "./seances.service";

export interface RapportPeriodiqueData {
  anneeLibelle: string;
  periodeLabel: string;
  dateDebutFr: string;
  dateFinFr: string;
  effectifs: {
    total: number;
    actifs: number;
    suspendus: number;
    exclus: number;
    inscriptionsPeriode: number;
  };
  seances: {
    total: number;
    tenues: number;
    planifiees: number;
    reportees: number;
    annulees: number;
  };
  presencesGlobal: {
    total: number;
    presents: number;
    absents: number;
    absentsJustifies: number;
    tauxPresence: number;
  };
  presencesParClasse: Array<{
    classe: ClasseNom;
    effectifActif: number;
    totalPointages: number;
    presents: number;
    absents: number;
    tauxPresence: number;
  }>;
  examens: Array<{
    nom: string;
    dateDebutFr: string;
    dateFinFr: string;
    resultatsParClasse: Array<{
      classe: ClasseNom;
      total: number;
      admis: number;
      refuses: number;
      incomplets: number;
      tauxReussite: number;
      moyenneClasse: number | null;
    }>;
  }>;
}

export async function genererDonneesRapport(params: {
  anneeScolaireId: string;
  dateDebutIso: string;
  dateFinIso: string;
  periodeLabel: string;
}): Promise<RapportPeriodiqueData | null> {
  const annee = await prisma.anneeScolaire.findUnique({
    where: { id: params.anneeScolaireId },
  });
  if (!annee) return null;

  const dDebut = parseDateIsoUtc(params.dateDebutIso);
  const dFin = parseDateIsoUtc(params.dateFinIso);
  const dFinInclus = new Date(dFin);
  dFinInclus.setUTCHours(23, 59, 59, 999);

  const [apprenants, seances, presences, examens, parametres] = await Promise.all([
    prisma.apprenant.findMany({
      where: { ...NON_SUPPRIME, anneeScolaireId: annee.id },
      select: {
        id: true,
        nom: true,
        prenom: true,
        classe: true,
        specialite: true,
        statut: true,
        dateEnregistrement: true,
      },
    }),
    prisma.seance.findMany({
      where: {
        ...NON_SUPPRIME,
        anneeScolaireId: annee.id,
        date: { gte: dDebut, lte: dFin },
      },
      select: { statut: true },
    }),
    prisma.presence.findMany({
      where: {
        ...NON_SUPPRIME,
        apprenant: NON_SUPPRIME,
        seance: {
          ...NON_SUPPRIME,
          anneeScolaireId: annee.id,
          date: { gte: dDebut, lte: dFin },
        },
      },
      include: { apprenant: { select: { classe: true, specialite: true } } },
    }),
    prisma.examen.findMany({
      where: { ...NON_SUPPRIME, anneeScolaireId: annee.id },
      orderBy: { dateDebut: "asc" },
      include: {
        evaluations: {
          where: NON_SUPPRIME,
          include: {
            coursPlanifie: { include: { matiere: true } },
            notes: { where: NON_SUPPRIME },
          },
        },
      },
    }),
    getParametres(),
  ]);

  let actifs = 0;
  let suspendus = 0;
  let exclus = 0;
  let inscriptionsPeriode = 0;
  const actifsParClasse = new Map<ClasseNom, Array<{ id: string; nom: string; prenom: string }>>();

  for (const a of apprenants) {
    if (a.statut === StatutApprenant.ACTIF) actifs += 1;
    else if (a.statut === StatutApprenant.SUSPENDU) suspendus += 1;
    else exclus += 1;

    if (
      a.dateEnregistrement.getTime() >= dDebut.getTime() &&
      a.dateEnregistrement.getTime() <= dFinInclus.getTime()
    ) {
      inscriptionsPeriode += 1;
    }

    if (a.statut === StatutApprenant.ACTIF) {
      const cl = resoudreClasseEffectiveApprenant(classeVersLibelle(a.classe), a.specialite);
      const list = actifsParClasse.get(cl) ?? [];
      list.push({ id: a.id, nom: a.nom, prenom: a.prenom });
      actifsParClasse.set(cl, list);
    }
  }

  let tenues = 0;
  let planifiees = 0;
  let reportees = 0;
  let annulees = 0;
  for (const s of seances) {
    if (s.statut === StatutSeance.TENUE) tenues += 1;
    else if (s.statut === StatutSeance.PLANIFIEE) planifiees += 1;
    else if (s.statut === StatutSeance.REPORTEE) reportees += 1;
    else annulees += 1;
  }

  const presencesGlobal = calculerTauxPresence(presences.map((p) => p.statut));
  const presencesParClasse = CLASSES_LISTE.map((cl) => {
    const statuts = presences
      .filter(
        (p) =>
          resoudreClasseEffectiveApprenant(
            classeVersLibelle(p.apprenant.classe),
            p.apprenant.specialite,
          ) === cl,
      )
      .map((p) => p.statut);
    const calc = calculerTauxPresence(statuts);
    return {
      classe: cl,
      effectifActif: (actifsParClasse.get(cl) ?? []).length,
      totalPointages: calc.total,
      presents: calc.presents,
      absents: calc.absents,
      tauxPresence: calc.tauxPresence,
    };
  }).filter((row) => row.effectifActif > 0 || row.totalPointages > 0);

  const examensRes = examens.map((ex) => {
    const resultatsParClasse = CLASSES_LISTE.map((cl) => {
      const eleves = actifsParClasse.get(cl) ?? [];
      const evals = ex.evaluations.filter(
        (ev) =>
          resoudreClasseEffectiveApprenant(
            classeVersLibelle(ev.coursPlanifie.matiere.classe),
            ev.coursPlanifie.matiere.specialite,
          ) === cl,
      );
      if (eleves.length === 0 || evals.length === 0) return null;

      const matieres = evals.map((ev) => ({
        evaluationId: ev.id,
        matiereNom: ev.coursPlanifie.matiere.nom,
        coefficient: Number(ev.coursPlanifie.matiere.coefficient),
      }));
      const notesIdx = new Map<string, Record<string, number | null>>();
      for (const ev of evals) {
        for (const n of ev.notes) {
          const cur = notesIdx.get(n.apprenantId) ?? {};
          cur[ev.id] = n.valeur !== null ? Number(n.valeur) : null;
          notesIdx.set(n.apprenantId, cur);
        }
      }

      const lignes = calculerResultatsExamenClasse({
        matieres,
        seuilAdmission: parametres.seuil_admission,
        apprenants: eleves.map((e) => ({
          ...e,
          notesParEvaluation: notesIdx.get(e.id) ?? {},
        })),
      });
      const admis = lignes.filter((l) => l.decision === "Admis").length;
      const refuses = lignes.filter((l) => l.decision === "Refusé").length;
      const incomplets = lignes.filter((l) => l.incomplet).length;
      const complets = admis + refuses;
      const moys = lignes
        .map((l) => l.moyenne)
        .filter((m): m is number => m !== null);

      return {
        classe: cl,
        total: lignes.length,
        admis,
        refuses,
        incomplets,
        tauxReussite: complets === 0 ? 0 : Math.round((admis / complets) * 1000) / 10,
        moyenneClasse:
          moys.length === 0
            ? null
            : Math.round((moys.reduce((a, b) => a + b, 0) / moys.length) * 100) / 100,
      };
    }).filter((x): x is NonNullable<typeof x> => x !== null);

    return {
      nom: ex.nom,
      dateDebutFr: formaterDate(ex.dateDebut),
      dateFinFr: formaterDate(ex.dateFin),
      resultatsParClasse,
    };
  });

  return {
    anneeLibelle: annee.libelle,
    periodeLabel: params.periodeLabel,
    dateDebutFr: formaterDate(dDebut),
    dateFinFr: formaterDate(dFin),
    effectifs: {
      total: apprenants.length,
      actifs,
      suspendus,
      exclus,
      inscriptionsPeriode,
    },
    seances: {
      total: seances.length,
      tenues,
      planifiees,
      reportees,
      annulees,
    },
    presencesGlobal,
    presencesParClasse,
    examens: examensRes,
  };
}
