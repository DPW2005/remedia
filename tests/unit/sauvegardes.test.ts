import { afterEach, describe, expect, it } from "vitest";
import { TypeSauvegarde } from "@prisma/client";
import {
  estModeVercel,
  executerSauvegardeLocale,
  genererNomFichierSauvegarde,
  restaurerSauvegardeParId,
} from "@/lib/services/sauvegardes.service";

const origDeploymentTarget = process.env.DEPLOYMENT_TARGET;
const origVercel = process.env.VERCEL;

afterEach(() => {
  if (origDeploymentTarget === undefined) {
    delete process.env.DEPLOYMENT_TARGET;
  } else {
    process.env.DEPLOYMENT_TARGET = origDeploymentTarget;
  }
  if (origVercel === undefined) {
    delete process.env.VERCEL;
  } else {
    process.env.VERCEL = origVercel;
  }
});

describe("sauvegardes et garde-fous Vercel", () => {
  it("génère un nom conforme au format remedia_AAAA-MM-JJ_HHMM.dump (Africa/Douala)", () => {
    const d = new Date("2026-12-11T14:30:00Z"); // 15:30 Africa/Douala
    expect(genererNomFichierSauvegarde(d)).toBe("remedia_2026-12-11_1530.dump");
  });

  it("détecte l'environnement Vercel via DEPLOYMENT_TARGET=vercel ou VERCEL=1", () => {
    delete process.env.DEPLOYMENT_TARGET;
    delete process.env.VERCEL;
    expect(estModeVercel()).toBe(false);

    process.env.DEPLOYMENT_TARGET = "vercel";
    expect(estModeVercel()).toBe(true);

    delete process.env.DEPLOYMENT_TARGET;
    process.env.VERCEL = "1";
    expect(estModeVercel()).toBe(true);
  });

  it("désactive pg_dump, rclone et pg_restore avec un message clair sur Vercel", async () => {
    process.env.DEPLOYMENT_TARGET = "vercel";

    await expect(executerSauvegardeLocale(TypeSauvegarde.MANUELLE)).rejects.toThrow(
      /pg_dump.*rclone.*Supabase/i,
    );
    await expect(restaurerSauvegardeParId("test-id")).rejects.toThrow(
      /pg_restore.*Vercel.*Supabase/i,
    );
  });
});
