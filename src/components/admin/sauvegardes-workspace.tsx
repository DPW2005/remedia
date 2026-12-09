"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  EtatSauvegardeLocal,
  EtatSyncDrive,
  TypeSauvegarde,
} from "@prisma/client";
import {
  AlertTriangle,
  DatabaseBackup,
  Download,
  HardDriveDownload,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import {
  creerSauvegardeAction,
  restaurerSauvegardeAction,
} from "@/actions/sauvegardes";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export interface SauvegardeDto {
  id: string;
  dateHeureFr: string;
  nomFichier: string;
  tailleKo: number;
  type: TypeSauvegarde;
  etatLocal: EtatSauvegardeLocal;
  etatDrive: EtatSyncDrive;
  message: string | null;
}

export function SauvegardesWorkspace({
  sauvegardes,
  peutGerer,
  estVercel,
}: {
  sauvegardes: SauvegardeDto[];
  peutGerer: boolean;
  estVercel: boolean;
}) {
  const router = useRouter();
  const [enCours, startTransition] = useTransition();
  const [cibleRestauration, setCibleRestauration] = useState<SauvegardeDto | null>(null);
  const [motConfirmation, setMotConfirmation] = useState("");
  const [etape2, setEtape2] = useState(false);

  const derniere = sauvegardes[0] ?? null;

  function lancerSauvegarde() {
    startTransition(async () => {
      const res = await creerSauvegardeAction();
      if (!res.ok) {
        toast.error(res.erreur ?? "Sauvegarde impossible.");
        return;
      }
      toast.success(res.message);
      router.refresh();
    });
  }

  function confirmerRestauration(e: React.FormEvent) {
    e.preventDefault();
    if (!cibleRestauration) return;
    startTransition(async () => {
      const res = await restaurerSauvegardeAction({
        sauvegardeId: cibleRestauration.id,
        motConfirmation,
      });
      if (!res.ok) {
        toast.error(res.erreur ?? "Restauration impossible.");
        return;
      }
      toast.success(res.message);
      setCibleRestauration(null);
      setMotConfirmation("");
      setEtape2(false);
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Sauvegardes & Restauration</h1>
          <p className="text-sm text-muted-foreground">
            {peutGerer
              ? "Sauvegardes PostgreSQL (pg_dump) et synchronisation Google Drive (rclone)."
              : "État de la dernière sauvegarde (consultation Délégué)."}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {!estVercel && (
            <Button asChild variant="outline" size="sm">
              <a href="/api/certificat">
                <ShieldCheck className="h-4 w-4" />
                Certificat racine HTTPS
              </a>
            </Button>
          )}
          {peutGerer && !estVercel && (
            <Button type="button" disabled={enCours} onClick={lancerSauvegarde}>
              <DatabaseBackup className="h-4 w-4" />
              {enCours ? "Sauvegarde en cours..." : "Sauvegarder maintenant"}
            </Button>
          )}
        </div>
      </div>

      {estVercel && (
        <div className="flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            <strong>Environnement test Vercel détecté :</strong> les sauvegardes locales sur disque
            (<code>pg_dump</code>) et la synchronisation Google Drive (<code>rclone</code>) sont
            désactivées sur Vercel. Utilisez les sauvegardes automatiques de votre hébergeur
            PostgreSQL (Neon ou Supabase).
          </p>
        </div>
      )}

      {/* Résumé de la dernière sauvegarde */}
      <Card>
        <CardHeader>
          <CardTitle>État de la dernière sauvegarde</CardTitle>
          <CardDescription>
            {derniere
              ? `${derniere.nomFichier} — ${derniere.dateHeureFr}`
              : "Aucune sauvegarde enregistrée."}
          </CardDescription>
        </CardHeader>
        {derniere && (
          <CardContent className="flex flex-wrap items-center gap-2 text-xs">
            <Badge variant={derniere.etatLocal === "OK" ? "success" : "destructive"}>
              Local : {derniere.etatLocal}
            </Badge>
            <Badge
              variant={
                derniere.etatDrive === "SYNCHRONISEE"
                  ? "success"
                  : derniere.etatDrive === "EN_ATTENTE"
                    ? "warning"
                    : "destructive"
              }
            >
              Drive : {derniere.etatDrive}
            </Badge>
            <Badge variant="outline">{derniere.tailleKo} Ko</Badge>
            {derniere.message && (
              <span className="text-muted-foreground">{derniere.message}</span>
            )}
          </CardContent>
        )}
      </Card>

      {peutGerer && (
        <Card>
          <CardHeader>
            <CardTitle>Historique des sauvegardes ({sauvegardes.length})</CardTitle>
            <CardDescription>
              Une sauvegarde automatique de sécurité est créée avant toute restauration.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date & Heure</TableHead>
                  <TableHead>Fichier</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Taille</TableHead>
                  <TableHead>Local</TableHead>
                  <TableHead>Drive</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sauvegardes.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="h-20 text-center text-muted-foreground">
                      Aucune sauvegarde enregistrée.
                    </TableCell>
                  </TableRow>
                ) : (
                  sauvegardes.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell className="whitespace-nowrap text-xs">
                        {s.dateHeureFr}
                      </TableCell>
                      <TableCell className="font-mono text-xs">{s.nomFichier}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{s.type}</Badge>
                      </TableCell>
                      <TableCell className="text-xs">{s.tailleKo} Ko</TableCell>
                      <TableCell>
                        <Badge variant={s.etatLocal === "OK" ? "success" : "destructive"}>
                          {s.etatLocal}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            s.etatDrive === "SYNCHRONISEE"
                              ? "success"
                              : s.etatDrive === "EN_ATTENTE"
                                ? "warning"
                                : "destructive"
                          }
                        >
                          {s.etatDrive}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {!estVercel && s.etatLocal === "OK" ? (
                          <div className="flex items-center gap-1">
                            <Button
                              asChild
                              size="sm"
                              variant="outline"
                              title="Télécharger le dump"
                            >
                              <a href={`/api/backups/${s.id}/download`}>
                                <Download className="h-3.5 w-3.5" />
                              </a>
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="text-destructive hover:text-destructive"
                              onClick={() => {
                                setCibleRestauration(s);
                                setMotConfirmation("");
                                setEtape2(false);
                              }}
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              Restaurer
                            </Button>
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Modal double confirmation de restauration */}
      <Dialog
        open={Boolean(cibleRestauration)}
        onOpenChange={(o) => !o && setCibleRestauration(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <HardDriveDownload className="h-5 w-5" />
              Restaurer la base de données
            </DialogTitle>
            <DialogDescription>
              Fichier sélectionné : <code>{cibleRestauration?.nomFichier}</code>. Toutes les
              modifications postérieures à cette sauvegarde seront remplacées (une sauvegarde
              automatique de sécurité sera créée juste avant).
            </DialogDescription>
          </DialogHeader>

          {!etape2 ? (
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCibleRestauration(null)}
              >
                Annuler
              </Button>
              <Button type="button" variant="destructive" onClick={() => setEtape2(true)}>
                Je comprends, continuer (1/2)
              </Button>
            </DialogFooter>
          ) : (
            <form onSubmit={confirmerRestauration} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="confirm-restore">
                  Confirmation finale (2/2) : saisissez <strong>RESTAURER</strong>
                </Label>
                <Input
                  id="confirm-restore"
                  value={motConfirmation}
                  onChange={(e) => setMotConfirmation(e.target.value)}
                  placeholder="RESTAURER"
                  required
                />
              </div>
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCibleRestauration(null)}
                >
                  Annuler
                </Button>
                <Button
                  type="submit"
                  variant="destructive"
                  disabled={enCours || motConfirmation.trim().toUpperCase() !== "RESTAURER"}
                >
                  {enCours ? "Restauration..." : "Restaurer maintenant"}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
