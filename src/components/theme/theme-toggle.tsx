"use client";

import { Check, Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "@/components/theme/theme-provider";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { MODES_THEME, type ThemeMode } from "@/lib/theme";
import { cn } from "@/lib/utils";

const ICONE_PAR_MODE: Record<ThemeMode, React.ComponentType<{ className?: string }>> = {
  light: Sun,
  dark: Moon,
  system: Monitor,
};

interface ThemeToggleProps {
  variant?: "dropdown" | "segmented";
  className?: string;
}

/**
 * Sélecteur de thème : Clair, Sombre ou Système (par défaut).
 */
export function ThemeToggle({ variant = "dropdown", className }: ThemeToggleProps) {
  const { mode, resolvedTheme, mounted, setMode } = useTheme();

  if (variant === "segmented") {
    return (
      <div
        role="radiogroup"
        aria-label="Thème d'affichage"
        className={cn(
          "inline-flex items-center rounded-lg border bg-muted/60 p-1 text-xs",
          className,
        )}
      >
        {MODES_THEME.map((item) => {
          const Icone = ICONE_PAR_MODE[item.valeur];
          const actif = mounted ? mode === item.valeur : item.valeur === "system";
          return (
            <button
              key={item.valeur}
              type="button"
              role="radio"
              aria-checked={actif}
              onClick={() => setMode(item.valeur)}
              className={cn(
                "inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1.5 font-medium transition-colors",
                actif
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Icone className="h-3.5 w-3.5" />
              <span>{item.libelle}</span>
            </button>
          );
        })}
      </div>
    );
  }

  const modeAffiche: ThemeMode = mounted ? mode : "system";
  const IconeActive = ICONE_PAR_MODE[modeAffiche];
  const libelleActif =
    MODES_THEME.find((m) => m.valeur === modeAffiche)?.libelle ?? "Système";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label={`Changer le thème (actuel : ${libelleActif})`}
          title={`Thème : ${libelleActif}`}
          className={cn("h-8 gap-1.5 px-2.5", className)}
        >
          <IconeActive className="h-3.5 w-3.5 shrink-0" />
          <span className="hidden md:inline text-xs">{libelleActif}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuLabel>Apparence</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {MODES_THEME.map((item) => {
          const Icone = ICONE_PAR_MODE[item.valeur];
          const actif = modeAffiche === item.valeur;
          const detailSysteme =
            item.valeur === "system" && mounted
              ? ` (${resolvedTheme === "dark" ? "Sombre" : "Clair"})`
              : "";
          return (
            <DropdownMenuItem
              key={item.valeur}
              onClick={() => setMode(item.valeur)}
              className="justify-between"
            >
              <span className="flex items-center gap-2">
                <Icone className="h-3.5 w-3.5 text-muted-foreground" />
                <span>
                  {item.libelle}
                  {detailSysteme && (
                    <span className="text-[11px] text-muted-foreground">{detailSysteme}</span>
                  )}
                </span>
              </span>
              {actif && <Check className="h-3.5 w-3.5 text-primary" />}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
