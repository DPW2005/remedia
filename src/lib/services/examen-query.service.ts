import { StatutApprenant } from "@prisma/client";
import {
  apprenantSuitMatiere,
  CLASSES_SOCLES,
  extraireClasseEtSpecialite,
  formaterClasseSpecialite,
  normaliserSpecialite,
  SPECIALITES_PAR_CLASSE_SOCLE,
  type ClasseNom,
  type ClasseSocleNom,
} from "@/lib/constants";
import { formaterDate } from "@/lib/dates";
import { getParametres } from "@/lib/parametres";
import {
  classeVersLibelle,
  NON_SUPPRIME,
  prisma,
  whereApprenantsPourClasseCours,
} from "@/lib/prisma";
import {
  calculerResultatsExamenClasse,
  calculerStatsResultatsExamen,
  type LigneResultatExamen,
  type MatiereResultatInput,
} from "./notes.service";

export interface ResultatsExamenClasseComplet {
  examen: {
    id: string;
    nom: string;
    dateDebutFr: string;
    dateFinFr: string;
    anneeLibelle: string;
  };
  classe: ClasseSocleNom;
  specialite: string | null;
  classeAffichee: string;
  specialitesParClasse: Record<ClasseSocleNom, string[]>;
  seuilAdmission: number;
  matieres: MatiereResultatInput[];
  lignes: LigneResultatExamen[];
  stats: {
    totalApprenants: number;
    admis: number;
    refuses: number;
    incomplets: number;
    tauxReussite: number;
  };
}

export async function chargerResultatsExamenParClasse(
  examenId: string,
  classeBrute: ClasseNom,
  specialiteBrute?: string | null,
  options?: { remplacerManquantesParZero?: boolean },
): Promise<ResultatsExamenClasseComplet | null> {
  const { classe, specialite } = extraireClasseEtSpecialite(classeBrute, specialiteBrute);

  const examen = await prisma.examen.findFirst({
    where: { id: examenId, ...NON_SUPPRIME },
    include: {
      anneeScolaire: { select: { id: true, libelle: true } },
      evaluations: {
        where: NON_SUPPRIME,
        include: {
          coursPlanifie: { include: { matiere: true } },
          notes: { where: NON_SUPPRIME },
        },
      },
    },
  });

  if (!examen) return null;

  const evaluationsClasse = examen.evaluations
    .filter((ev) =>
      apprenantSuitMatiere(
        { classe, specialite },
        {
          classe: classeVersLibelle(ev.coursPlanifie.matiere.classe),
          specialite: ev.coursPlanifie.matiere.specialite,
        },
      ),
    )
    .sort((a, b) =>
      a.coursPlanifie.matiere.nom.localeCompare(b.coursPlanifie.matiere.nom, "fr"),
    );

  const matieres: MatiereResultatInput[] = evaluationsClasse.map((ev) => ({
    evaluationId: ev.id,
    matiereNom: ev.coursPlanifie.matiere.nom,
    coefficient: Number(ev.coursPlanifie.matiere.coefficient),
  }));

  const [apprenants, couplesAnnee] = await Promise.all([
    prisma.apprenant.findMany({
      where: {
        ...NON_SUPPRIME,
        anneeScolaireId: examen.anneeScolaireId,
        statut: StatutApprenant.ACTIF,
        ...whereApprenantsPourClasseCours(classe, specialite),
      },
      orderBy: [{ nom: "asc" }, { prenom: "asc" }],
    }),
    prisma.apprenant.findMany({
      where: {
        ...NON_SUPPRIME,
        anneeScolaireId: examen.anneeScolaireId,
        statut: StatutApprenant.ACTIF,
      },
      select: { classe: true, specialite: true },
    }),
  ]);

  // Recense toutes les spécialités (prédéfinies + personnalisées) disponibles par classe socle
  const mapSpec = new Map<ClasseSocleNom, Map<string, string>>();
  for (const cl of CLASSES_SOCLES) {
    const m = new Map<string, string>();
    for (const s of SPECIALITES_PAR_CLASSE_SOCLE[cl]) {
      m.set(s.toUpperCase(), s);
    }
    mapSpec.set(cl, m);
  }
  const ajouterCoupleSpec = (clRaw: ClasseNom, spRaw?: string | null) => {
    const ex = extraireClasseEtSpecialite(clRaw, spRaw);
    const norm = normaliserSpecialite(ex.specialite);
    if (!norm) return;
    const m = mapSpec.get(ex.classe);
    if (!m) return;
    const cle = norm.toUpperCase();
    if (!m.has(cle)) m.set(cle, norm);
  };
  for (const c of couplesAnnee) {
    ajouterCoupleSpec(classeVersLibelle(c.classe), c.specialite);
  }
  for (const ev of examen.evaluations) {
    ajouterCoupleSpec(
      classeVersLibelle(ev.coursPlanifie.matiere.classe),
      ev.coursPlanifie.matiere.specialite,
    );
  }
  if (specialite) {
    ajouterCoupleSpec(classe, specialite);
  }

  const specialitesParClasse = Object.fromEntries(
    CLASSES_SOCLES.map((cl) => {
      const m = mapSpec.get(cl)!;
      const baseSet = new Set(SPECIALITES_PAR_CLASSE_SOCLE[cl].map((s) => s.toUpperCase()));
      const base = Array.from(m.values()).filter((s) => baseSet.has(s.toUpperCase()));
      const custom = Array.from(m.values())
        .filter((s) => !baseSet.has(s.toUpperCase()))
        .sort((a, b) => a.localeCompare(b, "fr"));
      return [cl, [...base, ...custom]];
    }),
  ) as Record<ClasseSocleNom, string[]>;

  const notesIndex = new Map<string, Record<string, number | null>>();
  for (const ev of evaluationsClasse) {
    for (const note of ev.notes) {
      const carte = notesIndex.get(note.apprenantId) ?? {};
      carte[ev.id] = note.valeur !== null ? Number(note.valeur) : null;
      notesIndex.set(note.apprenantId, carte);
    }
  }

  const parametres = await getParametres();
  const lignes = calculerResultatsExamenClasse({
    matieres,
    seuilAdmission: parametres.seuil_admission,
    remplacerManquantesParZero: options?.remplacerManquantesParZero,
    apprenants: apprenants.map((a) => ({
      id: a.id,
      nom: a.nom,
      prenom: a.prenom,
      classeAffichee: formaterClasseSpecialite(classeVersLibelle(a.classe), a.specialite),
      notesParEvaluation: notesIndex.get(a.id) ?? {},
    })),
  });

  const stats = calculerStatsResultatsExamen(lignes);

  return {
    examen: {
      id: examen.id,
      nom: examen.nom,
      dateDebutFr: formaterDate(examen.dateDebut),
      dateFinFr: formaterDate(examen.dateFin),
      anneeLibelle: examen.anneeScolaire.libelle,
    },
    classe,
    specialite,
    classeAffichee: formaterClasseSpecialite(classe, specialite),
    specialitesParClasse,
    seuilAdmission: parametres.seuil_admission,
    matieres,
    lignes,
    stats,
  };
}
