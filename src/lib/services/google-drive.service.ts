import fs from "node:fs";
import { serialiserParametre } from "@/lib/parametres";
import { prisma } from "@/lib/prisma";

const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_DRIVE_API_URL = "https://www.googleapis.com/drive/v3";
const GOOGLE_DRIVE_UPLOAD_URL = "https://www.googleapis.com/upload/drive/v3/files";

export const GOOGLE_DRIVE_SCOPES = [
  "https://www.googleapis.com/auth/drive",
] as const;

/**
 * Extrait un ID de dossier Google Drive depuis une URL complète ou un identifiant brut.
 */
export function extraireIdDossierDrive(valeur: string | null | undefined): string {
  const brut = (valeur ?? "").trim();
  if (!brut) return "";
  const match = brut.match(/\/folders\/([a-zA-Z0-9_-]+)/);
  if (match?.[1]) return match[1];
  const matchId = brut.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (matchId?.[1]) return matchId[1];
  return brut;
}

/**
 * Construit l'URL de consentement OAuth 2.0 Google pour autoriser l'accès Drive hors ligne.
 */
export function construireUrlAutorisationDrive(params: {
  clientId: string;
  redirectUri: string;
  state: string;
}): string {
  const url = new URL(GOOGLE_AUTH_URL);
  url.searchParams.set("client_id", params.clientId.trim());
  url.searchParams.set("redirect_uri", params.redirectUri.trim());
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", GOOGLE_DRIVE_SCOPES.join(" "));
  url.searchParams.set("access_type", "offline");
  url.searchParams.set("prompt", "consent");
  url.searchParams.set("include_granted_scopes", "true");
  url.searchParams.set("state", params.state);
  return url.toString();
}

async function enregistrerParametreDb(cle: string, valeur: string | boolean) {
  const ser = serialiserParametre(valeur);
  await prisma.parametre.upsert({
    where: { cle },
    update: { valeur: ser.valeur, type: ser.type },
    create: { cle, valeur: ser.valeur, type: ser.type },
  });
}

function echapperRequeteDrive(val: string): string {
  return val.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}

export async function echangerCodeContreTokensDrive(params: {
  code: string;
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}): Promise<{ accessToken: string; refreshToken: string | null; scope: string | null }> {
  const body = new URLSearchParams({
    code: params.code,
    client_id: params.clientId.trim(),
    client_secret: params.clientSecret.trim(),
    redirect_uri: params.redirectUri.trim(),
    grant_type: "authorization_code",
  });

  const resp = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
    signal: AbortSignal.timeout(15_000),
  });

  const data = (await resp.json().catch(() => null)) as {
    access_token?: string;
    refresh_token?: string;
    scope?: string;
    error?: string;
    error_description?: string;
  } | null;

  if (!resp.ok || !data?.access_token) {
    throw new Error(
      data?.error_description || data?.error || `Erreur OAuth Google (${resp.status}).`,
    );
  }

  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token ?? null,
    scope: data.scope ?? null,
  };
}

export async function rafraichirAccessTokenDrive(params: {
  clientId: string;
  clientSecret: string;
  refreshToken: string;
}): Promise<string> {
  const body = new URLSearchParams({
    client_id: params.clientId.trim(),
    client_secret: params.clientSecret.trim(),
    refresh_token: params.refreshToken.trim(),
    grant_type: "refresh_token",
  });

  const resp = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
    signal: AbortSignal.timeout(15_000),
  });

  const data = (await resp.json().catch(() => null)) as {
    access_token?: string;
    error?: string;
    error_description?: string;
  } | null;

  if (!resp.ok || !data?.access_token) {
    throw new Error(
      data?.error_description ||
        data?.error ||
        `Impossible de rafraîchir le jeton Google Drive (${resp.status}).`,
    );
  }

  return data.access_token;
}

export async function lireScopesTokenDrive(accessToken: string): Promise<string | null> {
  try {
    const resp = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(accessToken)}`,
      { signal: AbortSignal.timeout(10_000) },
    );
    if (!resp.ok) return null;
    const data = (await resp.json().catch(() => null)) as { scope?: string } | null;
    return data?.scope ?? null;
  } catch {
    return null;
  }
}

export function aAccesCompletDrive(scope: string | null | undefined): boolean {
  if (!scope) return false;
  return scope.split(/\s+/).includes("https://www.googleapis.com/auth/drive");
}

export async function lireProfilCompteDrive(accessToken: string): Promise<{
  email: string;
  displayName: string;
}> {
  const resp = await fetch(
    `${GOOGLE_DRIVE_API_URL}/about?fields=user(emailAddress,displayName)`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(15_000),
    },
  );
  const data = (await resp.json().catch(() => null)) as {
    user?: { emailAddress?: string; displayName?: string };
    error?: { message?: string };
  } | null;

  if (!resp.ok || !data?.user?.emailAddress) {
    throw new Error(
      data?.error?.message || `Impossible de vérifier le compte Google Drive (${resp.status}).`,
    );
  }

  return {
    email: data.user.emailAddress,
    displayName: data.user.displayName ?? data.user.emailAddress,
  };
}

/**
 * Trouve ou crée le dossier cible dans Google Drive, et retourne son ID + nom.
 */
export async function assurerDossierDrive(params: {
  accessToken: string;
  folderId?: string | null;
  folderName?: string | null;
}): Promise<{ id: string; name: string } | null> {
  const idExistant = extraireIdDossierDrive(params.folderId);
  if (idExistant) {
    const resp = await fetch(
      `${GOOGLE_DRIVE_API_URL}/files/${encodeURIComponent(idExistant)}?fields=id,name,trashed,mimeType&supportsAllDrives=true`,
      {
        headers: { Authorization: `Bearer ${params.accessToken}` },
        signal: AbortSignal.timeout(15_000),
      },
    );
    const data = (await resp.json().catch(() => null)) as {
      id?: string;
      name?: string;
      trashed?: boolean;
      mimeType?: string;
      error?: { message?: string };
    } | null;

    if (!resp.ok || !data?.id || data.trashed) {
      if (resp.status === 404 || data?.trashed) {
        const scopes = await lireScopesTokenDrive(params.accessToken);
        if (scopes && !aAccesCompletDrive(scopes)) {
          throw new Error(
            `Autorisation Google Drive insuffisante (ancien jeton « drive.file ») : le dossier existant « ${idExistant} » n'est pas accessible. Cliquez sur « Mettre à jour l'autorisation » (ou « Changer de compte ») dans Sauvegardes, ou videz l'ID de dossier dans Paramètres pour laisser Remedia créer « Remedia Backups ».`,
          );
        }
        throw new Error(
          `Dossier Google Drive « ${idExistant} » introuvable ou inaccessible (${data?.error?.message ?? resp.status}). Vérifiez qu'il appartient bien au compte Google lié ou videz l'ID de dossier dans Paramètres.`,
        );
      }
      throw new Error(
        data?.error?.message ||
          `Dossier Google Drive « ${idExistant} » inaccessible (${resp.status}).`,
      );
    }
    if (data.mimeType && data.mimeType !== "application/vnd.google-apps.folder") {
      throw new Error(`L'identifiant « ${idExistant} » ne correspond pas à un dossier Drive.`);
    }
    return { id: data.id, name: data.name ?? "Dossier cible" };
  }

  const nomDossier = (params.folderName ?? "").trim();
  if (!nomDossier) return null;

  const query = `name = '${echapperRequeteDrive(nomDossier)}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`;
  const searchUrl = new URL(`${GOOGLE_DRIVE_API_URL}/files`);
  searchUrl.searchParams.set("q", query);
  searchUrl.searchParams.set("fields", "files(id,name)");
  searchUrl.searchParams.set("pageSize", "1");
  searchUrl.searchParams.set("supportsAllDrives", "true");
  searchUrl.searchParams.set("includeItemsFromAllDrives", "true");

  const searchResp = await fetch(searchUrl.toString(), {
    headers: { Authorization: `Bearer ${params.accessToken}` },
    signal: AbortSignal.timeout(15_000),
  });
  const searchData = (await searchResp.json().catch(() => null)) as {
    files?: Array<{ id: string; name: string }>;
  } | null;

  const trouve = searchResp.ok ? searchData?.files?.[0] : undefined;
  if (trouve) {
    await enregistrerParametreDb("drive_folder_id", trouve.id);
    return trouve;
  }

  const createResp = await fetch(`${GOOGLE_DRIVE_API_URL}/files?fields=id,name`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${params.accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      name: nomDossier,
      mimeType: "application/vnd.google-apps.folder",
    }),
    signal: AbortSignal.timeout(15_000),
  });
  const createData = (await createResp.json().catch(() => null)) as {
    id?: string;
    name?: string;
    error?: { message?: string };
  } | null;

  if (!createResp.ok || !createData?.id) {
    throw new Error(
      createData?.error?.message ||
        `Impossible de créer le dossier « ${nomDossier} » sur Google Drive.`,
    );
  }

  await enregistrerParametreDb("drive_folder_id", createData.id);
  return { id: createData.id, name: createData.name ?? nomDossier };
}

/**
 * Téléverse un fichier .dump local vers Google Drive via upload résumable.
 */
export async function televerserFichierVersDrive(params: {
  cheminFichier: string;
  nomFichier: string;
  clientId: string;
  clientSecret: string;
  refreshToken: string;
  folderId?: string | null;
  folderName?: string | null;
}): Promise<{ fileId: string; folderName: string | null }> {
  const accessToken = await rafraichirAccessTokenDrive({
    clientId: params.clientId,
    clientSecret: params.clientSecret,
    refreshToken: params.refreshToken,
  });

  const dossier = await assurerDossierDrive({
    accessToken,
    folderId: params.folderId,
    folderName: params.folderName,
  });

  // Éviter les doublons si le même fichier a déjà été téléversé lors d'une reprise
  const parentClause = dossier ? ` and '${echapperRequeteDrive(dossier.id)}' in parents` : "";
  const dupUrl = new URL(`${GOOGLE_DRIVE_API_URL}/files`);
  dupUrl.searchParams.set(
    "q",
    `name = '${echapperRequeteDrive(params.nomFichier)}' and trashed = false${parentClause}`,
  );
  dupUrl.searchParams.set("fields", "files(id)");
  dupUrl.searchParams.set("pageSize", "1");
  dupUrl.searchParams.set("supportsAllDrives", "true");
  dupUrl.searchParams.set("includeItemsFromAllDrives", "true");

  const dupResp = await fetch(dupUrl.toString(), {
    headers: { Authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.timeout(15_000),
  });
  const dupData = (await dupResp.json().catch(() => null)) as {
    files?: Array<{ id: string }>;
  } | null;
  if (dupResp.ok && dupData?.files?.[0]?.id) {
    return {
      fileId: dupData.files[0].id,
      folderName: dossier?.name ?? null,
    };
  }

  const contenu = fs.readFileSync(/*turbopackIgnore: true*/ params.cheminFichier);
  const metadata: { name: string; parents?: string[] } = { name: params.nomFichier };
  if (dossier) metadata.parents = [dossier.id];

  const initResp = await fetch(
    `${GOOGLE_DRIVE_UPLOAD_URL}?uploadType=resumable&supportsAllDrives=true`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json; charset=UTF-8",
        "X-Upload-Content-Type": "application/octet-stream",
        "X-Upload-Content-Length": String(contenu.byteLength),
      },
      body: JSON.stringify(metadata),
      signal: AbortSignal.timeout(20_000),
    },
  );

  const uploadLocation = initResp.headers.get("location");
  if (!initResp.ok || !uploadLocation) {
    const errBody = await initResp.text().catch(() => "");
    throw new Error(
      `Échec initialisation upload Google Drive (${initResp.status}) ${errBody.slice(0, 160)}`.trim(),
    );
  }

  const uploadResp = await fetch(uploadLocation, {
    method: "PUT",
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Length": String(contenu.byteLength),
    },
    body: new Uint8Array(contenu),
    signal: AbortSignal.timeout(120_000),
  });

  const uploaded = (await uploadResp.json().catch(() => null)) as {
    id?: string;
    error?: { message?: string };
  } | null;

  if (!uploadResp.ok || !uploaded?.id) {
    throw new Error(
      uploaded?.error?.message || `Échec envoi fichier Google Drive (${uploadResp.status}).`,
    );
  }

  return {
    fileId: uploaded.id,
    folderName: dossier?.name ?? null,
  };
}

export async function verifierConnexionDrive(params: {
  clientId: string;
  clientSecret: string;
  refreshToken: string;
  folderId?: string | null;
  folderName?: string | null;
}): Promise<{ email: string; folderName: string | null }> {
  const accessToken = await rafraichirAccessTokenDrive({
    clientId: params.clientId,
    clientSecret: params.clientSecret,
    refreshToken: params.refreshToken,
  });
  const [profil, scopes] = await Promise.all([
    lireProfilCompteDrive(accessToken),
    lireScopesTokenDrive(accessToken),
  ]);
  await enregistrerParametreDb("drive_compte_email", profil.email);
  if (scopes) {
    await enregistrerParametreDb("drive_scope", scopes);
  }
  const dossier = await assurerDossierDrive({
    accessToken,
    folderId: params.folderId,
    folderName: params.folderName,
  });
  return { email: profil.email, folderName: dossier?.name ?? null };
}
