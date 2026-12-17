"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Download, Eye, FileSpreadsheet, FileText } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  APP_IDENTITY,
  CLASSES_SOCLES,
  FILTRE_TRONC_COMMUN,
  type ClasseNom,
} from "@/lib/constants";
import {
  construireGrilleExportEdt,
  construireLignesClasseSpecialiteEdt,
  getCreneauxCelluleEdt,
  getJoursAffichesEdt,
  listerSpecialitesEdt,
  type CreneauEdtDto,
} from "@/lib/services/emploi-du-temps.service";
import { cn } from "@/lib/utils";

export interface OptionFiltre {
  id: string;
  label: string;
}

export function EmploiDuTempsWorkspace({
  creneaux,
  couplesSupplementaires,
  enseignants,
  departements,
  anneeLibelle,
}: {
  creneaux: CreneauEdtDto[];
  couplesSupplementaires: Array<{ classe: ClasseNom; specialite?: string | null }>;
  enseignants: OptionFiltre[];
  departements: OptionFiltre[];
  anneeLibelle: string;
}) {
  const [filtreClasse, setFiltreClasse] = useState("TOUTES");
  const [filtreSpecialite, setFiltreSpecialite] = useState("TOUTES");
  const [filtreEnseignant, setFiltreEnseignant] = useState("TOUS");
  const [filtreDepartement, setFiltreDepartement] = useState("TOUS");

  const [apercuFormat, setApercuFormat] = useState<"pdf" | "xlsx" | null>(null);
  const [telechargementEnCours, setTelechargementEnCours] = useState(false);

  const specialitesDisponibles = useMemo(
    () => listerSpecialitesEdt(couplesSupplementaires, filtreClasse),
    [couplesSupplementaires, filtreClasse],
  );

  const creneauxFiltres = useMemo(() => {
    return creneaux.filter((c) => {
      if (filtreEnseignant !== "TOUS" && c.enseignantId !== filtreEnseignant) return false;
      if (filtreDepartement !== "TOUS" && c.departementId !== filtreDepartement) return false;
      return true;
    });
  }, [creneaux, filtreEnseignant, filtreDepartement]);

  const lignesAffichees = useMemo(
    () =>
      construireLignesClasseSpecialiteEdt({
        couplesSupplementaires,
        filtreClasse,
        filtreSpecialite,
      }),
    [couplesSupplementaires, filtreClasse, filtreSpecialite],
  );

  const joursAffiches = useMemo(
    () => getJoursAffichesEdt(creneauxFiltres),
    [creneauxFiltres],
  );

  const grilleApercu = useMemo(
    () =>
      construireGrilleExportEdt({
        creneaux: creneauxFiltres,
        lignes: lignesAffichees,
      }),
    [creneauxFiltres, lignesAffichees],
  );

  const exportQuery = useMemo(() => {
    const p = new URLSearchParams({
      classe: filtreClasse,
      specialite: filtreSpecialite,
      enseignantId: filtreEnseignant,
      departementId: filtreDepartement,
    });
    return p.toString();
  }, [filtreClasse, filtreSpecialite, filtreEnseignant, filtreDepartement]);

  const resumeFiltresActifs = useMemo(() => {
    const parts: string[] = [];
    if (filtreClasse !== "TOUTES") parts.push(`Classe : ${filtreClasse}`);
    if (filtreSpecialite !== "TOUTES") {
      parts.push(
        `Spécialité : ${filtreSpecialite === FILTRE_TRONC_COMMUN ? "Tronc commun" : filtreSpecialite}`,
      );
    }
    if (filtreEnseignant !== "TOUS") {
      const ens = enseignants.find((e) => e.id === filtreEnseignant);
      if (ens) parts.push(`Enseignant : ${ens.label}`);
    }
    if (filtreDepartement !== "TOUS") {
      const dept = departements.find((d) => d.id === filtreDepartement);
      if (dept) parts.push(`Département : ${dept.label}`);
    }
    return parts.length > 0 ? parts.join(" · ") : "Aucun filtre (toutes les classes et spécialités)";
  }, [
    filtreClasse,
    filtreSpecialite,
    filtreEnseignant,
    filtreDepartement,
    enseignants,
    departements,
  ]);

  async function genererEtTelecharger(format: "pdf" | "xlsx") {
    setTelechargementEnCours(true);
    try {
      const url = `/api/exports/emploi-du-temps?${exportQuery}&format=${format}`;
      const res = await fetch(url);
      if (!res.ok) {
        let message = "Erreur lors de la génération du fichier.";
        try {
          const data = (await res.json()) as { erreur?: string };
          if (data.erreur) message = data.erreur;
        } catch {
          // ignore
        }
        toast.error(message);
        return;
      }

      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const lien = document.createElement("a");
      lien.href = blobUrl;
      lien.download = `remedia_emploi_du_temps_${anneeLibelle}.${format}`;
      document.body.appendChild(lien);
      lien.click();
      lien.remove();
      URL.revokeObjectURL(blobUrl);

      toast.success(
        format === "pdf"
          ? "Emploi du temps PDF généré et téléchargé."
          : "Emploi du temps Excel généré et téléchargé.",
      );
      setApercuFormat(null);
    } catch {
      toast.error("Impossible de contacter le serveur pour générer l'export.");
    } finally {
      setTelechargementEnCours(false);
    }
  }

  return (
    <div className="w-full min-w-0 space-y-4 sm:space-y-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-lg font-bold tracking-tight sm:text-xl lg:text-2xl">Emploi du temps</h1>
          <p className="text-xs text-muted-foreground sm:text-sm">
            Année scolaire{" "}
            <span className="font-medium text-foreground">{anneeLibelle}</span> · Emploi du
            temps type défini par les créneaux horaires (identique chaque semaine)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setApercuFormat("pdf")}
          >
            <FileText className="h-4 w-4" />
            Aperçu &amp; PDF
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setApercuFormat("xlsx")}
          >
            <FileSpreadsheet className="h-4 w-4" />
            Aperçu &amp; Excel
          </Button>
        </div>
      </div>

      {/* Filtres */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:flex lg:flex-wrap">
        <select
          aria-label="Filtrer par classe"
          value={filtreClasse}
          onChange={(e) => {
            const nextClasse = e.target.value;
            setFiltreClasse(nextClasse);
            if (
              filtreSpecialite !== "TOUTES" &&
              filtreSpecialite !== FILTRE_TRONC_COMMUN
            ) {
              const specs = listerSpecialitesEdt(couplesSupplementaires, nextClasse);
              const valide = specs.some(
                (s) => s.toUpperCase() === filtreSpecialite.toUpperCase(),
              );
              if (!valide) setFiltreSpecialite("TOUTES");
            }
          }}
          className="h-9 w-full rounded-md border border-input bg-card px-2.5 text-xs sm:text-sm lg:w-auto lg:px-3"
        >
          <option value="TOUTES">Toutes les classes</option>
          {CLASSES_SOCLES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          aria-label="Filtrer par spécialité"
          value={filtreSpecialite}
          onChange={(e) => setFiltreSpecialite(e.target.value)}
          className="h-9 w-full rounded-md border border-input bg-card px-2.5 text-xs sm:text-sm lg:w-auto lg:px-3"
        >
          <option value="TOUTES">Toutes les spécialités</option>
          <option value={FILTRE_TRONC_COMMUN}>Tronc commun</option>
          {specialitesDisponibles.map((spec) => (
            <option key={spec} value={spec}>
              {spec}
            </option>
          ))}
        </select>

        <select
          aria-label="Filtrer par enseignant"
          value={filtreEnseignant}
          onChange={(e) => setFiltreEnseignant(e.target.value)}
          className="h-9 w-full rounded-md border border-input bg-card px-2.5 text-xs sm:text-sm lg:w-auto lg:px-3"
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
          className="h-9 w-full rounded-md border border-input bg-card px-2.5 text-xs sm:text-sm lg:w-auto lg:px-3"
        >
          <option value="TOUS">Tous les départements</option>
          {departements.map((d) => (
            <option key={d.id} value={d.id}>
              {d.label}
            </option>
          ))}
        </select>
      </div>

      {/* Grille double entrée : Classe & Spécialité × Jours de la semaine */}
      <div className="w-full min-w-0 overflow-hidden rounded-lg border bg-card shadow-xs">
        <div className="w-full overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-xs">
          <thead>
            <tr className="border-b bg-muted/60">
              <th className="sticky left-0 z-20 min-w-[78px] border-r bg-muted/95 px-3 py-2.5 text-left font-semibold uppercase tracking-wide text-foreground backdrop-blur-xs">
                Classe
              </th>
              <th className="sticky left-[78px] z-20 min-w-[105px] border-r bg-muted/95 px-3 py-2.5 text-left font-semibold uppercase tracking-wide text-foreground backdrop-blur-xs">
                Spécialité
              </th>
              {joursAffiches.map((j) => (
                <th
                  key={j.numero}
                  className="min-w-[140px] border-r px-3 py-2.5 text-left font-semibold text-foreground last:border-r-0"
                >
                  {j.libelle}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y">
            {lignesAffichees.map((ligne) => (
              <tr key={ligne.cle} className="align-top hover:bg-muted/20">
                <th className="sticky left-0 z-10 min-w-[78px] border-r bg-card px-3 py-3 text-left font-semibold text-primary">
                  {ligne.classe}
                </th>
                <th className="sticky left-[78px] z-10 min-w-[105px] border-r bg-card px-3 py-3 text-left font-medium text-foreground">
                  {ligne.specialite ? (
                    <Badge variant="outline">{ligne.specialite}</Badge>
                  ) : (
                    <span className="text-xs font-normal text-muted-foreground">
                      Tronc commun
                    </span>
                  )}
                </th>
                {joursAffiches.map((j) => {
                  const items = getCreneauxCelluleEdt(creneauxFiltres, ligne, j.numero);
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
                            const estTroncCommun =
                              item.specialite === null && ligne.specialite !== null;
                            return (
                              <Link
                                key={`${ligne.cle}-${item.id}`}
                                href="/cours?onglet=cours"
                                className={cn(
                                  "block rounded-md border p-2 transition-colors hover:border-primary/60",
                                  estTroncCommun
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
                                {estTroncCommun && (
                                  <div className="mt-1">
                                    <Badge variant="outline" className="px-1.5 py-0 text-[10px]">
                                      Tronc commun {item.classe}
                                    </Badge>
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

      {/* Modal d'aperçu avant génération PDF / Excel */}
      <Dialog
        open={apercuFormat !== null}
        onOpenChange={(o) => !o && !telechargementEnCours && setApercuFormat(null)}
      >
        <DialogContent className="max-w-5xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Eye className="h-5 w-5 text-primary" />
              {apercuFormat === "pdf"
                ? "Aperçu avant génération du PDF"
                : "Aperçu avant génération du fichier Excel (.xlsx)"}
            </DialogTitle>
            <DialogDescription>
              Vérifiez les données ci-dessous avant de générer et télécharger le document.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            {/* En-tête aperçu fidèle au document exporté */}
            <div
              className={cn(
                "rounded-md border px-4 py-3",
                apercuFormat === "pdf"
                  ? "border-emerald-900/20 bg-emerald-950/5 dark:bg-emerald-950/30"
                  : "border-border bg-muted/40",
              )}
            >
              <p className="text-sm font-bold text-primary">
                {APP_IDENTITY.nom} — Emploi du temps hebdomadaire ({anneeLibelle})
              </p>
              <p className="text-xs text-muted-foreground">
                Emploi du temps type défini par les créneaux horaires · {APP_IDENTITY.signature}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Filtres : <span className="font-medium text-foreground">{resumeFiltresActifs}</span>{" "}
                · {grilleApercu.lignesFormatees.length} ligne(s)
                {apercuFormat === "pdf" ? " · Format A4 Paysage" : " · Feuille « Emploi du temps »"}
              </p>
            </div>

            {/* Tableau d'aperçu identique à l'export */}
            <div className="max-h-[55vh] overflow-auto rounded-md border bg-card">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="bg-[#14532d] text-white">
                    {grilleApercu.entetes.map((h) => (
                      <th
                        key={h}
                        className="sticky top-0 border border-emerald-900/40 bg-[#14532d] px-2.5 py-2 text-left font-semibold"
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {grilleApercu.lignesFormatees.map((row, idx) => (
                    <tr
                      key={`${row.classe}-${row.specialite}-${idx}`}
                      className={cn(
                        "align-top",
                        idx % 2 === 1 ? "bg-[#f7faf8] dark:bg-muted/30" : "bg-card",
                      )}
                    >
                      <td className="border border-border px-2.5 py-2 font-semibold text-primary">
                        {row.classe}
                      </td>
                      <td className="border border-border px-2.5 py-2 font-medium">
                        {row.specialite}
                      </td>
                      {row.cellules.map((cel, cIdx) => (
                        <td
                          key={cIdx}
                          className="border border-border px-2.5 py-2 whitespace-pre-line text-[11px]"
                        >
                          {cel}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={telechargementEnCours}
              onClick={() => setApercuFormat(null)}
            >
              Fermer
            </Button>
            {apercuFormat && (
              <Button
                type="button"
                disabled={telechargementEnCours}
                onClick={() => genererEtTelecharger(apercuFormat)}
              >
                <Download className="h-4 w-4" />
                {telechargementEnCours
                  ? "Génération en cours..."
                  : apercuFormat === "pdf"
                    ? "Générer et télécharger le PDF"
                    : "Générer et télécharger l'Excel"}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
