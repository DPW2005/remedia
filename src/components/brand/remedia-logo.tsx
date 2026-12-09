"use client";

import { useState } from "react";
import { APP_IDENTITY } from "@/lib/constants";
import { cn } from "@/lib/utils";

interface RemediaLogoProps {
  compact?: boolean;
  className?: string;
}

/**
 * Affiche /public/logo.png s'il existe, sinon un repli typographique sobre « Remedia ».
 */
export function RemediaLogo({ compact = false, className }: RemediaLogoProps) {
  const [imageAbsente, setImageAbsente] = useState(false);

  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      {!imageAbsente ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src="/logo.png"
          alt="Logo Remedia"
          className={cn(
            "shrink-0 rounded-md object-contain",
            compact ? "h-8 w-8" : "h-10 w-10",
          )}
          onError={() => setImageAbsente(true)}
        />
      ) : (
        <div
          aria-hidden="true"
          className={cn(
            "flex shrink-0 items-center justify-center rounded-md bg-primary font-bold text-primary-foreground shadow-xs",
            compact ? "h-8 w-8 text-sm" : "h-10 w-10 text-base",
          )}
        >
          R
        </div>
      )}
      <div className="min-w-0 leading-tight">
        <p className="truncate font-bold tracking-tight text-foreground">
          {APP_IDENTITY.nom}
        </p>
        {!compact && (
          <p className="truncate text-xs text-muted-foreground">
            {APP_IDENTITY.sousTitre}
          </p>
        )}
      </div>
    </div>
  );
}
