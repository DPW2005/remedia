import { ActiviteWorkspace } from "@/components/admin/activite-workspace";
import { getAnneeScolaireCourante } from "@/lib/annee-scolaire";
import { exigerPermissionServeur } from "@/lib/auth-server";
import { getParametres } from "@/lib/parametres";
import { chargerStatistiquesActivite } from "@/lib/services/activite.service";

export const metadata = {
  title: "Administration — Statistiques d'activité",
};

export default async function AdminActivitePage() {
  await exigerPermissionServeur("admin:activite:lire");

  const [parametres, annee] = await Promise.all([
    getParametres(),
    getAnneeScolaireCourante(),
  ]);

  const { parJour, parUtilisateur, retardsAppel, synthese } = await chargerStatistiquesActivite({
    anneeScolaireId: annee?.id ?? null,
    delaiRetardHeures: parametres.delai_retard_appel_heures,
  });

  return (
    <ActiviteWorkspace
      anneeLibelle={annee?.libelle ?? null}
      parJour={parJour}
      parUtilisateur={parUtilisateur}
      retardsAppel={retardsAppel}
      synthese={synthese}
      delaiRetardHeures={parametres.delai_retard_appel_heures}
    />
  );
}
