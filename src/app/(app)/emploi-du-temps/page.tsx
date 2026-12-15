import { EmploiDuTempsWorkspace } from "@/components/seances/emploi-du-temps-workspace";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getAnneeScolaireCourante } from "@/lib/annee-scolaire";
import { exigerPermissionServeur } from "@/lib/auth-server";
import { resoudreClasseEffectiveApprenant } from "@/lib/constants";
import { formaterDate } from "@/lib/dates";
import { classeVersLibelle, NON_SUPPRIME, prisma } from "@/lib/prisma";
import {
  decalerDateIso,
  formatDateIsoUtc,
  getBornesSemaine,
  jourSemaineIso,
  parseDateIsoUtc,
} from "@/lib/services/seances.service";

export const metadata = {
  title: "Emploi du temps",
};

export default async function EmploiDuTempsPage({
  searchParams,
}: {
  searchParams: Promise<{ semaine?: string }>;
}) {
  await exigerPermissionServeur("metier:lire");
  const params = await searchParams;
  const annee = await getAnneeScolaireCourante();

  if (!annee) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Aucune année scolaire configurée</CardTitle>
          <CardDescription>
            Un administrateur doit créer une année scolaire pour consulter l&apos;emploi du temps.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const aujourdHuiDouala = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Douala",
  }).format(new Date());

  const dateRef =
    params.semaine && /^\d{4}-\d{2}-\d{2}$/.test(params.semaine)
      ? params.semaine
      : aujourdHuiDouala;

  const bornes = getBornesSemaine(dateRef);
  const debutSemaineUtc = parseDateIsoUtc(bornes.lundiIso);
  const finSemaineUtc = parseDateIsoUtc(bornes.dimancheIso);

  const [seancesRaw, enseignantsRaw, departementsRaw] = await Promise.all([
    prisma.seance.findMany({
      where: {
        ...NON_SUPPRIME,
        anneeScolaireId: annee.id,
        date: { gte: debutSemaineUtc, lte: finSemaineUtc },
      },
      include: {
        coursPlanifie: {
          include: {
            matiere: { include: { departement: { select: { id: true, nom: true } } } },
            enseignant: { select: { id: true, nom: true, prenom: true } },
          },
        },
      },
      orderBy: [{ date: "asc" }, { heureDebut: "asc" }],
    }),
    prisma.enseignant.findMany({
      where: NON_SUPPRIME,
      orderBy: [{ nom: "asc" }, { prenom: "asc" }],
      select: { id: true, nom: true, prenom: true },
    }),
    prisma.departement.findMany({
      where: NON_SUPPRIME,
      orderBy: { nom: "asc" },
      select: { id: true, nom: true },
    }),
  ]);

  return (
    <EmploiDuTempsWorkspace
      anneeLibelle={annee.libelle}
      lundiFr={formaterDate(debutSemaineUtc)}
      samediFr={formaterDate(parseDateIsoUtc(bornes.samediIso))}
      semainePrecedenteIso={decalerDateIso(bornes.lundiIso, -7)}
      semaineSuivanteIso={decalerDateIso(bornes.lundiIso, 7)}
      semaineAujourdHuiIso={getBornesSemaine(aujourdHuiDouala).lundiIso}
      joursDates={bornes.joursDates.map((j) => ({
        ...j,
        dateFr: formaterDate(parseDateIsoUtc(j.dateIso)),
      }))}
      enseignants={enseignantsRaw.map((e) => ({
        id: e.id,
        label: `${e.nom} ${e.prenom}`,
      }))}
      departements={departementsRaw.map((d) => ({
        id: d.id,
        label: d.nom,
      }))}
      seances={seancesRaw.map((s) => ({
        id: s.id,
        dateIso: formatDateIsoUtc(s.date),
        jourNumero: jourSemaineIso(s.date),
        heureDebut: s.heureDebut,
        heureFin: s.heureFin,
        salle: s.salle,
        statut: s.statut,
        matiereNom: s.coursPlanifie.matiere.nom,
        classe: resoudreClasseEffectiveApprenant(
          classeVersLibelle(s.coursPlanifie.matiere.classe),
          s.coursPlanifie.matiere.specialite,
        ),
        enseignantId: s.coursPlanifie.enseignant.id,
        enseignantNomComplet: `${s.coursPlanifie.enseignant.nom} ${s.coursPlanifie.enseignant.prenom}`,
        departementId: s.coursPlanifie.matiere.departement.id,
        departementNom: s.coursPlanifie.matiere.departement.nom,
      }))}
    />
  );
}
