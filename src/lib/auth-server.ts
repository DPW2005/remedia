import { redirect } from "next/navigation";
import type { Role } from "@prisma/client";
import { auth } from "./auth";
import { doitMettreAJourActivite, estSessionExpireeParInactivite } from "./auth-security";
import { getParametres } from "./parametres";
import { exigerPermission, type Permission } from "./permissions";
import { prisma } from "./prisma";

export interface UtilisateurSession {
  id: string;
  identifiant: string;
  nom: string;
  prenom: string;
  role: Role;
  doitChangerMotDePasse: boolean;
  sessionDbId: string;
}

/**
 * Vérifie que la session Auth.js correspond à une session active et non révoquée en base.
 * Garantit que la révocation forcée et la désactivation de compte prennent effet immédiatement.
 */
export async function getSessionActive(): Promise<UtilisateurSession | null> {
  const session = await auth();
  const sessionDbId = session?.user?.sessionDbId;
  if (!sessionDbId) {
    return null;
  }

  const dbSession = await prisma.session.findUnique({
    where: { id: sessionDbId },
    include: {
      utilisateur: {
        select: {
          id: true,
          identifiant: true,
          nom: true,
          prenom: true,
          role: true,
          actif: true,
          doitChangerMotDePasse: true,
        },
      },
    },
  });

  if (!dbSession || dbSession.revoquee || !dbSession.utilisateur.actif) {
    return null;
  }

  const maintenant = new Date();
  const parametres = await getParametres();
  if (
    estSessionExpireeParInactivite(
      dbSession.derniereActivite,
      parametres.delai_revocation_session_minutes,
      maintenant,
    )
  ) {
    await prisma.session.update({
      where: { id: dbSession.id },
      data: { revoquee: true },
    });
    return null;
  }

  if (doitMettreAJourActivite(dbSession.derniereActivite, maintenant)) {
    await prisma.session.update({
      where: { id: dbSession.id },
      data: { derniereActivite: maintenant },
    });
  }

  return {
    id: dbSession.utilisateur.id,
    identifiant: dbSession.utilisateur.identifiant,
    nom: dbSession.utilisateur.nom,
    prenom: dbSession.utilisateur.prenom,
    role: dbSession.utilisateur.role,
    doitChangerMotDePasse: dbSession.utilisateur.doitChangerMotDePasse,
    sessionDbId: dbSession.id,
  };
}

/**
 * Garde pour Server Components : redirige vers /connexion ou /changer-mot-de-passe si requis.
 */
export async function exigerUtilisateurPage(options?: {
  autoriserChangementMdp?: boolean;
}): Promise<UtilisateurSession> {
  const utilisateur = await getSessionActive();
  if (!utilisateur) {
    redirect("/connexion");
  }
  if (utilisateur.doitChangerMotDePasse && !options?.autoriserChangementMdp) {
    redirect("/changer-mot-de-passe");
  }
  return utilisateur;
}

/**
 * Garde pour Server Actions et Route Handlers : vérifie session active + changement MDP + permission.
 */
export async function exigerPermissionServeur(
  permission: Permission,
): Promise<UtilisateurSession> {
  const utilisateur = await getSessionActive();
  if (!utilisateur) {
    throw new Error("Session expirée ou révoquée. Veuillez vous reconnecter.");
  }
  if (utilisateur.doitChangerMotDePasse) {
    throw new Error("Vous devez changer votre mot de passe avant de continuer.");
  }
  exigerPermission(utilisateur.role, permission);
  return utilisateur;
}
