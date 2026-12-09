import { ImportWorkspace } from "@/components/admin/import-workspace";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getAnneeScolaireCourante } from "@/lib/annee-scolaire";
import { exigerPermissionServeur } from "@/lib/auth-server";

export const metadata = {
  title: "Administration — Import en masse",
};

export default async function AdminImportPage() {
  await exigerPermissionServeur("admin:import:executer");
  const annee = await getAnneeScolaireCourante();

  if (!annee) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Aucune année scolaire configurée</CardTitle>
          <CardDescription>
            Définissez une année scolaire avant d&apos;importer des données.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return <ImportWorkspace anneeLibelle={annee.libelle} />;
}
