import { StatutApprenant, StatutPresence, StatutSeance } from "@prisma/client";
import {
  apprenantSuitMatiere,
  CLASSES_SOCLES,
  correspondFiltreCoursClasseSpecialite,
  extraireClasseEtSpecialite,
  formaterClasseSpecialite,
  SPECIALITES_PAR_CLASSE_SOCLE,
  type ClasseNom,
  type ClasseSocleNom,
} from "@/lib/constants";
import { formaterDate } from "@/lib/dates";
import { getParametres } from "@/lib/parametres";
import { classeVersLibelle, NON_SUPPRIME, prisma } from "@/lib/prisma";
import { calculerResultatsExamenClasse } from "./notes.service";
import { calculerTauxPresence } from "./presences.service";
import { parseDateIsoUtc } from "./seances.service";

export interface RapportPresenceClasseRow {
  cle: string;
  classe: ClasseSocleNom;
  specialite: string | null;
  classeAffichee: string;
  effectifActif: number;
  badgesProduits: number;
  badgesManquants: number;
  totalPointages: number;
  presents: number;
  absents: number;
  tauxPresence: number;
}

export interface RapportExamenClasseRow {
  cle: string;
  classe: ClasseSocleNom;
  specialite: string | null;
  classeAffichee: string;
  total: number;
  admis: number;
  refuses: number;
  incomplets: number;
  tauxReussite: number;
  moyenneClasse: number | null;
}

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
  badges: {
    totalAvecBadge: number;
    actifsAvecBadge: number;
    actifsSansBadge: number;
    tauxActifs: number;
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
  presencesParClasse: RapportPresenceClasseRow[];
  examens: Array<{
    id: string;
    nom: string;
    dateDebutFr: string;
    dateFinFr: string;
    resultatsParClasse: RapportExamenClasseRow[];
  }>;
}

function cleCouple(classe: ClasseSocleNom, specialite: string | null): string {
  return `${classe}::${(specialite ?? "").toUpperCase()}`;
}

function trierCouples(
  couples: Array<{ cle: string; classe: ClasseSocleNom; specialite: string | null }>,
) {
  const ordreClasse = new Map<ClasseSocleNom, number>(CLASSES_SOCLES.map((c, i) => [c, i]));
  return [...couples].sort((a, b) => {
    const oa = ordreClasse.get(a.classe) ?? 99;
    const ob = ordreClasse.get(b.classe) ?? 99;
    if (oa !== ob) return oa - ob;
    if (a.specialite === null && b.specialite !== null) return -1;
    if (a.specialite !== null && b.specialite === null) return 1;
    if (!a.specialite || !b.specialite) return 0;

    const base = SPECIALITES_PAR_CLASSE_SOCLE[a.classe].map((s) => s.toUpperCase());
    const ia = base.indexOf(a.specialite.toUpperCase());
    const ib = base.indexOf(b.specialite.toUpperCase());
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.specialite.localeCompare(b.specialite, "fr");
  });
}

/**
 * Agrège de façon pure les données d'un rapport périodique à partir du modèle (Classe, Spécialité).
 */
export function calculerDonneesRapport(params: {
  anneeLibelle: string;
  periodeLabel: string;
  dateDebutMs: number;
  dateFinMsInclus: number;
  dateDebutFr: string;
  dateFinFr: string;
  seuilAdmission: number;
  filtreClasse?: string;
  filtreSpecialite?: string;
  apprenants: Array<{
    id: string;
    nom: string;
    prenom: string;
    classe: ClasseNom;
    specialite?: string | null;
    statut: StatutApprenant;
    aBadge?: boolean;
    dateEnregistrementMs: number;
  }>;
  seances: Array<{ statut: StatutSeance }>;
  presences: Array<{
    statut: StatutPresence;
    apprenantClasse: ClasseNom;
    apprenantSpecialite?: string | null;
  }>;
  examens: Array<{
    id: string;
    nom: string;
    dateDebutFr: string;
    dateFinFr: string;
    evaluations: Array<{
      id: string;
      matiereNom: string;
      classe: ClasseNom;
      specialite?: string | null;
      coefficient: number;
      notes: Array<{ apprenantId: string; valeur: number | null }>;
    }>;
  }>;
}): RapportPeriodiqueData {
  let actifs = 0;
  let suspendus = 0;
  let exclus = 0;
  let inscriptionsPeriode = 0;
  let totalAvecBadge = 0;
  let actifsAvecBadge = 0;

  const couplesMap = new Map<
    string,
    { cle: string; classe: ClasseSocleNom; specialite: string | null }
  >();
  const actifsParCouple = new Map<
    string,
    Array<{ id: string; nom: string; prenom: string; aBadge: boolean }>
  >();

  const enregistrerCouple = (classeRaw: ClasseNom, specRaw?: string | null) => {
    const norm = extraireClasseEtSpecialite(classeRaw, specRaw);
    const cle = cleCouple(norm.classe, norm.specialite);
    if (!couplesMap.has(cle)) {
      couplesMap.set(cle, { cle, classe: norm.classe, specialite: norm.specialite });
    }
    return { ...norm, cle };
  };

  for (const a of params.apprenants) {
    const aSonBadge = Boolean(a.aBadge);
    if (aSonBadge) totalAvecBadge += 1;
    if (a.statut === StatutApprenant.ACTIF) {
      actifs += 1;
      if (aSonBadge) actifsAvecBadge += 1;
    } else if (a.statut === StatutApprenant.SUSPENDU) suspendus += 1;
    else exclus += 1;

    if (
      a.dateEnregistrementMs >= params.dateDebutMs &&
      a.dateEnregistrementMs <= params.dateFinMsInclus
    ) {
      inscriptionsPeriode += 1;
    }

    if (a.statut === StatutApprenant.ACTIF) {
      const { cle } = enregistrerCouple(a.classe, a.specialite);
      const list = actifsParCouple.get(cle) ?? [];
      list.push({ id: a.id, nom: a.nom, prenom: a.prenom, aBadge: aSonBadge });
      actifsParCouple.set(cle, list);
    }
  }

  let tenues = 0;
  let planifiees = 0;
  let reportees = 0;
  let annulees = 0;
  for (const s of params.seances) {
    if (s.statut === StatutSeance.TENUE) tenues += 1;
    else if (s.statut === StatutSeance.PLANIFIEE) planifiees += 1;
    else if (s.statut === StatutSeance.REPORTEE) reportees += 1;
    else annulees += 1;
  }

  const presencesParCle = new Map<string, StatutPresence[]>();
  for (const p of params.presences) {
    const { cle } = enregistrerCouple(p.apprenantClasse, p.apprenantSpecialite);
    const list = presencesParCle.get(cle) ?? [];
    list.push(p.statut);
    presencesParCle.set(cle, list);
  }

  const filtreCl = params.filtreClasse ?? "TOUTES";
  const filtreSp = params.filtreSpecialite ?? "TOUTES";
  const couplesTries = trierCouples(Array.from(couplesMap.values())).filter((c) =>
    correspondFiltreCoursClasseSpecialite(c, filtreCl, filtreSp),
  );

  const presencesGlobal = calculerTauxPresence(params.presences.map((p) => p.statut));

  const presencesParClasse: RapportPresenceClasseRow[] = couplesTries
    .map((c) => {
      const statuts = presencesParCle.get(c.cle) ?? [];
      const calc = calculerTauxPresence(statuts);
      const elevesCouple = actifsParCouple.get(c.cle) ?? [];
      const badgesProduits = elevesCouple.filter((e) => e.aBadge).length;
      return {
        cle: c.cle,
        classe: c.classe,
        specialite: c.specialite,
        classeAffichee: formaterClasseSpecialite(c.classe, c.specialite),
        effectifActif: elevesCouple.length,
        badgesProduits,
        badgesManquants: Math.max(0, elevesCouple.length - badgesProduits),
        totalPointages: calc.total,
        presents: calc.presents,
        absents: calc.absents,
        tauxPresence: calc.tauxPresence,
      };
    })
    .filter((row) => row.effectifActif > 0 || row.totalPointages > 0);

  const examensRes = params.examens.map((ex) => {
    const resultatsParClasse: RapportExamenClasseRow[] = couplesTries
      .map((c) => {
        const eleves = actifsParCouple.get(c.cle) ?? [];
        const evals = ex.evaluations.filter((ev) =>
          apprenantSuitMatiere(
            { classe: c.classe, specialite: c.specialite },
            { classe: ev.classe, specialite: ev.specialite },
          ),
        );
        if (eleves.length === 0 || evals.length === 0) return null;

        const matieres = evals.map((ev) => ({
          evaluationId: ev.id,
          matiereNom: ev.matiereNom,
          coefficient: ev.coefficient,
        }));
        const notesIdx = new Map<string, Record<string, number | null>>();
        for (const ev of evals) {
          for (const n of ev.notes) {
            const cur = notesIdx.get(n.apprenantId) ?? {};
            cur[ev.id] = n.valeur;
            notesIdx.set(n.apprenantId, cur);
          }
        }

        const lignes = calculerResultatsExamenClasse({
          matieres,
          seuilAdmission: params.seuilAdmission,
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
          cle: c.cle,
          classe: c.classe,
          specialite: c.specialite,
          classeAffichee: formaterClasseSpecialite(c.classe, c.specialite),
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
      })
      .filter((x): x is RapportExamenClasseRow => x !== null);

    return {
      id: ex.id,
      nom: ex.nom,
      dateDebutFr: ex.dateDebutFr,
      dateFinFr: ex.dateFinFr,
      resultatsParClasse,
    };
  });

  return {
    anneeLibelle: params.anneeLibelle,
    periodeLabel: params.periodeLabel,
    dateDebutFr: params.dateDebutFr,
    dateFinFr: params.dateFinFr,
    effectifs: {
      total: params.apprenants.length,
      actifs,
      suspendus,
      exclus,
      inscriptionsPeriode,
    },
    badges: {
      totalAvecBadge,
      actifsAvecBadge,
      actifsSansBadge: Math.max(0, actifs - actifsAvecBadge),
      tauxActifs: actifs === 0 ? 0 : Math.round((actifsAvecBadge / actifs) * 1000) / 10,
    },
    seances: {
      total: params.seances.length,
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

export async function genererDonneesRapport(params: {
  anneeScolaireId: string;
  dateDebutIso: string;
  dateFinIso: string;
  periodeLabel: string;
  filtreClasse?: string;
  filtreSpecialite?: string;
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
        aBadge: true,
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

  return calculerDonneesRapport({
    anneeLibelle: annee.libelle,
    periodeLabel: params.periodeLabel,
    dateDebutMs: dDebut.getTime(),
    dateFinMsInclus: dFinInclus.getTime(),
    dateDebutFr: formaterDate(dDebut),
    dateFinFr: formaterDate(dFin),
    seuilAdmission: parametres.seuil_admission,
    filtreClasse: params.filtreClasse,
    filtreSpecialite: params.filtreSpecialite,
    apprenants: apprenants.map((a) => ({
      id: a.id,
      nom: a.nom,
      prenom: a.prenom,
      classe: classeVersLibelle(a.classe),
      specialite: a.specialite,
      statut: a.statut,
      aBadge: a.aBadge,
      dateEnregistrementMs: a.dateEnregistrement.getTime(),
    })),
    seances,
    presences: presences.map((p) => ({
      statut: p.statut,
      apprenantClasse: classeVersLibelle(p.apprenant.classe),
      apprenantSpecialite: p.apprenant.specialite,
    })),
    examens: examens.map((ex) => ({
      id: ex.id,
      nom: ex.nom,
      dateDebutFr: formaterDate(ex.dateDebut),
      dateFinFr: formaterDate(ex.dateFin),
      evaluations: ex.evaluations.map((ev) => ({
        id: ev.id,
        matiereNom: ev.coursPlanifie.matiere.nom,
        classe: classeVersLibelle(ev.coursPlanifie.matiere.classe),
        specialite: ev.coursPlanifie.matiere.specialite,
        coefficient: Number(ev.coursPlanifie.matiere.coefficient),
        notes: ev.notes.map((n) => ({
          apprenantId: n.apprenantId,
          valeur: n.valeur !== null ? Number(n.valeur) : null,
        })),
      })),
    })),
  });
}
