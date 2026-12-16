import { TypeParametre } from "@prisma/client";
import { APP_IDENTITY, JOURS_COURS_DEFAUT } from "./constants";
import { prisma } from "./prisma";

export const PARAMETRES_DEFAUT = {
  seuil_admission: 10,
  jours_cours: [...JOURS_COURS_DEFAUT] as number[],
  nom_commission: APP_IDENTITY.commissionDefaut as string,
  nom_organisation: APP_IDENTITY.organisationDefaut as string,
  conservation_logs_jours: 180,
  conservation_corbeille_jours: 30,
  logs_lignes_defaut: 100,
  max_echecs_connexion: 5,
  duree_verrouillage_minutes: 15,
  delai_revocation_session_minutes: 120,
  delai_retard_appel_heures: 24,
} as const;

export type CleParametre = keyof typeof PARAMETRES_DEFAUT;

export interface ParametresApplication {
  seuil_admission: number;
  jours_cours: number[];
  nom_commission: string;
  nom_organisation: string;
  conservation_logs_jours: number;
  conservation_corbeille_jours: number;
  logs_lignes_defaut: number;
  max_echecs_connexion: number;
  duree_verrouillage_minutes: number;
  delai_revocation_session_minutes: number;
  delai_retard_appel_heures: number;
}

export function serialiserParametre(valeur: unknown): { valeur: string; type: TypeParametre } {
  if (typeof valeur === "number") return { valeur: String(valeur), type: TypeParametre.NUMBER };
  if (typeof valeur === "boolean") return { valeur: String(valeur), type: TypeParametre.BOOLEAN };
  if (typeof valeur === "string") return { valeur, type: TypeParametre.STRING };
  return { valeur: JSON.stringify(valeur), type: TypeParametre.JSON };
}

export async function getParametres(): Promise<ParametresApplication> {
  const lignes = await prisma.parametre.findMany();
  const carte = new Map(lignes.map((l) => [l.cle, l]));

  const lireNombre = (cle: CleParametre, fallback: number): number => {
    const row = carte.get(cle);
    if (!row) return fallback;
    const n = Number(row.valeur);
    return Number.isFinite(n) ? n : fallback;
  };

  const lireChaine = (cle: CleParametre, fallback: string): string => {
    return carte.get(cle)?.valeur ?? fallback;
  };

  const lireTableau = <T>(cle: CleParametre, fallback: T[]): T[] => {
    const row = carte.get(cle);
    if (!row) return fallback;
    try {
      const parsed = JSON.parse(row.valeur);
      return Array.isArray(parsed) ? (parsed as T[]) : fallback;
    } catch {
      return fallback;
    }
  };

  return {
    seuil_admission: lireNombre("seuil_admission", PARAMETRES_DEFAUT.seuil_admission),
    jours_cours: lireTableau<number>("jours_cours", PARAMETRES_DEFAUT.jours_cours),
    nom_commission: lireChaine("nom_commission", PARAMETRES_DEFAUT.nom_commission),
    nom_organisation: lireChaine("nom_organisation", PARAMETRES_DEFAUT.nom_organisation),
    conservation_logs_jours: lireNombre("conservation_logs_jours", PARAMETRES_DEFAUT.conservation_logs_jours),
    conservation_corbeille_jours: lireNombre("conservation_corbeille_jours", PARAMETRES_DEFAUT.conservation_corbeille_jours),
    logs_lignes_defaut: lireNombre("logs_lignes_defaut", PARAMETRES_DEFAUT.logs_lignes_defaut),
    max_echecs_connexion: lireNombre("max_echecs_connexion", PARAMETRES_DEFAUT.max_echecs_connexion),
    duree_verrouillage_minutes: lireNombre("duree_verrouillage_minutes", PARAMETRES_DEFAUT.duree_verrouillage_minutes),
    delai_revocation_session_minutes: lireNombre(
      "delai_revocation_session_minutes",
      PARAMETRES_DEFAUT.delai_revocation_session_minutes,
    ),
    delai_retard_appel_heures: lireNombre("delai_retard_appel_heures", PARAMETRES_DEFAUT.delai_retard_appel_heures),
  };
}
