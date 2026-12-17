"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Award,
  ClipboardEdit,
  Download,
  Eye,
  FileText,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  creerEvaluationAction,
  enregistrerExamenAction,
  supprimerEvaluationAction,
  supprimerExamenAction,
} from "@/actions/examens";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
  CLASSES_SOCLES,
  FILTRE_TRONC_COMMUN,
  formaterClasseSpecialite,
  listerSpecialitesPourCours,
  type ClasseSocleNom,
} from "@/lib/constants";
import {
  filtrerEvaluationsExamen,
  type StatutEvaluation,
} from "@/lib/services/notes.service";
import type { FicheReportEvaluationInput } from "@/lib/services/exports/pdf-export.service";

export interface EvaluationExamenDto {
  id: string;
  coursPlanifieId: string;
  matiereNom: string;
  classe: ClasseSocleNom;
  specialite: string | null;
  coefficient: number;
  enseignantNomComplet: string;
  nbNotesSaisies: number;
  nbApprenantsAttendus: number;
  statut: StatutEvaluation;
}

const BADGE_STATUT_EVAL: Record<
  StatutEvaluation,
  { label: string; variant: "success" | "warning" | "secondary" }
> = {
  REMPLIE: { label: "Remplie", variant: "success" },
  INCOMPLETE: { label: "Incomplète", variant: "warning" },
  VIDE: { label: "Vide", variant: "secondary" },
};

function FiltresEvaluationsBar({
  evaluationsSource,
  filtreClasse,
  onClasseChange,
  filtreSpecialite,
  onSpecialiteChange,
  filtreStatut,
  onStatutChange,
  onReinitialiser,
  compteurLabel,
}: {
  evaluationsSource: readonly EvaluationExamenDto[];
  filtreClasse: string;
  onClasseChange: (val: string) => void;
  filtreSpecialite: string;
  onSpecialiteChange: (val: string) => void;
  filtreStatut: string;
  onStatutChange: (val: string) => void;
  onReinitialiser: () => void;
  compteurLabel?: string;
}) {
  const { aTroncCommun, specialites: specialitesDisponibles } = useMemo(
    () => listerSpecialitesPourCours(evaluationsSource, filtreClasse),
    [evaluationsSource, filtreClasse],
  );

  const filtreActif =
    filtreClasse !== "TOUTES" || filtreSpecialite !== "TOUTES" || filtreStatut !== "TOUS";

  return (
    <div className="flex flex-wrap items-center gap-2">
      <select
        aria-label="Filtrer par classe"
        value={filtreClasse}
        onChange={(e) => {
          const nextClasse = e.target.value;
          onClasseChange(nextClasse);
          if (filtreSpecialite !== "TOUTES") {
            const dispo = listerSpecialitesPourCours(evaluationsSource, nextClasse);
            const valide =
              filtreSpecialite === FILTRE_TRONC_COMMUN
                ? dispo.aTroncCommun
                : dispo.specialites.some(
                    (s) => s.toUpperCase() === filtreSpecialite.toUpperCase(),
                  );
            if (!valide) onSpecialiteChange("TOUTES");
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
        aria-label="Filtrer par spécialité"
        value={filtreSpecialite}
        onChange={(e) => onSpecialiteChange(e.target.value)}
        className="h-9 rounded-md border border-input bg-card px-3 text-sm"
      >
        <option value="TOUTES">Toutes les spécialités</option>
        {aTroncCommun && <option value={FILTRE_TRONC_COMMUN}>Tronc commun</option>}
        {specialitesDisponibles.map((spec) => (
          <option key={spec} value={spec}>
            {spec}
          </option>
        ))}
      </select>

      <select
        aria-label="Filtrer par statut des évaluations"
        value={filtreStatut}
        onChange={(e) => onStatutChange(e.target.value)}
        className="h-9 rounded-md border border-input bg-card px-3 text-sm"
      >
        <option value="TOUS">Tous les statuts</option>
        <option value="REMPLIE">Remplies</option>
        <option value="INCOMPLETE">Incomplètes</option>
        <option value="VIDE">Vides</option>
      </select>

      {filtreActif && (
        <Button type="button" variant="ghost" size="sm" onClick={onReinitialiser} className="h-9">
          <RotateCcw className="h-3.5 w-3.5" />
          Réinitialiser
        </Button>
      )}

      {compteurLabel && (
        <span className="text-xs text-muted-foreground sm:ml-auto">{compteurLabel}</span>
      )}
    </div>
  );
}

function ExamenCard({
  ex,
  evaluationsPreFiltrees,
  filtreGlobalClasse,
  filtreGlobalSpecialite,
  lectureSeule,
  coursOptionsCount,
  onOuvrirAjoutEvaluation,
  onOuvrirEditionExam,
  onDemanderSuppressionExam,
  onSupprimerEvaluation,
  onOuvrirFichesReport,
}: {
  ex: ExamenDto;
  evaluationsPreFiltrees: EvaluationExamenDto[];
  filtreGlobalClasse: string;
  filtreGlobalSpecialite: string;
  lectureSeule: boolean;
  coursOptionsCount: number;
  onOuvrirAjoutEvaluation: (ex: ExamenDto) => void;
  onOuvrirEditionExam: (ex: ExamenDto) => void;
  onDemanderSuppressionExam: (ex: ExamenDto) => void;
  onSupprimerEvaluation: (evalId: string) => void;
  onOuvrirFichesReport: (ex: ExamenDto) => void;
}) {
  const [filtreClasse, setFiltreClasse] = useState("TOUTES");
  const [filtreSpecialite, setFiltreSpecialite] = useState("TOUTES");
  const [filtreStatut, setFiltreStatut] = useState("TOUS");

  const evaluationsAffichees = useMemo(
    () =>
      filtrerEvaluationsExamen(evaluationsPreFiltrees, {
        classe: filtreClasse,
        specialite: filtreSpecialite,
        statut: filtreStatut,
      }),
    [evaluationsPreFiltrees, filtreClasse, filtreSpecialite, filtreStatut],
  );

  const decompteStatuts = useMemo(() => {
    let remplies = 0;
    let incomplets = 0;
    let vides = 0;
    for (const ev of ex.evaluations) {
      if (ev.statut === "REMPLIE") remplies++;
      else if (ev.statut === "INCOMPLETE") incomplets++;
      else vides++;
    }
    return { remplies, incomplets, vides };
  }, [ex.evaluations]);

  const resultatsHref = useMemo(() => {
    const p = new URLSearchParams();
    if (filtreGlobalClasse !== "TOUTES") {
      p.set("classe", filtreGlobalClasse);
    } else if (filtreClasse !== "TOUTES") {
      p.set("classe", filtreClasse);
    }
    const spec =
      filtreGlobalSpecialite !== "TOUTES"
        ? filtreGlobalSpecialite
        : filtreSpecialite !== "TOUTES"
          ? filtreSpecialite
          : null;
    if (spec && spec !== FILTRE_TRONC_COMMUN) {
      p.set("specialite", spec);
    }
    const qs = p.toString();
    return qs ? `/examens/${ex.id}/resultats?${qs}` : `/examens/${ex.id}/resultats`;
  }, [ex.id, filtreGlobalClasse, filtreGlobalSpecialite, filtreClasse, filtreSpecialite]);

  const filtreLocalActif =
    filtreClasse !== "TOUTES" || filtreSpecialite !== "TOUTES" || filtreStatut !== "TOUS";

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 border-b bg-muted/30 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="text-lg">{ex.nom}</CardTitle>
          <CardDescription>
            Du {ex.dateDebutFr} au {ex.dateFinFr} · {ex.evaluations.length} évaluation(s)
            {ex.evaluations.length > 0 &&
              ` (${decompteStatuts.remplies} remplie(s), ${decompteStatuts.incomplets} incomplète(s), ${decompteStatuts.vides} vide(s))`}
          </CardDescription>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild size="sm" variant="default">
            <Link href={resultatsHref}>
              <Award className="h-4 w-4" />
              Résultats par classe
            </Link>
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={ex.evaluations.length === 0}
            onClick={() => onOuvrirFichesReport(ex)}
          >
            <FileText className="h-4 w-4" />
            Fiches de report (PDF)
          </Button>
          {!lectureSeule && (
            <>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => onOuvrirAjoutEvaluation(ex)}
                disabled={coursOptionsCount === 0}
              >
                <Plus className="h-4 w-4" />
                Ajouter une évaluation
              </Button>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                aria-label={`Modifier ${ex.nom}`}
                onClick={() => onOuvrirEditionExam(ex)}
              >
                <Pencil className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                aria-label={`Supprimer ${ex.nom}`}
                onClick={() => onDemanderSuppressionExam(ex)}
                className="text-destructive hover:text-destructive"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-4 pt-4">
        {ex.evaluations.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Aucune évaluation ajoutée à cet examen.
          </p>
        ) : (
          <>
            <div className="rounded-lg border bg-muted/20 p-3">
              <FiltresEvaluationsBar
                evaluationsSource={evaluationsPreFiltrees}
                filtreClasse={filtreClasse}
                onClasseChange={setFiltreClasse}
                filtreSpecialite={filtreSpecialite}
                onSpecialiteChange={setFiltreSpecialite}
                filtreStatut={filtreStatut}
                onStatutChange={setFiltreStatut}
                onReinitialiser={() => {
                  setFiltreClasse("TOUTES");
                  setFiltreSpecialite("TOUTES");
                  setFiltreStatut("TOUS");
                }}
                compteurLabel={
                  filtreLocalActif || evaluationsPreFiltrees.length !== ex.evaluations.length
                    ? `${evaluationsAffichees.length} / ${ex.evaluations.length} évaluation(s)`
                    : undefined
                }
              />
            </div>

            {evaluationsAffichees.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Aucune évaluation ne correspond aux filtres sélectionnés.
              </p>
            ) : (
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {evaluationsAffichees.map((ev) => {
                  const badgeStatut = BADGE_STATUT_EVAL[ev.statut];
                  return (
                    <div
                      key={ev.id}
                      className="flex flex-col justify-between gap-3 rounded-lg border bg-card p-3.5"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-semibold">{ev.matiereNom}</p>
                            <p className="text-xs text-muted-foreground">
                              {ev.enseignantNomComplet} · Coeff. {ev.coefficient}
                            </p>
                          </div>
                          <div className="flex flex-col items-end gap-1">
                            <Badge variant="secondary">
                              {formaterClasseSpecialite(ev.classe, ev.specialite)}
                            </Badge>
                            <Badge variant={badgeStatut.variant}>{badgeStatut.label}</Badge>
                          </div>
                        </div>
                        <p className="mt-2 text-xs text-muted-foreground">
                          {ev.nbNotesSaisies} / {ev.nbApprenantsAttendus} note(s) saisie(s)
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-2 border-t pt-2.5">
                        <Button asChild size="sm" variant="outline" className="h-8 text-xs">
                          <Link href={`/examens/${ex.id}/evaluations/${ev.id}`}>
                            <ClipboardEdit className="h-3.5 w-3.5" />
                            {lectureSeule ? "Consulter" : "Saisir les notes"}
                          </Link>
                        </Button>
                        {!lectureSeule && (
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            aria-label="Supprimer l'évaluation"
                            onClick={() => onSupprimerEvaluation(ev.id)}
                            className="h-8 w-8 text-destructive hover:text-destructive"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

export interface ExamenDto {
  id: string;
  nom: string;
  dateDebutIso: string;
  dateFinIso: string;
  dateDebutFr: string;
  dateFinFr: string;
  evaluations: EvaluationExamenDto[];
}

export interface CoursOptionDto {
  id: string;
  label: string;
}

export function ExamensWorkspace({
  examens,
  coursOptions,
  anneeLibelle,
  anneeScolaireId,
  anneeCloturee,
  estAdmin,
  dateAujourdHuiIso,
}: {
  examens: ExamenDto[];
  coursOptions: CoursOptionDto[];
  anneeLibelle: string;
  anneeScolaireId: string;
  anneeCloturee: boolean;
  estAdmin: boolean;
  dateAujourdHuiIso: string;
}) {
  const router = useRouter();
  const [enCours, startTransition] = useTransition();
  const lectureSeule = anneeCloturee && !estAdmin;

  // Filtres globaux des examens
  const [rechercheExam, setRechercheExam] = useState("");
  const [filtreExamClasse, setFiltreExamClasse] = useState("TOUTES");
  const [filtreExamSpecialite, setFiltreExamSpecialite] = useState("TOUTES");
  const [filtreExamStatut, setFiltreExamStatut] = useState("TOUS");

  const toutesEvaluations = useMemo(
    () => examens.flatMap((ex) => ex.evaluations),
    [examens],
  );

  const filtreGlobalActif =
    rechercheExam.trim() !== "" ||
    filtreExamClasse !== "TOUTES" ||
    filtreExamSpecialite !== "TOUTES" ||
    filtreExamStatut !== "TOUS";

  const examensFiltres = useMemo(() => {
    const q = rechercheExam.trim().toLowerCase();
    const filtreEvalGlobalActif =
      filtreExamClasse !== "TOUTES" ||
      filtreExamSpecialite !== "TOUTES" ||
      filtreExamStatut !== "TOUS";

    return examens
      .map((ex) => {
        const evaluationsPreFiltrees = filtrerEvaluationsExamen(ex.evaluations, {
          classe: filtreExamClasse,
          specialite: filtreExamSpecialite,
          statut: filtreExamStatut,
        });

        const examNomMatch = !q || ex.nom.toLowerCase().includes(q);
        const evalTextMatch = (ev: EvaluationExamenDto) => {
          if (!q) return true;
          const libClasse = formaterClasseSpecialite(ev.classe, ev.specialite).toLowerCase();
          return (
            ev.matiereNom.toLowerCase().includes(q) ||
            ev.enseignantNomComplet.toLowerCase().includes(q) ||
            libClasse.includes(q)
          );
        };

        const evalsApresRecherche = examNomMatch
          ? evaluationsPreFiltrees
          : evaluationsPreFiltrees.filter(evalTextMatch);

        const garder =
          evalsApresRecherche.length > 0 || (examNomMatch && !filtreEvalGlobalActif);

        return garder ? { ex, evaluationsPreFiltrees: evalsApresRecherche } : null;
      })
      .filter((item): item is { ex: ExamenDto; evaluationsPreFiltrees: EvaluationExamenDto[] } =>
        Boolean(item),
      );
  }, [examens, rechercheExam, filtreExamClasse, filtreExamSpecialite, filtreExamStatut]);

  // Modal Examen
  const [modalExamOuverte, setModalExamOuverte] = useState(false);
  const [examEditId, setExamEditId] = useState<string | undefined>();
  const [examNom, setExamNom] = useState("");
  const [examDebut, setExamDebut] = useState(dateAujourdHuiIso);
  const [examFin, setExamFin] = useState(dateAujourdHuiIso);
  const [erreurExam, setErreurExam] = useState<string | null>(null);
  const [examASupprimer, setExamASupprimer] = useState<ExamenDto | null>(null);

  // Modal Évaluation
  const [examPourEval, setExamPourEval] = useState<ExamenDto | null>(null);
  const [coursIdEval, setCoursIdEval] = useState("");
  const [erreurEval, setErreurEval] = useState<string | null>(null);

  // Modal Fiches de report de notes (toutes les évaluations d'un examen)
  const [examFichesReport, setExamFichesReport] = useState<ExamenDto | null>(null);
  const [fichesReportData, setFichesReportData] = useState<FicheReportEvaluationInput[]>([]);
  const [ficheIndexApercu, setFicheIndexApercu] = useState(0);
  const [chargementFiches, setChargementFiches] = useState(false);
  const [telechargementFiches, setTelechargementFiches] = useState(false);
  const [erreurFiches, setErreurFiches] = useState<string | null>(null);

  async function ouvrirFichesReport(ex: ExamenDto) {
    setExamFichesReport(ex);
    setFichesReportData([]);
    setFicheIndexApercu(0);
    setErreurFiches(null);
    setChargementFiches(true);
    try {
      const res = await fetch(
        `/api/exports/examen/fiches-notes?examenId=${encodeURIComponent(ex.id)}&format=json`,
      );
      const data = (await res.json().catch(() => null)) as {
        fiches?: FicheReportEvaluationInput[];
        erreur?: string;
      } | null;
      if (!res.ok || !data?.fiches) {
        throw new Error(data?.erreur ?? "Impossible de charger les fiches de report de notes.");
      }
      setFichesReportData(data.fiches);
    } catch (err) {
      setErreurFiches(err instanceof Error ? err.message : "Erreur de chargement.");
    } finally {
      setChargementFiches(false);
    }
  }

  async function telechargerFichesReportPdf() {
    if (!examFichesReport) return;
    setTelechargementFiches(true);
    try {
      const res = await fetch(
        `/api/exports/examen/fiches-notes?examenId=${encodeURIComponent(examFichesReport.id)}`,
      );
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { erreur?: string } | null;
        throw new Error(data?.erreur ?? "Impossible de générer le PDF.");
      }
      const blob = await res.blob();
      const disposition = res.headers.get("content-disposition") ?? "";
      const matchNom = disposition.match(/filename="([^"]+)"/);
      const slug = examFichesReport.nom.replace(/[^a-zA-Z0-9_-]+/g, "_");
      const nomFichier = matchNom?.[1] ?? `remedia_fiches_notes_${slug}.pdf`;

      const url = URL.createObjectURL(blob);
      const lien = document.createElement("a");
      lien.href = url;
      lien.download = nomFichier;
      document.body.appendChild(lien);
      lien.click();
      lien.remove();
      URL.revokeObjectURL(url);

      toast.success("Fiches de report de notes générées en PDF.");
      setExamFichesReport(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erreur lors de l'export PDF.");
    } finally {
      setTelechargementFiches(false);
    }
  }

  function ouvrirCreationExam() {
    setExamEditId(undefined);
    setExamNom("");
    setExamDebut(dateAujourdHuiIso);
    setExamFin(dateAujourdHuiIso);
    setErreurExam(null);
    setModalExamOuverte(true);
  }

  function ouvrirEditionExam(ex: ExamenDto) {
    setExamEditId(ex.id);
    setExamNom(ex.nom);
    setExamDebut(ex.dateDebutIso);
    setExamFin(ex.dateFinIso);
    setErreurExam(null);
    setModalExamOuverte(true);
  }

  function soumettreExamen(e: React.FormEvent) {
    e.preventDefault();
    setErreurExam(null);
    startTransition(async () => {
      const res = await enregistrerExamenAction({
        id: examEditId,
        nom: examNom,
        dateDebut: examDebut,
        dateFin: examFin,
        anneeScolaireId,
      });
      if (!res.ok) {
        setErreurExam(res.erreur ?? "Erreur lors de l'enregistrement.");
        return;
      }
      toast.success(res.message);
      setModalExamOuverte(false);
      router.refresh();
    });
  }

  function confirmerSuppressionExam() {
    if (!examASupprimer) return;
    startTransition(async () => {
      const res = await supprimerExamenAction(examASupprimer.id);
      if (!res.ok) {
        toast.error(res.erreur ?? "Suppression impossible.");
        return;
      }
      toast.success(res.message);
      setExamASupprimer(null);
      router.refresh();
    });
  }

  function ouvrirAjoutEvaluation(ex: ExamenDto) {
    const dejaPresents = new Set(ex.evaluations.map((ev) => ev.coursPlanifieId));
    const premierDispo =
      coursOptions.find((c) => !dejaPresents.has(c.id))?.id ?? coursOptions[0]?.id ?? "";
    setExamPourEval(ex);
    setCoursIdEval(premierDispo);
    setErreurEval(null);
  }

  function soumettreEvaluation(e: React.FormEvent) {
    e.preventDefault();
    if (!examPourEval) return;
    setErreurEval(null);
    startTransition(async () => {
      const res = await creerEvaluationAction({
        examenId: examPourEval.id,
        coursPlanifieId: coursIdEval,
      });
      if (!res.ok) {
        setErreurEval(res.erreur ?? "Ajout impossible.");
        return;
      }
      toast.success(res.message);
      setExamPourEval(null);
      router.refresh();
    });
  }

  function supprimerEvaluation(evalId: string) {
    startTransition(async () => {
      const res = await supprimerEvaluationAction(evalId);
      if (!res.ok) {
        toast.error(res.erreur ?? "Suppression impossible.");
        return;
      }
      toast.success(res.message);
      router.refresh();
    });
  }

  return (
    <div className="w-full min-w-0 space-y-4 sm:space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-bold tracking-tight sm:text-xl lg:text-2xl">Examens & Notes</h1>
          <p className="text-xs text-muted-foreground sm:text-sm">
            Année {anneeLibelle} · Gestion des examens, évaluations par matière et résultats par
            classe
          </p>
        </div>
        {!lectureSeule && (
          <Button type="button" onClick={ouvrirCreationExam}>
            <Plus className="h-4 w-4" />
            Nouvel examen
          </Button>
        )}
      </div>

      {anneeCloturee && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            {estAdmin
              ? `Année ${anneeLibelle} clôturée : modifications réservées à l'administrateur.`
              : `Année ${anneeLibelle} clôturée : résultats et notes consultables en lecture seule.`}
          </p>
        </div>
      )}

      {examens.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Aucun examen enregistré</CardTitle>
            <CardDescription>
              Créez un premier examen pour ajouter des évaluations et saisir des notes.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <div className="space-y-5">
          <div className="flex flex-col gap-3 rounded-lg border bg-card p-3.5 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative w-full lg:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={rechercheExam}
                onChange={(e) => setRechercheExam(e.target.value)}
                placeholder="Rechercher un examen, matière..."
                aria-label="Rechercher un examen"
                className="h-9 pl-9"
              />
            </div>
            <FiltresEvaluationsBar
              evaluationsSource={toutesEvaluations}
              filtreClasse={filtreExamClasse}
              onClasseChange={setFiltreExamClasse}
              filtreSpecialite={filtreExamSpecialite}
              onSpecialiteChange={setFiltreExamSpecialite}
              filtreStatut={filtreExamStatut}
              onStatutChange={setFiltreExamStatut}
              onReinitialiser={() => {
                setRechercheExam("");
                setFiltreExamClasse("TOUTES");
                setFiltreExamSpecialite("TOUTES");
                setFiltreExamStatut("TOUS");
              }}
              compteurLabel={
                filtreGlobalActif
                  ? `${examensFiltres.length} / ${examens.length} examen(s)`
                  : undefined
              }
            />
          </div>

          {examensFiltres.length === 0 ? (
            <Card>
              <CardHeader>
                <CardTitle>Aucun examen correspondant</CardTitle>
                <CardDescription>
                  Modifiez ou réinitialisez les filtres pour afficher les examens.
                </CardDescription>
              </CardHeader>
            </Card>
          ) : (
            examensFiltres.map(({ ex, evaluationsPreFiltrees }) => (
              <ExamenCard
                key={ex.id}
                ex={ex}
                evaluationsPreFiltrees={evaluationsPreFiltrees}
                filtreGlobalClasse={filtreExamClasse}
                filtreGlobalSpecialite={filtreExamSpecialite}
                lectureSeule={lectureSeule}
                coursOptionsCount={coursOptions.length}
                onOuvrirAjoutEvaluation={ouvrirAjoutEvaluation}
                onOuvrirEditionExam={ouvrirEditionExam}
                onDemanderSuppressionExam={setExamASupprimer}
                onSupprimerEvaluation={supprimerEvaluation}
                onOuvrirFichesReport={ouvrirFichesReport}
              />
            ))
          )}
        </div>
      )}

      {/* Modal Examen */}
      <Dialog open={modalExamOuverte} onOpenChange={setModalExamOuverte}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{examEditId ? "Modifier l'examen" : "Nouvel examen"}</DialogTitle>
            <DialogDescription>
              Définissez le libellé et la période de l&apos;examen.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={soumettreExamen} className="space-y-4">
            {erreurExam && (
              <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {erreurExam}
              </p>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="ex-nom">Nom de l&apos;examen</Label>
              <Input
                id="ex-nom"
                value={examNom}
                onChange={(e) => setExamNom(e.target.value)}
                placeholder="Ex. Séquence 2"
                required
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="ex-deb">Date de début</Label>
                <Input
                  id="ex-deb"
                  type="date"
                  value={examDebut}
                  onChange={(e) => setExamDebut(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ex-fin">Date de fin</Label>
                <Input
                  id="ex-fin"
                  type="date"
                  value={examFin}
                  onChange={(e) => setExamFin(e.target.value)}
                  required
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalExamOuverte(false)}
              >
                Annuler
              </Button>
              <Button type="submit" disabled={enCours}>
                {enCours ? "Enregistrement..." : "Enregistrer"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Évaluation */}
      <Dialog open={Boolean(examPourEval)} onOpenChange={(o) => !o && setExamPourEval(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ajouter une évaluation — {examPourEval?.nom}</DialogTitle>
            <DialogDescription>
              Sélectionnez le cours (matière-classe) à évaluer lors de cet examen.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={soumettreEvaluation} className="space-y-4">
            {erreurEval && (
              <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {erreurEval}
              </p>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="ev-cours">Cours (matière-classe)</Label>
              <select
                id="ev-cours"
                value={coursIdEval}
                onChange={(e) => setCoursIdEval(e.target.value)}
                className="flex h-10 w-full rounded-md border border-input bg-card px-3 py-2 text-sm"
                required
              >
                {coursOptions.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setExamPourEval(null)}>
                Annuler
              </Button>
              <Button type="submit" disabled={enCours}>
                {enCours ? "Ajout..." : "Ajouter"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Confirmation suppression examen */}
      <Dialog
        open={Boolean(examASupprimer)}
        onOpenChange={(o) => !o && setExamASupprimer(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirmer la suppression</DialogTitle>
            <DialogDescription>
              Déplacer l&apos;examen « {examASupprimer?.nom} », ses évaluations et ses notes dans
              la corbeille ?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setExamASupprimer(null)}>
              Annuler
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={enCours}
              onClick={confirmerSuppressionExam}
            >
              Supprimer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Aperçu & export PDF des fiches de report de notes par évaluation */}
      <Dialog
        open={Boolean(examFichesReport)}
        onOpenChange={(o) => !o && !telechargementFiches && setExamFichesReport(null)}
      >
        <DialogContent className="max-w-5xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Eye className="h-5 w-5 text-primary" />
              Fiches de report de notes (PDF) — {examFichesReport?.nom}
            </DialogTitle>
            <DialogDescription>
              Une fiche par évaluation (1 page A4 minimum chacune) avec enseignant, matière, classe,
              coefficient, session et tableau anonymisé des ID des élèves par ordre croissant avec
              case de note sur 20 pour toutes les évaluations de l&apos;examen.
            </DialogDescription>
          </DialogHeader>

          {chargementFiches ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              Préparation des fiches de report de notes...
            </p>
          ) : erreurFiches ? (
            <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {erreurFiches}
            </p>
          ) : fichesReportData.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Aucune évaluation trouvée pour cet examen.
            </p>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <label className="flex flex-1 items-center gap-2 text-xs font-medium">
                  <span className="shrink-0 text-muted-foreground">
                    Évaluation à prévisualiser ({fichesReportData.length} fiche(s) au total) :
                  </span>
                  <select
                    aria-label="Choisir l'évaluation à prévisualiser"
                    value={Math.min(ficheIndexApercu, fichesReportData.length - 1)}
                    onChange={(e) => setFicheIndexApercu(Number(e.target.value))}
                    className="h-9 w-full rounded-md border border-input bg-card px-2.5 text-xs sm:max-w-md"
                  >
                    {fichesReportData.map((f, idx) => (
                      <option key={f.evaluationId} value={idx}>
                        Fiche {idx + 1}/{fichesReportData.length} — {f.classeAffichee} ·{" "}
                        {f.matiereNom} ({f.apprenants.length} élève(s))
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {(() => {
                const ficheCourante =
                  fichesReportData[Math.min(ficheIndexApercu, fichesReportData.length - 1)]!;
                return (
                  <div className="max-h-[55vh] space-y-3 overflow-y-auto rounded-md border p-3">
                    <div className="grid grid-cols-1 gap-2 rounded-md border bg-[#f7faf8] p-3 text-xs dark:bg-muted/30 sm:grid-cols-3">
                      <p>
                        <span className="font-semibold text-primary">Matière :</span>{" "}
                        <span className="font-bold">{ficheCourante.matiereNom}</span>
                      </p>
                      <p>
                        <span className="font-semibold text-primary">Classe :</span>{" "}
                        <span className="font-bold">{ficheCourante.classeAffichee}</span>
                      </p>
                      <p>
                        <span className="font-semibold text-primary">Coefficient :</span>{" "}
                        <span className="font-bold">{ficheCourante.coefficient}</span>
                      </p>
                      <p>
                        <span className="font-semibold text-primary">Enseignant :</span>{" "}
                        {ficheCourante.enseignantNomComplet}
                      </p>
                      <p className="sm:col-span-2">
                        <span className="font-semibold text-primary">Session :</span>{" "}
                        {ficheCourante.session} ({ficheCourante.periodeFr}) ·{" "}
                        {ficheCourante.anneeLibelle}
                      </p>
                    </div>

                    <div className="overflow-x-auto rounded-md border">
                      <table className="w-full border-collapse text-xs">
                        <thead>
                          <tr className="bg-[#14532d] text-white">
                            <th className="border border-emerald-900/40 px-2 py-1.5 text-center">
                              N°
                            </th>
                            <th className="border border-emerald-900/40 px-2.5 py-1.5 text-left">
                              ID Élève
                            </th>
                            <th className="border border-emerald-900/40 px-2.5 py-1.5 text-left">
                              Classe
                            </th>
                            <th className="border border-emerald-900/40 px-2.5 py-1.5 text-center">
                              Note / 20
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {ficheCourante.apprenants.length === 0 ? (
                            <tr>
                              <td
                                colSpan={4}
                                className="px-3 py-6 text-center text-muted-foreground"
                              >
                                Aucun apprenant actif concerné pour cette évaluation.
                              </td>
                            </tr>
                          ) : (
                            ficheCourante.apprenants.map((el, idx) => (
                              <tr
                                key={el.id}
                                className={idx % 2 === 1 ? "bg-[#f7faf8] dark:bg-muted/30" : "bg-card"}
                              >
                                <td className="border border-border px-2 py-1.5 text-center">
                                  {idx + 1}
                                </td>
                                <td className="border border-border px-2.5 py-1.5 font-mono font-semibold">
                                  {el.id}
                                </td>
                                <td className="border border-border px-2.5 py-1.5">
                                  {el.classeAffichee}
                                </td>
                                <td className="border border-border px-2.5 py-1.5 text-center">
                                  <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                                    <span className="inline-block h-4 w-12 rounded-[2px] border border-slate-600 bg-white dark:bg-background" />
                                    / 20
                                  </span>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })()}
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={telechargementFiches}
              onClick={() => setExamFichesReport(null)}
            >
              Fermer
            </Button>
            <Button
              type="button"
              disabled={telechargementFiches || chargementFiches || fichesReportData.length === 0}
              onClick={telechargerFichesReportPdf}
            >
              <Download className="h-4 w-4" />
              {telechargementFiches
                ? "Génération en cours..."
                : `Télécharger toutes les fiches PDF (${fichesReportData.length})`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
