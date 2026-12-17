"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { IdCard, RefreshCw } from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CalendarFilterIcon } from "./calendar-filter-icon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { APP_IDENTITY } from "@/lib/constants";
import type { DashboardData } from "@/lib/services/dashboard-query.service";

const VERT_CRECK = "var(--color-primary)";
const VERT_MOYEN = "#16a34a";
const AMBRE = "#d97706";
const GRILLE_STROKE = "var(--color-border)";
const AXE_TICK = { fontSize: 11, fill: "var(--color-muted-foreground)" };
const TOOLTIP_STYLE = {
  backgroundColor: "var(--color-popover)",
  borderColor: "var(--color-border)",
  color: "var(--color-popover-foreground)",
  borderRadius: "0.5rem",
};

export function DashboardWorkspace({
  data,
  prenomUtilisateur,
}: {
  data: DashboardData;
  prenomUtilisateur: string;
}) {
  const router = useRouter();
  const [actualisation, startActualisation] = useTransition();
  const [debut, setDebut] = useState(data.periodePresence.debutIso);
  const [fin, setFin] = useState(data.periodePresence.finIso);
  const [vueEffectifs, setVueEffectifs] = useState<"classe" | "specialite">("classe");
  const [vuePresences, setVuePresences] = useState<"classe" | "specialite">("classe");

  function appliquerPeriode(e: React.FormEvent) {
    e.preventDefault();
    router.push(`/?debut=${encodeURIComponent(debut)}&fin=${encodeURIComponent(fin)}`);
  }

  function reinitialiserPeriode() {
    setDebut(data.annee.dateDebutIso);
    setFin(data.annee.dateFinIso);
    router.push("/");
  }

  function actualiserDonnees() {
    startActualisation(() => {
      router.refresh();
    });
  }

  return (
    <div className="w-full min-w-0 space-y-4 sm:space-y-6">
      {/* En-tête + filtre période */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between lg:gap-4">
        <div className="min-w-0">
          <h1 className="text-lg font-bold tracking-tight sm:text-xl lg:text-2xl">
            Tableau de bord — {APP_IDENTITY.nom}
          </h1>
          <p className="text-xs text-muted-foreground sm:text-sm">
            Bonjour {prenomUtilisateur} · Année scolaire{" "}
            <span className="font-medium text-foreground">{data.annee.libelle}</span> (
            {data.annee.dateDebutFr} → {data.annee.dateFinFr})
          </p>
        </div>

        <form
          onSubmit={appliquerPeriode}
          className="grid w-full grid-cols-2 gap-2 rounded-lg border bg-card p-2.5 sm:flex sm:w-auto sm:flex-wrap sm:items-end"
        >
          <div className="min-w-0 space-y-1">
            <label htmlFor="dash-debut" className="block text-[11px] text-muted-foreground">
              Présences du
            </label>
            <Input
              id="dash-debut"
              type="date"
              value={debut}
              onChange={(e) => setDebut(e.target.value)}
              className="h-8 w-full min-w-0 px-2 text-xs sm:w-40 sm:px-2.5"
            />
          </div>
          <div className="min-w-0 space-y-1">
            <label htmlFor="dash-fin" className="block text-[11px] text-muted-foreground">
              Au
            </label>
            <Input
              id="dash-fin"
              type="date"
              value={fin}
              onChange={(e) => setFin(e.target.value)}
              className="h-8 w-full min-w-0 px-2 text-xs sm:w-40 sm:px-2.5"
            />
          </div>
          <div className="col-span-2 grid grid-cols-3 gap-1.5 sm:flex sm:items-center">
            <Button type="submit" size="sm" className="h-8 w-full px-2 sm:w-auto sm:px-3">
              <CalendarFilterIcon />
              <span>Filtrer</span>
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 w-full px-1.5 sm:w-auto sm:px-3"
              onClick={reinitialiserPeriode}
            >
              Année entière
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 w-full px-1.5 sm:w-auto sm:px-3"
              onClick={actualiserDonnees}
              disabled={actualisation}
              title="Recharger les données depuis la base"
            >
              <RefreshCw className={`h-3.5 w-3.5 shrink-0 ${actualisation ? "animate-spin" : ""}`} />
              <span>Actualiser</span>
            </Button>
          </div>
        </form>
      </div>

      {/* KPIs principaux */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Effectif total ({data.annee.libelle})</CardDescription>
            <CardTitle className="text-lg sm:text-xl lg:text-2xl">
              {data.effectifs.total} apprenants
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-1.5 text-xs">
            <Badge variant="success">Actifs : {data.effectifs.actifs}</Badge>
            <Badge variant="warning">Suspendus : {data.effectifs.suspendus}</Badge>
            <Badge variant="destructive">Exclus : {data.effectifs.exclus}</Badge>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Taux de présence global</CardDescription>
            <CardTitle className="text-lg sm:text-xl lg:text-2xl">
              {data.presences.global.tauxPresence} %
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {data.presences.global.presents} présent(s) · {data.presences.global.absents} absent(s)
            · {data.presences.global.absentsJustifies} justifié(s)
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Séances de l&apos;année</CardDescription>
            <CardTitle className="text-lg sm:text-xl lg:text-2xl">
              {data.seances.total} séances
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-1.5 text-xs">
            <Badge variant="success">Tenues : {data.seances.tenues}</Badge>
            <Badge variant="secondary">Planifiées : {data.seances.planifiees}</Badge>
            <Badge variant="destructive">Annulées : {data.seances.annulees}</Badge>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Classes (apprenants actifs)</CardDescription>
            <CardTitle className="text-sm sm:text-base">3ème, PS, PA4, TS, TA4</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-1.5 text-xs">
            {data.effectifsParClasse.map((c) => (
              <Badge key={c.classe} variant="outline">
                {c.classe} : {c.actifs}
              </Badge>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Suivi des badges d'accès */}
      <Card>
        <CardHeader className="flex flex-col gap-2 pb-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <IdCard className="h-4 w-4 text-primary" />
              Badges d&apos;accès (apprenants actifs)
            </CardTitle>
            <CardDescription>
              {data.badges.actifsAvecBadge} produit(s) sur {data.effectifs.actifs} actif(s) (
              {data.badges.tauxProductionActifs} %) · {data.badges.actifsSansBadge} restant(s) à
              produire
            </CardDescription>
          </div>
          <Button asChild size="sm" variant="outline">
            <Link href="/apprenants/badges">Gérer &amp; imprimer les badges</Link>
          </Button>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-2 text-xs">
          <Badge variant="success">Produits (actifs) : {data.badges.actifsAvecBadge}</Badge>
          <Badge variant={data.badges.actifsSansBadge > 0 ? "warning" : "secondary"}>
            Sans badge (actifs) : {data.badges.actifsSansBadge}
          </Badge>
          <span className="mx-1 hidden text-muted-foreground sm:inline">|</span>
          {data.badges.parClasse.map((c) => (
            <Badge key={c.classe} variant="outline">
              {c.classe} : {c.actifsAvecBadge}/{c.actifsAvecBadge + c.actifsSansBadge}
            </Badge>
          ))}
        </CardContent>
      </Card>

      {/* Courbe évolution effectif + Histogramme inscriptions */}
      <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Évolution de l&apos;effectif actif</CardTitle>
            <CardDescription>
              Reconstruite depuis la base de données (statuts actuels et historique mensuel)
            </CardDescription>
          </CardHeader>
          <CardContent className="h-48 w-full min-w-0 sm:h-56 lg:h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.seriesMensuelles} margin={{ top: 6, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={GRILLE_STROKE} />
                <XAxis dataKey="moisLabel" tick={AXE_TICK} />
                <YAxis allowDecimals={false} width={34} tick={AXE_TICK} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Area
                  type="monotone"
                  dataKey="effectifActif"
                  name="Apprenants actifs"
                  stroke={VERT_CRECK}
                  fill={VERT_MOYEN}
                  fillOpacity={0.22}
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Inscriptions par mois</CardTitle>
            <CardDescription>Nouvelles inscriptions enregistrées au cours de l&apos;année</CardDescription>
          </CardHeader>
          <CardContent className="h-48 w-full min-w-0 sm:h-56 lg:h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.seriesMensuelles} margin={{ top: 6, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={GRILLE_STROKE} />
                <XAxis dataKey="moisLabel" tick={AXE_TICK} />
                <YAxis allowDecimals={false} width={34} tick={AXE_TICK} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Bar
                  dataKey="inscriptions"
                  name="Inscriptions"
                  fill={VERT_MOYEN}
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Effectifs par classe + Taux de présence par classe */}
      <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Effectifs actifs par classe</CardTitle>
              <CardDescription>
                {vueEffectifs === "classe"
                  ? "Total des apprenants actifs sur les 5 classes (BD)"
                  : "Détail par classe et spécialité"}
              </CardDescription>
            </div>
            <div className="inline-flex w-fit rounded-md border bg-muted/40 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setVueEffectifs("classe")}
                className={`cursor-pointer rounded px-2 py-1 font-medium transition-colors sm:px-2.5 ${
                  vueEffectifs === "classe"
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Par classe
              </button>
              <button
                type="button"
                onClick={() => setVueEffectifs("specialite")}
                className={`cursor-pointer rounded px-2 py-1 font-medium transition-colors sm:px-2.5 ${
                  vueEffectifs === "specialite"
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Par spécialité
              </button>
            </div>
          </CardHeader>
          <CardContent className="h-52 w-full min-w-0 sm:h-64 lg:h-72">
            {vueEffectifs === "classe" ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.effectifsParClasse} margin={{ top: 6, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={GRILLE_STROKE} />
                  <XAxis dataKey="classe" tick={AXE_TICK} />
                  <YAxis allowDecimals={false} width={34} tick={AXE_TICK} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Bar dataKey="actifs" name="Actifs" fill={VERT_CRECK} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : data.effectifsParClasseSpecialite.length === 0 ? (
              <p className="text-sm text-muted-foreground">Aucun apprenant enregistré.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.effectifsParClasseSpecialite} margin={{ top: 6, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={GRILLE_STROKE} />
                  <XAxis
                    dataKey="classeAffichee"
                    tick={{ fontSize: 10, fill: "var(--color-muted-foreground)" }}
                    interval={0}
                    angle={-25}
                    textAnchor="end"
                    height={52}
                  />
                  <YAxis allowDecimals={false} width={34} tick={AXE_TICK} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Bar dataKey="actifs" name="Actifs" fill={VERT_CRECK} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Taux de présence par classe (%)</CardTitle>
              <CardDescription>
                {vuePresences === "classe"
                  ? "Sur la période sélectionnée (par classe)"
                  : "Sur la période sélectionnée (par classe & spécialité)"}
              </CardDescription>
            </div>
            <div className="inline-flex w-fit rounded-md border bg-muted/40 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setVuePresences("classe")}
                className={`cursor-pointer rounded px-2 py-1 font-medium transition-colors sm:px-2.5 ${
                  vuePresences === "classe"
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Par classe
              </button>
              <button
                type="button"
                onClick={() => setVuePresences("specialite")}
                className={`cursor-pointer rounded px-2 py-1 font-medium transition-colors sm:px-2.5 ${
                  vuePresences === "specialite"
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Par spécialité
              </button>
            </div>
          </CardHeader>
          <CardContent className="h-52 w-full min-w-0 sm:h-64 lg:h-72">
            {(vuePresences === "classe"
              ? data.presences.parClasse
              : data.presences.parClasseSpecialite
            ).length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Aucun pointage de présence sur la période sélectionnée.
              </p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  margin={{ top: 6, right: 8, left: -12, bottom: 0 }}
                  data={
                    vuePresences === "classe"
                      ? data.presences.parClasse
                      : data.presences.parClasseSpecialite
                  }
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={GRILLE_STROKE} />
                  <XAxis
                    dataKey={vuePresences === "classe" ? "classe" : "classeAffichee"}
                    tick={{ fontSize: 10, fill: "var(--color-muted-foreground)" }}
                    interval={0}
                    angle={vuePresences === "specialite" ? -25 : 0}
                    textAnchor={vuePresences === "specialite" ? "end" : "middle"}
                    height={vuePresences === "specialite" ? 52 : 28}
                  />
                  <YAxis domain={[0, 100]} width={34} tick={AXE_TICK} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Bar dataKey="tauxPresence" name="Taux de présence (%)" radius={[4, 4, 0, 0]}>
                    {(vuePresences === "classe"
                      ? data.presences.parClasse
                      : data.presences.parClasseSpecialite
                    ).map((entry) => (
                      <Cell
                        key={"classe" in entry ? entry.classe : entry.cle}
                        fill={
                          entry.tauxPresence >= 75
                            ? VERT_CRECK
                            : entry.tauxPresence >= 50
                              ? AMBRE
                              : "#b91c1c"
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Statistiques complémentaires */}
      <div className="grid grid-cols-1 gap-3 sm:gap-4 md:grid-cols-2 xl:grid-cols-3">
        {/* Répartition par sexe */}
        <Card>
          <CardHeader>
            <CardTitle>Répartition par sexe</CardTitle>
            <CardDescription>Ensemble des apprenants de l&apos;année</CardDescription>
          </CardHeader>
          <CardContent className="h-44 w-full min-w-0 sm:h-56">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data.sexe}
                  dataKey="valeur"
                  nameKey="libelle"
                  cx="50%"
                  cy="50%"
                  outerRadius="68%"
                  label
                >
                  <Cell fill={VERT_CRECK} />
                  <Cell fill={VERT_MOYEN} />
                </Pie>
                <Tooltip contentStyle={TOOLTIP_STYLE} />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Top établissements */}
        <Card>
          <CardHeader>
            <CardTitle>Principaux établissements d&apos;origine</CardTitle>
            <CardDescription>Apprenants actifs par établissement</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {data.etablissements.length === 0 ? (
              <p className="text-muted-foreground">Aucune donnée.</p>
            ) : (
              data.etablissements.map((et) => (
                <div key={et.nom} className="flex items-center justify-between gap-2">
                  <span className="truncate">{et.nom}</span>
                  <Badge variant="secondary">{et.valeur}</Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Apprenants les plus absents */}
        <Card>
          <CardHeader>
            <CardTitle>Apprenants les plus absents</CardTitle>
            <CardDescription>Sur la période sélectionnée</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {data.plusAbsents.length === 0 ? (
              <p className="text-muted-foreground">Aucune absence enregistrée.</p>
            ) : (
              data.plusAbsents.map((a) => (
                <div key={a.id} className="flex items-center justify-between gap-2">
                  <Link
                    href={`/apprenants/${a.id}`}
                    className="truncate font-medium text-primary hover:underline"
                  >
                    {a.nomComplet} ({a.classe})
                  </Link>
                  <Badge variant="destructive">
                    {a.absencesNonJustifiees} NJ / {a.totalAbsences} tot.
                  </Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Moyennes par classe aux examens */}
      {data.moyennesExamensParClasse.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Moyennes par classe aux examens</CardTitle>
            <CardDescription>
              Moyenne générale des apprenants complets par examen et par classe
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            {data.moyennesExamensParClasse.map((ex) => (
              <div key={ex.examenNom} className="rounded-lg border p-3.5">
                <p className="mb-2 font-semibold">{ex.examenNom}</p>
                {ex.classes.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    Aucun dossier complet calculable pour le moment.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {ex.classes.map((c) => (
                      <Badge
                        key={c.classe}
                        variant={c.moyenne >= 10 ? "success" : "warning"}
                      >
                        {c.classe} : {c.moyenne.toFixed(2)} / 20
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
