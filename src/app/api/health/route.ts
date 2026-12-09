import { NextResponse } from "next/server";
import { APP_IDENTITY } from "@/lib/constants";

export async function GET() {
  return NextResponse.json({
    statut: "ok",
    application: APP_IDENTITY.nom,
    fuseau: APP_IDENTITY.fuseauHoraire,
    horodatage: new Date().toISOString(),
  });
}
