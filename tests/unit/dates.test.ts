import { describe, expect, it } from "vitest";
import { formaterDate, formaterHeure, heureEnMinutes, intervallesSeChevauchent } from "@/lib/dates";

describe("utilitaires de dates et d'horaires (Africa/Douala)", () => {
  it("formate une date au format jj/mm/aaaa", () => {
    const d = new Date("2026-12-11T10:30:00Z");
    expect(formaterDate(d)).toBe("11/12/2026");
  });

  it("formate une heure au format 24h dans le fuseau Africa/Douala (UTC+1)", () => {
    const d = new Date("2026-12-11T14:05:00Z");
    expect(formaterHeure(d)).toBe("15:05");
  });

  it("convertit correctement une heure HH:mm en minutes", () => {
    expect(heureEnMinutes("08:30")).toBe(510);
    expect(heureEnMinutes("17:45")).toBe(1065);
  });

  it("détecte les chevauchements de créneaux horaires sans bloquer les créneaux contigus", () => {
    expect(intervallesSeChevauchent("08:00", "10:00", "09:30", "11:00")).toBe(true);
    expect(intervallesSeChevauchent("08:00", "10:00", "10:00", "12:00")).toBe(false);
    expect(intervallesSeChevauchent("14:00", "16:00", "08:00", "10:00")).toBe(false);
  });
});
