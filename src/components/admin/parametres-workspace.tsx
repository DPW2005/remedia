"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Cloud, Copy, ExternalLink, IdCard, RotateCcw, Save, Upload } from "lucide-react";
import { toast } from "sonner";
import { enregistrerParametresAction, televerserLogoAction } from "@/actions/admin";
import { RemediaLogo } from "@/components/brand/remedia-logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { BADGE_TEMPLATE } from "@/lib/badges/template";
import { JOURS_SEMAINE } from "@/lib/constants";
import type { ParametresClient } from "@/lib/parametres";

export function ParametresWorkspace({
  init,
  callbackUriDefaut,
  estVercel,
}: {
  init: ParametresClient;
  callbackUriDefaut: string;
  estVercel: boolean;
}) {
  const router = useRouter();
  const [enCours, startTransition] = useTransition();

  const [seuilAdmission, setSeuilAdmission] = useState(String(init.seuil_admission));
  const [nomCommission, setNomCommission] = useState(init.nom_commission);
  const [nomOrganisation, setNomOrganisation] = useState(init.nom_organisation);
  const [joursCours, setJoursCours] = useState<number[]>(init.jours_cours);
  const [conservationLogs, setConservationLogs] = useState(
    String(init.conservation_logs_jours),
  );
  const [conservationCorbeille, setConservationCorbeille] = useState(
    String(init.conservation_corbeille_jours),
  );
  const [logsDefaut, setLogsDefaut] = useState(String(init.logs_lignes_defaut));
  const [maxEchecs, setMaxEchecs] = useState(String(init.max_echecs_connexion));
  const [dureeVerrou, setDureeVerrou] = useState(String(init.duree_verrouillage_minutes));
  const [delaiRevocationSession, setDelaiRevocationSession] = useState(
    String(init.delai_revocation_session_minutes),
  );
  const [delaiAppel, setDelaiAppel] = useState(String(init.delai_retard_appel_heures));
  const [driveActif, setDriveActif] = useState(init.drive_actif);
  const [driveClientId, setDriveClientId] = useState(init.drive_client_id);
  const [driveClientSecret, setDriveClientSecret] = useState("");
  const [reinitDriveSecret, setReinitDriveSecret] = useState(false);
  const [driveFolderName, setDriveFolderName] = useState(init.drive_folder_name);
  const [driveFolderId, setDriveFolderId] = useState(init.drive_folder_id);
  const [driveRedirectUri, setDriveRedirectUri] = useState(init.drive_redirect_uri);
  const [badgeLargeurMm, setBadgeLargeurMm] = useState(String(init.badge_largeur_mm));
  const [badgeHauteurMm, setBadgeHauteurMm] = useState(String(init.badge_hauteur_mm));
  const [badgeEcartMm, setBadgeEcartMm] = useState(String(init.badge_ecart_mm));
  const [badgeAnneeLibelle, setBadgeAnneeLibelle] = useState(init.badge_annee_libelle);
  const [badgeSignature, setBadgeSignature] = useState(init.badge_signature);
  const [badgeContacts, setBadgeContacts] = useState(init.badge_contacts);
  const [badgeReglementTexte, setBadgeReglementTexte] = useState(init.badge_reglement_texte);
  const [erreur, setErreur] = useState<string | null>(null);

  function toggleJour(num: number) {
    setJoursCours((prev) =>
      prev.includes(num) ? prev.filter((j) => j !== num) : [...prev, num].sort(),
    );
  }

  function copierCallbackUri() {
    const uri = driveRedirectUri.trim() || callbackUriDefaut;
    navigator.clipboard
      ?.writeText(uri)
      .then(() => toast.success("URI de redirection copiée dans le presse-papier."))
      .catch(() => toast.error("Copie impossible dans ce navigateur."));
  }

  function soumettreParametres(e: React.FormEvent) {
    e.preventDefault();
    setErreur(null);
    startTransition(async () => {
      const res = await enregistrerParametresAction({
        seuil_admission: Number(seuilAdmission),
        jours_cours: joursCours,
        nom_commission: nomCommission,
        nom_organisation: nomOrganisation,
        conservation_logs_jours: Number(conservationLogs),
        conservation_corbeille_jours: Number(conservationCorbeille),
        logs_lignes_defaut: Number(logsDefaut),
        max_echecs_connexion: Number(maxEchecs),
        duree_verrouillage_minutes: Number(dureeVerrou),
        delai_revocation_session_minutes: Number(delaiRevocationSession),
        delai_retard_appel_heures: Number(delaiAppel),
        drive_actif: driveActif,
        drive_client_id: driveClientId,
        drive_client_secret: driveClientSecret || undefined,
        reinitialiser_drive_secret: reinitDriveSecret,
        drive_folder_name: driveFolderName,
        drive_folder_id: driveFolderId,
        drive_redirect_uri: driveRedirectUri,
        badge_largeur_mm: Number(badgeLargeurMm),
        badge_hauteur_mm: Number(badgeHauteurMm),
        badge_ecart_mm: Number(badgeEcartMm),
        badge_annee_libelle: badgeAnneeLibelle,
        badge_signature: badgeSignature,
        badge_contacts: badgeContacts,
        badge_reglement_texte: badgeReglementTexte,
      });
      if (!res.ok) {
        setErreur(res.erreur ?? "Enregistrement impossible.");
        return;
      }
      setDriveClientSecret("");
      setReinitDriveSecret(false);
      toast.success(res.message);
      router.refresh();
    });
  }

  function soumettreLogo(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = await televerserLogoAction(formData);
      if (!res.ok) {
        toast.error(res.erreur ?? "Mise à jour du logo impossible.");
        return;
      }
      toast.success(res.message);
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Paramètres généraux</h1>
        <p className="text-sm text-muted-foreground">
          Règles pédagogiques, sécurité de connexion, conservation des données et identité locale.
        </p>
      </div>

      <form onSubmit={soumettreParametres} className="space-y-6">
        {erreur && (
          <div className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {erreur}
          </div>
        )}

        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Identité & Pédagogie</CardTitle>
              <CardDescription>
                « Remedia » reste le nom fixe du produit ; la commission reste paramétrable.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="p-comm">Nom de la commission</Label>
                  <Input
                    id="p-comm"
                    value={nomCommission}
                    onChange={(e) => setNomCommission(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="p-org">Organisation (CRECK)</Label>
                  <Input
                    id="p-org"
                    value={nomOrganisation}
                    onChange={(e) => setNomOrganisation(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-seuil">Seuil d&apos;admission aux examens (/ 20)</Label>
                <Input
                  id="p-seuil"
                  type="number"
                  step="0.5"
                  min="1"
                  max="20"
                  value={seuilAdmission}
                  onChange={(e) => setSeuilAdmission(e.target.value)}
                  required
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Sécurité & Conservation</CardTitle>
              <CardDescription>
                Verrouillage de connexion, rétention des journaux et de la corbeille
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="p-echecs">Tentatives avant verrouillage</Label>
                <Input
                  id="p-echecs"
                  type="number"
                  min="2"
                  max="20"
                  value={maxEchecs}
                  onChange={(e) => setMaxEchecs(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-verrou">Durée verrouillage (min)</Label>
                <Input
                  id="p-verrou"
                  type="number"
                  min="1"
                  max="1440"
                  value={dureeVerrou}
                  onChange={(e) => setDureeVerrou(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="p-session-inactiv">
                  Délai de révocation auto d&apos;une session inactive (min)
                </Label>
                <Input
                  id="p-session-inactiv"
                  type="number"
                  min="5"
                  max="43200"
                  value={delaiRevocationSession}
                  onChange={(e) => setDelaiRevocationSession(e.target.value)}
                  required
                />
                <p className="text-xs text-muted-foreground">
                  Ex. 120 min (2 h) — révoque automatiquement la session après cette durée
                  d&apos;inactivité.
                </p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-logs-j">Conservation logs (jours)</Label>
                <Input
                  id="p-logs-j"
                  type="number"
                  min="7"
                  max="3650"
                  value={conservationLogs}
                  onChange={(e) => setConservationLogs(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-corb-j">Conservation corbeille (jours)</Label>
                <Input
                  id="p-corb-j"
                  type="number"
                  min="1"
                  max="365"
                  value={conservationCorbeille}
                  onChange={(e) => setConservationCorbeille(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-logs-n">Lignes logs par défaut</Label>
                <select
                  id="p-logs-n"
                  value={logsDefaut}
                  onChange={(e) => setLogsDefaut(e.target.value)}
                  className="flex h-10 w-full rounded-md border border-input bg-card px-3 text-sm"
                >
                  <option value="100">100 lignes</option>
                  <option value="200">200 lignes</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-retard">Délai retard d&apos;appel (h)</Label>
                <Input
                  id="p-retard"
                  type="number"
                  min="1"
                  max="720"
                  value={delaiAppel}
                  onChange={(e) => setDelaiAppel(e.target.value)}
                  required
                />
              </div>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Jours de cours</CardTitle>
            <CardDescription>
              Jours habituels de cours pris en compte dans l&apos;organisation hebdomadaire.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Jours de cours habituels</Label>
              <div className="flex flex-wrap gap-2">
                {JOURS_SEMAINE.map((j) => (
                  <label
                    key={j.numero}
                    className="flex cursor-pointer items-center gap-2 rounded-md border px-3 py-1.5 text-sm"
                  >
                    <input
                      type="checkbox"
                      checked={joursCours.includes(j.numero)}
                      onChange={() => toggleJour(j.numero)}
                      className="h-4 w-4 accent-primary"
                    />
                    {j.libelle}
                  </label>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card id="google-drive">
          <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Cloud className="h-5 w-5 text-primary" />
                Connexion Google Drive (Sauvegardes)
              </CardTitle>
              <CardDescription>
                Identifiants OAuth 2.0 pour sauvegarder les dumps manuels et automatiques dans
                Google Drive dès qu&apos;une connexion internet est disponible.
              </CardDescription>
            </div>
            <Badge variant={init.drive_lie ? "success" : "secondary"}>
              {init.drive_lie
                ? `Lié : ${init.drive_compte_email || "Compte Google"}`
                : "Compte non lié"}
            </Badge>
          </CardHeader>
          <CardContent className="space-y-4">
            <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium">
              <input
                type="checkbox"
                checked={driveActif}
                onChange={(e) => setDriveActif(e.target.checked)}
                className="h-4 w-4 accent-primary"
              />
              Activer la synchronisation vers Google Drive lors des sauvegardes
            </label>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="p-drive-cid">ID client OAuth Google</Label>
                <Input
                  id="p-drive-cid"
                  value={driveClientId}
                  onChange={(e) => setDriveClientId(e.target.value)}
                  placeholder="xxxxxx.apps.googleusercontent.com"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="p-drive-csec">Secret client OAuth Google</Label>
                <Input
                  id="p-drive-csec"
                  type="password"
                  autoComplete="new-password"
                  value={driveClientSecret}
                  onChange={(e) => {
                    setDriveClientSecret(e.target.value);
                    if (e.target.value) setReinitDriveSecret(false);
                  }}
                  placeholder={
                    init.drive_client_secret_configure && !reinitDriveSecret
                      ? "Configuré (laisser vide pour conserver)"
                      : "GOCSPX-..."
                  }
                />
                {init.drive_client_secret_configure && (
                  <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                    <input
                      type="checkbox"
                      checked={reinitDriveSecret}
                      onChange={(e) => {
                        setReinitDriveSecret(e.target.checked);
                        if (e.target.checked) setDriveClientSecret("");
                      }}
                      className="h-3.5 w-3.5 accent-primary"
                    />
                    Effacer le secret enregistré et délier le compte
                  </label>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="p-drive-fname">Nom du dossier Google Drive</Label>
                <Input
                  id="p-drive-fname"
                  value={driveFolderName}
                  onChange={(e) => setDriveFolderName(e.target.value)}
                  placeholder="Remedia Backups"
                />
                <p className="text-xs text-muted-foreground">
                  Créé automatiquement dans « Mon Drive » si aucun ID de dossier n&apos;est fixé.
                </p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="p-drive-fid">ID ou lien du dossier cible (optionnel)</Label>
                <Input
                  id="p-drive-fid"
                  value={driveFolderId}
                  onChange={(e) => setDriveFolderId(e.target.value)}
                  placeholder="Ex. 1AbC... ou https://drive.google.com/drive/folders/..."
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="p-drive-redir">
                  URI de redirection OAuth autorisée (laisser vide par défaut)
                </Label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input
                    id="p-drive-redir"
                    value={driveRedirectUri}
                    onChange={(e) => setDriveRedirectUri(e.target.value)}
                    placeholder={callbackUriDefaut}
                  />
                  <Button type="button" variant="outline" size="sm" onClick={copierCallbackUri}>
                    <Copy className="h-3.5 w-3.5" />
                    Copier l&apos;URI
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  À ajouter dans Google Cloud Console → Identifiants OAuth 2.0 → URI de redirection
                  autorisés :{" "}
                  <code className="rounded bg-muted px-1 py-0.5">
                    {driveRedirectUri.trim() || callbackUriDefaut}
                  </code>
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-2 rounded-md border bg-muted/30 p-3 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
              <p>
                Une fois les identifiants enregistrés ici, finalisez l&apos;autorisation du compte
                Google dans <strong>Administration → Sauvegardes</strong>.
              </p>
              <Button asChild type="button" variant="outline" size="sm" className="shrink-0">
                <Link href="/admin/sauvegardes">
                  Aller à Sauvegardes
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <IdCard className="h-5 w-5 text-primary" />
              Badges d&apos;accès (Recto / Verso A4)
            </CardTitle>
            <CardDescription>
              Dimensions (format B7 par défaut : 88 × 125 mm, 4 badges par feuille A4), mentions et
              règlement intérieur imprimés sur les badges des apprenants.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="p-badge-w">Largeur du badge (mm)</Label>
                <Input
                  id="p-badge-w"
                  type="number"
                  step="1"
                  min={60}
                  max={94}
                  value={badgeLargeurMm}
                  onChange={(e) => setBadgeLargeurMm(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-badge-h">Hauteur du badge (mm)</Label>
                <Input
                  id="p-badge-h"
                  type="number"
                  step="1"
                  min={85}
                  max={138}
                  value={badgeHauteurMm}
                  onChange={(e) => setBadgeHauteurMm(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-badge-gap">Écart entre badges (mm)</Label>
                <Input
                  id="p-badge-gap"
                  type="number"
                  step="1"
                  min={2}
                  max={24}
                  value={badgeEcartMm}
                  onChange={(e) => setBadgeEcartMm(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="p-badge-sig">Libellé de signature (recto)</Label>
                <Input
                  id="p-badge-sig"
                  value={badgeSignature}
                  onChange={(e) => setBadgeSignature(e.target.value)}
                  placeholder={BADGE_TEMPLATE.textes.signatureRectoDefaut}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-badge-annee">
                  Mention d&apos;année forcée (optionnel)
                </Label>
                <Input
                  id="p-badge-annee"
                  value={badgeAnneeLibelle}
                  onChange={(e) => setBadgeAnneeLibelle(e.target.value)}
                  placeholder="Laisser vide pour utiliser l'année scolaire courante"
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="p-badge-contacts">Numéros de contact (pied de page)</Label>
                <Input
                  id="p-badge-contacts"
                  value={badgeContacts}
                  onChange={(e) => setBadgeContacts(e.target.value)}
                  placeholder={BADGE_TEMPLATE.textes.contactsDefaut}
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="p-badge-reglement">
                  Texte du règlement intérieur (verso)
                </Label>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setBadgeReglementTexte(BADGE_TEMPLATE.textes.reglementDefaut)}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Restaurer le texte initial
                </Button>
              </div>
              <Textarea
                id="p-badge-reglement"
                rows={8}
                value={badgeReglementTexte}
                onChange={(e) => setBadgeReglementTexte(e.target.value)}
                required
              />
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end">
          <Button type="submit" disabled={enCours}>
            <Save className="h-4 w-4" />
            {enCours ? "Enregistrement..." : "Enregistrer les paramètres"}
          </Button>
        </div>
      </form>

      <Card>
        <CardHeader>
          <CardTitle>Logo de l&apos;application</CardTitle>
          <CardDescription>
            Fichier servi depuis /public/logo.png (format PNG, max 2 Mo).
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <RemediaLogo />
          {estVercel ? (
            <p className="text-xs text-muted-foreground">
              Mode test Vercel détecté : remplacez <code>public/logo.png</code> dans le dépôt Git.
            </p>
          ) : (
            <form onSubmit={soumettreLogo} className="flex flex-wrap items-center gap-2">
              <Input
                name="logo"
                type="file"
                accept="image/png"
                className="w-64"
                required
              />
              <Button type="submit" variant="outline" disabled={enCours}>
                <Upload className="h-4 w-4" />
                Mettre à jour
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
