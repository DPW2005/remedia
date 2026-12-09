import type { Sexe, StatutApprenant } from "@prisma/client";
import type { ClasseNom } from "@/lib/constants";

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
  classe: ClasseNom;
  matriculeScolaire: string | null;
  malade: boolean;
  detailsMaladie: string | null;
  lieuResidence: string;
  tuteurId: string | null;
  tuteurNomComplet: string | null;
  tuteurTelephone: string | null;
  statut: StatutApprenant;
  dateEnregistrementFr: string;
  anneeScolaireId: string;
}
