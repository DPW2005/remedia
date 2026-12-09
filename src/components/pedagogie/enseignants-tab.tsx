"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ColumnDef } from "@tanstack/react-table";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  enregistrerEnseignantAction,
  supprimerEnseignantAction,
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

export function EnseignantsTab({
  enseignants,
  departements,
}: {
  enseignants: EnseignantDto[];
  departements: DepartementDto[];
}) {
  const router = useRouter();
  const [enCours, startTransition] = useTransition();
  const [filtreDept, setFiltreDept] = useState("TOUS");
  const [modalOuverte, setModalOuverte] = useState(false);
  const [aSupprimer, setASupprimer] = useState<EnseignantDto | null>(null);
  const [editId, setEditId] = useState<string | undefined>();
  const [nom, setNom] = useState("");
  const [prenom, setPrenom] = useState("");
  const [telephone, setTelephone] = useState("");
  const [departementId, setDepartementId] = useState(departements[0]?.id ?? "");
  const [erreur, setErreur] = useState<string | null>(null);

  const donneesFiltrees = useMemo(() => {
    if (filtreDept === "TOUS") return enseignants;
    return enseignants.filter((e) => e.departementId === filtreDept);
  }, [enseignants, filtreDept]);

  function ouvrirCreation() {
    setEditId(undefined);
    setNom("");
    setPrenom("");
    setTelephone("");
    setDepartementId(departements[0]?.id ?? "");
    setErreur(null);
    setModalOuverte(true);
  }

  function ouvrirEdition(ens: EnseignantDto) {
    setEditId(ens.id);
    setNom(ens.nom);
    setPrenom(ens.prenom);
    setTelephone(ens.telephone);
    setDepartementId(ens.departementId);
    setErreur(null);
    setModalOuverte(true);
  }

  function soumettre(e: React.FormEvent) {
    e.preventDefault();
    setErreur(null);
    startTransition(async () => {
      const res = await enregistrerEnseignantAction({
        id: editId,
        nom,
        prenom,
        telephone,
        departementId,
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
      const res = await supprimerEnseignantAction(aSupprimer.id);
      if (!res.ok) {
        toast.error(res.erreur ?? "Suppression impossible.");
        return;
      }
      toast.success(res.message);
      setASupprimer(null);
      router.refresh();
    });
  }

  const columns = useMemo<ColumnDef<EnseignantDto>[]>(
    () => [
      {
        accessorFn: (row) => `${row.nom} ${row.prenom}`,
        id: "nomComplet",
        header: ({ column }) => (
          <SortableHeader
            label="Nom & Prénom"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          />
        ),
        cell: ({ row }) => (
          <span className="font-medium">
            {row.original.nom} {row.original.prenom}
          </span>
        ),
      },
      {
        accessorKey: "telephone",
        header: "Téléphone",
      },
      {
        accessorKey: "departementNom",
        header: ({ column }) => (
          <SortableHeader
            label="Département"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          />
        ),
        cell: ({ row }) => <Badge variant="outline">{row.original.departementNom}</Badge>,
      },
      {
        accessorKey: "nbCours",
        header: "Cours assignés",
        cell: ({ row }) => <Badge variant="secondary">{row.original.nbCours}</Badge>,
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
        data={donneesFiltrees}
        searchPlaceholder="Rechercher un enseignant..."
        toolbarExtra={
          <>
            <select
              aria-label="Filtrer par département"
              value={filtreDept}
              onChange={(e) => setFiltreDept(e.target.value)}
              className="h-10 rounded-md border border-input bg-card px-3 text-sm"
            >
              <option value="TOUS">Tous les départements</option>
              {departements.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.nom}
                </option>
              ))}
            </select>
            <Button
              type="button"
              onClick={ouvrirCreation}
              disabled={departements.length === 0}
            >
              <Plus className="h-4 w-4" />
              Nouvel enseignant
            </Button>
          </>
        }
      />

      <Dialog open={modalOuverte} onOpenChange={setModalOuverte}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editId ? "Modifier l'enseignant" : "Nouvel enseignant"}
            </DialogTitle>
            <DialogDescription>
              Renseignez les coordonnées et le département de l&apos;enseignant.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={soumettre} className="space-y-4">
            {erreur && (
              <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {erreur}
              </p>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="ens-nom">Nom</Label>
                <Input
                  id="ens-nom"
                  value={nom}
                  onChange={(e) => setNom(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ens-prenom">Prénom</Label>
                <Input
                  id="ens-prenom"
                  value={prenom}
                  onChange={(e) => setPrenom(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ens-tel">Téléphone</Label>
              <Input
                id="ens-tel"
                value={telephone}
                onChange={(e) => setTelephone(e.target.value)}
                placeholder="Ex. 677000000"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ens-dept">Département</Label>
              <select
                id="ens-dept"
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
              Voulez-vous déplacer {aSupprimer?.nom} {aSupprimer?.prenom} dans la corbeille ?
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
