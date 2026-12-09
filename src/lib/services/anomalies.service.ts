import { getClassesApprenantsPourCours, getClassesSuiviesParApprenant, type ClasseNom } from "@/lib/constants";

export type TypeAnomalie =
  | "SEANCE_SANS_APPEL"
  | "APPRENANT_SANS_TUTEUR"
  | "DOUBLON_APPRENANT"
  | "EVALUATION_INCOMPLETE"
  | "ENSEIGNANT_SANS_CRENEAU"
  | "COURS_SANS_CRENEAU"
  | "CLASSE_SANS_COURS"
  | "MALADE_SANS_DETAILS";

export type GraviteAnomalie = "HAUTE" | "MOYENNE";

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
  }>;
  apprenants: Array<{
    id: string;
    nom: string;
    prenom: string;
    dateNaissanceIso: string;
    matriculeScolaire: string | null;
    classe: ClasseNom;
    statutActif: boolean;
    tuteurActifPresent: boolean;
    malade: boolean;
    detailsMaladie: string | null;
  }>;
  enseignants: Array<{
    id: string;
    nom: string;
    prenom: string;
    nbCreneauxActifs: number;
  }>;
  cours: Array<{
    id: string;
    matiereNom: string;
    classe: ClasseNom;
    enseignantNomComplet: string;
    nbCreneauxActifs: number;
  }>;
  evaluations: Array<{
    id: string;
    examenId: string;
    examenNom: string;
    matiereNom: string;
    classe: ClasseNom;
    apprenantsAttendus: number;
    notesSaisies: number;
  }>;
}

/**
 * Détecte de manière déterministe l'ensemble des anomalies métier sur une année scolaire.
 */
export function detecterAnomalies(donnees: DonneesDetectionAnomalies): AnomalieDetectee[] {
  const anomalies: AnomalieDetectee[] = [];

  // 1. Séances passées sans appel enregistré
  for (const s of donnees.seancesPasseesSansAppel) {
    if (s.dateIso < donnees.aujourdHuiIso) {
      anomalies.push({
        id: `seance-${s.id}`,
        type: "SEANCE_SANS_APPEL",
        gravite: "HAUTE",
        titre: `Séance sans appel : ${s.matiereNom} (${s.classe})`,
        description: `La séance du ${s.dateFr} à ${s.heureDebut} est passée mais aucun appel n'a été saisi.`,
        lienCorrection: `/appel/${s.id}`,
      });
    }
  }

  // 2. Apprenants sans tuteur & 7. Apprenants malades sans détails
  for (const a of donnees.apprenants) {
    if (!a.tuteurActifPresent) {
      anomalies.push({
        id: `tuteur-${a.id}`,
        type: "APPRENANT_SANS_TUTEUR",
        gravite: "MOYENNE",
        titre: `Apprenant sans tuteur : ${a.nom} ${a.prenom}`,
        description: `La fiche ${a.id} (${a.classe}) n'a pas de tuteur actif rattaché.`,
        lienCorrection: `/apprenants/${a.id}`,
      });
    }

    if (a.malade && (!a.detailsMaladie || a.detailsMaladie.trim().length === 0)) {
      anomalies.push({
        id: `maladie-${a.id}`,
        type: "MALADE_SANS_DETAILS",
        gravite: "HAUTE",
        titre: `Détails médicaux manquants : ${a.nom} ${a.prenom}`,
        description: `La fiche ${a.id} signale une maladie sans aucun détail médical.`,
        lienCorrection: `/apprenants/${a.id}`,
      });
    }
  }

  // 3. Doublons possibles (même nom complet + date de naissance, ou même matricule)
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

  // 4. Évaluations dont toutes les notes ne sont pas saisies
  for (const ev of donnees.evaluations) {
    if (ev.apprenantsAttendus > 0 && ev.notesSaisies < ev.apprenantsAttendus) {
      const manquantes = ev.apprenantsAttendus - ev.notesSaisies;
      anomalies.push({
        id: `eval-${ev.id}`,
        type: "EVALUATION_INCOMPLETE",
        gravite: "MOYENNE",
        titre: `Notes incomplètes : ${ev.matiereNom} (${ev.classe})`,
        description: `${ev.examenNom} : ${manquantes} note(s) manquante(s) sur ${ev.apprenantsAttendus} apprenant(s).`,
        lienCorrection: `/examens/${ev.examenId}/evaluations/${ev.id}`,
      });
    }
  }

  // 5. Enseignants ou cours sans créneau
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
      anomalies.push({
        id: `cours-${c.id}`,
        type: "COURS_SANS_CRENEAU",
        gravite: "MOYENNE",
        titre: `Cours sans créneau : ${c.matiereNom} (${c.classe})`,
        description: `Le cours assuré par ${c.enseignantNomComplet} n'a aucun créneau horaire.`,
        lienCorrection: "/cours?onglet=cours",
      });
    }
  }

  // 6. Apprenants actifs dans une classe sans cours planifié
  const classesCouvertes = new Set<ClasseNom>();
  for (const c of donnees.cours) {
    for (const cl of getClassesApprenantsPourCours(c.classe)) {
      classesCouvertes.add(cl);
    }
  }

  const classesActivesSansCours = new Map<ClasseNom, { count: number; premierId: string }>();
  for (const a of donnees.apprenants) {
    if (!a.statutActif) continue;
    const suivies = getClassesSuiviesParApprenant(a.classe);
    const aUnCours = suivies.some((cl) => classesCouvertes.has(cl));
    if (!aUnCours) {
      const cur = classesActivesSansCours.get(a.classe) ?? {
        count: 0,
        premierId: a.id,
      };
      cur.count += 1;
      classesActivesSansCours.set(a.classe, cur);
    }
  }

  for (const [classe, info] of classesActivesSansCours.entries()) {
    anomalies.push({
      id: `classe-sans-cours-${classe}`,
      type: "CLASSE_SANS_COURS",
      gravite: "HAUTE",
      titre: `Classe sans cours : ${classe}`,
      description: `${info.count} apprenant(s) actif(s) inscrit(s) en ${classe}, mais aucun cours n'est planifié pour cette classe.`,
      lienCorrection: "/cours?onglet=cours",
    });
  }

  return anomalies;
}
