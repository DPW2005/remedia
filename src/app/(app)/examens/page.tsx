import { Role, StatutAnneeScolaire, StatutApprenant } from "@prisma/client";
import { ExamensWorkspace } from "@/components/examens/examens-workspace";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getAnneeScolaireCourante } from "@/lib/annee-scolaire";
import { exigerPermissionServeur } from "@/lib/auth-server";
import {
  apprenantSuitMatiere,
  extraireClasseEtSpecialite,
  formaterClasseSpecialite,
} from "@/lib/constants";
import { formaterDate } from "@/lib/dates";
import { classeVersLibelle, NON_SUPPRIME, prisma } from "@/lib/prisma";
import { determinerStatutEvaluation } from "@/lib/services/notes.service";
import { formatDateIsoUtc } from "@/lib/services/seances.service";

export const metadata = {
  title: "Examens & Notes",
};

export default async function ExamensPage() {
  const user = await exigerPermissionServeur("metier:lire");
  const annee = await getAnneeScolaireCourante();

  if (!annee) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Aucune année scolaire configurée</CardTitle>
          <CardDescription>
            Un administrateur doit créer une année scolaire pour gérer les examens.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const [examensRaw, coursRaw, apprenantsActifs] = await Promise.all([
    prisma.examen.findMany({
      where: { ...NON_SUPPRIME, anneeScolaireId: annee.id },
      orderBy: [{ dateDebut: "desc" }],
      include: {
        evaluations: {
          where: NON_SUPPRIME,
          include: {
            coursPlanifie: {
              include: {
                matiere: true,
                enseignant: { select: { nom: true, prenom: true } },
              },
            },
            notes: {
              where: { ...NON_SUPPRIME, valeur: { not: null } },
              select: { apprenantId: true },
            },
          },
        },
      },
    }),
    prisma.coursPlanifie.findMany({
      where: { ...NON_SUPPRIME, anneeScolaireId: annee.id },
      include: {
        matiere: true,
        enseignant: { select: { nom: true, prenom: true } },
      },
      orderBy: [
        { matiere: { classe: "asc" } },
        { matiere: { specialite: "asc" } },
        { matiere: { nom: "asc" } },
      ],
    }),
    prisma.apprenant.findMany({
      where: {
        ...NON_SUPPRIME,
        anneeScolaireId: annee.id,
        statut: StatutApprenant.ACTIF,
      },
      select: { id: true, classe: true, specialite: true },
    }),
  ]);

  const apprenantsNormalises = apprenantsActifs.map((a) => ({
    id: a.id,
    classe: classeVersLibelle(a.classe),
    specialite: a.specialite,
  }));

  const aujourdHui = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Douala",
  }).format(new Date());

  return (
    <ExamensWorkspace
      anneeLibelle={annee.libelle}
      anneeScolaireId={annee.id}
      anneeCloturee={annee.statut === StatutAnneeScolaire.CLOTUREE}
      estAdmin={user.role === Role.ADMIN}
      dateAujourdHuiIso={aujourdHui}
      coursOptions={coursRaw.map((c) => ({
        id: c.id,
        label: `${c.matiere.nom} (${formaterClasseSpecialite(classeVersLibelle(c.matiere.classe), c.matiere.specialite)}) — ${c.enseignant.nom} ${c.enseignant.prenom}`,
      }))}
      examens={examensRaw.map((ex) => ({
        id: ex.id,
        nom: ex.nom,
        dateDebutIso: formatDateIsoUtc(ex.dateDebut),
        dateFinIso: formatDateIsoUtc(ex.dateFin),
        dateDebutFr: formaterDate(ex.dateDebut),
        dateFinFr: formaterDate(ex.dateFin),
        evaluations: ex.evaluations
          .map((ev) => {
            const classeRaw = classeVersLibelle(ev.coursPlanifie.matiere.classe);
            const { classe, specialite } = extraireClasseEtSpecialite(
              classeRaw,
              ev.coursPlanifie.matiere.specialite,
            );
            const attendus = apprenantsNormalises.filter((a) =>
              apprenantSuitMatiere(a, {
                classe: classeRaw,
                specialite: ev.coursPlanifie.matiere.specialite,
              }),
            );
            const notesSaisiesIds = new Set(ev.notes.map((n) => n.apprenantId));
            const nbApprenantsAttendus = attendus.length;
            const nbNotesSaisies = attendus.filter((a) => notesSaisiesIds.has(a.id)).length;
            return {
              id: ev.id,
              coursPlanifieId: ev.coursPlanifieId,
              matiereNom: ev.coursPlanifie.matiere.nom,
              classe,
              specialite,
              coefficient: Number(ev.coursPlanifie.matiere.coefficient),
              enseignantNomComplet: `${ev.coursPlanifie.enseignant.nom} ${ev.coursPlanifie.enseignant.prenom}`,
              nbNotesSaisies,
              nbApprenantsAttendus,
              statut: determinerStatutEvaluation(nbNotesSaisies, nbApprenantsAttendus),
            };
          })
          .sort((a, b) =>
            `${a.classe} ${a.specialite ?? ""} ${a.matiereNom}`.localeCompare(
              `${b.classe} ${b.specialite ?? ""} ${b.matiereNom}`,
              "fr",
            ),
          ),
      }))}
    />
  );
}
