import fs from "node:fs";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { exigerPermissionServeur } from "@/lib/auth-server";
import { prisma } from "@/lib/prisma";
import { DOSSIER_SAUVEGARDES, estModeVercel } from "@/lib/services/sauvegardes.service";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await exigerPermissionServeur("admin:sauvegardes:gerer");
  } catch {
    return NextResponse.json({ erreur: "Accès refusé" }, { status: 403 });
  }

  if (estModeVercel()) {
    return NextResponse.json(
      {
        erreur:
          "Téléchargement des fichiers .dump locaux désactivé sur Vercel (utilisez les sauvegardes Supabase).",
      },
      { status: 400 },
    );
  }

  const { id } = await context.params;
  const sauvegarde = await prisma.sauvegarde.findUnique({ where: { id } });
  if (!sauvegarde) {
    return NextResponse.json({ erreur: "Sauvegarde introuvable" }, { status: 404 });
  }

  const nomSur = path.basename(sauvegarde.nomFichier);
  const chemin = path.join(/*turbopackIgnore: true*/ DOSSIER_SAUVEGARDES, nomSur);
  if (!fs.existsSync(/*turbopackIgnore: true*/ chemin)) {
    return NextResponse.json(
      { erreur: "Fichier physique introuvable sur le serveur." },
      { status: 404 },
    );
  }

  const data = fs.readFileSync(/*turbopackIgnore: true*/ chemin);
  return new NextResponse(new Uint8Array(data), {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Disposition": `attachment; filename="${nomSur}"`,
    },
  });
}
