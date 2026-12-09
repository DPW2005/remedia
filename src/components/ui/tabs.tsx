"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

interface TabsContextValue {
  value: string;
  onValueChange: (val: string) => void;
}

const TabsContext = React.createContext<TabsContextValue | null>(null);

export function Tabs({
  value,
  defaultValue,
  onValueChange,
  className,
  children,
}: {
  value?: string;
  defaultValue?: string;
  onValueChange?: (val: string) => void;
  className?: string;
  children: React.ReactNode;
}) {
  const [internal, setInternal] = React.useState(defaultValue ?? "");
  const active = value ?? internal;

  const handleChange = React.useCallback(
    (next: string) => {
      if (value === undefined) setInternal(next);
      onValueChange?.(next);
    },
    [onValueChange, value],
  );

  return (
    <TabsContext.Provider value={{ value: active, onValueChange: handleChange }}>
      <div className={cn("space-y-4", className)}>{children}</div>
    </TabsContext.Provider>
  );
}

export function TabsList({
  className,
  children,
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      role="tablist"
      className={cn(
        "inline-flex w-full flex-wrap items-center gap-1 rounded-lg border bg-muted/60 p-1 sm:w-auto",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function TabsTrigger({
  value,
  className,
  children,
}: {
  value: string;
  className?: string;
  children: React.ReactNode;
}) {
  const ctx = React.useContext(TabsContext);
  if (!ctx) throw new Error("TabsTrigger doit être utilisé dans Tabs");
  const actif = ctx.value === value;

  return (
    <button
      type="button"
      role="tab"
      aria-selected={actif}
      onClick={() => ctx.onValueChange(value)}
      className={cn(
        "inline-flex flex-1 cursor-pointer items-center justify-center rounded-md px-3 py-2 text-sm font-medium transition-colors sm:flex-initial",
        actif
          ? "bg-card text-foreground shadow-xs"
          : "text-muted-foreground hover:bg-card/50 hover:text-foreground",
        className,
      )}
    >
      {children}
    </button>
  );
}

export function TabsContent({
  value,
  className,
  children,
}: {
  value: string;
  className?: string;
  children: React.ReactNode;
}) {
  const ctx = React.useContext(TabsContext);
  if (!ctx) throw new Error("TabsContent doit être utilisé dans Tabs");
  if (ctx.value !== value) return null;

  return (
    <div role="tabpanel" className={cn("space-y-4", className)}>
      {children}
    </div>
  );
}
