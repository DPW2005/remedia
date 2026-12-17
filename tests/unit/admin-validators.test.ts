import { describe, expect, it } from "vitest";
import { Role } from "@prisma/client";
import { resumerUserAgent } from "@/lib/services/maintenance.service";
import {
  creerUtilisateurSchema,
  parametresGenerauxSchema,
} from "@/lib/validators/admin";

describe("validation administration et utilitaires de sécurité", () => {
  it("valide la création d'utilisateur et rejette un identifiant invalide", () => {
    const ok = creerUtilisateurSchema.safeParse({
      nom: "ATEBA",
      prenom: "Jean",
      identifiant: "j.ateba",
      role: Role.DELEGUE,
      motDePasseInitial: "Secret123",
    });
    expect(ok.success).toBe(true);

    const mauvaisId = creerUtilisateurSchema.safeParse({
      nom: "ATEBA",
      prenom: "Jean",
      identifiant: "jean ateba!",
      role: Role.UTILISATEUR,
      motDePasseInitial: "Secret123",
    });
    expect(mauvaisId.success).toBe(false);
  });

  it("valide les paramètres généraux et restreint logs_lignes_defaut à 100 ou 200", () => {
    const ok = parametresGenerauxSchema.safeParse({
      seuil_admission: 10,
      jours_cours: [1, 2, 3, 4, 5, 6],
      nom_commission: "CCRN",
      nom_organisation: "CRECK",
      conservation_logs_jours: 180,
      conservation_corbeille_jours: 30,
      logs_lignes_defaut: 100,
      max_echecs_connexion: 5,
      duree_verrouillage_minutes: 15,
      delai_revocation_session_minutes: 120,
      delai_retard_appel_heures: 24,
    });
    expect(ok.success).toBe(true);

    const invalideLignes = parametresGenerauxSchema.safeParse({
      seuil_admission: 10,
      jours_cours: [1],
      nom_commission: "CCRN",
      nom_organisation: "CRECK",
      conservation_logs_jours: 180,
      conservation_corbeille_jours: 30,
      logs_lignes_defaut: 50,
      max_echecs_connexion: 5,
      duree_verrouillage_minutes: 15,
      delai_revocation_session_minutes: 120,
      delai_retard_appel_heures: 24,
    });
    expect(invalideLignes.success).toBe(false);

    const invalideSessionDelai = parametresGenerauxSchema.safeParse({
      seuil_admission: 10,
      jours_cours: [1],
      nom_commission: "CCRN",
      nom_organisation: "CRECK",
      conservation_logs_jours: 180,
      conservation_corbeille_jours: 30,
      logs_lignes_defaut: 100,
      max_echecs_connexion: 5,
      duree_verrouillage_minutes: 15,
      delai_revocation_session_minutes: 2,
      delai_retard_appel_heures: 24,
    });
    expect(invalideSessionDelai.success).toBe(false);

    const invalideDriveRedirect = parametresGenerauxSchema.safeParse({
      seuil_admission: 10,
      jours_cours: [1],
      nom_commission: "CCRN",
      nom_organisation: "CRECK",
      conservation_logs_jours: 180,
      conservation_corbeille_jours: 30,
      logs_lignes_defaut: 100,
      max_echecs_connexion: 5,
      duree_verrouillage_minutes: 15,
      delai_revocation_session_minutes: 120,
      delai_retard_appel_heures: 24,
      drive_redirect_uri: "ftp://invalid-uri",
    });
    expect(invalideDriveRedirect.success).toBe(false);
  });

  it("résume proprement un User-Agent", () => {
    expect(
      resumerUserAgent(
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130.0.0.0",
      ),
    ).toBe("Chrome · Windows");
    expect(
      resumerUserAgent(
        "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/129.0 Mobile",
      ),
    ).toBe("Chrome · Android");
    expect(resumerUserAgent(null)).toBe("Appareil inconnu");
  });
});
