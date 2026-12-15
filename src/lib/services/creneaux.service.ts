import {
  classesSpecialitesPartagentEleves,
  extraireClasseEtSpecialite,
  formaterClasseSpecialite,
  JOURS_SEMAINE,
  type ClasseNom,
} from "@/lib/constants";
import { intervallesSeChevauchent } from "@/lib/dates";
import { classeVersLibelle, NON_SUPPRIME, prisma } from "@/lib/prisma";

export interface CreneauExistantPourControle {
  id: string;
  coursPlanifieId: string;
  jourSemaine: number;
  heureDebut: string;
  heureFin: string;
  salle: string | null;
  enseignantId: string;
  enseignantNomComplet: string;
  classe: ClasseNom;
  specialite?: string | null;
  matiereNom: string;
}

export interface CandidatCreneau {
  excludeCreneauId?: string;
  coursPlanifieId: string;
  jourSemaine: number;
  heureDebut: string;
  heureFin: string;
  salle?: string | null;
  enseignantId: string;
  classe: ClasseNom;
  specialite?: string | null;
}

export interface ResultatConflitCreneau {
  enConflit: boolean;
  type?: "ENSEIGNANT" | "CLASSE" | "SALLE";
  message?: string;
}

function libelleJour(jourSemaine: number): string {
  return JOURS_SEMAINE.find((j) => j.numero === jourSemaine)?.libelle ?? `Jour ${jourSemaine}`;
}

function normaliserSalle(salle: string | null | undefined): string | null {
  const s = salle?.trim().toLowerCase();
  return s ? s : null;
}

/**
 * Détecte tout chevauchement (enseignant, classe/tronc commun ou salle)
 * entre un créneau candidat et la liste des créneaux existants de la même année scolaire.
 */
export function detecterConflitCreneau(
  candidat: CandidatCreneau,
  existants: CreneauExistantPourControle[],
): ResultatConflitCreneau {
  const salleCandidate = normaliserSalle(candidat.salle);
  const jourTxt = libelleJour(candidat.jourSemaine);

  for (const existant of existants) {
    if (candidat.excludeCreneauId && existant.id === candidat.excludeCreneauId) {
      continue;
    }
    if (existant.jourSemaine !== candidat.jourSemaine) {
      continue;
    }
    if (
      !intervallesSeChevauchent(
        candidat.heureDebut,
        candidat.heureFin,
        existant.heureDebut,
        existant.heureFin,
      )
    ) {
      continue;
    }

    const libExistant = formaterClasseSpecialite(existant.classe, existant.specialite);

    if (existant.enseignantId === candidat.enseignantId) {
      return {
        enConflit: true,
        type: "ENSEIGNANT",
        message: `Conflit enseignant : ${existant.enseignantNomComplet} a déjà « ${existant.matiereNom} (${libExistant}) » le ${jourTxt} de ${existant.heureDebut} à ${existant.heureFin}.`,
      };
    }

    if (
      classesSpecialitesPartagentEleves(
        { classe: candidat.classe, specialite: candidat.specialite },
        { classe: existant.classe, specialite: existant.specialite },
      )
    ) {
      const nc = extraireClasseEtSpecialite(candidat.classe, candidat.specialite);
      const ne = extraireClasseEtSpecialite(existant.classe, existant.specialite);
      const precisionTronc =
        nc.specialite !== ne.specialite
          ? ` (tronc commun avec ${libExistant})`
          : "";
      return {
        enConflit: true,
        type: "CLASSE",
        message: `Conflit de classe${precisionTronc} : la classe ${libExistant} a déjà « ${existant.matiereNom} » le ${jourTxt} de ${existant.heureDebut} à ${existant.heureFin}.`,
      };
    }

    const salleExistante = normaliserSalle(existant.salle);
    if (salleCandidate && salleExistante && salleCandidate === salleExistante) {
      return {
        enConflit: true,
        type: "SALLE",
        message: `Conflit de salle : « ${existant.salle} » est déjà occupée par « ${existant.matiereNom} (${libExistant}) » le ${jourTxt} de ${existant.heureDebut} à ${existant.heureFin}.`,
      };
    }
  }

  return { enConflit: false };
}

/**
 * Charge les créneaux actifs de la même année scolaire et vérifie l'absence de conflit.
 */
export async function verifierConflitsCreneauEnBase(params: {
  excludeCreneauId?: string;
  coursPlanifieId: string;
  jourSemaine: number;
  heureDebut: string;
  heureFin: string;
  salle?: string | null;
}): Promise<ResultatConflitCreneau> {
  const cours = await prisma.coursPlanifie.findFirst({
    where: { id: params.coursPlanifieId, ...NON_SUPPRIME },
    include: {
      matiere: true,
      enseignant: true,
    },
  });

  if (!cours || cours.matiere.deletedAt || cours.enseignant.deletedAt) {
    throw new Error("Cours planifié introuvable ou supprimé.");
  }

  const autresCreneaux = await prisma.creneauHoraire.findMany({
    where: {
      ...NON_SUPPRIME,
      jourSemaine: params.jourSemaine,
      coursPlanifie: {
        ...NON_SUPPRIME,
        anneeScolaireId: cours.anneeScolaireId,
      },
    },
    include: {
      coursPlanifie: {
        include: {
          matiere: true,
          enseignant: true,
        },
      },
    },
  });

  const existants: CreneauExistantPourControle[] = autresCreneaux.map((c) => ({
    id: c.id,
    coursPlanifieId: c.coursPlanifieId,
    jourSemaine: c.jourSemaine,
    heureDebut: c.heureDebut,
    heureFin: c.heureFin,
    salle: c.salle,
    enseignantId: c.coursPlanifie.enseignantId,
    enseignantNomComplet: `${c.coursPlanifie.enseignant.nom} ${c.coursPlanifie.enseignant.prenom}`,
    classe: classeVersLibelle(c.coursPlanifie.matiere.classe),
    specialite: c.coursPlanifie.matiere.specialite,
    matiereNom: c.coursPlanifie.matiere.nom,
  }));

  return detecterConflitCreneau(
    {
      excludeCreneauId: params.excludeCreneauId,
      coursPlanifieId: params.coursPlanifieId,
      jourSemaine: params.jourSemaine,
      heureDebut: params.heureDebut,
      heureFin: params.heureFin,
      salle: params.salle ?? null,
      enseignantId: cours.enseignantId,
      classe: classeVersLibelle(cours.matiere.classe),
      specialite: cours.matiere.specialite,
    },
    existants,
  );
}
