import { Sexe, StatutApprenant, StatutPresence, StatutSeance } from "@prisma/client";
import {
  apprenantSuitMatiere,
  CLASSES_SOCLES,
  extraireClasseEtSpecialite,
  formaterClasseSpecialite,
  type ClasseSocleNom,
} from "@/lib/constants";
import { formaterDate } from "@/lib/dates";
import { getParametres } from "@/lib/parametres";
import { classeVersLibelle, NON_SUPPRIME, prisma } from "@/lib/prisma";
import {
  calculerSeriesMensuelles,
  trierCouplesClasseSpecialite,
} from "./dashboard.service";
import { calculerResultatsExamenClasse } from "./notes.service";
import { calculerTauxPresence } from "./presences.service";
import { formatDateIsoUtc, parseDateIsoUtc } from "./seances.service";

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
  badges: {
    totalAvecBadge: number;
    actifsAvecBadge: number;
    actifsSansBadge: number;
    tauxProductionActifs: number;
    parClasse: Array<{
      classe: ClasseSocleNom;
      actifsAvecBadge: number;
      actifsSansBadge: number;
    }>;
  };
  effectifsParClasse: Array<{
    classe: ClasseSocleNom;
    actifs: number;
    suspendus: number;
    exclus: number;
    total: number;
  }>;
  effectifsParClasseSpecialite: Array<{
    cle: string;
    classe: ClasseSocleNom;
    specialite: string | null;
    classeAffichee: string;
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
      classe: ClasseSocleNom;
      tauxPresence: number;
      totalPointages: number;
    }>;
    parClasseSpecialite: Array<{
      cle: string;
      classeAffichee: string;
      tauxPresence: number;
      totalPointages: number;
    }>;
  };
  sexe: Array<{ libelle: string; valeur: number }>;
  etablissements: Array<{ nom: string; valeur: number }>;
  plusAbsents: Array<{
    id: string;
    nomComplet: string;
    classe: string;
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
    classes: Array<{ classe: string; moyenne: number }>;
  }>;
}

function cleCouple(classe: ClasseSocleNom, specialite: string | null): string {
  return `${classe}::${(specialite ?? "").toUpperCase()}`;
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
          aBadge: true,
          dateEnregistrement: true,
          updatedAt: true,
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

  // 1. Effectifs globaux, par classe socle (5) et par (Classe, Spécialité)
  let actifs = 0;
  let suspendus = 0;
  let exclus = 0;
  let garcons = 0;
  let filles = 0;
  let totalAvecBadge = 0;
  let actifsAvecBadge = 0;

  const parClasseSocle = new Map<
    ClasseSocleNom,
    {
      actifs: number;
      suspendus: number;
      exclus: number;
      total: number;
      actifsAvecBadge: number;
      actifsSansBadge: number;
    }
  >();
  for (const cl of CLASSES_SOCLES) {
    parClasseSocle.set(cl, {
      actifs: 0,
      suspendus: 0,
      exclus: 0,
      total: 0,
      actifsAvecBadge: 0,
      actifsSansBadge: 0,
    });
  }

  const parCoupleMap = new Map<
    string,
    {
      cle: string;
      classe: ClasseSocleNom;
      specialite: string | null;
      classeAffichee: string;
      actifs: number;
      total: number;
    }
  >();
  const etabMap = new Map<string, number>();

  for (const a of apprenants) {
    if (a.aBadge) totalAvecBadge += 1;
    if (a.statut === StatutApprenant.ACTIF) {
      actifs += 1;
      if (a.aBadge) actifsAvecBadge += 1;
    } else if (a.statut === StatutApprenant.SUSPENDU) suspendus += 1;
    else exclus += 1;

    if (a.sexe === Sexe.M) garcons += 1;
    else filles += 1;

    const norm = extraireClasseEtSpecialite(classeVersLibelle(a.classe), a.specialite);
    const statClasse = parClasseSocle.get(norm.classe);
    if (statClasse) {
      statClasse.total += 1;
      if (a.statut === StatutApprenant.ACTIF) {
        statClasse.actifs += 1;
        if (a.aBadge) statClasse.actifsAvecBadge += 1;
        else statClasse.actifsSansBadge += 1;
      } else if (a.statut === StatutApprenant.SUSPENDU) statClasse.suspendus += 1;
      else statClasse.exclus += 1;
    }

    const cle = cleCouple(norm.classe, norm.specialite);
    const curCouple = parCoupleMap.get(cle) ?? {
      cle,
      classe: norm.classe,
      specialite: norm.specialite,
      classeAffichee: formaterClasseSpecialite(norm.classe, norm.specialite),
      actifs: 0,
      total: 0,
    };
    curCouple.total += 1;
    if (a.statut === StatutApprenant.ACTIF) curCouple.actifs += 1;
    parCoupleMap.set(cle, curCouple);

    if (a.statut === StatutApprenant.ACTIF) {
      const etab = a.etablissement.trim();
      if (etab) {
        etabMap.set(etab, (etabMap.get(etab) ?? 0) + 1);
      }
    }
  }

  const effectifsParClasse = CLASSES_SOCLES.map((cl) => ({
    classe: cl,
    ...parClasseSocle.get(cl)!,
  }));

  const effectifsParClasseSpecialite = trierCouplesClasseSpecialite(
    Array.from(parCoupleMap.values()),
  );

  // 2. Courbe d'effectif actif réconciliée avec Apprenant + histogramme inscriptions
  const seriesMensuelles = calculerSeriesMensuelles({
    dateDebutAnnee: annee.dateDebut,
    dateFinAnnee: annee.dateFin,
    historiques,
    datesInscription: apprenants.map((a) => a.dateEnregistrement),
    apprenants: apprenants.map((a) => ({
      id: a.id,
      statut: a.statut,
      dateEnregistrement: a.dateEnregistrement,
      updatedAt: a.updatedAt,
    })),
  });

  // 3. Présences globales, par classe socle, par (Classe, Spécialité) et top absences
  const presGlobal = calculerTauxPresence(presences.map((p) => p.statut));
  const presParClasseSocleMap = new Map<ClasseSocleNom, StatutPresence[]>();
  const presParCoupleMap = new Map<
    string,
    {
      cle: string;
      classe: ClasseSocleNom;
      specialite: string | null;
      classeAffichee: string;
      statuts: StatutPresence[];
    }
  >();
  const absParApprenant = new Map<
    string,
    { id: string; nomComplet: string; classe: string; nonJust: number; totalAbs: number }
  >();

  for (const p of presences) {
    const norm = extraireClasseEtSpecialite(
      classeVersLibelle(p.apprenant.classe),
      p.apprenant.specialite,
    );
    const listClasse = presParClasseSocleMap.get(norm.classe) ?? [];
    listClasse.push(p.statut);
    presParClasseSocleMap.set(norm.classe, listClasse);

    const cle = cleCouple(norm.classe, norm.specialite);
    const curCouple = presParCoupleMap.get(cle) ?? {
      cle,
      classe: norm.classe,
      specialite: norm.specialite,
      classeAffichee: formaterClasseSpecialite(norm.classe, norm.specialite),
      statuts: [],
    };
    curCouple.statuts.push(p.statut);
    presParCoupleMap.set(cle, curCouple);

    if (p.statut === StatutPresence.ABSENT || p.statut === StatutPresence.ABSENT_JUSTIFIE) {
      const cur = absParApprenant.get(p.apprenant.id) ?? {
        id: p.apprenant.id,
        nomComplet: `${p.apprenant.nom} ${p.apprenant.prenom}`,
        classe: formaterClasseSpecialite(norm.classe, norm.specialite),
        nonJust: 0,
        totalAbs: 0,
      };
      cur.totalAbs += 1;
      if (p.statut === StatutPresence.ABSENT) cur.nonJust += 1;
      absParApprenant.set(p.apprenant.id, cur);
    }
  }

  const presParClasse = CLASSES_SOCLES.map((cl) => {
    const stats = calculerTauxPresence(presParClasseSocleMap.get(cl) ?? []);
    return {
      classe: cl,
      tauxPresence: stats.tauxPresence,
      totalPointages: stats.total,
    };
  }).filter((item) => (parClasseSocle.get(item.classe)?.actifs ?? 0) > 0 || item.totalPointages > 0);

  const presParClasseSpecialite = trierCouplesClasseSpecialite(
    Array.from(presParCoupleMap.values()),
  ).map((item) => {
    const stats = calculerTauxPresence(item.statuts);
    return {
      cle: item.cle,
      classeAffichee: item.classeAffichee,
      tauxPresence: stats.tauxPresence,
      totalPointages: stats.total,
    };
  });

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

  // 5. Moyennes par (Classe, Spécialité) aux examens (incluant tronc commun)
  const appActifsParCouple = new Map<
    string,
    {
      classe: ClasseSocleNom;
      specialite: string | null;
      classeAffichee: string;
      eleves: Array<{ id: string; nom: string; prenom: string }>;
    }
  >();

  for (const a of apprenants) {
    if (a.statut !== StatutApprenant.ACTIF) continue;
    const norm = extraireClasseEtSpecialite(classeVersLibelle(a.classe), a.specialite);
    const cle = cleCouple(norm.classe, norm.specialite);
    const cur = appActifsParCouple.get(cle) ?? {
      classe: norm.classe,
      specialite: norm.specialite,
      classeAffichee: formaterClasseSpecialite(norm.classe, norm.specialite),
      eleves: [],
    };
    cur.eleves.push({ id: a.id, nom: a.nom, prenom: a.prenom });
    appActifsParCouple.set(cle, cur);
  }

  const couplesActifsOrdonnes = trierCouplesClasseSpecialite(
    Array.from(appActifsParCouple.values()),
  );

  const moyennesExamensParClasse = examens.map((ex) => {
    const classesResultats: Array<{ classe: string; moyenne: number }> = [];
    for (const grp of couplesActifsOrdonnes) {
      if (grp.eleves.length === 0) continue;

      const evals = ex.evaluations.filter((ev) =>
        apprenantSuitMatiere(
          { classe: grp.classe, specialite: grp.specialite },
          {
            classe: classeVersLibelle(ev.coursPlanifie.matiere.classe),
            specialite: ev.coursPlanifie.matiere.specialite,
          },
        ),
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
        apprenants: grp.eleves.map((e) => ({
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
        classesResultats.push({
          classe: grp.classeAffichee,
          moyenne: Math.round(moy * 100) / 100,
        });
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
    badges: {
      totalAvecBadge,
      actifsAvecBadge,
      actifsSansBadge: Math.max(0, actifs - actifsAvecBadge),
      tauxProductionActifs:
        actifs === 0 ? 0 : Math.round((actifsAvecBadge / actifs) * 1000) / 10,
      parClasse: CLASSES_SOCLES.map((cl) => {
        const s = parClasseSocle.get(cl)!;
        return {
          classe: cl,
          actifsAvecBadge: s.actifsAvecBadge,
          actifsSansBadge: s.actifsSansBadge,
        };
      }),
    },
    effectifsParClasse,
    effectifsParClasseSpecialite,
    seriesMensuelles,
    presences: {
      global: presGlobal,
      parClasse: presParClasse,
      parClasseSpecialite: presParClasseSpecialite,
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
