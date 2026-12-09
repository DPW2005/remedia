"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { COOKIE_ANNEE_SCOLAIRE } from "@/lib/annee-scolaire";
import { getSessionActive } from "@/lib/auth-server";
import { prisma } from "@/lib/prisma";

export async function changerAnneeCouranteAction(anneeId: string): Promise<void> {
  const session = await getSessionActive();
  if (!session) return;

  const existe = await prisma.anneeScolaire.findUnique({ where: { id: anneeId } });
  if (!existe) return;

  const store = await cookies();
  store.set(COOKIE_ANNEE_SCOLAIRE, anneeId, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.COOKIE_SECURE === "true",
    maxAge: 60 * 60 * 24 * 30,
  });

  revalidatePath("/", "layout");
}
