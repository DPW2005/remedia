import { z } from "zod";

const regexDate = /^\d{4}-\d{2}-\d{2}$/;

export const examenSchema = z
  .object({
    id: z.string().optional(),
    nom: z.string().trim().min(2, "Le nom de l'examen est requis.").max(100),
    dateDebut: z.string().trim().regex(regexDate, "Date de début invalide (AAAA-MM-JJ)."),
    dateFin: z.string().trim().regex(regexDate, "Date de fin invalide (AAAA-MM-JJ)."),
    anneeScolaireId: z.string().trim().min(1, "L'année scolaire est requise."),
  })
  .refine((v) => v.dateFin >= v.dateDebut, {
    path: ["dateFin"],
    message: "La date de fin doit être postérieure ou égale à la date de début.",
  });

export const evaluationSchema = z.object({
  examenId: z.string().trim().min(1, "Examen requis."),
  coursPlanifieId: z.string().trim().min(1, "Cours requis."),
});

export const noteItemSchema = z.object({
  apprenantId: z.string().trim().min(1),
  valeur: z
    .union([z.number(), z.string(), z.null(), z.undefined()])
    .transform((val) => {
      if (val === null || val === undefined || val === "") return null;
      const n = typeof val === "number" ? val : Number(String(val).replace(",", ".").trim());
      return n;
    })
    .refine((n) => n === null || (Number.isFinite(n) && n >= 0 && n <= 20), {
      message: "Chaque note doit être comprise entre 0 et 20 (ou vide si manquante).",
    })
    .transform((n) => (n === null ? null : Math.round(n * 100) / 100)),
});

export const enregistrerNotesSchema = z.object({
  evaluationId: z.string().trim().min(1),
  notes: z.array(noteItemSchema),
});
