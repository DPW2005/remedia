import { classesPartagentEleves, JOURS_SEMAINE, type ClasseNom } from "@/lib/constants";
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

    if (existant.enseignantId === candidat.enseignantId) {
      return {
        enConflit: true,
        type: "ENSEIGNANT",
        message: `Conflit enseignant : ${existant.enseignantNomComplet} a déjà « ${existant.matiereNom} (${existant.classe}) » le ${jourTxt} de ${existant.heureDebut} à ${existant.heureFin}.`,
      };
    }

    if (classesPartagentEleves(candidat.classe, existant.classe)) {
      const precisionTronc =
        candidat.classe !== existant.classe
          ? ` (tronc commun avec ${existant.classe})`
          : "";
      return {
        enConflit: true,
        type: "CLASSE",
        message: `Conflit de classe${precisionTronc} : la classe ${existant.classe} a déjà « ${existant.matiereNom} » le ${jourTxt} de ${existant.heureDebut} à ${existant.heureFin}.`,
      };
    }

    const salleExistante = normaliserSalle(existant.salle);
    if (salleCandidate && salleExistante && salleCandidate === salleExistante) {
      return {
        enConflit: true,
        type: "SALLE",
        message: `Conflit de salle : « ${existant.salle} » est déjà occupée par « ${existant.matiereNom} (${existant.classe}) » le ${jourTxt} de ${existant.heureDebut} à ${existant.heureFin}.`,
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
    },
    existants,
  );
}
