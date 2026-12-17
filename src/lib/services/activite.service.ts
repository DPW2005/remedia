import { StatutApprenant, StatutSeance } from "@prisma/client";
import {
  apprenantSuitMatiere,
  CLASSES_SOCLES,
  estJourCreneauFixe,
  extraireClasseEtSpecialite,
  formaterClasseSpecialite,
  type ClasseNom,
  type ClasseSocleNom,
} from "@/lib/constants";
import { formaterDate, formaterDateHeure } from "@/lib/dates";
import { classeVersLibelle, NON_SUPPRIME, prisma } from "@/lib/prisma";
import { determinerStatutEvaluation } from "@/lib/services/notes.service";
import { formatDateIsoUtc } from "@/lib/services/seances.service";

export interface SeancePourRetardInput {
  id: string;
  dateIso: string; // AAAA-MM-JJ
  dateFr: string;
  heureFin: string; // HH:mm (Africa/Douala UTC+1)
  matiereNom: string;
  classe: ClasseNom;
  specialite?: string | null;
  enseignantNomComplet: string;
}

export interface AppelEnRetard {
  seanceId: string;
  dateFr: string;
  heureFin: string;
  matiereNom: string;
  classe: ClasseSocleNom;
  specialite: string | null;
  classeAffichee: string;
  enseignantNomComplet: string;
  retardHeures: number;
}

export interface EffectifClasseSpecialiteActivite {
  cle: string;
  classe: ClasseSocleNom;
  specialite: string | null;
  libelle: string;
  actifs: number;
  suspendus: number;
  exclus: number;
  total: number;
  badgesProduits: number;
  badgesManquants: number;
}

export interface SyntheseModelesActivite {
  apprenants: {
    total: number;
    actifs: number;
    suspendus: number;
    exclus: number;
    badges: {
      totalAvecBadge: number;
      actifsAvecBadge: number;
      actifsSansBadge: number;
      tauxActifs: number;
    };
    parClasseSpecialite: EffectifClasseSpecialiteActivite[];
  };
  pedagogie: {
    matieresTotal: number;
    matieresTroncCommun: number;
    matieresSpecialisees: number;
    coursPlanifies: number;
    creneauxTotal: number;
    creneauxFixes: number;
    creneauxVariables: number;
  };
  seances: {
    total: number;
    planifiees: number;
    tenues: number;
    reportees: number;
    annulees: number;
    avecAppel: number;
  };
  examens: {
    total: number;
    evaluationsTotal: number;
    evaluationsRemplies: number;
    evaluationsIncompletes: number;
    evaluationsVides: number;
    notesSaisies: number;
  };
}

/**
 * Convertit dateIso + heureFin (en heure locale Africa/Douala = UTC+1 fixe) en timestamp UTC.
 */
function finSeanceEnTimestampUtc(dateIso: string, heureFin: string): number {
  const [y, m, d] = dateIso.split("-").map(Number);
  const [hh, mm] = heureFin.split(":").map(Number);
  // Africa/Douala est en UTC+1 sans changement d'heure
  return Date.UTC(y!, m! - 1, d!, (hh ?? 0) - 1, mm ?? 0);
}

/**
 * Détecte les séances passées sans appel dépassant le délai configuré (ex. 24 h).
 */
export function detecterAppelsEnRetard(
  seancesSansAppel: SeancePourRetardInput[],
  delaiHeures: number,
  maintenant = new Date(),
): AppelEnRetard[] {
  const delaiMs = Math.max(1, delaiHeures) * 3_600_000;
  const nowMs = maintenant.getTime();
  const retards: AppelEnRetard[] = [];

  for (const s of seancesSansAppel) {
    const finMs = finSeanceEnTimestampUtc(s.dateIso, s.heureFin);
    const ecartMs = nowMs - finMs;
    if (ecartMs >= delaiMs) {
      const { classe, specialite } = extraireClasseEtSpecialite(s.classe, s.specialite);
      retards.push({
        seanceId: s.id,
        dateFr: s.dateFr,
        heureFin: s.heureFin,
        matiereNom: s.matiereNom,
        classe,
        specialite,
        classeAffichee: formaterClasseSpecialite(classe, specialite),
        enseignantNomComplet: s.enseignantNomComplet,
        retardHeures: Math.floor(ecartMs / 3_600_000),
      });
    }
  }

  return retards.sort((a, b) => b.retardHeures - a.retardHeures);
}

/**
 * Agrège l'activité des modèles métier (apprenants par classe/spécialité, matières,
 * créneaux fixes/variables, séances et évaluations).
 */
export function agregerActiviteModeles(params: {
  apprenants: Array<{
    id: string;
    classe: ClasseNom;
    specialite?: string | null;
    statut: "ACTIF" | "SUSPENDU" | "EXCLU";
    aBadge?: boolean;
  }>;
  matieres: Array<{
    classe: ClasseNom;
    specialite?: string | null;
  }>;
  nbCoursPlanifies: number;
  creneaux: Array<{ jourSemaine: number }>;
  seances: Array<{
    statut: "PLANIFIEE" | "TENUE" | "ANNULEE" | "REPORTEE";
    avecAppel: boolean;
  }>;
  nbExamens: number;
  evaluations: Array<{
    classe: ClasseNom;
    specialite?: string | null;
    notesApprenantIds: string[];
  }>;
}): SyntheseModelesActivite {
  let actifs = 0;
  let suspendus = 0;
  let exclus = 0;
  let totalAvecBadge = 0;
  let actifsAvecBadge = 0;
  const parCle = new Map<string, EffectifClasseSpecialiteActivite>();
  const apprenantsActifs: Array<{ id: string; classe: ClasseSocleNom; specialite: string | null }> =
    [];

  for (const a of params.apprenants) {
    const aSonBadge = Boolean(a.aBadge);
    if (aSonBadge) totalAvecBadge += 1;

    const norm = extraireClasseEtSpecialite(a.classe, a.specialite);
    const cle = `${norm.classe}::${(norm.specialite ?? "").toUpperCase()}`;
    const entree = parCle.get(cle) ?? {
      cle,
      classe: norm.classe,
      specialite: norm.specialite,
      libelle: formaterClasseSpecialite(norm.classe, norm.specialite),
      actifs: 0,
      suspendus: 0,
      exclus: 0,
      total: 0,
      badgesProduits: 0,
      badgesManquants: 0,
    };

    entree.total += 1;
    if (a.statut === "ACTIF") {
      actifs += 1;
      entree.actifs += 1;
      if (aSonBadge) {
        actifsAvecBadge += 1;
        entree.badgesProduits += 1;
      } else {
        entree.badgesManquants += 1;
      }
      apprenantsActifs.push({ id: a.id, classe: norm.classe, specialite: norm.specialite });
    } else if (a.statut === "SUSPENDU") {
      suspendus += 1;
      entree.suspendus += 1;
    } else {
      exclus += 1;
      entree.exclus += 1;
    }
    parCle.set(cle, entree);
  }

  const ordreClasse = new Map<ClasseSocleNom, number>(CLASSES_SOCLES.map((c, i) => [c, i]));
  const parClasseSpecialite = Array.from(parCle.values()).sort((a, b) => {
    const oa = ordreClasse.get(a.classe) ?? 99;
    const ob = ordreClasse.get(b.classe) ?? 99;
    if (oa !== ob) return oa - ob;
    return (a.specialite ?? "").localeCompare(b.specialite ?? "", "fr");
  });

  let matieresTroncCommun = 0;
  let matieresSpecialisees = 0;
  for (const m of params.matieres) {
    const norm = extraireClasseEtSpecialite(m.classe, m.specialite);
    if (norm.specialite) matieresSpecialisees += 1;
    else matieresTroncCommun += 1;
  }

  let creneauxFixes = 0;
  let creneauxVariables = 0;
  for (const cr of params.creneaux) {
    if (estJourCreneauFixe(cr.jourSemaine)) creneauxFixes += 1;
    else creneauxVariables += 1;
  }

  let planifiees = 0;
  let tenues = 0;
  let reportees = 0;
  let annulees = 0;
  let avecAppel = 0;
  for (const s of params.seances) {
    if (s.statut === "PLANIFIEE") planifiees += 1;
    else if (s.statut === "TENUE") tenues += 1;
    else if (s.statut === "REPORTEE") reportees += 1;
    else if (s.statut === "ANNULEE") annulees += 1;
    if (s.avecAppel) avecAppel += 1;
  }

  let evaluationsRemplies = 0;
  let evaluationsIncompletes = 0;
  let evaluationsVides = 0;
  let notesSaisies = 0;

  for (const ev of params.evaluations) {
    const attendus = apprenantsActifs.filter((a) =>
      apprenantSuitMatiere(a, { classe: ev.classe, specialite: ev.specialite }),
    );
    const notesIds = new Set(ev.notesApprenantIds);
    const nbNotes = attendus.filter((a) => notesIds.has(a.id)).length;
    notesSaisies += ev.notesApprenantIds.length;
    const statut = determinerStatutEvaluation(nbNotes, attendus.length);
    if (statut === "REMPLIE") evaluationsRemplies += 1;
    else if (statut === "INCOMPLETE") evaluationsIncompletes += 1;
    else evaluationsVides += 1;
  }

  return {
    apprenants: {
      total: params.apprenants.length,
      actifs,
      suspendus,
      exclus,
      badges: {
        totalAvecBadge,
        actifsAvecBadge,
        actifsSansBadge: Math.max(0, actifs - actifsAvecBadge),
        tauxActifs: actifs === 0 ? 0 : Math.round((actifsAvecBadge / actifs) * 1000) / 10,
      },
      parClasseSpecialite,
    },
    pedagogie: {
      matieresTotal: params.matieres.length,
      matieresTroncCommun,
      matieresSpecialisees,
      coursPlanifies: params.nbCoursPlanifies,
      creneauxTotal: params.creneaux.length,
      creneauxFixes,
      creneauxVariables,
    },
    seances: {
      total: params.seances.length,
      planifiees,
      tenues,
      reportees,
      annulees,
      avecAppel,
    },
    examens: {
      total: params.nbExamens,
      evaluationsTotal: params.evaluations.length,
      evaluationsRemplies,
      evaluationsIncompletes,
      evaluationsVides,
      notesSaisies,
    },
  };
}

export async function chargerStatistiquesActivite(params: {
  anneeScolaireId: string | null;
  delaiRetardHeures: number;
}) {
  const ilYa30Jours = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const anneeId = params.anneeScolaireId;

  const [
    utilisateurs,
    logs30j,
    seancesSansAppel,
    apprenantsRaw,
    matieresRaw,
    nbCoursPlanifies,
    creneauxRaw,
    seancesRaw,
    nbExamens,
    evaluationsRaw,
  ] = await Promise.all([
    prisma.utilisateur.findMany({
      orderBy: [{ role: "asc" }, { nom: "asc" }],
      select: {
        id: true,
        identifiant: true,
        nom: true,
        prenom: true,
        role: true,
        actif: true,
        derniereConnexion: true,
      },
    }),
    prisma.log.findMany({
      where: { dateHeure: { gte: ilYa30Jours } },
      orderBy: { dateHeure: "desc" },
    }),
    anneeId
      ? prisma.seance.findMany({
          where: {
            ...NON_SUPPRIME,
            anneeScolaireId: anneeId,
            statut: { not: StatutSeance.ANNULEE },
            presences: { none: NON_SUPPRIME },
          },
          include: {
            coursPlanifie: {
              include: { matiere: true, enseignant: { select: { nom: true, prenom: true } } },
            },
          },
        })
      : Promise.resolve([]),
    anneeId
      ? prisma.apprenant.findMany({
          where: { ...NON_SUPPRIME, anneeScolaireId: anneeId },
          select: { id: true, classe: true, specialite: true, statut: true, aBadge: true },
        })
      : Promise.resolve([]),
    anneeId
      ? prisma.matiere.findMany({
          where: { ...NON_SUPPRIME, anneeScolaireId: anneeId },
          select: { classe: true, specialite: true },
        })
      : Promise.resolve([]),
    anneeId
      ? prisma.coursPlanifie.count({
          where: { ...NON_SUPPRIME, anneeScolaireId: anneeId },
        })
      : Promise.resolve(0),
    anneeId
      ? prisma.creneauHoraire.findMany({
          where: {
            ...NON_SUPPRIME,
            coursPlanifie: { ...NON_SUPPRIME, anneeScolaireId: anneeId },
          },
          select: { jourSemaine: true },
        })
      : Promise.resolve([]),
    anneeId
      ? prisma.seance.findMany({
          where: { ...NON_SUPPRIME, anneeScolaireId: anneeId },
          select: {
            statut: true,
            _count: { select: { presences: { where: NON_SUPPRIME } } },
          },
        })
      : Promise.resolve([]),
    anneeId
      ? prisma.examen.count({
          where: { ...NON_SUPPRIME, anneeScolaireId: anneeId },
        })
      : Promise.resolve(0),
    anneeId
      ? prisma.evaluation.findMany({
          where: {
            ...NON_SUPPRIME,
            examen: { ...NON_SUPPRIME, anneeScolaireId: anneeId },
          },
          include: {
            coursPlanifie: { include: { matiere: { select: { classe: true, specialite: true } } } },
            notes: {
              where: { ...NON_SUPPRIME, valeur: { not: null } },
              select: { apprenantId: true },
            },
          },
        })
      : Promise.resolve([]),
  ]);

  const retardsAppel = detecterAppelsEnRetard(
    seancesSansAppel.map((s) => ({
      id: s.id,
      dateIso: formatDateIsoUtc(s.date),
      dateFr: formaterDate(s.date),
      heureFin: s.heureFin,
      matiereNom: s.coursPlanifie.matiere.nom,
      classe: classeVersLibelle(s.coursPlanifie.matiere.classe),
      specialite: s.coursPlanifie.matiere.specialite,
      enseignantNomComplet: `${s.coursPlanifie.enseignant.nom} ${s.coursPlanifie.enseignant.prenom}`,
    })),
    params.delaiRetardHeures,
  );

  const synthese = agregerActiviteModeles({
    apprenants: apprenantsRaw.map((a) => ({
      id: a.id,
      classe: classeVersLibelle(a.classe),
      specialite: a.specialite,
      aBadge: a.aBadge,
      statut:
        a.statut === StatutApprenant.ACTIF
          ? "ACTIF"
          : a.statut === StatutApprenant.SUSPENDU
            ? "SUSPENDU"
            : "EXCLU",
    })),
    matieres: matieresRaw.map((m) => ({
      classe: classeVersLibelle(m.classe),
      specialite: m.specialite,
    })),
    nbCoursPlanifies,
    creneaux: creneauxRaw,
    seances: seancesRaw.map((s) => ({
      statut: s.statut,
      avecAppel: s._count.presences > 0,
    })),
    nbExamens,
    evaluations: evaluationsRaw.map((ev) => ({
      classe: classeVersLibelle(ev.coursPlanifie.matiere.classe),
      specialite: ev.coursPlanifie.matiere.specialite,
      notesApprenantIds: ev.notes.map((n) => n.apprenantId),
    })),
  });

  const parJourMap = new Map<string, number>();
  const parUserCount = new Map<string, number>();
  const dernierLogUser = new Map<string, { dateHeure: Date; message: string }>();

  for (const l of logs30j) {
    const j = formaterDate(l.dateHeure);
    parJourMap.set(j, (parJourMap.get(j) ?? 0) + 1);
    if (l.utilisateurId) {
      parUserCount.set(l.utilisateurId, (parUserCount.get(l.utilisateurId) ?? 0) + 1);
      if (!dernierLogUser.has(l.utilisateurId)) {
        dernierLogUser.set(l.utilisateurId, { dateHeure: l.dateHeure, message: l.message });
      }
    }
  }

  const parJour = Array.from(parJourMap.entries())
    .slice(0, 14)
    .reverse()
    .map(([dateFr, operations]) => ({ dateFr, operations }));

  const parUtilisateur = utilisateurs.map((u) => {
    const dernier = dernierLogUser.get(u.id);
    return {
      identifiant: u.identifiant,
      nomComplet: `${u.nom} ${u.prenom}`,
      role: u.role,
      actif: u.actif,
      derniereConnexionFr: u.derniereConnexion ? formaterDateHeure(u.derniereConnexion) : null,
      operations30j: parUserCount.get(u.id) ?? 0,
      derniereActiviteFr: dernier ? formaterDateHeure(dernier.dateHeure) : null,
      dernierMessage: dernier?.message ?? null,
    };
  });

  return { parJour, parUtilisateur, retardsAppel, synthese };
}
