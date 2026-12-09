import { RapportsWorkspace } from "@/components/admin/rapports-workspace";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getAnneeScolaireCourante } from "@/lib/annee-scolaire";
import { exigerPermissionServeur } from "@/lib/auth-server";
import { genererDonneesRapport } from "@/lib/services/rapport.service";
import { formatDateIsoUtc } from "@/lib/services/seances.service";

export const metadata = {
  title: "Administration — Rapports périodiques",
};

export default async function AdminRapportsPage({
  searchParams,
}: {
  searchParams: Promise<{ dateDebut?: string; dateFin?: string; label?: string }>;
}) {
  await exigerPermissionServeur("admin:rapports:generer");
  const annee = await getAnneeScolaireCourante();

  if (!annee) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Aucune année scolaire configurée</CardTitle>
          <CardDescription>
            Définissez une année scolaire pour générer des rapports.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const sp = await searchParams;
  const anneeDebutIso = formatDateIsoUtc(annee.dateDebut);
  const anneeFinIso = formatDateIsoUtc(annee.dateFin);
  const dateDebutIso =
    sp.dateDebut && /^\d{4}-\d{2}-\d{2}$/.test(sp.dateDebut) ? sp.dateDebut : anneeDebutIso;
  const dateFinIso =
    sp.dateFin && /^\d{4}-\d{2}-\d{2}$/.test(sp.dateFin) ? sp.dateFin : anneeFinIso;
  const labelPeriode = sp.label?.trim() || "Bilan périodique";

  const aujourdHuiIso = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Douala",
  }).format(new Date());

  const rapport = await genererDonneesRapport({
    anneeScolaireId: annee.id,
    dateDebutIso,
    dateFinIso,
    periodeLabel: labelPeriode,
  });

  if (!rapport) return null;

  return (
    <RapportsWorkspace
      rapport={rapport}
      dateDebutIso={dateDebutIso}
      dateFinIso={dateFinIso}
      labelPeriode={labelPeriode}
      anneeDebutIso={anneeDebutIso}
      anneeFinIso={anneeFinIso}
      aujourdHuiIso={aujourdHuiIso}
    />
  );
}
