import { z } from "zod";

export const connexionSchema = z.object({
  identifiant: z
    .string()
    .trim()
    .min(1, "L'identifiant de connexion est requis.")
    .max(60, "Identifiant trop long."),
  motDePasse: z
    .string()
    .min(1, "Le mot de passe est requis.")
    .max(128, "Mot de passe trop long."),
});

export const changementMotDePasseSchema = z
  .object({
    ancienMotDePasse: z.string().min(1, "Le mot de passe actuel est requis."),
    nouveauMotDePasse: z
      .string()
      .min(8, "Le nouveau mot de passe doit contenir au moins 8 caractères.")
      .max(128, "Le nouveau mot de passe est trop long.")
      .regex(/[A-Z]/, "Le nouveau mot de passe doit contenir au moins une lettre majuscule.")
      .regex(/[a-z]/, "Le nouveau mot de passe doit contenir au moins une lettre minuscule.")
      .regex(/[0-9]/, "Le nouveau mot de passe doit contenir au moins un chiffre."),
    confirmation: z.string().min(1, "La confirmation est requise."),
  })
  .refine((data) => data.nouveauMotDePasse === data.confirmation, {
    path: ["confirmation"],
    message: "Les deux mots de passe ne correspondent pas.",
  })
  .refine((data) => data.nouveauMotDePasse !== data.ancienMotDePasse, {
    path: ["nouveauMotDePasse"],
    message: "Le nouveau mot de passe doit être différent de l'ancien.",
  });

/**
 * Extrait l'adresse IP du client (X-Forwarded-For / X-Real-IP si présent derrière un proxy).
 */
export function extraireAdresseIp(headers: Pick<Headers, "get">): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const premiere = forwarded.split(",")[0]?.trim();
    if (premiere) return premiere.slice(0, 64);
  }
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp.slice(0, 64);
  return "locale";
}

/**
 * Calcule le nouvel état d'échecs et de verrouillage après un mot de passe erroné.
 */
export function calculerVerrouillage(params: {
  echecsActuels: number;
  maxEchecs: number;
  dureeVerrouillageMinutes: number;
  maintenant?: Date;
}): {
  nouveauxEchecs: number;
  verrouille: boolean;
  verrouilleJusqua: Date | null;
} {
  const maintenant = params.maintenant ?? new Date();
  const nouveauxEchecs = params.echecsActuels + 1;
  const maxEchecs = Math.max(1, params.maxEchecs);
  if (nouveauxEchecs >= maxEchecs) {
    const dureeMs = Math.max(1, params.dureeVerrouillageMinutes) * 60_000;
    return {
      nouveauxEchecs,
      verrouille: true,
      verrouilleJusqua: new Date(maintenant.getTime() + dureeMs),
    };
  }
  return {
    nouveauxEchecs,
    verrouille: false,
    verrouilleJusqua: null,
  };
}

/**
 * Indique si le compte est actuellement verrouillé.
 */
export function estCompteVerrouille(
  verrouilleJusqua: Date | null | undefined,
  maintenant = new Date(),
): boolean {
  return Boolean(verrouilleJusqua && verrouilleJusqua.getTime() > maintenant.getTime());
}

/**
 * Évite d'écrire derniereActivite en base à chaque requête rapprochée (seuil 60 s).
 */
export function doitMettreAJourActivite(
  derniereActivite: Date,
  maintenant = new Date(),
  seuilMs = 60_000,
): boolean {
  return maintenant.getTime() - derniereActivite.getTime() >= seuilMs;
}

/**
 * Indique si une session doit être automatiquement révoquée pour cause d'inactivité.
 */
export function estSessionExpireeParInactivite(
  derniereActivite: Date,
  delaiInactiviteMinutes: number,
  maintenant = new Date(),
): boolean {
  if (delaiInactiviteMinutes <= 0) return false;
  const delaiMs = delaiInactiviteMinutes * 60_000;
  return maintenant.getTime() - derniereActivite.getTime() >= delaiMs;
}
