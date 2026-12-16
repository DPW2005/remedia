import { SessionsWorkspace } from "@/components/admin/sessions-workspace";
import { exigerPermissionServeur } from "@/lib/auth-server";
import { formaterDateHeure } from "@/lib/dates";
import { prisma } from "@/lib/prisma";
import {
  resumerUserAgent,
  revoquerSessionsInactives,
} from "@/lib/services/maintenance.service";

export const metadata = {
  title: "Administration — Sessions & sécurité",
};

export default async function AdminSessionsPage() {
  const courant = await exigerPermissionServeur("admin:sessions:gerer");
  await revoquerSessionsInactives();

  const [sessionsRaw, comptesRaw, tentativesRaw] = await Promise.all([
    prisma.session.findMany({
      where: { revoquee: false },
      orderBy: { derniereActivite: "desc" },
      include: {
        utilisateur: { select: { identifiant: true, nom: true, prenom: true, role: true } },
      },
    }),
    prisma.utilisateur.findMany({
      where: {
        OR: [{ echecsConsecutifs: { gt: 0 } }, { verrouilleJusqua: { not: null } }],
      },
      orderBy: { identifiant: "asc" },
    }),
    prisma.tentativeConnexion.findMany({
      where: { succes: false },
      orderBy: { dateHeure: "desc" },
      take: 50,
    }),
  ]);

  return (
    <SessionsWorkspace
      sessions={sessionsRaw.map((s) => ({
        id: s.id,
        identifiant: s.utilisateur.identifiant,
        nomComplet: `${s.utilisateur.nom} ${s.utilisateur.prenom}`,
        role: s.utilisateur.role,
        dateDebutFr: formaterDateHeure(s.dateDebut),
        derniereActiviteFr: formaterDateHeure(s.derniereActivite),
        adresseIp: s.adresseIp ?? "—",
        appareil: resumerUserAgent(s.userAgent),
        estCourante: s.id === courant.sessionDbId,
      }))}
      comptesVerrouilles={comptesRaw.map((u) => ({
        id: u.id,
        identifiant: u.identifiant,
        nomComplet: `${u.nom} ${u.prenom}`,
        echecsConsecutifs: u.echecsConsecutifs,
        verrouilleJusquaFr: u.verrouilleJusqua
          ? formaterDateHeure(u.verrouilleJusqua)
          : null,
      }))}
      tentativesEchouees={tentativesRaw.map((t) => ({
        id: t.id,
        identifiantSaisi: t.identifiantSaisi,
        dateHeureFr: formaterDateHeure(t.dateHeure),
        adresseIp: t.adresseIp ?? "—",
      }))}
    />
  );
}
