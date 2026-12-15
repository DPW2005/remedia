import { Sexe, StatutApprenant, StatutPresence, StatutSeance } from "@prisma/client";
import {
  CLASSES_PRIORITAIRES,
  resoudreClasseEffectiveApprenant,
  type ClasseNom,
} from "@/lib/constants";
import { formaterDate } from "@/lib/dates";
import { classeVersLibelle, NON_SUPPRIME, prisma } from "@/lib/prisma";
import { calculerSeriesMensuelles, trierClassesPrioritairesDAbord } from "./dashboard.service";
import { calculerResultatsExamenClasse } from "./notes.service";
import { calculerTauxPresence } from "./presences.service";
import { formatDateIsoUtc, parseDateIsoUtc } from "./seances.service";
import { getParametres } from "@/lib/parametres";

export interface DashboardData {
  annee: {
    id: string;
    libelle: string;
    dateDebutIso: string;
    dateFinIso: string;
    dateDebutFr: string;
    dateFinFr: string;
  };
  periodePresence: {
    debutIso: string;
    finIso: string;
  };
  effectifs: {
    total: number;
    actifs: number;
    suspendus: number;
    exclus: number;
  };
  effectifsParClasse: Array<{
    classe: ClasseNom;
    prioritaire: boolean;
    actifs: number;
    total: number;
  }>;
  seriesMensuelles: Array<{
    moisLabel: string;
    effectifActif: number;
    inscriptions: number;
  }>;
  presences: {
    global: {
      total: number;
      presents: number;
      absents: number;
      absentsJustifies: number;
      tauxPresence: number;
    };
    parClasse: Array<{
      classe: ClasseNom;
      prioritaire: boolean;
      tauxPresence: number;
      totalPointages: number;
    }>;
  };
  sexe: Array<{ libelle: string; valeur: number }>;
  etablissements: Array<{ nom: string; valeur: number }>;
  plusAbsents: Array<{
    id: string;
    nomComplet: string;
    classe: ClasseNom;
    absencesNonJustifiees: number;
    totalAbsences: number;
  }>;
  seances: {
    total: number;
    planifiees: number;
    tenues: number;
    reportees: number;
    annulees: number;
  };
  moyennesExamensParClasse: Array<{
    examenNom: string;
    classes: Array<{ classe: ClasseNom; moyenne: number }>;
  }>;
}

export async function chargerDonneesDashboard(params: {
  anneeScolaireId: string;
  periodeDebutIso?: string;
  periodeFinIso?: string;
}): Promise<DashboardData | null> {
  const annee = await prisma.anneeScolaire.findUnique({
    where: { id: params.anneeScolaireId },
  });
  if (!annee) return null;

  const anneeDebutIso = formatDateIsoUtc(annee.dateDebut);
  const anneeFinIso = formatDateIsoUtc(annee.dateFin);
  const debutPresIso =
    params.periodeDebutIso && /^\d{4}-\d{2}-\d{2}$/.test(params.periodeDebutIso)
      ? params.periodeDebutIso
      : anneeDebutIso;
  const finPresIso =
    params.periodeFinIso && /^\d{4}-\d{2}-\d{2}$/.test(params.periodeFinIso)
      ? params.periodeFinIso
      : anneeFinIso;

  const debutPresUtc = parseDateIsoUtc(debutPresIso);
  const finPresUtc = parseDateIsoUtc(finPresIso);

  const [apprenants, historiques, presences, seances, examens, parametres] =
    await Promise.all([
      prisma.apprenant.findMany({
        where: { ...NON_SUPPRIME, anneeScolaireId: annee.id },
        select: {
          id: true,
          nom: true,
          prenom: true,
          sexe: true,
          etablissement: true,
          classe: true,
          specialite: true,
          statut: true,
          dateEnregistrement: true,
        },
      }),
      prisma.historiqueApprenant.findMany({
        where: {
          anneeScolaireId: annee.id,
          apprenant: NON_SUPPRIME,
        },
        select: { apprenantId: true, statut: true, dateEffet: true },
        orderBy: { dateEffet: "asc" },
      }),
      prisma.presence.findMany({
        where: {
          ...NON_SUPPRIME,
          apprenant: NON_SUPPRIME,
          seance: {
            ...NON_SUPPRIME,
            anneeScolaireId: annee.id,
            date: { gte: debutPresUtc, lte: finPresUtc },
          },
        },
        include: {
          apprenant: {
            select: { id: true, nom: true, prenom: true, classe: true, specialite: true },
          },
        },
      }),
      prisma.seance.findMany({
        where: { ...NON_SUPPRIME, anneeScolaireId: annee.id },
        select: { statut: true },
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

  // 1. Effectifs globaux et par classe
  let actifs = 0;
  let suspendus = 0;
  let exclus = 0;
  let garcons = 0;
  let filles = 0;

  const parClasseMap = new Map<ClasseNom, { actifs: number; total: number }>();
  const etabMap = new Map<string, number>();

  for (const a of apprenants) {
    if (a.statut === StatutApprenant.ACTIF) actifs += 1;
    else if (a.statut === StatutApprenant.SUSPENDU) suspendus += 1;
    else exclus += 1;

    if (a.sexe === Sexe.M) garcons += 1;
    else filles += 1;

    const cl = resoudreClasseEffectiveApprenant(classeVersLibelle(a.classe), a.specialite);
    const cur = parClasseMap.get(cl) ?? { actifs: 0, total: 0 };
    cur.total += 1;
    if (a.statut === StatutApprenant.ACTIF) cur.actifs += 1;
    parClasseMap.set(cl, cur);

    if (a.statut === StatutApprenant.ACTIF) {
      etabMap.set(a.etablissement, (etabMap.get(a.etablissement) ?? 0) + 1);
    }
  }

  const prioSet = new Set<ClasseNom>(CLASSES_PRIORITAIRES);
  const classesOrdonnees = trierClassesPrioritairesDAbord();
  const effectifsParClasse = classesOrdonnees.map((cl) => ({
    classe: cl,
    prioritaire: prioSet.has(cl),
    actifs: parClasseMap.get(cl)?.actifs ?? 0,
    total: parClasseMap.get(cl)?.total ?? 0,
  }));

  // 2. Courbe d'effectif + histogramme inscriptions (plafonné au plus tard entre aujourd'hui et dateFin si en cours, ou toute l'année)
  const seriesMensuelles = calculerSeriesMensuelles({
    dateDebutAnnee: annee.dateDebut,
    dateFinAnnee: annee.dateFin,
    historiques,
    datesInscription: apprenants.map((a) => a.dateEnregistrement),
  });

  // 3. Présences globales, par classe, et top absences
  const presGlobal = calculerTauxPresence(presences.map((p) => p.statut));
  const presParClasseMap = new Map<ClasseNom, StatutPresence[]>();
  const absParApprenant = new Map<
    string,
    { id: string; nomComplet: string; classe: ClasseNom; nonJust: number; totalAbs: number }
  >();

  for (const p of presences) {
    const cl = resoudreClasseEffectiveApprenant(
      classeVersLibelle(p.apprenant.classe),
      p.apprenant.specialite,
    );
    const list = presParClasseMap.get(cl) ?? [];
    list.push(p.statut);
    presParClasseMap.set(cl, list);

    if (p.statut === StatutPresence.ABSENT || p.statut === StatutPresence.ABSENT_JUSTIFIE) {
      const cur = absParApprenant.get(p.apprenant.id) ?? {
        id: p.apprenant.id,
        nomComplet: `${p.apprenant.nom} ${p.apprenant.prenom}`,
        classe: cl,
        nonJust: 0,
        totalAbs: 0,
      };
      cur.totalAbs += 1;
      if (p.statut === StatutPresence.ABSENT) cur.nonJust += 1;
      absParApprenant.set(p.apprenant.id, cur);
    }
  }

  const presParClasse = classesOrdonnees
    .map((cl) => {
      const stats = calculerTauxPresence(presParClasseMap.get(cl) ?? []);
      return {
        classe: cl,
        prioritaire: prioSet.has(cl),
        tauxPresence: stats.tauxPresence,
        totalPointages: stats.total,
      };
    })
    .filter((item) => item.prioritaire || item.totalPointages > 0);

  const plusAbsents = Array.from(absParApprenant.values())
    .sort((a, b) => b.nonJust - a.nonJust || b.totalAbs - a.totalAbs)
    .slice(0, 8)
    .map((x) => ({
      id: x.id,
      nomComplet: x.nomComplet,
      classe: x.classe,
      absencesNonJustifiees: x.nonJust,
      totalAbsences: x.totalAbs,
    }));

  // 4. Séances
  let planifiees = 0;
  let tenues = 0;
  let reportees = 0;
  let annulees = 0;
  for (const s of seances) {
    if (s.statut === StatutSeance.PLANIFIEE) planifiees += 1;
    else if (s.statut === StatutSeance.TENUE) tenues += 1;
    else if (s.statut === StatutSeance.REPORTEE) reportees += 1;
    else annulees += 1;
  }

  // 5. Moyennes par classe aux examens
  const appActifsParClasse = new Map<ClasseNom, Array<{ id: string; nom: string; prenom: string }>>();
  for (const a of apprenants) {
    if (a.statut !== StatutApprenant.ACTIF) continue;
    const cl = resoudreClasseEffectiveApprenant(classeVersLibelle(a.classe), a.specialite);
    const list = appActifsParClasse.get(cl) ?? [];
    list.push({ id: a.id, nom: a.nom, prenom: a.prenom });
    appActifsParClasse.set(cl, list);
  }

  const moyennesExamensParClasse = examens.map((ex) => {
    const classesResultats: Array<{ classe: ClasseNom; moyenne: number }> = [];
    for (const cl of classesOrdonnees) {
      const eleves = appActifsParClasse.get(cl) ?? [];
      if (eleves.length === 0) continue;

      const evals = ex.evaluations.filter(
        (ev) =>
          resoudreClasseEffectiveApprenant(
            classeVersLibelle(ev.coursPlanifie.matiere.classe),
            ev.coursPlanifie.matiere.specialite,
          ) === cl,
      );
      if (evals.length === 0) continue;

      const matieres = evals.map((ev) => ({
        evaluationId: ev.id,
        matiereNom: ev.coursPlanifie.matiere.nom,
        coefficient: Number(ev.coursPlanifie.matiere.coefficient),
      }));

      const notesIdx = new Map<string, Record<string, number | null>>();
      for (const ev of evals) {
        for (const n of ev.notes) {
          const obj = notesIdx.get(n.apprenantId) ?? {};
          obj[ev.id] = n.valeur !== null ? Number(n.valeur) : null;
          notesIdx.set(n.apprenantId, obj);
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
      const moyennesValides = lignes
        .map((l) => l.moyenne)
        .filter((m): m is number => m !== null);
      if (moyennesValides.length > 0) {
        const moy =
          moyennesValides.reduce((acc, v) => acc + v, 0) / moyennesValides.length;
        classesResultats.push({ classe: cl, moyenne: Math.round(moy * 100) / 100 });
      }
    }

    return { examenNom: ex.nom, classes: classesResultats };
  });

  const etablissements = Array.from(etabMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 7)
    .map(([nom, valeur]) => ({ nom, valeur }));

  return {
    annee: {
      id: annee.id,
      libelle: annee.libelle,
      dateDebutIso: anneeDebutIso,
      dateFinIso: anneeFinIso,
      dateDebutFr: formaterDate(annee.dateDebut),
      dateFinFr: formaterDate(annee.dateFin),
    },
    periodePresence: {
      debutIso: debutPresIso,
      finIso: finPresIso,
    },
    effectifs: {
      total: apprenants.length,
      actifs,
      suspendus,
      exclus,
    },
    effectifsParClasse,
    seriesMensuelles,
    presences: {
      global: presGlobal,
      parClasse: presParClasse,
    },
    sexe: [
      { libelle: "Garçons", valeur: garcons },
      { libelle: "Filles", valeur: filles },
    ],
    etablissements,
    plusAbsents,
    seances: {
      total: seances.length,
      planifiees,
      tenues,
      reportees,
      annulees,
    },
    moyennesExamensParClasse,
  };
}
