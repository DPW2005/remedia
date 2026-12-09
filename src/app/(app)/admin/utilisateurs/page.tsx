import { UtilisateursWorkspace } from "@/components/admin/utilisateurs-workspace";
import { exigerPermissionServeur } from "@/lib/auth-server";
import { estCompteVerrouille } from "@/lib/auth-security";
import { formaterDateHeure } from "@/lib/dates";
import { aPermission } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";

export const metadata = {
  title: "Administration — Utilisateurs",
};

export default async function AdminUtilisateursPage() {
  const utilisateur = await exigerPermissionServeur("admin:utilisateurs:lire");
  const peutGerer = aPermission(utilisateur.role, "admin:utilisateurs:gerer");

  const utilisateurs = await prisma.utilisateur.findMany({
    orderBy: [{ role: "asc" }, { nom: "asc" }],
  });

  const maintenant = new Date();

  return (
    <UtilisateursWorkspace
      peutGerer={peutGerer}
      utilisateurCourantId={utilisateur.id}
      utilisateurs={utilisateurs.map((u) => ({
        id: u.id,
        nom: u.nom,
        prenom: u.prenom,
        identifiant: u.identifiant,
        role: u.role,
        actif: u.actif,
        doitChangerMotDePasse: u.doitChangerMotDePasse,
        derniereConnexionFr: u.derniereConnexion
          ? formaterDateHeure(u.derniereConnexion)
          : null,
        estVerrouille: estCompteVerrouille(u.verrouilleJusqua, maintenant),
      }))}
    />
  );
}
