import { Role, StatutAnneeScolaire } from "@prisma/client";
import { BadgesWorkspace } from "@/components/badges/badges-workspace";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getAnneeScolaireCourante } from "@/lib/annee-scolaire";
import { exigerPermissionServeur } from "@/lib/auth-server";
import { chargerDonneesBadgesAnnee } from "@/lib/badges/donnees";
import { lireLogoBadgeDataUrl } from "@/lib/badges/logo";
import { decoderEtatBadgesUrl } from "@/lib/badges/tri";
import { aPermission } from "@/lib/permissions";

export const metadata = {
  title: "Apprenants — Badges d'accès",
};

export default async function BadgesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await exigerPermissionServeur("metier:lire");
  const [annee, spObj] = await Promise.all([
    getAnneeScolaireCourante(),
    searchParams,
  ]);

  if (!annee) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Aucune année scolaire configurée</CardTitle>
          <CardDescription>
            Un administrateur doit créer une année scolaire avant de gérer les badges.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(spObj)) {
    if (typeof v === "string") sp.set(k, v);
    else if (Array.isArray(v) && v[0]) sp.set(k, v[0]);
  }

  const { apprenants, config } = await chargerDonneesBadgesAnnee(annee.id, annee.libelle);
  const { filtres, tri } = decoderEtatBadgesUrl(sp);
  const logoDataUrl = lireLogoBadgeDataUrl();

  return (
    <BadgesWorkspace
      apprenants={apprenants}
      config={config}
      logoDataUrl={logoDataUrl}
      anneeLibelle={annee.libelle}
      anneeCloturee={annee.statut === StatutAnneeScolaire.CLOTUREE}
      estAdmin={user.role === Role.ADMIN}
      peutEcrire={aPermission(user.role, "metier:ecrire")}
      peutExporter={aPermission(user.role, "metier:exporter")}
      etatInitialFiltres={filtres}
      etatInitialTri={tri}
    />
  );
}
