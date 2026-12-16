"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getAnneeScolaireCourante, verifierAnneeModifiable } from "@/lib/annee-scolaire";
import { enregistrerLog } from "@/lib/audit";
import { exigerPermissionServeur } from "@/lib/auth-server";
import { serialiserParametre } from "@/lib/parametres";
import { NON_SUPPRIME, prisma } from "@/lib/prisma";
import type { ResultatAction } from "./pedagogie";

const couleurHexSchema = z
  .string()
  .trim()
  .regex(/^#[0-9A-Fa-f]{6}$/, "Couleur hexadécimale invalide.");

const couleursBadgesSchema = z.object({
  "3ème": couleurHexSchema,
  Première: couleurHexSchema,
  Terminale: couleurHexSchema,
});

const toggleBadgeSchema = z.object({
  apprenantId: z.string().trim().min(1),
  aBadge: z.boolean(),
});

const lotBadgesSchema = z.object({
  apprenantIds: z
    .array(z.string().trim().min(1))
    .min(1, "Sélectionnez au moins un apprenant.")
    .max(2000),
});

function erreurInconnue(err: unknown): string {
  return err instanceof Error ? err.message : "Une erreur inattendue est survenue.";
}

export async function basculerBadgeApprenantAction(
  donnees: unknown,
): Promise<ResultatAction> {
  try {
    const user = await exigerPermissionServeur("metier:ecrire");
    const parsed = toggleBadgeSchema.safeParse(donnees);
    if (!parsed.success) {
      return { ok: false, erreur: "Paramètres invalides." };
    }

    const app = await prisma.apprenant.findFirst({
      where: { id: parsed.data.apprenantId, ...NON_SUPPRIME },
      select: { id: true, nom: true, prenom: true, anneeScolaireId: true, aBadge: true },
    });
    if (!app) return { ok: false, erreur: "Apprenant introuvable." };

    await verifierAnneeModifiable(app.anneeScolaireId, user.role);

    await prisma.apprenant.update({
      where: { id: app.id },
      data: { aBadge: parsed.data.aBadge },
    });

    // Ne jamais enregistrer de données médicales dans les logs
    await enregistrerLog({
      utilisateurId: user.id,
      message: `Statut badge modifié pour #${app.id} (${app.nom} ${app.prenom}) : aBadge = ${
        parsed.data.aBadge ? "oui" : "non"
      }`,
      api: "basculerBadgeApprenantAction",
    });

    revalidatePath("/apprenants");
    revalidatePath("/apprenants/badges");
    revalidatePath(`/apprenants/${app.id}`);
    return {
      ok: true,
      message: parsed.data.aBadge
        ? `Badge marqué comme produit pour ${app.nom} ${app.prenom}.`
        : `Statut « badge produit » retiré pour ${app.nom} ${app.prenom}.`,
    };
  } catch (err) {
    return { ok: false, erreur: erreurInconnue(err) };
  }
}

async function mettreAJourBadgesEnLot(
  donnees: unknown,
  valeur: boolean,
  apiName: string,
): Promise<ResultatAction> {
  try {
    const user = await exigerPermissionServeur("metier:ecrire");
    const parsed = lotBadgesSchema.safeParse(donnees);
    if (!parsed.success) {
      return {
        ok: false,
        erreur: parsed.error.issues[0]?.message ?? "Sélection invalide.",
      };
    }

    const annee = await getAnneeScolaireCourante();
    if (!annee) return { ok: false, erreur: "Aucune année scolaire courante." };
    await verifierAnneeModifiable(annee.id, user.role);

    const idsUniques = Array.from(new Set(parsed.data.apprenantIds));
    const resultat = await prisma.apprenant.updateMany({
      where: {
        id: { in: idsUniques },
        anneeScolaireId: annee.id,
        ...NON_SUPPRIME,
      },
      data: { aBadge: valeur },
    });

    await enregistrerLog({
      utilisateurId: user.id,
      message: `Mise à jour en lot du statut badge (aBadge = ${valeur ? "oui" : "non"}) pour ${resultat.count} apprenant(s)`,
      api: apiName,
    });

    revalidatePath("/apprenants");
    revalidatePath("/apprenants/badges");
    return {
      ok: true,
      message: valeur
        ? `${resultat.count} apprenant(s) marqué(s) comme « badge produit ».`
        : `Statut « badge produit » retiré pour ${resultat.count} apprenant(s).`,
    };
  } catch (err) {
    return { ok: false, erreur: erreurInconnue(err) };
  }
}

export async function marquerBadgesProduitsAction(
  donnees: unknown,
): Promise<ResultatAction> {
  return mettreAJourBadgesEnLot(donnees, true, "marquerBadgesProduitsAction");
}

export async function retirerBadgesProduitsAction(
  donnees: unknown,
): Promise<ResultatAction> {
  return mettreAJourBadgesEnLot(donnees, false, "retirerBadgesProduitsAction");
}

export async function enregistrerCouleursBadgesAction(
  donnees: unknown,
): Promise<ResultatAction> {
  try {
    const user = await exigerPermissionServeur("metier:ecrire");
    const parsed = couleursBadgesSchema.safeParse(donnees);
    if (!parsed.success) {
      return {
        ok: false,
        erreur: parsed.error.issues[0]?.message ?? "Couleurs invalides.",
      };
    }

    const c = parsed.data;
    const entrees: Array<[string, string]> = [
      ["badge_couleur_3eme", c["3ème"].toUpperCase()],
      ["badge_couleur_premiere", c.Première.toUpperCase()],
      ["badge_couleur_terminale", c.Terminale.toUpperCase()],
    ];

    await prisma.$transaction(
      entrees.map(([cle, val]) => {
        const ser = serialiserParametre(val);
        return prisma.parametre.upsert({
          where: { cle },
          update: { valeur: ser.valeur, type: ser.type },
          create: { cle, valeur: ser.valeur, type: ser.type },
        });
      }),
    );

    await enregistrerLog({
      utilisateurId: user.id,
      message: `Mise à jour des couleurs de badge par niveau (3ème : ${c["3ème"]}, Première : ${c.Première}, Terminale : ${c.Terminale})`,
      api: "enregistrerCouleursBadgesAction",
    });

    revalidatePath("/apprenants/badges");
    return {
      ok: true,
      message: "Couleurs par niveau enregistrées pour les badges.",
    };
  } catch (err) {
    return { ok: false, erreur: erreurInconnue(err) };
  }
}
