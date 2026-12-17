import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { enregistrerLog } from "@/lib/audit";
import { exigerPermissionServeur } from "@/lib/auth-server";
import { getParametres, serialiserParametre } from "@/lib/parametres";
import { prisma } from "@/lib/prisma";
import {
  aAccesCompletDrive,
  assurerDossierDrive,
  echangerCodeContreTokensDrive,
  lireProfilCompteDrive,
  lireScopesTokenDrive,
} from "@/lib/services/google-drive.service";

const COOKIE_OAUTH_STATE = "remedia_drive_oauth";

function resoudreOrigin(req: NextRequest): string {
  const proto = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const host = req.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  if (proto && host) return `${proto}://${host}`;
  return req.nextUrl.origin;
}

export async function GET(req: NextRequest) {
  const origin = resoudreOrigin(req);
  const rediriger = (params: Record<string, string>) => {
    const u = new URL("/admin/sauvegardes", origin);
    for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
    const res = NextResponse.redirect(u);
    res.cookies.delete(COOKIE_OAUTH_STATE);
    return res;
  };

  let adminId = "";
  try {
    const admin = await exigerPermissionServeur("admin:sauvegardes:gerer");
    adminId = admin.id;
  } catch {
    return rediriger({ drive: "error", message: "Session expirée ou accès refusé." });
  }

  const sp = req.nextUrl.searchParams;
  const errOAuth = sp.get("error");
  if (errOAuth) {
    return rediriger({
      drive: "error",
      message: `Autorisation Google refusée (${errOAuth}).`,
    });
  }

  const code = sp.get("code");
  const state = sp.get("state");
  const cookieRaw = req.cookies.get(COOKIE_OAUTH_STATE)?.value;
  if (!code || !state || !cookieRaw) {
    return rediriger({
      drive: "error",
      message: "Paramètres de retour OAuth incomplets ou expirés. Réessayez.",
    });
  }

  let cookieData: { state?: string; redirectUri?: string } | null = null;
  try {
    cookieData = JSON.parse(cookieRaw) as { state?: string; redirectUri?: string };
  } catch {
    cookieData = null;
  }

  if (!cookieData?.state || cookieData.state !== state || !cookieData.redirectUri) {
    return rediriger({
      drive: "error",
      message: "Vérification de sécurité OAuth (state) invalide.",
    });
  }

  const parametres = await getParametres();
  if (!parametres.drive_client_id.trim() || !parametres.drive_client_secret.trim()) {
    return rediriger({
      drive: "error",
      message: "Identifiants OAuth Google manquants dans Paramètres.",
    });
  }

  try {
    const tokens = await echangerCodeContreTokensDrive({
      code,
      clientId: parametres.drive_client_id,
      clientSecret: parametres.drive_client_secret,
      redirectUri: cookieData.redirectUri,
    });

    const refreshToken = tokens.refreshToken ?? parametres.drive_refresh_token.trim();
    if (!refreshToken) {
      return rediriger({
        drive: "error",
        message:
          "Google n'a pas renvoyé de jeton permanent (refresh_token). Révoquez l'accès dans votre compte Google puis relancez la liaison.",
      });
    }

    const [profil, scopesToken] = await Promise.all([
      lireProfilCompteDrive(tokens.accessToken),
      tokens.scope
        ? Promise.resolve(tokens.scope)
        : lireScopesTokenDrive(tokens.accessToken),
    ]);

    const aSauver: Array<[string, unknown]> = [
      ["drive_actif", true],
      ["drive_refresh_token", refreshToken],
      ["drive_compte_email", profil.email],
      ["drive_scope", scopesToken ?? ""],
    ];

    await prisma.$transaction(
      aSauver.map(([cle, val]) => {
        const ser = serialiserParametre(val);
        return prisma.parametre.upsert({
          where: { cle },
          update: { valeur: ser.valeur, type: ser.type },
          create: { cle, valeur: ser.valeur, type: ser.type },
        });
      }),
    );

    if (parametres.drive_folder_id.trim() && scopesToken && !aAccesCompletDrive(scopesToken)) {
      return rediriger({
        drive: "error",
        message:
          "Vous n'avez pas coché l'autorisation complète Google Drive sur l'écran Google. Relancez « Mettre à jour l'autorisation » et cochez la case d'accès Drive.",
      });
    }

    await assurerDossierDrive({
      accessToken: tokens.accessToken,
      folderId: parametres.drive_folder_id,
      folderName: parametres.drive_folder_name,
    });

    await enregistrerLog({
      utilisateurId: adminId,
      message: `Liaison du compte Google Drive « ${profil.email} » pour les sauvegardes`,
      api: "GET /api/admin/drive/callback",
    });

    revalidatePath("/admin/sauvegardes");
    revalidatePath("/admin/parametres");
    return rediriger({ drive: "linked", email: profil.email });
  } catch (err) {
    return rediriger({
      drive: "error",
      message:
        err instanceof Error ? err.message : "Échec lors de la liaison à Google Drive.",
    });
  }
}
