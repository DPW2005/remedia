import { StatutAnneeScolaire } from "@prisma/client";
import { AppShell } from "@/components/layout/app-shell";
import { exigerUtilisateurPage } from "@/lib/auth-server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function ProtectedLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const utilisateur = await exigerUtilisateurPage();

  const anneeActive = await prisma.anneeScolaire.findFirst({
    where: { statut: StatutAnneeScolaire.EN_COURS },
    select: { libelle: true },
  });

  return (
    <AppShell
      utilisateur={{
        identifiant: utilisateur.identifiant,
        nom: utilisateur.nom,
        prenom: utilisateur.prenom,
        role: utilisateur.role,
      }}
      anneeEnCours={anneeActive?.libelle ?? null}
    >
      {children}
    </AppShell>
  );
}
