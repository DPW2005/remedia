"use server";

import { AuthError } from "next-auth";
import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { signIn, signOut } from "@/lib/auth";
import { getSessionActive } from "@/lib/auth-server";
import { changementMotDePasseSchema, connexionSchema } from "@/lib/auth-security";
import { enregistrerLog } from "@/lib/audit";
import { prisma } from "@/lib/prisma";

export interface EtatActionAuth {
  erreur?: string;
  erreursChamps?: Record<string, string[]>;
  succes?: boolean;
}

function decoderErreurConnexion(code?: string): string {
  if (!code) return "Identifiant ou mot de passe incorrect.";
  if (code.startsWith("COMPTE_VERROUILLE:")) {
    const heure = code.split(":").slice(1).join(":");
    return `Compte temporairement verrouillé suite à plusieurs échecs. Réessayez à partir de ${heure}.`;
  }
  if (code === "COMPTE_INACTIF") {
    return "Ce compte est désactivé. Contactez un administrateur de la CCRN.";
  }
  if (code === "CHAMPS_INVALIDES") {
    return "Veuillez saisir votre identifiant et votre mot de passe.";
  }
  return "Identifiant ou mot de passe incorrect.";
}

export async function seConnecterAction(
  _precedent: EtatActionAuth,
  formData: FormData,
): Promise<EtatActionAuth> {
  const brut = {
    identifiant: String(formData.get("identifiant") ?? ""),
    motDePasse: String(formData.get("motDePasse") ?? ""),
  };

  const validation = connexionSchema.safeParse(brut);
  if (!validation.success) {
    return {
      erreur: "Veuillez corriger les champs signalés.",
      erreursChamps: validation.error.flatten().fieldErrors,
    };
  }

  try {
    await signIn("credentials", {
      identifiant: validation.data.identifiant,
      motDePasse: validation.data.motDePasse,
      redirect: false,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      const code = "code" in err ? String(err.code ?? "") : undefined;
      return { erreur: decoderErreurConnexion(code) };
    }
    throw err;
  }

  const utilisateur = await prisma.utilisateur.findUnique({
    where: { identifiant: validation.data.identifiant },
    select: { doitChangerMotDePasse: true },
  });

  if (utilisateur?.doitChangerMotDePasse) {
    redirect("/changer-mot-de-passe");
  }

  const callbackUrl = String(formData.get("callbackUrl") ?? "/");
  const destination = callbackUrl.startsWith("/") && !callbackUrl.startsWith("//") ? callbackUrl : "/";
  redirect(destination);
}

export async function seDeconnecterAction(): Promise<void> {
  await signOut({ redirectTo: "/connexion" });
}

export async function changerMotDePasseAction(
  _precedent: EtatActionAuth,
  formData: FormData,
): Promise<EtatActionAuth> {
  const sessionUser = await getSessionActive();
  if (!sessionUser) {
    redirect("/connexion");
  }

  const brut = {
    ancienMotDePasse: String(formData.get("ancienMotDePasse") ?? ""),
    nouveauMotDePasse: String(formData.get("nouveauMotDePasse") ?? ""),
    confirmation: String(formData.get("confirmation") ?? ""),
  };

  const validation = changementMotDePasseSchema.safeParse(brut);
  if (!validation.success) {
    return {
      erreur: "Le formulaire comporte des erreurs.",
      erreursChamps: validation.error.flatten().fieldErrors,
    };
  }

  const dbUser = await prisma.utilisateur.findUnique({
    where: { id: sessionUser.id },
    select: { id: true, identifiant: true, motDePasseHash: true },
  });

  if (!dbUser) {
    redirect("/connexion");
  }

  const ancienValide = await bcrypt.compare(
    validation.data.ancienMotDePasse,
    dbUser.motDePasseHash,
  );
  if (!ancienValide) {
    return { erreur: "Le mot de passe actuel est incorrect." };
  }

  const nouveauHash = await bcrypt.hash(validation.data.nouveauMotDePasse, 12);
  await prisma.utilisateur.update({
    where: { id: dbUser.id },
    data: {
      motDePasseHash: nouveauHash,
      doitChangerMotDePasse: false,
    },
  });

  await enregistrerLog({
    utilisateurId: dbUser.id,
    message: `Changement de mot de passe effectué par « ${dbUser.identifiant} »`,
    api: "changerMotDePasseAction",
  });

  redirect("/");
}
