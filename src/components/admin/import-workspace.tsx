"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, Download, FileSpreadsheet, Upload } from "lucide-react";
import { toast } from "sonner";
import {
  executerImportExcelAction,
  previsualiserImportExcelAction,
  type ResultatImportAction,
} from "@/actions/import";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
import type { TypeImportExcel } from "@/lib/services/import.service";

export function ImportWorkspace({ anneeLibelle }: { anneeLibelle: string }) {
  const router = useRouter();
  const [enCours, startTransition] = useTransition();

  const [type, setType] = useState<TypeImportExcel>("APPRENANTS");
  const [mode, setMode] = useState<"TOUT_OU_RIEN" | "IGNORER_ERREURS">("TOUT_OU_RIEN");
  const [fichier, setFichier] = useState<File | null>(null);
  const [resultat, setResultat] = useState<ResultatImportAction | null>(null);

  function previsualiser() {
    if (!fichier) {
      toast.error("Veuillez d'abord sélectionner un fichier .xlsx.");
      return;
    }
    const fd = new FormData();
    fd.set("type", type);
    fd.set("fichier", fichier);
    startTransition(async () => {
      const res = await previsualiserImportExcelAction(fd);
      setResultat(res);
      if (!res.ok) {
        toast.error(res.erreur ?? "Erreur lors de l'analyse.");
      }
    });
  }

  function executer() {
    if (!fichier) return;
    const fd = new FormData();
    fd.set("type", type);
    fd.set("mode", mode);
    fd.set("fichier", fichier);
    startTransition(async () => {
      const res = await executerImportExcelAction(fd);
      setResultat(res);
      if (!res.ok) {
        toast.error(res.erreur ?? "Import annulé.");
        return;
      }
      toast.success(res.message);
      router.refresh();
    });
  }

  const apercu = resultat?.apercu;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Import en masse Excel</h1>
          <p className="text-sm text-muted-foreground">
            Année cible : <span className="font-medium text-foreground">{anneeLibelle}</span> ·
            Aperçu, détection de doublons et rapport ligne par ligne
          </p>
        </div>

        <Button asChild variant="outline">
          <a href="/api/import/modele">
            <Download className="h-4 w-4" />
            Télécharger le modèle Excel
          </a>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-primary" />
            Paramètres d&apos;import
          </CardTitle>
          <CardDescription>
            Le modèle contient les trois feuilles attendues : <code>Apprenants</code>,{" "}
            <code>Tuteurs</code> et <code>Notes</code>.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="imp-type">Données à importer</Label>
              <select
                id="imp-type"
                value={type}
                onChange={(e) => {
                  setType(e.target.value as TypeImportExcel);
                  setResultat(null);
                }}
                className="flex h-10 w-full rounded-md border border-input bg-card px-3 text-sm"
              >
                <option value="APPRENANTS">Apprenants (feuille Apprenants)</option>
                <option value="TUTEURS">Tuteurs (feuille Tuteurs)</option>
                <option value="NOTES">Notes (feuille Notes)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="imp-mode">Comportement en cas d&apos;erreur</Label>
              <select
                id="imp-mode"
                value={mode}
                onChange={(e) =>
                  setMode(e.target.value as "TOUT_OU_RIEN" | "IGNORER_ERREURS")
                }
                className="flex h-10 w-full rounded-md border border-input bg-card px-3 text-sm"
              >
                <option value="TOUT_OU_RIEN">Transactionnel strict (tout ou rien)</option>
                <option value="IGNORER_ERREURS">Importer uniquement les lignes valides</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="imp-file">Fichier Excel (.xlsx)</Label>
              <Input
                id="imp-file"
                type="file"
                accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                onChange={(e) => {
                  setFichier(e.target.files?.[0] ?? null);
                  setResultat(null);
                }}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={!fichier || enCours}
              onClick={previsualiser}
            >
              <Upload className="h-4 w-4" />
              {enCours ? "Analyse..." : "Analyser et prévisualiser"}
            </Button>

            {apercu && apercu.valides.length > 0 && (
              <Button type="button" disabled={enCours} onClick={executer}>
                <CheckCircle2 className="h-4 w-4" />
                Valider l&apos;import ({apercu.valides.length} ligne(s) valide(s))
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {resultat?.erreur && (
        <div className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{resultat.erreur}</p>
        </div>
      )}

      {apercu && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Badge variant="secondary">Lignes lues : {apercu.totalLignes}</Badge>
            <Badge variant="success">Valides : {apercu.valides.length}</Badge>
            <Badge variant={apercu.erreurs.length > 0 ? "destructive" : "outline"}>
              Erreurs : {apercu.erreurs.length}
            </Badge>
            <Badge variant={apercu.doublons.length > 0 ? "warning" : "outline"}>
              Doublons : {apercu.doublons.length}
            </Badge>
          </div>

          {(apercu.erreurs.length > 0 || apercu.doublons.length > 0) && (
            <Card className="border-amber-300 dark:border-amber-800/70">
              <CardHeader>
                <CardTitle>Rapport ligne par ligne (erreurs et doublons)</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Ligne Excel</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Détail</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {apercu.erreurs.map((e, idx) => (
                      <TableRow key={`err-${idx}`}>
                        <TableCell className="font-mono">Ligne {e.ligne}</TableCell>
                        <TableCell>
                          <Badge variant="destructive">Erreur</Badge>
                        </TableCell>
                        <TableCell>{e.message}</TableCell>
                      </TableRow>
                    ))}
                    {apercu.doublons.map((d, idx) => (
                      <TableRow key={`dup-${idx}`}>
                        <TableCell className="font-mono">Ligne {d.ligne}</TableCell>
                        <TableCell>
                          <Badge variant="warning">Doublon</Badge>
                        </TableCell>
                        <TableCell>{d.message}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}

          {apercu.valides.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Aperçu des lignes prêtes à être importées ({apercu.valides.length})</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Ligne</TableHead>
                      <TableHead>Contenu résumé</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {apercu.valides.slice(0, 25).map((v) => (
                      <TableRow key={v.ligne}>
                        <TableCell className="font-mono text-xs">Ligne {v.ligne}</TableCell>
                        <TableCell className="text-sm">
                          {"etablissement" in v
                            ? `${v.nom} ${v.prenom} · ${v.classe}${v.specialite ? ` ${v.specialite}` : ""} · ${v.etablissement}`
                            : "telephone" in v
                              ? `${v.nom} ${v.prenom} · ${v.telephone} (${v.lieuResidence})`
                              : `${v.apprenantId} · ${v.examenNom} / ${v.matiereNom} (${v.classe}) → ${v.valeur ?? "Manquante"}`}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
