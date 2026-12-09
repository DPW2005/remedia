import { describe, expect, it } from "vitest";
import { genererNomFichierSauvegarde } from "@/lib/services/sauvegardes.service";

describe("format des fichiers de sauvegarde Remedia", () => {
  it("génère un nom conforme au format remedia_AAAA-MM-JJ_HHMM.dump (Africa/Douala)", () => {
    const d = new Date("2026-12-11T14:30:00Z"); // 15:30 Africa/Douala
    expect(genererNomFichierSauvegarde(d)).toBe("remedia_2026-12-11_1530.dump");
  });
});
