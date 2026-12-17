import { StatutApprenant, StatutPresence, StatutSeance } from "@prisma/client";
import { apprenantSuitMatiere } from "@/lib/constants";
import { formaterDate } from "@/lib/dates";
import { classeVersLibelle, NON_SUPPRIME, prisma } from "@/lib/prisma";
import {
  detecterAnomalies,
  type AnomalieDetectee,
} from "./anomalies.service";
import { formatDateIsoUtc } from "./seances.service";

export async function chargerAnomaliesAnnee(
  anneeScolaireId: string,
): Promise<AnomalieDetectee[]> {
  const aujourdHuiIso = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Douala",
  }).format(new Date());

  const [
    seances,
    absencesJustifiees,
    apprenants,
    enseignants,
    departements,
    matieres,
    cours,
    creneaux,
    examens,
    evaluations,
  ] = await Promise.all([
    prisma.seance.findMany({
      where: {
        ...NON_SUPPRIME,
        anneeScolaireId,
        statut: { not: StatutSeance.ANNULEE },
        presences: { none: NON_SUPPRIME },
      },
      include: { coursPlanifie: { include: { matiere: true } } },
      orderBy: { date: "desc" },
    }),
    prisma.presence.findMany({
      where: {
        ...NON_SUPPRIME,
        statut: StatutPresence.ABSENT_JUSTIFIE,
        OR: [{ motif: null }, { motif: "" }],
        seance: { ...NON_SUPPRIME, anneeScolaireId },
        apprenant: NON_SUPPRIME,
      },
      include: {
        apprenant: { select: { nom: true, prenom: true } },
        seance: {
          include: { coursPlanifie: { include: { matiere: { select: { nom: true } } } } },
        },
      },
    }),
    prisma.apprenant.findMany({
      where: { ...NON_SUPPRIME, anneeScolaireId },
      include: { tuteur: { select: { deletedAt: true, telephone: true } } },
    }),
    prisma.enseignant.findMany({
      where: NON_SUPPRIME,
      include: {
        coursPlanifies: {
          where: { ...NON_SUPPRIME, anneeScolaireId },
          include: { creneaux: { where: NON_SUPPRIME, select: { id: true } } },
        },
      },
    }),
    prisma.departement.findMany({
      where: NON_SUPPRIME,
      include: { responsable: { select: { deletedAt: true } } },
    }),
    prisma.matiere.findMany({
      where: { ...NON_SUPPRIME, anneeScolaireId },
      include: { coursPlanifies: { where: NON_SUPPRIME, select: { id: true } } },
    }),
    prisma.coursPlanifie.findMany({
      where: { ...NON_SUPPRIME, anneeScolaireId },
      include: {
        matiere: true,
        enseignant: { select: { nom: true, prenom: true } },
        creneaux: { where: NON_SUPPRIME, select: { id: true } },
      },
    }),
    prisma.creneauHoraire.findMany({
      where: {
        ...NON_SUPPRIME,
        coursPlanifie: { ...NON_SUPPRIME, anneeScolaireId },
      },
      include: {
        coursPlanifie: {
          include: {
            matiere: true,
            enseignant: { select: { id: true, nom: true, prenom: true } },
          },
        },
      },
    }),
    prisma.examen.findMany({
      where: { ...NON_SUPPRIME, anneeScolaireId },
      include: { evaluations: { where: NON_SUPPRIME, select: { id: true } } },
    }),
    prisma.evaluation.findMany({
      where: {
        ...NON_SUPPRIME,
        examen: { ...NON_SUPPRIME, anneeScolaireId },
      },
      include: {
        examen: { select: { id: true, nom: true } },
        coursPlanifie: { include: { matiere: true } },
        notes: {
          where: { ...NON_SUPPRIME, valeur: { not: null } },
          select: { apprenantId: true },
        },
      },
    }),
  ]);

  const apprenantsActifs = apprenants
    .filter((a) => a.statut === StatutApprenant.ACTIF)
    .map((a) => ({
      id: a.id,
      classe: classeVersLibelle(a.classe),
      specialite: a.specialite,
    }));

  return detecterAnomalies({
    aujourdHuiIso,
    seancesPasseesSansAppel: seances.map((s) => ({
      id: s.id,
      dateIso: formatDateIsoUtc(s.date),
      dateFr: formaterDate(s.date),
      heureDebut: s.heureDebut,
      matiereNom: s.coursPlanifie.matiere.nom,
      classe: classeVersLibelle(s.coursPlanifie.matiere.classe),
      specialite: s.coursPlanifie.matiere.specialite,
    })),
    absencesJustifieesSansMotif: absencesJustifiees.map((p) => ({
      presenceId: p.id,
      seanceId: p.seanceId,
      dateFr: formaterDate(p.seance.date),
      matiereNom: p.seance.coursPlanifie.matiere.nom,
      apprenantNomComplet: `${p.apprenant.nom} ${p.apprenant.prenom}`,
    })),
    apprenants: apprenants.map((a) => ({
      id: a.id,
      nom: a.nom,
      prenom: a.prenom,
      dateNaissanceIso: formatDateIsoUtc(a.dateNaissance),
      matriculeScolaire: a.matriculeScolaire,
      classe: classeVersLibelle(a.classe),
      specialite: a.specialite,
      statutActif: a.statut === StatutApprenant.ACTIF,
      tuteurActifPresent: Boolean(a.tuteurId && a.tuteur && !a.tuteur.deletedAt),
      aBadge: a.aBadge,
      etablissement: a.etablissement,
      tuteurTelephone: a.tuteur && !a.tuteur.deletedAt ? a.tuteur.telephone : null,
      malade: a.malade,
      detailsMaladie: a.detailsMaladie,
    })),
    enseignants: enseignants.map((e) => ({
      id: e.id,
      nom: e.nom,
      prenom: e.prenom,
      nbCreneauxActifs: e.coursPlanifies.reduce((acc, c) => acc + c.creneaux.length, 0),
    })),
    departements: departements.map((d) => ({
      id: d.id,
      nom: d.nom,
      responsableActifPresent: Boolean(d.responsableId && d.responsable && !d.responsable.deletedAt),
    })),
    matieres: matieres.map((m) => ({
      id: m.id,
      nom: m.nom,
      classe: classeVersLibelle(m.classe),
      specialite: m.specialite,
      nbCoursPlanifies: m.coursPlanifies.length,
    })),
    cours: cours.map((c) => ({
      id: c.id,
      matiereNom: c.matiere.nom,
      classe: classeVersLibelle(c.matiere.classe),
      specialite: c.matiere.specialite,
      enseignantNomComplet: `${c.enseignant.nom} ${c.enseignant.prenom}`,
      nbCreneauxActifs: c.creneaux.length,
    })),
    creneaux: creneaux.map((cr) => ({
      id: cr.id,
      jourSemaine: cr.jourSemaine,
      heureDebut: cr.heureDebut,
      heureFin: cr.heureFin,
      salle: cr.salle,
      enseignantId: cr.coursPlanifie.enseignant.id,
      enseignantNomComplet: `${cr.coursPlanifie.enseignant.nom} ${cr.coursPlanifie.enseignant.prenom}`,
      matiereNom: cr.coursPlanifie.matiere.nom,
      classe: classeVersLibelle(cr.coursPlanifie.matiere.classe),
      specialite: cr.coursPlanifie.matiere.specialite,
    })),
    examens: examens.map((ex) => ({
      id: ex.id,
      nom: ex.nom,
      nbEvaluations: ex.evaluations.length,
    })),
    evaluations: evaluations.map((ev) => {
      const matiere = {
        classe: classeVersLibelle(ev.coursPlanifie.matiere.classe),
        specialite: ev.coursPlanifie.matiere.specialite,
      };
      const attendus = apprenantsActifs.filter((a) => apprenantSuitMatiere(a, matiere));
      const notesIds = new Set(ev.notes.map((n) => n.apprenantId));
      const notesSaisies = attendus.filter((a) => notesIds.has(a.id)).length;
      return {
        id: ev.id,
        examenId: ev.examen.id,
        examenNom: ev.examen.nom,
        matiereNom: ev.coursPlanifie.matiere.nom,
        classe: matiere.classe,
        specialite: matiere.specialite,
        apprenantsAttendus: attendus.length,
        notesSaisies,
      };
    }),
  });
}
