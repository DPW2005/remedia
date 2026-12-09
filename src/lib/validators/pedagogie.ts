import { z } from "zod";
import { CLASSES_LISTE } from "@/lib/constants";
import { heureEnMinutes } from "@/lib/dates";

const regexHeure = /^([01]\d|2[0-3]):([0-5]\d)$/;

export const departementSchema = z.object({
  id: z.string().optional(),
  nom: z.string().trim().min(2, "Le nom du département doit contenir au moins 2 caractères.").max(80),
  responsableId: z.string().trim().optional().nullable(),
});

export const enseignantSchema = z.object({
  id: z.string().optional(),
  nom: z.string().trim().min(2, "Le nom est requis.").max(80),
  prenom: z.string().trim().min(2, "Le prénom est requis.").max(80),
  telephone: z
    .string()
    .trim()
    .min(6, "Le numéro de téléphone doit contenir au moins 6 caractères.")
    .max(30),
  departementId: z.string().trim().min(1, "Veuillez choisir un département."),
});

export const matiereSchema = z.object({
  id: z.string().optional(),
  nom: z.string().trim().min(2, "Le nom de la matière est requis.").max(80),
  departementId: z.string().trim().min(1, "Veuillez choisir un département."),
  classe: z.enum(CLASSES_LISTE, {
    errorMap: () => ({ message: "Veuillez choisir une classe valide." }),
  }),
  coefficient: z.coerce
    .number()
    .positive("Le coefficient doit être strictement positif.")
    .max(20, "Le coefficient ne peut pas dépasser 20."),
  anneeScolaireId: z.string().trim().min(1, "L'année scolaire est requise."),
});

export const coursPlanifieSchema = z.object({
  id: z.string().optional(),
  matiereId: z.string().trim().min(1, "Veuillez sélectionner une matière."),
  enseignantId: z.string().trim().min(1, "Veuillez sélectionner un enseignant."),
  anneeScolaireId: z.string().trim().min(1, "L'année scolaire est requise."),
});

export const creneauSchema = z
  .object({
    id: z.string().optional(),
    coursPlanifieId: z.string().trim().min(1, "Veuillez sélectionner un cours."),
    jourSemaine: z.coerce
      .number()
      .int()
      .min(1, "Jour invalide.")
      .max(7, "Jour invalide."),
    heureDebut: z
      .string()
      .trim()
      .regex(regexHeure, "Format d'heure de début invalide (HH:mm)."),
    heureFin: z
      .string()
      .trim()
      .regex(regexHeure, "Format d'heure de fin invalide (HH:mm)."),
    salle: z.string().trim().max(50, "Nom de salle trop long.").optional().nullable(),
  })
  .refine((v) => heureEnMinutes(v.heureFin) > heureEnMinutes(v.heureDebut), {
    path: ["heureFin"],
    message: "L'heure de fin doit être strictement postérieure à l'heure de début.",
  });
