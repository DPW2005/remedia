import fs from "node:fs";
import { NextResponse } from "next/server";

const CHEMIN_CERT_CADDY =
  process.env.CADDY_ROOT_CERT_PATH ||
  "/caddy-data/caddy/pki/authorities/local/root.crt";

/**
 * Permet aux appareils du réseau local de télécharger le certificat racine Caddy
 * en un clic (http://<IP>/api/certificat ou https://<IP>/api/certificat).
 */
export async function GET() {
  if (!fs.existsSync(/*turbopackIgnore: true*/ CHEMIN_CERT_CADDY)) {
    return NextResponse.json(
      {
        erreur:
          "Certificat racine Caddy indisponible (disponible uniquement dans le déploiement Docker avec Caddy HTTPS).",
      },
      { status: 404 },
    );
  }

  const cert = fs.readFileSync(/*turbopackIgnore: true*/ CHEMIN_CERT_CADDY);
  return new NextResponse(new Uint8Array(cert), {
    headers: {
      "Content-Type": "application/x-x509-ca-cert",
      "Content-Disposition": 'attachment; filename="remedia-root-ca.crt"',
      "Cache-Control": "no-store",
    },
  });
}
