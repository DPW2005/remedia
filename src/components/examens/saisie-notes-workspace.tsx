"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ArrowUpDown,
  FileSpreadsheet,
  FileText,
  Save,
} from "lucide-react";
import { toast } from "sonner";
import { enregistrerNotesEvaluationAction } from "@/actions/examens";
import { ApercuExportDialog } from "@/components/shared/apercu-export-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { ClasseNom } from "@/lib/constants";
import {
  calculerStatsEvaluation,
  trierApprenantsEvaluation,
  type TriSaisieNotes,
} from "@/lib/services/notes.service";

export interface ApprenantNoteDto {
  id: string;
  nom: string;
  prenom: string;
  classe: ClasseNom;
  classeAffichee?: string;
  noteInitiale: number | null;
}

export function SaisieNotesWorkspace({
  evaluation,
  apprenants,
  lectureSeule,
}: {
  evaluation: {
    id: string;
    examenId: string;
    examenNom: string;
    matiereNom: string;
    classe: ClasseNom;
    classeAffichee?: string;
    coefficient: number;
    enseignantNomComplet: string;
  };
  apprenants: ApprenantNoteDto[];
  lectureSeule: boolean;
}) {
  const router = useRouter();
  const [enCours, startTransition] = useTransition();
  const [erreur, setErreur] = useState<string | null>(null);
  const [apercuFormat, setApercuFormat] = useState<"pdf" | "xlsx" | null>(null);
  const [tri, setTri] = useState<TriSaisieNotes>("nom_asc");

  const apprenantsTries = useMemo(
    () => trierApprenantsEvaluation(apprenants, tri),
    [apprenants, tri],
  );

  function basculerTri(colonne: "nom" | "id") {
    setTri((prev) => {
      if (colonne === "id") {
        return prev === "id_asc" ? "id_desc" : "id_asc";
      }
      return prev === "nom_asc" ? "nom_desc" : "nom_asc";
    });
  }

  const [valeurs, setValeurs] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const a of apprenants) {
      init[a.id] = a.noteInitiale !== null ? String(a.noteInitiale) : "";
    }
    return init;
  });

  const stats = useMemo(() => {
    const nums = apprenants.map((a) => {
      const brut = (valeurs[a.id] ?? "").replace(",", ".").trim();
      if (!brut) return null;
      const n = Number(brut);
      return Number.isFinite(n) ? n : null;
    });
    return calculerStatsEvaluation(nums);
  }, [apprenants, valeurs]);

  const statsEnregistrees = useMemo(
    () => calculerStatsEvaluation(apprenants.map((a) => a.noteInitiale)),
    [apprenants],
  );

  const modificationsNonEnregistrees = useMemo(() => {
    return apprenants.some((a) => {
      const brutActuel = (valeurs[a.id] ?? "").replace(",", ".").trim();
      const numActuel = brutActuel === "" ? null : Number(brutActuel);
      if (numActuel === null && a.noteInitiale === null) return false;
      return numActuel !== a.noteInitiale;
    });
  }, [apprenants, valeurs]);

  function enregistrer(e: React.FormEvent) {
    e.preventDefault();
    setErreur(null);
    startTransition(async () => {
      const notes = apprenants.map((a) => ({
        apprenantId: a.id,
        valeur: (valeurs[a.id] ?? "").trim(),
      }));
      const res = await enregistrerNotesEvaluationAction({
        evaluationId: evaluation.id,
        notes,
      });
      if (!res.ok) {
        setErreur(res.erreur ?? "Enregistrement impossible.");
        return;
      }
      toast.success(res.message);
      router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Button asChild variant="outline" size="icon" aria-label="Retour aux examens">
            <Link href="/examens">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
              {evaluation.matiereNom} ({evaluation.classeAffichee ?? evaluation.classe}) —{" "}
              {evaluation.examenNom}
            </h1>
            <p className="text-sm text-muted-foreground">
              Coeff. {evaluation.coefficient} · {evaluation.enseignantNomComplet} · Laisser vide
              si note manquante (distinct de 0)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setApercuFormat("pdf")}
          >
            <FileText className="h-4 w-4" />
            Export PDF
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setApercuFormat("xlsx")}
          >
            <FileSpreadsheet className="h-4 w-4" />
            Export Excel
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card>
          <CardHeader className="p-3.5">
            <CardDescription>Notes saisies</CardDescription>
            <CardTitle>
              {stats.saisies} / {apprenants.length}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="p-3.5">
            <CardDescription>Manquantes</CardDescription>
            <CardTitle className={stats.manquantes > 0 ? "text-amber-700 dark:text-amber-400" : undefined}>
              {stats.manquantes}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="p-3.5">
            <CardDescription>Moyenne</CardDescription>
            <CardTitle>
              {stats.moyenne !== null ? `${stats.moyenne.toFixed(2)} / 20` : "—"}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="p-3.5">
            <CardDescription>Min / Max</CardDescription>
            <CardTitle>
              {stats.min !== null && stats.max !== null
                ? `${stats.min} / ${stats.max}`
                : "—"}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {erreur && (
        <div
          role="alert"
          className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {erreur}
        </div>
      )}

      <form onSubmit={enregistrer}>
        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Tableau de saisie rapide ({apprenants.length} apprenants)</CardTitle>
              <CardDescription>
                Valeurs autorisées de 0 à 20 (décimales acceptées).
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div
                className="flex flex-wrap items-center gap-1.5"
                role="group"
                aria-label="Trier les apprenants"
              >
                <Button
                  type="button"
                  size="sm"
                  variant={tri.startsWith("id_") ? "secondary" : "outline"}
                  onClick={() => basculerTri("id")}
                >
                  {tri === "id_asc" ? (
                    <ArrowUp className="h-3.5 w-3.5" />
                  ) : tri === "id_desc" ? (
                    <ArrowDown className="h-3.5 w-3.5" />
                  ) : (
                    <ArrowUpDown className="h-3.5 w-3.5 text-muted-foreground" />
                  )}
                  Trier par ID
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={tri.startsWith("nom_") ? "secondary" : "outline"}
                  onClick={() => basculerTri("nom")}
                >
                  {tri === "nom_asc" ? (
                    <ArrowUp className="h-3.5 w-3.5" />
                  ) : tri === "nom_desc" ? (
                    <ArrowDown className="h-3.5 w-3.5" />
                  ) : (
                    <ArrowUpDown className="h-3.5 w-3.5 text-muted-foreground" />
                  )}
                  Trier par Nom
                </Button>
              </div>
              {!lectureSeule && apprenants.length > 0 && (
                <Button type="submit" disabled={enCours}>
                  <Save className="h-4 w-4" />
                  {enCours ? "Enregistrement..." : "Enregistrer les notes"}
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent className="divide-y p-0">
            {apprenantsTries.length === 0 ? (
              <p className="p-6 text-sm text-muted-foreground">
                Aucun apprenant actif inscrit dans les classes concernées.
              </p>
            ) : (
              apprenantsTries.map((a) => (
                <div
                  key={a.id}
                  className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="font-medium">
                      {a.nom} {a.prenom}
                    </p>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <span className="font-mono">{a.id}</span>
                      <Badge variant="outline">{a.classeAffichee ?? a.classe}</Badge>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      max="20"
                      disabled={lectureSeule}
                      placeholder="Manquante"
                      value={valeurs[a.id] ?? ""}
                      onChange={(e) =>
                        setValeurs((prev) => ({ ...prev, [a.id]: e.target.value }))
                      }
                      className="w-32 text-right font-mono"
                    />
                    <span className="text-xs text-muted-foreground">/ 20</span>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </form>

      <ApercuExportDialog
        format={apercuFormat}
        onClose={() => setApercuFormat(null)}
        titreDocument={`Notes — ${evaluation.matiereNom} (${evaluation.classeAffichee ?? evaluation.classe})`}
        sousTitreDocument={`${evaluation.examenNom} · Coeff. ${evaluation.coefficient} · Enseignant : ${evaluation.enseignantNomComplet}`}
        metaInfo={`${apprenants.length} apprenant(s) · ${
          apercuFormat === "pdf" ? "Format A4 Portrait" : "Feuille « Notes évaluation »"
        }`}
        urlTelechargement={`/api/exports/evaluation?evaluationId=${evaluation.id}&format=${apercuFormat ?? "pdf"}&tri=${tri}`}
        nomFichierFallback={`remedia_evaluation_${evaluation.id}.${apercuFormat ?? "pdf"}`}
        entetes={["ID", "Nom & Prénom", "Classe", "Note / 20"]}
        lignes={apprenantsTries.map((a) => ({
          key: a.id,
          cellules: [
            a.id,
            `${a.nom} ${a.prenom}`,
            a.classeAffichee ?? a.classe,
            a.noteInitiale !== null ? a.noteInitiale.toFixed(2) : "Manquante",
          ],
        }))}
        resumeBas={
          apercuFormat === "pdf"
            ? [
                `Notes saisies : ${statsEnregistrees.saisies} / ${apprenants.length}`,
                `Moyenne : ${
                  statsEnregistrees.moyenne !== null
                    ? `${statsEnregistrees.moyenne.toFixed(2)} / 20`
                    : "—"
                }`,
                `Min : ${statsEnregistrees.min !== null ? statsEnregistrees.min.toFixed(2) : "—"}`,
                `Max : ${statsEnregistrees.max !== null ? statsEnregistrees.max.toFixed(2) : "—"}`,
              ]
            : undefined
        }
        avertissement={
          modificationsNonEnregistrees
            ? "Des modifications saisies à l'écran ne sont pas encore enregistrées. Cliquez sur « Enregistrer les notes » avant d'exporter pour qu'elles apparaissent dans le fichier."
            : null
        }
      />
    </div>
  );
}
