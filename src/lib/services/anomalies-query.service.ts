import { StatutApprenant, StatutSeance } from "@prisma/client";
import {
  apprenantSuitMatiere,
  formaterClasseSpecialite,
  resoudreClasseEffectiveApprenant,
} from "@/lib/constants";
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

  const [seances, apprenants, enseignants, cours, evaluations] = await Promise.all([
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
    prisma.apprenant.findMany({
      where: { ...NON_SUPPRIME, anneeScolaireId },
      include: { tuteur: { select: { deletedAt: true } } },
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
    prisma.coursPlanifie.findMany({
      where: { ...NON_SUPPRIME, anneeScolaireId },
      include: {
        matiere: true,
        enseignant: { select: { nom: true, prenom: true } },
        creneaux: { where: NON_SUPPRIME, select: { id: true } },
      },
    }),
    prisma.evaluation.findMany({
      where: {
        ...NON_SUPPRIME,
        examen: { ...NON_SUPPRIME, anneeScolaireId },
      },
      include: {
        examen: { select: { id: true, nom: true } },
        coursPlanifie: { include: { matiere: true } },
        notes: { where: { ...NON_SUPPRIME, valeur: { not: null } }, select: { id: true } },
      },
    }),
  ]);

  const apprenantsActifs = apprenants
    .filter((a) => a.statut === StatutApprenant.ACTIF)
    .map((a) => ({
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
      classe: resoudreClasseEffectiveApprenant(
        classeVersLibelle(s.coursPlanifie.matiere.classe),
        s.coursPlanifie.matiere.specialite,
      ),
    })),
    apprenants: apprenants.map((a) => ({
      id: a.id,
      nom: a.nom,
      prenom: a.prenom,
      dateNaissanceIso: formatDateIsoUtc(a.dateNaissance),
      matriculeScolaire: a.matriculeScolaire,
      classe: resoudreClasseEffectiveApprenant(classeVersLibelle(a.classe), a.specialite),
      statutActif: a.statut === StatutApprenant.ACTIF,
      tuteurActifPresent: Boolean(a.tuteurId && a.tuteur && !a.tuteur.deletedAt),
      malade: a.malade,
      detailsMaladie: a.detailsMaladie,
    })),
    enseignants: enseignants.map((e) => ({
      id: e.id,
      nom: e.nom,
      prenom: e.prenom,
      nbCreneauxActifs: e.coursPlanifies.reduce((acc, c) => acc + c.creneaux.length, 0),
    })),
    cours: cours.map((c) => ({
      id: c.id,
      matiereNom: c.matiere.nom,
      classe: resoudreClasseEffectiveApprenant(
        classeVersLibelle(c.matiere.classe),
        c.matiere.specialite,
      ),
      enseignantNomComplet: `${c.enseignant.nom} ${c.enseignant.prenom}`,
      nbCreneauxActifs: c.creneaux.length,
    })),
    evaluations: evaluations.map((ev) => {
      const matiere = {
        classe: classeVersLibelle(ev.coursPlanifie.matiere.classe),
        specialite: ev.coursPlanifie.matiere.specialite,
      };
      const attendus = apprenantsActifs.filter((a) =>
        apprenantSuitMatiere(a, matiere),
      ).length;
      return {
        id: ev.id,
        examenId: ev.examen.id,
        examenNom: ev.examen.nom,
        matiereNom: ev.coursPlanifie.matiere.nom,
        classe: formaterClasseSpecialite(matiere.classe, matiere.specialite) as never,
        apprenantsAttendus: attendus,
        notesSaisies: ev.notes.length,
      };
    }),
  });
}
