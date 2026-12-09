import { Role, StatutAnneeScolaire } from "@prisma/client";
import { PedagogieWorkspace } from "@/components/pedagogie/pedagogie-workspace";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getAnneeScolaireCourante } from "@/lib/annee-scolaire";
import { exigerPermissionServeur } from "@/lib/auth-server";
import { classeVersLibelle, NON_SUPPRIME, prisma } from "@/lib/prisma";

export const metadata = {
  title: "Cours & Créneaux",
};

export default async function CoursPage({
  searchParams,
}: {
  searchParams: Promise<{ onglet?: string }>;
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
            Un administrateur doit créer une année scolaire avant de configurer les cours.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const [departementsRaw, enseignantsRaw, matieresRaw, coursRaw] = await Promise.all([
    prisma.departement.findMany({
      where: NON_SUPPRIME,
      orderBy: { nom: "asc" },
      include: {
        responsable: { select: { nom: true, prenom: true } },
        _count: {
          select: {
            enseignants: { where: NON_SUPPRIME },
            matieres: { where: { ...NON_SUPPRIME, anneeScolaireId: annee.id } },
          },
        },
      },
    }),
    prisma.enseignant.findMany({
      where: NON_SUPPRIME,
      orderBy: [{ nom: "asc" }, { prenom: "asc" }],
      include: {
        departement: { select: { nom: true } },
        _count: {
          select: {
            coursPlanifies: { where: { ...NON_SUPPRIME, anneeScolaireId: annee.id } },
          },
        },
      },
    }),
    prisma.matiere.findMany({
      where: { ...NON_SUPPRIME, anneeScolaireId: annee.id },
      orderBy: [{ classe: "asc" }, { nom: "asc" }],
      include: { departement: { select: { nom: true } } },
    }),
    prisma.coursPlanifie.findMany({
      where: { ...NON_SUPPRIME, anneeScolaireId: annee.id },
      include: {
        matiere: { include: { departement: { select: { nom: true } } } },
        enseignant: { select: { nom: true, prenom: true } },
        creneaux: {
          where: NON_SUPPRIME,
          orderBy: [{ jourSemaine: "asc" }, { heureDebut: "asc" }],
        },
      },
      orderBy: [{ matiere: { classe: "asc" } }, { matiere: { nom: "asc" } }],
    }),
  ]);

  const ongletsValides = new Set(["cours", "matieres", "enseignants", "departements"]);
  const ongletInitial =
    params.onglet && ongletsValides.has(params.onglet) ? params.onglet : "cours";

  return (
    <PedagogieWorkspace
      ongletInitial={ongletInitial}
      anneeLibelle={annee.libelle}
      anneeScolaireId={annee.id}
      anneeCloturee={annee.statut === StatutAnneeScolaire.CLOTUREE}
      estAdmin={user.role === Role.ADMIN}
      departements={departementsRaw.map((d) => ({
        id: d.id,
        nom: d.nom,
        responsableId: d.responsableId,
        responsableNom: d.responsable ? `${d.responsable.nom} ${d.responsable.prenom}` : null,
        nbEnseignants: d._count.enseignants,
        nbMatieres: d._count.matieres,
      }))}
      enseignants={enseignantsRaw.map((e) => ({
        id: e.id,
        nom: e.nom,
        prenom: e.prenom,
        telephone: e.telephone,
        departementId: e.departementId,
        departementNom: e.departement.nom,
        nbCours: e._count.coursPlanifies,
      }))}
      matieres={matieresRaw.map((m) => ({
        id: m.id,
        nom: m.nom,
        departementId: m.departementId,
        departementNom: m.departement.nom,
        classe: classeVersLibelle(m.classe),
        coefficient: Number(m.coefficient),
        anneeScolaireId: m.anneeScolaireId,
      }))}
      cours={coursRaw.map((c) => ({
        id: c.id,
        matiereId: c.matiereId,
        matiereNom: c.matiere.nom,
        classe: classeVersLibelle(c.matiere.classe),
        coefficient: Number(c.matiere.coefficient),
        departementNom: c.matiere.departement.nom,
        enseignantId: c.enseignantId,
        enseignantNomComplet: `${c.enseignant.nom} ${c.enseignant.prenom}`,
        anneeScolaireId: c.anneeScolaireId,
        creneaux: c.creneaux.map((cr) => ({
          id: cr.id,
          coursPlanifieId: cr.coursPlanifieId,
          jourSemaine: cr.jourSemaine,
          heureDebut: cr.heureDebut,
          heureFin: cr.heureFin,
          salle: cr.salle,
        })),
      }))}
    />
  );
}
