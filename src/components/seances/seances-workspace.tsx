"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ColumnDef } from "@tanstack/react-table";
import { StatutSeance } from "@prisma/client";
import {
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Pencil,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { modifierSeanceAction, supprimerSeanceAction } from "@/actions/seances";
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
import {
  CLASSES_SOCLES,
  correspondFiltreCoursClasseSpecialite,
  FILTRE_TRONC_COMMUN,
  formaterClasseSpecialite,
  listerSpecialitesPourCours,
  type ClasseSocleNom,
} from "@/lib/constants";

export interface SeanceDto {
  id: string;
  coursPlanifieId: string;
  matiereNom: string;
  classe: ClasseSocleNom;
  specialite: string | null;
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
  anneeLibelle,
  anneeCloturee,
  estAdmin,
  lundiFr,
  dimancheFr,
  semaineLundiIso,
  semainePrecedenteIso,
  semaineSuivanteIso,
  semaineAujourdHuiIso,
  filtreClasseInitial,
  filtreSpecialiteInitial,
  filtreStatutInitial,
}: {
  seances: SeanceDto[];
  anneeLibelle: string;
  anneeCloturee: boolean;
  estAdmin: boolean;
  lundiFr: string;
  dimancheFr: string;
  semaineLundiIso: string;
  semainePrecedenteIso: string;
  semaineSuivanteIso: string;
  semaineAujourdHuiIso: string;
  filtreClasseInitial: string;
  filtreSpecialiteInitial: string;
  filtreStatutInitial: string;
}) {
  const router = useRouter();
  const [enCours, startTransition] = useTransition();
  const lectureSeule = anneeCloturee && !estAdmin;

  const [filtreClasse, setFiltreClasse] = useState(filtreClasseInitial);
  const [filtreSpecialite, setFiltreSpecialite] = useState(filtreSpecialiteInitial);
  const [filtreStatut, setFiltreStatut] = useState(filtreStatutInitial);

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

  const { aTroncCommun, specialites: specialitesDisponibles } = useMemo(
    () => listerSpecialitesPourCours(seances, filtreClasse),
    [seances, filtreClasse],
  );

  const donneesFiltrees = useMemo(() => {
    return seances.filter((s) => {
      if (!correspondFiltreCoursClasseSpecialite(s, filtreClasse, filtreSpecialite)) {
        return false;
      }
      if (filtreStatut !== "TOUS" && s.statut !== filtreStatut) return false;
      return true;
    });
  }, [seances, filtreClasse, filtreSpecialite, filtreStatut]);

  function construireUrlSemaine(semaineTarget: string): string {
    const p = new URLSearchParams({ semaine: semaineTarget });
    if (filtreClasse !== "TOUTES") p.set("classe", filtreClasse);
    if (filtreSpecialite !== "TOUTES") p.set("specialite", filtreSpecialite);
    if (filtreStatut !== "TOUS") p.set("statut", filtreStatut);
    return `/seances?${p.toString()}`;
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
        header: ({ column }) => (
          <SortableHeader
            label="Classe"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          />
        ),
        cell: ({ row }) => <Badge variant="secondary">{row.original.classe}</Badge>,
      },
      {
        accessorFn: (row) => row.specialite ?? "Tronc commun",
        id: "specialite",
        header: ({ column }) => (
          <SortableHeader
            label="Spécialité"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          />
        ),
        cell: ({ row }) =>
          row.original.specialite ? (
            <Badge variant="outline">{row.original.specialite}</Badge>
          ) : (
            <span className="text-xs text-muted-foreground">Tronc commun</span>
          ),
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
    <div className="w-full min-w-0 space-y-4 sm:space-y-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-lg font-bold tracking-tight sm:text-xl lg:text-2xl">Séances &amp; Appel</h1>
          <p className="text-xs text-muted-foreground sm:text-sm">
            Semaine du <span className="font-medium text-foreground">{lundiFr}</span> au{" "}
            <span className="font-medium text-foreground">{dimancheFr}</span> ({anneeLibelle}) ·
            Séances générées automatiquement depuis les créneaux
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href={construireUrlSemaine(semainePrecedenteIso)}>
              <ChevronLeft className="h-4 w-4" />
              Précédente
            </Link>
          </Button>
          <Button
            asChild
            variant={semaineLundiIso === semaineAujourdHuiIso ? "secondary" : "outline"}
            size="sm"
          >
            <Link href={construireUrlSemaine(semaineAujourdHuiIso)}>Cette semaine</Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href={construireUrlSemaine(semaineSuivanteIso)}>
              Suivante
              <ChevronRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      </div>

      <DataTable
        columns={columns}
        data={donneesFiltrees}
        pageSize={25}
        searchPlaceholder="Rechercher par matière, enseignant, salle..."
        emptyMessage="Aucune séance planifiée pour cette semaine."
        toolbarExtra={
          <>
            <select
              aria-label="Filtrer par classe"
              value={filtreClasse}
              onChange={(e) => {
                const nextClasse = e.target.value;
                setFiltreClasse(nextClasse);
                if (filtreSpecialite !== "TOUTES") {
                  const dispo = listerSpecialitesPourCours(seances, nextClasse);
                  const valide =
                    filtreSpecialite === FILTRE_TRONC_COMMUN
                      ? dispo.aTroncCommun
                      : dispo.specialites.some(
                          (s) => s.toUpperCase() === filtreSpecialite.toUpperCase(),
                        );
                  if (!valide) setFiltreSpecialite("TOUTES");
                }
              }}
              className="h-9 w-full rounded-md border border-input bg-card px-2.5 text-xs sm:h-10 sm:w-auto sm:px-3 sm:text-sm"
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
              className="h-9 w-full rounded-md border border-input bg-card px-2.5 text-xs sm:h-10 sm:w-auto sm:px-3 sm:text-sm"
            >
              <option value="TOUTES">Toutes les spécialités</option>
              {aTroncCommun && (
                <option value={FILTRE_TRONC_COMMUN}>Tronc commun</option>
              )}
              {specialitesDisponibles.map((spec) => (
                <option key={spec} value={spec}>
                  {spec}
                </option>
              ))}
            </select>
            <select
              aria-label="Filtrer par statut"
              value={filtreStatut}
              onChange={(e) => setFiltreStatut(e.target.value)}
              className="h-9 w-full rounded-md border border-input bg-card px-2.5 text-xs sm:h-10 sm:w-auto sm:px-3 sm:text-sm"
            >
              <option value="TOUS">Tous les statuts</option>
              <option value="PLANIFIEE">Planifiée</option>
              <option value="TENUE">Tenue</option>
              <option value="REPORTEE">Reportée</option>
              <option value="ANNULEE">Annulée</option>
            </select>
          </>
        }
      />

      {/* Modal Modification / Report / Annulation */}
      <Dialog open={Boolean(seanceEdit)} onOpenChange={(o) => !o && setSeanceEdit(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Modifier ou reporter la séance</DialogTitle>
            <DialogDescription>
              {seanceEdit
                ? `${seanceEdit.matiereNom} (${formaterClasseSpecialite(seanceEdit.classe, seanceEdit.specialite)}) — ${seanceEdit.enseignantNomComplet}`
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
    </div>
  );
}
