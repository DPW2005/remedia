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
import { calculerTauxPresence } from "@/lib/services/presences.service";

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
      presences: {
        where: NON_SUPPRIME,
        include: {
          seance: {
            include: { coursPlanifie: { include: { matiere: true } } },
          },
        },
        orderBy: { seance: { date: "desc" } },
      },
      notes: {
        where: NON_SUPPRIME,
        include: {
          evaluation: {
            include: {
              examen: true,
              coursPlanifie: { include: { matiere: true } },
            },
          },
        },
      },
    },
  });

  if (!apprenant) {
    notFound();
  }

  const tuteurActif =
    apprenant.tuteur && !apprenant.tuteur.deletedAt ? apprenant.tuteur : null;

  const presencesActives = apprenant.presences.filter((p) => !p.seance.deletedAt);
  const resumePresence = calculerTauxPresence(presencesActives.map((p) => p.statut));

  const notesActives = apprenant.notes.filter(
    (n) => !n.evaluation.deletedAt && !n.evaluation.examen.deletedAt,
  );
  const notesParExamen = new Map<
    string,
    {
      examenNom: string;
      lignes: Array<{ matiere: string; coef: number; valeur: number | null }>;
    }
  >();
  for (const n of notesActives) {
    const ex = n.evaluation.examen;
    const groupe = notesParExamen.get(ex.id) ?? { examenNom: ex.nom, lignes: [] };
    groupe.lignes.push({
      matiere: n.evaluation.coursPlanifie.matiere.nom,
      coef: Number(n.evaluation.coursPlanifie.matiere.coefficient),
      valeur: n.valeur !== null ? Number(n.valeur) : null,
    });
    notesParExamen.set(ex.id, groupe);
  }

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
          {apprenant.specialite && (
            <Badge variant="outline">{apprenant.specialite}</Badge>
          )}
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
          <Badge variant={apprenant.aBadge ? "success" : "outline"}>
            {apprenant.aBadge ? "Badge produit" : "Sans badge"}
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
                    <div className="flex items-center gap-1.5">
                      <Badge variant="secondary">{classeVersLibelle(h.classe)}</Badge>
                      {h.specialite && <Badge variant="outline">{h.specialite}</Badge>}
                    </div>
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

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Synthèse de présence</CardTitle>
            <CardDescription>
              {resumePresence.total} séance(s) pointée(s) · Taux de présence :{" "}
              <span className="font-semibold text-foreground">
                {resumePresence.tauxPresence} %
              </span>
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap gap-2 text-xs">
              <Badge variant="success">Présent : {resumePresence.presents}</Badge>
              <Badge variant="destructive">Absent : {resumePresence.absents}</Badge>
              <Badge variant="warning">Justifié : {resumePresence.absentsJustifies}</Badge>
            </div>
            {presencesActives.slice(0, 6).length > 0 && (
              <div className="divide-y text-xs">
                {presencesActives.slice(0, 6).map((p) => (
                  <div key={p.id} className="flex items-center justify-between py-1.5">
                    <span>
                      {formaterDate(p.seance.date)} — {p.seance.coursPlanifie.matiere.nom}
                    </span>
                    <Badge variant="outline">{p.statut}</Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Relevé de notes</CardTitle>
            <CardDescription>Évaluations enregistrées par examen</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {notesParExamen.size === 0 ? (
              <p className="text-sm text-muted-foreground">Aucune note enregistrée.</p>
            ) : (
              Array.from(notesParExamen.entries()).map(([exId, groupe]) => {
                let somme = 0;
                let coefs = 0;
                let incomplet = false;
                for (const l of groupe.lignes) {
                  if (l.valeur === null) {
                    incomplet = true;
                  } else {
                    somme += l.valeur * l.coef;
                    coefs += l.coef;
                  }
                }
                const moyenne =
                  !incomplet && coefs > 0 ? (somme / coefs).toFixed(2) : null;

                return (
                  <div key={exId} className="rounded-md border p-3">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="font-semibold text-sm">{groupe.examenNom}</span>
                      <Badge variant={moyenne ? "secondary" : "warning"}>
                        {moyenne ? `Moyenne : ${moyenne} / 20` : "Incomplet"}
                      </Badge>
                    </div>
                    <div className="space-y-1 text-xs">
                      {groupe.lignes.map((l, idx) => (
                        <div key={idx} className="flex items-center justify-between">
                          <span className="text-muted-foreground">
                            {l.matiere} (coeff. {l.coef})
                          </span>
                          <span className="font-mono font-medium">
                            {l.valeur !== null ? `${l.valeur.toFixed(2)} / 20` : "Manquante"}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
