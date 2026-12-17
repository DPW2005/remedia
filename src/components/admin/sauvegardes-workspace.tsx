"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  EtatSauvegardeLocal,
  EtatSyncDrive,
  TypeSauvegarde,
} from "@prisma/client";
import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  CloudOff,
  DatabaseBackup,
  Download,
  HardDriveDownload,
  Link2,
  RefreshCw,
  RotateCcw,
  Settings,
  Unlink,
} from "lucide-react";
import { toast } from "sonner";
import {
  creerSauvegardeAction,
  deconnecterDriveAction,
  restaurerSauvegardeAction,
  synchroniserSauvegardesDriveAction,
  testerConnexionDriveAction,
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

export interface DriveConfigClient {
  actif: boolean;
  clientConfigure: boolean;
  lie: boolean;
  autorisationComplete: boolean;
  compteEmail: string | null;
  dossierNom: string;
  dossierId: string | null;
  callbackUri: string;
  rcloneActif: boolean;
  rcloneRemote: string | null;
}

export function SauvegardesWorkspace({
  sauvegardes,
  peutGerer,
  estVercel,
  driveConfig,
  driveRetour,
}: {
  sauvegardes: SauvegardeDto[];
  peutGerer: boolean;
  estVercel: boolean;
  driveConfig: DriveConfigClient;
  driveRetour: { statut: string; email: string | null; message: string | null } | null;
}) {
  const router = useRouter();
  const [enCours, startTransition] = useTransition();
  const [cibleRestauration, setCibleRestauration] = useState<SauvegardeDto | null>(null);
  const [motConfirmation, setMotConfirmation] = useState("");
  const [etape2, setEtape2] = useState(false);

  useEffect(() => {
    if (!driveRetour) return;
    if (driveRetour.statut === "linked") {
      toast.success(
        driveRetour.email
          ? `Google Drive lié avec succès (${driveRetour.email}).`
          : "Google Drive lié avec succès.",
      );
      router.replace("/admin/sauvegardes");
    } else if (driveRetour.statut === "error") {
      toast.error(driveRetour.message ?? "Impossible de lier Google Drive.");
      router.replace("/admin/sauvegardes");
    }
  }, [driveRetour, router]);

  const derniere = sauvegardes[0] ?? null;
  const nbEnAttente = sauvegardes.filter(
    (s) => s.etatLocal === "OK" && (s.etatDrive === "EN_ATTENTE" || s.etatDrive === "ECHEC"),
  ).length;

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

  function testerConnexionDrive() {
    startTransition(async () => {
      const res = await testerConnexionDriveAction();
      if (!res.ok) {
        toast.error(res.erreur ?? "Test de connexion Drive échoué.");
        return;
      }
      toast.success(res.message);
      router.refresh();
    });
  }

  function synchroniserEnAttente() {
    startTransition(async () => {
      const res = await synchroniserSauvegardesDriveAction();
      if (!res.ok) {
        toast.error(res.erreur ?? "Synchronisation Drive impossible.");
        return;
      }
      toast.success(res.message);
      router.refresh();
    });
  }

  function deconnecterDrive() {
    startTransition(async () => {
      const res = await deconnecterDriveAction();
      if (!res.ok) {
        toast.error(res.erreur ?? "Déconnexion impossible.");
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
              ? "Sauvegardes PostgreSQL (pg_dump) locales et synchronisation automatique vers Google Drive."
              : "État de la dernière sauvegarde (consultation Délégué)."}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {peutGerer && !estVercel && (
            <>
              {(driveConfig.lie || driveConfig.rcloneActif) && nbEnAttente > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={enCours}
                  onClick={synchroniserEnAttente}
                >
                  <RefreshCw className="h-4 w-4" />
                  Synchroniser en attente ({nbEnAttente})
                </Button>
              )}
              <Button type="button" disabled={enCours} onClick={lancerSauvegarde}>
                <DatabaseBackup className="h-4 w-4" />
                {enCours ? "Sauvegarde en cours..." : "Sauvegarder maintenant"}
              </Button>
            </>
          )}
        </div>
      </div>

      {estVercel && (
        <div className="flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            <strong>Environnement test Vercel détecté :</strong> les sauvegardes locales sur disque
            (<code>pg_dump</code>) et la synchronisation Google Drive sont désactivées sur Vercel.
            Utilisez les sauvegardes automatiques de votre hébergeur PostgreSQL (Neon ou Supabase).
          </p>
        </div>
      )}

      {/* Carte de liaison Google Drive */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              {driveConfig.lie && driveConfig.actif ? (
                <Cloud className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <CloudOff className="h-5 w-5 text-muted-foreground" />
              )}
              Synchronisation Google Drive
            </CardTitle>
            <CardDescription>
              {driveConfig.lie
                ? driveConfig.actif
                  ? `Compte lié : ${driveConfig.compteEmail ?? "Compte Google"} · Dossier cible : ${driveConfig.dossierNom}${driveConfig.dossierId ? ` (${driveConfig.dossierId})` : ""}`
                  : `Compte lié (${driveConfig.compteEmail ?? "Compte Google"}) mais la synchronisation automatique est désactivée dans Paramètres.`
                : driveConfig.rcloneActif
                  ? `Mode rclone configuré (${driveConfig.rcloneRemote}).`
                  : driveConfig.clientConfigure
                    ? "Identifiants OAuth enregistrés : cliquez sur « Lier le compte Google Drive » pour autoriser l'envoi."
                    : "Non configuré : renseignez d'abord les identifiants Google Drive dans Paramètres."}
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {driveConfig.lie ? (
              <Badge variant={driveConfig.actif ? "success" : "warning"}>
                {driveConfig.actif ? "Lié et actif" : "Lié (désactivé)"}
              </Badge>
            ) : driveConfig.rcloneActif ? (
              <Badge variant="success">rclone actif</Badge>
            ) : driveConfig.clientConfigure ? (
              <Badge variant="warning">À autoriser</Badge>
            ) : (
              <Badge variant="secondary">Non configuré</Badge>
            )}
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {peutGerer &&
            !estVercel &&
            driveConfig.lie &&
            driveConfig.dossierId &&
            !driveConfig.autorisationComplete && (
              <div className="flex flex-col gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 sm:flex-row sm:items-center sm:justify-between dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-200">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <p>
                    <strong>Mise à jour d&apos;autorisation requise :</strong> le jeton Google Drive
                    actuel utilise l&apos;ancien accès limité (<code>drive.file</code>) et ne voit
                    pas le dossier cible renseigné manuellement. Cliquez sur{" "}
                    <strong>Mettre à jour l&apos;autorisation Google Drive</strong> (ou videz
                    l&apos;ID de dossier dans Paramètres).
                  </p>
                </div>
                <Button asChild size="sm" className="shrink-0">
                  <a href="/api/admin/drive/connect">
                    <Link2 className="h-4 w-4" />
                    Mettre à jour l&apos;autorisation
                  </a>
                </Button>
              </div>
            )}

          {peutGerer && !estVercel && (
            <div className="flex flex-wrap gap-2">
              {driveConfig.clientConfigure && !driveConfig.lie && (
                <Button asChild size="sm">
                  <a href="/api/admin/drive/connect">
                    <Link2 className="h-4 w-4" />
                    Lier le compte Google Drive
                  </a>
                </Button>
              )}

              {driveConfig.lie && (
                <>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={enCours}
                    onClick={testerConnexionDrive}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Tester la connexion
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={enCours}
                    onClick={synchroniserEnAttente}
                  >
                    <RefreshCw className="h-4 w-4" />
                    Synchroniser les sauvegardes en attente
                  </Button>
                  <Button asChild size="sm" variant="outline">
                    <a href="/api/admin/drive/connect">
                      <Link2 className="h-4 w-4" />
                      Changer de compte
                    </a>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="text-destructive hover:text-destructive"
                    disabled={enCours}
                    onClick={deconnecterDrive}
                  >
                    <Unlink className="h-4 w-4" />
                    Déconnecter
                  </Button>
                </>
              )}

              <Button asChild size="sm" variant="outline">
                <Link href="/admin/parametres#google-drive">
                  <Settings className="h-4 w-4" />
                  Paramètres Google Drive
                </Link>
              </Button>
            </div>
          )}

          <div className="rounded-md border bg-muted/30 p-3.5 text-xs text-muted-foreground space-y-1.5">
            <p className="font-semibold text-foreground">
              Comment lier votre Google Drive (sauvegardes manuelles et automatiques) :
            </p>
            <ol className="list-decimal space-y-1 pl-4">
              <li>
                Dans Google Cloud Console, activez l&apos;<strong>API Google Drive</strong> et créez
                un identifiant <strong>ID client OAuth 2.0 (Application Web)</strong> avec l&apos;URI
                de redirection autorisée :{" "}
                <code className="rounded bg-muted px-1 py-0.5">{driveConfig.callbackUri}</code>.
              </li>
              <li>
                Renseignez cet <strong>ID client</strong>, le <strong>Secret client</strong> et le
                dossier cible dans <strong>Administration → Paramètres</strong> (section Connexion
                Google Drive), puis enregistrez.
              </li>
              <li>
                Revenez ici et cliquez sur <strong>Lier le compte Google Drive</strong> pour
                accorder l&apos;autorisation une seule fois (jeton permanent hors ligne).
              </li>
              <li>
                Les sauvegardes manuelles et automatiques (toutes les nuits à 02h00) sont créées
                localement puis envoyées automatiquement sur Google Drive dès qu&apos;une connexion
                internet est disponible. En cas de coupure réseau, elles restent{" "}
                <strong>EN_ATTENTE</strong> et sont rattrapées au retour d&apos;internet.
              </li>
            </ol>
          </div>
        </CardContent>
      </Card>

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
