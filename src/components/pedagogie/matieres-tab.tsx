"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ColumnDef } from "@tanstack/react-table";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  enregistrerMatiereAction,
  supprimerMatiereAction,
} from "@/actions/pedagogie";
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
import { CLASSES_LISTE, type ClasseNom } from "@/lib/constants";
import type { DepartementDto, MatiereDto } from "./types";

export function MatieresTab({
  matieres,
  departements,
  anneeScolaireId,
  lectureSeule,
}: {
  matieres: MatiereDto[];
  departements: DepartementDto[];
  anneeScolaireId: string;
  lectureSeule: boolean;
}) {
  const router = useRouter();
  const [enCours, startTransition] = useTransition();
  const [filtreClasse, setFiltreClasse] = useState("TOUTES");
  const [modalOuverte, setModalOuverte] = useState(false);
  const [aSupprimer, setASupprimer] = useState<MatiereDto | null>(null);
  const [editId, setEditId] = useState<string | undefined>();
  const [nom, setNom] = useState("");
  const [departementId, setDepartementId] = useState(departements[0]?.id ?? "");
  const [classe, setClasse] = useState<ClasseNom>("3ème");
  const [coefficient, setCoefficient] = useState("2");
  const [erreur, setErreur] = useState<string | null>(null);

  const donneesFiltrees = useMemo(() => {
    if (filtreClasse === "TOUTES") return matieres;
    return matieres.filter((m) => m.classe === filtreClasse);
  }, [matieres, filtreClasse]);

  function ouvrirCreation() {
    setEditId(undefined);
    setNom("");
    setDepartementId(departements[0]?.id ?? "");
    setClasse("3ème");
    setCoefficient("2");
    setErreur(null);
    setModalOuverte(true);
  }

  function ouvrirEdition(mat: MatiereDto) {
    setEditId(mat.id);
    setNom(mat.nom);
    setDepartementId(mat.departementId);
    setClasse(mat.classe);
    setCoefficient(String(mat.coefficient));
    setErreur(null);
    setModalOuverte(true);
  }

  function soumettre(e: React.FormEvent) {
    e.preventDefault();
    setErreur(null);
    startTransition(async () => {
      const res = await enregistrerMatiereAction({
        id: editId,
        nom,
        departementId,
        classe,
        coefficient: Number(coefficient),
        anneeScolaireId,
      });
      if (!res.ok) {
        setErreur(res.erreur ?? "Erreur lors de l'enregistrement.");
        return;
      }
      toast.success(res.message);
      setModalOuverte(false);
      router.refresh();
    });
  }

  function confirmerSuppression() {
    if (!aSupprimer) return;
    startTransition(async () => {
      const res = await supprimerMatiereAction(aSupprimer.id);
      if (!res.ok) {
        toast.error(res.erreur ?? "Suppression impossible.");
        return;
      }
      toast.success(res.message);
      setASupprimer(null);
      router.refresh();
    });
  }

  const columns = useMemo<ColumnDef<MatiereDto>[]>(
    () => [
      {
        accessorKey: "nom",
        header: ({ column }) => (
          <SortableHeader
            label="Matière"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          />
        ),
        cell: ({ row }) => <span className="font-medium">{row.original.nom}</span>,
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
        accessorKey: "departementNom",
        header: "Département",
        cell: ({ row }) => <Badge variant="outline">{row.original.departementNom}</Badge>,
      },
      {
        accessorKey: "coefficient",
        header: ({ column }) => (
          <SortableHeader
            label="Coeff."
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          />
        ),
        cell: ({ row }) => <span className="font-mono">{row.original.coefficient}</span>,
      },
      {
        id: "actions",
        header: "Actions",
        cell: ({ row }) =>
          lectureSeule ? (
            <span className="text-xs text-muted-foreground">Lecture seule</span>
          ) : (
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Modifier ${row.original.nom}`}
                onClick={() => ouvrirEdition(row.original)}
              >
                <Pencil className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Supprimer ${row.original.nom}`}
                onClick={() => setASupprimer(row.original)}
                className="text-destructive hover:text-destructive"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ),
      },
    ],
    [lectureSeule],
  );

  return (
    <>
      <DataTable
        columns={columns}
        data={donneesFiltrees}
        searchPlaceholder="Rechercher une matière..."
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
            {!lectureSeule && (
              <Button
                type="button"
                onClick={ouvrirCreation}
                disabled={departements.length === 0}
              >
                <Plus className="h-4 w-4" />
                Nouvelle matière
              </Button>
            )}
          </>
        }
      />

      <Dialog open={modalOuverte} onOpenChange={setModalOuverte}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editId ? "Modifier la matière" : "Nouvelle matière"}
            </DialogTitle>
            <DialogDescription>
              Une ligne par couple (matière, classe) avec son coefficient.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={soumettre} className="space-y-4">
            {erreur && (
              <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {erreur}
              </p>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="mat-nom">Nom de la matière</Label>
              <Input
                id="mat-nom"
                value={nom}
                onChange={(e) => setNom(e.target.value)}
                placeholder="Ex. Mathématiques"
                required
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="mat-classe">Classe</Label>
                <select
                  id="mat-classe"
                  value={classe}
                  onChange={(e) => setClasse(e.target.value as ClasseNom)}
                  className="flex h-10 w-full rounded-md border border-input bg-card px-3 py-2 text-sm"
                >
                  {CLASSES_LISTE.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="mat-coef">Coefficient</Label>
                <Input
                  id="mat-coef"
                  type="number"
                  step="0.5"
                  min="0.5"
                  max="20"
                  value={coefficient}
                  onChange={(e) => setCoefficient(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="mat-dept">Département</Label>
              <select
                id="mat-dept"
                value={departementId}
                onChange={(e) => setDepartementId(e.target.value)}
                className="flex h-10 w-full rounded-md border border-input bg-card px-3 py-2 text-sm"
                required
              >
                {departements.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.nom}
                  </option>
                ))}
              </select>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setModalOuverte(false)}>
                Annuler
              </Button>
              <Button type="submit" disabled={enCours}>
                {enCours ? "Enregistrement..." : "Enregistrer"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(aSupprimer)} onOpenChange={(o) => !o && setASupprimer(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirmer la suppression</DialogTitle>
            <DialogDescription>
              Déplacer la matière « {aSupprimer?.nom} ({aSupprimer?.classe}) » dans la corbeille ?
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
    </>
  );
}
