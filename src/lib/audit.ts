import { prisma } from "./prisma";

interface EntreeLog {
  utilisateurId?: string | null;
  message: string;
  api: string;
}

const MOTIFS_SENSIBLES = [
  /password\s*[:=]\s*\S+/gi,
  /motdepasse\s*[:=]\s*\S+/gi,
  /token\s*[:=]\s*\S+/gi,
  /secret\s*[:=]\s*\S+/gi,
  /detailsmaladie\s*[:=]\s*[^,\n]+/gi,
];

/**
 * Nettoie tout motif sensible éventuel avant persistance dans le journal d'audit.
 */
export function nettoyerMessageLog(message: string): string {
  let propre = message.trim();
  for (const motif of MOTIFS_SENSIBLES) {
    propre = propre.replace(motif, "[MASQUÉ]");
  }
  return propre.slice(0, 500);
}

/**
 * Enregistre une entrée d'audit dans la table Log.
 * Ne doit jamais contenir de mot de passe, jeton ou information médicale.
 */
export async function enregistrerLog(entree: EntreeLog): Promise<void> {
  await prisma.log.create({
    data: {
      utilisateurId: entree.utilisateurId ?? null,
      message: nettoyerMessageLog(entree.message),
      api: entree.api.slice(0, 120),
    },
  });
}
