import { AppShell } from "@/components/layout/app-shell";
import { getAnneeScolaireCourante, getAnneesScolaires } from "@/lib/annee-scolaire";
import { exigerUtilisateurPage } from "@/lib/auth-server";

export const dynamic = "force-dynamic";

export default async function ProtectedLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const utilisateur = await exigerUtilisateurPage();
  const [annees, anneeCourante] = await Promise.all([
    getAnneesScolaires(),
    getAnneeScolaireCourante(),
  ]);

  return (
    <AppShell
      utilisateur={{
        identifiant: utilisateur.identifiant,
        nom: utilisateur.nom,
        prenom: utilisateur.prenom,
        role: utilisateur.role,
      }}
      anneesScolaires={annees.map((a) => ({
        id: a.id,
        libelle: a.libelle,
        statut: a.statut,
      }))}
      anneeSelectionneeId={anneeCourante?.id ?? null}
    >
      {children}
    </AppShell>
  );
}
