import { StatutApprenant } from "@prisma/client";
import {
  AnneeScolaireWorkspace,
  type ApprenantPassageDto,
} from "@/components/admin/annee-scolaire-workspace";
import { exigerPermissionServeur } from "@/lib/auth-server";
import { extraireClasseEtSpecialite } from "@/lib/constants";
import { formaterDate } from "@/lib/dates";
import { classeVersLibelle, NON_SUPPRIME, prisma } from "@/lib/prisma";
import { formatDateIsoUtc } from "@/lib/services/seances.service";

export const metadata = {
  title: "Administration — Année scolaire",
};

export default async function AdminAnneeScolairePage() {
  await exigerPermissionServeur("admin:annee_scolaire:gerer");

  const [anneesRaw, apprenantsActifs] = await Promise.all([
    prisma.anneeScolaire.findMany({
      orderBy: { dateDebut: "desc" },
      include: {
        _count: {
          select: {
            apprenants: { where: NON_SUPPRIME },
            coursPlanifies: { where: NON_SUPPRIME },
            examens: { where: NON_SUPPRIME },
          },
        },
      },
    }),
    prisma.apprenant.findMany({
      where: { ...NON_SUPPRIME, statut: StatutApprenant.ACTIF },
      orderBy: [{ classe: "asc" }, { specialite: "asc" }, { nom: "asc" }],
      select: {
        id: true,
        nom: true,
        prenom: true,
        classe: true,
        specialite: true,
        anneeScolaireId: true,
      },
    }),
  ]);

  const parAnnee: Record<string, ApprenantPassageDto[]> = {};
  for (const a of apprenantsActifs) {
    const list = parAnnee[a.anneeScolaireId] ?? [];
    const norm = extraireClasseEtSpecialite(classeVersLibelle(a.classe), a.specialite);
    list.push({
      id: a.id,
      nom: a.nom,
      prenom: a.prenom,
      classeActuelle: norm.classe,
      specialiteActuelle: norm.specialite,
    });
    parAnnee[a.anneeScolaireId] = list;
  }

  return (
    <AnneeScolaireWorkspace
      annees={anneesRaw.map((a) => ({
        id: a.id,
        libelle: a.libelle,
        dateDebutIso: formatDateIsoUtc(a.dateDebut),
        dateFinIso: formatDateIsoUtc(a.dateFin),
        dateDebutFr: formaterDate(a.dateDebut),
        dateFinFr: formaterDate(a.dateFin),
        statut: a.statut,
        nbApprenants: a._count.apprenants,
        nbCours: a._count.coursPlanifies,
        nbExamens: a._count.examens,
      }))}
      apprenantsSourceParAnnee={parAnnee}
    />
  );
}
