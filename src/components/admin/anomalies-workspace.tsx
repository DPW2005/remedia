"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { AnomalieDetectee, TypeAnomalie } from "@/lib/services/anomalies.service";

const LIBELLES_TYPES: Record<TypeAnomalie, string> = {
  SEANCE_SANS_APPEL: "Séances passées sans appel",
  APPRENANT_SANS_TUTEUR: "Apprenants sans tuteur",
  DOUBLON_APPRENANT: "Doublons possibles",
  EVALUATION_INCOMPLETE: "Évaluations incomplètes",
  ENSEIGNANT_SANS_CRENEAU: "Enseignants sans créneau",
  COURS_SANS_CRENEAU: "Cours sans créneau",
  CLASSE_SANS_COURS: "Classes actives sans cours",
  MALADE_SANS_DETAILS: "Malades sans détails médicaux",
};

export function AnomaliesWorkspace({
  anomalies,
  anneeLibelle,
}: {
  anomalies: AnomalieDetectee[];
  anneeLibelle: string;
}) {
  const [filtreType, setFiltreType] = useState("TOUS");

  const filtrees = useMemo(() => {
    if (filtreType === "TOUS") return anomalies;
    return anomalies.filter((a) => a.type === filtreType);
  }, [anomalies, filtreType]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Détection des anomalies</h1>
          <p className="text-sm text-muted-foreground">
            Contrôles automatiques sur l&apos;année {anneeLibelle} ({anomalies.length} anomalie(s)
            détectée(s))
          </p>
        </div>

        <select
          aria-label="Filtrer par type d'anomalie"
          value={filtreType}
          onChange={(e) => setFiltreType(e.target.value)}
          className="h-10 rounded-md border border-input bg-card px-3 text-sm"
        >
          <option value="TOUS">Toutes les anomalies ({anomalies.length})</option>
          {(Object.keys(LIBELLES_TYPES) as TypeAnomalie[]).map((t) => {
            const count = anomalies.filter((a) => a.type === t).length;
            return (
              <option key={t} value={t}>
                {LIBELLES_TYPES[t]} ({count})
              </option>
            );
          })}
        </select>
      </div>

      {filtrees.length === 0 ? (
        <Card className="border-emerald-300 bg-emerald-50/40 dark:border-emerald-800/70 dark:bg-emerald-950/35">
          <CardHeader>
            <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300">
              <CheckCircle2 className="h-5 w-5" />
              <CardTitle>Aucune anomalie détectée</CardTitle>
            </div>
            <CardDescription>
              Toutes les vérifications pour ce filtre sont conformes.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <div className="space-y-3">
          {filtrees.map((a) => (
            <Card key={a.id}>
              <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <AlertTriangle
                      className={
                        a.gravite === "HAUTE"
                          ? "h-4 w-4 text-destructive"
                          : "h-4 w-4 text-amber-600 dark:text-amber-400"
                      }
                    />
                    <span className="font-semibold">{a.titre}</span>
                    <Badge variant={a.gravite === "HAUTE" ? "destructive" : "warning"}>
                      {LIBELLES_TYPES[a.type]}
                    </Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">{a.description}</p>
                </div>

                <Button asChild size="sm" variant="outline" className="shrink-0">
                  <Link href={a.lienCorrection}>
                    Corriger
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
