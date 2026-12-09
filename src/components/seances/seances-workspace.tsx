"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ColumnDef } from "@tanstack/react-table";
import { StatutSeance } from "@prisma/client";
import {
  CalendarPlus,
  ClipboardCheck,
  FileSpreadsheet,
  FileText,
  Pencil,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  genererSeancesAction,
  modifierSeanceAction,
  supprimerSeanceAction,
} from "@/actions/seances";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataTable, SortableHeader } from "@/components/ui/data-table";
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
import { Textarea } from "@/components/ui/textarea";
import { CLASSES_LISTE, type ClasseNom } from "@/lib/constants";

export interface SeanceDto {
  id: string;
  coursPlanifieId: string;
  matiereNom: string;
  classe: ClasseNom;
  enseignantNomComplet: string;
  dateIso: string;
  dateFr: string;
  heureDebut: string;
  heureFin: string;
  salle: string | null;
  statut: StatutSeance;
  motifAnnulation: string | null;
  nbPresences: number;
}

export interface OptionCoursSeance {
  id: string;
  label: string;
}

const BADGE_STATUT_SEANCE: Record<
  StatutSeance,
  { label: string; variant: "secondary" | "success" | "destructive" | "warning" }
> = {
  PLANIFIEE: { label: "Planifiée", variant: "secondary" },
  TENUE: { label: "Tenue", variant: "success" },
  ANNULEE: { label: "Annulée", variant: "destructive" },
  REPORTEE: { label: "Reportée", variant: "warning" },
};

export function SeancesWorkspace({
  seances,
  coursOptions,
  anneeLibelle,
  anneeScolaireId,
  anneeCloturee,
  estAdmin,
  dateAujourdHuiIso,
}: {
  seances: SeanceDto[];
  coursOptions: OptionCoursSeance[];
  anneeLibelle: string;
  anneeScolaireId: string;
  anneeCloturee: boolean;
  estAdmin: boolean;
  dateAujourdHuiIso: string;
}) {
  const router = useRouter();
  const [enCours, startTransition] = useTransition();
  const lectureSeule = anneeCloturee && !estAdmin;

  const [filtreClasse, setFiltreClasse] = useState("TOUTES");
  const [filtreStatut, setFiltreStatut] = useState("TOUS");

  // Modal génération
  const [modalGenOuverte, setModalGenOuverte] = useState(false);
  const [genDebut, setGenDebut] = useState(dateAujourdHuiIso);
  const [genFin, setGenFin] = useState(dateAujourdHuiIso);
  const [genCoursId, setGenCoursId] = useState("TOUS");
  const [erreurGen, setErreurGen] = useState<string | null>(null);

  // Modal édition
  const [seanceEdit, setSeanceEdit] = useState<SeanceDto | null>(null);
  const [editDate, setEditDate] = useState("");
  const [editDebut, setEditDebut] = useState("");
  const [editFin, setEditFin] = useState("");
  const [editSalle, setEditSalle] = useState("");
  const [editStatut, setEditStatut] = useState<StatutSeance>(StatutSeance.PLANIFIEE);
  const [editMotif, setEditMotif] = useState("");
  const [erreurEdit, setErreurEdit] = useState<string | null>(null);

  // Suppression
  const [aSupprimer, setASupprimer] = useState<SeanceDto | null>(null);

  // Modal export présences par période
  const [modalExportOuverte, setModalExportOuverte] = useState(false);
  const [expDebut, setExpDebut] = useState(dateAujourdHuiIso);
  const [expFin, setExpFin] = useState(dateAujourdHuiIso);
  const [expClasse, setExpClasse] = useState("TOUTES");

  const donneesFiltrees = useMemo(() => {
    return seances.filter((s) => {
      if (filtreClasse !== "TOUTES" && s.classe !== filtreClasse) return false;
      if (filtreStatut !== "TOUS" && s.statut !== filtreStatut) return false;
      return true;
    });
  }, [seances, filtreClasse, filtreStatut]);

  function ouvrirGeneration() {
    setGenDebut(dateAujourdHuiIso);
    setGenFin(dateAujourdHuiIso);
    setGenCoursId("TOUS");
    setErreurGen(null);
    setModalGenOuverte(true);
  }

  function soumettreGeneration(e: React.FormEvent) {
    e.preventDefault();
    setErreurGen(null);
    startTransition(async () => {
      const res = await genererSeancesAction({
        anneeScolaireId,
        dateDebut: genDebut,
        dateFin: genFin,
        coursPlanifieId: genCoursId,
      });
      if (!res.ok) {
        setErreurGen(res.erreur ?? "Génération impossible.");
        return;
      }
      toast.success(res.message);
      setModalGenOuverte(false);
      router.refresh();
    });
  }

  function ouvrirEdition(s: SeanceDto) {
    setSeanceEdit(s);
    setEditDate(s.dateIso);
    setEditDebut(s.heureDebut);
    setEditFin(s.heureFin);
    setEditSalle(s.salle ?? "");
    setEditStatut(s.statut);
    setEditMotif(s.motifAnnulation ?? "");
    setErreurEdit(null);
  }

  function soumettreEdition(e: React.FormEvent) {
    e.preventDefault();
    if (!seanceEdit) return;
    setErreurEdit(null);
    startTransition(async () => {
      const res = await modifierSeanceAction({
        id: seanceEdit.id,
        date: editDate,
        heureDebut: editDebut,
        heureFin: editFin,
        salle: editSalle.trim() || null,
        statut: editStatut,
        motifAnnulation: editStatut === StatutSeance.ANNULEE ? editMotif : null,
      });
      if (!res.ok) {
        setErreurEdit(res.erreur ?? "Modification impossible.");
        return;
      }
      toast.success(res.message);
      setSeanceEdit(null);
      router.refresh();
    });
  }

  function confirmerSuppression() {
    if (!aSupprimer) return;
    startTransition(async () => {
      const res = await supprimerSeanceAction(aSupprimer.id);
      if (!res.ok) {
        toast.error(res.erreur ?? "Suppression impossible.");
        return;
      }
      toast.success(res.message);
      setASupprimer(null);
      router.refresh();
    });
  }

  const columns = useMemo<ColumnDef<SeanceDto>[]>(
    () => [
      {
        accessorKey: "dateIso",
        header: ({ column }) => (
          <SortableHeader
            label="Date & Horaires"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          />
        ),
        cell: ({ row }) => (
          <div>
            <p className="font-medium">{row.original.dateFr}</p>
            <p className="text-xs text-muted-foreground">
              {row.original.heureDebut} - {row.original.heureFin}
              {row.original.salle ? ` · ${row.original.salle}` : ""}
            </p>
          </div>
        ),
      },
      {
        accessorKey: "matiereNom",
        header: ({ column }) => (
          <SortableHeader
            label="Cours"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          />
        ),
        cell: ({ row }) => (
          <div>
            <p className="font-medium">{row.original.matiereNom}</p>
            <p className="text-xs text-muted-foreground">{row.original.enseignantNomComplet}</p>
          </div>
        ),
      },
      {
        accessorKey: "classe",
        header: "Classe",
        cell: ({ row }) => <Badge variant="secondary">{row.original.classe}</Badge>,
      },
      {
        accessorKey: "statut",
        header: "Statut",
        cell: ({ row }) => {
          const info = BADGE_STATUT_SEANCE[row.original.statut];
          return (
            <div className="space-y-1">
              <Badge variant={info.variant}>{info.label}</Badge>
              {row.original.motifAnnulation && (
                <p className="max-w-48 truncate text-xs text-muted-foreground">
                  {row.original.motifAnnulation}
                </p>
              )}
            </div>
          );
        },
      },
      {
        accessorKey: "nbPresences",
        header: "Appel",
        cell: ({ row }) =>
          row.original.statut === "ANNULEE" ? (
            <span className="text-xs text-muted-foreground">—</span>
          ) : row.original.nbPresences > 0 ? (
            <Badge variant="outline">{row.original.nbPresences} pointé(s)</Badge>
          ) : (
            <Badge variant="warning">À faire</Badge>
          ),
      },
      {
        id: "actions",
        header: "Actions",
        cell: ({ row }) => (
          <div className="flex items-center gap-1">
            {row.original.statut !== "ANNULEE" && (
              <Button asChild size="sm" variant="outline" className="h-8 px-2.5 text-xs">
                <Link href={`/appel/${row.original.id}`}>
                  <ClipboardCheck className="h-3.5 w-3.5" />
                  Appel
                </Link>
              </Button>
            )}
            {!lectureSeule && (
              <>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Modifier la séance"
                  onClick={() => ouvrirEdition(row.original)}
                >
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Supprimer la séance"
                  onClick={() => setASupprimer(row.original)}
                  className="text-destructive hover:text-destructive"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </>
            )}
          </div>
        ),
      },
    ],
    [lectureSeule],
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Séances & Appel</h1>
        <p className="text-sm text-muted-foreground">
          Année {anneeLibelle} · Génération à partir des créneaux, suivi et appel des présences
        </p>
      </div>

      <DataTable
        columns={columns}
        data={donneesFiltrees}
        searchPlaceholder="Rechercher par matière, enseignant, salle..."
        toolbarExtra={
          <>
            <select
              aria-label="Filtrer par classe"
              value={filtreClasse}
              onChange={(e) => setFiltreClasse(e.target.value)}
              className="h-10 rounded-md border border-input bg-card px-3 text-sm"
            >
              <option value="TOUTES">Toutes les classes</option>
              {CLASSES_LISTE.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              aria-label="Filtrer par statut"
              value={filtreStatut}
              onChange={(e) => setFiltreStatut(e.target.value)}
              className="h-10 rounded-md border border-input bg-card px-3 text-sm"
            >
              <option value="TOUS">Tous les statuts</option>
              <option value="PLANIFIEE">Planifiée</option>
              <option value="TENUE">Tenue</option>
              <option value="REPORTEE">Reportée</option>
              <option value="ANNULEE">Annulée</option>
            </select>
            <Button
              type="button"
              variant="outline"
              onClick={() => setModalExportOuverte(true)}
            >
              <FileText className="h-4 w-4" />
              Exporter présences
            </Button>
            {!lectureSeule && (
              <Button
                type="button"
                onClick={ouvrirGeneration}
                disabled={coursOptions.length === 0}
              >
                <CalendarPlus className="h-4 w-4" />
                Générer des séances
              </Button>
            )}
          </>
        }
      />

      {/* Modal Génération idempotente */}
      <Dialog open={modalGenOuverte} onOpenChange={setModalGenOuverte}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Générer des séances</DialogTitle>
            <DialogDescription>
              Crée les séances correspondant aux créneaux horaires sur la période choisie (sans
              doublon si relancé).
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={soumettreGeneration} className="space-y-4">
            {erreurGen && (
              <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {erreurGen}
              </p>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="gen-debut">Du</Label>
                <Input
                  id="gen-debut"
                  type="date"
                  value={genDebut}
                  onChange={(e) => setGenDebut(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="gen-fin">Au</Label>
                <Input
                  id="gen-fin"
                  type="date"
                  value={genFin}
                  onChange={(e) => setGenFin(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="gen-cours">Cours concerné</Label>
              <select
                id="gen-cours"
                value={genCoursId}
                onChange={(e) => setGenCoursId(e.target.value)}
                className="flex h-10 w-full rounded-md border border-input bg-card px-3 py-2 text-sm"
              >
                <option value="TOUS">Tous les cours planifiés de l&apos;année</option>
                {coursOptions.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalGenOuverte(false)}
              >
                Annuler
              </Button>
              <Button type="submit" disabled={enCours}>
                {enCours ? "Génération..." : "Générer"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Modification / Report / Annulation */}
      <Dialog open={Boolean(seanceEdit)} onOpenChange={(o) => !o && setSeanceEdit(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Modifier ou reporter la séance</DialogTitle>
            <DialogDescription>
              {seanceEdit
                ? `${seanceEdit.matiereNom} (${seanceEdit.classe}) — ${seanceEdit.enseignantNomComplet}`
                : ""}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={soumettreEdition} className="space-y-4">
            {erreurEdit && (
              <div
                role="alert"
                className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
              >
                {erreurEdit}
              </div>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="ed-date">Date</Label>
                <Input
                  id="ed-date"
                  type="date"
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ed-statut">Statut</Label>
                <select
                  id="ed-statut"
                  value={editStatut}
                  onChange={(e) => setEditStatut(e.target.value as StatutSeance)}
                  className="flex h-10 w-full rounded-md border border-input bg-card px-3 py-2 text-sm"
                >
                  <option value="PLANIFIEE">Planifiée</option>
                  <option value="TENUE">Tenue</option>
                  <option value="REPORTEE">Reportée</option>
                  <option value="ANNULEE">Annulée</option>
                </select>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="ed-debut">Début</Label>
                <Input
                  id="ed-debut"
                  type="time"
                  value={editDebut}
                  onChange={(e) => setEditDebut(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ed-fin">Fin</Label>
                <Input
                  id="ed-fin"
                  type="time"
                  value={editFin}
                  onChange={(e) => setEditFin(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ed-salle">Salle</Label>
                <Input
                  id="ed-salle"
                  value={editSalle}
                  onChange={(e) => setEditSalle(e.target.value)}
                />
              </div>
            </div>
            {editStatut === StatutSeance.ANNULEE && (
              <div className="space-y-1.5">
                <Label htmlFor="ed-motif">Motif d&apos;annulation (obligatoire)</Label>
                <Textarea
                  id="ed-motif"
                  value={editMotif}
                  onChange={(e) => setEditMotif(e.target.value)}
                  required
                />
              </div>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setSeanceEdit(null)}>
                Annuler
              </Button>
              <Button type="submit" disabled={enCours}>
                {enCours ? "Enregistrement..." : "Enregistrer"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Confirmation suppression */}
      <Dialog open={Boolean(aSupprimer)} onOpenChange={(o) => !o && setASupprimer(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirmer la suppression</DialogTitle>
            <DialogDescription>
              Déplacer la séance « {aSupprimer?.matiereNom} » du {aSupprimer?.dateFr} et ses
              présences dans la corbeille ?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setASupprimer(null)}>
              Annuler
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={enCours}
              onClick={confirmerSuppression}
            >
              Supprimer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Export présences par période */}
      <Dialog open={modalExportOuverte} onOpenChange={setModalExportOuverte}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Exporter les présences sur une période</DialogTitle>
            <DialogDescription>
              Génère une liste consolidée au format PDF ou Excel aux couleurs du CRECK.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="exp-deb">Du</Label>
                <Input
                  id="exp-deb"
                  type="date"
                  value={expDebut}
                  onChange={(e) => setExpDebut(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="exp-fin">Au</Label>
                <Input
                  id="exp-fin"
                  type="date"
                  value={expFin}
                  onChange={(e) => setExpFin(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="exp-classe">Classe (optionnel)</Label>
              <select
                id="exp-classe"
                value={expClasse}
                onChange={(e) => setExpClasse(e.target.value)}
                className="flex h-10 w-full rounded-md border border-input bg-card px-3 py-2 text-sm"
              >
                <option value="TOUTES">Toutes les classes</option>
                {CLASSES_LISTE.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" asChild>
              <a
                href={`/api/exports/presences?dateDebut=${expDebut}&dateFin=${expFin}&classe=${encodeURIComponent(expClasse)}&format=pdf`}
              >
                <FileText className="h-4 w-4" />
                Télécharger PDF
              </a>
            </Button>
            <Button type="button" asChild>
              <a
                href={`/api/exports/presences?dateDebut=${expDebut}&dateFin=${expFin}&classe=${encodeURIComponent(expClasse)}&format=xlsx`}
              >
                <FileSpreadsheet className="h-4 w-4" />
                Télécharger Excel
              </a>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
