import { notFound } from "next/navigation";
import { Role, StatutAnneeScolaire, StatutApprenant } from "@prisma/client";
import { SaisieNotesWorkspace } from "@/components/examens/saisie-notes-workspace";
import { exigerPermissionServeur } from "@/lib/auth-server";
import { formaterClasseSpecialite, resoudreClasseEffectiveApprenant } from "@/lib/constants";
import {
  classeVersLibelle,
  NON_SUPPRIME,
  prisma,
  whereApprenantsPourClasseCours,
} from "@/lib/prisma";

export const metadata = {
  title: "Saisie des notes",
};

export default async function SaisieNotesPage({
  params,
}: {
  params: Promise<{ examenId: string; evaluationId: string }>;
}) {
  const user = await exigerPermissionServeur("metier:lire");
  const { examenId, evaluationId } = await params;

  const ev = await prisma.evaluation.findFirst({
    where: { id: evaluationId, examenId, ...NON_SUPPRIME },
    include: {
      examen: { include: { anneeScolaire: true } },
      coursPlanifie: {
        include: {
          matiere: true,
          enseignant: { select: { nom: true, prenom: true } },
        },
      },
      notes: { where: NON_SUPPRIME },
    },
  });

  if (!ev || ev.examen.deletedAt) {
    notFound();
  }

  const classeCours = classeVersLibelle(ev.coursPlanifie.matiere.classe);

  const apprenants = await prisma.apprenant.findMany({
    where: {
      ...NON_SUPPRIME,
      anneeScolaireId: ev.examen.anneeScolaireId,
      statut: StatutApprenant.ACTIF,
      ...whereApprenantsPourClasseCours(classeCours, ev.coursPlanifie.matiere.specialite),
    },
    orderBy: [{ nom: "asc" }, { prenom: "asc" }],
  });

  const notesMap = new Map(
    ev.notes.map((n) => [n.apprenantId, n.valeur !== null ? Number(n.valeur) : null]),
  );

  const lectureSeule =
    ev.examen.anneeScolaire.statut === StatutAnneeScolaire.CLOTUREE &&
    user.role !== Role.ADMIN;

  return (
    <SaisieNotesWorkspace
      lectureSeule={lectureSeule}
      evaluation={{
        id: ev.id,
        examenId: ev.examenId,
        examenNom: ev.examen.nom,
        matiereNom: ev.coursPlanifie.matiere.nom,
        classe: resoudreClasseEffectiveApprenant(
          classeCours,
          ev.coursPlanifie.matiere.specialite,
        ),
        classeAffichee: formaterClasseSpecialite(
          classeCours,
          ev.coursPlanifie.matiere.specialite,
        ),
        coefficient: Number(ev.coursPlanifie.matiere.coefficient),
        enseignantNomComplet: `${ev.coursPlanifie.enseignant.nom} ${ev.coursPlanifie.enseignant.prenom}`,
      }}
      apprenants={apprenants.map((a) => ({
        id: a.id,
        nom: a.nom,
        prenom: a.prenom,
        classe: resoudreClasseEffectiveApprenant(classeVersLibelle(a.classe), a.specialite),
        classeAffichee: formaterClasseSpecialite(classeVersLibelle(a.classe), a.specialite),
        noteInitiale: notesMap.get(a.id) ?? null,
      }))}
    />
  );
}
