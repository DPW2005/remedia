import { Role, StatutAnneeScolaire } from "@prisma/client";
import { SeancesWorkspace } from "@/components/seances/seances-workspace";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getAnneeScolaireCourante } from "@/lib/annee-scolaire";
import { exigerPermissionServeur } from "@/lib/auth-server";
import {
  formaterClasseSpecialite,
  resoudreClasseEffectiveApprenant,
} from "@/lib/constants";
import { formaterDate } from "@/lib/dates";
import { classeVersLibelle, NON_SUPPRIME, prisma } from "@/lib/prisma";
import { formatDateIsoUtc } from "@/lib/services/seances.service";

export const metadata = {
  title: "Séances & Appel",
};

export default async function SeancesPage() {
  const user = await exigerPermissionServeur("metier:lire");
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

  const [seancesRaw, coursRaw] = await Promise.all([
    prisma.seance.findMany({
      where: { ...NON_SUPPRIME, anneeScolaireId: annee.id },
      orderBy: [{ date: "desc" }, { heureDebut: "asc" }],
      include: {
        coursPlanifie: {
          include: {
            matiere: true,
            enseignant: { select: { nom: true, prenom: true } },
          },
        },
        _count: { select: { presences: { where: NON_SUPPRIME } } },
      },
    }),
    prisma.coursPlanifie.findMany({
      where: { ...NON_SUPPRIME, anneeScolaireId: annee.id },
      include: {
        matiere: true,
        enseignant: { select: { nom: true, prenom: true } },
      },
      orderBy: [{ matiere: { classe: "asc" } }, { matiere: { nom: "asc" } }],
    }),
  ]);

  const aujourdHuiDouala = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Douala",
  }).format(new Date());

  return (
    <SeancesWorkspace
      anneeLibelle={annee.libelle}
      anneeScolaireId={annee.id}
      anneeCloturee={annee.statut === StatutAnneeScolaire.CLOTUREE}
      estAdmin={user.role === Role.ADMIN}
      dateAujourdHuiIso={aujourdHuiDouala}
      coursOptions={coursRaw.map((c) => ({
        id: c.id,
        label: `${c.matiere.nom} (${formaterClasseSpecialite(classeVersLibelle(c.matiere.classe), c.matiere.specialite)}) — ${c.enseignant.nom} ${c.enseignant.prenom}`,
      }))}
      seances={seancesRaw.map((s) => ({
        id: s.id,
        coursPlanifieId: s.coursPlanifieId,
        matiereNom: s.coursPlanifie.matiere.nom,
        classe: resoudreClasseEffectiveApprenant(
          classeVersLibelle(s.coursPlanifie.matiere.classe),
          s.coursPlanifie.matiere.specialite,
        ),
        enseignantNomComplet: `${s.coursPlanifie.enseignant.nom} ${s.coursPlanifie.enseignant.prenom}`,
        dateIso: formatDateIsoUtc(s.date),
        dateFr: formaterDate(s.date),
        heureDebut: s.heureDebut,
        heureFin: s.heureFin,
        salle: s.salle,
        statut: s.statut,
        motifAnnulation: s.motifAnnulation,
        nbPresences: s._count.presences,
      }))}
    />
  );
}
