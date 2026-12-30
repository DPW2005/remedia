"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle } from "lucide-react";
import { Sexe, StatutApprenant } from "@prisma/client";
import { toast } from "sonner";
import { enregistrerApprenantAction } from "@/actions/apprenants";
import { Button } from "@/components/ui/button";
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
  extraireClasseEtSpecialite,
  normaliserSpecialite,
  SPECIALITES_PAR_CLASSE_SOCLE,
  type ClasseSocleNom,
} from "@/lib/constants";
import type { ApprenantDto, TuteurDto } from "./types";

const OPTION_NOUVELLE_SPECIALITE = "__NOUVELLE__";

export function ApprenantFormDialog({
  ouvert,
  onOpenChange,
  apprenantEdit,
  apprenantsExistants,
  tuteurs,
  anneeScolaireId,
}: {
  ouvert: boolean;
  onOpenChange: (o: boolean) => void;
  apprenantEdit: ApprenantDto | null;
  apprenantsExistants: ApprenantDto[];
  tuteurs: TuteurDto[];
  anneeScolaireId: string;
}) {
  const router = useRouter();
  const [enCours, startTransition] = useTransition();

  const [nom, setNom] = useState(apprenantEdit?.nom ?? "");
  const [prenom, setPrenom] = useState(apprenantEdit?.prenom ?? "");
  const [sexe, setSexe] = useState<Sexe>(apprenantEdit?.sexe ?? Sexe.M);
  const [dateNaissance, setDateNaissance] = useState(
    apprenantEdit?.dateNaissanceIso ?? "2009-01-01",
  );
  const initial = apprenantEdit
    ? extraireClasseEtSpecialite(apprenantEdit.classe, apprenantEdit.specialite)
    : { classe: CLASSES_SOCLES[0], specialite: SPECIALITES_PAR_CLASSE_SOCLE[CLASSES_SOCLES[0]][0]! };

  const [classe, setClasse] = useState<ClasseSocleNom>(initial.classe);

  const optionsSpecialite = useMemo(() => {
    const base = [...SPECIALITES_PAR_CLASSE_SOCLE[classe]];
    const vus = new Set(base.map((s) => s.toUpperCase()));
    const personnalisees: string[] = [];

    const ajouterSiAbsente = (spec?: string | null) => {
      const norm = normaliserSpecialite(spec);
      if (!norm) return;
      const cle = norm.toUpperCase();
      if (vus.has(cle)) return;
      vus.add(cle);
      personnalisees.push(norm);
    };

    for (const a of apprenantsExistants) {
      if (a.classe === classe) {
        ajouterSiAbsente(a.specialite);
      }
    }
    if (apprenantEdit && apprenantEdit.classe === classe) {
      ajouterSiAbsente(apprenantEdit.specialite);
    }

    personnalisees.sort((a, b) => a.localeCompare(b, "fr"));
    return [...base, ...personnalisees];
  }, [apprenantsExistants, apprenantEdit, classe]);

  const [specialiteSelection, setSpecialiteSelection] = useState<string>(
    initial.specialite ?? SPECIALITES_PAR_CLASSE_SOCLE[initial.classe][0]!,
  );
  const [nouvelleSpecialite, setNouvelleSpecialite] = useState<string>("");
  const [etablissement, setEtablissement] = useState(apprenantEdit?.etablissement ?? "");
  const [matriculeScolaire, setMatriculeScolaire] = useState(
    apprenantEdit?.matriculeScolaire ?? "",
  );
  const [lieuResidence, setLieuResidence] = useState(apprenantEdit?.lieuResidence ?? "");
  const [statut, setStatut] = useState<StatutApprenant>(
    apprenantEdit?.statut ?? StatutApprenant.ACTIF,
  );
  const [motifChangement, setMotifChangement] = useState("");
  const [aBadge, setABadge] = useState(apprenantEdit?.aBadge ?? false);
  const [malade, setMalade] = useState(apprenantEdit?.malade ?? false);
  const [detailsMaladie, setDetailsMaladie] = useState(apprenantEdit?.detailsMaladie ?? "");

  const [modeTuteur, setModeTuteur] = useState<"EXISTANT" | "NOUVEAU" | "AUCUN">(
    apprenantEdit
      ? apprenantEdit.tuteurId
        ? "EXISTANT"
        : "AUCUN"
      : tuteurs.length > 0
        ? "EXISTANT"
        : "NOUVEAU",
  );
  const [tuteurId, setTuteurId] = useState(apprenantEdit?.tuteurId ?? tuteurs[0]?.id ?? "");
  const [tutNom, setTutNom] = useState("");
  const [tutPrenom, setTutPrenom] = useState("");
  const [tutTel, setTutTel] = useState("");
  const [tutResidence, setTutResidence] = useState("");

  const [erreur, setErreur] = useState<string | null>(null);

  const specialiteFinale =
    specialiteSelection === OPTION_NOUVELLE_SPECIALITE
      ? nouvelleSpecialite.trim()
      : specialiteSelection;

  const classeOuStatutModifie = Boolean(
    apprenantEdit &&
      (apprenantEdit.classe !== classe ||
        (apprenantEdit.specialite ?? "") !== specialiteFinale ||
        apprenantEdit.statut !== statut),
  );

  function changerClasse(nouvelleClasse: ClasseSocleNom) {
    setClasse(nouvelleClasse);
    if (specialiteSelection === OPTION_NOUVELLE_SPECIALITE) return;

    const baseNouvelle = SPECIALITES_PAR_CLASSE_SOCLE[nouvelleClasse];
    const dejaDansNouvelle =
      baseNouvelle.some((s) => s.toUpperCase() === specialiteSelection.toUpperCase()) ||
      apprenantsExistants.some(
        (a) =>
          a.classe === nouvelleClasse &&
          a.specialite?.toUpperCase() === specialiteSelection.toUpperCase(),
      );

    if (!dejaDansNouvelle) {
      setSpecialiteSelection(baseNouvelle[0]!);
    }
  }

  const doublonPotentiel = useMemo(() => {
    const n = nom.trim().toUpperCase();
    const p = prenom.trim().toLowerCase();
    if (!n || !p || !dateNaissance) return null;
    return (
      apprenantsExistants.find(
        (a) =>
          a.id !== apprenantEdit?.id &&
          a.nom.toUpperCase() === n &&
          a.prenom.toLowerCase() === p &&
          a.dateNaissanceIso === dateNaissance,
      ) ?? null
    );
  }, [apprenantsExistants, apprenantEdit?.id, nom, prenom, dateNaissance]);

  function soumettre(e: React.FormEvent) {
    e.preventDefault();
    setErreur(null);
    startTransition(async () => {
      const res = await enregistrerApprenantAction({
        id: apprenantEdit?.id,
        nom,
        prenom,
        sexe,
        etablissement,
        dateNaissance,
        classe,
        specialite: specialiteFinale,
        matriculeScolaire: matriculeScolaire.trim() || null,
        malade,
        detailsMaladie: malade ? detailsMaladie : null,
        lieuResidence,
        statut,
        aBadge,
        anneeScolaireId,
        motifChangement: classeOuStatutModifie ? motifChangement : null,
        modeTuteur,
        tuteurId: modeTuteur === "EXISTANT" ? tuteurId : null,
        nouveauTuteur:
          modeTuteur === "NOUVEAU"
            ? {
                nom: tutNom,
                prenom: tutPrenom,
                telephone: tutTel,
                lieuResidence: tutResidence,
              }
            : undefined,
      });

      if (!res.ok) {
        setErreur(res.erreur ?? "Erreur lors de l'enregistrement.");
        return;
      }

      toast.success(res.message);
      onOpenChange(false);
      router.refresh();
    });
  }

  return (
    <Dialog open={ouvert} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {apprenantEdit
              ? `Modifier l'apprenant ${apprenantEdit.id}`
              : "Inscrire un nouvel apprenant"}
          </DialogTitle>
          <DialogDescription>
            {apprenantEdit
              ? "Tout changement de classe ou de statut est tracé dans l'historique."
              : "Un identifiant structuré (initiales de la classe + rang sur 3 chiffres, ex. PC001, PAC001) sera attribué automatiquement."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={soumettre} className="space-y-4">
          {erreur && (
            <div
              role="alert"
              className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {erreur}
            </div>
          )}

          {doublonPotentiel && (
            <div className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Doublon potentiel détecté : {doublonPotentiel.nom} {doublonPotentiel.prenom} (
                {doublonPotentiel.id}, {doublonPotentiel.classe}) existe déjà avec la même date de
                naissance.
              </span>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="app-nom">Nom</Label>
              <Input id="app-nom" value={nom} onChange={(e) => setNom(e.target.value)} required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="app-prenom">Prénom</Label>
              <Input
                id="app-prenom"
                value={prenom}
                onChange={(e) => setPrenom(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="app-sexe">Sexe</Label>
              <select
                id="app-sexe"
                value={sexe}
                onChange={(e) => setSexe(e.target.value as Sexe)}
                className="flex h-10 w-full rounded-md border border-input bg-card px-3 py-2 text-sm"
              >
                <option value="M">Masculin (M)</option>
                <option value="F">Féminin (F)</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="app-naiss">Date de naissance</Label>
              <Input
                id="app-naiss"
                type="date"
                value={dateNaissance}
                onChange={(e) => setDateNaissance(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="app-classe">Classe</Label>
              <select
                id="app-classe"
                value={classe}
                onChange={(e) => changerClasse(e.target.value as ClasseSocleNom)}
                className="flex h-10 w-full rounded-md border border-input bg-card px-3 py-2 text-sm"
                required
              >
                {CLASSES_SOCLES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="app-specialite">Spécialité</Label>
              <select
                id="app-specialite"
                value={specialiteSelection}
                onChange={(e) => setSpecialiteSelection(e.target.value)}
                className="flex h-10 w-full rounded-md border border-input bg-card px-3 py-2 text-sm"
                required
              >
                {optionsSpecialite.map((spec) => (
                  <option key={spec} value={spec}>
                    {spec}
                  </option>
                ))}
                <option value={OPTION_NOUVELLE_SPECIALITE}>
                  + Saisir une nouvelle spécialité...
                </option>
              </select>
            </div>
          </div>

          {specialiteSelection === OPTION_NOUVELLE_SPECIALITE && (
            <div className="space-y-1.5">
              <Label htmlFor="app-nouvelle-specialite">Nouvelle spécialité</Label>
              <Input
                id="app-nouvelle-specialite"
                value={nouvelleSpecialite}
                onChange={(e) => setNouvelleSpecialite(e.target.value)}
                placeholder="Ex. Chinoise, Italienne, SES, Technique..."
                required
              />
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="app-etab">Établissement d&apos;origine</Label>
              <Input
                id="app-etab"
                value={etablissement}
                onChange={(e) => setEtablissement(e.target.value)}
                placeholder="Ex. Lycée de Biyem-Assi"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="app-matricule">Matricule scolaire (optionnel)</Label>
              <Input
                id="app-matricule"
                value={matriculeScolaire}
                onChange={(e) => setMatriculeScolaire(e.target.value)}
                placeholder="Peut être ajouté ultérieurement"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="app-res">Lieu de résidence</Label>
              <Input
                id="app-res"
                value={lieuResidence}
                onChange={(e) => setLieuResidence(e.target.value)}
                placeholder="Ex. Kong"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="app-statut">Statut</Label>
              <select
                id="app-statut"
                value={statut}
                onChange={(e) => setStatut(e.target.value as StatutApprenant)}
                className="flex h-10 w-full rounded-md border border-input bg-card px-3 py-2 text-sm"
              >
                <option value="ACTIF">Actif</option>
                <option value="SUSPENDU">Suspendu</option>
                <option value="EXCLU">Exclu</option>
              </select>
            </div>
          </div>

          {classeOuStatutModifie && (
            <div className="space-y-1.5 rounded-md border bg-muted/40 p-3">
              <Label htmlFor="app-motif">Motif du changement de classe ou de statut</Label>
              <Input
                id="app-motif"
                value={motifChangement}
                onChange={(e) => setMotifChangement(e.target.value)}
                placeholder="Ex. Réorientation vers PC / Absence prolongée"
              />
            </div>
          )}

          <div className="rounded-md border p-3">
            <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                checked={aBadge}
                onChange={(e) => setABadge(e.target.checked)}
                className="h-4 w-4 rounded border-input accent-primary"
              />
              A son badge (badge d&apos;accès déjà produit)
            </label>
          </div>

          {/* Section médicale */}
          <div className="space-y-2 rounded-md border p-3">
            <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                checked={malade}
                onChange={(e) => setMalade(e.target.checked)}
                className="h-4 w-4 rounded border-input accent-primary"
              />
              Signaler une condition médicale particulière
            </label>
            {malade && (
              <div className="space-y-1.5">
                <Label htmlFor="app-maladie">Détails médicaux (obligatoires)</Label>
                <Textarea
                  id="app-maladie"
                  value={detailsMaladie}
                  onChange={(e) => setDetailsMaladie(e.target.value)}
                  placeholder="Préciser l'allergie, le traitement ou les précautions à prendre..."
                  required
                />
              </div>
            )}
          </div>

          {/* Section Tuteur */}
          <div className="space-y-3 rounded-md border p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label>Tuteur / Responsable légal</Label>
              <div className="flex flex-wrap gap-1.5 text-xs">
                <button
                  type="button"
                  onClick={() => setModeTuteur("EXISTANT")}
                  className={`cursor-pointer rounded-md border px-2.5 py-1 ${
                    modeTuteur === "EXISTANT"
                      ? "bg-primary text-primary-foreground"
                      : "bg-card text-foreground"
                  }`}
                >
                  Tuteur existant
                </button>
                <button
                  type="button"
                  onClick={() => setModeTuteur("NOUVEAU")}
                  className={`cursor-pointer rounded-md border px-2.5 py-1 ${
                    modeTuteur === "NOUVEAU"
                      ? "bg-primary text-primary-foreground"
                      : "bg-card text-foreground"
                  }`}
                >
                  + Nouveau tuteur
                </button>
                <button
                  type="button"
                  onClick={() => setModeTuteur("AUCUN")}
                  className={`cursor-pointer rounded-md border px-2.5 py-1 ${
                    modeTuteur === "AUCUN"
                      ? "bg-primary text-primary-foreground"
                      : "bg-card text-foreground"
                  }`}
                >
                  Renseigner plus tard
                </button>
              </div>
            </div>

            {modeTuteur === "EXISTANT" && (
              <select
                aria-label="Choisir un tuteur existant"
                value={tuteurId}
                onChange={(e) => setTuteurId(e.target.value)}
                className="flex h-10 w-full rounded-md border border-input bg-card px-3 py-2 text-sm"
                required
              >
                <option value="">— Sélectionner un tuteur —</option>
                {tuteurs.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.nom} {t.prenom} — {t.telephone} ({t.lieuResidence})
                  </option>
                ))}
              </select>
            )}

            {modeTuteur === "NOUVEAU" && (
              <div className="grid gap-3 sm:grid-cols-2">
                <Input
                  placeholder="Nom du tuteur"
                  value={tutNom}
                  onChange={(e) => setTutNom(e.target.value)}
                  required
                />
                <Input
                  placeholder="Prénom du tuteur"
                  value={tutPrenom}
                  onChange={(e) => setTutPrenom(e.target.value)}
                  required
                />
                <Input
                  placeholder="Téléphone du tuteur"
                  value={tutTel}
                  onChange={(e) => setTutTel(e.target.value)}
                  required
                />
                <Input
                  placeholder="Lieu de résidence du tuteur"
                  value={tutResidence}
                  onChange={(e) => setTutResidence(e.target.value)}
                  required
                />
              </div>
            )}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Annuler
            </Button>
            <Button type="submit" disabled={enCours}>
              {enCours
                ? "Enregistrement..."
                : apprenantEdit
                  ? "Mettre à jour"
                  : "Valider l'inscription"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
