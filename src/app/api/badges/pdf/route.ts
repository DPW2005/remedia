import { NextRequest, NextResponse } from "next/server";
import { StatutApprenant } from "@prisma/client";
import { z } from "zod";
import { getAnneeScolaireCourante } from "@/lib/annee-scolaire";
import { enregistrerLog } from "@/lib/audit";
import { exigerPermissionServeur } from "@/lib/auth-server";
import { chargerDonneesBadgesAnnee } from "@/lib/badges/donnees";
import { genererPdfBadgesDuplex } from "@/lib/badges/pdf";
import {
  CHAMPS_TRI_BADGE_VALIDES,
  filtrerApprenantsBadges,
  formaterResumeTriBadges,
  trierApprenantsBadges,
  type ChampTriBadge,
  type FiltresBadges,
} from "@/lib/badges/tri";
import { CLASSES_SOCLES, type ClasseSocleNom } from "@/lib/constants";

const requetePdfSchema = z.object({
  filtres: z.object({
    niveau: z.enum(["TOUS", "3ème", "Première", "Terminale"]).default("TOUS"),
    classe: z
      .union([z.literal("TOUTES"), z.enum(CLASSES_SOCLES)])
      .default("TOUTES"),
    specialite: z.string().default("TOUTES"),
    statutBadge: z.enum(["SANS", "AVEC", "TOUS"]).default("SANS"),
    statutEleve: z
      .enum(["ACTIF_DEFAUT", "TOUS", "ACTIF", "SUSPENDU", "EXCLU"])
      .default("ACTIF_DEFAUT"),
    recherche: z.string().default(""),
  }),
  tri: z
    .array(
      z.object({
        champ: z.enum(CHAMPS_TRI_BADGE_VALIDES as [ChampTriBadge, ...ChampTriBadge[]]),
        sens: z.enum(["asc", "desc"]),
      }),
    )
    .default([
      { champ: "nom", sens: "asc" },
      { champ: "prenom", sens: "asc" },
    ]),
  toutSelectionner: z.boolean().default(false),
  selectedIds: z.array(z.string().trim().min(1)).max(2000).default([]),
  couleursNiveaux: z
    .object({
      "3ème": z.string().regex(/^#[0-9A-Fa-f]{6}$/),
      Première: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
      Terminale: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
    })
    .optional(),
});

export async function POST(req: NextRequest) {
  let user;
  try {
    user = await exigerPermissionServeur("metier:exporter");
  } catch {
    return NextResponse.json({ erreur: "Accès refusé" }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const parsed = requetePdfSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { erreur: parsed.error.issues[0]?.message ?? "Paramètres d'export invalides." },
      { status: 400 },
    );
  }

  const annee = await getAnneeScolaireCourante();
  if (!annee) {
    return NextResponse.json({ erreur: "Aucune année scolaire active" }, { status: 400 });
  }

  const { apprenants, config } = await chargerDonneesBadgesAnnee(annee.id, annee.libelle);

  const filtres: FiltresBadges = {
    niveau: parsed.data.filtres.niveau,
    classe: parsed.data.filtres.classe as "TOUTES" | ClasseSocleNom,
    specialite: parsed.data.filtres.specialite,
    statutBadge: parsed.data.filtres.statutBadge,
    statutEleve: parsed.data.filtres.statutEleve as "ACTIF_DEFAUT" | "TOUS" | StatutApprenant,
    recherche: parsed.data.filtres.recherche,
  };

  // Recalcul côté serveur avec la fonction partagée pour garantir l'ordre exact Liste = Aperçu = PDF
  const filtresAppliques = filtrerApprenantsBadges(apprenants, filtres);
  const tries = trierApprenantsBadges(filtresAppliques, parsed.data.tri);

  const selectionFinale = parsed.data.toutSelectionner
    ? tries
    : (() => {
        const setIds = new Set(parsed.data.selectedIds);
        return tries.filter((a) => setIds.has(a.id));
      })();

  if (selectionFinale.length === 0) {
    return NextResponse.json(
      { erreur: "Aucun apprenant correspondant à la sélection." },
      { status: 400 },
    );
  }

  const configEffectif = parsed.data.couleursNiveaux
    ? { ...config, couleursNiveaux: parsed.data.couleursNiveaux }
    : config;

  const pdfBuffer = await genererPdfBadgesDuplex({
    apprenants: selectionFinale,
    config: configEffectif,
  });

  // Journalisation sans aucune donnée médicale
  await enregistrerLog({
    utilisateurId: user.id,
    message: `Génération PDF badges (${selectionFinale.length} badge(s), mode Recto et verso, tri : ${formaterResumeTriBadges(parsed.data.tri)})`,
    api: "POST /api/badges/pdf",
  });

  return new NextResponse(new Uint8Array(pdfBuffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="remedia_badges_recto_verso_${annee.libelle}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
