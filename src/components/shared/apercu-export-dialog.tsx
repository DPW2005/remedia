"use client";

import { useState, type ReactNode } from "react";
import { AlertTriangle, Download, Eye } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { APP_IDENTITY } from "@/lib/constants";
import { cn } from "@/lib/utils";

export interface LigneApercuExport {
  key: string;
  cellules: ReactNode[];
  rowClassName?: string;
}

/**
 * Fenêtre modale d'aperçu fidèle avant génération et téléchargement d'un export PDF ou Excel.
 */
export function ApercuExportDialog({
  format,
  onClose,
  titreDocument,
  sousTitreDocument,
  metaInfo,
  urlTelechargement,
  nomFichierFallback,
  entetes,
  lignes,
  resumeBas,
  avertissement,
}: {
  format: "pdf" | "xlsx" | null;
  onClose: () => void;
  titreDocument: string;
  sousTitreDocument: string;
  metaInfo: string;
  urlTelechargement: string;
  nomFichierFallback: string;
  entetes: string[];
  lignes: LigneApercuExport[];
  resumeBas?: string[];
  avertissement?: string | null;
}) {
  const [telechargementEnCours, setTelechargementEnCours] = useState(false);

  async function genererEtTelecharger() {
    if (!format) return;
    setTelechargementEnCours(true);
    try {
      const response = await fetch(urlTelechargement);
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as { erreur?: string } | null;
        throw new Error(data?.erreur ?? "Impossible de générer l'export.");
      }

      const blob = await response.blob();
      const disposition = response.headers.get("content-disposition") ?? "";
      const matchNom = disposition.match(/filename="([^"]+)"/);
      const nomFichier = matchNom?.[1] ?? nomFichierFallback;

      const url = URL.createObjectURL(blob);
      const lien = document.createElement("a");
      lien.href = url;
      lien.download = nomFichier;
      document.body.appendChild(lien);
      lien.click();
      lien.remove();
      URL.revokeObjectURL(url);

      toast.success(format === "pdf" ? "PDF généré et téléchargé." : "Fichier Excel généré et téléchargé.");
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erreur lors de l'export.");
    } finally {
      setTelechargementEnCours(false);
    }
  }

  return (
    <Dialog
      open={format !== null}
      onOpenChange={(o) => !o && !telechargementEnCours && onClose()}
    >
      <DialogContent className="max-w-5xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Eye className="h-5 w-5 text-primary" />
            {format === "pdf"
              ? "Aperçu avant génération du PDF"
              : "Aperçu avant génération du fichier Excel (.xlsx)"}
          </DialogTitle>
          <DialogDescription>
            Vérifiez les données ci-dessous avant de générer et télécharger le document.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          {avertissement && (
            <div className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <p>{avertissement}</p>
            </div>
          )}

          <div
            className={cn(
              "rounded-md border px-4 py-3",
              format === "pdf"
                ? "border-emerald-900/20 bg-emerald-950/5 dark:bg-emerald-950/30"
                : "border-border bg-muted/40",
            )}
          >
            <p className="text-sm font-bold text-primary">
              {APP_IDENTITY.nom} — {titreDocument}
            </p>
            <p className="text-xs text-muted-foreground">
              {sousTitreDocument} · {APP_IDENTITY.signature}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">{metaInfo}</p>
          </div>

          <div className="max-h-[52vh] overflow-auto rounded-md border bg-card">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="bg-[#14532d] text-white">
                  {entetes.map((h, i) => (
                    <th
                      key={`${h}-${i}`}
                      className="sticky top-0 border border-emerald-900/40 bg-[#14532d] px-2.5 py-2 text-left font-semibold whitespace-pre-line"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {lignes.length === 0 ? (
                  <tr>
                    <td
                      colSpan={Math.max(1, entetes.length)}
                      className="px-4 py-6 text-center text-muted-foreground"
                    >
                      Aucune ligne à exporter.
                    </td>
                  </tr>
                ) : (
                  lignes.map((row, idx) => (
                    <tr
                      key={row.key}
                      className={cn(
                        row.rowClassName
                          ? row.rowClassName
                          : idx % 2 === 1
                            ? "bg-[#f7faf8] dark:bg-muted/30"
                            : "bg-card",
                      )}
                    >
                      {row.cellules.map((cel, cIdx) => (
                        <td
                          key={cIdx}
                          className="border border-border px-2.5 py-2 text-[11px]"
                        >
                          {cel}
                        </td>
                      ))}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {resumeBas && resumeBas.length > 0 && (
            <div className="rounded-md bg-[#e7f0ea] px-3 py-2 text-xs font-semibold text-[#14532d] dark:bg-emerald-950/40 dark:text-emerald-300">
              {resumeBas.join("   |   ")}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={telechargementEnCours}
            onClick={onClose}
          >
            Fermer
          </Button>
          {format && (
            <Button
              type="button"
              disabled={telechargementEnCours}
              onClick={genererEtTelecharger}
            >
              <Download className="h-4 w-4" />
              {telechargementEnCours
                ? "Génération en cours..."
                : format === "pdf"
                  ? "Générer et télécharger le PDF"
                  : "Générer et télécharger l'Excel"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
