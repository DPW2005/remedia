import { describe, expect, it } from "vitest";
import { masquerParametresPourClient, PARAMETRES_DEFAUT } from "@/lib/parametres";
import {
  construireUrlAutorisationDrive,
  extraireIdDossierDrive,
} from "@/lib/services/google-drive.service";
import { genererNomFichierSauvegarde } from "@/lib/services/sauvegardes.service";

describe("format des fichiers de sauvegarde et liaison Google Drive", () => {
  it("génère un nom conforme au format remedia_AAAA-MM-JJ_HHMM.dump (Africa/Douala)", () => {
    const d = new Date("2026-12-11T14:30:00Z"); // 15:30 Africa/Douala
    expect(genererNomFichierSauvegarde(d)).toBe("remedia_2026-12-11_1530.dump");
  });

  it("extrait l'ID de dossier Google Drive depuis une URL ou un ID brut", () => {
    expect(extraireIdDossierDrive("1AbCdEfGhIjK_123")).toBe("1AbCdEfGhIjK_123");
    expect(
      extraireIdDossierDrive("https://drive.google.com/drive/folders/1AbCdEfGhIjK_123?usp=sharing"),
    ).toBe("1AbCdEfGhIjK_123");
    expect(
      extraireIdDossierDrive("https://drive.google.com/open?id=1ZyXwVuTsR_987"),
    ).toBe("1ZyXwVuTsR_987");
    expect(extraireIdDossierDrive("   ")).toBe("");
  });

  it("construit l'URL OAuth Google avec accès hors ligne et prompt consent", () => {
    const url = new URL(
      construireUrlAutorisationDrive({
        clientId: "cid-123.apps.googleusercontent.com",
        redirectUri: "http://localhost:3000/api/admin/drive/callback",
        state: "state-abc",
      }),
    );
    expect(url.searchParams.get("client_id")).toBe("cid-123.apps.googleusercontent.com");
    expect(url.searchParams.get("redirect_uri")).toBe(
      "http://localhost:3000/api/admin/drive/callback",
    );
    expect(url.searchParams.get("access_type")).toBe("offline");
    expect(url.searchParams.get("prompt")).toBe("consent");
    expect(url.searchParams.get("state")).toBe("state-abc");
    expect(url.searchParams.get("scope")).toContain("drive.file");
  });

  it("masque les secrets OAuth Drive avant envoi au client", () => {
    const safe = masquerParametresPourClient({
      ...PARAMETRES_DEFAUT,
      jours_cours: [...PARAMETRES_DEFAUT.jours_cours],
      drive_client_id: "cid-123",
      drive_client_secret: "secret-top-confidentiel",
      drive_refresh_token: "refresh-top-confidentiel",
      drive_compte_email: "admin@creck.cm",
    });

    expect(safe.drive_client_secret_configure).toBe(true);
    expect(safe.drive_lie).toBe(true);
    expect(safe.drive_compte_email).toBe("admin@creck.cm");
    expect("drive_client_secret" in safe).toBe(false);
    expect("drive_refresh_token" in safe).toBe(false);
  });
});
