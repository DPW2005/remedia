import { describe, expect, it } from "vitest";
import { Role } from "@prisma/client";
import { aPermission, exigerPermission } from "@/lib/permissions";
import { nettoyerMessageLog } from "@/lib/audit";
import {
  extraireAnneeCodeApprenant,
  formaterCodeApprenant,
} from "@/lib/id-generator";

describe("matrice de permissions Remedia", () => {
  it("autorise les opérations métier à UTILISATEUR mais bloque l'administration", () => {
    expect(aPermission(Role.UTILISATEUR, "metier:lire")).toBe(true);
    expect(aPermission(Role.UTILISATEUR, "metier:ecrire")).toBe(true);
    expect(aPermission(Role.UTILISATEUR, "metier:supprimer")).toBe(true);
    expect(aPermission(Role.UTILISATEUR, "metier:exporter")).toBe(true);
    expect(aPermission(Role.UTILISATEUR, "admin:acces_onglets")).toBe(false);
    expect(aPermission(Role.UTILISATEUR, "admin:logs:lire")).toBe(false);
    expect(() => exigerPermission(Role.UTILISATEUR, "admin:parametres:gerer")).toThrow();
  });

  it("donne au DELEGUE la lecture admin et les rapports, sans écriture admin", () => {
    expect(aPermission(Role.DELEGUE, "admin:acces_onglets")).toBe(true);
    expect(aPermission(Role.DELEGUE, "admin:utilisateurs:lire")).toBe(true);
    expect(aPermission(Role.DELEGUE, "admin:logs:lire")).toBe(true);
    expect(aPermission(Role.DELEGUE, "admin:sauvegardes:etat")).toBe(true);
    expect(aPermission(Role.DELEGUE, "admin:corbeille:lire")).toBe(true);
    expect(aPermission(Role.DELEGUE, "admin:anomalies:lire")).toBe(true);
    expect(aPermission(Role.DELEGUE, "admin:activite:lire")).toBe(true);
    expect(aPermission(Role.DELEGUE, "admin:rapports:generer")).toBe(true);

    expect(aPermission(Role.DELEGUE, "admin:utilisateurs:gerer")).toBe(false);
    expect(aPermission(Role.DELEGUE, "admin:corbeille:gerer")).toBe(false);
    expect(aPermission(Role.DELEGUE, "admin:parametres:gerer")).toBe(false);
    expect(aPermission(Role.DELEGUE, "admin:import:executer")).toBe(false);
  });

  it("accorde tous les droits à ADMIN", () => {
    expect(aPermission(Role.ADMIN, "admin:utilisateurs:gerer")).toBe(true);
    expect(aPermission(Role.ADMIN, "admin:corbeille:gerer")).toBe(true);
    expect(aPermission(Role.ADMIN, "admin:parametres:gerer")).toBe(true);
    expect(aPermission(Role.ADMIN, "admin:sauvegardes:gerer")).toBe(true);
    expect(aPermission(Role.ADMIN, "admin:import:executer")).toBe(true);
  });
});

describe("audit et identifiants structurés", () => {
  it("masque les données sensibles éventuelles dans les messages de log", () => {
    const brut = "Connexion password=monsecret detailsMaladie=Asthme sévère";
    const nettoye = nettoyerMessageLog(brut);
    expect(nettoye).not.toContain("monsecret");
    expect(nettoye).not.toContain("Asthme");
  });

  it("formate correctement les codes apprenants structurés", () => {
    expect(formaterCodeApprenant(2027, 1)).toBe("REM-2027-0001");
    expect(formaterCodeApprenant(2027, 123)).toBe("REM-2027-0123");
  });

  it("extrait la deuxième année de l'année scolaire active pour les matricules", () => {
    expect(
      extraireAnneeCodeApprenant({
        libelle: "2026-2027",
        dateDebut: new Date("2026-09-07T00:00:00Z"),
        dateFin: new Date("2027-06-30T00:00:00Z"),
      }),
    ).toBe(2027);
    expect(
      extraireAnneeCodeApprenant({
        libelle: "2027-2028",
        dateDebut: new Date("2027-09-06T00:00:00Z"),
        dateFin: new Date("2028-06-30T00:00:00Z"),
      }),
    ).toBe(2028);
    expect(
      extraireAnneeCodeApprenant({
        libelle: "Session Spéciale",
        dateDebut: new Date("2027-01-10T00:00:00Z"),
        dateFin: new Date("2027-12-20T00:00:00Z"),
      }),
    ).toBe(2027);
  });
});
