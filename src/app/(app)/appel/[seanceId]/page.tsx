import { notFound } from "next/navigation";
import { Role, StatutAnneeScolaire, StatutApprenant, StatutPresence } from "@prisma/client";
import { AppelWorkspace } from "@/components/seances/appel-workspace";
import { exigerPermissionServeur } from "@/lib/auth-server";
import { formaterClasseSpecialite, resoudreClasseEffectiveApprenant } from "@/lib/constants";
import { formaterDate } from "@/lib/dates";
import {
  classeVersLibelle,
  NON_SUPPRIME,
  prisma,
  whereApprenantsPourClasseCours,
} from "@/lib/prisma";

export const metadata = {
  title: "Appel des présences",
};

export default async function AppelSeancePage({
  params,
}: {
  params: Promise<{ seanceId: string }>;
}) {
  const user = await exigerPermissionServeur("metier:lire");
  const { seanceId } = await params;

  const seance = await prisma.seance.findFirst({
    where: { id: seanceId, ...NON_SUPPRIME },
    include: {
      anneeScolaire: { select: { statut: true } },
      coursPlanifie: {
        include: {
          matiere: true,
          enseignant: { select: { nom: true, prenom: true } },
        },
      },
      presences: { where: NON_SUPPRIME },
    },
  });

  if (!seance) {
    notFound();
  }

  const classeCours = classeVersLibelle(seance.coursPlanifie.matiere.classe);

  const apprenants = await prisma.apprenant.findMany({
    where: {
      ...NON_SUPPRIME,
      anneeScolaireId: seance.anneeScolaireId,
      statut: StatutApprenant.ACTIF,
      ...whereApprenantsPourClasseCours(classeCours, seance.coursPlanifie.matiere.specialite),
    },
    orderBy: [{ nom: "asc" }, { prenom: "asc" }],
  });

  const presencesParApprenant = new Map(
    seance.presences.map((p) => [p.apprenantId, p]),
  );

  const lectureSeule =
    seance.anneeScolaire.statut === StatutAnneeScolaire.CLOTUREE &&
    user.role !== Role.ADMIN;

  return (
    <AppelWorkspace
      lectureSeule={lectureSeule}
      seance={{
        id: seance.id,
        matiereNom: seance.coursPlanifie.matiere.nom,
        classe: resoudreClasseEffectiveApprenant(
          classeCours,
          seance.coursPlanifie.matiere.specialite,
        ),
        classeAffichee: formaterClasseSpecialite(
          classeCours,
          seance.coursPlanifie.matiere.specialite,
        ),
        enseignantNomComplet: `${seance.coursPlanifie.enseignant.nom} ${seance.coursPlanifie.enseignant.prenom}`,
        dateFr: formaterDate(seance.date),
        heureDebut: seance.heureDebut,
        heureFin: seance.heureFin,
        salle: seance.salle,
        statut: seance.statut,
      }}
      apprenants={apprenants.map((a) => {
        const ex = presencesParApprenant.get(a.id);
        return {
          id: a.id,
          nom: a.nom,
          prenom: a.prenom,
          classe: resoudreClasseEffectiveApprenant(
            classeVersLibelle(a.classe),
            a.specialite,
          ),
          classeAffichee: formaterClasseSpecialite(
            classeVersLibelle(a.classe),
            a.specialite,
          ),
          statutInitial: ex?.statut ?? StatutPresence.PRESENT,
          motifInitial: ex?.motif ?? "",
        };
      })}
    />
  );
}
