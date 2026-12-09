import { StatutPresence, StatutSeance } from "@prisma/client";
import { z } from "zod";
import { heureEnMinutes } from "@/lib/dates";

const regexDate = /^\d{4}-\d{2}-\d{2}$/;
const regexHeure = /^([01]\d|2[0-3]):([0-5]\d)$/;

export const genererSeancesSchema = z
  .object({
    anneeScolaireId: z.string().trim().min(1, "Année scolaire requise."),
    dateDebut: z.string().trim().regex(regexDate, "Date de début invalide (AAAA-MM-JJ)."),
    dateFin: z.string().trim().regex(regexDate, "Date de fin invalide (AAAA-MM-JJ)."),
    coursPlanifieId: z
      .string()
      .trim()
      .optional()
      .nullable()
      .transform((v) => (v && v !== "TOUS" ? v : null)),
  })
  .refine((v) => v.dateFin >= v.dateDebut, {
    path: ["dateFin"],
    message: "La date de fin doit être postérieure ou égale à la date de début.",
  });

export const modifierSeanceSchema = z
  .object({
    id: z.string().trim().min(1),
    date: z.string().trim().regex(regexDate, "Date invalide (AAAA-MM-JJ)."),
    heureDebut: z.string().trim().regex(regexHeure, "Heure de début invalide (HH:mm)."),
    heureFin: z.string().trim().regex(regexHeure, "Heure de fin invalide (HH:mm)."),
    salle: z
      .string()
      .trim()
      .max(50)
      .optional()
      .nullable()
      .transform((v) => (v && v.length > 0 ? v : null)),
    statut: z.nativeEnum(StatutSeance),
    motifAnnulation: z
      .string()
      .trim()
      .max(250)
      .optional()
      .nullable()
      .transform((v) => (v && v.length > 0 ? v : null)),
  })
  .refine((v) => heureEnMinutes(v.heureFin) > heureEnMinutes(v.heureDebut), {
    path: ["heureFin"],
    message: "L'heure de fin doit être postérieure à l'heure de début.",
  })
  .superRefine((v, ctx) => {
    if (v.statut === StatutSeance.ANNULEE && !v.motifAnnulation) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["motifAnnulation"],
        message: "Le motif d'annulation est obligatoire lorsque la séance est annulée.",
      });
    }
  });

export const appelPresenceItemSchema = z
  .object({
    apprenantId: z.string().trim().min(1),
    statut: z.nativeEnum(StatutPresence),
    motif: z
      .string()
      .trim()
      .max(250)
      .optional()
      .nullable()
      .transform((v) => (v && v.length > 0 ? v : null)),
  })
  .superRefine((v, ctx) => {
    if (v.statut === StatutPresence.ABSENT_JUSTIFIE && !v.motif) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["motif"],
        message: "Un motif est obligatoire pour une absence justifiée.",
      });
    }
  });

export const enregistrerAppelSchema = z.object({
  seanceId: z.string().trim().min(1),
  presences: z.array(appelPresenceItemSchema),
});
