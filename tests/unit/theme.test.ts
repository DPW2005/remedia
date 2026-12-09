import { describe, expect, it } from "vitest";
import {
  MODES_THEME,
  THEME_INIT_SCRIPT,
  THEME_STORAGE_KEY,
  normaliserModeTheme,
  resoudreThemeEffectif,
} from "@/lib/theme";

describe("Gestion du thème (Clair / Sombre / Système)", () => {
  it("expose exactement les trois modes attendus avec système par défaut", () => {
    expect(MODES_THEME.map((m) => m.valeur)).toEqual(["light", "dark", "system"]);
    expect(normaliserModeTheme(undefined)).toBe("system");
    expect(normaliserModeTheme(null)).toBe("system");
    expect(normaliserModeTheme("invalide")).toBe("system");
    expect(normaliserModeTheme("light")).toBe("light");
    expect(normaliserModeTheme("dark")).toBe("dark");
    expect(normaliserModeTheme("system")).toBe("system");
  });

  it("résout le thème effectif selon le mode et la préférence système", () => {
    expect(resoudreThemeEffectif("light", true)).toBe("light");
    expect(resoudreThemeEffectif("light", false)).toBe("light");
    expect(resoudreThemeEffectif("dark", false)).toBe("dark");
    expect(resoudreThemeEffectif("dark", true)).toBe("dark");
    expect(resoudreThemeEffectif("system", false)).toBe("light");
    expect(resoudreThemeEffectif("system", true)).toBe("dark");
  });

  it("inclut la clé de stockage et la classe dark dans le script anti-flash", () => {
    expect(THEME_INIT_SCRIPT).toContain(THEME_STORAGE_KEY);
    expect(THEME_INIT_SCRIPT).toContain("prefers-color-scheme: dark");
    expect(THEME_INIT_SCRIPT).toContain('classList.toggle("dark"');
  });
});
