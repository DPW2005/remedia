import { headers } from "next/headers";
import { ParametresWorkspace } from "@/components/admin/parametres-workspace";
import { exigerPermissionServeur } from "@/lib/auth-server";
import { getParametres, masquerParametresPourClient } from "@/lib/parametres";

export const metadata = {
  title: "Administration — Paramètres",
};

export default async function AdminParametresPage() {
  await exigerPermissionServeur("admin:parametres:gerer");
  const [parametres, hdrs] = await Promise.all([getParametres(), headers()]);

  const proto = hdrs.get("x-forwarded-proto")?.split(",")[0]?.trim() || "http";
  const host = hdrs.get("x-forwarded-host")?.split(",")[0]?.trim() || hdrs.get("host");
  const originDefaut = host
    ? `${proto}://${host}`
    : (process.env.AUTH_URL ?? "http://localhost:3000").replace(/\/$/, "");

  return (
    <ParametresWorkspace
      init={masquerParametresPourClient(parametres)}
      callbackUriDefaut={`${originDefaut}/api/admin/drive/callback`}
      estVercel={process.env.DEPLOYMENT_TARGET === "vercel"}
    />
  );
}
