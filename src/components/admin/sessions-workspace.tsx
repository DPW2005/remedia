"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { LogOut, ShieldAlert, Unlock } from "lucide-react";
import { toast } from "sonner";
import { deverrouillerCompteAction, revoquerSessionAction } from "@/actions/admin";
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

export interface SessionActiveDto {
  id: string;
  identifiant: string;
  nomComplet: string;
  role: string;
  dateDebutFr: string;
  derniereActiviteFr: string;
  adresseIp: string;
  appareil: string;
  estCourante: boolean;
}

export interface CompteVerrouilleDto {
  id: string;
  identifiant: string;
  nomComplet: string;
  echecsConsecutifs: number;
  verrouilleJusquaFr: string | null;
}

export interface TentativeEchoueeDto {
  id: string;
  identifiantSaisi: string;
  dateHeureFr: string;
  adresseIp: string;
}

export function SessionsWorkspace({
  sessions,
  comptesVerrouilles,
  tentativesEchouees,
}: {
  sessions: SessionActiveDto[];
  comptesVerrouilles: CompteVerrouilleDto[];
  tentativesEchouees: TentativeEchoueeDto[];
}) {
  const router = useRouter();
  const [enCours, startTransition] = useTransition();

  function revoquer(sessionId: string) {
    startTransition(async () => {
      const res = await revoquerSessionAction(sessionId);
      if (!res.ok) {
        toast.error(res.erreur ?? "Révocation impossible.");
        return;
      }
      toast.success(res.message);
      router.refresh();
    });
  }

  function deverrouiller(utilisateurId: string) {
    startTransition(async () => {
      const res = await deverrouillerCompteAction(utilisateurId);
      if (!res.ok) {
        toast.error(res.erreur ?? "Déverrouillage impossible.");
        return;
      }
      toast.success(res.message);
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Sessions & Sécurité</h1>
        <p className="text-sm text-muted-foreground">
          Déconnexion forcée immédiate, déverrouillage des comptes et suivi des tentatives de
          connexion.
        </p>
      </div>

      {comptesVerrouilles.length > 0 && (
        <Card className="border-amber-300 bg-amber-50/40 dark:border-amber-800/70 dark:bg-amber-950/35">
          <CardHeader>
            <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300">
              <ShieldAlert className="h-5 w-5" />
              <CardTitle>Comptes verrouillés ou en échec ({comptesVerrouilles.length})</CardTitle>
            </div>
            <CardDescription>
              Débloquez un compte avant expiration du délai de verrouillage automatique.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {comptesVerrouilles.map((c) => (
              <div
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-card p-3"
              >
                <div>
                  <p className="font-medium">
                    {c.nomComplet} (@{c.identifiant})
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {c.echecsConsecutifs} échec(s) consécutif(s)
                    {c.verrouilleJusquaFr
                      ? ` · Verrouillé jusqu'au ${c.verrouilleJusquaFr}`
                      : ""}
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  disabled={enCours}
                  onClick={() => deverrouiller(c.id)}
                >
                  <Unlock className="h-4 w-4" />
                  Déverrouiller
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Sessions actives ({sessions.length})</CardTitle>
          <CardDescription>
            La révocation déconnecte l&apos;appareil dès sa prochaine action ou navigation.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Utilisateur</TableHead>
                <TableHead>Appareil</TableHead>
                <TableHead>Adresse IP</TableHead>
                <TableHead>Début</TableHead>
                <TableHead>Dernière activité</TableHead>
                <TableHead>Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sessions.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-20 text-center text-muted-foreground">
                    Aucune session active.
                  </TableCell>
                </TableRow>
              ) : (
                sessions.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <div>
                          <p className="font-medium">{s.nomComplet}</p>
                          <p className="text-xs text-muted-foreground">
                            @{s.identifiant} · {s.role}
                          </p>
                        </div>
                        {s.estCourante && <Badge variant="success">Session actuelle</Badge>}
                      </div>
                    </TableCell>
                    <TableCell className="text-xs">{s.appareil}</TableCell>
                    <TableCell className="font-mono text-xs">{s.adresseIp}</TableCell>
                    <TableCell className="text-xs">{s.dateDebutFr}</TableCell>
                    <TableCell className="text-xs">{s.derniereActiviteFr}</TableCell>
                    <TableCell>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={enCours}
                        onClick={() => revoquer(s.id)}
                        className="text-destructive hover:text-destructive"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        Révoquer
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Dernières tentatives de connexion échouées</CardTitle>
          <CardDescription>50 derniers échecs enregistrés</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date & Heure</TableHead>
                <TableHead>Identifiant saisi</TableHead>
                <TableHead>Adresse IP</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tentativesEchouees.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={3} className="h-16 text-center text-muted-foreground">
                    Aucun échec récent.
                  </TableCell>
                </TableRow>
              ) : (
                tentativesEchouees.map((t) => (
                  <TableRow key={t.id}>
                    <TableCell className="text-xs">{t.dateHeureFr}</TableCell>
                    <TableCell className="font-mono text-xs">{t.identifiantSaisi}</TableCell>
                    <TableCell className="font-mono text-xs">{t.adresseIp}</TableCell>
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
