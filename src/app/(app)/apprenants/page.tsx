import { Role, StatutAnneeScolaire } from "@prisma/client";
import { ApprenantsWorkspace } from "@/components/apprenants/apprenants-workspace";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getAnneeScolaireCourante } from "@/lib/annee-scolaire";
import { exigerPermissionServeur } from "@/lib/auth-server";
import { extraireClasseEtSpecialite } from "@/lib/constants";
import { formaterDate } from "@/lib/dates";
import { classeVersLibelle, NON_SUPPRIME, prisma } from "@/lib/prisma";

export const metadata = {
  title: "Apprenants",
};

export default async function ApprenantsPage() {
  const user = await exigerPermissionServeur("metier:lire");
  const annee = await getAnneeScolaireCourante();

  if (!annee) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Aucune année scolaire configurée</CardTitle>
          <CardDescription>
            Un administrateur doit créer une année scolaire avant d&apos;inscrire des apprenants.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const [apprenantsRaw, tuteursRaw] = await Promise.all([
    prisma.apprenant.findMany({
      where: { ...NON_SUPPRIME, anneeScolaireId: annee.id },
      orderBy: [{ id: "asc" }],
      include: {
        tuteur: {
          select: { id: true, nom: true, prenom: true, telephone: true, deletedAt: true },
        },
      },
    }),
    prisma.tuteur.findMany({
      where: NON_SUPPRIME,
      orderBy: [{ nom: "asc" }, { prenom: "asc" }],
      include: {
        _count: { select: { apprenants: { where: NON_SUPPRIME } } },
      },
    }),
  ]);

  return (
    <ApprenantsWorkspace
      anneeLibelle={annee.libelle}
      anneeScolaireId={annee.id}
      anneeCloturee={annee.statut === StatutAnneeScolaire.CLOTUREE}
      estAdmin={user.role === Role.ADMIN}
      apprenants={apprenantsRaw.map((a) => {
        const tuteurActif = a.tuteur && !a.tuteur.deletedAt ? a.tuteur : null;
        const { classe, specialite } = extraireClasseEtSpecialite(
          classeVersLibelle(a.classe),
          a.specialite,
        );
        return {
          id: a.id,
          nom: a.nom,
          prenom: a.prenom,
          sexe: a.sexe,
          etablissement: a.etablissement,
          dateNaissanceIso: a.dateNaissance.toISOString().slice(0, 10),
          dateNaissanceFr: formaterDate(a.dateNaissance),
          classe,
          specialite,
          matriculeScolaire: a.matriculeScolaire,
          malade: a.malade,
          detailsMaladie: a.detailsMaladie,
          lieuResidence: a.lieuResidence,
          tuteurId: tuteurActif?.id ?? null,
          tuteurNomComplet: tuteurActif ? `${tuteurActif.nom} ${tuteurActif.prenom}` : null,
          tuteurTelephone: tuteurActif?.telephone ?? null,
          statut: a.statut,
          aBadge: a.aBadge,
          dateEnregistrementFr: formaterDate(a.dateEnregistrement),
          anneeScolaireId: a.anneeScolaireId,
        };
      })}
      tuteurs={tuteursRaw.map((t) => ({
        id: t.id,
        nom: t.nom,
        prenom: t.prenom,
        lieuResidence: t.lieuResidence,
        telephone: t.telephone,
        nbApprenants: t._count.apprenants,
      }))}
    />
  );
}
