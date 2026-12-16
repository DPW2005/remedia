import { headers } from "next/headers";
import { SauvegardesWorkspace } from "@/components/admin/sauvegardes-workspace";
import { exigerPermissionServeur } from "@/lib/auth-server";
import { formaterDateHeure } from "@/lib/dates";
import { getParametres } from "@/lib/parametres";
import { aPermission } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { aAccesCompletDrive } from "@/lib/services/google-drive.service";
import {
  estModeVercel,
  getEtatConfigRclone,
} from "@/lib/services/sauvegardes.service";

export const metadata = {
  title: "Administration — Sauvegardes",
};

export default async function AdminSauvegardesPage({
  searchParams,
}: {
  searchParams: Promise<{ drive?: string; email?: string; message?: string }>;
}) {
  const user = await exigerPermissionServeur("admin:sauvegardes:etat");
  const peutGerer = aPermission(user.role, "admin:sauvegardes:gerer");

  const [sauvegardes, parametres, hdrs, sp] = await Promise.all([
    prisma.sauvegarde.findMany({
      orderBy: { dateHeure: "desc" },
      take: peutGerer ? 50 : 1,
    }),
    getParametres(),
    headers(),
    searchParams,
  ]);

  const proto = hdrs.get("x-forwarded-proto")?.split(",")[0]?.trim() || "http";
  const host = hdrs.get("x-forwarded-host")?.split(",")[0]?.trim() || hdrs.get("host");
  const originDefaut = host
    ? `${proto}://${host}`
    : (process.env.AUTH_URL ?? "http://localhost:3000").replace(/\/$/, "");
  const callbackUriDefaut =
    parametres.drive_redirect_uri.trim() || `${originDefaut}/api/admin/drive/callback`;

  const rclone = getEtatConfigRclone();

  return (
    <SauvegardesWorkspace
      peutGerer={peutGerer}
      estVercel={estModeVercel()}
      driveRetour={
        sp.drive
          ? {
              statut: sp.drive,
              email: sp.email ?? null,
              message: sp.message ?? null,
            }
          : null
      }
      driveConfig={{
        actif: parametres.drive_actif,
        clientConfigure: Boolean(
          parametres.drive_client_id.trim() && parametres.drive_client_secret.trim(),
        ),
        lie: Boolean(parametres.drive_refresh_token.trim()),
        autorisationComplete: aAccesCompletDrive(parametres.drive_scope),
        compteEmail: parametres.drive_compte_email || null,
        dossierNom: parametres.drive_folder_name || "Remedia Backups",
        dossierId: parametres.drive_folder_id || null,
        callbackUri: callbackUriDefaut,
        rcloneActif: rclone.actif,
        rcloneRemote: rclone.remote,
      }}
      sauvegardes={sauvegardes.map((s) => ({
        id: s.id,
        dateHeureFr: formaterDateHeure(s.dateHeure),
        nomFichier: s.nomFichier,
        tailleKo: Math.round(Number(s.tailleOctets) / 1024),
        type: s.type,
        etatLocal: s.etatLocal,
        etatDrive: s.etatDrive,
        message: s.message,
      }))}
    />
  );
}
