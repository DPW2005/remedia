import type { Prisma } from "@prisma/client";

/**
 * Formate un identifiant structuré d'apprenant : REM-AAAA-0001.
 */
export function formaterCodeApprenant(annee: number, sequence: number): string {
  return `REM-${annee}-${String(sequence).padStart(4, "0")}`;
}

/**
 * Incrémente atomiquement le compteur d'apprenants pour une année donnée
 * à l'intérieur d'une transaction Prisma.
 */
export async function genererProchainCodeApprenant(
  tx: Prisma.TransactionClient,
  annee: number,
): Promise<string> {
  const cle = `apprenant_${annee}`;
  const compteur = await tx.compteurCode.upsert({
    where: { cle },
    update: { valeur: { increment: 1 } },
    create: { cle, valeur: 1 },
  });
  return formaterCodeApprenant(annee, compteur.valeur);
}
