import { StatutApprenant } from "@prisma/client";
import { apprenantSuitMatiere, type ClasseNom } from "@/lib/constants";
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
  classe: ClasseNom;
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
  classe: ClasseNom,
): Promise<ResultatsExamenClasseComplet | null> {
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
        { classe },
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

  const apprenants = await prisma.apprenant.findMany({
    where: {
      ...NON_SUPPRIME,
      anneeScolaireId: examen.anneeScolaireId,
      statut: StatutApprenant.ACTIF,
      ...whereApprenantsPourClasseCours(classe),
    },
    orderBy: [{ nom: "asc" }, { prenom: "asc" }],
  });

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
    apprenants: apprenants.map((a) => ({
      id: a.id,
      nom: a.nom,
      prenom: a.prenom,
      notesParEvaluation: notesIndex.get(a.id) ?? {},
    })),
  });

  const admis = lignes.filter((l) => l.decision === "Admis").length;
  const refuses = lignes.filter((l) => l.decision === "Refusé").length;
  const incomplets = lignes.filter((l) => l.incomplet).length;
  const complets = admis + refuses;

  return {
    examen: {
      id: examen.id,
      nom: examen.nom,
      dateDebutFr: formaterDate(examen.dateDebut),
      dateFinFr: formaterDate(examen.dateFin),
      anneeLibelle: examen.anneeScolaire.libelle,
    },
    classe,
    seuilAdmission: parametres.seuil_admission,
    matieres,
    lignes,
    stats: {
      totalApprenants: lignes.length,
      admis,
      refuses,
      incomplets,
      tauxReussite: complets === 0 ? 0 : Math.round((admis / complets) * 1000) / 10,
    },
  };
}
