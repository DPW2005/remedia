import { Sexe, StatutApprenant } from "@prisma/client";
import { z } from "zod";
import { CLASSES_SOCLES, normaliserSpecialite } from "@/lib/constants";

export const tuteurSchema = z.object({
  id: z.string().optional(),
  nom: z.string().trim().min(2, "Le nom du tuteur est requis.").max(80),
  prenom: z.string().trim().min(2, "Le prénom du tuteur est requis.").max(80),
  lieuResidence: z.string().trim().min(2, "Le lieu de résidence est requis.").max(120),
  telephone: z
    .string()
    .trim()
    .min(6, "Le numéro de téléphone doit contenir au moins 6 caractères.")
    .max(30),
});

const dateIsoSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "La date doit être au format AAAA-MM-JJ.");

export const apprenantFormSchema = z
  .object({
    id: z.string().optional(),
    nom: z.string().trim().min(2, "Le nom est requis.").max(80),
    prenom: z.string().trim().min(2, "Le prénom est requis.").max(80),
    sexe: z.nativeEnum(Sexe, {
      errorMap: () => ({ message: "Veuillez choisir le sexe (M ou F)." }),
    }),
    etablissement: z
      .string()
      .trim()
      .min(2, "L'établissement d'origine est requis.")
      .max(120),
    dateNaissance: dateIsoSchema,
    classe: z.enum(CLASSES_SOCLES, {
      errorMap: () => ({
        message: "Veuillez choisir une classe valide (3ème, PS, PA4, TS ou TA4).",
      }),
    }),
    specialite: z
      .string()
      .trim()
      .min(1, "La spécialité est requise.")
      .max(60, "La spécialité est trop longue.")
      .transform((v) => normaliserSpecialite(v) ?? v.trim()),
    matriculeScolaire: z
      .string()
      .trim()
      .max(50, "Le matricule scolaire est trop long.")
      .optional()
      .nullable()
      .transform((v) => (v && v.length > 0 ? v : null)),
    malade: z.boolean().default(false),
    detailsMaladie: z
      .string()
      .trim()
      .max(300, "Les détails médicaux sont trop longs.")
      .optional()
      .nullable()
      .transform((v) => (v && v.length > 0 ? v : null)),
    lieuResidence: z.string().trim().min(2, "Le lieu de résidence est requis.").max(120),
    statut: z.nativeEnum(StatutApprenant).default(StatutApprenant.ACTIF),
    aBadge: z.boolean().default(false),
    anneeScolaireId: z.string().trim().min(1, "L'année scolaire est requise."),
    motifChangement: z
      .string()
      .trim()
      .max(200)
      .optional()
      .nullable()
      .transform((v) => (v && v.length > 0 ? v : null)),

    modeTuteur: z.enum(["EXISTANT", "NOUVEAU", "AUCUN"]).default("EXISTANT"),
    tuteurId: z
      .string()
      .trim()
      .optional()
      .nullable()
      .transform((v) => (v && v.length > 0 ? v : null)),
    nouveauTuteur: tuteurSchema.omit({ id: true }).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.malade && !data.detailsMaladie) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["detailsMaladie"],
        message: "Les détails de la maladie sont obligatoires lorsque « malade » est coché.",
      });
    }
    if (data.modeTuteur === "EXISTANT" && !data.tuteurId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["tuteurId"],
        message: "Veuillez sélectionner un tuteur existant ou en créer un nouveau.",
      });
    }
    if (data.modeTuteur === "NOUVEAU" && !data.nouveauTuteur) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["nouveauTuteur"],
        message: "Veuillez renseigner les informations du nouveau tuteur.",
      });
    }
  });
