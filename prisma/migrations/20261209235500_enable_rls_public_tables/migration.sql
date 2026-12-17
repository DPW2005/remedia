-- Activation de Row Level Security (RLS) sans politique sur toutes les tables du schéma public
-- Objectif Supabase : bloquer tout accès par défaut via l'API REST/PostgREST (rôles anon et authenticated),
-- tout en conservant l'accès complet pour Prisma via le rôle propriétaire postgres.

ALTER TABLE "public"."Utilisateur" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."Session" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."TentativeConnexion" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."Log" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."AnneeScolaire" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."Parametre" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."CompteurCode" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."Departement" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."Enseignant" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."Matiere" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."CoursPlanifie" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."CreneauHoraire" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."Seance" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."Tuteur" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."Apprenant" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."HistoriqueApprenant" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."Presence" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."Examen" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."Evaluation" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."Note" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."Sauvegarde" ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS "public"."_prisma_migrations" ENABLE ROW LEVEL SECURITY;
