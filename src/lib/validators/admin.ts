import { Role } from "@prisma/client";
import { z } from "zod";
import { BADGE_TEMPLATE } from "@/lib/badges/template";

const motDePasseSchema = z
  .string()
  .min(8, "Le mot de passe doit contenir au moins 8 caractères.")
  .max(128)
  .regex(/[A-Z]/, "Le mot de passe doit contenir au moins une lettre majuscule.")
  .regex(/[a-z]/, "Le mot de passe doit contenir au moins une lettre minuscule.")
  .regex(/[0-9]/, "Le mot de passe doit contenir au moins un chiffre.");

export const creerUtilisateurSchema = z.object({
  nom: z.string().trim().min(2, "Le nom est requis.").max(80),
  prenom: z.string().trim().min(2, "Le prénom est requis.").max(80),
  identifiant: z
    .string()
    .trim()
    .min(3, "L'identifiant doit contenir au moins 3 caractères.")
    .max(40)
    .regex(/^[a-zA-Z0-9._-]+$/, "Identifiant : lettres, chiffres, points, tirets uniquement."),
  role: z.nativeEnum(Role),
  motDePasseInitial: motDePasseSchema,
  actif: z.boolean().default(true),
  doitChangerMotDePasse: z.boolean().default(true),
});

export const modifierUtilisateurSchema = z.object({
  id: z.string().trim().min(1),
  nom: z.string().trim().min(2, "Le nom est requis.").max(80),
  prenom: z.string().trim().min(2, "Le prénom est requis.").max(80),
  role: z.nativeEnum(Role),
  actif: z.boolean(),
});

export const reinitialiserMdpSchema = z.object({
  id: z.string().trim().min(1),
  nouveauMotDePasse: motDePasseSchema,
  forcerChangement: z.boolean().default(true),
});

export const parametresGenerauxSchema = z.object({
  seuil_admission: z.coerce
    .number()
    .min(1, "Seuil minimum : 1")
    .max(20, "Seuil maximum : 20"),
  jours_cours: z
    .array(z.coerce.number().int().min(1).max(7))
    .min(1, "Sélectionnez au moins un jour de cours."),
  nom_commission: z.string().trim().min(2, "Nom de commission requis.").max(40),
  nom_organisation: z.string().trim().min(2, "Nom d'organisation requis.").max(40),
  conservation_logs_jours: z.coerce.number().int().min(7).max(3650),
  conservation_corbeille_jours: z.coerce.number().int().min(1).max(365),
  logs_lignes_defaut: z.coerce.number().refine((v) => v === 100 || v === 200, {
    message: "Le nombre de lignes par défaut doit être 100 ou 200.",
  }),
  max_echecs_connexion: z.coerce.number().int().min(2).max(20),
  duree_verrouillage_minutes: z.coerce.number().int().min(1).max(1440),
  delai_revocation_session_minutes: z.coerce
    .number()
    .int()
    .min(5, "Délai minimum : 5 minutes.")
    .max(43200, "Délai maximum : 43 200 minutes (30 jours)."),
  delai_retard_appel_heures: z.coerce.number().int().min(1).max(720),
  drive_actif: z.boolean().default(false),
  drive_client_id: z.string().trim().max(300).default(""),
  drive_client_secret: z.string().trim().max(300).optional(),
  reinitialiser_drive_secret: z.boolean().optional().default(false),
  drive_folder_id: z.string().trim().max(300).default(""),
  drive_folder_name: z.string().trim().max(120).default("Remedia Backups"),
  drive_redirect_uri: z
    .string()
    .trim()
    .max(300)
    .refine((v) => v === "" || /^https?:\/\/.+/.test(v), {
      message: "L'URI de redirection OAuth doit commencer par http:// ou https://.",
    })
    .default(""),
  badge_largeur_mm: z.coerce
    .number()
    .min(60, "Largeur minimale du badge : 60 mm.")
    .max(94, "Largeur maximale du badge : 94 mm.")
    .default(BADGE_TEMPLATE.dimensionsDefaut.largeurMm),
  badge_hauteur_mm: z.coerce
    .number()
    .min(85, "Hauteur minimale du badge : 85 mm.")
    .max(138, "Hauteur maximale du badge : 138 mm.")
    .default(BADGE_TEMPLATE.dimensionsDefaut.hauteurMm),
  badge_ecart_mm: z.coerce
    .number()
    .min(2, "Écart minimal entre badges : 2 mm.")
    .max(24, "Écart maximal entre badges : 24 mm.")
    .default(BADGE_TEMPLATE.dimensionsDefaut.ecartMm),
  badge_reglement_texte: z
    .string()
    .trim()
    .min(20, "Le texte du règlement intérieur est requis.")
    .max(8000, "Le texte du règlement intérieur ne doit pas dépasser 8000 caractères.")
    .default(BADGE_TEMPLATE.textes.reglementDefaut),
  badge_contacts: z
    .string()
    .trim()
    .min(5, "Les numéros de contact du badge sont requis.")
    .max(160, "Les numéros de contact sont trop longs.")
    .default(BADGE_TEMPLATE.textes.contactsDefaut),
  badge_signature: z
    .string()
    .trim()
    .min(2, "Le libellé de signature du badge est requis.")
    .max(80, "Le libellé de signature est trop long.")
    .default(BADGE_TEMPLATE.textes.signatureRectoDefaut),
  badge_annee_libelle: z
    .string()
    .trim()
    .max(40, "La mention d'année est trop longue.")
    .default(""),
})
.superRefine((data, ctx) => {
  const largeurMax = BADGE_TEMPLATE.a4.largeurMm - 2 * BADGE_TEMPLATE.a4.margeMinMm;
  const hauteurMax = BADGE_TEMPLATE.a4.hauteurMm - 2 * BADGE_TEMPLATE.a4.margeMinMm;
  if (data.badge_largeur_mm * 2 + data.badge_ecart_mm > largeurMax) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["badge_largeur_mm"],
      message: `2 × largeur (${data.badge_largeur_mm} mm) + écart (${data.badge_ecart_mm} mm) dépasse ${largeurMax} mm (marge A4 minimale de 10 mm non respectée).`,
    });
  }
  if (data.badge_hauteur_mm * 2 + data.badge_ecart_mm > hauteurMax) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["badge_hauteur_mm"],
      message: `2 × hauteur (${data.badge_hauteur_mm} mm) + écart (${data.badge_ecart_mm} mm) dépasse ${hauteurMax} mm (marge A4 minimale de 10 mm non respectée).`,
    });
  }
});
