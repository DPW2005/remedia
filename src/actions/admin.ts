"use server";

import fs from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { enregistrerLog } from "@/lib/audit";
import { reinitialiserCacheLogoBadge } from "@/lib/badges/logo";
import { exigerPermissionServeur } from "@/lib/auth-server";
import { getParametres, serialiserParametre } from "@/lib/parametres";
import { prisma } from "@/lib/prisma";
import { purgerLogsExpires } from "@/lib/services/maintenance.service";
import { estModeVercel } from "@/lib/services/sauvegardes.service";
import {
  creerUtilisateurSchema,
  modifierUtilisateurSchema,
  parametresGenerauxSchema,
  reinitialiserMdpSchema,
} from "@/lib/validators/admin";
import type { ResultatAction } from "./pedagogie";

function erreurInconnue(err: unknown): string {
  return err instanceof Error ? err.message : "Une erreur inattendue est survenue.";
}

// ============================================================================
// UTILISATEURS (ADMIN)
// ============================================================================

export async function creerUtilisateurAction(donnees: unknown): Promise<ResultatAction> {
  try {
    const admin = await exigerPermissionServeur("admin:utilisateurs:gerer");
    const parsed = creerUtilisateurSchema.safeParse(donnees);
    if (!parsed.success) {
      return { ok: false, erreur: parsed.error.issues[0]?.message ?? "Données invalides." };
    }

    const d = parsed.data;
    const existant = await prisma.utilisateur.findUnique({
      where: { identifiant: d.identifiant.toLowerCase() },
    });
    if (existant) {
      return {
        ok: false,
        erreur: `L'identifiant « ${d.identifiant.toLowerCase()} » est déjà utilisé.`,
      };
    }

    const hash = await bcrypt.hash(d.motDePasseInitial, 12);
    await prisma.utilisateur.create({
      data: {
        nom: d.nom.toUpperCase(),
        prenom: d.prenom,
        identifiant: d.identifiant.toLowerCase(),
        motDePasseHash: hash,
        role: d.role,
        actif: d.actif,
        doitChangerMotDePasse: d.doitChangerMotDePasse,
      },
    });

    await enregistrerLog({
      utilisateurId: admin.id,
      message: `Création du compte utilisateur « ${d.identifiant.toLowerCase()} » (${d.role})`,
      api: "creerUtilisateurAction",
    });

    revalidatePath("/admin/utilisateurs");
    return { ok: true, message: "Compte utilisateur créé." };
  } catch (err) {
    return { ok: false, erreur: erreurInconnue(err) };
  }
}

export async function modifierUtilisateurAction(donnees: unknown): Promise<ResultatAction> {
  try {
    const admin = await exigerPermissionServeur("admin:utilisateurs:gerer");
    const parsed = modifierUtilisateurSchema.safeParse(donnees);
    if (!parsed.success) {
      return { ok: false, erreur: parsed.error.issues[0]?.message ?? "Données invalides." };
    }

    const d = parsed.data;
    const cible = await prisma.utilisateur.findUnique({ where: { id: d.id } });
    if (!cible) return { ok: false, erreur: "Utilisateur introuvable." };

    if (cible.id === admin.id && (!d.actif || d.role !== "ADMIN")) {
      return {
        ok: false,
        erreur: "Vous ne pouvez pas désactiver votre propre compte ni retirer votre propre rôle ADMIN.",
      };
    }

    if (cible.role === "ADMIN" && (d.role !== "ADMIN" || !d.actif)) {
      const autresAdmins = await prisma.utilisateur.count({
        where: { role: "ADMIN", actif: true, id: { not: cible.id } },
      });
      if (autresAdmins === 0) {
        return {
          ok: false,
          erreur: "Impossible : au moins un administrateur actif doit rester dans le système.",
        };
      }
    }

    await prisma.$transaction(async (tx) => {
      await tx.utilisateur.update({
        where: { id: cible.id },
        data: {
          nom: d.nom.toUpperCase(),
          prenom: d.prenom,
          role: d.role,
          actif: d.actif,
        },
      });
      if (!d.actif) {
        await tx.session.updateMany({
          where: { utilisateurId: cible.id, revoquee: false },
          data: { revoquee: true },
        });
      }
    });

    await enregistrerLog({
      utilisateurId: admin.id,
      message: `Modification du compte « ${cible.identifiant} » (rôle=${d.role}, actif=${d.actif})`,
      api: "modifierUtilisateurAction",
    });

    revalidatePath("/admin/utilisateurs");
    revalidatePath("/admin/sessions");
    return { ok: true, message: "Utilisateur mis à jour." };
  } catch (err) {
    return { ok: false, erreur: erreurInconnue(err) };
  }
}

export async function reinitialiserMotDePasseAction(
  donnees: unknown,
): Promise<ResultatAction> {
  try {
    const admin = await exigerPermissionServeur("admin:utilisateurs:gerer");
    const parsed = reinitialiserMdpSchema.safeParse(donnees);
    if (!parsed.success) {
      return { ok: false, erreur: parsed.error.issues[0]?.message ?? "Mot de passe invalide." };
    }

    const cible = await prisma.utilisateur.findUnique({ where: { id: parsed.data.id } });
    if (!cible) return { ok: false, erreur: "Utilisateur introuvable." };

    const hash = await bcrypt.hash(parsed.data.nouveauMotDePasse, 12);
    await prisma.$transaction([
      prisma.utilisateur.update({
        where: { id: cible.id },
        data: {
          motDePasseHash: hash,
          doitChangerMotDePasse: parsed.data.forcerChangement,
          echecsConsecutifs: 0,
          verrouilleJusqua: null,
        },
      }),
      prisma.session.updateMany({
        where: { utilisateurId: cible.id, revoquee: false },
        data: { revoquee: true },
      }),
    ]);

    await enregistrerLog({
      utilisateurId: admin.id,
      message: `Réinitialisation du mot de passe de « ${cible.identifiant} »`,
      api: "reinitialiserMotDePasseAction",
    });

    revalidatePath("/admin/utilisateurs");
    revalidatePath("/admin/sessions");
    return { ok: true, message: "Mot de passe réinitialisé et sessions révoquées." };
  } catch (err) {
    return { ok: false, erreur: erreurInconnue(err) };
  }
}

export async function supprimerUtilisateurAction(id: string): Promise<ResultatAction> {
  try {
    const admin = await exigerPermissionServeur("admin:utilisateurs:gerer");
    if (id === admin.id) {
      return { ok: false, erreur: "Vous ne pouvez pas supprimer votre propre compte." };
    }

    const cible = await prisma.utilisateur.findUnique({ where: { id } });
    if (!cible) return { ok: false, erreur: "Utilisateur introuvable." };

    if (cible.role === "ADMIN" && cible.actif) {
      const autresAdmins = await prisma.utilisateur.count({
        where: { role: "ADMIN", actif: true, id: { not: cible.id } },
      });
      if (autresAdmins === 0) {
        return { ok: false, erreur: "Impossible de supprimer le dernier administrateur actif." };
      }
    }

    await prisma.utilisateur.delete({ where: { id } });
    await enregistrerLog({
      utilisateurId: admin.id,
      message: `Suppression définitive du compte « ${cible.identifiant} »`,
      api: "supprimerUtilisateurAction",
    });

    revalidatePath("/admin/utilisateurs");
    revalidatePath("/admin/sessions");
    return { ok: true, message: "Compte utilisateur supprimé." };
  } catch (err) {
    return { ok: false, erreur: erreurInconnue(err) };
  }
}

// ============================================================================
// SESSIONS & SÉCURITÉ (ADMIN)
// ============================================================================

export async function revoquerSessionAction(sessionId: string): Promise<ResultatAction> {
  try {
    const admin = await exigerPermissionServeur("admin:sessions:gerer");
    const session = await prisma.session.findUnique({
      where: { id: sessionId },
      include: { utilisateur: { select: { identifiant: true } } },
    });
    if (!session) return { ok: false, erreur: "Session introuvable." };

    await prisma.session.update({
      where: { id: sessionId },
      data: { revoquee: true },
    });

    await enregistrerLog({
      utilisateurId: admin.id,
      message: `Révocation forcée d'une session de « ${session.utilisateur.identifiant} »`,
      api: "revoquerSessionAction",
    });

    revalidatePath("/admin/sessions");
    return { ok: true, message: "Session révoquée immédiatement." };
  } catch (err) {
    return { ok: false, erreur: erreurInconnue(err) };
  }
}

export async function deverrouillerCompteAction(utilisateurId: string): Promise<ResultatAction> {
  try {
    const admin = await exigerPermissionServeur("admin:sessions:gerer");
    const cible = await prisma.utilisateur.findUnique({ where: { id: utilisateurId } });
    if (!cible) return { ok: false, erreur: "Utilisateur introuvable." };

    await prisma.utilisateur.update({
      where: { id: utilisateurId },
      data: { echecsConsecutifs: 0, verrouilleJusqua: null },
    });

    await enregistrerLog({
      utilisateurId: admin.id,
      message: `Déverrouillage manuel du compte « ${cible.identifiant} »`,
      api: "deverrouillerCompteAction",
    });

    revalidatePath("/admin/sessions");
    revalidatePath("/admin/utilisateurs");
    return { ok: true, message: `Compte « ${cible.identifiant} » déverrouillé.` };
  } catch (err) {
    return { ok: false, erreur: erreurInconnue(err) };
  }
}

// ============================================================================
// PARAMÈTRES GÉNÉRAUX & LOGS (ADMIN)
// ============================================================================

export async function enregistrerParametresAction(donnees: unknown): Promise<ResultatAction> {
  try {
    const admin = await exigerPermissionServeur("admin:parametres:gerer");
    const parsed = parametresGenerauxSchema.safeParse(donnees);
    if (!parsed.success) {
      return { ok: false, erreur: parsed.error.issues[0]?.message ?? "Paramètres invalides." };
    }

    const {
      drive_client_secret: nouveauSecret,
      reinitialiser_drive_secret: reinitSecret,
      ...autresChamps
    } = parsed.data;

    const existants = await getParametres();
    const clientIdModifie =
      autresChamps.drive_client_id.trim() !== existants.drive_client_id.trim();

    const aEnregistrer: Array<[string, unknown]> = Object.entries(autresChamps);

    if (reinitSecret) {
      aEnregistrer.push(["drive_client_secret", ""]);
      aEnregistrer.push(["drive_refresh_token", ""]);
      aEnregistrer.push(["drive_compte_email", ""]);
      aEnregistrer.push(["drive_scope", ""]);
    } else if (nouveauSecret && nouveauSecret.trim().length > 0) {
      aEnregistrer.push(["drive_client_secret", nouveauSecret.trim()]);
    }

    if (clientIdModifie) {
      aEnregistrer.push(["drive_refresh_token", ""]);
      aEnregistrer.push(["drive_compte_email", ""]);
      aEnregistrer.push(["drive_scope", ""]);
    }

    await prisma.$transaction([
      ...aEnregistrer.map(([cle, val]) => {
        const ser = serialiserParametre(val);
        return prisma.parametre.upsert({
          where: { cle },
          update: { valeur: ser.valeur, type: ser.type },
          create: { cle, valeur: ser.valeur, type: ser.type },
        });
      }),
      prisma.parametre.deleteMany({ where: { cle: "classes_actives" } }),
    ]);

    await enregistrerLog({
      utilisateurId: admin.id,
      message: "Mise à jour des paramètres généraux de Remedia",
      api: "enregistrerParametresAction",
    });

    revalidatePath("/", "layout");
    revalidatePath("/admin/parametres");
    revalidatePath("/admin/sauvegardes");
    revalidatePath("/apprenants/badges");
    return { ok: true, message: "Paramètres enregistrés." };
  } catch (err) {
    return { ok: false, erreur: erreurInconnue(err) };
  }
}

export async function televerserLogoAction(formData: FormData): Promise<ResultatAction> {
  try {
    const admin = await exigerPermissionServeur("admin:parametres:gerer");
    if (estModeVercel()) {
      return {
        ok: false,
        erreur:
          "Sur Vercel, le système de fichiers est éphémère : remplacez public/logo.png dans le dépôt Git.",
      };
    }

    const fichier = formData.get("logo");
    if (!(fichier instanceof File) || fichier.size === 0) {
      return { ok: false, erreur: "Veuillez choisir une image PNG." };
    }
    if (fichier.size > 2 * 1024 * 1024) {
      return { ok: false, erreur: "Le logo ne doit pas dépasser 2 Mo." };
    }
    if (fichier.type !== "image/png") {
      return { ok: false, erreur: "Seul le format PNG est accepté pour /public/logo.png." };
    }

    const buffer = Buffer.from(await fichier.arrayBuffer());
    const chemin = path.join(process.cwd(), "public", "logo.png");
    fs.mkdirSync(path.dirname(chemin), { recursive: true });
    fs.writeFileSync(chemin, buffer);
    reinitialiserCacheLogoBadge();

    await enregistrerLog({
      utilisateurId: admin.id,
      message: "Mise à jour du logo /public/logo.png",
      api: "televerserLogoAction",
    });

    revalidatePath("/", "layout");
    revalidatePath("/admin/parametres");
    return { ok: true, message: "Logo mis à jour." };
  } catch (err) {
    return { ok: false, erreur: erreurInconnue(err) };
  }
}

export async function purgerLogsAction(): Promise<ResultatAction> {
  try {
    const admin = await exigerPermissionServeur("admin:parametres:gerer");
    const nb = await purgerLogsExpires();
    await enregistrerLog({
      utilisateurId: admin.id,
      message: `Purge des logs expirés (${nb} entrée(s) supprimée(s))`,
      api: "purgerLogsAction",
    });
    revalidatePath("/admin/logs");
    return { ok: true, message: `${nb} entrée(s) expirée(s) purgée(s).` };
  } catch (err) {
    return { ok: false, erreur: erreurInconnue(err) };
  }
}
