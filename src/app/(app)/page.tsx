import { StatutApprenant } from "@prisma/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { exigerUtilisateurPage } from "@/lib/auth-server";
import { APP_IDENTITY, CLASSES_LISTE, CLASSES_PRIORITAIRES } from "@/lib/constants";
import { formaterDate } from "@/lib/dates";
import { NON_SUPPRIME, prisma } from "@/lib/prisma";

export default async function HomePage() {
  const utilisateur = await exigerUtilisateurPage();
  const aujourdHui = formaterDate(new Date());

  const [nbApprenantsActifs, nbSeances] = await Promise.all([
    prisma.apprenant.count({
      where: { ...NON_SUPPRIME, statut: StatutApprenant.ACTIF },
    }),
    prisma.seance.count({
      where: { ...NON_SUPPRIME },
    }),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Tableau de bord — {APP_IDENTITY.nom}
          </h1>
          <p className="text-sm text-muted-foreground">
            Bienvenue, {utilisateur.prenom} {utilisateur.nom} · {APP_IDENTITY.sousTitre}
          </p>
        </div>
        <Badge variant="secondary" className="w-fit">
          Aujourd&apos;hui : {aujourdHui} ({APP_IDENTITY.fuseauHoraire})
        </Badge>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader>
            <CardDescription>Authentification & Rôles</CardDescription>
            <CardTitle>Étape 2 opérationnelle</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Session révocable en base active pour @{utilisateur.identifiant} ({utilisateur.role}).
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardDescription>Apprenants actifs (seed)</CardDescription>
            <CardTitle>{nbApprenantsActifs} apprenants</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            {nbSeances} séances enregistrées en base PostgreSQL.
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardDescription>Classes gérées</CardDescription>
            <CardTitle>{CLASSES_LISTE.length} classes configurées</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-1.5">
            {CLASSES_PRIORITAIRES.map((classe) => (
              <Badge key={classe} variant="outline">
                {classe}
              </Badge>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardDescription>Prochaine étape</CardDescription>
            <CardTitle>Référentiel pédagogique</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Départements, enseignants, matières, cours et créneaux horaires (Étape 3).
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
