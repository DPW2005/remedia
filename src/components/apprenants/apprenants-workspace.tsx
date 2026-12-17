"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ColumnDef } from "@tanstack/react-table";
import { AlertTriangle, Eye, FileSpreadsheet, FileText, IdCard, Pencil, Plus, Trash2 } from "lucide-react";
import { StatutApprenant } from "@prisma/client";
import { toast } from "sonner";
import { supprimerApprenantAction } from "@/actions/apprenants";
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
import { CLASSES_SOCLES } from "@/lib/constants";
import { ApprenantFormDialog } from "./apprenant-form-dialog";
import type { ApprenantDto, TuteurDto } from "./types";

const BADGE_STATUT: Record<
  StatutApprenant,
  { label: string; variant: "success" | "warning" | "destructive" }
> = {
  ACTIF: { label: "Actif", variant: "success" },
  SUSPENDU: { label: "Suspendu", variant: "warning" },
  EXCLU: { label: "Exclu", variant: "destructive" },
};

export function ApprenantsWorkspace({
  apprenants,
  tuteurs,
  anneeLibelle,
  anneeScolaireId,
  anneeCloturee,
  estAdmin,
}: {
  apprenants: ApprenantDto[];
  tuteurs: TuteurDto[];
  anneeLibelle: string;
  anneeScolaireId: string;
  anneeCloturee: boolean;
  estAdmin: boolean;
}) {
  const router = useRouter();
  const [enCours, startTransition] = useTransition();
  const [filtreClasse, setFiltreClasse] = useState("TOUTES");
  const [filtreSpecialite, setFiltreSpecialite] = useState("TOUTES");
  const [filtreEtablissement, setFiltreEtablissement] = useState("TOUS");
  const [filtreStatut, setFiltreStatut] = useState("TOUS");
  const [filtreBadge, setFiltreBadge] = useState("TOUS");
  const [apercuExport, setApercuExport] = useState<"pdf" | "xlsx" | null>(null);

  const [modalOuverte, setModalOuverte] = useState(false);
  const [apprenantEdit, setApprenantEdit] = useState<ApprenantDto | null>(null);
  const [aSupprimer, setASupprimer] = useState<ApprenantDto | null>(null);

  const lectureSeule = anneeCloturee && !estAdmin;

  const specialitesDisponibles = useMemo(() => {
    const map = new Map<string, string>();
    for (const a of apprenants) {
      if (filtreClasse !== "TOUTES" && a.classe !== filtreClasse) continue;
      const spec = a.specialite?.trim();
      if (!spec) continue;
      const cle = spec.toUpperCase();
      if (!map.has(cle)) map.set(cle, spec);
    }
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b, "fr"));
  }, [apprenants, filtreClasse]);

  const etablissementsDisponibles = useMemo(() => {
    const map = new Map<string, string>();
    for (const a of apprenants) {
      const etab = a.etablissement.trim();
      if (!etab) continue;
      const cle = etab.toUpperCase();
      if (!map.has(cle)) map.set(cle, etab);
    }
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b, "fr"));
  }, [apprenants]);

  const donneesFiltrees = useMemo(() => {
    return apprenants.filter((a) => {
      if (filtreClasse !== "TOUTES" && a.classe !== filtreClasse) return false;
      if (
        filtreSpecialite !== "TOUTES" &&
        (a.specialite ?? "").toUpperCase() !== filtreSpecialite.toUpperCase()
      ) {
        return false;
      }
      if (
        filtreEtablissement !== "TOUS" &&
        a.etablissement.trim().toUpperCase() !== filtreEtablissement.toUpperCase()
      ) {
        return false;
      }
      if (filtreStatut !== "TOUS" && a.statut !== filtreStatut) return false;
      if (filtreBadge === "AVEC" && !a.aBadge) return false;
      if (filtreBadge === "SANS" && a.aBadge) return false;
      return true;
    });
  }, [apprenants, filtreClasse, filtreSpecialite, filtreEtablissement, filtreStatut, filtreBadge]);

  function ouvrirInscription() {
    setApprenantEdit(null);
    setModalOuverte(true);
  }

  function ouvrirEdition(app: ApprenantDto) {
    setApprenantEdit(app);
    setModalOuverte(true);
  }

  function confirmerSuppression() {
    if (!aSupprimer) return;
    startTransition(async () => {
      const res = await supprimerApprenantAction(aSupprimer.id);
      if (!res.ok) {
        toast.error(res.erreur ?? "Suppression impossible.");
        return;
      }
      toast.success(res.message);
      setASupprimer(null);
      router.refresh();
    });
  }

  const columns = useMemo<ColumnDef<ApprenantDto>[]>(
    () => [
      {
        accessorKey: "id",
        header: ({ column }) => (
          <SortableHeader
            label="ID"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          />
        ),
        cell: ({ row }) => (
          <Link
            href={`/apprenants/${row.original.id}`}
            className="font-mono text-xs font-semibold text-primary hover:underline"
          >
            {row.original.id}
          </Link>
        ),
      },
      {
        accessorFn: (row) => `${row.nom} ${row.prenom} ${row.etablissement}`,
        id: "nomComplet",
        header: ({ column }) => (
          <SortableHeader
            label="Nom & Prénom"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          />
        ),
        cell: ({ row }) => (
          <div>
            <p className="font-medium">
              {row.original.nom} {row.original.prenom}
            </p>
            <p className="text-xs text-muted-foreground">
              {row.original.sexe} · {row.original.etablissement}
            </p>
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
        accessorFn: (row) => row.specialite ?? "",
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
            <span className="text-xs text-muted-foreground">—</span>
          ),
      },
      {
        accessorKey: "matriculeScolaire",
        header: "Matricule",
        cell: ({ row }) =>
          row.original.matriculeScolaire ? (
            <span className="font-mono text-xs">{row.original.matriculeScolaire}</span>
          ) : (
            <span className="text-xs text-muted-foreground">Non renseigné</span>
          ),
      },
      {
        accessorKey: "tuteurNomComplet",
        header: "Tuteur",
        cell: ({ row }) =>
          row.original.tuteurNomComplet ? (
            <div className="text-xs">
              <p className="font-medium">{row.original.tuteurNomComplet}</p>
              <p className="text-muted-foreground">{row.original.tuteurTelephone}</p>
            </div>
          ) : (
            <Badge variant="warning">Sans tuteur</Badge>
          ),
      },
      {
        accessorKey: "statut",
        header: "Statut",
        cell: ({ row }) => {
          const info = BADGE_STATUT[row.original.statut];
          return (
            <div className="flex items-center gap-1">
              <Badge variant={info.variant}>{info.label}</Badge>
              {row.original.malade && (
                <Badge variant="outline" title="Condition médicale signalée">
                  Médical
                </Badge>
              )}
            </div>
          );
        },
      },
      {
        accessorKey: "aBadge",
        header: ({ column }) => (
          <SortableHeader
            label="Badge"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          />
        ),
        cell: ({ row }) =>
          row.original.aBadge ? (
            <Badge variant="success">Produit</Badge>
          ) : (
            <Badge variant="outline">Non produit</Badge>
          ),
      },
      {
        id: "actions",
        header: "Actions",
        cell: ({ row }) => (
          <div className="flex items-center gap-1">
            <Button asChild variant="ghost" size="icon" aria-label={`Voir ${row.original.id}`}>
              <Link href={`/apprenants/${row.original.id}`}>
                <Eye className="h-4 w-4" />
              </Link>
            </Button>
            {!lectureSeule && (
              <>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Modifier ${row.original.id}`}
                  onClick={() => ouvrirEdition(row.original)}
                >
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Supprimer ${row.original.id}`}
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
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-lg font-bold tracking-tight sm:text-xl lg:text-2xl">Apprenants</h1>
          <p className="text-xs text-muted-foreground sm:text-sm">
            Année {anneeLibelle} · {apprenants.length} apprenant(s) enregistré(s)
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
          <Button type="button" variant="outline" asChild className="col-span-2 sm:col-span-1">
            <Link href="/apprenants/badges">
              <IdCard className="h-4 w-4" />
              Gérer les badges
            </Link>
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => setApercuExport("pdf")}
            disabled={donneesFiltrees.length === 0}
          >
            <FileText className="h-4 w-4" />
            Exporter PDF
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => setApercuExport("xlsx")}
            disabled={donneesFiltrees.length === 0}
          >
            <FileSpreadsheet className="h-4 w-4" />
            Exporter Excel
          </Button>
        </div>
      </div>

      {anneeCloturee && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            {estAdmin
              ? `Année ${anneeLibelle} clôturée : modifications autorisées uniquement pour l'administrateur.`
              : `Année ${anneeLibelle} clôturée : consultation en lecture seule.`}
          </p>
        </div>
      )}

      <DataTable
        columns={columns}
        data={donneesFiltrees}
        searchPlaceholder="Rechercher par ID, nom, établissement, matricule, tuteur..."
        toolbarExtra={
          <>
            <select
              aria-label="Filtrer par classe"
              value={filtreClasse}
              onChange={(e) => {
                const nextClasse = e.target.value;
                setFiltreClasse(nextClasse);
                if (nextClasse !== "TOUTES" && filtreSpecialite !== "TOUTES") {
                  const encorePresente = apprenants.some(
                    (a) =>
                      a.classe === nextClasse &&
                      (a.specialite ?? "").toUpperCase() === filtreSpecialite.toUpperCase(),
                  );
                  if (!encorePresente) {
                    setFiltreSpecialite("TOUTES");
                  }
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
              {specialitesDisponibles.map((spec) => (
                <option key={spec} value={spec}>
                  {spec}
                </option>
              ))}
            </select>
            <select
              aria-label="Filtrer par établissement"
              value={filtreEtablissement}
              onChange={(e) => setFiltreEtablissement(e.target.value)}
              className="h-9 w-full rounded-md border border-input bg-card px-2.5 text-xs sm:h-10 sm:w-auto sm:px-3 sm:text-sm"
            >
              <option value="TOUS">Tous les établissements</option>
              {etablissementsDisponibles.map((etab) => (
                <option key={etab} value={etab}>
                  {etab}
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
              <option value="ACTIF">Actifs</option>
              <option value="SUSPENDU">Suspendus</option>
              <option value="EXCLU">Exclus</option>
            </select>
            <select
              aria-label="Filtrer par statut de badge"
              value={filtreBadge}
              onChange={(e) => setFiltreBadge(e.target.value)}
              className="h-9 w-full rounded-md border border-input bg-card px-2.5 text-xs sm:h-10 sm:w-auto sm:px-3 sm:text-sm"
            >
              <option value="TOUS">Badges : tous</option>
              <option value="SANS">Sans badge</option>
              <option value="AVEC">Badge produit</option>
            </select>
            {!lectureSeule && (
              <Button type="button" onClick={ouvrirInscription} className="w-full sm:w-auto">
                <Plus className="h-4 w-4" />
                Inscrire un apprenant
              </Button>
            )}
          </>
        }
      />

      <ApprenantFormDialog
        key={`${apprenantEdit?.id ?? "nouveau"}-${modalOuverte ? "1" : "0"}`}
        ouvert={modalOuverte}
        onOpenChange={setModalOuverte}
        apprenantEdit={apprenantEdit}
        apprenantsExistants={apprenants}
        tuteurs={tuteurs}
        anneeScolaireId={anneeScolaireId}
      />

      <Dialog open={Boolean(aSupprimer)} onOpenChange={(o) => !o && setASupprimer(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirmer la suppression</DialogTitle>
            <DialogDescription>
              Déplacer {aSupprimer?.nom} {aSupprimer?.prenom} ({aSupprimer?.id}) ainsi que ses
              présences et notes dans la corbeille ?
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
        titreDocument="Liste des apprenants"
        sousTitreDocument={`Année ${anneeLibelle} · ${donneesFiltrees.length} apprenant(s)`}
        metaInfo={`Filtres : Classe=${filtreClasse} · Spécialité=${filtreSpecialite} · Étab=${filtreEtablissement} · Statut=${filtreStatut} · Badge=${filtreBadge}`}
        urlTelechargement={`/api/exports/apprenants?format=${apercuExport ?? "xlsx"}&classe=${encodeURIComponent(filtreClasse)}&specialite=${encodeURIComponent(filtreSpecialite)}&etablissement=${encodeURIComponent(filtreEtablissement)}&statut=${encodeURIComponent(filtreStatut)}&badge=${encodeURIComponent(filtreBadge)}`}
        nomFichierFallback={`remedia_apprenants_${anneeLibelle}.${apercuExport ?? "xlsx"}`}
        entetes={[
          "ID",
          "Nom & Prénom",
          "Classe",
          "Spécialité",
          "Établissement",
          "Matricule",
          "Statut",
          "A son badge",
        ]}
        lignes={donneesFiltrees.map((a) => ({
          key: a.id,
          cellules: [
            a.id,
            `${a.nom} ${a.prenom}`,
            a.classe,
            a.specialite ?? "—",
            a.etablissement,
            a.matriculeScolaire ?? "—",
            a.statut,
            a.aBadge ? "Oui" : "Non",
          ],
        }))}
      />
    </div>
  );
}
