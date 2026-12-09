"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FileSpreadsheet, FileText } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
import type { RapportPeriodiqueData } from "@/lib/services/rapport.service";

export function RapportsWorkspace({
  rapport,
  dateDebutIso,
  dateFinIso,
  labelPeriode,
  anneeDebutIso,
  anneeFinIso,
  aujourdHuiIso,
}: {
  rapport: RapportPeriodiqueData;
  dateDebutIso: string;
  dateFinIso: string;
  labelPeriode: string;
  anneeDebutIso: string;
  anneeFinIso: string;
  aujourdHuiIso: string;
}) {
  const router = useRouter();
  const [debut, setDebut] = useState(dateDebutIso);
  const [fin, setFin] = useState(dateFinIso);
  const [label, setLabel] = useState(labelPeriode);

  function appliquer(d1: string, d2: string, libelle: string) {
    setDebut(d1);
    setFin(d2);
    setLabel(libelle);
    router.push(
      `/admin/rapports?dateDebut=${encodeURIComponent(d1)}&dateFin=${encodeURIComponent(d2)}&label=${encodeURIComponent(libelle)}`,
    );
  }

  function moisCourant() {
    const [y, m] = aujourdHuiIso.split("-").map(Number);
    const d1 = `${y}-${String(m).padStart(2, "0")}-01`;
    const finMois = new Date(Date.UTC(y!, m!, 0)).toISOString().slice(0, 10);
    appliquer(d1, finMois, "Bilan mensuel");
  }

  function trimestreEnCours() {
    const [y, m] = aujourdHuiIso.split("-").map(Number);
    const qStartMonth = Math.floor((m! - 1) / 3) * 3 + 1;
    const d1 = `${y}-${String(qStartMonth).padStart(2, "0")}-01`;
    const finQ = new Date(Date.UTC(y!, qStartMonth + 2, 0)).toISOString().slice(0, 10);
    appliquer(d1, finQ, "Bilan trimestriel");
  }

  function anneeEntiere() {
    appliquer(anneeDebutIso, anneeFinIso, "Bilan annuel");
  }

  const exportUrlBase = `/api/exports/rapport?dateDebut=${encodeURIComponent(debut)}&dateFin=${encodeURIComponent(fin)}&label=${encodeURIComponent(label)}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Rapports périodiques</h1>
          <p className="text-sm text-muted-foreground">
            Bilans présentables au bureau du CRECK ({rapport.anneeLibelle}) : du{" "}
            {rapport.dateDebutFr} au {rapport.dateFinFr}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button asChild>
            <a href={`${exportUrlBase}&format=pdf`}>
              <FileText className="h-4 w-4" />
              Générer PDF
            </a>
          </Button>
          <Button asChild variant="outline">
            <a href={`${exportUrlBase}&format=xlsx`}>
              <FileSpreadsheet className="h-4 w-4" />
              Générer Excel
            </a>
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Sélection rapide de période</CardTitle>
          <CardDescription>Choisissez un format standard ou une période personnalisée</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" onClick={moisCourant}>
              Bilan mensuel (mois en cours)
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={trimestreEnCours}>
              Bilan trimestriel
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={anneeEntiere}>
              Année complète
            </Button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              appliquer(debut, fin, label || "Bilan personnalisé");
            }}
            className="grid gap-3 sm:grid-cols-4"
          >
            <div className="space-y-1">
              <Label htmlFor="rap-lib">Titre du bilan</Label>
              <Input
                id="rap-lib"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="rap-deb">Du</Label>
              <Input
                id="rap-deb"
                type="date"
                value={debut}
                onChange={(e) => setDebut(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="rap-fin">Au</Label>
              <Input
                id="rap-fin"
                type="date"
                value={fin}
                onChange={(e) => setFin(e.target.value)}
              />
            </div>
            <div className="flex items-end">
              <Button type="submit" variant="secondary" className="w-full">
                Actualiser l&apos;aperçu
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Aperçu du bilan */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Effectifs</CardDescription>
            <CardTitle>{rapport.effectifs.actifs} actifs / {rapport.effectifs.total}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Inscriptions sur la période : {rapport.effectifs.inscriptionsPeriode}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Séances sur la période</CardDescription>
            <CardTitle>{rapport.seances.total} séances</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-1.5 text-xs">
            <Badge variant="success">Tenues : {rapport.seances.tenues}</Badge>
            <Badge variant="destructive">Annulées : {rapport.seances.annulees}</Badge>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Taux de présence global</CardDescription>
            <CardTitle>{rapport.presencesGlobal.tauxPresence} %</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {rapport.presencesGlobal.presents} présent(s) sur {rapport.presencesGlobal.total}{" "}
            pointage(s)
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Présence par classe sur la période</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Classe</TableHead>
                <TableHead>Effectif actif</TableHead>
                <TableHead>Pointages</TableHead>
                <TableHead>Présents</TableHead>
                <TableHead>Absents</TableHead>
                <TableHead>Taux</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rapport.presencesParClasse.map((c) => (
                <TableRow key={c.classe}>
                  <TableCell className="font-medium">{c.classe}</TableCell>
                  <TableCell>{c.effectifActif}</TableCell>
                  <TableCell>{c.totalPointages}</TableCell>
                  <TableCell>{c.presents}</TableCell>
                  <TableCell>{c.absents}</TableCell>
                  <TableCell className="font-semibold">{c.tauxPresence} %</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
