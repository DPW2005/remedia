import { getParametres } from "@/lib/parametres";
import { prisma } from "@/lib/prisma";

/**
 * Résume un User-Agent brut en libellé lisible pour la vue Sessions et sécurité.
 */
export function resumerUserAgent(ua: string | null | undefined): string {
  if (!ua) return "Appareil inconnu";
  const s = ua.toLowerCase();
  const os = s.includes("android")
    ? "Android"
    : s.includes("iphone") || s.includes("ipad")
      ? "iOS"
      : s.includes("windows")
        ? "Windows"
        : s.includes("mac os")
          ? "macOS"
          : s.includes("linux")
            ? "Linux"
            : "Autre OS";

  const nav = s.includes("edg/")
    ? "Edge"
    : s.includes("firefox/")
      ? "Firefox"
      : s.includes("chrome/") || s.includes("crios/")
        ? "Chrome"
        : s.includes("safari/")
          ? "Safari"
          : "Navigateur";

  return `${nav} · ${os}`;
}

/**
 * Supprime les logs plus anciens que la durée configurée (`conservation_logs_jours`, 180j par défaut).
 */
export async function purgerLogsExpires(): Promise<number> {
  const parametres = await getParametres();
  const limite = new Date(
    Date.now() - parametres.conservation_logs_jours * 24 * 60 * 60 * 1000,
  );
  const res = await prisma.log.deleteMany({
    where: { dateHeure: { lt: limite } },
  });
  return res.count;
}

/**
 * Révoque automatiquement les sessions inactives dépassant le délai configuré.
 */
export async function revoquerSessionsInactives(): Promise<number> {
  const parametres = await getParametres();
  const seuil = new Date(
    Date.now() - parametres.delai_revocation_session_minutes * 60_000,
  );
  const res = await prisma.session.updateMany({
    where: {
      revoquee: false,
      derniereActivite: { lt: seuil },
    },
    data: { revoquee: true },
  });
  return res.count;
}
