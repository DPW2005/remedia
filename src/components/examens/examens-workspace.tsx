"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Award,
  ClipboardEdit,
  Pencil,
  Plus,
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
import type { ClasseNom } from "@/lib/constants";

export interface EvaluationExamenDto {
  id: string;
  coursPlanifieId: string;
  matiereNom: string;
  classe: ClasseNom;
  coefficient: number;
  enseignantNomComplet: string;
  nbNotesSaisies: number;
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
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Examens & Notes</h1>
          <p className="text-sm text-muted-foreground">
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
          {examens.map((ex) => (
            <Card key={ex.id}>
              <CardHeader className="flex flex-col gap-3 border-b bg-muted/30 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle className="text-lg">{ex.nom}</CardTitle>
                  <CardDescription>
                    Du {ex.dateDebutFr} au {ex.dateFinFr} · {ex.evaluations.length} évaluation(s)
                  </CardDescription>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button asChild size="sm" variant="default">
                    <Link href={`/examens/${ex.id}/resultats`}>
                      <Award className="h-4 w-4" />
                      Résultats par classe
                    </Link>
                  </Button>
                  {!lectureSeule && (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => ouvrirAjoutEvaluation(ex)}
                        disabled={coursOptions.length === 0}
                      >
                        <Plus className="h-4 w-4" />
                        Ajouter une évaluation
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        aria-label={`Modifier ${ex.nom}`}
                        onClick={() => ouvrirEditionExam(ex)}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        aria-label={`Supprimer ${ex.nom}`}
                        onClick={() => setExamASupprimer(ex)}
                        className="text-destructive hover:text-destructive"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </>
                  )}
                </div>
              </CardHeader>

              <CardContent className="pt-4">
                {ex.evaluations.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    Aucune évaluation ajoutée à cet examen.
                  </p>
                ) : (
                  <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                    {ex.evaluations.map((ev) => (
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
                            <Badge variant="secondary">{ev.classe}</Badge>
                          </div>
                          <p className="mt-2 text-xs text-muted-foreground">
                            {ev.nbNotesSaisies} note(s) saisie(s)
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
                              onClick={() => supprimerEvaluation(ev.id)}
                              className="h-8 w-8 text-destructive hover:text-destructive"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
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
    </div>
  );
}
