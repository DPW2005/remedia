"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { StatutSeance } from "@prisma/client";
import { ChevronLeft, ChevronRight, FileSpreadsheet, FileText, Printer } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  APP_IDENTITY,
  CLASSES_LISTE,
  JOURS_SEMAINE,
  getClassesSuiviesParApprenant,
  type ClasseNom,
} from "@/lib/constants";
import { cn } from "@/lib/utils";

export interface SeanceEdtDto {
  id: string;
  dateIso: string;
  jourNumero: number; // 1..7
  heureDebut: string;
  heureFin: string;
  salle: string | null;
  statut: StatutSeance;
  matiereNom: string;
  classe: ClasseNom;
  enseignantId: string;
  enseignantNomComplet: string;
  departementId: string;
  departementNom: string;
}

export interface OptionFiltre {
  id: string;
  label: string;
}

export function EmploiDuTempsWorkspace({
  seances,
  joursDates,
  lundiFr,
  samediFr,
  semainePrecedenteIso,
  semaineSuivanteIso,
  semaineAujourdHuiIso,
  enseignants,
  departements,
  anneeLibelle,
}: {
  seances: SeanceEdtDto[];
  joursDates: Array<{ numero: number; dateIso: string; dateFr: string }>;
  lundiFr: string;
  samediFr: string;
  semainePrecedenteIso: string;
  semaineSuivanteIso: string;
  semaineAujourdHuiIso: string;
  enseignants: OptionFiltre[];
  departements: OptionFiltre[];
  anneeLibelle: string;
}) {
  const [filtreClasse, setFiltreClasse] = useState("TOUTES");
  const [filtreEnseignant, setFiltreEnseignant] = useState("TOUS");
  const [filtreDepartement, setFiltreDepartement] = useState("TOUS");

  const aSeanceDimanche = useMemo(
    () => seances.some((s) => s.jourNumero === 7),
    [seances],
  );

  const joursAffiches = useMemo(() => {
    return joursDates.filter((j) => j.numero <= 6 || aSeanceDimanche);
  }, [joursDates, aSeanceDimanche]);

  const seancesFiltrees = useMemo(() => {
    return seances.filter((s) => {
      if (filtreEnseignant !== "TOUS" && s.enseignantId !== filtreEnseignant) return false;
      if (filtreDepartement !== "TOUS" && s.departementId !== filtreDepartement) return false;
      return true;
    });
  }, [seances, filtreEnseignant, filtreDepartement]);

  const classesAffichees = useMemo(() => {
    if (filtreClasse !== "TOUTES") {
      return CLASSES_LISTE.filter((c) => c === filtreClasse);
    }
    return [...CLASSES_LISTE];
  }, [filtreClasse]);

  function getSeancesCellule(classeLigne: ClasseNom, jourNumero: number) {
    const classesSuivies = new Set(getClassesSuiviesParApprenant(classeLigne));
    return seancesFiltrees
      .filter((s) => s.jourNumero === jourNumero && classesSuivies.has(s.classe))
      .sort((a, b) => a.heureDebut.localeCompare(b.heureDebut));
  }

  function libelleJour(numero: number): string {
    return JOURS_SEMAINE.find((j) => j.numero === numero)?.libelle ?? `Jour ${numero}`;
  }

  const semaineLundiIso = joursDates[0]?.dateIso ?? semaineAujourdHuiIso;
  const exportQuery = `semaine=${encodeURIComponent(semaineLundiIso)}&classe=${encodeURIComponent(filtreClasse)}&enseignantId=${encodeURIComponent(filtreEnseignant)}&departementId=${encodeURIComponent(filtreDepartement)}`;

  return (
    <div className="space-y-5">
      {/* En-tête impression uniquement */}
      <div className="hidden border-b pb-3 print:block">
        <p className="text-lg font-bold">
          {APP_IDENTITY.nom} — Emploi du temps ({anneeLibelle})
        </p>
        <p className="text-sm">
          Semaine du {lundiFr} au {samediFr} · {APP_IDENTITY.signature}
        </p>
      </div>

      <div className="no-print flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Emploi du temps</h1>
          <p className="text-sm text-muted-foreground">
            Semaine du <span className="font-medium text-foreground">{lundiFr}</span> au{" "}
            <span className="font-medium text-foreground">{samediFr}</span> ({anneeLibelle})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href={`/emploi-du-temps?semaine=${semainePrecedenteIso}`}>
              <ChevronLeft className="h-4 w-4" />
              Précédente
            </Link>
          </Button>
          <Button asChild variant="secondary" size="sm">
            <Link href={`/emploi-du-temps?semaine=${semaineAujourdHuiIso}`}>
              Aujourd&apos;hui
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href={`/emploi-du-temps?semaine=${semaineSuivanteIso}`}>
              Suivante
              <ChevronRight className="h-4 w-4" />
            </Link>
          </Button>
          <Button type="button" variant="default" size="sm" onClick={() => window.print()}>
            <Printer className="h-4 w-4" />
            Imprimer
          </Button>
          <Button asChild variant="outline" size="sm">
            <a href={`/api/exports/emploi-du-temps?${exportQuery}&format=pdf`}>
              <FileText className="h-4 w-4" />
              PDF
            </a>
          </Button>
          <Button asChild variant="outline" size="sm">
            <a href={`/api/exports/emploi-du-temps?${exportQuery}&format=xlsx`}>
              <FileSpreadsheet className="h-4 w-4" />
              Excel
            </a>
          </Button>
        </div>
      </div>

      {/* Filtres */}
      <div className="no-print flex flex-wrap gap-2">
        <select
          aria-label="Filtrer par classe"
          value={filtreClasse}
          onChange={(e) => setFiltreClasse(e.target.value)}
          className="h-9 rounded-md border border-input bg-card px-3 text-sm"
        >
          <option value="TOUTES">Toutes les classes</option>
          {CLASSES_LISTE.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          aria-label="Filtrer par enseignant"
          value={filtreEnseignant}
          onChange={(e) => setFiltreEnseignant(e.target.value)}
          className="h-9 rounded-md border border-input bg-card px-3 text-sm"
        >
          <option value="TOUS">Tous les enseignants</option>
          {enseignants.map((e) => (
            <option key={e.id} value={e.id}>
              {e.label}
            </option>
          ))}
        </select>

        <select
          aria-label="Filtrer par département"
          value={filtreDepartement}
          onChange={(e) => setFiltreDepartement(e.target.value)}
          className="h-9 rounded-md border border-input bg-card px-3 text-sm"
        >
          <option value="TOUS">Tous les départements</option>
          {departements.map((d) => (
            <option key={d.id} value={d.id}>
              {d.label}
            </option>
          ))}
        </select>
      </div>

      {/* Grille double entrée avec 1ère colonne figée sur mobile */}
      <div className="overflow-x-auto rounded-lg border bg-card shadow-xs">
        <table className="w-full min-w-[820px] border-collapse text-xs">
          <thead>
            <tr className="border-b bg-muted/60">
              <th className="sticky left-0 z-20 min-w-[100px] border-r bg-muted/95 px-3 py-2.5 text-left font-semibold uppercase tracking-wide text-foreground backdrop-blur-xs">
                Classe
              </th>
              {joursAffiches.map((j) => (
                <th
                  key={j.numero}
                  className="min-w-[140px] border-r px-3 py-2.5 text-left font-semibold text-foreground last:border-r-0"
                >
                  <div>{libelleJour(j.numero)}</div>
                  <div className="text-[11px] font-normal text-muted-foreground">{j.dateFr}</div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y">
            {classesAffichees.map((classeLigne) => (
              <tr key={classeLigne} className="align-top hover:bg-muted/20">
                <th className="sticky left-0 z-10 border-r bg-card px-3 py-3 text-left font-semibold text-primary">
                  {classeLigne}
                </th>
                {joursAffiches.map((j) => {
                  const items = getSeancesCellule(classeLigne, j.numero);
                  return (
                    <td
                      key={j.numero}
                      className="border-r p-2 align-top last:border-r-0"
                    >
                      {items.length === 0 ? (
                        <span className="text-muted-foreground/40">—</span>
                      ) : (
                        <div className="space-y-1.5">
                          {items.map((item) => {
                            const estTroncCommun = item.classe !== classeLigne;
                            const estAnnulee = item.statut === StatutSeance.ANNULEE;
                            const estReportee = item.statut === StatutSeance.REPORTEE;
                            return (
                              <Link
                                key={`${classeLigne}-${item.id}`}
                                href={estAnnulee ? "/seances" : `/appel/${item.id}`}
                                className={cn(
                                  "block rounded-md border p-2 transition-colors hover:border-primary/60",
                                  estAnnulee
                                    ? "border-destructive/30 bg-destructive/5 opacity-70 line-through"
                                    : estTroncCommun
                                      ? "border-primary/20 bg-secondary/40"
                                      : "bg-card",
                                )}
                              >
                                <div className="flex items-center justify-between gap-1 font-semibold text-foreground">
                                  <span className="truncate">{item.matiereNom}</span>
                                  <span className="shrink-0 font-mono text-[11px] text-primary">
                                    {item.heureDebut}-{item.heureFin}
                                  </span>
                                </div>
                                <p className="truncate text-[11px] text-muted-foreground">
                                  {item.enseignantNomComplet}
                                  {item.salle ? ` · ${item.salle}` : ""}
                                </p>
                                {(estTroncCommun || estAnnulee || estReportee) && (
                                  <div className="mt-1 flex flex-wrap gap-1">
                                    {estTroncCommun && (
                                      <Badge variant="outline" className="px-1.5 py-0 text-[10px]">
                                        Tronc commun {item.classe}
                                      </Badge>
                                    )}
                                    {estAnnulee && (
                                      <Badge
                                        variant="destructive"
                                        className="px-1.5 py-0 text-[10px]"
                                      >
                                        Annulée
                                      </Badge>
                                    )}
                                    {estReportee && (
                                      <Badge variant="warning" className="px-1.5 py-0 text-[10px]">
                                        Reportée
                                      </Badge>
                                    )}
                                  </div>
                                )}
                              </Link>
                            );
                          })}
                        </div>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
