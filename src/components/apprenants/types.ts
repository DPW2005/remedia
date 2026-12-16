import type { Sexe, StatutApprenant } from "@prisma/client";
import type { ClasseSocleNom } from "@/lib/constants";

export interface TuteurDto {
  id: string;
  nom: string;
  prenom: string;
  lieuResidence: string;
  telephone: string;
  nbApprenants: number;
}

export interface ApprenantDto {
  id: string;
  nom: string;
  prenom: string;
  sexe: Sexe;
  etablissement: string;
  dateNaissanceIso: string; // YYYY-MM-DD
  dateNaissanceFr: string; // jj/mm/aaaa
  classe: ClasseSocleNom;
  specialite: string | null;
  matriculeScolaire: string | null;
  malade: boolean;
  detailsMaladie: string | null;
  lieuResidence: string;
  tuteurId: string | null;
  tuteurNomComplet: string | null;
  tuteurTelephone: string | null;
  statut: StatutApprenant;
  aBadge: boolean;
  dateEnregistrementFr: string;
  anneeScolaireId: string;
}
