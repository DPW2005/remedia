import { formaterClasseSpecialite } from "@/lib/constants";
import { formaterDate, formaterDateHeure } from "@/lib/dates";
import { getParametres } from "@/lib/parametres";
import { classeVersLibelle, prisma } from "@/lib/prisma";

export type TypeEntiteCorbeille =
  | "APPRENANT"
  | "TUTEUR"
  | "ENSEIGNANT"
  | "DEPARTEMENT"
  | "MATIERE"
  | "COURS"
  | "CRENEAU"
  | "SEANCE"
  | "PRESENCE"
  | "EXAMEN"
  | "EVALUATION"
  | "NOTE";

export interface ElementCorbeilleDto {
  id: string;
  type: TypeEntiteCorbeille;
  typeLibelle: string;
  libelle: string;
  auteur: string;
  deletedAtIso: string;
  deletedAtFr: string;
  lotSuppressionId: string | null;
  joursRestants: number;
}

function joursRestantsDepuis(deletedAt: Date, retentionJours: number): number {
  const expiration = deletedAt.getTime() + retentionJours * 24 * 60 * 60 * 1000;
  const diff = Math.ceil((expiration - Date.now()) / (24 * 60 * 60 * 1000));
  return Math.max(0, diff);
}

export async function listerCorbeille(): Promise<{
  elements: ElementCorbeilleDto[];
  conservationJours: number;
}> {
  const parametres = await getParametres();
  const retention = parametres.conservation_corbeille_jours;

  const [
    utilisateurs,
    apprenants,
    tuteurs,
    enseignants,
    departements,
    matieres,
    cours,
    creneaux,
    seances,
    presences,
    examens,
    evaluations,
    notes,
  ] = await Promise.all([
    prisma.utilisateur.findMany({ select: { id: true, identifiant: true } }),
    prisma.apprenant.findMany({ where: { deletedAt: { not: null } } }),
    prisma.tuteur.findMany({ where: { deletedAt: { not: null } } }),
    prisma.enseignant.findMany({ where: { deletedAt: { not: null } } }),
    prisma.departement.findMany({ where: { deletedAt: { not: null } } }),
    prisma.matiere.findMany({ where: { deletedAt: { not: null } } }),
    prisma.coursPlanifie.findMany({
      where: { deletedAt: { not: null } },
      include: { matiere: true },
    }),
    prisma.creneauHoraire.findMany({
      where: { deletedAt: { not: null } },
      include: { coursPlanifie: { include: { matiere: true } } },
    }),
    prisma.seance.findMany({
      where: { deletedAt: { not: null } },
      include: { coursPlanifie: { include: { matiere: true } } },
    }),
    prisma.presence.findMany({
      where: { deletedAt: { not: null } },
      include: {
        apprenant: { select: { nom: true, prenom: true } },
        seance: { select: { date: true } },
      },
    }),
    prisma.examen.findMany({ where: { deletedAt: { not: null } } }),
    prisma.evaluation.findMany({
      where: { deletedAt: { not: null } },
      include: {
        examen: { select: { nom: true } },
        coursPlanifie: { include: { matiere: true } },
      },
    }),
    prisma.note.findMany({
      where: { deletedAt: { not: null } },
      include: {
        apprenant: { select: { id: true, nom: true, prenom: true } },
        evaluation: { include: { coursPlanifie: { include: { matiere: true } } } },
      },
    }),
  ]);

  const userMap = new Map(utilisateurs.map((u) => [u.id, `@${u.identifiant}`]));
  const auteurDe = (deletedBy: string | null) =>
    deletedBy ? (userMap.get(deletedBy) ?? deletedBy) : "Système";

  const items: ElementCorbeilleDto[] = [];

  for (const a of apprenants) {
    items.push({
      id: a.id,
      type: "APPRENANT",
      typeLibelle: "Apprenant",
      libelle: `${a.id} — ${a.nom} ${a.prenom} (${formaterClasseSpecialite(classeVersLibelle(a.classe), a.specialite)})`,
      auteur: auteurDe(a.deletedBy),
      deletedAtIso: a.deletedAt!.toISOString(),
      deletedAtFr: formaterDateHeure(a.deletedAt!),
      lotSuppressionId: a.lotSuppressionId,
      joursRestants: joursRestantsDepuis(a.deletedAt!, retention),
    });
  }
  for (const t of tuteurs) {
    items.push({
      id: t.id,
      type: "TUTEUR",
      typeLibelle: "Tuteur",
      libelle: `${t.nom} ${t.prenom} (${t.telephone})`,
      auteur: auteurDe(t.deletedBy),
      deletedAtIso: t.deletedAt!.toISOString(),
      deletedAtFr: formaterDateHeure(t.deletedAt!),
      lotSuppressionId: t.lotSuppressionId,
      joursRestants: joursRestantsDepuis(t.deletedAt!, retention),
    });
  }
  for (const e of enseignants) {
    items.push({
      id: e.id,
      type: "ENSEIGNANT",
      typeLibelle: "Enseignant",
      libelle: `${e.nom} ${e.prenom}`,
      auteur: auteurDe(e.deletedBy),
      deletedAtIso: e.deletedAt!.toISOString(),
      deletedAtFr: formaterDateHeure(e.deletedAt!),
      lotSuppressionId: e.lotSuppressionId,
      joursRestants: joursRestantsDepuis(e.deletedAt!, retention),
    });
  }
  for (const d of departements) {
    items.push({
      id: d.id,
      type: "DEPARTEMENT",
      typeLibelle: "Département",
      libelle: d.nom,
      auteur: auteurDe(d.deletedBy),
      deletedAtIso: d.deletedAt!.toISOString(),
      deletedAtFr: formaterDateHeure(d.deletedAt!),
      lotSuppressionId: d.lotSuppressionId,
      joursRestants: joursRestantsDepuis(d.deletedAt!, retention),
    });
  }
  for (const m of matieres) {
    items.push({
      id: m.id,
      type: "MATIERE",
      typeLibelle: "Matière",
      libelle: `${m.nom} (${formaterClasseSpecialite(classeVersLibelle(m.classe), m.specialite)})`,
      auteur: auteurDe(m.deletedBy),
      deletedAtIso: m.deletedAt!.toISOString(),
      deletedAtFr: formaterDateHeure(m.deletedAt!),
      lotSuppressionId: m.lotSuppressionId,
      joursRestants: joursRestantsDepuis(m.deletedAt!, retention),
    });
  }
  for (const c of cours) {
    items.push({
      id: c.id,
      type: "COURS",
      typeLibelle: "Cours planifié",
      libelle: `${c.matiere.nom} (${formaterClasseSpecialite(classeVersLibelle(c.matiere.classe), c.matiere.specialite)})`,
      auteur: auteurDe(c.deletedBy),
      deletedAtIso: c.deletedAt!.toISOString(),
      deletedAtFr: formaterDateHeure(c.deletedAt!),
      lotSuppressionId: c.lotSuppressionId,
      joursRestants: joursRestantsDepuis(c.deletedAt!, retention),
    });
  }
  for (const cr of creneaux) {
    items.push({
      id: cr.id,
      type: "CRENEAU",
      typeLibelle: "Créneau",
      libelle: `${cr.coursPlanifie.matiere.nom} (${cr.heureDebut}-${cr.heureFin})`,
      auteur: auteurDe(cr.deletedBy),
      deletedAtIso: cr.deletedAt!.toISOString(),
      deletedAtFr: formaterDateHeure(cr.deletedAt!),
      lotSuppressionId: cr.lotSuppressionId,
      joursRestants: joursRestantsDepuis(cr.deletedAt!, retention),
    });
  }
  for (const s of seances) {
    items.push({
      id: s.id,
      type: "SEANCE",
      typeLibelle: "Séance",
      libelle: `${s.coursPlanifie.matiere.nom} du ${formaterDate(s.date)}`,
      auteur: auteurDe(s.deletedBy),
      deletedAtIso: s.deletedAt!.toISOString(),
      deletedAtFr: formaterDateHeure(s.deletedAt!),
      lotSuppressionId: s.lotSuppressionId,
      joursRestants: joursRestantsDepuis(s.deletedAt!, retention),
    });
  }
  for (const p of presences) {
    items.push({
      id: p.id,
      type: "PRESENCE",
      typeLibelle: "Présence",
      libelle: `${p.apprenant.nom} ${p.apprenant.prenom} (${formaterDate(p.seance.date)})`,
      auteur: auteurDe(p.deletedBy),
      deletedAtIso: p.deletedAt!.toISOString(),
      deletedAtFr: formaterDateHeure(p.deletedAt!),
      lotSuppressionId: p.lotSuppressionId,
      joursRestants: joursRestantsDepuis(p.deletedAt!, retention),
    });
  }
  for (const ex of examens) {
    items.push({
      id: ex.id,
      type: "EXAMEN",
      typeLibelle: "Examen",
      libelle: ex.nom,
      auteur: auteurDe(ex.deletedBy),
      deletedAtIso: ex.deletedAt!.toISOString(),
      deletedAtFr: formaterDateHeure(ex.deletedAt!),
      lotSuppressionId: ex.lotSuppressionId,
      joursRestants: joursRestantsDepuis(ex.deletedAt!, retention),
    });
  }
  for (const ev of evaluations) {
    items.push({
      id: ev.id,
      type: "EVALUATION",
      typeLibelle: "Évaluation",
      libelle: `${ev.examen.nom} — ${ev.coursPlanifie.matiere.nom} (${formaterClasseSpecialite(classeVersLibelle(ev.coursPlanifie.matiere.classe), ev.coursPlanifie.matiere.specialite)})`,
      auteur: auteurDe(ev.deletedBy),
      deletedAtIso: ev.deletedAt!.toISOString(),
      deletedAtFr: formaterDateHeure(ev.deletedAt!),
      lotSuppressionId: ev.lotSuppressionId,
      joursRestants: joursRestantsDepuis(ev.deletedAt!, retention),
    });
  }
  for (const n of notes) {
    items.push({
      id: n.id,
      type: "NOTE",
      typeLibelle: "Note",
      libelle: `${n.apprenant.nom} ${n.apprenant.prenom} — ${n.evaluation.coursPlanifie.matiere.nom}`,
      auteur: auteurDe(n.deletedBy),
      deletedAtIso: n.deletedAt!.toISOString(),
      deletedAtFr: formaterDateHeure(n.deletedAt!),
      lotSuppressionId: n.lotSuppressionId,
      joursRestants: joursRestantsDepuis(n.deletedAt!, retention),
    });
  }

  items.sort((a, b) => b.deletedAtIso.localeCompare(a.deletedAtIso));
  return { elements: items, conservationJours: retention };
}

/**
 * Purge définitivement les éléments expirés de la corbeille selon conservation_corbeille_jours.
 */
export async function purgerCorbeilleExpiree(): Promise<number> {
  const parametres = await getParametres();
  const limite = new Date(
    Date.now() - parametres.conservation_corbeille_jours * 24 * 60 * 60 * 1000,
  );

  return prisma.$transaction(async (tx) => {
    let total = 0;
    const critere = { deletedAt: { lt: limite } };
    total += (await tx.note.deleteMany({ where: critere })).count;
    total += (await tx.evaluation.deleteMany({ where: critere })).count;
    total += (await tx.examen.deleteMany({ where: critere })).count;
    total += (await tx.presence.deleteMany({ where: critere })).count;
    total += (await tx.seance.deleteMany({ where: critere })).count;
    total += (await tx.creneauHoraire.deleteMany({ where: critere })).count;
    total += (await tx.coursPlanifie.deleteMany({ where: critere })).count;
    total += (await tx.matiere.deleteMany({ where: critere })).count;
    total += (await tx.apprenant.deleteMany({ where: critere })).count;
    total += (await tx.tuteur.deleteMany({ where: critere })).count;
    total += (await tx.enseignant.deleteMany({ where: critere })).count;
    total += (await tx.departement.deleteMany({ where: critere })).count;
    return total;
  });
}
