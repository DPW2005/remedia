import type { Role } from "@prisma/client";

/**
 * Actions contrôlées côté serveur dans Remedia.
 * Centralisées ici conformément au cahier des charges.
 */
export type Permission =
  | "metier:lire"
  | "metier:ecrire"
  | "metier:supprimer"
  | "metier:exporter"
  | "admin:acces_onglets"
  | "admin:utilisateurs:lire"
  | "admin:utilisateurs:gerer"
  | "admin:logs:lire"
  | "admin:sauvegardes:etat"
  | "admin:sauvegardes:gerer"
  | "admin:annee_scolaire:gerer"
  | "admin:parametres:gerer"
  | "admin:sessions:gerer"
  | "admin:corbeille:lire"
  | "admin:corbeille:gerer"
  | "admin:anomalies:lire"
  | "admin:import:executer"
  | "admin:activite:lire"
  | "admin:rapports:generer";

const PERMISSIONS_PAR_ROLE: Record<Role, ReadonlySet<Permission>> = {
  UTILISATEUR: new Set<Permission>([
    "metier:lire",
    "metier:ecrire",
    "metier:supprimer",
    "metier:exporter",
  ]),
  DELEGUE: new Set<Permission>([
    "metier:lire",
    "metier:ecrire",
    "metier:supprimer",
    "metier:exporter",
    "admin:acces_onglets",
    "admin:utilisateurs:lire",
    "admin:logs:lire",
    "admin:sauvegardes:etat",
    "admin:corbeille:lire",
    "admin:anomalies:lire",
    "admin:activite:lire",
    "admin:rapports:generer",
  ]),
  ADMIN: new Set<Permission>([
    "metier:lire",
    "metier:ecrire",
    "metier:supprimer",
    "metier:exporter",
    "admin:acces_onglets",
    "admin:utilisateurs:lire",
    "admin:utilisateurs:gerer",
    "admin:logs:lire",
    "admin:sauvegardes:etat",
    "admin:sauvegardes:gerer",
    "admin:annee_scolaire:gerer",
    "admin:parametres:gerer",
    "admin:sessions:gerer",
    "admin:corbeille:lire",
    "admin:corbeille:gerer",
    "admin:anomalies:lire",
    "admin:import:executer",
    "admin:activite:lire",
    "admin:rapports:generer",
  ]),
};

export function aPermission(role: Role | undefined | null, permission: Permission): boolean {
  if (!role) return false;
  return PERMISSIONS_PAR_ROLE[role]?.has(permission) ?? false;
}

export function exigerPermission(role: Role | undefined | null, permission: Permission): void {
  if (!aPermission(role, permission)) {
    throw new Error("Accès refusé : vous n'avez pas les droits nécessaires pour cette action.");
  }
}

export function listePermissions(role: Role): Permission[] {
  return Array.from(PERMISSIONS_PAR_ROLE[role]);
}
