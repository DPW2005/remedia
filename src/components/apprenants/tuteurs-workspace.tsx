"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ColumnDef } from "@tanstack/react-table";
import { FileSpreadsheet, FileText, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  enregistrerTuteurAction,
  supprimerTuteurAction,
} from "@/actions/apprenants";
import { ApercuExportDialog } from "@/components/shared/apercu-export-dialog";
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
import type { TuteurDto } from "./types";

export function TuteursWorkspace({ tuteurs }: { tuteurs: TuteurDto[] }) {
  const router = useRouter();
  const [enCours, startTransition] = useTransition();
  const [modalOuverte, setModalOuverte] = useState(false);
  const [aSupprimer, setASupprimer] = useState<TuteurDto | null>(null);
  const [editId, setEditId] = useState<string | undefined>();
  const [nom, setNom] = useState("");
  const [prenom, setPrenom] = useState("");
  const [telephone, setTelephone] = useState("");
  const [lieuResidence, setLieuResidence] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);
  const [apercuExport, setApercuExport] = useState<"pdf" | "xlsx" | null>(null);

  function ouvrirCreation() {
    setEditId(undefined);
    setNom("");
    setPrenom("");
    setTelephone("");
    setLieuResidence("");
    setErreur(null);
    setModalOuverte(true);
  }

  function ouvrirEdition(t: TuteurDto) {
    setEditId(t.id);
    setNom(t.nom);
    setPrenom(t.prenom);
    setTelephone(t.telephone);
    setLieuResidence(t.lieuResidence);
    setErreur(null);
    setModalOuverte(true);
  }

  function soumettre(e: React.FormEvent) {
    e.preventDefault();
    setErreur(null);
    startTransition(async () => {
      const res = await enregistrerTuteurAction({
        id: editId,
        nom,
        prenom,
        telephone,
        lieuResidence,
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
      const res = await supprimerTuteurAction(aSupprimer.id);
      if (!res.ok) {
        toast.error(res.erreur ?? "Suppression impossible.");
        return;
      }
      toast.success(res.message);
      setASupprimer(null);
      router.refresh();
    });
  }

  const columns = useMemo<ColumnDef<TuteurDto>[]>(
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
        accessorKey: "lieuResidence",
        header: ({ column }) => (
          <SortableHeader
            label="Lieu de résidence"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          />
        ),
      },
      {
        accessorKey: "nbApprenants",
        header: "Apprenants suivis",
        cell: ({ row }) => <Badge variant="secondary">{row.original.nbApprenants}</Badge>,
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
    <div className="w-full min-w-0 space-y-4 sm:space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-bold tracking-tight sm:text-xl lg:text-2xl">Tuteurs</h1>
          <p className="text-xs text-muted-foreground sm:text-sm">
            Parents et responsables légaux des apprenants ({tuteurs.length} enregistrés).
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
          <Button
            type="button"
            variant="outline"
            onClick={() => setApercuExport("pdf")}
            disabled={tuteurs.length === 0}
          >
            <FileText className="h-4 w-4" />
            Exporter PDF
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => setApercuExport("xlsx")}
            disabled={tuteurs.length === 0}
          >
            <FileSpreadsheet className="h-4 w-4" />
            Exporter Excel
          </Button>
        </div>
      </div>

      <DataTable
        columns={columns}
        data={tuteurs}
        searchPlaceholder="Rechercher un tuteur (nom, téléphone, quartier)..."
        toolbarExtra={
          <Button type="button" onClick={ouvrirCreation} className="w-full sm:w-auto">
            <Plus className="h-4 w-4" />
            Nouveau tuteur
          </Button>
        }
      />

      <Dialog open={modalOuverte} onOpenChange={setModalOuverte}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editId ? "Modifier le tuteur" : "Nouveau tuteur"}</DialogTitle>
            <DialogDescription>
              Un tuteur peut être rattaché à plusieurs apprenants.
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
                <Label htmlFor="tut-nom">Nom</Label>
                <Input
                  id="tut-nom"
                  value={nom}
                  onChange={(e) => setNom(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tut-prenom">Prénom</Label>
                <Input
                  id="tut-prenom"
                  value={prenom}
                  onChange={(e) => setPrenom(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="tut-tel">Téléphone</Label>
                <Input
                  id="tut-tel"
                  value={telephone}
                  onChange={(e) => setTelephone(e.target.value)}
                  placeholder="Ex. 677000101"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tut-res">Lieu de résidence</Label>
                <Input
                  id="tut-res"
                  value={lieuResidence}
                  onChange={(e) => setLieuResidence(e.target.value)}
                  placeholder="Ex. Kong"
                  required
                />
              </div>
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
              Déplacer {aSupprimer?.nom} {aSupprimer?.prenom} dans la corbeille ?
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
      <ApercuExportDialog
        format={apercuExport}
        onClose={() => setApercuExport(null)}
        titreDocument="Liste des tuteurs"
        sousTitreDocument={`Parents et responsables légaux · ${tuteurs.length} tuteur(s)`}
        metaInfo={`Tri alphabétique par nom et prénom · ${tuteurs.length} ligne(s)`}
        urlTelechargement={`/api/exports/tuteurs?format=${apercuExport ?? "pdf"}`}
        nomFichierFallback={`remedia_tuteurs.${apercuExport ?? "pdf"}`}
        entetes={["Nom & Prénom", "Téléphone", "Lieu de résidence", "Apprenants suivis"]}
        lignes={tuteurs.map((t) => ({
          key: t.id,
          cellules: [
            `${t.nom} ${t.prenom}`,
            t.telephone,
            t.lieuResidence,
            String(t.nbApprenants),
          ],
        }))}
        resumeBas={[`Total exporté : ${tuteurs.length} tuteur(s)`]}
      />
    </div>
  );
}
