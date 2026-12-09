import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import {
  EtatSauvegardeLocal,
  EtatSyncDrive,
  TypeSauvegarde,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";

const execFileAsync = promisify(execFile);

export const DOSSIER_SAUVEGARDES =
  process.env.BACKUP_DIR || path.join(process.cwd(), "backups");

export function estModeVercel(): boolean {
  return (
    process.env.DEPLOYMENT_TARGET === "vercel" || process.env.VERCEL === "1"
  );
}

export function genererNomFichierSauvegarde(date = new Date()): string {
  const fmt = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Africa/Douala",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const parts = fmt.format(date).replace(" ", "_").replace(":", "");
  return `remedia_${parts}.dump`;
}

function nettoyerDatabaseUrlPourPg(url: string): string {
  // pg_dump/pg_restore n'acceptent pas le paramètre ?schema=public de Prisma
  const u = new URL(url);
  u.searchParams.delete("schema");
  return u.toString();
}

async function synchroniserDriveSiPossible(cheminFichier: string): Promise<{
  etatDrive: EtatSyncDrive;
  detail: string;
}> {
  const remote = process.env.RCLONE_REMOTE;
  const rcloneConfig = process.env.RCLONE_CONFIG || "/config/rclone/rclone.conf";
  if (!remote || !fs.existsSync(/*turbopackIgnore: true*/ rcloneConfig)) {
    return {
      etatDrive: EtatSyncDrive.EN_ATTENTE,
      detail: "Synchronisation Drive en attente (rclone non configuré ou hors ligne).",
    };
  }

  try {
    await execFileAsync(
      "rclone",
      ["copy", cheminFichier, remote, "--config", rcloneConfig, "--contimeout", "5s"],
      { timeout: 60_000 },
    );
    return {
      etatDrive: EtatSyncDrive.SYNCHRONISEE,
      detail: `Synchronisée vers ${remote}.`,
    };
  } catch (err) {
    return {
      etatDrive: EtatSyncDrive.EN_ATTENTE,
      detail: `Hors ligne ou erreur Drive (${err instanceof Error ? err.message : "réseau indisponible"}).`,
    };
  }
}

function appliquerRotationSauvegardes() {
  const maxGarder = Math.max(1, Number(process.env.BACKUP_RETENTION_COUNT ?? "14"));
  if (!fs.existsSync(/*turbopackIgnore: true*/ DOSSIER_SAUVEGARDES)) return;

  const fichiers = fs
    .readdirSync(/*turbopackIgnore: true*/ DOSSIER_SAUVEGARDES)
    .filter((f) => f.startsWith("remedia_") && f.endsWith(".dump"))
    .map((f) => {
      const full = path.join(/*turbopackIgnore: true*/ DOSSIER_SAUVEGARDES, f);
      return { name: f, full, mtime: fs.statSync(/*turbopackIgnore: true*/ full).mtimeMs };
    })
    .sort((a, b) => b.mtime - a.mtime);

  for (const ancien of fichiers.slice(maxGarder)) {
    fs.unlinkSync(/*turbopackIgnore: true*/ ancien.full);
  }
}

export async function executerSauvegardeLocale(type: TypeSauvegarde) {
  if (estModeVercel()) {
    throw new Error(
      "Sauvegardes locales (pg_dump), synchronisation Google Drive (rclone) et tâches planifiées (crond) désactivées sur Vercel : utilisez les sauvegardes automatiques Supabase.",
    );
  }

  const dbUrl = process.env.DATABASE_URL;
  if (!dbUrl) throw new Error("DATABASE_URL manquante.");

  fs.mkdirSync(/*turbopackIgnore: true*/ DOSSIER_SAUVEGARDES, { recursive: true });
  const nomFichier = genererNomFichierSauvegarde();
  const chemin = path.join(/*turbopackIgnore: true*/ DOSSIER_SAUVEGARDES, nomFichier);

  try {
    await execFileAsync(
      "pg_dump",
      [
        "--format=custom",
        "--compress=6",
        "--no-owner",
        "--no-privileges",
        `--file=${chemin}`,
        nettoyerDatabaseUrlPourPg(dbUrl),
      ],
      { timeout: 120_000 },
    );

    const taille = BigInt(fs.statSync(/*turbopackIgnore: true*/ chemin).size);
    appliquerRotationSauvegardes();

    const sync = await synchroniserDriveSiPossible(chemin);

    const enreg = await prisma.sauvegarde.create({
      data: {
        nomFichier,
        tailleOctets: taille,
        type,
        etatLocal: EtatSauvegardeLocal.OK,
        etatDrive: sync.etatDrive,
        message: sync.detail,
      },
    });

    return enreg;
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Erreur pg_dump inconnue.";
    await prisma.sauvegarde.create({
      data: {
        nomFichier,
        tailleOctets: BigInt(0),
        type,
        etatLocal: EtatSauvegardeLocal.ECHEC,
        etatDrive: EtatSyncDrive.ECHEC,
        message: msg.slice(0, 400),
      },
    });
    throw new Error(`Échec de la sauvegarde : ${msg}`);
  }
}

export async function restaurerSauvegardeParId(sauvegardeId: string) {
  if (estModeVercel()) {
    throw new Error(
      "Restauration locale (pg_restore) désactivée sur Vercel : utilisez l'interface de restauration Supabase.",
    );
  }

  const dbUrl = process.env.DATABASE_URL;
  if (!dbUrl) throw new Error("DATABASE_URL manquante.");

  const cible = await prisma.sauvegarde.findUnique({ where: { id: sauvegardeId } });
  if (!cible || cible.etatLocal !== EtatSauvegardeLocal.OK) {
    throw new Error("Sauvegarde introuvable ou invalide.");
  }

  const cheminCible = path.join(
    /*turbopackIgnore: true*/ DOSSIER_SAUVEGARDES,
    path.basename(cible.nomFichier),
  );
  if (!fs.existsSync(/*turbopackIgnore: true*/ cheminCible)) {
    throw new Error(
      `Fichier de sauvegarde introuvable sur le disque : ${cible.nomFichier}`,
    );
  }

  // Sauvegarde de sécurité automatique avant restauration
  await executerSauvegardeLocale(TypeSauvegarde.AUTOMATIQUE);

  await execFileAsync(
    "pg_restore",
    [
      "--clean",
      "--if-exists",
      "--no-owner",
      "--no-privileges",
      `--dbname=${nettoyerDatabaseUrlPourPg(dbUrl)}`,
      cheminCible,
    ],
    { timeout: 180_000 },
  );

  return cible.nomFichier;
}
