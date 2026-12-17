import { StatutApprenant } from "@prisma/client";
import {
  CLASSES_LISTE,
  CLASSES_PRIORITAIRES,
  CLASSES_SOCLES,
  SPECIALITES_PAR_CLASSE_SOCLE,
  type ClasseNom,
  type ClasseSocleNom,
} from "@/lib/constants";

export interface HistoriquePointInput {
  apprenantId: string;
  statut: StatutApprenant;
  dateEffet: Date;
}

export interface ApprenantSerieInput {
  id: string;
  statut: StatutApprenant;
  dateEnregistrement: Date;
  updatedAt?: Date;
}

export interface PointMensuel {
  moisCle: string; // AAAA-MM
  moisLabel: string; // ex. "Sept 26"
  effectifActif: number;
  inscriptions: number;
}

const MOIS_COURTS = [
  "Jan", "Fév", "Mar", "Avr", "Mai", "Juin",
  "Juil", "Août", "Sept", "Oct", "Nov", "Déc",
];

function genererMoisEntre(
  debut: Date,
  fin: Date,
): Array<{ annee: number; mois0: number; cle: string; label: string; finMois: Date }> {
  const res: Array<{ annee: number; mois0: number; cle: string; label: string; finMois: Date }> = [];
  let annee = debut.getUTCFullYear();
  let mois0 = debut.getUTCMonth();
  const finAnnee = fin.getUTCFullYear();
  const finMois0 = fin.getUTCMonth();

  while (annee < finAnnee || (annee === finAnnee && mois0 <= finMois0)) {
    const cle = `${annee}-${String(mois0 + 1).padStart(2, "0")}`;
    const label = `${MOIS_COURTS[mois0]} ${String(annee).slice(2)}`;
    const finMois = new Date(Date.UTC(annee, mois0 + 1, 0, 23, 59, 59, 999));
    res.push({ annee, mois0, cle, label, finMois });
    mois0 += 1;
    if (mois0 > 11) {
      mois0 = 0;
      annee += 1;
    }
  }
  return res;
}

/**
 * Reconstruit les événements d'historique en garantissant que tout apprenant présent en BD
 * (même sans ligne HistoriqueApprenant ou modifié directement en base) est comptabilisé fidèlement.
 */
function preparerHistoriqueReconcilie(
  historiques: HistoriquePointInput[],
  apprenants?: ApprenantSerieInput[],
  maintenant = new Date(),
): HistoriquePointInput[] {
  if (!apprenants || apprenants.length === 0) {
    return [...historiques].sort((a, b) => a.dateEffet.getTime() - b.dateEffet.getTime());
  }

  const parApp = new Map<string, HistoriquePointInput[]>();
  for (const h of historiques) {
    const list = parApp.get(h.apprenantId) ?? [];
    list.push(h);
    parApp.set(h.apprenantId, list);
  }

  const resultat: HistoriquePointInput[] = [];
  for (const app of apprenants) {
    const liste = (parApp.get(app.id) ?? []).sort(
      (a, b) => a.dateEffet.getTime() - b.dateEffet.getTime(),
    );

    if (liste.length === 0) {
      resultat.push({
        apprenantId: app.id,
        statut: app.statut,
        dateEffet: app.dateEnregistrement,
      });
      continue;
    }

    resultat.push(...liste);
    const dernier = liste[liste.length - 1]!;
    if (dernier.statut !== app.statut) {
      const dateReconcil = app.updatedAt ?? maintenant;
      resultat.push({
        apprenantId: app.id,
        statut: app.statut,
        dateEffet:
          dateReconcil.getTime() >= dernier.dateEffet.getTime()
            ? dateReconcil
            : dernier.dateEffet,
      });
    }
  }

  return resultat.sort((a, b) => a.dateEffet.getTime() - b.dateEffet.getTime());
}

/**
 * Calcule l'évolution mensuelle de l'effectif actif (à partir de HistoriqueApprenant réconcilié
 * avec Apprenant) et le nombre d'inscriptions par mois (à partir de dateEnregistrement).
 */
export function calculerSeriesMensuelles(params: {
  dateDebutAnnee: Date;
  dateFinAnnee: Date;
  historiques: HistoriquePointInput[];
  datesInscription: Date[];
  apprenants?: ApprenantSerieInput[];
  maintenant?: Date;
}): PointMensuel[] {
  const mois = genererMoisEntre(params.dateDebutAnnee, params.dateFinAnnee);
  const histTries = preparerHistoriqueReconcilie(
    params.historiques,
    params.apprenants,
    params.maintenant,
  );

  const dates = params.apprenants
    ? params.apprenants.map((a) => a.dateEnregistrement)
    : params.datesInscription;

  const inscriptionsParMois = new Map<string, number>();
  for (const d of dates) {
    const cle = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
    inscriptionsParMois.set(cle, (inscriptionsParMois.get(cle) ?? 0) + 1);
  }

  return mois.map((m) => {
    const dernierStatutParApp = new Map<string, StatutApprenant>();
    for (const h of histTries) {
      if (h.dateEffet.getTime() <= m.finMois.getTime()) {
        dernierStatutParApp.set(h.apprenantId, h.statut);
      } else {
        break;
      }
    }

    let actifs = 0;
    for (const st of dernierStatutParApp.values()) {
      if (st === StatutApprenant.ACTIF) actifs += 1;
    }

    return {
      moisCle: m.cle,
      moisLabel: m.label,
      effectifActif: actifs,
      inscriptions: inscriptionsParMois.get(m.cle) ?? 0,
    };
  });
}

/**
 * Ordonne les couples (Classe socle, Spécialité) dans l'ordre canonique des classes et spécialités.
 */
export function trierCouplesClasseSpecialite<
  T extends { classe: ClasseSocleNom; specialite: string | null },
>(couples: readonly T[]): T[] {
  const ordreClasse = new Map<ClasseSocleNom, number>(CLASSES_SOCLES.map((c, i) => [c, i]));
  return [...couples].sort((a, b) => {
    const oa = ordreClasse.get(a.classe) ?? 99;
    const ob = ordreClasse.get(b.classe) ?? 99;
    if (oa !== ob) return oa - ob;
    if (a.specialite === null && b.specialite !== null) return -1;
    if (a.specialite !== null && b.specialite === null) return 1;
    if (!a.specialite || !b.specialite) return 0;

    const base = SPECIALITES_PAR_CLASSE_SOCLE[a.classe].map((s) => s.toUpperCase());
    const ia = base.indexOf(a.specialite.toUpperCase());
    const ib = base.indexOf(b.specialite.toUpperCase());
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.specialite.localeCompare(b.specialite, "fr");
  });
}

/**
 * Ordonne les classes en mettant en avant 3ème, PS, PA4, TS et TA4 en premier.
 */
export function trierClassesPrioritairesDAbord(): ClasseNom[] {
  const prioSet = new Set<ClasseNom>(CLASSES_PRIORITAIRES);
  const autres = CLASSES_LISTE.filter((c) => !prioSet.has(c));
  return [...CLASSES_PRIORITAIRES, ...autres];
}
