import { cookies } from "next/headers";
import { Role, StatutAnneeScolaire } from "@prisma/client";
import { prisma } from "./prisma";

export const COOKIE_ANNEE_SCOLAIRE = "remedia_annee_id";

export async function getAnneesScolaires() {
  return prisma.anneeScolaire.findMany({
    orderBy: [{ dateDebut: "desc" }],
  });
}

export async function getAnneeScolaireActive() {
  return prisma.anneeScolaire.findFirst({
    where: { statut: StatutAnneeScolaire.EN_COURS },
  });
}

/**
 * Retourne l'année scolaire sélectionnée dans le cookie utilisateur si elle existe,
 * sinon l'année EN_COURS, sinon la plus récente.
 */
export async function getAnneeScolaireCourante() {
  const cookieStore = await cookies();
  const idCookie = cookieStore.get(COOKIE_ANNEE_SCOLAIRE)?.value;

  if (idCookie) {
    const trouvee = await prisma.anneeScolaire.findUnique({ where: { id: idCookie } });
    if (trouvee) return trouvee;
  }

  const enCours = await getAnneeScolaireActive();
  if (enCours) return enCours;

  return prisma.anneeScolaire.findFirst({
    orderBy: { dateDebut: "desc" },
  });
}

/**
 * Vérifie qu'une année scolaire peut être modifiée (les années clôturées sont figées sauf pour ADMIN).
 */
export async function verifierAnneeModifiable(
  anneeScolaireId: string,
  role: Role,
): Promise<void> {
  const annee = await prisma.anneeScolaire.findUnique({
    where: { id: anneeScolaireId },
    select: { libelle: true, statut: true },
  });
  if (!annee) {
    throw new Error("Année scolaire introuvable.");
  }
  if (annee.statut === StatutAnneeScolaire.CLOTUREE && role !== Role.ADMIN) {
    throw new Error(
      `L'année scolaire ${annee.libelle} est clôturée et ne peut plus être modifiée.`,
    );
  }
}
