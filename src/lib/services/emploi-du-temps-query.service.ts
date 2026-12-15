import { StatutApprenant } from "@prisma/client";
import { extraireClasseEtSpecialite } from "@/lib/constants";
import { classeVersLibelle, NON_SUPPRIME, prisma } from "@/lib/prisma";
import type { CreneauEdtDto } from "./emploi-du-temps.service";

export async function chargerDonneesEmploiDuTemps(anneeScolaireId: string) {
  const [creneauxRaw, enseignantsRaw, departementsRaw, apprenantsCouplesRaw, matieresCouplesRaw] =
    await Promise.all([
      prisma.creneauHoraire.findMany({
        where: {
          ...NON_SUPPRIME,
          coursPlanifie: {
            ...NON_SUPPRIME,
            anneeScolaireId,
            matiere: NON_SUPPRIME,
            enseignant: NON_SUPPRIME,
          },
        },
        include: {
          coursPlanifie: {
            include: {
              matiere: { include: { departement: { select: { id: true, nom: true } } } },
              enseignant: { select: { id: true, nom: true, prenom: true } },
            },
          },
        },
        orderBy: [{ jourSemaine: "asc" }, { heureDebut: "asc" }],
      }),
      prisma.enseignant.findMany({
        where: NON_SUPPRIME,
        orderBy: [{ nom: "asc" }, { prenom: "asc" }],
        select: { id: true, nom: true, prenom: true },
      }),
      prisma.departement.findMany({
        where: NON_SUPPRIME,
        orderBy: { nom: "asc" },
        select: { id: true, nom: true },
      }),
      prisma.apprenant.findMany({
        where: { ...NON_SUPPRIME, anneeScolaireId, statut: StatutApprenant.ACTIF },
        select: { classe: true, specialite: true },
        distinct: ["classe", "specialite"],
      }),
      prisma.matiere.findMany({
        where: { ...NON_SUPPRIME, anneeScolaireId },
        select: { classe: true, specialite: true },
        distinct: ["classe", "specialite"],
      }),
    ]);

  const creneaux: CreneauEdtDto[] = creneauxRaw.map((cr) => {
    const { classe, specialite } = extraireClasseEtSpecialite(
      classeVersLibelle(cr.coursPlanifie.matiere.classe),
      cr.coursPlanifie.matiere.specialite,
    );
    return {
      id: cr.id,
      coursPlanifieId: cr.coursPlanifieId,
      jourSemaine: cr.jourSemaine,
      heureDebut: cr.heureDebut,
      heureFin: cr.heureFin,
      salle: cr.salle,
      matiereNom: cr.coursPlanifie.matiere.nom,
      classe,
      specialite,
      enseignantId: cr.coursPlanifie.enseignant.id,
      enseignantNomComplet: `${cr.coursPlanifie.enseignant.nom} ${cr.coursPlanifie.enseignant.prenom}`,
      enseignantNom: cr.coursPlanifie.enseignant.nom,
      departementId: cr.coursPlanifie.matiere.departement.id,
      departementNom: cr.coursPlanifie.matiere.departement.nom,
    };
  });

  const couplesSupplementaires = [...apprenantsCouplesRaw, ...matieresCouplesRaw].map((item) => ({
    classe: classeVersLibelle(item.classe),
    specialite: item.specialite,
  }));

  return {
    creneaux,
    couplesSupplementaires,
    enseignants: enseignantsRaw.map((e) => ({
      id: e.id,
      label: `${e.nom} ${e.prenom}`,
    })),
    departements: departementsRaw.map((d) => ({
      id: d.id,
      label: d.nom,
    })),
  };
}
