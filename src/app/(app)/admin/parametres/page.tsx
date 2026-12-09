import { ParametresWorkspace } from "@/components/admin/parametres-workspace";
import { exigerPermissionServeur } from "@/lib/auth-server";
import { getParametres } from "@/lib/parametres";
import { estModeVercel } from "@/lib/services/sauvegardes.service";

export const metadata = {
  title: "Administration — Paramètres",
};

export default async function AdminParametresPage() {
  await exigerPermissionServeur("admin:parametres:gerer");
  const parametres = await getParametres();

  return (
    <ParametresWorkspace
      init={parametres}
      estVercel={estModeVercel()}
    />
  );
}
