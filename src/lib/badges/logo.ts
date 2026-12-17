import fs from "node:fs";
import path from "node:path";

let cacheLogoDataUrl: string | null | undefined;

/**
 * Lit `public/logo.png` en détectant automatiquement son véritable format binaire (PNG ou JPEG)
 * pour garantir une intégration sans erreur dans le SVG et le PDF vectoriel.
 */
export function lireLogoBadgeDataUrl(): string | null {
  if (cacheLogoDataUrl !== undefined) return cacheLogoDataUrl;
  try {
    const chemin = path.join(process.cwd(), "public", "logo.png");
    if (!fs.existsSync(chemin)) {
      cacheLogoDataUrl = null;
      return null;
    }
    const buf = fs.readFileSync(chemin);
    if (buf.length < 4) {
      cacheLogoDataUrl = null;
      return null;
    }
    const estJpeg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    const estPng =
      buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
    const mime = estPng ? "image/png" : estJpeg ? "image/jpeg" : "image/png";
    cacheLogoDataUrl = `data:${mime};base64,${buf.toString("base64")}`;
    return cacheLogoDataUrl;
  } catch {
    cacheLogoDataUrl = null;
    return null;
  }
}

/**
 * Réinitialise le cache mémoire (utile si le fichier public/logo.png est remplacé à chaud).
 */
export function reinitialiserCacheLogoBadge(): void {
  cacheLogoDataUrl = undefined;
}
