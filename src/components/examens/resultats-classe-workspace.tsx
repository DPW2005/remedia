"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, FileSpreadsheet, FileText } from "lucide-react";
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
import { CLASSES_LISTE, type ClasseNom } from "@/lib/constants";
import type { ResultatsExamenClasseComplet } from "@/lib/services/examen-query.service";

export function ResultatsClasseWorkspace({
  resultats,
}: {
  resultats: ResultatsExamenClasseComplet;
}) {
  const router = useRouter();
  const { examen, classe, seuilAdmission, matieres, lignes, stats } = resultats;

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
              Résultats — {examen.nom} ({classe})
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
            onChange={(e) =>
              router.push(
                `/examens/${examen.id}/resultats?classe=${encodeURIComponent(e.target.value)}`,
              )
            }
            className="h-9 rounded-md border border-input bg-card px-3 text-sm font-medium"
          >
            {CLASSES_LISTE.map((c: ClasseNom) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <Button asChild variant="outline" size="sm">
            <a
              href={`/api/exports/examen?examenId=${examen.id}&classe=${encodeURIComponent(classe)}&format=pdf`}
            >
              <FileText className="h-4 w-4" />
              Export PDF
            </a>
          </Button>
          <Button asChild variant="outline" size="sm">
            <a
              href={`/api/exports/examen?examenId=${examen.id}&classe=${encodeURIComponent(classe)}&format=xlsx`}
            >
              <FileSpreadsheet className="h-4 w-4" />
              Export Excel
            </a>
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
          <CardTitle>Tableau de délibération ({classe})</CardTitle>
          <CardDescription>
            Les apprenants ayant au moins une note manquante apparaissent en haut avec la mention «
            Incomplet ». Les autres sont classés par rang décroissant (ex aequo gérés).
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {matieres.length === 0 ? (
            <p className="p-6 text-sm text-muted-foreground">
              Aucune évaluation rattachée à la classe {classe} (ou à son tronc commun) pour cet
              examen.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>ID</TableHead>
                  <TableHead>Noms et Prénoms</TableHead>
                  {matieres.map((m) => (
                    <TableHead key={m.evaluationId} className="text-right">
                      {m.matiereNom}
                      <span className="block text-[10px] font-normal lowercase text-muted-foreground">
                        coeff. {m.coefficient}
                      </span>
                    </TableHead>
                  ))}
                  <TableHead className="text-right">Moyenne</TableHead>
                  <TableHead className="text-center">Rang</TableHead>
                  <TableHead>Décision</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {lignes.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={matieres.length + 5}
                      className="h-20 text-center text-muted-foreground"
                    >
                      Aucun apprenant actif en {classe}.
                    </TableCell>
                  </TableRow>
                ) : (
                  lignes.map((l) => (
                    <TableRow
                      key={l.apprenantId}
                      className={l.incomplet ? "bg-amber-50/60 dark:bg-amber-950/30" : undefined}
                    >
                      <TableCell>
                        <Link
                          href={`/apprenants/${l.apprenantId}`}
                          className="font-mono text-xs font-semibold text-primary hover:underline"
                        >
                          {l.apprenantId}
                        </Link>
                      </TableCell>
                      <TableCell className="font-medium">
                        {l.nom} {l.prenom}
                      </TableCell>
                      {matieres.map((m) => {
                        const val = l.notes[m.evaluationId];
                        return (
                          <TableCell key={m.evaluationId} className="text-right font-mono">
                            {val !== null && val !== undefined ? (
                              val.toFixed(2)
                            ) : (
                              <span className="text-amber-700 dark:text-amber-400">Manquante</span>
                            )}
                          </TableCell>
                        );
                      })}
                      <TableCell className="text-right font-mono font-semibold">
                        {l.moyenne !== null ? `${l.moyenne.toFixed(2)}` : "—"}
                      </TableCell>
                      <TableCell className="text-center font-semibold">
                        {l.rang ?? "—"}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            l.decision === "Admis"
                              ? "success"
                              : l.decision === "Refusé"
                                ? "destructive"
                                : "warning"
                          }
                        >
                          {l.decision}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
