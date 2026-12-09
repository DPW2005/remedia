import { CorbeilleWorkspace } from "@/components/admin/corbeille-workspace";
import { exigerPermissionServeur } from "@/lib/auth-server";
import { aPermission } from "@/lib/permissions";
import { listerCorbeille } from "@/lib/services/corbeille.service";

export const metadata = {
  title: "Administration — Corbeille",
};

export default async function AdminCorbeillePage() {
  const user = await exigerPermissionServeur("admin:corbeille:lire");
  const { elements, conservationJours } = await listerCorbeille();

  return (
    <CorbeilleWorkspace
      elements={elements}
      conservationJours={conservationJours}
      peutGerer={aPermission(user.role, "admin:corbeille:gerer")}
    />
  );
}
