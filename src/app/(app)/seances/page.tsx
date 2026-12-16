import { Role, StatutAnneeScolaire } from "@prisma/client";
import { SeancesWorkspace } from "@/components/seances/seances-workspace";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getAnneeScolaireCourante } from "@/lib/annee-scolaire";
import { exigerPermissionServeur } from "@/lib/auth-server";
import { extraireClasseEtSpecialite } from "@/lib/constants";
import { formaterDate } from "@/lib/dates";
import { classeVersLibelle, NON_SUPPRIME, prisma } from "@/lib/prisma";
import { assurerSeancesSemaine } from "@/lib/services/seances-sync.service";
import {
  decalerDateIso,
  formatDateIsoUtc,
  getBornesSemaine,
  parseDateIsoUtc,
} from "@/lib/services/seances.service";

export const metadata = {
  title: "Séances & Appel",
};

export default async function SeancesPage({
  searchParams,
}: {
  searchParams: Promise<{
    semaine?: string;
    classe?: string;
    specialite?: string;
    statut?: string;
  }>;
}) {
  const user = await exigerPermissionServeur("metier:lire");
  const params = await searchParams;
  const annee = await getAnneeScolaireCourante();

  if (!annee) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Aucune année scolaire configurée</CardTitle>
          <CardDescription>
            Un administrateur doit créer une année scolaire avant de planifier des séances.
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

  await assurerSeancesSemaine({
    anneeScolaireId: annee.id,
    anneeDebut: annee.dateDebut,
    anneeFin: annee.dateFin,
    anneeStatut: annee.statut,
    lundiIso: bornes.lundiIso,
    dimancheIso: bornes.dimancheIso,
  });

  const debutSemaineUtc = parseDateIsoUtc(bornes.lundiIso);
  const finSemaineUtc = parseDateIsoUtc(bornes.dimancheIso);

  const seancesRaw = await prisma.seance.findMany({
    where: {
      ...NON_SUPPRIME,
      anneeScolaireId: annee.id,
      date: { gte: debutSemaineUtc, lte: finSemaineUtc },
    },
    orderBy: [{ date: "asc" }, { heureDebut: "asc" }],
    include: {
      coursPlanifie: {
        include: {
          matiere: true,
          enseignant: { select: { nom: true, prenom: true } },
        },
      },
      _count: { select: { presences: { where: NON_SUPPRIME } } },
    },
  });

  return (
    <SeancesWorkspace
      anneeLibelle={annee.libelle}
      anneeCloturee={annee.statut === StatutAnneeScolaire.CLOTUREE}
      estAdmin={user.role === Role.ADMIN}
      lundiFr={formaterDate(debutSemaineUtc)}
      dimancheFr={formaterDate(finSemaineUtc)}
      semaineLundiIso={bornes.lundiIso}
      semainePrecedenteIso={decalerDateIso(bornes.lundiIso, -7)}
      semaineSuivanteIso={decalerDateIso(bornes.lundiIso, 7)}
      semaineAujourdHuiIso={getBornesSemaine(aujourdHuiDouala).lundiIso}
      filtreClasseInitial={params.classe ?? "TOUTES"}
      filtreSpecialiteInitial={params.specialite ?? "TOUTES"}
      filtreStatutInitial={params.statut ?? "TOUS"}
      seances={seancesRaw.map((s) => {
        const { classe, specialite } = extraireClasseEtSpecialite(
          classeVersLibelle(s.coursPlanifie.matiere.classe),
          s.coursPlanifie.matiere.specialite,
        );
        return {
          id: s.id,
          coursPlanifieId: s.coursPlanifieId,
          matiereNom: s.coursPlanifie.matiere.nom,
          classe,
          specialite,
          enseignantNomComplet: `${s.coursPlanifie.enseignant.nom} ${s.coursPlanifie.enseignant.prenom}`,
          dateIso: formatDateIsoUtc(s.date),
          dateFr: formaterDate(s.date),
          heureDebut: s.heureDebut,
          heureFin: s.heureFin,
          salle: s.salle,
          statut: s.statut,
          motifAnnulation: s.motifAnnulation,
          nbPresences: s._count.presences,
        };
      })}
    />
  );
}
