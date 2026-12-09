"use client";

import Link from "next/link";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { AppelEnRetard } from "@/lib/services/activite.service";

export interface ActiviteJourDto {
  dateFr: string;
  operations: number;
}

export interface ActiviteUtilisateurDto {
  identifiant: string;
  nomComplet: string;
  role: string;
  operations30j: number;
  derniereActiviteFr: string | null;
  dernierMessage: string | null;
}

export function ActiviteWorkspace({
  parJour,
  parUtilisateur,
  retardsAppel,
  delaiRetardHeures,
}: {
  parJour: ActiviteJourDto[];
  parUtilisateur: ActiviteUtilisateurDto[];
  retardsAppel: AppelEnRetard[];
  delaiRetardHeures: number;
}) {
  const totalOperations30j = parUtilisateur.reduce((a, u) => a + u.operations30j, 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Statistiques d&apos;activité</h1>
        <p className="text-sm text-muted-foreground">
          Opérations sur les 30 derniers jours et suivi des saisies d&apos;appel en retard (&gt;{" "}
          {delaiRetardHeures} h).
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Opérations (30 jours)</CardDescription>
            <CardTitle className="text-2xl">{totalOperations30j}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Utilisateurs actifs (30 j)</CardDescription>
            <CardTitle className="text-2xl">
              {parUtilisateur.filter((u) => u.operations30j > 0).length} / {parUtilisateur.length}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Appels en retard (&gt; {delaiRetardHeures} h)</CardDescription>
            <CardTitle className={retardsAppel.length > 0 ? "text-2xl text-destructive" : "text-2xl"}>
              {retardsAppel.length}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Nombre d&apos;opérations par jour</CardTitle>
          <CardDescription>Journal d&apos;audit sur les 14 derniers jours d&apos;activité</CardDescription>
        </CardHeader>
        <CardContent className="h-60 w-full min-w-0">
          {parJour.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aucune activité enregistrée.</p>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={parJour}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                <XAxis dataKey="dateFr" tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--color-popover)",
                    borderColor: "var(--color-border)",
                    color: "var(--color-popover-foreground)",
                    borderRadius: "0.5rem",
                  }}
                />
                <Bar
                  dataKey="operations"
                  name="Opérations"
                  fill="var(--color-primary)"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Activité par utilisateur</CardTitle>
          <CardDescription>Nombre d&apos;opérations (30 j) et dernière action connue</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Utilisateur</TableHead>
                <TableHead>Rôle</TableHead>
                <TableHead>Opérations (30 j)</TableHead>
                <TableHead>Dernière activité</TableHead>
                <TableHead>Dernière action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {parUtilisateur.map((u) => (
                <TableRow key={u.identifiant}>
                  <TableCell>
                    <p className="font-medium">{u.nomComplet}</p>
                    <p className="text-xs text-muted-foreground">@{u.identifiant}</p>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">{u.role}</Badge>
                  </TableCell>
                  <TableCell className="font-semibold">{u.operations30j}</TableCell>
                  <TableCell className="text-xs">{u.derniereActiviteFr ?? "—"}</TableCell>
                  <TableCell className="max-w-xs truncate text-xs text-muted-foreground">
                    {u.dernierMessage ?? "—"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Saisies de présences en retard (&gt; {delaiRetardHeures} h)</CardTitle>
          <CardDescription>
            Séances passées sans aucun appel enregistré au-delà du délai paramétré
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date & Fin</TableHead>
                <TableHead>Cours</TableHead>
                <TableHead>Enseignant</TableHead>
                <TableHead>Retard</TableHead>
                <TableHead>Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {retardsAppel.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-16 text-center text-muted-foreground">
                    Aucun retard d&apos;appel détecté.
                  </TableCell>
                </TableRow>
              ) : (
                retardsAppel.map((r) => (
                  <TableRow key={r.seanceId}>
                    <TableCell className="text-xs">
                      {r.dateFr} (fin {r.heureFin})
                    </TableCell>
                    <TableCell className="font-medium">
                      {r.matiereNom} ({r.classe})
                    </TableCell>
                    <TableCell className="text-xs">{r.enseignantNomComplet}</TableCell>
                    <TableCell>
                      <Badge variant="destructive">{r.retardHeures} h</Badge>
                    </TableCell>
                    <TableCell>
                      <Button asChild size="sm" variant="outline">
                        <Link href={`/appel/${r.seanceId}`}>Faire l&apos;appel</Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
