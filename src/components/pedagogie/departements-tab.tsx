"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ColumnDef } from "@tanstack/react-table";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  enregistrerDepartementAction,
  supprimerDepartementAction,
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
import type { DepartementDto, EnseignantDto } from "./types";

export function DepartementsTab({
  departements,
  enseignants,
}: {
  departements: DepartementDto[];
  enseignants: EnseignantDto[];
}) {
  const router = useRouter();
  const [enCours, startTransition] = useTransition();
  const [modalOuverte, setModalOuverte] = useState(false);
  const [aSupprimer, setASupprimer] = useState<DepartementDto | null>(null);
  const [editId, setEditId] = useState<string | undefined>();
  const [nom, setNom] = useState("");
  const [responsableId, setResponsableId] = useState("__aucun__");
  const [erreur, setErreur] = useState<string | null>(null);

  function ouvrirCreation() {
    setEditId(undefined);
    setNom("");
    setResponsableId("__aucun__");
    setErreur(null);
    setModalOuverte(true);
  }

  function ouvrirEdition(dept: DepartementDto) {
    setEditId(dept.id);
    setNom(dept.nom);
    setResponsableId(dept.responsableId ?? "__aucun__");
    setErreur(null);
    setModalOuverte(true);
  }

  function soumettre(e: React.FormEvent) {
    e.preventDefault();
    setErreur(null);
    startTransition(async () => {
      const res = await enregistrerDepartementAction({
        id: editId,
        nom,
        responsableId: responsableId === "__aucun__" ? null : responsableId,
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
      const res = await supprimerDepartementAction(aSupprimer.id);
      if (!res.ok) {
        toast.error(res.erreur ?? "Suppression impossible.");
        return;
      }
      toast.success(res.message);
      setASupprimer(null);
      router.refresh();
    });
  }

  const columns = useMemo<ColumnDef<DepartementDto>[]>(
    () => [
      {
        accessorKey: "nom",
        header: ({ column }) => (
          <SortableHeader
            label="Département"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          />
        ),
        cell: ({ row }) => <span className="font-medium">{row.original.nom}</span>,
      },
      {
        accessorKey: "responsableNom",
        header: "Responsable",
        cell: ({ row }) =>
          row.original.responsableNom ? (
            <span>{row.original.responsableNom}</span>
          ) : (
            <span className="text-muted-foreground">Non désigné</span>
          ),
      },
      {
        accessorKey: "nbEnseignants",
        header: "Enseignants",
        cell: ({ row }) => <Badge variant="secondary">{row.original.nbEnseignants}</Badge>,
      },
      {
        accessorKey: "nbMatieres",
        header: "Matières",
        cell: ({ row }) => <Badge variant="outline">{row.original.nbMatieres}</Badge>,
      },
      {
        id: "actions",
        header: "Actions",
        cell: ({ row }) => (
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
    [],
  );

  return (
    <>
      <DataTable
        columns={columns}
        data={departements}
        searchPlaceholder="Rechercher un département..."
        toolbarExtra={
          <Button type="button" onClick={ouvrirCreation}>
            <Plus className="h-4 w-4" />
            Nouveau département
          </Button>
        }
      />

      <Dialog open={modalOuverte} onOpenChange={setModalOuverte}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editId ? "Modifier le département" : "Nouveau département"}
            </DialogTitle>
            <DialogDescription>
              Regroupe les enseignants et matières d&apos;une discipline.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={soumettre} className="space-y-4">
            {erreur && (
              <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {erreur}
              </p>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="dept-nom">Nom du département</Label>
              <Input
                id="dept-nom"
                value={nom}
                onChange={(e) => setNom(e.target.value)}
                placeholder="Ex. Mathématiques"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dept-resp">Responsable (optionnel)</Label>
              <select
                id="dept-resp"
                value={responsableId}
                onChange={(e) => setResponsableId(e.target.value)}
                className="flex h-10 w-full rounded-md border border-input bg-card px-3 py-2 text-sm"
              >
                <option value="__aucun__">— Aucun responsable —</option>
                {enseignants.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.nom} {e.prenom} ({e.departementNom})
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
              Voulez-vous déplacer le département « {aSupprimer?.nom} » dans la corbeille ?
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
