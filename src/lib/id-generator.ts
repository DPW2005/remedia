import type { Prisma } from "@prisma/client";

/**
 * Formate un identifiant structuré d'apprenant : REM-AAAA-0001.
 */
export function formaterCodeApprenant(annee: number, sequence: number): string {
  return `REM-${annee}-${String(sequence).padStart(4, "0")}`;
}

/**
 * Détermine l'année utilisée dans le code apprenant (REM-AAAA-XXXX) à partir
 * d'une année scolaire : on prend la deuxième année du libellé (ex. 2026-2027 -> 2027),
 * ou à défaut l'année de `dateFin`, car c'est l'année de rentrée effective / d'examen.
 */
export function extraireAnneeCodeApprenant(
  annee: {
    libelle?: string | null;
    dateFin?: Date | null;
    dateDebut?: Date | null;
  } | null | undefined,
): number {
  if (annee?.libelle) {
    const match = annee.libelle.match(/\b(\d{4})\s*[-/]\s*(\d{4})\b/);
    if (match?.[2]) {
      const deuxiemeAnnee = Number(match[2]);
      if (Number.isInteger(deuxiemeAnnee) && deuxiemeAnnee >= 2000 && deuxiemeAnnee <= 2999) {
        return deuxiemeAnnee;
      }
    }
  }
  if (annee?.dateFin instanceof Date && !Number.isNaN(annee.dateFin.getTime())) {
    return annee.dateFin.getUTCFullYear();
  }
  if (annee?.dateDebut instanceof Date && !Number.isNaN(annee.dateDebut.getTime())) {
    return annee.dateDebut.getUTCFullYear() + 1;
  }
  return new Date().getUTCFullYear();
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
  const existant = await tx.compteurCode.findUnique({ where: { cle } });

  if (!existant) {
    const prefixe = `REM-${annee}-`;
    const codesExistants = await tx.apprenant.findMany({
      where: { id: { startsWith: prefixe } },
      select: { id: true },
    });
    let maxSeq = 0;
    for (const c of codesExistants) {
      const seq = Number.parseInt(c.id.slice(prefixe.length), 10);
      if (Number.isFinite(seq) && seq > maxSeq) maxSeq = seq;
    }
    const compteur = await tx.compteurCode.upsert({
      where: { cle },
      update: { valeur: { increment: 1 } },
      create: { cle, valeur: maxSeq + 1 },
    });
    return formaterCodeApprenant(annee, compteur.valeur);
  }

  const compteur = await tx.compteurCode.update({
    where: { cle },
    data: { valeur: { increment: 1 } },
  });
  return formaterCodeApprenant(annee, compteur.valeur);
}
