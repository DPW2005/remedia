"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Save, Upload } from "lucide-react";
import { toast } from "sonner";
import { enregistrerParametresAction, televerserLogoAction } from "@/actions/admin";
import { RemediaLogo } from "@/components/brand/remedia-logo";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { JOURS_SEMAINE } from "@/lib/constants";
import type { ParametresApplication } from "@/lib/parametres";

export function ParametresWorkspace({
  init,
  estVercel,
}: {
  init: ParametresApplication;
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
  const [erreur, setErreur] = useState<string | null>(null);

  function toggleJour(num: number) {
    setJoursCours((prev) =>
      prev.includes(num) ? prev.filter((j) => j !== num) : [...prev, num].sort(),
    );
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
      });
      if (!res.ok) {
        setErreur(res.erreur ?? "Enregistrement impossible.");
        return;
      }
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
