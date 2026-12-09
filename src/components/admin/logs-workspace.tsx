"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { purgerLogsAction } from "@/actions/admin";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export interface LogAdminDto {
  id: string;
  dateFr: string;
  heureFr: string;
  utilisateurLabel: string;
  message: string;
  api: string;
}

export function LogsWorkspace({
  logs,
  utilisateurs,
  limiteActuelle,
  utilisateurFiltre,
  rechercheInitiale,
  dateDebutInitiale,
  dateFinInitiale,
  estAdmin,
  conservationJours,
}: {
  logs: LogAdminDto[];
  utilisateurs: Array<{ id: string; label: string }>;
  limiteActuelle: number;
  utilisateurFiltre: string;
  rechercheInitiale: string;
  dateDebutInitiale: string;
  dateFinInitiale: string;
  estAdmin: boolean;
  conservationJours: number;
}) {
  const router = useRouter();
  const [enCours, startTransition] = useTransition();
  const [limite, setLimite] = useState(String(limiteActuelle));
  const [uid, setUid] = useState(utilisateurFiltre);
  const [q, setQ] = useState(rechercheInitiale);
  const [du, setDu] = useState(dateDebutInitiale);
  const [au, setAu] = useState(dateFinInitiale);

  function appliquerFiltres(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    params.set("limite", limite);
    if (uid !== "TOUS") params.set("utilisateurId", uid);
    if (q.trim()) params.set("q", q.trim());
    if (du) params.set("du", du);
    if (au) params.set("au", au);
    router.push(`/admin/logs?${params.toString()}`);
  }

  function purger() {
    startTransition(async () => {
      const res = await purgerLogsAction();
      if (!res.ok) {
        toast.error(res.erreur ?? "Purge impossible.");
        return;
      }
      toast.success(res.message);
      router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Journaux d&apos;activité (Logs)</h1>
          <p className="text-sm text-muted-foreground">
            Traçabilité des actions et connexions (conservation : {conservationJours} jours, sans
            données sensibles).
          </p>
        </div>
        {estAdmin && (
          <Button type="button" variant="outline" disabled={enCours} onClick={purger}>
            <Trash2 className="h-4 w-4" />
            Purger les logs &gt; {conservationJours} j
          </Button>
        )}
      </div>

      <form
        onSubmit={appliquerFiltres}
        className="grid gap-3 rounded-lg border bg-card p-4 sm:grid-cols-2 lg:grid-cols-6"
      >
        <Input
          placeholder="Rechercher un message ou API..."
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="lg:col-span-2"
        />
        <select
          aria-label="Filtrer par utilisateur"
          value={uid}
          onChange={(e) => setUid(e.target.value)}
          className="h-10 rounded-md border border-input bg-card px-3 text-sm"
        >
          <option value="TOUS">Tous les utilisateurs</option>
          {utilisateurs.map((u) => (
            <option key={u.id} value={u.id}>
              {u.label}
            </option>
          ))}
        </select>
        <Input
          aria-label="Date de début"
          type="date"
          value={du}
          onChange={(e) => setDu(e.target.value)}
        />
        <Input
          aria-label="Date de fin"
          type="date"
          value={au}
          onChange={(e) => setAu(e.target.value)}
        />
        <div className="flex gap-2">
          <select
            aria-label="Nombre de lignes"
            value={limite}
            onChange={(e) => setLimite(e.target.value)}
            className="h-10 rounded-md border border-input bg-card px-2 text-sm"
          >
            <option value="100">100 lignes</option>
            <option value="200">200 lignes</option>
          </select>
          <Button type="submit" className="flex-1">
            Filtrer
          </Button>
        </div>
      </form>

      <Card>
        <CardHeader>
          <CardTitle>Entrées affichées ({logs.length})</CardTitle>
          <CardDescription>Classées de la plus récente à la plus ancienne</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>ID</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Heure</TableHead>
                <TableHead>Utilisateur</TableHead>
                <TableHead>Message</TableHead>
                <TableHead>API</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {logs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-20 text-center text-muted-foreground">
                    Aucune entrée correspondante.
                  </TableCell>
                </TableRow>
              ) : (
                logs.map((l) => (
                  <TableRow key={l.id}>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {l.id.slice(-8)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs">{l.dateFr}</TableCell>
                    <TableCell className="whitespace-nowrap font-mono text-xs">
                      {l.heureFr}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs font-medium">
                      {l.utilisateurLabel}
                    </TableCell>
                    <TableCell className="text-sm">{l.message}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="font-mono text-[11px]">
                        {l.api}
                      </Badge>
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
