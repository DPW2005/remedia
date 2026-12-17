import { EmploiDuTempsWorkspace } from "@/components/seances/emploi-du-temps-workspace";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getAnneeScolaireCourante } from "@/lib/annee-scolaire";
import { exigerPermissionServeur } from "@/lib/auth-server";
import { chargerDonneesEmploiDuTemps } from "@/lib/services/emploi-du-temps-query.service";

export const metadata = {
  title: "Emploi du temps",
};

export default async function EmploiDuTempsPage() {
  await exigerPermissionServeur("metier:lire");
  const annee = await getAnneeScolaireCourante();

  if (!annee) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Aucune année scolaire configurée</CardTitle>
          <CardDescription>
            Un administrateur doit créer une année scolaire pour consulter l&apos;emploi du temps.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const { creneaux, couplesSupplementaires, enseignants, departements } =
    await chargerDonneesEmploiDuTemps(annee.id);

  return (
    <EmploiDuTempsWorkspace
      anneeLibelle={annee.libelle}
      creneaux={creneaux}
      couplesSupplementaires={couplesSupplementaires}
      enseignants={enseignants}
      departements={departements}
    />
  );
}
