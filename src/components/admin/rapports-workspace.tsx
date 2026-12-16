"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Download, Eye, FileSpreadsheet, FileText } from "lucide-react";
import { toast } from "sonner";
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
import {
  APP_IDENTITY,
  CLASSES_SOCLES,
  correspondFiltreCoursClasseSpecialite,
  FILTRE_TRONC_COMMUN,
  listerSpecialitesPourCours,
} from "@/lib/constants";
import type { RapportPeriodiqueData } from "@/lib/services/rapport.service";
import { cn } from "@/lib/utils";

export function RapportsWorkspace({
  rapport,
  dateDebutIso,
  dateFinIso,
  labelPeriode,
  anneeDebutIso,
  anneeFinIso,
  aujourdHuiIso,
}: {
  rapport: RapportPeriodiqueData;
  dateDebutIso: string;
  dateFinIso: string;
  labelPeriode: string;
  anneeDebutIso: string;
  anneeFinIso: string;
  aujourdHuiIso: string;
}) {
  const router = useRouter();
  const [debut, setDebut] = useState(dateDebutIso);
  const [fin, setFin] = useState(dateFinIso);
  const [label, setLabel] = useState(labelPeriode);

  const [filtreClasse, setFiltreClasse] = useState("TOUTES");
  const [filtreSpecialite, setFiltreSpecialite] = useState("TOUTES");
  const [apercuFormat, setApercuFormat] = useState<"pdf" | "xlsx" | null>(null);
  const [telechargementEnCours, setTelechargementEnCours] = useState(false);

  function appliquer(d1: string, d2: string, libelle: string) {
    setDebut(d1);
    setFin(d2);
    setLabel(libelle);
    router.push(
      `/admin/rapports?dateDebut=${encodeURIComponent(d1)}&dateFin=${encodeURIComponent(d2)}&label=${encodeURIComponent(libelle)}`,
    );
  }

  function moisCourant() {
    const [y, m] = aujourdHuiIso.split("-").map(Number);
    const d1 = `${y}-${String(m).padStart(2, "0")}-01`;
    const finMois = new Date(Date.UTC(y!, m!, 0)).toISOString().slice(0, 10);
    appliquer(d1, finMois, "Bilan mensuel");
  }

  function trimestreEnCours() {
    const [y, m] = aujourdHuiIso.split("-").map(Number);
    const qStartMonth = Math.floor((m! - 1) / 3) * 3 + 1;
    const d1 = `${y}-${String(qStartMonth).padStart(2, "0")}-01`;
    const finQ = new Date(Date.UTC(y!, qStartMonth + 2, 0)).toISOString().slice(0, 10);
    appliquer(d1, finQ, "Bilan trimestriel");
  }

  function anneeEntiere() {
    appliquer(anneeDebutIso, anneeFinIso, "Bilan annuel");
  }

  const couplesDisponibles = useMemo(() => {
    const items = [
      ...rapport.presencesParClasse,
      ...rapport.examens.flatMap((ex) => ex.resultatsParClasse),
    ];
    return items.map((c) => ({ classe: c.classe, specialite: c.specialite }));
  }, [rapport]);

  const { aTroncCommun, specialites: specialitesDisponibles } = useMemo(
    () => listerSpecialitesPourCours(couplesDisponibles, filtreClasse),
    [couplesDisponibles, filtreClasse],
  );

  const presencesFiltrees = useMemo(
    () =>
      rapport.presencesParClasse.filter((c) =>
        correspondFiltreCoursClasseSpecialite(c, filtreClasse, filtreSpecialite),
      ),
    [rapport.presencesParClasse, filtreClasse, filtreSpecialite],
  );

  const examensFiltres = useMemo(
    () =>
      rapport.examens.map((ex) => ({
        ...ex,
        resultatsParClasse: ex.resultatsParClasse.filter((c) =>
          correspondFiltreCoursClasseSpecialite(c, filtreClasse, filtreSpecialite),
        ),
      })),
    [rapport.examens, filtreClasse, filtreSpecialite],
  );

  const periodeModifieeNonActualisee =
    debut !== dateDebutIso || fin !== dateFinIso || label !== labelPeriode;

  const exportUrlBase = useMemo(() => {
    const p = new URLSearchParams({
      dateDebut: dateDebutIso,
      dateFin: dateFinIso,
      label: labelPeriode,
    });
    if (filtreClasse !== "TOUTES") p.set("classe", filtreClasse);
    if (filtreSpecialite !== "TOUTES") p.set("specialite", filtreSpecialite);
    return `/api/exports/rapport?${p.toString()}`;
  }, [dateDebutIso, dateFinIso, labelPeriode, filtreClasse, filtreSpecialite]);

  async function genererEtTelecharger(format: "pdf" | "xlsx") {
    setTelechargementEnCours(true);
    try {
      const response = await fetch(`${exportUrlBase}&format=${format}`);
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as { erreur?: string } | null;
        throw new Error(data?.erreur ?? "Impossible de générer le rapport.");
      }

      const blob = await response.blob();
      const disposition = response.headers.get("content-disposition") ?? "";
      const matchNom = disposition.match(/filename="([^"]+)"/);
      const nomFichier =
        matchNom?.[1] ?? `remedia_rapport_${dateDebutIso}_${dateFinIso}.${format}`;

      const url = URL.createObjectURL(blob);
      const lien = document.createElement("a");
      lien.href = url;
      lien.download = nomFichier;
      document.body.appendChild(lien);
      lien.click();
      lien.remove();
      URL.revokeObjectURL(url);

      toast.success(
        format === "pdf" ? "Rapport PDF généré et téléchargé." : "Rapport Excel généré et téléchargé.",
      );
      setApercuFormat(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erreur lors de l'export.");
    } finally {
      setTelechargementEnCours(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Rapports périodiques</h1>
          <p className="text-sm text-muted-foreground">
            Bilans présentables au bureau du CRECK ({rapport.anneeLibelle}) : du{" "}
            {rapport.dateDebutFr} au {rapport.dateFinFr}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button type="button" onClick={() => setApercuFormat("pdf")}>
            <FileText className="h-4 w-4" />
            Générer PDF
          </Button>
          <Button type="button" variant="outline" onClick={() => setApercuFormat("xlsx")}>
            <FileSpreadsheet className="h-4 w-4" />
            Générer Excel
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Sélection rapide de période</CardTitle>
          <CardDescription>Choisissez un format standard ou une période personnalisée</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" onClick={moisCourant}>
              Bilan mensuel (mois en cours)
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={trimestreEnCours}>
              Bilan trimestriel
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={anneeEntiere}>
              Année complète
            </Button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              appliquer(debut, fin, label || "Bilan personnalisé");
            }}
            className="grid gap-3 sm:grid-cols-4"
          >
            <div className="space-y-1">
              <Label htmlFor="rap-lib">Titre du bilan</Label>
              <Input
                id="rap-lib"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="rap-deb">Du</Label>
              <Input
                id="rap-deb"
                type="date"
                value={debut}
                onChange={(e) => setDebut(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="rap-fin">Au</Label>
              <Input
                id="rap-fin"
                type="date"
                value={fin}
                onChange={(e) => setFin(e.target.value)}
              />
            </div>
            <div className="flex items-end">
              <Button type="submit" variant="secondary" className="w-full">
                Actualiser l&apos;aperçu
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Aperçu du bilan */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Effectifs</CardDescription>
            <CardTitle>
              {rapport.effectifs.actifs} actifs / {rapport.effectifs.total}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Inscriptions sur la période : {rapport.effectifs.inscriptionsPeriode}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Badges d&apos;accès (actifs)</CardDescription>
            <CardTitle>
              {rapport.badges.actifsAvecBadge} / {rapport.effectifs.actifs} ({rapport.badges.tauxActifs} %)
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Sans badge : {rapport.badges.actifsSansBadge} · Total produits : {rapport.badges.totalAvecBadge}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Séances sur la période</CardDescription>
            <CardTitle>{rapport.seances.total} séances</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-1.5 text-xs">
            <Badge variant="success">Tenues : {rapport.seances.tenues}</Badge>
            <Badge variant="destructive">Annulées : {rapport.seances.annulees}</Badge>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Taux de présence global</CardDescription>
            <CardTitle>{rapport.presencesGlobal.tauxPresence} %</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {rapport.presencesGlobal.presents} présent(s) sur {rapport.presencesGlobal.total}{" "}
            pointage(s)
          </CardContent>
        </Card>
      </div>

      {/* Filtres par classe & spécialité pour les tableaux détaillés */}
      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label="Filtrer les rapports par classe"
          value={filtreClasse}
          onChange={(e) => {
            const nextClasse = e.target.value;
            setFiltreClasse(nextClasse);
            if (filtreSpecialite !== "TOUTES") {
              const dispo = listerSpecialitesPourCours(couplesDisponibles, nextClasse);
              const valide =
                filtreSpecialite === FILTRE_TRONC_COMMUN
                  ? dispo.aTroncCommun
                  : dispo.specialites.some(
                      (s) => s.toUpperCase() === filtreSpecialite.toUpperCase(),
                    );
              if (!valide) setFiltreSpecialite("TOUTES");
            }
          }}
          className="h-9 rounded-md border border-input bg-card px-3 text-sm"
        >
          <option value="TOUTES">Toutes les classes</option>
          {CLASSES_SOCLES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          aria-label="Filtrer les rapports par spécialité"
          value={filtreSpecialite}
          onChange={(e) => setFiltreSpecialite(e.target.value)}
          className="h-9 rounded-md border border-input bg-card px-3 text-sm"
        >
          <option value="TOUTES">Toutes les spécialités</option>
          {aTroncCommun && <option value={FILTRE_TRONC_COMMUN}>Sans spécialité</option>}
          {specialitesDisponibles.map((spec) => (
            <option key={spec} value={spec}>
              {spec}
            </option>
          ))}
        </select>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Effectifs et présence par classe et spécialité</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Classe</TableHead>
                <TableHead>Spécialité</TableHead>
                <TableHead>Effectif actif</TableHead>
                <TableHead>Badges (Prod. / Sans)</TableHead>
                <TableHead>Pointages</TableHead>
                <TableHead>Présents</TableHead>
                <TableHead>Absents</TableHead>
                <TableHead>Taux</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {presencesFiltrees.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="h-16 text-center text-muted-foreground">
                    Aucune donnée de présence pour cette sélection.
                  </TableCell>
                </TableRow>
              ) : (
                presencesFiltrees.map((c) => (
                  <TableRow key={c.cle}>
                    <TableCell className="font-medium">{c.classe}</TableCell>
                    <TableCell>
                      {c.specialite ? (
                        <Badge variant="outline">{c.specialite}</Badge>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>{c.effectifActif}</TableCell>
                    <TableCell className="text-xs">
                      <span className="font-medium text-emerald-700 dark:text-emerald-400">
                        {c.badgesProduits}
                      </span>{" "}
                      /{" "}
                      <span className="text-amber-700 dark:text-amber-300">
                        {c.badgesManquants}
                      </span>
                    </TableCell>
                    <TableCell>{c.totalPointages}</TableCell>
                    <TableCell>{c.presents}</TableCell>
                    <TableCell>{c.absents}</TableCell>
                    <TableCell className="font-semibold">{c.tauxPresence} %</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Bilan des examens par classe et spécialité</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          {examensFiltres.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Aucun examen enregistré pour cette année.
            </p>
          ) : (
            examensFiltres.map((ex) => (
              <div key={ex.id} className="space-y-2">
                <p className="text-sm font-semibold">
                  {ex.nom}{" "}
                  <span className="font-normal text-muted-foreground">
                    ({ex.dateDebutFr} — {ex.dateFinFr})
                  </span>
                </p>
                {ex.resultatsParClasse.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    Aucun résultat disponible pour la sélection.
                  </p>
                ) : (
                  <div className="rounded-md border">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Classe</TableHead>
                          <TableHead>Spécialité</TableHead>
                          <TableHead>Effectif</TableHead>
                          <TableHead>Admis</TableHead>
                          <TableHead>Refusés</TableHead>
                          <TableHead>Incomplets</TableHead>
                          <TableHead>Réussite</TableHead>
                          <TableHead>Moyenne</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {ex.resultatsParClasse.map((c) => (
                          <TableRow key={`${ex.id}-${c.cle}`}>
                            <TableCell className="font-medium">{c.classe}</TableCell>
                            <TableCell>
                              {c.specialite ? (
                                <Badge variant="outline">{c.specialite}</Badge>
                              ) : (
                                <span className="text-xs text-muted-foreground">—</span>
                              )}
                            </TableCell>
                            <TableCell>{c.total}</TableCell>
                            <TableCell className="text-emerald-700 dark:text-emerald-400">
                              {c.admis}
                            </TableCell>
                            <TableCell className="text-destructive">{c.refuses}</TableCell>
                            <TableCell>{c.incomplets}</TableCell>
                            <TableCell className="font-semibold">{c.tauxReussite} %</TableCell>
                            <TableCell className="font-mono">
                              {c.moyenneClasse !== null ? `${c.moyenneClasse.toFixed(2)}/20` : "—"}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* Modal d'aperçu complet avant génération PDF / Excel */}
      <Dialog
        open={apercuFormat !== null}
        onOpenChange={(o) => !o && !telechargementEnCours && setApercuFormat(null)}
      >
        <DialogContent className="max-w-5xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Eye className="h-5 w-5 text-primary" />
              {apercuFormat === "pdf"
                ? "Aperçu du rapport périodique (PDF)"
                : "Aperçu du rapport périodique (Excel .xlsx)"}
            </DialogTitle>
            <DialogDescription>
              Vérifiez l&apos;ensemble des sections ci-dessous avant de générer et télécharger le
              rapport.
            </DialogDescription>
          </DialogHeader>

          <div className="max-h-[65vh] space-y-4 overflow-y-auto pr-1">
            {periodeModifieeNonActualisee && (
              <div className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <p>
                  Les paramètres de période ont été modifiés dans le formulaire. Cliquez sur «
                  Actualiser l&apos;aperçu » pour recalculer le rapport sur ces nouvelles dates.
                </p>
              </div>
            )}

            <div
              className={cn(
                "rounded-md border px-4 py-3",
                apercuFormat === "pdf"
                  ? "border-emerald-900/20 bg-emerald-950/5 dark:bg-emerald-950/30"
                  : "border-border bg-muted/40",
              )}
            >
              <p className="text-sm font-bold text-primary">
                {APP_IDENTITY.nom} — {rapport.periodeLabel}
              </p>
              <p className="text-xs text-muted-foreground">
                Année scolaire {rapport.anneeLibelle} · Du {rapport.dateDebutFr} au{" "}
                {rapport.dateFinFr} · {APP_IDENTITY.signature}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {apercuFormat === "pdf"
                  ? "Document A4 Portrait (3 sections)"
                  : "Classeur 3 onglets : « Synthèse CRECK », « Présences par classe », « Examens »"}
                {(filtreClasse !== "TOUTES" || filtreSpecialite !== "TOUTES") &&
                  ` · Filtre actif : ${filtreClasse !== "TOUTES" ? filtreClasse : "Toutes classes"}${
                    filtreSpecialite !== "TOUTES"
                      ? ` / ${filtreSpecialite === FILTRE_TRONC_COMMUN ? "Sans spécialité" : filtreSpecialite}`
                      : ""
                  }`}
              </p>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-bold uppercase tracking-wide text-primary">
                1. Synthèse générale
              </p>
              <div className="grid gap-2 text-xs sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-md border bg-muted/30 p-2.5">
                  <p className="font-semibold">Effectif total : {rapport.effectifs.total}</p>
                  <p className="text-muted-foreground">
                    Actifs : {rapport.effectifs.actifs} · Suspendus : {rapport.effectifs.suspendus}{" "}
                    · Exclus : {rapport.effectifs.exclus}
                  </p>
                  <p className="text-muted-foreground">
                    Inscriptions période : {rapport.effectifs.inscriptionsPeriode}
                  </p>
                </div>
                <div className="rounded-md border bg-muted/30 p-2.5">
                  <p className="font-semibold">
                    Badges (actifs) : {rapport.badges.actifsAvecBadge} / {rapport.effectifs.actifs}
                  </p>
                  <p className="text-muted-foreground">
                    Couverture : {rapport.badges.tauxActifs} %
                  </p>
                  <p className="text-muted-foreground">
                    Sans badge : {rapport.badges.actifsSansBadge}
                  </p>
                </div>
                <div className="rounded-md border bg-muted/30 p-2.5">
                  <p className="font-semibold">Séances période : {rapport.seances.total}</p>
                  <p className="text-muted-foreground">
                    Tenues : {rapport.seances.tenues} · Planifiées : {rapport.seances.planifiees}
                  </p>
                  <p className="text-muted-foreground">
                    Reportées : {rapport.seances.reportees} · Annulées : {rapport.seances.annulees}
                  </p>
                </div>
                <div className="rounded-md border bg-muted/30 p-2.5">
                  <p className="font-semibold">
                    Taux de présence : {rapport.presencesGlobal.tauxPresence} %
                  </p>
                  <p className="text-muted-foreground">
                    Pointages : {rapport.presencesGlobal.total}
                  </p>
                  <p className="text-muted-foreground">
                    Présents : {rapport.presencesGlobal.presents} · Absents :{" "}
                    {rapport.presencesGlobal.absents}
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-bold uppercase tracking-wide text-primary">
                2. Effectifs et présence par classe et spécialité ({presencesFiltrees.length}{" "}
                ligne(s))
              </p>
              <div className="overflow-x-auto rounded-md border">
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#14532d] text-white">
                      <th className="border border-emerald-900/40 px-2.5 py-1.5 text-left">
                        Classe
                      </th>
                      <th className="border border-emerald-900/40 px-2.5 py-1.5 text-left">
                        Spécialité
                      </th>
                      <th className="border border-emerald-900/40 px-2.5 py-1.5 text-left">
                        Effectif actif
                      </th>
                      <th className="border border-emerald-900/40 px-2.5 py-1.5 text-left">
                        Badges
                      </th>
                      <th className="border border-emerald-900/40 px-2.5 py-1.5 text-left">
                        Pointages
                      </th>
                      <th className="border border-emerald-900/40 px-2.5 py-1.5 text-left">
                        Présents
                      </th>
                      <th className="border border-emerald-900/40 px-2.5 py-1.5 text-left">
                        Absents
                      </th>
                      <th className="border border-emerald-900/40 px-2.5 py-1.5 text-left">
                        Taux
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {presencesFiltrees.map((c, idx) => (
                      <tr
                        key={c.cle}
                        className={idx % 2 === 1 ? "bg-[#f7faf8] dark:bg-muted/30" : "bg-card"}
                      >
                        <td className="border border-border px-2.5 py-1.5 font-medium">
                          {c.classe}
                        </td>
                        <td className="border border-border px-2.5 py-1.5">
                          {c.specialite ?? "—"}
                        </td>
                        <td className="border border-border px-2.5 py-1.5">{c.effectifActif}</td>
                        <td className="border border-border px-2.5 py-1.5">
                          {c.badgesProduits}/{c.effectifActif}
                        </td>
                        <td className="border border-border px-2.5 py-1.5">{c.totalPointages}</td>
                        <td className="border border-border px-2.5 py-1.5">{c.presents}</td>
                        <td className="border border-border px-2.5 py-1.5">{c.absents}</td>
                        <td className="border border-border px-2.5 py-1.5 font-semibold">
                          {c.tauxPresence} %
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wide text-primary">
                3. Bilan des examens
              </p>
              {examensFiltres.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Aucun examen enregistré pour cette année.
                </p>
              ) : (
                examensFiltres.map((ex) => (
                  <div key={ex.id} className="space-y-1">
                    <p className="text-xs font-semibold">
                      {ex.nom} ({ex.dateDebutFr} — {ex.dateFinFr})
                    </p>
                    {ex.resultatsParClasse.length === 0 ? (
                      <p className="text-xs italic text-muted-foreground">
                        Aucun résultat disponible pour cette sélection.
                      </p>
                    ) : (
                      <div className="overflow-x-auto rounded-md border">
                        <table className="w-full border-collapse text-xs">
                          <thead>
                            <tr className="bg-[#14532d] text-white">
                              <th className="border border-emerald-900/40 px-2 py-1.5 text-left">
                                Classe
                              </th>
                              <th className="border border-emerald-900/40 px-2 py-1.5 text-left">
                                Spécialité
                              </th>
                              <th className="border border-emerald-900/40 px-2 py-1.5 text-left">
                                Effectif
                              </th>
                              <th className="border border-emerald-900/40 px-2 py-1.5 text-left">
                                Admis
                              </th>
                              <th className="border border-emerald-900/40 px-2 py-1.5 text-left">
                                Refusés
                              </th>
                              <th className="border border-emerald-900/40 px-2 py-1.5 text-left">
                                Incomplets
                              </th>
                              <th className="border border-emerald-900/40 px-2 py-1.5 text-left">
                                Réussite
                              </th>
                              <th className="border border-emerald-900/40 px-2 py-1.5 text-left">
                                Moyenne
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {ex.resultatsParClasse.map((c, idx) => (
                              <tr
                                key={`${ex.id}-${c.cle}`}
                                className={
                                  idx % 2 === 1 ? "bg-[#f7faf8] dark:bg-muted/30" : "bg-card"
                                }
                              >
                                <td className="border border-border px-2 py-1.5 font-medium">
                                  {c.classe}
                                </td>
                                <td className="border border-border px-2 py-1.5">
                                  {c.specialite ?? "—"}
                                </td>
                                <td className="border border-border px-2 py-1.5">{c.total}</td>
                                <td className="border border-border px-2 py-1.5">{c.admis}</td>
                                <td className="border border-border px-2.5 py-1.5">{c.refuses}</td>
                                <td className="border border-border px-2 py-1.5">{c.incomplets}</td>
                                <td className="border border-border px-2 py-1.5 font-semibold">
                                  {c.tauxReussite} %
                                </td>
                                <td className="border border-border px-2 py-1.5 font-mono">
                                  {c.moyenneClasse !== null
                                    ? `${c.moyenneClasse.toFixed(2)}/20`
                                    : "—"}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                ))
              )}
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

