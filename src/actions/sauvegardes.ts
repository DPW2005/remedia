"use server";

import { revalidatePath } from "next/cache";
import { TypeSauvegarde } from "@prisma/client";
import { enregistrerLog } from "@/lib/audit";
import { exigerPermissionServeur } from "@/lib/auth-server";
import { getParametres, serialiserParametre } from "@/lib/parametres";
import { prisma } from "@/lib/prisma";
import { verifierConnexionDrive } from "@/lib/services/google-drive.service";
import {
  executerSauvegardeLocale,
  restaurerSauvegardeParId,
  synchroniserSauvegardesEnAttente,
} from "@/lib/services/sauvegardes.service";
import type { ResultatAction } from "./pedagogie";

export async function creerSauvegardeAction(): Promise<ResultatAction> {
  try {
    const admin = await exigerPermissionServeur("admin:sauvegardes:gerer");
    const sauvegarde = await executerSauvegardeLocale(TypeSauvegarde.MANUELLE);

    await enregistrerLog({
      utilisateurId: admin.id,
      message: `Création manuelle de la sauvegarde « ${sauvegarde.nomFichier} »`,
      api: "creerSauvegardeAction",
    });

    revalidatePath("/admin/sauvegardes");
    return {
      ok: true,
      message: `Sauvegarde « ${sauvegarde.nomFichier} » créée avec succès.`,
    };
  } catch (err) {
    return {
      ok: false,
      erreur: err instanceof Error ? err.message : "Échec de la sauvegarde.",
    };
  }
}

export async function restaurerSauvegardeAction(params: {
  sauvegardeId: string;
  motConfirmation: string;
}): Promise<ResultatAction> {
  try {
    const admin = await exigerPermissionServeur("admin:sauvegardes:gerer");
    if (params.motConfirmation.trim().toUpperCase() !== "RESTAURER") {
      return {
        ok: false,
        erreur: "Veuillez saisir exactement le mot RESTAURER pour confirmer.",
      };
    }

    const nomFichier = await restaurerSauvegardeParId(params.sauvegardeId);

    await enregistrerLog({
      utilisateurId: admin.id,
      message: `Restauration de la base depuis « ${nomFichier} » (avec sauvegarde de sécurité préalable)`,
      api: "restaurerSauvegardeAction",
    });

    revalidatePath("/", "layout");
    return {
      ok: true,
      message: `Base restaurée depuis « ${nomFichier} ».`,
    };
  } catch (err) {
    return {
      ok: false,
      erreur: err instanceof Error ? err.message : "Échec de la restauration.",
    };
  }
}

export async function testerConnexionDriveAction(): Promise<ResultatAction> {
  try {
    await exigerPermissionServeur("admin:sauvegardes:gerer");
    const parametres = await getParametres();
    if (
      !parametres.drive_client_id.trim() ||
      !parametres.drive_client_secret.trim() ||
      !parametres.drive_refresh_token.trim()
    ) {
      return {
        ok: false,
        erreur: "Google Drive n'est pas encore lié. Renseignez Paramètres puis liez votre compte.",
      };
    }

    const res = await verifierConnexionDrive({
      clientId: parametres.drive_client_id,
      clientSecret: parametres.drive_client_secret,
      refreshToken: parametres.drive_refresh_token,
      folderId: parametres.drive_folder_id,
      folderName: parametres.drive_folder_name,
    });

    revalidatePath("/admin/sauvegardes");
    return {
      ok: true,
      message: res.folderName
        ? `Connexion Google Drive valide (${res.email}) · dossier « ${res.folderName} ».`
        : `Connexion Google Drive valide (${res.email}).`,
    };
  } catch (err) {
    return {
      ok: false,
      erreur: err instanceof Error ? err.message : "Impossible de joindre Google Drive.",
    };
  }
}

export async function synchroniserSauvegardesDriveAction(): Promise<ResultatAction> {
  try {
    const admin = await exigerPermissionServeur("admin:sauvegardes:gerer");
    const res = await synchroniserSauvegardesEnAttente();

    if (res.totalATraiter === 0) {
      return {
        ok: true,
        message: "Toutes les sauvegardes locales sont déjà synchronisées.",
      };
    }

    if (res.synchronisees > 0) {
      await enregistrerLog({
        utilisateurId: admin.id,
        message: `Synchronisation Google Drive : ${res.synchronisees} sauvegarde(s) envoyée(s)`,
        api: "synchroniserSauvegardesDriveAction",
      });
    }

    revalidatePath("/admin/sauvegardes");
    if (res.synchronisees === 0 && res.restantes > 0) {
      return {
        ok: false,
        erreur:
          res.dernierMessage ??
          "Synchronisation impossible pour le moment (vérifiez la connexion internet ou les identifiants Drive).",
      };
    }

    return {
      ok: true,
      message:
        res.restantes === 0
          ? `${res.synchronisees} sauvegarde(s) synchronisée(s) vers Google Drive.`
          : `${res.synchronisees} synchronisée(s), ${res.restantes} encore en attente (${res.dernierMessage ?? ""}).`,
    };
  } catch (err) {
    return {
      ok: false,
      erreur: err instanceof Error ? err.message : "Échec de la synchronisation Drive.",
    };
  }
}

export async function deconnecterDriveAction(): Promise<ResultatAction> {
  try {
    const admin = await exigerPermissionServeur("admin:sauvegardes:gerer");
    const cles: Array<[string, string | boolean]> = [
      ["drive_actif", false],
      ["drive_refresh_token", ""],
      ["drive_compte_email", ""],
      ["drive_scope", ""],
    ];

    await prisma.$transaction(
      cles.map(([cle, val]) => {
        const ser = serialiserParametre(val);
        return prisma.parametre.upsert({
          where: { cle },
          update: { valeur: ser.valeur, type: ser.type },
          create: { cle, valeur: ser.valeur, type: ser.type },
        });
      }),
    );

    await enregistrerLog({
      utilisateurId: admin.id,
      message: "Déconnexion du compte Google Drive de sauvegarde",
      api: "deconnecterDriveAction",
    });

    revalidatePath("/admin/sauvegardes");
    revalidatePath("/admin/parametres");
    return { ok: true, message: "Compte Google Drive déconnecté." };
  } catch (err) {
    return {
      ok: false,
      erreur: err instanceof Error ? err.message : "Déconnexion impossible.",
    };
  }
}
