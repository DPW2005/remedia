"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { StatutApprenant } from "@prisma/client";
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ArrowUpDown,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  FileDown,
  IdCard,
  Palette,
  Plus,
  RotateCcw,
  Save,
  Search,
  Settings,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  basculerBadgeApprenantAction,
  enregistrerCouleursBadgesAction,
  marquerBadgesProduitsAction,
  retirerBadgesProduitsAction,
} from "@/actions/badges";
import { BadgePreviewDialog } from "@/components/badges/badge-preview-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  CHAMPS_TRI_BADGE_VALIDES,
  LIBELLES_CHAMPS_TRI_BADGE,
  NIVEAUX_BADGE,
  TRIS_DEFAUT_BADGES,
  calculerGrilleBadgesA4,
  calculerNombreFeuillesA4,
  detecterDonneesManquantesBadge,
  encoderEtatBadgesUrl,
  filtrerApprenantsBadges,
  formaterResumeTriBadges,
  trierApprenantsBadges,
  type BadgeApprenantItem,
  type ChampTriBadge,
  type CritereTriBadge,
  type FiltresBadges,
  type NiveauBadge,
} from "@/lib/badges/tri";
import {
  BADGE_TEMPLATE,
  type CouleursNiveauxBadge,
  type ModeleBadgeConfig,
} from "@/lib/badges/template";
import { CLASSES_SOCLES, type ClasseSocleNom } from "@/lib/constants";

const BADGE_STATUT_ELEVE: Record<
  StatutApprenant,
  { label: string; variant: "success" | "warning" | "destructive" }
> = {
  ACTIF: { label: "Actif", variant: "success" },
  SUSPENDU: { label: "Suspendu", variant: "warning" },
  EXCLU: { label: "Exclu", variant: "destructive" },
};

const COLONNES_TRIABLES: Array<{
  champ: ChampTriBadge;
  label: string;
}> = [
  { champ: "nom", label: "Nom" },
  { champ: "prenom", label: "Prénom" },
  { champ: "classe", label: "Classe" },
  { champ: "niveau", label: "Niveau" },
  { champ: "specialite", label: "Spécialité" },
  { champ: "matricule", label: "Matricule" },
  { champ: "etablissement", label: "Établissement" },
  { champ: "dateEnregistrement", label: "Enregistrement" },
];

export function BadgesWorkspace({
  apprenants,
  config,
  logoDataUrl,
  anneeLibelle,
  anneeCloturee,
  estAdmin,
  peutEcrire,
  peutExporter,
  etatInitialFiltres,
  etatInitialTri,
}: {
  apprenants: BadgeApprenantItem[];
  config: ModeleBadgeConfig;
  logoDataUrl: string | null;
  anneeLibelle: string;
  anneeCloturee: boolean;
  estAdmin: boolean;
  peutEcrire: boolean;
  peutExporter: boolean;
  etatInitialFiltres: FiltresBadges;
  etatInitialTri: CritereTriBadge[];
}) {
  const router = useRouter();
  const [enCours, startTransition] = useTransition();

  const [filtres, setFiltres] = useState<FiltresBadges>(etatInitialFiltres);
  const [tri, setTri] = useState<CritereTriBadge[]>(etatInitialTri);
  const [critereAAjouter, setCritereAAjouter] = useState<ChampTriBadge>("classe");

  // Sélection globale sur les résultats filtrés (pas limitée à la page courante)
  const [toutSelectionner, setToutSelectionner] = useState(false);
  const [idsSelectionnes, setIdsSelectionnes] = useState<Set<string>>(() => new Set());

  // Pagination tableau
  const [page, setPage] = useState(1);
  const [taillePage, setTaillePage] = useState(25);

  // Modales
  const [apercuMode, setApercuMode] = useState<"unique" | "feuilles" | null>(null);
  const [apercuUnique, setApercuUnique] = useState<BadgeApprenantItem | null>(null);
  const [modalManquantsOuverte, setModalManquantsOuverte] = useState(false);
  const [modalConfirmExportOuverte, setModalConfirmExportOuverte] = useState(false);
  const [modalLotAction, setModalLotAction] = useState<"MARQUER" | "RETIRER" | null>(null);
  const [exportEnCours, setExportEnCours] = useState(false);

  const couleursInitiales: CouleursNiveauxBadge = config.couleursNiveaux ?? {
    "3ème": BADGE_TEMPLATE.couleursNiveauxDefaut["3ème"],
    Première: BADGE_TEMPLATE.couleursNiveauxDefaut.Première,
    Terminale: BADGE_TEMPLATE.couleursNiveauxDefaut.Terminale,
  };
  const [couleursNiveaux, setCouleursNiveaux] = useState<CouleursNiveauxBadge>(couleursInitiales);

  const configEffectif = useMemo<ModeleBadgeConfig>(
    () => ({ ...config, couleursNiveaux }),
    [config, couleursNiveaux],
  );

  const couleursModifiees =
    couleursNiveaux["3ème"].toUpperCase() !== couleursInitiales["3ème"].toUpperCase() ||
    couleursNiveaux.Première.toUpperCase() !== couleursInitiales.Première.toUpperCase() ||
    couleursNiveaux.Terminale.toUpperCase() !== couleursInitiales.Terminale.toUpperCase();

  const lectureSeule = anneeCloturee && !estAdmin;
  const peutModifierStatuts = peutEcrire && !lectureSeule;

  // Synchronisation URL partageable & rechargeable
  useEffect(() => {
    const sp = encoderEtatBadgesUrl(filtres, tri);
    const qs = sp.toString();
    const nouvelleUrl = qs ? `/apprenants/badges?${qs}` : "/apprenants/badges";
    window.history.replaceState(null, "", nouvelleUrl);
  }, [filtres, tri]);

  const specialitesDisponibles = useMemo(() => {
    const map = new Map<string, string>();
    for (const a of apprenants) {
      if (filtres.niveau !== "TOUS" && a.niveau !== filtres.niveau) continue;
      if (filtres.classe !== "TOUTES" && a.classe !== filtres.classe) continue;
      const spec = a.specialite?.trim();
      if (!spec) continue;
      const cle = spec.toUpperCase();
      if (!map.has(cle)) map.set(cle, spec);
    }
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b, "fr"));
  }, [apprenants, filtres.niveau, filtres.classe]);

  const donneesFiltrees = useMemo(
    () => filtrerApprenantsBadges(apprenants, filtres),
    [apprenants, filtres],
  );

  const donneesTriees = useMemo(
    () => trierApprenantsBadges(donneesFiltrees, tri),
    [donneesFiltrees, tri],
  );

  const totalPages = Math.max(1, Math.ceil(donneesTriees.length / taillePage));
  const pageCourante = Math.min(page, totalPages);
  const lignesPage = useMemo(() => {
    const debut = (pageCourante - 1) * taillePage;
    return donneesTriees.slice(debut, debut + taillePage);
  }, [donneesTriees, pageCourante, taillePage]);

  // Sélection résolue dans l'ordre exact du tri actif
  const selectionOrdonnee = useMemo(() => {
    if (toutSelectionner) return donneesTriees;
    return donneesTriees.filter((a) => idsSelectionnes.has(a.id));
  }, [toutSelectionner, donneesTriees, idsSelectionnes]);

  const nbSelectionnes = selectionOrdonnee.length;
  const nbFeuillesA4 = calculerNombreFeuillesA4(nbSelectionnes);
  const resumeTri = useMemo(() => formaterResumeTriBadges(tri), [tri]);

  const dejaAvecBadgeDansSelection = useMemo(
    () => selectionOrdonnee.filter((a) => a.aBadge),
    [selectionOrdonnee],
  );

  const selectionAvecManquants = useMemo(
    () =>
      selectionOrdonnee
        .map((a) => ({ apprenant: a, manquants: detecterDonneesManquantesBadge(a) }))
        .filter((x) => x.manquants.length > 0),
    [selectionOrdonnee],
  );

  const geometrie = useMemo(
    () => calculerGrilleBadgesA4(config.largeurMm, config.hauteurMm, config.ecartMm),
    [config.largeurMm, config.hauteurMm, config.ecartMm],
  );

  function estSelectionne(id: string): boolean {
    return toutSelectionner || idsSelectionnes.has(id);
  }

  function basculerSelectionLigne(id: string) {
    if (toutSelectionner) {
      const tousSaufUn = new Set(donneesTriees.map((a) => a.id));
      tousSaufUn.delete(id);
      setToutSelectionner(false);
      setIdsSelectionnes(tousSaufUn);
      return;
    }
    setIdsSelectionnes((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function selectionnerToutFiltre() {
    setToutSelectionner(true);
    setIdsSelectionnes(new Set(donneesTriees.map((a) => a.id)));
  }

  function deselectionnerTout() {
    setToutSelectionner(false);
    setIdsSelectionnes(new Set());
  }

  function mettreAJourFiltres(maj: Partial<FiltresBadges>) {
    setFiltres((prev) => ({ ...prev, ...maj }));
    setPage(1);
    if (toutSelectionner) {
      setToutSelectionner(false);
    }
  }

  function cliquerColonneTri(champ: ChampTriBadge, multi: boolean) {
    setTri((prev) => {
      const existantIdx = prev.findIndex((c) => c.champ === champ);
      if (!multi) {
        if (existantIdx === 0 && prev.length === 1) {
          return [{ champ, sens: prev[0]!.sens === "asc" ? "desc" : "asc" }];
        }
        const sensExistant = existantIdx >= 0 ? prev[existantIdx]!.sens : "desc";
        return [{ champ, sens: existantIdx >= 0 ? (sensExistant === "asc" ? "desc" : "asc") : "asc" }];
      }
      if (existantIdx >= 0) {
        return prev.map((c, i) =>
          i === existantIdx ? { ...c, sens: c.sens === "asc" ? "desc" : "asc" } : c,
        );
      }
      return [...prev, { champ, sens: "asc" }];
    });
    setPage(1);
  }

  function ajouterCritereTriSecondaire(champ: ChampTriBadge) {
    setTri((prev) => {
      if (prev.some((c) => c.champ === champ)) return prev;
      return [...prev, { champ, sens: "asc" }];
    });
    setPage(1);
  }

  function retirerCritereTri(champ: ChampTriBadge) {
    setTri((prev) => {
      const restants = prev.filter((c) => c.champ !== champ);
      return restants.length > 0 ? restants : [...TRIS_DEFAUT_BADGES];
    });
  }

  function toggleBadgeEnLigne(app: BadgeApprenantItem) {
    if (!peutModifierStatuts) return;
    startTransition(async () => {
      const res = await basculerBadgeApprenantAction({
        apprenantId: app.id,
        aBadge: !app.aBadge,
      });
      if (!res.ok) {
        toast.error(res.erreur ?? "Mise à jour impossible.");
        return;
      }
      toast.success(res.message);
      router.refresh();
    });
  }

  function declencherExportPdf() {
    if (nbSelectionnes === 0) {
      toast.error("Sélectionnez au moins un apprenant.");
      return;
    }
    if (selectionAvecManquants.length > 0) {
      setModalManquantsOuverte(true);
      return;
    }
    setModalConfirmExportOuverte(true);
  }

  async function executerExportPdf() {
    setExportEnCours(true);
    try {
      const res = await fetch("/api/badges/pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          filtres,
          tri,
          toutSelectionner,
          selectedIds: selectionOrdonnee.map((a) => a.id),
          couleursNiveaux,
        }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { erreur?: string } | null;
        throw new Error(data?.erreur ?? "Impossible de générer le PDF des badges.");
      }

      const blob = await res.blob();
      const disposition = res.headers.get("content-disposition") ?? "";
      const matchNom = disposition.match(/filename="([^"]+)"/);
      const nomFichier =
        matchNom?.[1] ?? `remedia_badges_recto_verso_${anneeLibelle}.pdf`;

      const url = URL.createObjectURL(blob);
      const lien = document.createElement("a");
      lien.href = url;
      lien.download = nomFichier;
      document.body.appendChild(lien);
      lien.click();
      lien.remove();
      URL.revokeObjectURL(url);

      toast.success(
        `PDF généré (${nbSelectionnes} badge(s), ${nbFeuillesA4} feuille(s) A4). Aucun statut n'a été modifié automatiquement.`,
      );
      setModalConfirmExportOuverte(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erreur lors de l'export PDF.");
    } finally {
      setExportEnCours(false);
    }
  }

  function confirmerActionLot() {
    if (!modalLotAction || nbSelectionnes === 0) return;
    const ids = selectionOrdonnee.map((a) => a.id);
    startTransition(async () => {
      const res =
        modalLotAction === "MARQUER"
          ? await marquerBadgesProduitsAction({ apprenantIds: ids })
          : await retirerBadgesProduitsAction({ apprenantIds: ids });
      if (!res.ok) {
        toast.error(res.erreur ?? "Action impossible.");
        return;
      }
      toast.success(res.message);
      setModalLotAction(null);
      deselectionnerTout();
      router.refresh();
    });
  }

  const criteresDisponiblesAjout = CHAMPS_TRI_BADGE_VALIDES.filter(
    (c) => !tri.some((t) => t.champ === c),
  );

  return (
    <div className="w-full min-w-0 space-y-4 sm:space-y-5">
      {/* En-tête */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5 sm:items-center sm:gap-3">
          <Button asChild variant="outline" size="icon" aria-label="Retour aux apprenants" className="shrink-0">
            <Link href="/apprenants">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div className="min-w-0">
            <h1 className="flex items-center gap-2 text-lg font-bold tracking-tight sm:text-xl lg:text-2xl">
              <IdCard className="h-5 w-5 shrink-0 text-primary sm:h-6 sm:w-6" />
              <span className="truncate">Badges d&apos;accès des apprenants</span>
            </h1>
            <p className="text-xs text-muted-foreground sm:text-sm">
              Année {anneeLibelle} · Format {config.largeurMm} × {config.hauteurMm} mm (écart{" "}
              {config.ecartMm} mm, 4 badges par feuille A4 Recto et verso)
            </p>
          </div>
        </div>
        {estAdmin && (
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" asChild className="w-full sm:w-auto">
              <Link href="/admin/parametres">
                <Settings className="h-4 w-4" />
                Réglages modèle
              </Link>
            </Button>
          </div>
        )}
      </div>

      {!geometrie.margeMinimaleRespectee && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            Attention : avec les dimensions actuelles, les marges A4 ({geometrie.margeHorizontaleMm.toFixed(1)} mm ×{" "}
            {geometrie.margeVerticaleMm.toFixed(1)} mm) sont inférieures à 10 mm. Ajustez-les dans
            Administration → Paramètres.
          </p>
        </div>
      )}

      {/* Filtres et recherche */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Filtres & tri</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-6 sm:gap-3">
            <div className="relative sm:col-span-2">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                aria-label="Rechercher un apprenant par nom ou matricule"
                value={filtres.recherche}
                onChange={(e) => mettreAJourFiltres({ recherche: e.target.value })}
                placeholder="Rechercher par nom, prénom, ID ou matricule..."
                className="pl-9"
              />
            </div>

            <select
              aria-label="Filtrer par niveau"
              value={filtres.niveau}
              onChange={(e) =>
                mettreAJourFiltres({
                  niveau: e.target.value as "TOUS" | NiveauBadge,
                  specialite: "TOUTES",
                })
              }
              className="h-9 w-full rounded-md border border-input bg-card px-2.5 text-xs sm:h-10 sm:px-3 sm:text-sm"
            >
              <option value="TOUS">Tous les niveaux</option>
              {NIVEAUX_BADGE.map((niv) => (
                <option key={niv} value={niv}>
                  {niv}
                </option>
              ))}
            </select>

            <select
              aria-label="Filtrer par classe"
              value={filtres.classe}
              onChange={(e) =>
                mettreAJourFiltres({
                  classe: e.target.value as "TOUTES" | ClasseSocleNom,
                  specialite: "TOUTES",
                })
              }
              className="h-9 w-full rounded-md border border-input bg-card px-2.5 text-xs sm:h-10 sm:px-3 sm:text-sm"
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
              value={filtres.specialite}
              onChange={(e) => mettreAJourFiltres({ specialite: e.target.value })}
              className="h-9 w-full rounded-md border border-input bg-card px-2.5 text-xs sm:h-10 sm:px-3 sm:text-sm"
            >
              <option value="TOUTES">Toutes les spécialités</option>
              {specialitesDisponibles.map((spec) => (
                <option key={spec} value={spec}>
                  {spec}
                </option>
              ))}
            </select>

            <select
              aria-label="Filtrer par statut du badge"
              value={filtres.statutBadge}
              onChange={(e) =>
                mettreAJourFiltres({
                  statutBadge: e.target.value as FiltresBadges["statutBadge"],
                })
              }
              className="h-9 w-full rounded-md border border-input bg-card px-2.5 text-xs sm:h-10 sm:px-3 sm:text-sm"
            >
              <option value="SANS">Sans badge (par défaut)</option>
              <option value="AVEC">Badge produit uniquement</option>
              <option value="TOUS">Tous (avec et sans badge)</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-3">
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                Statut élève :
                <select
                  aria-label="Filtrer par statut de l'élève"
                  value={filtres.statutEleve}
                  onChange={(e) =>
                    mettreAJourFiltres({
                      statutEleve: e.target.value as FiltresBadges["statutEleve"],
                    })
                  }
                  className="h-8 rounded-md border border-input bg-card px-2 text-xs text-foreground"
                >
                  <option value="ACTIF_DEFAUT">Actifs uniquement (défaut)</option>
                  <option value="TOUS">Tous (inclure suspendus et exclus)</option>
                  <option value="SUSPENDU">Suspendus uniquement</option>
                  <option value="EXCLU">Exclus uniquement</option>
                </select>
              </label>

              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setFiltres({
                    niveau: "TOUS",
                    classe: "TOUTES",
                    specialite: "TOUTES",
                    statutBadge: "SANS",
                    statutEleve: "ACTIF_DEFAUT",
                    recherche: "",
                  });
                  setTri([...TRIS_DEFAUT_BADGES]);
                  setPage(1);
                }}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Réinitialiser
              </Button>
            </div>

            {/* Constructeur de tri multi-critères */}
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="font-medium text-muted-foreground">Tri actif :</span>
              {tri.map((crit) => (
                <div
                  key={crit.champ}
                  className="inline-flex items-center gap-1 rounded-md border bg-muted/50 px-2 py-1 font-medium"
                >
                  <button
                    type="button"
                    onClick={() => cliquerColonneTri(crit.champ, true)}
                    className="inline-flex cursor-pointer items-center gap-1 hover:text-primary"
                    title="Inverser le sens"
                  >
                    {LIBELLES_CHAMPS_TRI_BADGE[crit.champ]} {crit.sens === "asc" ? "↑" : "↓"}
                  </button>
                  {tri.length > 1 && (
                    <button
                      type="button"
                      onClick={() => retirerCritereTri(crit.champ)}
                      aria-label={`Retirer le tri par ${LIBELLES_CHAMPS_TRI_BADGE[crit.champ]}`}
                      className="cursor-pointer text-muted-foreground hover:text-destructive"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
              ))}
              {criteresDisponiblesAjout.length > 0 && (
                <div className="flex items-center gap-1">
                  <select
                    aria-label="Ajouter un critère de tri secondaire"
                    value={
                      criteresDisponiblesAjout.includes(critereAAjouter)
                        ? critereAAjouter
                        : criteresDisponiblesAjout[0]
                    }
                    onChange={(e) => setCritereAAjouter(e.target.value as ChampTriBadge)}
                    className="h-7 rounded border border-input bg-card px-1.5 text-xs"
                  >
                    {criteresDisponiblesAjout.map((c) => (
                      <option key={c} value={c}>
                        {LIBELLES_CHAMPS_TRI_BADGE[c]}
                      </option>
                    ))}
                  </select>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 px-2 text-xs"
                    onClick={() =>
                      ajouterCritereTriSecondaire(
                        criteresDisponiblesAjout.includes(critereAAjouter)
                          ? critereAAjouter
                          : criteresDisponiblesAjout[0]!,
                      )
                    }
                  >
                    <Plus className="h-3 w-3" />
                    Critère
                  </Button>
                </div>
              )}
            </div>
          </div>

          {/* Choix des couleurs de pastille CLASSE par niveau */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-3">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="inline-flex items-center gap-1.5 font-medium text-muted-foreground">
                <Palette className="h-3.5 w-3.5 text-primary" />
                Couleurs pastille CLASSE par niveau :
              </span>
              {(
                [
                  ["3ème", "3ème (Jaune par défaut)", "badge-couleur-3eme"],
                  ["Première", "Première — PS / PA4 (Rouge par défaut)", "badge-couleur-premiere"],
                  ["Terminale", "Terminale — TS / TA4 (Bleu par défaut)", "badge-couleur-terminale"],
                ] as const
              ).map(([niv, lib, inputId]) => (
                <label
                  key={niv}
                  htmlFor={inputId}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border bg-muted/40 px-2 py-1"
                  title={lib}
                >
                  <input
                    id={inputId}
                    type="color"
                    aria-label={`Couleur badge niveau ${niv}`}
                    value={couleursNiveaux[niv]}
                    disabled={!peutModifierStatuts}
                    onChange={(e) =>
                      setCouleursNiveaux((prev) => ({ ...prev, [niv]: e.target.value }))
                    }
                    className="h-5 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
                  />
                  <span className="font-semibold">{niv}</span>
                  <span className="font-mono text-[10px] uppercase text-muted-foreground">
                    {couleursNiveaux[niv]}
                  </span>
                </label>
              ))}
            </div>

            {peutModifierStatuts && (
              <div className="flex flex-wrap items-center gap-1.5">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2 text-xs"
                  onClick={() =>
                    setCouleursNiveaux({
                      "3ème": BADGE_TEMPLATE.couleursNiveauxDefaut["3ème"],
                      Première: BADGE_TEMPLATE.couleursNiveauxDefaut.Première,
                      Terminale: BADGE_TEMPLATE.couleursNiveauxDefaut.Terminale,
                    })
                  }
                >
                  <RotateCcw className="h-3 w-3" />
                  Couleurs par défaut
                </Button>
                <Button
                  type="button"
                  variant={couleursModifiees ? "default" : "outline"}
                  size="sm"
                  className="h-7 px-2.5 text-xs"
                  disabled={enCours}
                  onClick={() => {
                    startTransition(async () => {
                      const res = await enregistrerCouleursBadgesAction(couleursNiveaux);
                      if (!res.ok) {
                        toast.error(res.erreur ?? "Enregistrement impossible.");
                        return;
                      }
                      toast.success(res.message);
                      router.refresh();
                    });
                  }}
                >
                  <Save className="h-3 w-3" />
                  Enregistrer les couleurs
                </Button>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Barre permanente de sélection et d'actions */}
      <div className="flex flex-col gap-2.5 rounded-lg border bg-card/95 p-2.5 shadow-xs backdrop-blur-xs sm:p-3 lg:sticky lg:top-14 lg:z-20 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <Badge variant={nbSelectionnes > 0 ? "default" : "secondary"}>
              {nbSelectionnes} sélectionné(s)
            </Badge>
            <span className="font-medium text-foreground">
              {nbFeuillesA4} feuille{nbFeuillesA4 > 1 ? "s" : ""} A4
              {nbFeuillesA4 > 0 ? ` (${nbFeuillesA4 * 2} pages Recto et verso)` : ""}
            </span>
            <span className="text-xs text-muted-foreground">
              · Tri : {resumeTri} · {donneesTriees.length} résultat(s) filtré(s)
            </span>
          </div>

          {dejaAvecBadgeDansSelection.length > 0 && (
            <p className="flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-300">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              Avertissement : {dejaAvecBadgeDansSelection.length} élève(s) sélectionné(s) ont déjà
              un badge produit (réimpression volontaire).
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={donneesTriees.length === 0}
            onClick={selectionnerToutFiltre}
          >
            Tout sélectionner ({donneesTriees.length})
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={nbSelectionnes === 0}
            onClick={deselectionnerTout}
          >
            Tout désélectionner
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={nbSelectionnes === 0}
            onClick={() => setApercuMode("feuilles")}
          >
            <Eye className="h-4 w-4" />
            Aperçu ({nbFeuillesA4})
          </Button>

          {peutExporter && (
            <Button
              type="button"
              size="sm"
              disabled={nbSelectionnes === 0 || exportEnCours}
              onClick={declencherExportPdf}
            >
              <FileDown className="h-4 w-4" />
              Exporter en PDF (Recto et verso)
            </Button>
          )}

          {peutModifierStatuts && (
            <>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={nbSelectionnes === 0 || enCours}
                onClick={() => setModalLotAction("MARQUER")}
              >
                <CheckCircle2 className="h-4 w-4" />
                Marquer produit
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={nbSelectionnes === 0 || enCours}
                onClick={() => setModalLotAction("RETIRER")}
              >
                <XCircle className="h-4 w-4" />
                Retirer statut badge
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Tableau des apprenants */}
      <div className="w-full min-w-0 overflow-hidden rounded-lg border bg-card">
        <div className="w-full overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-b bg-muted/50 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground sm:text-xs">
            <tr>
              <th className="w-10 px-3 py-3">
                <input
                  type="checkbox"
                  aria-label="Tout sélectionner dans la liste filtrée"
                  checked={donneesTriees.length > 0 && nbSelectionnes === donneesTriees.length}
                  onChange={(e) => {
                    if (e.target.checked) selectionnerToutFiltre();
                    else deselectionnerTout();
                  }}
                  className="h-4 w-4 cursor-pointer rounded border-input accent-primary"
                />
              </th>
              {COLONNES_TRIABLES.map((col) => {
                const idxTri = tri.findIndex((c) => c.champ === col.champ);
                const actif = idxTri >= 0 ? tri[idxTri]! : null;
                return (
                  <th key={col.champ} className="px-3 py-3 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={(e) => cliquerColonneTri(col.champ, e.shiftKey)}
                      title="Cliquer pour trier (Maj+clic pour tri multi-critères)"
                      className="inline-flex cursor-pointer items-center gap-1 hover:text-foreground"
                    >
                      <span>{col.label}</span>
                      {actif ? (
                        actif.sens === "asc" ? (
                          <ArrowUp className="h-3.5 w-3.5 text-primary" />
                        ) : (
                          <ArrowDown className="h-3.5 w-3.5 text-primary" />
                        )
                      ) : (
                        <ArrowUpDown className="h-3.5 w-3.5 opacity-45" />
                      )}
                      {actif && tri.length > 1 && (
                        <span className="rounded bg-primary/15 px-1 text-[10px] font-bold text-primary">
                          {idxTri + 1}
                        </span>
                      )}
                    </button>
                  </th>
                );
              })}
              <th className="px-3 py-3 whitespace-nowrap">Statut badge</th>
              <th className="px-3 py-3 whitespace-nowrap">Données badge</th>
              <th className="px-3 py-3 text-right whitespace-nowrap">Aperçu</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {lignesPage.length === 0 ? (
              <tr>
                <td colSpan={12} className="px-4 py-10 text-center text-muted-foreground">
                  Aucun apprenant ne correspond aux filtres sélectionnés.
                </td>
              </tr>
            ) : (
              lignesPage.map((app) => {
                const selectionne = estSelectionne(app.id);
                const manquants = detecterDonneesManquantesBadge(app);
                const infoStatut = BADGE_STATUT_ELEVE[app.statut];
                return (
                  <tr
                    key={app.id}
                    className={`transition-colors hover:bg-muted/35 ${
                      selectionne ? "bg-primary/5" : ""
                    }`}
                  >
                    <td className="px-3 py-2.5">
                      <input
                        type="checkbox"
                        aria-label={`Sélectionner ${app.nom} ${app.prenom}`}
                        checked={selectionne}
                        onChange={() => basculerSelectionLigne(app.id)}
                        className="h-4 w-4 cursor-pointer rounded border-input accent-primary"
                      />
                    </td>
                    <td className="px-3 py-2.5 font-semibold">
                      <div className="flex flex-col">
                        <Link
                          href={`/apprenants/${app.id}`}
                          className="hover:text-primary hover:underline"
                        >
                          {app.nom}
                        </Link>
                        {app.statut !== StatutApprenant.ACTIF && (
                          <Badge variant={infoStatut.variant} className="mt-0.5 w-fit text-[10px]">
                            {infoStatut.label}
                          </Badge>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-2.5">{app.prenom}</td>
                    <td className="px-3 py-2.5">
                      <Badge variant="secondary">{app.classe}</Badge>
                    </td>
                    <td className="px-3 py-2.5 text-xs text-muted-foreground">{app.niveau}</td>
                    <td className="px-3 py-2.5">
                      {app.specialite ? (
                        <Badge variant="outline">{app.specialite}</Badge>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-xs">
                      <span>{app.id}</span>
                      <span className="text-muted-foreground">
                        {" "}
                        / {app.matriculeScolaire ?? "—"}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-xs">{app.etablissement}</td>
                    <td className="px-3 py-2.5 text-xs text-muted-foreground whitespace-nowrap">
                      {app.dateEnregistrementFr}
                    </td>
                    <td className="px-3 py-2.5">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={app.aBadge}
                        aria-label={`A son badge pour ${app.nom} ${app.prenom}`}
                        disabled={!peutModifierStatuts || enCours}
                        onClick={() => toggleBadgeEnLigne(app)}
                        className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                          app.aBadge
                            ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200"
                            : "border-slate-300 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                        }`}
                      >
                        <span
                          className={`inline-block h-2.5 w-2.5 rounded-full ${
                            app.aBadge ? "bg-emerald-600" : "bg-slate-400"
                          }`}
                        />
                        {app.aBadge ? "Produit" : "À produire"}
                      </button>
                    </td>
                    <td className="px-3 py-2.5">
                      {manquants.length === 0 ? (
                        <span className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
                          Complet
                        </span>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {manquants.map((m) => (
                            <Badge key={m} variant="warning" className="text-[10px]">
                              {m}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Aperçu du badge de ${app.nom} ${app.prenom}`}
                        onClick={() => {
                          setApercuUnique(app);
                          setApercuMode("unique");
                        }}
                      >
                        <Eye className="h-4 w-4" />
                      </Button>
                    </td>
                  </tr>
                );
              })
            )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pagination */}
      {donneesTriees.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            <span>Lignes par page :</span>
            <select
              aria-label="Nombre de lignes par page"
              value={taillePage}
              onChange={(e) => {
                setTaillePage(Number(e.target.value));
                setPage(1);
              }}
              className="h-8 rounded-md border border-input bg-card px-2 text-xs text-foreground"
            >
              {[25, 50, 100].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
            <span>
              Page {pageCourante} / {totalPages}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={pageCourante === 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft className="h-4 w-4" />
              Précédente
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={pageCourante >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Suivante
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Aperçu (badge isolé ou feuilles A4) */}
      <BadgePreviewDialog
        ouvert={apercuMode !== null}
        onOpenChange={(o) => {
          if (!o) setApercuMode(null);
        }}
        mode={apercuMode ?? "feuilles"}
        apprenantUnique={apercuUnique}
        apprenantsFeuilles={selectionOrdonnee}
        config={configEffectif}
        logoDataUrl={logoDataUrl}
        resumeTri={resumeTri}
        peutExporter={peutExporter}
        onDemanderExport={declencherExportPdf}
      />

      {/* Modale données manquantes avant export */}
      <Dialog open={modalManquantsOuverte} onOpenChange={setModalManquantsOuverte}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-amber-700 dark:text-amber-300">
              <AlertTriangle className="h-5 w-5" />
              Données manquantes dans la sélection ({selectionAvecManquants.length} élève(s))
            </DialogTitle>
            <DialogDescription>
              Les champs vides (matricule scolaire, contact parent ou établissement) s&apos;imprimeront
              avec des pointillés à compléter à la main.
            </DialogDescription>
          </DialogHeader>

          <div className="max-h-64 space-y-2 overflow-y-auto rounded-md border p-3 text-sm">
            {selectionAvecManquants.map(({ apprenant, manquants }) => (
              <div
                key={apprenant.id}
                className="flex flex-wrap items-center justify-between gap-2 border-b pb-1.5 last:border-b-0 last:pb-0"
              >
                <div>
                  <span className="font-medium">
                    {apprenant.nom} {apprenant.prenom}
                  </span>{" "}
                  <span className="font-mono text-xs text-muted-foreground">({apprenant.id})</span>
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  {manquants.map((m) => (
                    <Badge key={m} variant="warning" className="text-[10px]">
                      {m}
                    </Badge>
                  ))}
                  <Link
                    href={`/apprenants/${apprenant.id}`}
                    className="ml-1 text-xs font-medium text-primary hover:underline"
                  >
                    Corriger
                  </Link>
                </div>
              </div>
            ))}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setModalManquantsOuverte(false)}
            >
              Corriger d&apos;abord
            </Button>
            <Button
              type="button"
              onClick={() => {
                setModalManquantsOuverte(false);
                setModalConfirmExportOuverte(true);
              }}
            >
              Continuer quand même
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modale confirmation avant génération PDF */}
      <Dialog
        open={modalConfirmExportOuverte}
        onOpenChange={(o) => !exportEnCours && setModalConfirmExportOuverte(o)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirmer l&apos;export PDF des badges</DialogTitle>
            <DialogDescription>
              Le document est généré en mémoire sans modifier le statut « A son badge » des
              apprenants.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2 rounded-md border bg-muted/40 p-3 text-sm">
            <p>
              <strong>Nombre de badges :</strong> {nbSelectionnes} apprenant(s)
            </p>
            <p>
              <strong>Nombre de feuilles A4 :</strong> {nbFeuillesA4} feuille(s) ({nbFeuillesA4 * 2}{" "}
              page(s) PDF)
            </p>
            <p>
              <strong>Mode d&apos;impression :</strong> Recto et verso (retournement sur le bord long)
            </p>
            <p>
              <strong>Tri appliqué :</strong> {resumeTri}
            </p>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={exportEnCours}
              onClick={() => setModalConfirmExportOuverte(false)}
            >
              Annuler
            </Button>
            <Button type="button" disabled={exportEnCours} onClick={executerExportPdf}>
              <FileDown className="h-4 w-4" />
              {exportEnCours ? "Génération en cours..." : "Générer et télécharger le PDF"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modale confirmation marquer / retirer statut produit */}
      <Dialog open={modalLotAction !== null} onOpenChange={(o) => !o && setModalLotAction(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {modalLotAction === "MARQUER"
                ? "Marquer comme badge produit"
                : "Retirer le statut « badge produit »"}
            </DialogTitle>
            <DialogDescription>
              {modalLotAction === "MARQUER"
                ? `Confirmez-vous le passage à « badge produit » pour ${nbSelectionnes} apprenant(s) sélectionné(s) ?`
                : `Confirmez-vous le retrait du statut « badge produit » pour ${nbSelectionnes} apprenant(s) (ex. badge perdu à réimprimer) ?`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setModalLotAction(null)}>
              Annuler
            </Button>
            <Button type="button" disabled={enCours} onClick={confirmerActionLot}>
              Confirmer ({nbSelectionnes})
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
