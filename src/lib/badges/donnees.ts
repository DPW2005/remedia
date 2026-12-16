import { getParametres } from "@/lib/parametres";
import { classeVersLibelle, NON_SUPPRIME, prisma } from "@/lib/prisma";
import { formaterDate } from "@/lib/dates";
import type { ModeleBadgeConfig } from "./template";
import { mapperApprenantVersBadgeItem, type BadgeApprenantItem } from "./tri";

export async function chargerDonneesBadgesAnnee(anneeScolaireId: string, anneeLibelleDefaut: string): Promise<{
  apprenants: BadgeApprenantItem[];
  config: ModeleBadgeConfig;
}> {
  const [apprenantsRaw, parametres] = await Promise.all([
    prisma.apprenant.findMany({
      where: { ...NON_SUPPRIME, anneeScolaireId },
      orderBy: [{ id: "asc" }],
      include: {
        tuteur: {
          select: { telephone: true, deletedAt: true },
        },
      },
    }),
    getParametres(),
  ]);

  const apprenants: BadgeApprenantItem[] = apprenantsRaw.map((a) => {
    const tuteurActif = a.tuteur && !a.tuteur.deletedAt ? a.tuteur : null;
    return mapperApprenantVersBadgeItem({
      id: a.id,
      nom: a.nom,
      prenom: a.prenom,
      classeLibelle: classeVersLibelle(a.classe),
      specialite: a.specialite,
      matriculeScolaire: a.matriculeScolaire,
      etablissement: a.etablissement,
      tuteurTelephone: tuteurActif?.telephone ?? null,
      malade: a.malade,
      detailsMaladie: a.detailsMaladie,
      statut: a.statut,
      aBadge: a.aBadge,
      dateEnregistrementIso: a.dateEnregistrement.toISOString().slice(0, 10),
      dateEnregistrementFr: formaterDate(a.dateEnregistrement),
    });
  });

  const config: ModeleBadgeConfig = {
    largeurMm: parametres.badge_largeur_mm,
    hauteurMm: parametres.badge_hauteur_mm,
    ecartMm: parametres.badge_ecart_mm,
    reglementTexte: parametres.badge_reglement_texte,
    contacts: parametres.badge_contacts,
    signature: parametres.badge_signature,
    anneeLibelle: parametres.badge_annee_libelle.trim() || anneeLibelleDefaut,
    couleursNiveaux: {
      "3ème": parametres.badge_couleur_3eme,
      Première: parametres.badge_couleur_premiere,
      Terminale: parametres.badge_couleur_terminale,
    },
  };

  return { apprenants, config };
}
