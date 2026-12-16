"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ColumnDef, SortingState } from "@tanstack/react-table";
import { ArrowLeft, FileSpreadsheet, FileText } from "lucide-react";
import { ApercuExportDialog } from "@/components/shared/apercu-export-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DataTable, SortableHeader } from "@/components/ui/data-table";
import { CLASSES_SOCLES, type ClasseSocleNom } from "@/lib/constants";
import type { ResultatsExamenClasseComplet } from "@/lib/services/examen-query.service";
import {
  calculerResultatsExamenClasse,
  calculerStatsResultatsExamen,
  trierResultatsExamen,
  type LigneResultatExamen,
} from "@/lib/services/notes.service";

export function ResultatsClasseWorkspace({
  resultats,
}: {
  resultats: ResultatsExamenClasseComplet;
}) {
  const router = useRouter();
  const [apercuFormat, setApercuFormat] = useState<"pdf" | "xlsx" | null>(null);
  const [sorting, setSorting] = useState<SortingState>([]);
  const {
    examen,
    classe,
    specialite,
    classeAffichee,
    specialitesParClasse,
    seuilAdmission,
    matieres,
    lignes,
    stats,
  } = resultats;

  const specialitesDisponibles = specialitesParClasse[classe] ?? [];

  function naviguerVers(nextClasse: ClasseSocleNom, nextSpecialite: string | null) {
    const p = new URLSearchParams({ classe: nextClasse });
    if (nextSpecialite) p.set("specialite", nextSpecialite);
    router.push(`/examens/${examen.id}/resultats?${p.toString()}`);
  }

  const sortActif = sorting[0];
  const sortBy = sortActif?.id ?? null;
  const sortDir: "asc" | "desc" | null = sortActif ? (sortActif.desc ? "desc" : "asc") : null;

  const exportParams = new URLSearchParams({
    examenId: examen.id,
    classe,
  });
  if (specialite) exportParams.set("specialite", specialite);
  if (sortBy && sortDir) {
    exportParams.set("sortBy", sortBy);
    exportParams.set("sortDir", sortDir);
  }
  const exportQs = exportParams.toString();

  const libelleTriActif = useMemo(() => {
    if (!sortBy || !sortDir) return "Par défaut (rang)";
    const sens = sortDir === "desc" ? "décroissant" : "croissant";
    if (sortBy === "apprenantId") return `ID (${sens})`;
    if (sortBy === "nomComplet") return `Noms et Prénoms (${sens})`;
    if (sortBy === "moyenne") return `Moyenne (${sens})`;
    if (sortBy === "rang") return `Rang (${sens})`;
    if (sortBy === "decision") return `Décision (${sens})`;
    if (sortBy.startsWith("ev_")) {
      const mat = matieres.find((m) => `ev_${m.evaluationId}` === sortBy);
      return `${mat?.matiereNom ?? "Note"} (${sens})`;
    }
    return `Par défaut (rang)`;
  }, [sortBy, sortDir, matieres]);

  const columns = useMemo<ColumnDef<LigneResultatExamen>[]>(
    () => [
      {
        accessorKey: "apprenantId",
        header: ({ column }) => (
          <SortableHeader
            label="ID"
            sorted={column.getIsSorted()}
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          />
        ),
        cell: ({ row }) => (
          <Link
            href={`/apprenants/${row.original.apprenantId}`}
            className="font-mono text-xs font-semibold text-primary hover:underline"
          >
            {row.original.apprenantId}
          </Link>
        ),
      },
      {
        id: "nomComplet",
        accessorFn: (row) => `${row.nom} ${row.prenom}`,
        header: ({ column }) => (
          <SortableHeader
            label="Noms et Prénoms"
            sorted={column.getIsSorted()}
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          />
        ),
        cell: ({ row }) => (
          <div className="font-medium">
            <p>
              {row.original.nom} {row.original.prenom}
            </p>
            {!specialite && row.original.classeAffichee && (
              <p className="text-xs font-normal text-muted-foreground">
                {row.original.classeAffichee}
              </p>
            )}
          </div>
        ),
      },
      ...matieres.map(
        (m): ColumnDef<LigneResultatExamen> => ({
          id: `ev_${m.evaluationId}`,
          accessorFn: (row) => row.notes[m.evaluationId] ?? null,
          sortingFn: (rowA, rowB) => {
            const va = rowA.original.notes[m.evaluationId];
            const vb = rowB.original.notes[m.evaluationId];
            return (va ?? -1) - (vb ?? -1);
          },
          header: ({ column }) => (
            <div className="text-right">
              <SortableHeader
                label={m.matiereNom}
                sorted={column.getIsSorted()}
                onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
              />
              <span className="block text-[10px] font-normal lowercase text-muted-foreground">
                coeff. {m.coefficient}
              </span>
            </div>
          ),
          cell: ({ row }) => {
            const val = row.original.notes[m.evaluationId];
            return (
              <div className="text-right font-mono">
                {val !== null && val !== undefined ? (
                  val.toFixed(2)
                ) : (
                  <span className="text-amber-700 dark:text-amber-400">Manquante</span>
                )}
              </div>
            );
          },
        }),
      ),
      {
        accessorKey: "moyenne",
        sortingFn: (rowA, rowB) =>
          (rowA.original.moyenne ?? -1) - (rowB.original.moyenne ?? -1),
        header: ({ column }) => (
          <div className="text-right">
            <SortableHeader
              label="Moyenne"
              sorted={column.getIsSorted()}
              onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
            />
          </div>
        ),
        cell: ({ row }) => (
          <div className="text-right font-mono font-semibold">
            {row.original.moyenne !== null ? `${row.original.moyenne.toFixed(2)}` : "—"}
          </div>
        ),
      },
      {
        accessorKey: "rang",
        sortingFn: (rowA, rowB) =>
          (rowA.original.rang ?? Number.MAX_SAFE_INTEGER) -
          (rowB.original.rang ?? Number.MAX_SAFE_INTEGER),
        header: ({ column }) => (
          <div className="text-center">
            <SortableHeader
              label="Rang"
              sorted={column.getIsSorted()}
              onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
            />
          </div>
        ),
        cell: ({ row }) => (
          <div className="text-center font-semibold">{row.original.rang ?? "—"}</div>
        ),
      },
      {
        accessorKey: "decision",
        header: ({ column }) => (
          <SortableHeader
            label="Décision"
            sorted={column.getIsSorted()}
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          />
        ),
        cell: ({ row }) => (
          <Badge
            variant={
              row.original.decision === "Admis"
                ? "success"
                : row.original.decision === "Refusé"
                  ? "destructive"
                  : "warning"
            }
          >
            {row.original.decision}
          </Badge>
        ),
      },
    ],
    [matieres, specialite],
  );

  const resultatsExport = useMemo(() => {
    const calculees = calculerResultatsExamenClasse({
      matieres,
      seuilAdmission,
      remplacerManquantesParZero: true,
      apprenants: lignes.map((l) => ({
        id: l.apprenantId,
        nom: l.nom,
        prenom: l.prenom,
        classeAffichee: l.classeAffichee,
        notesParEvaluation: l.notes,
      })),
    });
    return {
      lignesTriees: trierResultatsExamen(calculees, sortBy, sortDir),
      stats: calculerStatsResultatsExamen(calculees),
    };
  }, [matieres, seuilAdmission, lignes, sortBy, sortDir]);

  const apercuEntetes = useMemo(
    () => [
      "ID",
      "Noms et Prénoms",
      ...matieres.map((m) => `${m.matiereNom} (c.${m.coefficient})`),
      "Moyenne / 20",
      "Rang",
      "Décision",
    ],
    [matieres],
  );

  const apercuLignes = useMemo(
    () =>
      resultatsExport.lignesTriees.map((l) => ({
        key: l.apprenantId,
        rowClassName:
          l.decision === "Refusé"
            ? "bg-[#fee2e2] font-semibold text-[#991b1b] dark:bg-red-950/70 dark:text-red-200"
            : undefined,
        cellules: [
          l.apprenantId,
          `${l.nom} ${l.prenom}`,
          ...matieres.map((m) => {
            const val = l.notes[m.evaluationId];
            return val !== null && val !== undefined ? val.toFixed(2) : "—";
          }),
          l.moyenne !== null ? l.moyenne.toFixed(2) : apercuFormat === "xlsx" ? "Incomplet" : "—",
          l.rang !== null ? String(l.rang) : "—",
          l.decision,
        ],
      })),
    [resultatsExport.lignesTriees, matieres, apercuFormat],
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-3">
          <Button asChild variant="outline" size="icon" aria-label="Retour aux examens">
            <Link href="/examens">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
              Résultats — {examen.nom} ({classeAffichee})
            </h1>
            <p className="text-sm text-muted-foreground">
              Année {examen.anneeLibelle} · Du {examen.dateDebutFr} au {examen.dateFinFr} · Seuil
              d&apos;admission : {seuilAdmission}/20
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Choisir une classe"
            value={classe}
            onChange={(e) => {
              const nextClasse = e.target.value as ClasseSocleNom;
              const specsSuivantes = specialitesParClasse[nextClasse] ?? [];
              const specValide =
                specialite &&
                specsSuivantes.some((s) => s.toUpperCase() === specialite.toUpperCase())
                  ? specialite
                  : null;
              naviguerVers(nextClasse, specValide);
            }}
            className="h-9 rounded-md border border-input bg-card px-3 text-sm font-medium"
          >
            {CLASSES_SOCLES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            aria-label="Choisir une spécialité"
            value={specialite ?? ""}
            onChange={(e) => naviguerVers(classe, e.target.value || null)}
            className="h-9 rounded-md border border-input bg-card px-3 text-sm font-medium"
          >
            <option value="">Tronc commun (toutes spécialités)</option>
            {specialitesDisponibles.map((spec) => (
              <option key={spec} value={spec}>
                {spec}
              </option>
            ))}
          </select>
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

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <Card>
          <CardHeader className="p-3.5">
            <CardDescription>Effectif</CardDescription>
            <CardTitle>{stats.totalApprenants}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="p-3.5">
            <CardDescription>Admis</CardDescription>
            <CardTitle className="text-emerald-700 dark:text-emerald-400">{stats.admis}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="p-3.5">
            <CardDescription>Refusés</CardDescription>
            <CardTitle className="text-destructive">{stats.refuses}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="p-3.5">
            <CardDescription>Incomplets</CardDescription>
            <CardTitle className={stats.incomplets > 0 ? "text-amber-700 dark:text-amber-400" : undefined}>
              {stats.incomplets}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card className="col-span-2 sm:col-span-1">
          <CardHeader className="p-3.5">
            <CardDescription>Taux réussite</CardDescription>
            <CardTitle>{stats.tauxReussite} %</CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Tableau de délibération ({classeAffichee})</CardTitle>
          <CardDescription>
            Les apprenants ayant au moins une note manquante apparaissent en haut avec la mention «
            Incomplet ». Les autres sont classés par rang décroissant (ex aequo gérés) et vous
            pouvez trier chaque colonne par ordre croissant ou décroissant.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {matieres.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Aucune évaluation rattachée à {classeAffichee} (ou à son tronc commun) pour cet
              examen.
            </p>
          ) : (
            <DataTable
              columns={columns}
              data={lignes}
              pageSize={50}
              sorting={sorting}
              onSortingChange={setSorting}
              searchPlaceholder="Rechercher un apprenant (ID, nom, décision)..."
              emptyMessage={`Aucun apprenant actif en ${classeAffichee}.`}
              rowClassName={(l) =>
                l.decision === "Refusé"
                  ? "bg-red-50/70 dark:bg-red-950/30"
                  : l.incomplet
                    ? "bg-amber-50/60 dark:bg-amber-950/30"
                    : undefined
              }
            />
          )}
        </CardContent>
      </Card>

      <ApercuExportDialog
        format={apercuFormat}
        onClose={() => setApercuFormat(null)}
        titreDocument={`Résultats — ${examen.nom} (${classeAffichee})`}
        sousTitreDocument={`Année ${examen.anneeLibelle} · Du ${examen.dateDebutFr} au ${examen.dateFinFr} · Seuil d'admission : ${seuilAdmission}/20`}
        metaInfo={`${resultatsExport.lignesTriees.length} apprenant(s) · Tri : ${libelleTriActif} · Les notes manquantes sont mises à 0 pour le calcul · Les lignes « Refusé » apparaissent surlignées en rouge · ${
          apercuFormat === "pdf"
            ? matieres.length >= 3
              ? "Format A4 Paysage"
              : "Format A4 Portrait"
            : `Feuille « Résultats ${classeAffichee} »`
        }`}
        urlTelechargement={`/api/exports/examen?${exportQs}&format=${apercuFormat ?? "pdf"}`}
        nomFichierFallback={`remedia_resultats_${classeAffichee.replace(/\s+/g, "_")}_${examen.id}.${apercuFormat ?? "pdf"}`}
        entetes={apercuEntetes}
        lignes={apercuLignes}
        resumeBas={
          apercuFormat === "pdf"
            ? [
                `Effectif : ${resultatsExport.stats.totalApprenants}`,
                `Admis : ${resultatsExport.stats.admis}`,
                `Refusés : ${resultatsExport.stats.refuses}`,
                `Incomplets : ${resultatsExport.stats.incomplets}`,
                `Taux de réussite : ${resultatsExport.stats.tauxReussite} %`,
              ]
            : undefined
        }
      />
    </div>
  );
}
