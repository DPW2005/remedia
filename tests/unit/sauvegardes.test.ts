import { describe, expect, it } from "vitest";
import {
  lireDriveDefaultsEnv,
  masquerParametresPourClient,
  PARAMETRES_DEFAUT,
} from "@/lib/parametres";
import {
  aAccesCompletDrive,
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
    expect(url.searchParams.get("scope")).toContain("https://www.googleapis.com/auth/drive");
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

  it("distingue l'ancien scope drive.file de l'accès complet drive", () => {
    expect(aAccesCompletDrive("https://www.googleapis.com/auth/drive.file")).toBe(false);
    expect(aAccesCompletDrive("https://www.googleapis.com/auth/drive")).toBe(true);
    expect(
      aAccesCompletDrive(
        "https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/drive",
      ),
    ).toBe(true);
    expect(aAccesCompletDrive("")).toBe(false);
  });

  it("lit les variables GOOGLE_DRIVE_* depuis .env par défaut", () => {
    const res = lireDriveDefaultsEnv({
      GOOGLE_DRIVE_CLIENT_ID: "cid-env",
      GOOGLE_DRIVE_CLIENT_SECRET: "csec-env",
      GOOGLE_DRIVE_REFRESH_TOKEN: "rt-env",
      GOOGLE_DRIVE_COMPTE_EMAIL: "backup@creck.cm",
      GOOGLE_DRIVE_FOLDER_NAME: "Mes Backups",
      GOOGLE_DRIVE_FOLDER_ID: "folder-123",
      GOOGLE_DRIVE_REDIRECT_URI: "http://localhost:3000/api/admin/drive/callback",
      GOOGLE_DRIVE_SCOPE: "https://www.googleapis.com/auth/drive",
    });

    expect(res).toEqual({
      drive_actif: true,
      drive_client_id: "cid-env",
      drive_client_secret: "csec-env",
      drive_refresh_token: "rt-env",
      drive_compte_email: "backup@creck.cm",
      drive_folder_name: "Mes Backups",
      drive_folder_id: "folder-123",
      drive_redirect_uri: "http://localhost:3000/api/admin/drive/callback",
      drive_scope: "https://www.googleapis.com/auth/drive",
    });
  });
});
