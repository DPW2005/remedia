"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { StatutPresence, StatutSeance } from "@prisma/client";
import { ArrowLeft, CheckCheck, FileText, Save, Search } from "lucide-react";
import { toast } from "sonner";
import { enregistrerAppelAction } from "@/actions/seances";
import { ApercuExportDialog } from "@/components/shared/apercu-export-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { ClasseNom } from "@/lib/constants";
import { calculerTauxPresence } from "@/lib/services/presences.service";
import { cn } from "@/lib/utils";

export interface ApprenantAppelDto {
  id: string;
  nom: string;
  prenom: string;
  classe: ClasseNom;
  classeAffichee?: string;
  statutInitial: StatutPresence;
  motifInitial: string;
}

export function AppelWorkspace({
  seance,
  apprenants,
  lectureSeule,
}: {
  seance: {
    id: string;
    matiereNom: string;
    classe: ClasseNom;
    classeAffichee?: string;
    enseignantNomComplet: string;
    dateFr: string;
    heureDebut: string;
    heureFin: string;
    salle: string | null;
    statut: StatutSeance;
  };
  apprenants: ApprenantAppelDto[];
  lectureSeule: boolean;
}) {
  const router = useRouter();
  const [enCours, startTransition] = useTransition();
  const [erreur, setErreur] = useState<string | null>(null);
  const [recherche, setRecherche] = useState("");
  const [apercuOuvert, setApercuOuvert] = useState(false);

  const [etats, setEtats] = useState<
    Record<string, { statut: StatutPresence; motif: string }>
  >(() => {
    const init: Record<string, { statut: StatutPresence; motif: string }> = {};
    for (const a of apprenants) {
      init[a.id] = { statut: a.statutInitial, motif: a.motifInitial };
    }
    return init;
  });

  const resume = useMemo(() => {
    const statuts = apprenants.map((a) => etats[a.id]?.statut ?? StatutPresence.PRESENT);
    return calculerTauxPresence(statuts);
  }, [apprenants, etats]);

  const termeRecherche = recherche.trim().toLowerCase();
  const apprenantsFiltres = useMemo(() => {
    if (!termeRecherche) return apprenants;
    return apprenants.filter((app) => {
      const classe = (app.classeAffichee ?? app.classe).toLowerCase();
      const nomComplet = `${app.nom} ${app.prenom}`.toLowerCase();
      const prenomNom = `${app.prenom} ${app.nom}`.toLowerCase();
      return (
        app.id.toLowerCase().includes(termeRecherche) ||
        nomComplet.includes(termeRecherche) ||
        prenomNom.includes(termeRecherche) ||
        classe.includes(termeRecherche)
      );
    });
  }, [apprenants, termeRecherche]);

  function definirStatut(apprenantId: string, statut: StatutPresence) {
    setEtats((prev) => ({
      ...prev,
      [apprenantId]: {
        statut,
        motif: statut === StatutPresence.ABSENT_JUSTIFIE ? (prev[apprenantId]?.motif ?? "") : "",
      },
    }));
  }

  function definirMotif(apprenantId: string, motif: string) {
    setEtats((prev) => ({
      ...prev,
      [apprenantId]: {
        statut: prev[apprenantId]?.statut ?? StatutPresence.ABSENT_JUSTIFIE,
        motif,
      },
    }));
  }

  function marquerTousPresents() {
    setEtats((prev) => {
      const next = { ...prev };
      for (const a of apprenants) {
        next[a.id] = { statut: StatutPresence.PRESENT, motif: "" };
      }
      return next;
    });
  }

  function enregistrer() {
    setErreur(null);
    startTransition(async () => {
      const presences = apprenants.map((a) => ({
        apprenantId: a.id,
        statut: etats[a.id]?.statut ?? StatutPresence.PRESENT,
        motif: etats[a.id]?.motif ?? null,
      }));
      const res = await enregistrerAppelAction({
        seanceId: seance.id,
        presences,
      });
      if (!res.ok) {
        setErreur(res.erreur ?? "Enregistrement impossible.");
        return;
      }
      toast.success(res.message);
      router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button asChild variant="outline" size="icon" aria-label="Retour aux séances">
            <Link href="/seances">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
              Appel — {seance.matiereNom} ({seance.classeAffichee ?? seance.classe})
            </h1>
            <p className="text-sm text-muted-foreground">
              {seance.dateFr} · {seance.heureDebut} - {seance.heureFin}
              {seance.salle ? ` · ${seance.salle}` : ""} · {seance.enseignantNomComplet}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setApercuOuvert(true)}
          >
            <FileText className="h-4 w-4" />
            Fiche d&apos;appel (PDF)
          </Button>
          <Badge variant="secondary">{seance.statut}</Badge>
        </div>
      </div>

      {/* Résumé temps réel */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card>
          <CardHeader className="p-3.5">
            <CardDescription>Présents</CardDescription>
            <CardTitle className="text-emerald-700 dark:text-emerald-400">{resume.presents}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="p-3.5">
            <CardDescription>Absents</CardDescription>
            <CardTitle className="text-destructive">{resume.absents}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="p-3.5">
            <CardDescription>Absents justifiés</CardDescription>
            <CardTitle className="text-amber-700 dark:text-amber-400">{resume.absentsJustifies}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="p-3.5">
            <CardDescription>Taux de présence</CardDescription>
            <CardTitle>{resume.tauxPresence} %</CardTitle>
          </CardHeader>
        </Card>
      </div>

      {erreur && (
        <div
          role="alert"
          className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {erreur}
        </div>
      )}

      {apprenants.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Aucun apprenant actif dans cette classe</CardTitle>
            <CardDescription>
              Vérifiez les inscriptions actives de la classe {seance.classe}.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <Card>
          <CardHeader className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>
                  Liste d&apos;appel ({apprenants.length} apprenant(s)
                  {termeRecherche ? ` · ${apprenantsFiltres.length} affiché(s)` : ""})
                </CardTitle>
                <CardDescription>
                  Appuyez sur le statut de chaque apprenant puis enregistrez.
                </CardDescription>
              </div>
              {!lectureSeule && seance.statut !== StatutSeance.ANNULEE && (
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={marquerTousPresents}>
                    <CheckCheck className="h-4 w-4" />
                    Tous présents
                  </Button>
                  <Button type="button" size="sm" disabled={enCours} onClick={enregistrer}>
                    <Save className="h-4 w-4" />
                    {enCours ? "Enregistrement..." : "Enregistrer l'appel"}
                  </Button>
                </div>
              )}
            </div>
            <div className="relative w-full sm:max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={recherche}
                onChange={(e) => setRecherche(e.target.value)}
                placeholder="Rechercher par ID, nom, prénom ou classe..."
                aria-label="Rechercher un apprenant"
                className="pl-9"
              />
            </div>
          </CardHeader>
          <CardContent className="divide-y p-0">
            {apprenantsFiltres.length === 0 ? (
              <div className="p-6 text-center text-sm text-muted-foreground">
                Aucun apprenant ne correspond à votre recherche.
              </div>
            ) : (
              apprenantsFiltres.map((app) => {
              const courant = etats[app.id] ?? {
                statut: StatutPresence.PRESENT,
                motif: "",
              };
              const desactive = lectureSeule || seance.statut === StatutSeance.ANNULEE;

              return (
                <div
                  key={app.id}
                  className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-foreground">
                      {app.nom} {app.prenom}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      <span className="font-mono">{app.id}</span> ·{" "}
                      {app.classeAffichee ?? app.classe}
                    </p>
                  </div>

                  <div className="flex flex-col gap-2 sm:items-end">
                    <div className="grid grid-cols-3 gap-1.5 sm:flex">
                      <button
                        type="button"
                        disabled={desactive}
                        onClick={() => definirStatut(app.id, StatutPresence.PRESENT)}
                        className={cn(
                          "cursor-pointer rounded-md border px-3 py-2 text-xs font-medium transition-colors disabled:cursor-default",
                          courant.statut === StatutPresence.PRESENT
                            ? "border-emerald-700 bg-emerald-700 text-white"
                            : "bg-card text-foreground hover:bg-accent",
                        )}
                      >
                        Présent
                      </button>
                      <button
                        type="button"
                        disabled={desactive}
                        onClick={() => definirStatut(app.id, StatutPresence.ABSENT)}
                        className={cn(
                          "cursor-pointer rounded-md border px-3 py-2 text-xs font-medium transition-colors disabled:cursor-default",
                          courant.statut === StatutPresence.ABSENT
                            ? "border-destructive bg-destructive text-white"
                            : "bg-card text-foreground hover:bg-accent",
                        )}
                      >
                        Absent
                      </button>
                      <button
                        type="button"
                        disabled={desactive}
                        onClick={() => definirStatut(app.id, StatutPresence.ABSENT_JUSTIFIE)}
                        className={cn(
                          "cursor-pointer rounded-md border px-3 py-2 text-xs font-medium transition-colors disabled:cursor-default",
                          courant.statut === StatutPresence.ABSENT_JUSTIFIE
                            ? "border-amber-600 bg-amber-600 text-white"
                            : "bg-card text-foreground hover:bg-accent",
                        )}
                      >
                        Justifié
                      </button>
                    </div>

                    {courant.statut === StatutPresence.ABSENT_JUSTIFIE && (
                      <Input
                        value={courant.motif}
                        disabled={desactive}
                        onChange={(e) => definirMotif(app.id, e.target.value)}
                        placeholder="Motif obligatoire de l'absence justifiée..."
                        className="h-9 text-xs sm:w-72"
                        required
                      />
                    )}
                  </div>
                </div>
              );
            }))}
          </CardContent>
        </Card>
      )}

      {!lectureSeule &&
        apprenants.length > 0 &&
        seance.statut !== StatutSeance.ANNULEE && (
          <div className="sticky bottom-3 flex justify-end">
            <Button
              type="button"
              size="lg"
              disabled={enCours}
              onClick={enregistrer}
              className="w-full shadow-md sm:w-auto"
            >
              <Save className="h-4 w-4" />
              {enCours ? "Enregistrement..." : "Enregistrer l'appel"}
            </Button>
          </div>
        )}

      <ApercuExportDialog
        format={apercuOuvert ? "pdf" : null}
        onClose={() => setApercuOuvert(false)}
        titreDocument={`Fiche d'appel en salle — ${seance.matiereNom} (${seance.classeAffichee ?? seance.classe})`}
        sousTitreDocument={`Séance du ${seance.dateFr} (${seance.heureDebut}-${seance.heureFin})${seance.salle ? ` · ${seance.salle}` : ""} · Enseignant : ${seance.enseignantNomComplet}`}
        metaInfo={`${apprenants.length} apprenant(s) actif(s) · Format A4 Portrait`}
        urlTelechargement={`/api/exports/presences?seanceId=${seance.id}&mode=appel`}
        nomFichierFallback={`remedia_fiche_appel_${seance.id}.pdf`}
        entetes={["ID", "Noms et Prénoms", "Classe", "Case à cocher"]}
        lignes={apprenants.map((a) => ({
          key: a.id,
          cellules: [
            <span key="id" className="font-mono">
              {a.id}
            </span>,
            `${a.nom} ${a.prenom}`,
            a.classeAffichee ?? a.classe,
            <span
              key="cb"
              className="inline-block h-3.5 w-3.5 rounded-[2px] border border-slate-700 align-middle"
              aria-label="Case à cocher"
            />,
          ],
        }))}
        resumeBas={[
          `Effectif total : ${apprenants.length}`,
          "Signature enseignant : ________________________",
        ]}
      />
    </div>
  );
}
