import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { exigerPermissionServeur } from "@/lib/auth-server";
import { aPermission } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { formaterDateHeure } from "@/lib/dates";

export const metadata = {
  title: "Administration — Utilisateurs",
};

export default async function AdminUtilisateursPage() {
  const utilisateur = await exigerPermissionServeur("admin:utilisateurs:lire");
  const peutGerer = aPermission(utilisateur.role, "admin:utilisateurs:gerer");

  const utilisateurs = await prisma.utilisateur.findMany({
    orderBy: [{ role: "asc" }, { nom: "asc" }],
    select: {
      id: true,
      nom: true,
      prenom: true,
      identifiant: true,
      role: true,
      actif: true,
      derniereConnexion: true,
      verrouilleJusqua: true,
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Utilisateurs</h1>
          <p className="text-sm text-muted-foreground">
            {peutGerer
              ? "Gestion complète des comptes (l'interface d'édition sera complétée à l'étape Administration)."
              : "Consultation en lecture seule réservée au rôle Délégué."}
          </p>
        </div>
        <Badge variant={peutGerer ? "default" : "secondary"}>
          {peutGerer ? "Mode Administrateur" : "Lecture seule (Délégué)"}
        </Badge>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Comptes enregistrés ({utilisateurs.length})</CardTitle>
          <CardDescription>
            Contrôle d&apos;accès vérifié côté serveur via permissions.ts
          </CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b text-xs uppercase text-muted-foreground">
              <tr>
                <th className="py-2 pr-4">Nom & Prénom</th>
                <th className="py-2 pr-4">Identifiant</th>
                <th className="py-2 pr-4">Rôle</th>
                <th className="py-2 pr-4">Statut</th>
                <th className="py-2">Dernière connexion</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {utilisateurs.map((u) => (
                <tr key={u.id}>
                  <td className="py-2.5 pr-4 font-medium">
                    {u.nom} {u.prenom}
                  </td>
                  <td className="py-2.5 pr-4 text-muted-foreground">@{u.identifiant}</td>
                  <td className="py-2.5 pr-4">
                    <Badge variant="outline">{u.role}</Badge>
                  </td>
                  <td className="py-2.5 pr-4">
                    <Badge variant={u.actif ? "success" : "destructive"}>
                      {u.actif ? "Actif" : "Désactivé"}
                    </Badge>
                  </td>
                  <td className="py-2.5 text-muted-foreground">
                    {u.derniereConnexion ? formaterDateHeure(u.derniereConnexion) : "Jamais"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
