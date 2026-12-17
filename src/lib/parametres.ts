import { TypeParametre } from "@prisma/client";
import { BADGE_TEMPLATE } from "./badges/template";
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
  drive_actif: false,
  drive_client_id: "",
  drive_client_secret: "",
  drive_refresh_token: "",
  drive_compte_email: "",
  drive_folder_id: "",
  drive_folder_name: "Remedia Backups",
  drive_redirect_uri: "",
  drive_scope: "",
  badge_largeur_mm: BADGE_TEMPLATE.dimensionsDefaut.largeurMm,
  badge_hauteur_mm: BADGE_TEMPLATE.dimensionsDefaut.hauteurMm,
  badge_ecart_mm: BADGE_TEMPLATE.dimensionsDefaut.ecartMm,
  badge_reglement_texte: BADGE_TEMPLATE.textes.reglementDefaut as string,
  badge_contacts: BADGE_TEMPLATE.textes.contactsDefaut as string,
  badge_signature: BADGE_TEMPLATE.textes.signatureRectoDefaut as string,
  badge_annee_libelle: "",
  badge_couleur_3eme: BADGE_TEMPLATE.couleursNiveauxDefaut["3ème"] as string,
  badge_couleur_premiere: BADGE_TEMPLATE.couleursNiveauxDefaut.Première as string,
  badge_couleur_terminale: BADGE_TEMPLATE.couleursNiveauxDefaut.Terminale as string,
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
  drive_actif: boolean;
  drive_client_id: string;
  drive_client_secret: string;
  drive_refresh_token: string;
  drive_compte_email: string;
  drive_folder_id: string;
  drive_folder_name: string;
  drive_redirect_uri: string;
  drive_scope: string;
  badge_largeur_mm: number;
  badge_hauteur_mm: number;
  badge_ecart_mm: number;
  badge_reglement_texte: string;
  badge_contacts: string;
  badge_signature: string;
  badge_annee_libelle: string;
  badge_couleur_3eme: string;
  badge_couleur_premiere: string;
  badge_couleur_terminale: string;
}

/**
 * Sous-ensemble sûr des paramètres destiné aux composants clients (aucun secret OAuth exposé).
 */
export type ParametresClient = Omit<
  ParametresApplication,
  "drive_client_secret" | "drive_refresh_token"
> & {
  drive_client_secret_configure: boolean;
  drive_lie: boolean;
};

export function masquerParametresPourClient(
  parametres: ParametresApplication,
): ParametresClient {
  const {
    drive_client_secret: secret,
    drive_refresh_token: refreshToken,
    ...rest
  } = parametres;
  return {
    ...rest,
    drive_client_secret_configure: Boolean(secret.trim()),
    drive_lie: Boolean(refreshToken.trim()),
  };
}

export function serialiserParametre(valeur: unknown): { valeur: string; type: TypeParametre } {
  if (typeof valeur === "number") return { valeur: String(valeur), type: TypeParametre.NUMBER };
  if (typeof valeur === "boolean") return { valeur: String(valeur), type: TypeParametre.BOOLEAN };
  if (typeof valeur === "string") return { valeur, type: TypeParametre.STRING };
  return { valeur: JSON.stringify(valeur), type: TypeParametre.JSON };
}

export function lireDriveDefaultsEnv(
  env: Record<string, string | undefined> = process.env,
) {
  const str = (key: string, fallback: string) => {
    const v = env[key]?.trim();
    return v && v.length > 0 ? v : fallback;
  };
  const actifRaw = env.GOOGLE_DRIVE_ACTIF?.trim().toLowerCase();
  const refresh = str("GOOGLE_DRIVE_REFRESH_TOKEN", PARAMETRES_DEFAUT.drive_refresh_token);
  const actif =
    actifRaw === "true"
      ? true
      : actifRaw === "false"
        ? false
        : Boolean(refresh) || PARAMETRES_DEFAUT.drive_actif;

  return {
    drive_actif: actif,
    drive_client_id: str("GOOGLE_DRIVE_CLIENT_ID", PARAMETRES_DEFAUT.drive_client_id),
    drive_client_secret: str("GOOGLE_DRIVE_CLIENT_SECRET", PARAMETRES_DEFAUT.drive_client_secret),
    drive_refresh_token: refresh,
    drive_compte_email: str("GOOGLE_DRIVE_COMPTE_EMAIL", PARAMETRES_DEFAUT.drive_compte_email),
    drive_folder_id: str("GOOGLE_DRIVE_FOLDER_ID", PARAMETRES_DEFAUT.drive_folder_id),
    drive_folder_name: str("GOOGLE_DRIVE_FOLDER_NAME", PARAMETRES_DEFAUT.drive_folder_name),
    drive_redirect_uri: str("GOOGLE_DRIVE_REDIRECT_URI", PARAMETRES_DEFAUT.drive_redirect_uri),
    drive_scope: str("GOOGLE_DRIVE_SCOPE", PARAMETRES_DEFAUT.drive_scope),
  };
}

export async function getParametres(): Promise<ParametresApplication> {
  const lignes = await prisma.parametre.findMany();
  const carte = new Map(lignes.map((l) => [l.cle, l]));
  const driveEnv = lireDriveDefaultsEnv();

  const lireNombre = (cle: CleParametre, fallback: number): number => {
    const row = carte.get(cle);
    if (!row) return fallback;
    const n = Number(row.valeur);
    return Number.isFinite(n) ? n : fallback;
  };

  const lireBooleen = (cle: CleParametre, fallback: boolean): boolean => {
    const row = carte.get(cle);
    if (!row) return fallback;
    return row.valeur === "true";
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
    drive_actif: lireBooleen("drive_actif", driveEnv.drive_actif),
    drive_client_id: lireChaine("drive_client_id", driveEnv.drive_client_id),
    drive_client_secret: lireChaine("drive_client_secret", driveEnv.drive_client_secret),
    drive_refresh_token: lireChaine("drive_refresh_token", driveEnv.drive_refresh_token),
    drive_compte_email: lireChaine("drive_compte_email", driveEnv.drive_compte_email),
    drive_folder_id: lireChaine("drive_folder_id", driveEnv.drive_folder_id),
    drive_folder_name: lireChaine("drive_folder_name", driveEnv.drive_folder_name),
    drive_redirect_uri: lireChaine("drive_redirect_uri", driveEnv.drive_redirect_uri),
    drive_scope: lireChaine("drive_scope", driveEnv.drive_scope),
    badge_largeur_mm: lireNombre("badge_largeur_mm", PARAMETRES_DEFAUT.badge_largeur_mm),
    badge_hauteur_mm: lireNombre("badge_hauteur_mm", PARAMETRES_DEFAUT.badge_hauteur_mm),
    badge_ecart_mm: lireNombre("badge_ecart_mm", PARAMETRES_DEFAUT.badge_ecart_mm),
    badge_reglement_texte: lireChaine(
      "badge_reglement_texte",
      PARAMETRES_DEFAUT.badge_reglement_texte,
    ),
    badge_contacts: lireChaine("badge_contacts", PARAMETRES_DEFAUT.badge_contacts),
    badge_signature: lireChaine("badge_signature", PARAMETRES_DEFAUT.badge_signature),
    badge_annee_libelle: lireChaine(
      "badge_annee_libelle",
      PARAMETRES_DEFAUT.badge_annee_libelle,
    ),
    badge_couleur_3eme: lireChaine(
      "badge_couleur_3eme",
      PARAMETRES_DEFAUT.badge_couleur_3eme,
    ),
    badge_couleur_premiere: lireChaine(
      "badge_couleur_premiere",
      PARAMETRES_DEFAUT.badge_couleur_premiere,
    ),
    badge_couleur_terminale: lireChaine(
      "badge_couleur_terminale",
      PARAMETRES_DEFAUT.badge_couleur_terminale,
    ),
  };
}
