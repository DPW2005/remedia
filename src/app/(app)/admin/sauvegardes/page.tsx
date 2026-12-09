import { SauvegardesWorkspace } from "@/components/admin/sauvegardes-workspace";
import { exigerPermissionServeur } from "@/lib/auth-server";
import { formaterDateHeure } from "@/lib/dates";
import { aPermission } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { estModeVercel } from "@/lib/services/sauvegardes.service";

export const metadata = {
  title: "Administration — Sauvegardes",
};

export default async function AdminSauvegardesPage() {
  const user = await exigerPermissionServeur("admin:sauvegardes:etat");
  const peutGerer = aPermission(user.role, "admin:sauvegardes:gerer");

  const sauvegardes = await prisma.sauvegarde.findMany({
    orderBy: { dateHeure: "desc" },
    take: peutGerer ? 50 : 1,
  });

  return (
    <SauvegardesWorkspace
      peutGerer={peutGerer}
      estVercel={estModeVercel()}
      sauvegardes={sauvegardes.map((s) => ({
        id: s.id,
        dateHeureFr: formaterDateHeure(s.dateHeure),
        nomFichier: s.nomFichier,
        tailleKo: Math.round(Number(s.tailleOctets) / 1024),
        type: s.type,
        etatLocal: s.etatLocal,
        etatDrive: s.etatDrive,
        message: s.message,
      }))}
    />
  );
}
