"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
} from "react";
import { Toaster } from "sonner";
import {
  normaliserModeTheme,
  resoudreThemeEffectif,
  THEME_STORAGE_KEY,
  type ResolvedTheme,
  type ThemeMode,
} from "@/lib/theme";

interface ThemeContextValue {
  mode: ThemeMode;
  resolvedTheme: ResolvedTheme;
  mounted: boolean;
  setMode: (mode: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

const THEME_CHANGE_EVENT = "remedia-theme-change";
const emptySubscribe = () => () => {};

function lireModeClient(): ThemeMode {
  try {
    return normaliserModeTheme(window.localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return "system";
  }
}

function subscribeMode(callback: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === THEME_STORAGE_KEY || event.key === null) {
      callback();
    }
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(THEME_CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(THEME_CHANGE_EVENT, callback);
  };
}

function lireSystemeSombreClient(): boolean {
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function subscribeSystemeSombre(callback: () => void) {
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}

function appliquerThemeSurDocument(mode: ThemeMode, systemeSombre: boolean): ResolvedTheme {
  const effectif = resoudreThemeEffectif(mode, systemeSombre);
  const root = document.documentElement;
  root.classList.toggle("dark", effectif === "dark");
  root.style.colorScheme = effectif;
  root.dataset.themeMode = mode;
  return effectif;
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
  const mode = useSyncExternalStore(
    subscribeMode,
    lireModeClient,
    () => "system" as const,
  );
  const systemeSombre = useSyncExternalStore(
    subscribeSystemeSombre,
    lireSystemeSombreClient,
    () => false,
  );

  useEffect(() => {
    appliquerThemeSurDocument(mode, systemeSombre);
  }, [mode, systemeSombre]);

  const setMode = useCallback((nouveauMode: ThemeMode) => {
    const normalise = normaliserModeTheme(nouveauMode);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, normalise);
    } catch {
      // Ignore en navigation privée restrictive
    }
    appliquerThemeSurDocument(normalise, lireSystemeSombreClient());
    window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
  }, []);

  const resolvedTheme = useMemo(
    () => resoudreThemeEffectif(mode, systemeSombre),
    [mode, systemeSombre],
  );

  const value = useMemo<ThemeContextValue>(
    () => ({ mode, resolvedTheme, mounted, setMode }),
    [mode, resolvedTheme, mounted, setMode],
  );

  return (
    <ThemeContext.Provider value={value}>
      {children}
      <Toaster position="top-right" richColors theme={mounted ? mode : "system"} />
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme doit être utilisé à l'intérieur d'un ThemeProvider");
  }
  return ctx;
}
