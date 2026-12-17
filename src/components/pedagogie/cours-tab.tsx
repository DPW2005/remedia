"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ColumnDef } from "@tanstack/react-table";
import { Clock, Pencil, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import {
  enregistrerCoursPlanifieAction,
  enregistrerCreneauAction,
  supprimerCoursPlanifieAction,
  supprimerCreneauAction,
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
import {
  CLASSES_SOCLES,
  correspondFiltreCoursClasseSpecialite,
  CRENEAU_FIXE_DEBUT,
  CRENEAU_FIXE_FIN,
  estJourCreneauFixe,
  FILTRE_TRONC_COMMUN,
  formaterClasseSpecialite,
  JOURS_SEMAINE,
  listerSpecialitesPourCours,
} from "@/lib/constants";
import type { CoursPlanifieDto, CreneauDto, EnseignantDto, MatiereDto } from "./types";

function libelleJourCourt(numero: number): string {
  return JOURS_SEMAINE.find((j) => j.numero === numero)?.court ?? `J${numero}`;
}

export function CoursTab({
  cours,
  matieres,
  enseignants,
  anneeScolaireId,
  lectureSeule,
}: {
  cours: CoursPlanifieDto[];
  matieres: MatiereDto[];
  enseignants: EnseignantDto[];
  anneeScolaireId: string;
  lectureSeule: boolean;
}) {
  const router = useRouter();
  const [enCours, startTransition] = useTransition();
  const [filtreClasse, setFiltreClasse] = useState("TOUTES");
  const [filtreSpecialite, setFiltreSpecialite] = useState("TOUTES");

  // Modal Cours
  const [modalCoursOuverte, setModalCoursOuverte] = useState(false);
  const [coursEditId, setCoursEditId] = useState<string | undefined>();
  const [matiereId, setMatiereId] = useState(matieres[0]?.id ?? "");
  const [enseignantId, setEnseignantId] = useState(enseignants[0]?.id ?? "");
  const [erreurCours, setErreurCours] = useState<string | null>(null);
  const [coursASupprimer, setCoursASupprimer] = useState<CoursPlanifieDto | null>(null);

  // Modal Créneau
  const [modalCreneauOuverte, setModalCreneauOuverte] = useState(false);
  const [creneauEditId, setCreneauEditId] = useState<string | undefined>();
  const [creneauCours, setCreneauCours] = useState<CoursPlanifieDto | null>(null);
  const [jourSemaine, setJourSemaine] = useState("1");
  const [heureDebut, setHeureDebut] = useState(CRENEAU_FIXE_DEBUT);
  const [heureFin, setHeureFin] = useState(CRENEAU_FIXE_FIN);
  const [salle, setSalle] = useState("");
  const [erreurCreneau, setErreurCreneau] = useState<string | null>(null);

  const { aTroncCommun, specialites: specialitesDisponibles } = useMemo(
    () => listerSpecialitesPourCours(cours, filtreClasse),
    [cours, filtreClasse],
  );

  const donneesFiltrees = useMemo(() => {
    return cours.filter((c) =>
      correspondFiltreCoursClasseSpecialite(c, filtreClasse, filtreSpecialite),
    );
  }, [cours, filtreClasse, filtreSpecialite]);

  const matieresDisponiblesCreation = useMemo(() => {
    const dejaPlanifiees = new Set(cours.map((c) => c.matiereId));
    return matieres.filter((m) => !dejaPlanifiees.has(m.id));
  }, [cours, matieres]);

  function ouvrirCreationCours() {
    setCoursEditId(undefined);
    setMatiereId(matieresDisponiblesCreation[0]?.id ?? matieres[0]?.id ?? "");
    setEnseignantId(enseignants[0]?.id ?? "");
    setErreurCours(null);
    setModalCoursOuverte(true);
  }

  function ouvrirEditionCours(c: CoursPlanifieDto) {
    setCoursEditId(c.id);
    setMatiereId(c.matiereId);
    setEnseignantId(c.enseignantId);
    setErreurCours(null);
    setModalCoursOuverte(true);
  }

  function soumettreCours(e: React.FormEvent) {
    e.preventDefault();
    setErreurCours(null);
    startTransition(async () => {
      const res = await enregistrerCoursPlanifieAction({
        id: coursEditId,
        matiereId,
        enseignantId,
        anneeScolaireId,
      });
      if (!res.ok) {
        setErreurCours(res.erreur ?? "Erreur lors de l'enregistrement.");
        return;
      }
      toast.success(res.message);
      setModalCoursOuverte(false);
      router.refresh();
    });
  }

  function confirmerSuppressionCours() {
    if (!coursASupprimer) return;
    startTransition(async () => {
      const res = await supprimerCoursPlanifieAction(coursASupprimer.id);
      if (!res.ok) {
        toast.error(res.erreur ?? "Suppression impossible.");
        return;
      }
      toast.success(res.message);
      setCoursASupprimer(null);
      router.refresh();
    });
  }

  function ouvrirAjoutCreneau(c: CoursPlanifieDto) {
    setCreneauEditId(undefined);
    setCreneauCours(c);
    setJourSemaine("1");
    setHeureDebut(CRENEAU_FIXE_DEBUT);
    setHeureFin(CRENEAU_FIXE_FIN);
    setSalle("");
    setErreurCreneau(null);
    setModalCreneauOuverte(true);
  }

  function ouvrirEditionCreneau(c: CoursPlanifieDto, cr: CreneauDto) {
    setCreneauEditId(cr.id);
    setCreneauCours(c);
    setJourSemaine(String(cr.jourSemaine));
    if (estJourCreneauFixe(cr.jourSemaine)) {
      setHeureDebut(CRENEAU_FIXE_DEBUT);
      setHeureFin(CRENEAU_FIXE_FIN);
    } else {
      setHeureDebut(cr.heureDebut);
      setHeureFin(cr.heureFin);
    }
    setSalle(cr.salle ?? "");
    setErreurCreneau(null);
    setModalCreneauOuverte(true);
  }

  function changerJourCreneau(nouveauJourStr: string) {
    setJourSemaine(nouveauJourStr);
    const num = Number(nouveauJourStr);
    if (estJourCreneauFixe(num)) {
      setHeureDebut(CRENEAU_FIXE_DEBUT);
      setHeureFin(CRENEAU_FIXE_FIN);
    }
  }

  function soumettreCreneau(e: React.FormEvent) {
    e.preventDefault();
    if (!creneauCours) return;
    setErreurCreneau(null);
    startTransition(async () => {
      const res = await enregistrerCreneauAction({
        id: creneauEditId,
        coursPlanifieId: creneauCours.id,
        jourSemaine: Number(jourSemaine),
        heureDebut,
        heureFin,
        salle: salle.trim() || null,
      });
      if (!res.ok) {
        setErreurCreneau(res.erreur ?? "Conflit ou données invalides.");
        return;
      }
      toast.success(res.message);
      setModalCreneauOuverte(false);
      router.refresh();
    });
  }

  function supprimerCreneau(crId: string) {
    startTransition(async () => {
      const res = await supprimerCreneauAction(crId);
      if (!res.ok) {
        toast.error(res.erreur ?? "Suppression impossible.");
        return;
      }
      toast.success(res.message);
      router.refresh();
    });
  }

  const columns = useMemo<ColumnDef<CoursPlanifieDto>[]>(
    () => [
      {
        accessorKey: "matiereNom",
        header: ({ column }) => (
          <SortableHeader
            label="Matière"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          />
        ),
        cell: ({ row }) => (
          <div>
            <p className="font-medium">{row.original.matiereNom}</p>
            <p className="text-xs text-muted-foreground">
              {row.original.departementNom} · Coeff. {row.original.coefficient}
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
        accessorKey: "enseignantNomComplet",
        header: ({ column }) => (
          <SortableHeader
            label="Enseignant"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          />
        ),
      },
      {
        id: "creneaux",
        header: "Créneaux horaires",
        cell: ({ row }) => (
          <div className="flex flex-wrap items-center gap-1.5">
            {row.original.creneaux.length === 0 && (
              <Badge variant="warning">Aucun créneau</Badge>
            )}
            {row.original.creneaux.map((cr) => (
              <span
                key={cr.id}
                className="inline-flex items-center gap-1 rounded-md border bg-muted/50 px-2 py-1 text-xs"
              >
                <button
                  type="button"
                  disabled={lectureSeule}
                  onClick={() => ouvrirEditionCreneau(row.original, cr)}
                  className="cursor-pointer font-medium hover:text-primary disabled:cursor-default"
                  title={lectureSeule ? undefined : "Modifier ce créneau"}
                >
                  {libelleJourCourt(cr.jourSemaine)} {cr.heureDebut}-{cr.heureFin}
                  {cr.salle ? ` (${cr.salle})` : ""}
                </button>
                {!lectureSeule && (
                  <button
                    type="button"
                    aria-label="Retirer ce créneau"
                    onClick={() => supprimerCreneau(cr.id)}
                    className="cursor-pointer rounded-xs text-muted-foreground hover:text-destructive"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </span>
            ))}
            {!lectureSeule && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 px-2 text-xs"
                onClick={() => ouvrirAjoutCreneau(row.original)}
              >
                <Clock className="h-3 w-3" />
                + Créneau
              </Button>
            )}
          </div>
        ),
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
                aria-label={`Modifier le cours ${row.original.matiereNom}`}
                onClick={() => ouvrirEditionCours(row.original)}
              >
                <Pencil className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Supprimer le cours ${row.original.matiereNom}`}
                onClick={() => setCoursASupprimer(row.original)}
                className="text-destructive hover:text-destructive"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lectureSeule],
  );

  return (
    <>
      <DataTable
        columns={columns}
        data={donneesFiltrees}
        searchPlaceholder="Rechercher un cours, une classe ou un enseignant..."
        toolbarExtra={
          <>
            <select
              aria-label="Filtrer les cours par classe"
              value={filtreClasse}
              onChange={(e) => {
                const nextClasse = e.target.value;
                setFiltreClasse(nextClasse);
                if (filtreSpecialite !== "TOUTES") {
                  const dispo = listerSpecialitesPourCours(cours, nextClasse);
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
              aria-label="Filtrer les cours par spécialité"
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
            {!lectureSeule && (
              <Button
                type="button"
                onClick={ouvrirCreationCours}
                disabled={matieres.length === 0 || enseignants.length === 0}
                className="w-full sm:w-auto"
              >
                <Plus className="h-4 w-4" />
                Nouveau cours
              </Button>
            )}
          </>
        }
      />

      {/* Modal Cours planifié */}
      <Dialog open={modalCoursOuverte} onOpenChange={setModalCoursOuverte}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {coursEditId ? "Modifier le cours planifié" : "Planifier un nouveau cours"}
            </DialogTitle>
            <DialogDescription>
              Associe une matière-classe à un enseignant. Les créneaux sont gérés ensuite.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={soumettreCours} className="space-y-4">
            {erreurCours && (
              <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {erreurCours}
              </p>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="cours-mat">Matière & Classe</Label>
              <select
                id="cours-mat"
                value={matiereId}
                onChange={(e) => setMatiereId(e.target.value)}
                disabled={Boolean(coursEditId)}
                className="flex h-10 w-full rounded-md border border-input bg-card px-3 py-2 text-sm disabled:opacity-60"
                required
              >
                {(coursEditId ? matieres : matieresDisponiblesCreation.length > 0 ? matieresDisponiblesCreation : matieres).map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nom} — {formaterClasseSpecialite(m.classe, m.specialite)} (coeff.{" "}
                    {m.coefficient})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cours-ens">Enseignant</Label>
              <select
                id="cours-ens"
                value={enseignantId}
                onChange={(e) => setEnseignantId(e.target.value)}
                className="flex h-10 w-full rounded-md border border-input bg-card px-3 py-2 text-sm"
                required
              >
                {enseignants.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.nom} {e.prenom} ({e.departementNom})
                  </option>
                ))}
              </select>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setModalCoursOuverte(false)}>
                Annuler
              </Button>
              <Button type="submit" disabled={enCours}>
                {enCours ? "Enregistrement..." : "Enregistrer"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Créneau horaire */}
      <Dialog open={modalCreneauOuverte} onOpenChange={setModalCreneauOuverte}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {creneauEditId ? "Modifier le créneau horaire" : "Ajouter un créneau horaire"}
            </DialogTitle>
            <DialogDescription>
              {creneauCours
                ? `${creneauCours.matiereNom} (${formaterClasseSpecialite(creneauCours.classe, creneauCours.specialite)}) — ${creneauCours.enseignantNomComplet}`
                : ""}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={soumettreCreneau} className="space-y-4">
            {erreurCreneau && (
              <div
                role="alert"
                className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
              >
                {erreurCreneau}
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="cr-jour">Jour de la semaine</Label>
              <select
                id="cr-jour"
                value={jourSemaine}
                onChange={(e) => changerJourCreneau(e.target.value)}
                className="flex h-10 w-full rounded-md border border-input bg-card px-3 py-2 text-sm"
              >
                {JOURS_SEMAINE.map((j) => (
                  <option key={j.numero} value={j.numero}>
                    {j.libelle}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="cr-debut">Heure de début</Label>
                <Input
                  id="cr-debut"
                  type="time"
                  value={heureDebut}
                  onChange={(e) => setHeureDebut(e.target.value)}
                  disabled={estJourCreneauFixe(Number(jourSemaine))}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cr-fin">Heure de fin</Label>
                <Input
                  id="cr-fin"
                  type="time"
                  value={heureFin}
                  onChange={(e) => setHeureFin(e.target.value)}
                  disabled={estJourCreneauFixe(Number(jourSemaine))}
                  required
                />
              </div>
            </div>
            {estJourCreneauFixe(Number(jourSemaine)) && (
              <p className="text-xs text-muted-foreground">
                Lundi, Mardi, Jeudi et Vendredi ont un créneau unique fixé de 16:00 à 18:00.
                Seuls Mercredi, Samedi et Dimanche ont des horaires modifiables.
              </p>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="cr-salle">Salle (optionnelle)</Label>
              <Input
                id="cr-salle"
                value={salle}
                onChange={(e) => setSalle(e.target.value)}
                placeholder="Ex. Salle A1"
              />
              <p className="text-xs text-muted-foreground">
                Les chevauchements d&apos;enseignant, de classe (y compris tronc commun) et de salle sont bloqués.
              </p>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalCreneauOuverte(false)}
              >
                Annuler
              </Button>
              <Button type="submit" disabled={enCours}>
                {enCours ? "Vérification..." : "Enregistrer le créneau"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Confirmation suppression cours */}
      <Dialog
        open={Boolean(coursASupprimer)}
        onOpenChange={(o) => !o && setCoursASupprimer(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirmer la suppression</DialogTitle>
            <DialogDescription>
              Déplacer le cours « {coursASupprimer?.matiereNom} (
              {coursASupprimer
                ? formaterClasseSpecialite(
                    coursASupprimer.classe,
                    coursASupprimer.specialite,
                  )
                : ""}
              ) » et ses {coursASupprimer?.creneaux.length ?? 0} créneau(x) dans la corbeille ?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setCoursASupprimer(null)}>
              Annuler
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={enCours}
              onClick={confirmerSuppressionCours}
            >
              Supprimer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
