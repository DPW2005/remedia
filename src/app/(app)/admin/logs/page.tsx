import { Role } from "@prisma/client";
import { LogsWorkspace } from "@/components/admin/logs-workspace";
import { exigerPermissionServeur } from "@/lib/auth-server";
import { formaterDate, formaterHeure } from "@/lib/dates";
import { getParametres } from "@/lib/parametres";
import { prisma } from "@/lib/prisma";
import { parseDateIsoUtc } from "@/lib/services/seances.service";

export const metadata = {
  title: "Administration — Logs",
};

export default async function AdminLogsPage({
  searchParams,
}: {
  searchParams: Promise<{
    limite?: string;
    utilisateurId?: string;
    q?: string;
    du?: string;
    au?: string;
  }>;
}) {
  const user = await exigerPermissionServeur("admin:logs:lire");
  const sp = await searchParams;
  const parametres = await getParametres();

  const limite =
    sp.limite === "200"
      ? 200
      : sp.limite === "100"
        ? 100
        : parametres.logs_lignes_defaut === 200
          ? 200
          : 100;

  const utilisateurFiltre = sp.utilisateurId && sp.utilisateurId !== "TOUS" ? sp.utilisateurId : "TOUS";
  const recherche = sp.q?.trim() ?? "";
  const du = sp.du && /^\d{4}-\d{2}-\d{2}$/.test(sp.du) ? sp.du : "";
  const au = sp.au && /^\d{4}-\d{2}-\d{2}$/.test(sp.au) ? sp.au : "";

  const dateFiltre: { gte?: Date; lte?: Date } = {};
  if (du) dateFiltre.gte = parseDateIsoUtc(du);
  if (au) {
    const fin = parseDateIsoUtc(au);
    fin.setUTCHours(23, 59, 59, 999);
    dateFiltre.lte = fin;
  }

  const [logsRaw, utilisateurs] = await Promise.all([
    prisma.log.findMany({
      where: {
        ...(utilisateurFiltre !== "TOUS" ? { utilisateurId: utilisateurFiltre } : {}),
        ...(recherche
          ? {
              OR: [
                { message: { contains: recherche, mode: "insensitive" } },
                { api: { contains: recherche, mode: "insensitive" } },
              ],
            }
          : {}),
        ...(du || au ? { dateHeure: dateFiltre } : {}),
      },
      include: {
        utilisateur: { select: { identifiant: true, nom: true, prenom: true } },
      },
      orderBy: { dateHeure: "desc" },
      take: limite,
    }),
    prisma.utilisateur.findMany({
      orderBy: { identifiant: "asc" },
      select: { id: true, identifiant: true, nom: true, prenom: true },
    }),
  ]);

  return (
    <LogsWorkspace
      estAdmin={user.role === Role.ADMIN}
      conservationJours={parametres.conservation_logs_jours}
      limiteActuelle={limite}
      utilisateurFiltre={utilisateurFiltre}
      rechercheInitiale={recherche}
      dateDebutInitiale={du}
      dateFinInitiale={au}
      utilisateurs={utilisateurs.map((u) => ({
        id: u.id,
        label: `@${u.identifiant} (${u.nom} ${u.prenom})`,
      }))}
      logs={logsRaw.map((l) => ({
        id: l.id,
        dateFr: formaterDate(l.dateHeure),
        heureFr: formaterHeure(l.dateHeure),
        utilisateurLabel: l.utilisateur
          ? `@${l.utilisateur.identifiant}`
          : "Système",
        message: l.message,
        api: l.api,
      }))}
    />
  );
}
