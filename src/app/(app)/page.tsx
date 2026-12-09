import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { APP_IDENTITY, CLASSES_LISTE, CLASSES_PRIORITAIRES } from "@/lib/constants";
import { formaterDate } from "@/lib/dates";

export default function HomePage() {
  const aujourdHui = formaterDate(new Date());

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Tableau de bord — {APP_IDENTITY.nom}
          </h1>
          <p className="text-sm text-muted-foreground">
            {APP_IDENTITY.sousTitre} ({APP_IDENTITY.signature})
          </p>
        </div>
        <Badge variant="secondary" className="w-fit">
          Aujourd&apos;hui : {aujourdHui} ({APP_IDENTITY.fuseauHoraire})
        </Badge>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader>
            <CardDescription>Socle applicatif</CardDescription>
            <CardTitle>Étape 0 opérationnelle</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Interface responsive (360 / 768 / 1280 px), thème CRECK et polices locales hors ligne.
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
            <CardDescription>Base de données</CardDescription>
            <CardTitle>En attente (Étape 1)</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Le schéma Prisma complet et les données de test seront ajoutés à la prochaine étape.
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardDescription>Authentification</CardDescription>
            <CardTitle>En attente (Étape 2)</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Auth.js v5, sessions révocables en base et rôles ADMIN / DELEGUE / UTILISATEUR.
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
