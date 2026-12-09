import { ParametresWorkspace } from "@/components/admin/parametres-workspace";
import { exigerPermissionServeur } from "@/lib/auth-server";
import { getParametres } from "@/lib/parametres";

export const metadata = {
  title: "Administration — Paramètres",
};

export default async function AdminParametresPage() {
  await exigerPermissionServeur("admin:parametres:gerer");
  const parametres = await getParametres();

  return (
    <ParametresWorkspace
      init={parametres}
      estVercel={process.env.DEPLOYMENT_TARGET === "vercel"}
    />
  );
}
