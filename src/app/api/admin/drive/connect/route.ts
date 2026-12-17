import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { exigerPermissionServeur } from "@/lib/auth-server";
import { getParametres } from "@/lib/parametres";
import { construireUrlAutorisationDrive } from "@/lib/services/google-drive.service";

const COOKIE_OAUTH_STATE = "remedia_drive_oauth";

function resoudreOrigin(req: NextRequest): string {
  const proto = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const host = req.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  if (proto && host) return `${proto}://${host}`;
  return req.nextUrl.origin;
}

export async function GET(req: NextRequest) {
  const origin = resoudreOrigin(req);
  const retourErreur = (msg: string) =>
    NextResponse.redirect(
      new URL(`/admin/sauvegardes?drive=error&message=${encodeURIComponent(msg)}`, origin),
    );

  try {
    await exigerPermissionServeur("admin:sauvegardes:gerer");
  } catch {
    return retourErreur("Accès réservé à l'administrateur.");
  }

  const parametres = await getParametres();
  if (!parametres.drive_client_id.trim() || !parametres.drive_client_secret.trim()) {
    return retourErreur(
      "Renseignez d'abord l'ID client et le Secret client OAuth Google dans Administration > Paramètres.",
    );
  }

  const redirectUri =
    parametres.drive_redirect_uri.trim() || `${origin}/api/admin/drive/callback`;
  const state = crypto.randomBytes(24).toString("hex");
  const urlAutorisation = construireUrlAutorisationDrive({
    clientId: parametres.drive_client_id,
    redirectUri,
    state,
  });

  const payloadCookie = JSON.stringify({ state, redirectUri });
  const response = NextResponse.redirect(urlAutorisation);
  response.cookies.set(COOKIE_OAUTH_STATE, payloadCookie, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.COOKIE_SECURE === "true" || origin.startsWith("https://"),
    maxAge: 600,
    path: "/",
  });
  return response;
}
