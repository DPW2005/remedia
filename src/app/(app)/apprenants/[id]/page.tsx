import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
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
import { exigerPermissionServeur } from "@/lib/auth-server";
import { formaterDate } from "@/lib/dates";
import { classeVersLibelle, NON_SUPPRIME, prisma } from "@/lib/prisma";

export const metadata = {
  title: "Fiche apprenant",
};

export default async function FicheApprenantPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await exigerPermissionServeur("metier:lire");
  const { id } = await params;

  const apprenant = await prisma.apprenant.findFirst({
    where: { id, ...NON_SUPPRIME },
    include: {
      tuteur: true,
      anneeScolaire: { select: { libelle: true } },
      historiques: {
        orderBy: [{ dateEffet: "desc" }, { createdAt: "desc" }],
      },
    },
  });

  if (!apprenant) {
    notFound();
  }

  const tuteurActif =
    apprenant.tuteur && !apprenant.tuteur.deletedAt ? apprenant.tuteur : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button asChild variant="outline" size="icon" aria-label="Retour à la liste">
            <Link href="/apprenants">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              {apprenant.nom} {apprenant.prenom}
            </h1>
            <p className="text-sm text-muted-foreground">
              Code : <span className="font-mono font-semibold">{apprenant.id}</span> · Année{" "}
              {apprenant.anneeScolaire.libelle}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="secondary">{classeVersLibelle(apprenant.classe)}</Badge>
          <Badge
            variant={
              apprenant.statut === "ACTIF"
                ? "success"
                : apprenant.statut === "SUSPENDU"
                  ? "warning"
                  : "destructive"
            }
          >
            {apprenant.statut}
          </Badge>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Informations personnelles</CardTitle>
            <CardDescription>
              Inscrit le {formaterDate(apprenant.dateEnregistrement)}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p>
              <span className="text-muted-foreground">Sexe :</span> {apprenant.sexe}
            </p>
            <p>
              <span className="text-muted-foreground">Date de naissance :</span>{" "}
              {formaterDate(apprenant.dateNaissance)}
            </p>
            <p>
              <span className="text-muted-foreground">Établissement d&apos;origine :</span>{" "}
              {apprenant.etablissement}
            </p>
            <p>
              <span className="text-muted-foreground">Matricule scolaire :</span>{" "}
              {apprenant.matriculeScolaire ?? "Non renseigné"}
            </p>
            <p>
              <span className="text-muted-foreground">Lieu de résidence :</span>{" "}
              {apprenant.lieuResidence}
            </p>
            <div className="pt-2">
              <span className="text-muted-foreground">État de santé :</span>{" "}
              {apprenant.malade ? (
                <span className="font-medium text-amber-800">
                  Condition signalée — {apprenant.detailsMaladie || "Détails manquants"}
                </span>
              ) : (
                "Aucune particularité signalée"
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Tuteur / Responsable légal</CardTitle>
            <CardDescription>Contact en cas d&apos;absence ou d&apos;urgence</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {tuteurActif ? (
              <>
                <p className="font-medium">
                  {tuteurActif.nom} {tuteurActif.prenom}
                </p>
                <p>
                  <span className="text-muted-foreground">Téléphone :</span>{" "}
                  {tuteurActif.telephone}
                </p>
                <p>
                  <span className="text-muted-foreground">Résidence :</span>{" "}
                  {tuteurActif.lieuResidence}
                </p>
              </>
            ) : (
              <p className="text-amber-700">
                Aucun tuteur rattaché (anomalie à corriger depuis la fiche).
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Historique des classes et statuts</CardTitle>
          <CardDescription>
            Suivi chronologique utilisé pour le calcul d&apos;évolution des effectifs
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date d&apos;effet</TableHead>
                <TableHead>Classe</TableHead>
                <TableHead>Statut</TableHead>
                <TableHead>Motif</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {apprenant.historiques.map((h) => (
                <TableRow key={h.id}>
                  <TableCell>{formaterDate(h.dateEffet)}</TableCell>
                  <TableCell>
                    <Badge variant="secondary">{classeVersLibelle(h.classe)}</Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">{h.statut}</Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{h.motif ?? "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
