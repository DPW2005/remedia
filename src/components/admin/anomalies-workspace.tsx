"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  GROUPES_TYPES_ANOMALIES,
  LIBELLES_TYPES_ANOMALIES,
  type AnomalieDetectee,
  type TypeAnomalie,
} from "@/lib/services/anomalies.service";

export function AnomaliesWorkspace({
  anomalies,
  anneeLibelle,
}: {
  anomalies: AnomalieDetectee[];
  anneeLibelle: string;
}) {
  const [filtreType, setFiltreType] = useState("TOUS");
  const [filtreGravite, setFiltreGravite] = useState("TOUTES");

  const compteursParType = useMemo(() => {
    const map = new Map<TypeAnomalie, number>();
    for (const a of anomalies) {
      map.set(a.type, (map.get(a.type) ?? 0) + 1);
    }
    return map;
  }, [anomalies]);

  const anomaliesParGravite = useMemo(() => {
    if (filtreGravite === "TOUTES") return anomalies;
    return anomalies.filter((a) => a.gravite === filtreGravite);
  }, [anomalies, filtreGravite]);

  const filtrees = useMemo(() => {
    if (filtreType === "TOUS") return anomaliesParGravite;
    return anomaliesParGravite.filter((a) => a.type === filtreType);
  }, [anomaliesParGravite, filtreType]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Détection des anomalies</h1>
          <p className="text-sm text-muted-foreground">
            Contrôles automatiques sur l&apos;année {anneeLibelle} ({anomalies.length} anomalie(s)
            détectée(s))
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filtrer par gravité"
            value={filtreGravite}
            onChange={(e) => setFiltreGravite(e.target.value)}
            className="h-10 rounded-md border border-input bg-card px-3 text-sm"
          >
            <option value="TOUTES">Toutes les gravités ({anomalies.length})</option>
            <option value="HAUTE">
              Gravité haute ({anomalies.filter((a) => a.gravite === "HAUTE").length})
            </option>
            <option value="MOYENNE">
              Gravité moyenne ({anomalies.filter((a) => a.gravite === "MOYENNE").length})
            </option>
            <option value="INFO">
              Informations ({anomalies.filter((a) => a.gravite === "INFO").length})
            </option>
          </select>

          <select
            aria-label="Filtrer par type d'anomalie"
            value={filtreType}
            onChange={(e) => setFiltreType(e.target.value)}
            className="h-10 rounded-md border border-input bg-card px-3 text-sm"
          >
            <option value="TOUS">Toutes les anomalies ({anomalies.length})</option>
            {GROUPES_TYPES_ANOMALIES.map((g) => (
              <optgroup key={g.groupe} label={g.groupe}>
                {g.types.map((t) => {
                  const count = compteursParType.get(t) ?? 0;
                  return (
                    <option key={t} value={t}>
                      {LIBELLES_TYPES_ANOMALIES[t]} ({count})
                    </option>
                  );
                })}
              </optgroup>
            ))}
          </select>
        </div>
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
                          : a.gravite === "INFO"
                            ? "h-4 w-4 text-sky-600 dark:text-sky-400"
                            : "h-4 w-4 text-amber-600 dark:text-amber-400"
                      }
                    />
                    <span className="font-semibold">{a.titre}</span>
                    <Badge
                      variant={
                        a.gravite === "HAUTE"
                          ? "destructive"
                          : a.gravite === "INFO"
                            ? "secondary"
                            : "warning"
                      }
                    >
                      {LIBELLES_TYPES_ANOMALIES[a.type]}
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
