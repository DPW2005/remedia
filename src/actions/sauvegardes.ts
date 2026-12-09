"use server";

import { revalidatePath } from "next/cache";
import { TypeSauvegarde } from "@prisma/client";
import { enregistrerLog } from "@/lib/audit";
import { exigerPermissionServeur } from "@/lib/auth-server";
import {
  executerSauvegardeLocale,
  restaurerSauvegardeParId,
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
