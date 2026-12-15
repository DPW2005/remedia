import type { ClasseSocleNom } from "@/lib/constants";

export interface DepartementDto {
  id: string;
  nom: string;
  responsableId: string | null;
  responsableNom: string | null;
  nbEnseignants: number;
  nbMatieres: number;
}

export interface EnseignantDto {
  id: string;
  nom: string;
  prenom: string;
  telephone: string;
  departementId: string;
  departementNom: string;
  nbCours: number;
}

export interface MatiereDto {
  id: string;
  nom: string;
  departementId: string;
  departementNom: string;
  classe: ClasseSocleNom;
  specialite: string | null;
  coefficient: number;
  anneeScolaireId: string;
}

export interface CreneauDto {
  id: string;
  coursPlanifieId: string;
  jourSemaine: number;
  heureDebut: string;
  heureFin: string;
  salle: string | null;
}

export interface CoursPlanifieDto {
  id: string;
  matiereId: string;
  matiereNom: string;
  classe: ClasseSocleNom;
  specialite: string | null;
  coefficient: number;
  departementNom: string;
  enseignantId: string;
  enseignantNomComplet: string;
  anneeScolaireId: string;
  creneaux: CreneauDto[];
}
