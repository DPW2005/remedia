import { TuteursWorkspace } from "@/components/apprenants/tuteurs-workspace";
import { exigerPermissionServeur } from "@/lib/auth-server";
import { NON_SUPPRIME, prisma } from "@/lib/prisma";

export const metadata = {
  title: "Tuteurs",
};

export default async function TuteursPage() {
  await exigerPermissionServeur("metier:lire");

  const tuteursRaw = await prisma.tuteur.findMany({
    where: NON_SUPPRIME,
    orderBy: [{ nom: "asc" }, { prenom: "asc" }],
    include: {
      _count: {
        select: {
          apprenants: { where: NON_SUPPRIME },
        },
      },
    },
  });

  return (
    <TuteursWorkspace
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
