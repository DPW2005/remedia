import { PrismaClient, Classe, type Prisma } from "@prisma/client";
import {
  extraireClasseEtSpecialite,
  getClassesApprenantsPourCours,
  resoudreClasseEffectiveApprenant,
  type ClasseNom,
} from "./constants";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

/** Filtre standard pour exclure les enregistrements placés dans la corbeille. */
export const NON_SUPPRIME = { deletedAt: null } as const;

const CLASSE_PRISMA_VERS_NOM: Record<Classe, ClasseNom> = {
  TROISIEME: "3ème",
  TROISIEME_ALL: "3èmeALL",
  TROISIEME_ESP: "3èmeESP",
  PS: "PS",
  PC: "PC",
  PD: "PD",
  PA4: "PA4",
  PA4_ESP: "PA4ESP",
  PA4_ALL: "PA4ALL",
  TS: "TS",
  TC: "TC",
  TD: "TD",
  TA4: "TA4",
  TA4_ESP: "TA4ESP",
  TA4_ALL: "TA4ALL",
};

const CLASSE_NOM_VERS_PRISMA: Record<ClasseNom, Classe> = {
  "3ème": Classe.TROISIEME,
  "3èmeALL": Classe.TROISIEME_ALL,
  "3èmeESP": Classe.TROISIEME_ESP,
  PS: Classe.PS,
  PC: Classe.PC,
  PD: Classe.PD,
  PA4: Classe.PA4,
  PA4ESP: Classe.PA4_ESP,
  PA4ALL: Classe.PA4_ALL,
  TS: Classe.TS,
  TC: Classe.TC,
  TD: Classe.TD,
  TA4: Classe.TA4,
  TA4ESP: Classe.TA4_ESP,
  TA4ALL: Classe.TA4_ALL,
};

export function classeVersLibelle(classe: Classe): ClasseNom {
  return CLASSE_PRISMA_VERS_NOM[classe];
}

export function libelleVersClasse(nom: ClasseNom): Classe {
  return CLASSE_NOM_VERS_PRISMA[nom];
}

/**
 * Construit le filtre Prisma `ApprenantWhereInput` correspondant aux apprenants
 * concernés par une classe de cours ou d'examen (socle ou spécialisation privilégiée).
 */
export function whereApprenantsPourClasseCours(
  classeCours: ClasseNom,
  specialiteCours?: string | null,
): Prisma.ApprenantWhereInput {
  const { classe: socle, specialite } = extraireClasseEtSpecialite(classeCours, specialiteCours);
  if (!specialite) {
    const classesConcernees = getClassesApprenantsPourCours(socle).map(libelleVersClasse);
    return { classe: { in: classesConcernees } };
  }

  const classeComposee = resoudreClasseEffectiveApprenant(socle, specialite);
  const filtres: Prisma.ApprenantWhereInput[] = [
    {
      classe: libelleVersClasse(socle),
      specialite: { equals: specialite, mode: "insensitive" },
    },
  ];
  if (classeComposee !== socle) {
    filtres.push({ classe: libelleVersClasse(classeComposee) });
  }

  return filtres.length === 1 ? filtres[0]! : { OR: filtres };
}
