import { AnomaliesWorkspace } from "@/components/admin/anomalies-workspace";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getAnneeScolaireCourante } from "@/lib/annee-scolaire";
import { exigerPermissionServeur } from "@/lib/auth-server";
import { chargerAnomaliesAnnee } from "@/lib/services/anomalies-query.service";

export const metadata = {
  title: "Administration — Anomalies",
};

export default async function AdminAnomaliesPage() {
  await exigerPermissionServeur("admin:anomalies:lire");
  const annee = await getAnneeScolaireCourante();

  if (!annee) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Aucune année scolaire configurée</CardTitle>
          <CardDescription>
            Définissez une année scolaire pour lancer la détection d&apos;anomalies.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const anomalies = await chargerAnomaliesAnnee(annee.id);

  return <AnomaliesWorkspace anomalies={anomalies} anneeLibelle={annee.libelle} />;
}
