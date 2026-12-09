import { formaterDate, formaterDateHeure } from "@/lib/dates";
import { classeVersLibelle, NON_SUPPRIME, prisma } from "@/lib/prisma";
import { formatDateIsoUtc } from "@/lib/services/seances.service";
import type { ClasseNom } from "@/lib/constants";

export interface SeancePourRetardInput {
  id: string;
  dateIso: string; // AAAA-MM-JJ
  dateFr: string;
  heureFin: string; // HH:mm (Africa/Douala UTC+1)
  matiereNom: string;
  classe: ClasseNom;
  enseignantNomComplet: string;
}

export interface AppelEnRetard {
  seanceId: string;
  dateFr: string;
  heureFin: string;
  matiereNom: string;
  classe: ClasseNom;
  enseignantNomComplet: string;
  retardHeures: number;
}

/**
 * Convertit dateIso + heureFin (en heure locale Africa/Douala = UTC+1 fixe) en timestamp UTC.
 */
function finSeanceEnTimestampUtc(dateIso: string, heureFin: string): number {
  const [y, m, d] = dateIso.split("-").map(Number);
  const [hh, mm] = heureFin.split(":").map(Number);
  // Africa/Douala est en UTC+1 sans changement d'heure
  return Date.UTC(y!, m! - 1, d!, (hh ?? 0) - 1, mm ?? 0);
}

/**
 * Détecte les séances passées sans appel dépassant le délai configuré (ex. 24 h).
 */
export function detecterAppelsEnRetard(
  seancesSansAppel: SeancePourRetardInput[],
  delaiHeures: number,
  maintenant = new Date(),
): AppelEnRetard[] {
  const delaiMs = Math.max(1, delaiHeures) * 3_600_000;
  const nowMs = maintenant.getTime();
  const retards: AppelEnRetard[] = [];

  for (const s of seancesSansAppel) {
    const finMs = finSeanceEnTimestampUtc(s.dateIso, s.heureFin);
    const ecartMs = nowMs - finMs;
    if (ecartMs >= delaiMs) {
      retards.push({
        seanceId: s.id,
        dateFr: s.dateFr,
        heureFin: s.heureFin,
        matiereNom: s.matiereNom,
        classe: s.classe,
        enseignantNomComplet: s.enseignantNomComplet,
        retardHeures: Math.floor(ecartMs / 3_600_000),
      });
    }
  }

  return retards.sort((a, b) => b.retardHeures - a.retardHeures);
}

export async function chargerStatistiquesActivite(params: {
  anneeScolaireId: string | null;
  delaiRetardHeures: number;
}) {
  const ilYa30Jours = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const [utilisateurs, logs30j, seancesSansAppel] = await Promise.all([
    prisma.utilisateur.findMany({
      orderBy: [{ role: "asc" }, { nom: "asc" }],
      select: { id: true, identifiant: true, nom: true, prenom: true, role: true },
    }),
    prisma.log.findMany({
      where: { dateHeure: { gte: ilYa30Jours } },
      orderBy: { dateHeure: "desc" },
    }),
    params.anneeScolaireId
      ? prisma.seance.findMany({
          where: {
            ...NON_SUPPRIME,
            anneeScolaireId: params.anneeScolaireId,
            statut: { not: "ANNULEE" },
            presences: { none: NON_SUPPRIME },
          },
          include: {
            coursPlanifie: {
              include: { matiere: true, enseignant: { select: { nom: true, prenom: true } } },
            },
          },
        })
      : Promise.resolve([]),
  ]);

  const retardsAppel = detecterAppelsEnRetard(
    seancesSansAppel.map((s) => ({
      id: s.id,
      dateIso: formatDateIsoUtc(s.date),
      dateFr: formaterDate(s.date),
      heureFin: s.heureFin,
      matiereNom: s.coursPlanifie.matiere.nom,
      classe: classeVersLibelle(s.coursPlanifie.matiere.classe),
      enseignantNomComplet: `${s.coursPlanifie.enseignant.nom} ${s.coursPlanifie.enseignant.prenom}`,
    })),
    params.delaiRetardHeures,
  );

  const parJourMap = new Map<string, number>();
  const parUserCount = new Map<string, number>();
  const dernierLogUser = new Map<string, { dateHeure: Date; message: string }>();

  for (const l of logs30j) {
    const j = formaterDate(l.dateHeure);
    parJourMap.set(j, (parJourMap.get(j) ?? 0) + 1);
    if (l.utilisateurId) {
      parUserCount.set(l.utilisateurId, (parUserCount.get(l.utilisateurId) ?? 0) + 1);
      if (!dernierLogUser.has(l.utilisateurId)) {
        dernierLogUser.set(l.utilisateurId, { dateHeure: l.dateHeure, message: l.message });
      }
    }
  }

  const parJour = Array.from(parJourMap.entries())
    .slice(0, 14)
    .reverse()
    .map(([dateFr, operations]) => ({ dateFr, operations }));

  const parUtilisateur = utilisateurs.map((u) => {
    const dernier = dernierLogUser.get(u.id);
    return {
      identifiant: u.identifiant,
      nomComplet: `${u.nom} ${u.prenom}`,
      role: u.role,
      operations30j: parUserCount.get(u.id) ?? 0,
      derniereActiviteFr: dernier ? formaterDateHeure(dernier.dateHeure) : null,
      dernierMessage: dernier?.message ?? null,
    };
  });

  return { parJour, parUtilisateur, retardsAppel };
}
