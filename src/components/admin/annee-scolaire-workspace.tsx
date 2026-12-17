"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { StatutAnneeScolaire } from "@prisma/client";
import { ArrowRightLeft, Lock, Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import {
  cloturerAnneeScolaireAction,
  enregistrerAnneeScolaireAction,
  passageNouvelleAnneeAction,
} from "@/actions/annee-scolaire";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  CLASSES_SOCLES,
  formaterClasseSpecialite,
  SPECIALITES_PAR_CLASSE_SOCLE,
  type ClasseSocleNom,
} from "@/lib/constants";

export interface AnneeAdminDto {
  id: string;
  libelle: string;
  dateDebutIso: string;
  dateFinIso: string;
  dateDebutFr: string;
  dateFinFr: string;
  statut: StatutAnneeScolaire;
  nbApprenants: number;
  nbCours: number;
  nbExamens: number;
}

export interface ApprenantPassageDto {
  id: string;
  nom: string;
  prenom: string;
  classeActuelle: ClasseSocleNom;
  specialiteActuelle: string | null;
}

function suggererClasseSuivante(
  classe: ClasseSocleNom,
  specialite: string | null,
): { reconduire: boolean; cible: ClasseSocleNom; specialiteCible: string } {
  const specDefaut = (c: ClasseSocleNom) => SPECIALITES_PAR_CLASSE_SOCLE[c][0]!;
  switch (classe) {
    case "3ème": {
      const spec =
        specialite && !["ALL", "ESP"].includes(specialite.toUpperCase())
          ? specialite
          : specDefaut("PS");
      return { reconduire: true, cible: "PS", specialiteCible: spec };
    }
    case "PS":
      return { reconduire: true, cible: "TS", specialiteCible: specialite ?? specDefaut("TS") };
    case "PA4":
      return {
        reconduire: true,
        cible: "TA4",
        specialiteCible: specialite ?? specDefaut("TA4"),
      };
    default:
      return {
        reconduire: false,
        cible: classe,
        specialiteCible: specialite ?? specDefaut(classe),
      };
  }
}

export function AnneeScolaireWorkspace({
  annees,
  apprenantsSourceParAnnee,
}: {
  annees: AnneeAdminDto[];
  apprenantsSourceParAnnee: Record<string, ApprenantPassageDto[]>;
}) {
  const router = useRouter();
  const [enCours, startTransition] = useTransition();

  // Modal création / modification d'année
  const [modalOuverte, setModalOuverte] = useState(false);
  const [editId, setEditId] = useState<string | undefined>();
  const [libelle, setLibelle] = useState("");
  const [dateDebut, setDateDebut] = useState("");
  const [dateFin, setDateFin] = useState("");
  const [cloturerEnCours, setCloturerEnCours] = useState(true);
  const [erreur, setErreur] = useState<string | null>(null);

  // Passage vers la nouvelle année
  const anneeEnCours = annees.find((a) => a.statut === StatutAnneeScolaire.EN_COURS) ?? null;
  const autresAnnees = annees.filter((a) => a.id !== anneeEnCours?.id);

  const [sourceId, setSourceId] = useState(autresAnnees[0]?.id ?? "");
  const [reconduireCours, setReconduireCours] = useState(true);
  const [reconduireCreneaux, setReconduireCreneaux] = useState(true);

  const apprenantsSource = useMemo(
    () => apprenantsSourceParAnnee[sourceId] ?? [],
    [apprenantsSourceParAnnee, sourceId],
  );

  const [selections, setSelections] = useState<
    Record<string, { coche: boolean; classeCible: ClasseSocleNom; specialiteCible: string }>
  >(() => {
    const init: Record<
      string,
      { coche: boolean; classeCible: ClasseSocleNom; specialiteCible: string }
    > = {};
    for (const list of Object.values(apprenantsSourceParAnnee)) {
      for (const a of list) {
        const sug = suggererClasseSuivante(a.classeActuelle, a.specialiteActuelle);
        init[a.id] = {
          coche: sug.reconduire,
          classeCible: sug.cible,
          specialiteCible: sug.specialiteCible,
        };
      }
    }
    return init;
  });

  function ouvrirCreation() {
    setEditId(undefined);
    setLibelle("");
    setDateDebut("2027-09-06");
    setDateFin("2028-06-30");
    setCloturerEnCours(true);
    setErreur(null);
    setModalOuverte(true);
  }

  function ouvrirEdition(a: AnneeAdminDto) {
    setEditId(a.id);
    setLibelle(a.libelle);
    setDateDebut(a.dateDebutIso);
    setDateFin(a.dateFinIso);
    setErreur(null);
    setModalOuverte(true);
  }

  function soumettreAnnee(e: React.FormEvent) {
    e.preventDefault();
    setErreur(null);
    startTransition(async () => {
      const res = await enregistrerAnneeScolaireAction({
        id: editId,
        libelle,
        dateDebut,
        dateFin,
        cloturerEnCours,
      });
      if (!res.ok) {
        setErreur(res.erreur ?? "Enregistrement impossible.");
        return;
      }
      toast.success(res.message);
      setModalOuverte(false);
      router.refresh();
    });
  }

  function cloturer(id: string) {
    startTransition(async () => {
      const res = await cloturerAnneeScolaireAction(id);
      if (!res.ok) {
        toast.error(res.erreur ?? "Clôture impossible.");
        return;
      }
      toast.success(res.message);
      router.refresh();
    });
  }

  function executerPassage() {
    if (!anneeEnCours || !sourceId) return;
    const apprenants = apprenantsSource
      .filter((a) => selections[a.id]?.coche)
      .map((a) => ({
        apprenantId: a.id,
        nouvelleClasse: selections[a.id]?.classeCible ?? a.classeActuelle,
        nouvelleSpecialite: selections[a.id]?.specialiteCible ?? a.specialiteActuelle,
      }));

    startTransition(async () => {
      const res = await passageNouvelleAnneeAction({
        anneeSourceId: sourceId,
        anneeCibleId: anneeEnCours.id,
        reconduireCours,
        reconduireCreneaux,
        apprenants,
      });
      if (!res.ok) {
        toast.error(res.erreur ?? "Passage impossible.");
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
          <h1 className="text-2xl font-bold tracking-tight">Années scolaires</h1>
          <p className="text-sm text-muted-foreground">
            Définissez l&apos;année en cours, clôturez les années passées et reconduisez les
            effectifs et cours.
          </p>
        </div>
        <Button type="button" onClick={ouvrirCreation}>
          <Plus className="h-4 w-4" />
          Ouvrir une nouvelle année
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Années enregistrées ({annees.length})</CardTitle>
          <CardDescription>
            Une seule année peut être EN_COURS à la fois. Les années clôturées sont figées.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Libellé</TableHead>
                <TableHead>Période</TableHead>
                <TableHead>Statut</TableHead>
                <TableHead>Apprenants</TableHead>
                <TableHead>Cours</TableHead>
                <TableHead>Examens</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {annees.map((a) => (
                <TableRow key={a.id}>
                  <TableCell className="font-semibold">{a.libelle}</TableCell>
                  <TableCell className="text-xs">
                    {a.dateDebutFr} → {a.dateFinFr}
                  </TableCell>
                  <TableCell>
                    <Badge variant={a.statut === "EN_COURS" ? "success" : "secondary"}>
                      {a.statut === "EN_COURS" ? "En cours" : "Clôturée"}
                    </Badge>
                  </TableCell>
                  <TableCell>{a.nbApprenants}</TableCell>
                  <TableCell>{a.nbCours}</TableCell>
                  <TableCell>{a.nbExamens}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Modifier ${a.libelle}`}
                        onClick={() => ouvrirEdition(a)}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      {a.statut === "EN_COURS" && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={enCours}
                          onClick={() => cloturer(a.id)}
                        >
                          <Lock className="h-3.5 w-3.5" />
                          Clôturer
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Procédure de passage */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ArrowRightLeft className="h-5 w-5 text-primary" />
            Passage vers l&apos;année en cours
          </CardTitle>
          <CardDescription>
            {anneeEnCours
              ? `Reconduisez les cours et les apprenants actifs d'une année précédente vers ${anneeEnCours.libelle}.`
              : "Ouvrez d'abord une année scolaire EN_COURS pour lancer le passage."}
          </CardDescription>
        </CardHeader>
        {anneeEnCours && autresAnnees.length > 0 && (
          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-center gap-4">
              <div className="space-y-1">
                <Label htmlFor="pas-source">Année source</Label>
                <select
                  id="pas-source"
                  value={sourceId}
                  onChange={(e) => setSourceId(e.target.value)}
                  className="flex h-10 rounded-md border border-input bg-card px-3 text-sm"
                >
                  {autresAnnees.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.libelle} ({a.nbApprenants} apprenants)
                    </option>
                  ))}
                </select>
              </div>

              <label className="flex cursor-pointer items-center gap-2 pt-5 text-sm">
                <input
                  type="checkbox"
                  checked={reconduireCours}
                  onChange={(e) => setReconduireCours(e.target.checked)}
                  className="h-4 w-4 accent-primary"
                />
                Reconduire les matières et cours planifiés
              </label>

              {reconduireCours && (
                <label className="flex cursor-pointer items-center gap-2 pt-5 text-sm">
                  <input
                    type="checkbox"
                    checked={reconduireCreneaux}
                    onChange={(e) => setReconduireCreneaux(e.target.checked)}
                    className="h-4 w-4 accent-primary"
                  />
                  Inclure les créneaux horaires
                </label>
              )}
            </div>

            {apprenantsSource.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Aucun apprenant actif dans l&apos;année source sélectionnée.
              </p>
            ) : (
              <div className="max-h-96 overflow-y-auto rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Reconduire</TableHead>
                      <TableHead>Apprenant</TableHead>
                      <TableHead>Classe actuelle</TableHead>
                      <TableHead>Nouvelle classe &amp; spécialité ({anneeEnCours.libelle})</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {apprenantsSource.map((a) => {
                      const fallback = suggererClasseSuivante(
                        a.classeActuelle,
                        a.specialiteActuelle,
                      );
                      const sel = selections[a.id] ?? {
                        coche: fallback.reconduire,
                        classeCible: fallback.cible,
                        specialiteCible: fallback.specialiteCible,
                      };
                      return (
                        <TableRow key={a.id}>
                          <TableCell>
                            <input
                              type="checkbox"
                              checked={sel.coche}
                              onChange={(e) =>
                                setSelections((prev) => ({
                                  ...prev,
                                  [a.id]: {
                                    coche: e.target.checked,
                                    classeCible: prev[a.id]?.classeCible ?? fallback.cible,
                                    specialiteCible:
                                      prev[a.id]?.specialiteCible ?? fallback.specialiteCible,
                                  },
                                }))
                              }
                              className="h-4 w-4 accent-primary"
                            />
                          </TableCell>
                          <TableCell>
                            <span className="font-medium">
                              {a.nom} {a.prenom}
                            </span>{" "}
                            <span className="font-mono text-xs text-muted-foreground">
                              ({a.id})
                            </span>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline">
                              {formaterClasseSpecialite(a.classeActuelle, a.specialiteActuelle)}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <select
                                value={sel.classeCible}
                                onChange={(e) =>
                                  setSelections((prev) => ({
                                    ...prev,
                                    [a.id]: {
                                      coche: prev[a.id]?.coche ?? true,
                                      classeCible: e.target.value as ClasseSocleNom,
                                      specialiteCible:
                                        prev[a.id]?.specialiteCible ?? fallback.specialiteCible,
                                    },
                                  }))
                                }
                                className="h-8 rounded-md border border-input bg-card px-2 text-xs"
                              >
                                {CLASSES_SOCLES.map((c) => (
                                  <option key={c} value={c}>
                                    {c}
                                  </option>
                                ))}
                              </select>
                              <Input
                                value={sel.specialiteCible}
                                onChange={(e) =>
                                  setSelections((prev) => ({
                                    ...prev,
                                    [a.id]: {
                                      coche: prev[a.id]?.coche ?? true,
                                      classeCible: prev[a.id]?.classeCible ?? fallback.cible,
                                      specialiteCible: e.target.value,
                                    },
                                  }))
                                }
                                placeholder="Spécialité"
                                className="h-8 w-28 px-2 text-xs"
                              />
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}

            <div className="flex justify-end">
              <Button type="button" disabled={enCours} onClick={executerPassage}>
                <ArrowRightLeft className="h-4 w-4" />
                {enCours
                  ? "Traitement..."
                  : `Exécuter le passage vers ${anneeEnCours.libelle}`}
              </Button>
            </div>
          </CardContent>
        )}
      </Card>

      {/* Modal création/édition année */}
      <Dialog open={modalOuverte} onOpenChange={setModalOuverte}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editId ? "Modifier l'année scolaire" : "Ouvrir une nouvelle année scolaire"}
            </DialogTitle>
            <DialogDescription>
              Définissez le libellé (ex. 2027-2028) et les dates de début et de fin.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={soumettreAnnee} className="space-y-4">
            {erreur && (
              <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {erreur}
              </p>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="an-lib">Libellé</Label>
              <Input
                id="an-lib"
                value={libelle}
                onChange={(e) => setLibelle(e.target.value)}
                placeholder="Ex. 2027-2028"
                required
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="an-deb">Date de début</Label>
                <Input
                  id="an-deb"
                  type="date"
                  value={dateDebut}
                  onChange={(e) => setDateDebut(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="an-fin">Date de fin</Label>
                <Input
                  id="an-fin"
                  type="date"
                  value={dateFin}
                  onChange={(e) => setDateFin(e.target.value)}
                  required
                />
              </div>
            </div>
            {!editId && anneeEnCours && (
              <label className="flex cursor-pointer items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={cloturerEnCours}
                  onChange={(e) => setCloturerEnCours(e.target.checked)}
                  className="h-4 w-4 accent-primary"
                />
                Clôturer automatiquement l&apos;année en cours ({anneeEnCours.libelle})
              </label>
            )}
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
    </div>
  );
}
