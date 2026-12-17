"use client";

import Link from "next/link";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type {
  AppelEnRetard,
  SyntheseModelesActivite,
} from "@/lib/services/activite.service";

export interface ActiviteJourDto {
  dateFr: string;
  operations: number;
}

export interface ActiviteUtilisateurDto {
  identifiant: string;
  nomComplet: string;
  role: string;
  actif: boolean;
  derniereConnexionFr: string | null;
  operations30j: number;
  derniereActiviteFr: string | null;
  dernierMessage: string | null;
}

export function ActiviteWorkspace({
  anneeLibelle,
  parJour,
  parUtilisateur,
  retardsAppel,
  synthese,
  delaiRetardHeures,
}: {
  anneeLibelle: string | null;
  parJour: ActiviteJourDto[];
  parUtilisateur: ActiviteUtilisateurDto[];
  retardsAppel: AppelEnRetard[];
  synthese: SyntheseModelesActivite;
  delaiRetardHeures: number;
}) {
  const totalOperations30j = parUtilisateur.reduce((a, u) => a + u.operations30j, 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Statistiques d&apos;activité</h1>
        <p className="text-sm text-muted-foreground">
          {anneeLibelle ? `Année ${anneeLibelle} · ` : ""}
          Opérations sur les 30 derniers jours, activité des modèles et suivi des saisies
          d&apos;appel en retard (&gt; {delaiRetardHeures} h).
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Opérations (30 jours)</CardDescription>
            <CardTitle className="text-2xl">{totalOperations30j}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Utilisateurs actifs (30 j)</CardDescription>
            <CardTitle className="text-2xl">
              {parUtilisateur.filter((u) => u.operations30j > 0).length} / {parUtilisateur.length}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Apprenants actifs</CardDescription>
            <CardTitle className="text-2xl">
              {synthese.apprenants.actifs} / {synthese.apprenants.total}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Appels en retard (&gt; {delaiRetardHeures} h)</CardDescription>
            <CardTitle className={retardsAppel.length > 0 ? "text-2xl text-destructive" : "text-2xl"}>
              {retardsAppel.length}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Badges d&apos;accès</CardTitle>
            <CardDescription>
              {synthese.apprenants.badges.actifsAvecBadge} / {synthese.apprenants.actifs} actif(s) (
              {synthese.apprenants.badges.tauxActifs} %)
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-1.5 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Produits (actifs)</span>
              <span className="font-medium text-emerald-700 dark:text-emerald-400">
                {synthese.apprenants.badges.actifsAvecBadge}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Sans badge (actifs)</span>
              <span className="font-medium text-amber-700 dark:text-amber-300">
                {synthese.apprenants.badges.actifsSansBadge}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Total produits (tous statuts)</span>
              <span className="font-medium">{synthese.apprenants.badges.totalAvecBadge}</span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Matières &amp; Créneaux</CardTitle>
            <CardDescription>
              {synthese.pedagogie.matieresTotal} matière(s) · {synthese.pedagogie.coursPlanifies}{" "}
              cours planifié(s)
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-1.5 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Tronc commun / Spécialisées</span>
              <span className="font-medium">
                {synthese.pedagogie.matieresTroncCommun} / {synthese.pedagogie.matieresSpecialisees}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Créneaux fixes (Lun/Mar/Jeu/Ven 16h-18h)</span>
              <span className="font-medium">{synthese.pedagogie.creneauxFixes}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Créneaux Mer / Sam / Dim</span>
              <span className="font-medium">{synthese.pedagogie.creneauxVariables}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Séances &amp; Appels</CardTitle>
            <CardDescription>
              {synthese.seances.total} séance(s) sur l&apos;année · {synthese.seances.avecAppel} avec
              appel
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-1.5 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Tenues / Planifiées</span>
              <span className="font-medium">
                {synthese.seances.tenues} / {synthese.seances.planifiees}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Reportées</span>
              <span className="font-medium">{synthese.seances.reportees}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Annulées</span>
              <span className="font-medium">{synthese.seances.annulees}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Examens &amp; Évaluations</CardTitle>
            <CardDescription>
              {synthese.examens.total} examen(s) · {synthese.examens.evaluationsTotal} évaluation(s)
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-1.5 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Évaluations remplies</span>
              <span className="font-medium text-emerald-700 dark:text-emerald-400">
                {synthese.examens.evaluationsRemplies}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Incomplètes / Vides</span>
              <span className="font-medium">
                {synthese.examens.evaluationsIncompletes} / {synthese.examens.evaluationsVides}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Notes saisies</span>
              <span className="font-medium">{synthese.examens.notesSaisies}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Effectifs par Classe &amp; Spécialité</CardTitle>
          <CardDescription>
            Répartition des apprenants selon le modèle socle (3ème, PS, PA4, TS, TA4) et spécialité
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Classe</TableHead>
                <TableHead>Spécialité</TableHead>
                <TableHead className="text-right">Actifs</TableHead>
                <TableHead className="text-right">Badges produits</TableHead>
                <TableHead className="text-right">Sans badge</TableHead>
                <TableHead className="text-right">Suspendus</TableHead>
                <TableHead className="text-right">Exclus</TableHead>
                <TableHead className="text-right">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {synthese.apprenants.parClasseSpecialite.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="h-16 text-center text-muted-foreground">
                    Aucun apprenant enregistré pour l&apos;année en cours.
                  </TableCell>
                </TableRow>
              ) : (
                synthese.apprenants.parClasseSpecialite.map((ligne) => (
                  <TableRow key={ligne.cle}>
                    <TableCell className="font-medium">{ligne.classe}</TableCell>
                    <TableCell>
                      {ligne.specialite ? (
                        <Badge variant="outline">{ligne.specialite}</Badge>
                      ) : (
                        <span className="text-xs text-muted-foreground">Non renseignée</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right font-semibold text-emerald-700 dark:text-emerald-400">
                      {ligne.actifs}
                    </TableCell>
                    <TableCell className="text-right text-emerald-700 dark:text-emerald-400">
                      {ligne.badgesProduits}
                    </TableCell>
                    <TableCell className="text-right text-amber-700 dark:text-amber-300">
                      {ligne.badgesManquants}
                    </TableCell>
                    <TableCell className="text-right">{ligne.suspendus}</TableCell>
                    <TableCell className="text-right">{ligne.exclus}</TableCell>
                    <TableCell className="text-right font-semibold">{ligne.total}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Nombre d&apos;opérations par jour</CardTitle>
          <CardDescription>Journal d&apos;audit sur les 14 derniers jours d&apos;activité</CardDescription>
        </CardHeader>
        <CardContent className="h-60 w-full min-w-0">
          {parJour.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aucune activité enregistrée.</p>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={parJour}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                <XAxis dataKey="dateFr" tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--color-popover)",
                    borderColor: "var(--color-border)",
                    color: "var(--color-popover-foreground)",
                    borderRadius: "0.5rem",
                  }}
                />
                <Bar
                  dataKey="operations"
                  name="Opérations"
                  fill="var(--color-primary)"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Activité par utilisateur</CardTitle>
          <CardDescription>Nombre d&apos;opérations (30 j) et dernière action connue</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Utilisateur</TableHead>
                <TableHead>Rôle</TableHead>
                <TableHead>Opérations (30 j)</TableHead>
                <TableHead>Dernière connexion</TableHead>
                <TableHead>Dernière activité</TableHead>
                <TableHead>Dernière action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {parUtilisateur.map((u) => (
                <TableRow key={u.identifiant}>
                  <TableCell>
                    <p className="font-medium">{u.nomComplet}</p>
                    <p className="text-xs text-muted-foreground">
                      @{u.identifiant} {!u.actif && "· Désactivé"}
                    </p>
                  </TableCell>
                  <TableCell>
                    <Badge variant={u.actif ? "outline" : "secondary"}>{u.role}</Badge>
                  </TableCell>
                  <TableCell className="font-semibold">{u.operations30j}</TableCell>
                  <TableCell className="text-xs">{u.derniereConnexionFr ?? "—"}</TableCell>
                  <TableCell className="text-xs">{u.derniereActiviteFr ?? "—"}</TableCell>
                  <TableCell className="max-w-xs truncate text-xs text-muted-foreground">
                    {u.dernierMessage ?? "—"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Saisies de présences en retard (&gt; {delaiRetardHeures} h)</CardTitle>
          <CardDescription>
            Séances passées sans aucun appel enregistré au-delà du délai paramétré
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date & Fin</TableHead>
                <TableHead>Cours</TableHead>
                <TableHead>Enseignant</TableHead>
                <TableHead>Retard</TableHead>
                <TableHead>Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {retardsAppel.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-16 text-center text-muted-foreground">
                    Aucun retard d&apos;appel détecté.
                  </TableCell>
                </TableRow>
              ) : (
                retardsAppel.map((r) => (
                  <TableRow key={r.seanceId}>
                    <TableCell className="text-xs">
                      {r.dateFr} (fin {r.heureFin})
                    </TableCell>
                    <TableCell className="font-medium">
                      {r.matiereNom} ({r.classeAffichee})
                    </TableCell>
                    <TableCell className="text-xs">{r.enseignantNomComplet}</TableCell>
                    <TableCell>
                      <Badge variant="destructive">{r.retardHeures} h</Badge>
                    </TableCell>
                    <TableCell>
                      <Button asChild size="sm" variant="outline">
                        <Link href={`/appel/${r.seanceId}`}>Faire l&apos;appel</Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
