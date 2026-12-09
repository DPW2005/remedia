export type ThemeMode = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

export const THEME_STORAGE_KEY = "remedia-theme";

export const MODES_THEME: readonly {
  valeur: ThemeMode;
  libelle: string;
  description: string;
}[] = [
  { valeur: "light", libelle: "Clair", description: "Apparence claire en permanence" },
  { valeur: "dark", libelle: "Sombre", description: "Apparence sombre reposante" },
  { valeur: "system", libelle: "Système", description: "Suit le réglage de l'appareil" },
] as const;

export function normaliserModeTheme(valeur: unknown): ThemeMode {
  if (valeur === "light" || valeur === "dark" || valeur === "system") {
    return valeur;
  }
  return "system";
}

export function resoudreThemeEffectif(
  mode: ThemeMode,
  systemeSombre: boolean,
): ResolvedTheme {
  if (mode === "system") {
    return systemeSombre ? "dark" : "light";
  }
  return mode;
}

/**
 * Script synchrone exécuté avant l'hydratation React pour éviter tout flash clair/sombre.
 */
export const THEME_INIT_SCRIPT = `(() => {
  try {
    const key = "${THEME_STORAGE_KEY}";
    const stored = window.localStorage.getItem(key);
    const mode = stored === "light" || stored === "dark" || stored === "system" ? stored : "system";
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const isDark = mode === "dark" || (mode === "system" && prefersDark);
    const root = document.documentElement;
    root.classList.toggle("dark", isDark);
    root.style.colorScheme = isDark ? "dark" : "light";
    root.dataset.themeMode = mode;
  } catch {}
})();`;
