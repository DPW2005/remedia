import { DashboardWorkspace } from "@/components/dashboard/dashboard-workspace";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getAnneeScolaireCourante } from "@/lib/annee-scolaire";
import { exigerUtilisateurPage } from "@/lib/auth-server";
import { chargerDonneesDashboard } from "@/lib/services/dashboard-query.service";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Tableau de bord",
};

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ debut?: string; fin?: string }>;
}) {
  const utilisateur = await exigerUtilisateurPage();
  const annee = await getAnneeScolaireCourante();

  if (!annee) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Aucune année scolaire configurée</CardTitle>
          <CardDescription>
            Un administrateur doit créer une année scolaire pour afficher les statistiques.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const sp = await searchParams;
  const data = await chargerDonneesDashboard({
    anneeScolaireId: annee.id,
    periodeDebutIso: sp.debut,
    periodeFinIso: sp.fin,
  });

  if (!data) {
    return null;
  }

  return <DashboardWorkspace data={data} prenomUtilisateur={utilisateur.prenom} />;
}
