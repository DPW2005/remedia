import {
  apprenantSuitMatiere,
  classesSpecialitesPartagentEleves,
  extraireClasseEtSpecialite,
  formaterClasseSpecialite,
  JOURS_SEMAINE,
  type ClasseNom,
} from "@/lib/constants";
import { intervallesSeChevauchent } from "@/lib/dates";

export type TypeAnomalie =
  | "SEANCE_SANS_APPEL"
  | "ABSENCE_JUSTIFIEE_SANS_MOTIF"
  | "APPRENANT_SANS_TUTEUR"
  | "APPRENANT_SANS_SPECIALITE"
  | "APPRENANT_SANS_BADGE"
  | "BADGE_DONNEES_MANQUANTES"
  | "MALADE_SANS_DETAILS"
  | "DOUBLON_APPRENANT"
  | "DEPARTEMENT_SANS_RESPONSABLE"
  | "MATIERE_SANS_COURS"
  | "CLASSE_SANS_COURS"
  | "COURS_SANS_CRENEAU"
  | "ENSEIGNANT_SANS_CRENEAU"
  | "CONFLIT_CRENEAU"
  | "EXAMEN_SANS_EVALUATION"
  | "EVALUATION_INCOMPLETE"
  | "EVALUATION_SANS_APPRENANT";

export type GraviteAnomalie = "HAUTE" | "MOYENNE" | "INFO";

export const LIBELLES_TYPES_ANOMALIES: Record<TypeAnomalie, string> = {
  SEANCE_SANS_APPEL: "Séances passées sans appel",
  ABSENCE_JUSTIFIEE_SANS_MOTIF: "Absences justifiées sans motif",
  APPRENANT_SANS_TUTEUR: "Apprenants sans tuteur",
  APPRENANT_SANS_SPECIALITE: "Apprenants sans spécialité",
  APPRENANT_SANS_BADGE: "Apprenants actifs sans badge",
  BADGE_DONNEES_MANQUANTES: "Données manquantes pour le badge",
  MALADE_SANS_DETAILS: "Malades sans détails médicaux",
  DOUBLON_APPRENANT: "Doublons possibles",
  DEPARTEMENT_SANS_RESPONSABLE: "Départements sans responsable",
  MATIERE_SANS_COURS: "Matières sans cours planifié",
  CLASSE_SANS_COURS: "Classes / spécialités sans cours",
  COURS_SANS_CRENEAU: "Cours sans créneau",
  ENSEIGNANT_SANS_CRENEAU: "Enseignants sans créneau",
  CONFLIT_CRENEAU: "Conflits de créneaux horaires",
  EXAMEN_SANS_EVALUATION: "Examens sans évaluation",
  EVALUATION_INCOMPLETE: "Évaluations incomplètes",
  EVALUATION_SANS_APPRENANT: "Évaluations sans apprenant concerné",
};

export const GROUPES_TYPES_ANOMALIES: ReadonlyArray<{
  groupe: string;
  types: readonly TypeAnomalie[];
}> = [
  {
    groupe: "Séances & Appel",
    types: ["SEANCE_SANS_APPEL", "ABSENCE_JUSTIFIEE_SANS_MOTIF"],
  },
  {
    groupe: "Apprenants & Badges",
    types: [
      "APPRENANT_SANS_TUTEUR",
      "APPRENANT_SANS_SPECIALITE",
      "APPRENANT_SANS_BADGE",
      "BADGE_DONNEES_MANQUANTES",
      "MALADE_SANS_DETAILS",
      "DOUBLON_APPRENANT",
    ],
  },
  {
    groupe: "Pédagogie & Emploi du temps",
    types: [
      "DEPARTEMENT_SANS_RESPONSABLE",
      "MATIERE_SANS_COURS",
      "CLASSE_SANS_COURS",
      "COURS_SANS_CRENEAU",
      "ENSEIGNANT_SANS_CRENEAU",
      "CONFLIT_CRENEAU",
    ],
  },
  {
    groupe: "Examens & Évaluations",
    types: [
      "EXAMEN_SANS_EVALUATION",
      "EVALUATION_INCOMPLETE",
      "EVALUATION_SANS_APPRENANT",
    ],
  },
];

export interface AnomalieDetectee {
  id: string;
  type: TypeAnomalie;
  gravite: GraviteAnomalie;
  titre: string;
  description: string;
  lienCorrection: string;
}

export interface DonneesDetectionAnomalies {
  aujourdHuiIso: string; // AAAA-MM-JJ (Africa/Douala)
  seancesPasseesSansAppel: Array<{
    id: string;
    dateIso: string;
    dateFr: string;
    heureDebut: string;
    matiereNom: string;
    classe: ClasseNom;
    specialite?: string | null;
  }>;
  absencesJustifieesSansMotif?: Array<{
    presenceId: string;
    seanceId: string;
    dateFr: string;
    matiereNom: string;
    apprenantNomComplet: string;
  }>;
  apprenants: Array<{
    id: string;
    nom: string;
    prenom: string;
    dateNaissanceIso: string;
    matriculeScolaire: string | null;
    classe: ClasseNom;
    specialite?: string | null;
    statutActif: boolean;
    tuteurActifPresent: boolean;
    aBadge?: boolean;
    etablissement?: string | null;
    tuteurTelephone?: string | null;
    malade: boolean;
    detailsMaladie: string | null;
  }>;
  enseignants: Array<{
    id: string;
    nom: string;
    prenom: string;
    nbCreneauxActifs: number;
  }>;
  departements?: Array<{
    id: string;
    nom: string;
    responsableActifPresent: boolean;
  }>;
  matieres?: Array<{
    id: string;
    nom: string;
    classe: ClasseNom;
    specialite?: string | null;
    nbCoursPlanifies: number;
  }>;
  cours: Array<{
    id: string;
    matiereNom: string;
    classe: ClasseNom;
    specialite?: string | null;
    enseignantNomComplet: string;
    nbCreneauxActifs: number;
  }>;
  creneaux?: Array<{
    id: string;
    jourSemaine: number;
    heureDebut: string;
    heureFin: string;
    salle: string | null;
    enseignantId: string;
    enseignantNomComplet: string;
    matiereNom: string;
    classe: ClasseNom;
    specialite?: string | null;
  }>;
  examens?: Array<{
    id: string;
    nom: string;
    nbEvaluations: number;
  }>;
  evaluations: Array<{
    id: string;
    examenId: string;
    examenNom: string;
    matiereNom: string;
    classe: ClasseNom;
    specialite?: string | null;
    apprenantsAttendus: number;
    notesSaisies: number;
  }>;
}

function libelleJour(jourSemaine: number): string {
  return JOURS_SEMAINE.find((j) => j.numero === jourSemaine)?.libelle ?? `Jour ${jourSemaine}`;
}

/**
 * Détecte de manière déterministe l'ensemble des anomalies métier sur une année scolaire.
 */
export function detecterAnomalies(donnees: DonneesDetectionAnomalies): AnomalieDetectee[] {
  const anomalies: AnomalieDetectee[] = [];

  // 1. Séances passées sans appel enregistré
  for (const s of donnees.seancesPasseesSansAppel) {
    if (s.dateIso < donnees.aujourdHuiIso) {
      const classeLib = formaterClasseSpecialite(s.classe, s.specialite);
      anomalies.push({
        id: `seance-${s.id}`,
        type: "SEANCE_SANS_APPEL",
        gravite: "HAUTE",
        titre: `Séance sans appel : ${s.matiereNom} (${classeLib})`,
        description: `La séance du ${s.dateFr} à ${s.heureDebut} est passée mais aucun appel n'a été saisi.`,
        lienCorrection: `/appel/${s.id}`,
      });
    }
  }

  // 2. Absences justifiées sans motif
  for (const p of donnees.absencesJustifieesSansMotif ?? []) {
    anomalies.push({
      id: `absence-sans-motif-${p.presenceId}`,
      type: "ABSENCE_JUSTIFIEE_SANS_MOTIF",
      gravite: "MOYENNE",
      titre: `Absence justifiée sans motif : ${p.apprenantNomComplet}`,
      description: `Présence du ${p.dateFr} en ${p.matiereNom} marquée « Absent justifié » sans motif précisé.`,
      lienCorrection: `/appel/${p.seanceId}`,
    });
  }

  // 3. Apprenants sans tuteur, sans spécialité & malades sans détails
  for (const a of donnees.apprenants) {
    const classeLib = formaterClasseSpecialite(a.classe, a.specialite);
    const norm = extraireClasseEtSpecialite(a.classe, a.specialite);

    if (!a.tuteurActifPresent) {
      anomalies.push({
        id: `tuteur-${a.id}`,
        type: "APPRENANT_SANS_TUTEUR",
        gravite: "MOYENNE",
        titre: `Apprenant sans tuteur : ${a.nom} ${a.prenom}`,
        description: `La fiche ${a.id} (${classeLib}) n'a pas de tuteur actif rattaché.`,
        lienCorrection: `/apprenants/${a.id}`,
      });
    }

    if (a.statutActif && a.specialite !== undefined && norm.specialite === null) {
      anomalies.push({
        id: `specialite-${a.id}`,
        type: "APPRENANT_SANS_SPECIALITE",
        gravite: "MOYENNE",
        titre: `Apprenant sans spécialité : ${a.nom} ${a.prenom}`,
        description: `La fiche active ${a.id} (${norm.classe}) n'a aucune spécialité renseignée.`,
        lienCorrection: `/apprenants/${a.id}`,
      });
    }

    if (a.malade && (!a.detailsMaladie || a.detailsMaladie.trim().length === 0)) {
      anomalies.push({
        id: `maladie-${a.id}`,
        type: "MALADE_SANS_DETAILS",
        gravite: "HAUTE",
        titre: `Détails médicaux manquants : ${a.nom} ${a.prenom}`,
        description: `La fiche ${a.id} (${classeLib}) signale une maladie sans aucun détail médical.`,
        lienCorrection: `/apprenants/${a.id}`,
      });
    }

    if (a.statutActif && a.aBadge === false) {
      anomalies.push({
        id: `badge-absent-${a.id}`,
        type: "APPRENANT_SANS_BADGE",
        gravite: "INFO",
        titre: `Élève actif sans badge : ${a.nom} ${a.prenom}`,
        description: `L'apprenant actif ${a.id} (${classeLib}) n'a pas encore son badge d'accès marqué comme produit.`,
        lienCorrection: `/apprenants/badges?q=${encodeURIComponent(a.id)}`,
      });
    }

    if (a.statutActif && a.aBadge !== undefined) {
      const manquantsBadge: string[] = [];
      if (!a.matriculeScolaire || a.matriculeScolaire.trim().length === 0) {
        manquantsBadge.push("matricule scolaire");
      }
      if (!a.tuteurActifPresent || !a.tuteurTelephone || a.tuteurTelephone.trim().length === 0) {
        manquantsBadge.push("contact parent");
      }
      if (!a.etablissement || a.etablissement.trim().length === 0) {
        manquantsBadge.push("établissement");
      }
      if (manquantsBadge.length > 0) {
        anomalies.push({
          id: `badge-manquant-${a.id}`,
          type: "BADGE_DONNEES_MANQUANTES",
          gravite: "INFO",
          titre: `Données manquantes pour le badge : ${a.nom} ${a.prenom}`,
          description: `La fiche ${a.id} (${classeLib}) présente des informations manquantes pour l'impression du badge : ${manquantsBadge.join(", ")}.`,
          lienCorrection: `/apprenants/${a.id}`,
        });
      }
    }
  }

  // 4. Doublons possibles (même nom complet + date de naissance, ou même matricule)
  const parCleIdentite = new Map<string, typeof donnees.apprenants>();
  const parMatricule = new Map<string, typeof donnees.apprenants>();

  for (const a of donnees.apprenants) {
    const cleId = `${a.nom.trim().toUpperCase()}::${a.prenom.trim().toUpperCase()}::${a.dateNaissanceIso}`;
    const groupeId = parCleIdentite.get(cleId) ?? [];
    groupeId.push(a);
    parCleIdentite.set(cleId, groupeId);

    if (a.matriculeScolaire && a.matriculeScolaire.trim().length > 0) {
      const cleMat = a.matriculeScolaire.trim().toUpperCase();
      const groupeMat = parMatricule.get(cleMat) ?? [];
      groupeMat.push(a);
      parMatricule.set(cleMat, groupeMat);
    }
  }

  for (const groupe of parCleIdentite.values()) {
    if (groupe.length > 1) {
      const codes = groupe.map((x) => x.id).join(", ");
      const premier = groupe[0]!;
      anomalies.push({
        id: `doublon-id-${codes}`,
        type: "DOUBLON_APPRENANT",
        gravite: "HAUTE",
        titre: `Doublon potentiel : ${premier.nom} ${premier.prenom}`,
        description: `${groupe.length} fiches partagent le même nom, prénom et date de naissance (${codes}).`,
        lienCorrection: `/apprenants/${premier.id}`,
      });
    }
  }

  for (const [mat, groupe] of parMatricule.entries()) {
    if (groupe.length > 1) {
      const codes = groupe.map((x) => x.id).join(", ");
      anomalies.push({
        id: `doublon-mat-${mat}`,
        type: "DOUBLON_APPRENANT",
        gravite: "HAUTE",
        titre: `Matricule scolaire en double : ${mat}`,
        description: `${groupe.length} apprenants portent le même matricule (${codes}).`,
        lienCorrection: `/apprenants/${groupe[0]!.id}`,
      });
    }
  }

  // 5. Départements sans responsable
  for (const dept of donnees.departements ?? []) {
    if (!dept.responsableActifPresent) {
      anomalies.push({
        id: `dept-resp-${dept.id}`,
        type: "DEPARTEMENT_SANS_RESPONSABLE",
        gravite: "MOYENNE",
        titre: `Département sans responsable : ${dept.nom}`,
        description: "Aucun responsable actif n'est désigné pour ce département.",
        lienCorrection: "/cours?onglet=departements",
      });
    }
  }

  // 6. Matières sans cours planifié
  for (const mat of donnees.matieres ?? []) {
    if (mat.nbCoursPlanifies === 0) {
      const classeLib = formaterClasseSpecialite(mat.classe, mat.specialite);
      anomalies.push({
        id: `matiere-${mat.id}`,
        type: "MATIERE_SANS_COURS",
        gravite: "MOYENNE",
        titre: `Matière sans cours : ${mat.nom} (${classeLib})`,
        description: "Cette matière n'a encore aucun enseignant / cours planifié pour l'année.",
        lienCorrection: "/cours?onglet=cours",
      });
    }
  }

  // 7. Enseignants ou cours sans créneau
  for (const ens of donnees.enseignants) {
    if (ens.nbCreneauxActifs === 0) {
      anomalies.push({
        id: `ens-${ens.id}`,
        type: "ENSEIGNANT_SANS_CRENEAU",
        gravite: "MOYENNE",
        titre: `Enseignant sans créneau : ${ens.nom} ${ens.prenom}`,
        description: "Aucun créneau horaire actif n'est planifié pour cet enseignant cette année.",
        lienCorrection: "/cours?onglet=enseignants",
      });
    }
  }

  for (const c of donnees.cours) {
    if (c.nbCreneauxActifs === 0) {
      const classeLib = formaterClasseSpecialite(c.classe, c.specialite);
      anomalies.push({
        id: `cours-${c.id}`,
        type: "COURS_SANS_CRENEAU",
        gravite: "MOYENNE",
        titre: `Cours sans créneau : ${c.matiereNom} (${classeLib})`,
        description: `Le cours assuré par ${c.enseignantNomComplet} n'a aucun créneau horaire.`,
        lienCorrection: "/cours?onglet=cours",
      });
    }
  }

  // 8. Conflits entre créneaux horaires actifs
  const creneaux = donnees.creneaux ?? [];
  for (let i = 0; i < creneaux.length; i++) {
    for (let j = i + 1; j < creneaux.length; j++) {
      const a = creneaux[i]!;
      const b = creneaux[j]!;
      if (a.jourSemaine !== b.jourSemaine) continue;
      if (!intervallesSeChevauchent(a.heureDebut, a.heureFin, b.heureDebut, b.heureFin)) continue;

      const classeA = formaterClasseSpecialite(a.classe, a.specialite);
      const classeB = formaterClasseSpecialite(b.classe, b.specialite);
      const salleA = a.salle?.trim().toLowerCase() || null;
      const salleB = b.salle?.trim().toLowerCase() || null;

      let raison: string | null = null;
      if (a.enseignantId === b.enseignantId) {
        raison = `Même enseignant (${a.enseignantNomComplet})`;
      } else if (
        classesSpecialitesPartagentEleves(
          { classe: a.classe, specialite: a.specialite },
          { classe: b.classe, specialite: b.specialite },
        )
      ) {
        raison = `Chevauchement d'élèves (${classeA} / ${classeB})`;
      } else if (salleA && salleB && salleA === salleB) {
        raison = `Même salle (${a.salle})`;
      }

      if (raison) {
        const ids = [a.id, b.id].sort().join("-");
        anomalies.push({
          id: `conflit-creneau-${ids}`,
          type: "CONFLIT_CRENEAU",
          gravite: "HAUTE",
          titre: `Conflit de créneau (${libelleJour(a.jourSemaine)}) : ${raison}`,
          description: `« ${a.matiereNom} (${classeA}) » (${a.heureDebut}-${a.heureFin}) chevauche « ${b.matiereNom} (${classeB}) » (${b.heureDebut}-${b.heureFin}).`,
          lienCorrection: "/emploi-du-temps",
        });
      }
    }
  }

  // 9. Apprenants actifs dans une classe / spécialité sans cours planifié
  const classesActivesSansCours = new Map<
    string,
    { classeLibelle: string; count: number }
  >();
  for (const a of donnees.apprenants) {
    if (!a.statutActif) continue;
    const norm = extraireClasseEtSpecialite(a.classe, a.specialite);
    const aUnCours = donnees.cours.some((c) =>
      apprenantSuitMatiere(
        { classe: norm.classe, specialite: norm.specialite },
        { classe: c.classe, specialite: c.specialite },
      ),
    );
    if (!aUnCours) {
      const cle = `${norm.classe}::${(norm.specialite ?? "").toUpperCase()}`;
      const classeLibelle = formaterClasseSpecialite(norm.classe, norm.specialite);
      const cur = classesActivesSansCours.get(cle) ?? {
        classeLibelle,
        count: 0,
      };
      cur.count += 1;
      classesActivesSansCours.set(cle, cur);
    }
  }

  for (const [cle, info] of classesActivesSansCours.entries()) {
    anomalies.push({
      id: `classe-sans-cours-${cle}`,
      type: "CLASSE_SANS_COURS",
      gravite: "HAUTE",
      titre: `Classe sans cours : ${info.classeLibelle}`,
      description: `${info.count} apprenant(s) actif(s) inscrit(s) en ${info.classeLibelle}, mais aucun cours n'est planifié pour cette classe/spécialité.`,
      lienCorrection: "/cours?onglet=cours",
    });
  }

  // 10. Examens sans évaluation
  for (const ex of donnees.examens ?? []) {
    if (ex.nbEvaluations === 0) {
      anomalies.push({
        id: `examen-vide-${ex.id}`,
        type: "EXAMEN_SANS_EVALUATION",
        gravite: "MOYENNE",
        titre: `Examen sans évaluation : ${ex.nom}`,
        description: "Cet examen ne contient encore aucune évaluation par matière.",
        lienCorrection: "/examens",
      });
    }
  }

  // 11. Évaluations sans apprenant concerné ou dont toutes les notes ne sont pas saisies
  for (const ev of donnees.evaluations) {
    const classeLib = formaterClasseSpecialite(ev.classe, ev.specialite);
    if (ev.apprenantsAttendus === 0) {
      anomalies.push({
        id: `eval-sans-app-${ev.id}`,
        type: "EVALUATION_SANS_APPRENANT",
        gravite: "MOYENNE",
        titre: `Évaluation sans apprenant : ${ev.matiereNom} (${classeLib})`,
        description: `${ev.examenNom} : aucun apprenant actif ne correspond à la classe/spécialité de cette évaluation.`,
        lienCorrection: `/examens/${ev.examenId}/evaluations/${ev.id}`,
      });
    } else if (ev.notesSaisies < ev.apprenantsAttendus) {
      const manquantes = ev.apprenantsAttendus - ev.notesSaisies;
      anomalies.push({
        id: `eval-${ev.id}`,
        type: "EVALUATION_INCOMPLETE",
        gravite: "MOYENNE",
        titre: `Notes incomplètes : ${ev.matiereNom} (${classeLib})`,
        description:
          ev.notesSaisies === 0
            ? `${ev.examenNom} : aucune note saisie sur ${ev.apprenantsAttendus} apprenant(s).`
            : `${ev.examenNom} : ${manquantes} note(s) manquante(s) sur ${ev.apprenantsAttendus} apprenant(s).`,
        lienCorrection: `/examens/${ev.examenId}/evaluations/${ev.id}`,
      });
    }
  }

  // Prioriser les anomalies de gravité haute en tête de liste
  anomalies.sort((a, b) => {
    if (a.gravite === b.gravite) return 0;
    return a.gravite === "HAUTE" ? -1 : 1;
  });

  return anomalies;
}
