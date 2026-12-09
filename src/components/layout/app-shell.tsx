"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  UserCheck,
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  GraduationCap,
  ShieldCheck,
  Menu,
} from "lucide-react";
import { RemediaLogo } from "@/components/brand/remedia-logo";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Separator } from "@/components/ui/separator";
import { APP_IDENTITY } from "@/lib/constants";
import { cn } from "@/lib/utils";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_METIER: NavItem[] = [
  { href: "/", label: "Tableau de bord", icon: LayoutDashboard },
  { href: "/apprenants", label: "Apprenants", icon: Users },
  { href: "/tuteurs", label: "Tuteurs", icon: UserCheck },
  { href: "/cours", label: "Cours & Créneaux", icon: BookOpen },
  { href: "/emploi-du-temps", label: "Emploi du temps", icon: CalendarDays },
  { href: "/seances", label: "Séances & Appel", icon: ClipboardCheck },
  { href: "/examens", label: "Examens & Notes", icon: GraduationCap },
];

const NAV_ADMIN: NavItem[] = [
  { href: "/admin/utilisateurs", label: "Administration", icon: ShieldCheck },
];

function SidebarNav({
  pathname,
  onNavigate,
}: {
  pathname: string;
  onNavigate?: () => void;
}) {
  return (
    <div className="flex h-full flex-col">
      <div className="px-2 py-2">
        <RemediaLogo />
      </div>
      <Separator className="my-3" />
      <nav aria-label="Navigation principale" className="flex-1 space-y-1 overflow-y-auto px-1">
        <p className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Gestion scolaire
        </p>
        {NAV_METIER.map((item) => {
          const actif =
            item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={cn(
                "flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors",
                actif
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-foreground/80 hover:bg-accent hover:text-accent-foreground",
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}

        <Separator className="my-3" />
        <p className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Administration
        </p>
        {NAV_ADMIN.map((item) => {
          const actif = pathname.startsWith("/admin");
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={cn(
                "flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors",
                actif
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-foreground/80 hover:bg-accent hover:text-accent-foreground",
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>
      <Separator className="my-3" />
      <div className="px-2.5 py-1 text-xs text-muted-foreground">
        <p className="font-medium text-foreground">{APP_IDENTITY.nom}</p>
        <p>{APP_IDENTITY.signature}</p>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex min-h-screen flex-col bg-background lg:flex-row">
      {/* Barre latérale ordinateur */}
      <aside className="no-print hidden w-64 shrink-0 border-r bg-card p-3 lg:flex lg:flex-col">
        <SidebarNav pathname={pathname} />
      </aside>

      {/* Zone principale */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* En-tête mobile et barre d'informations */}
        <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b bg-card/95 px-4 backdrop-blur-xs">
          <div className="flex items-center gap-2 lg:hidden">
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger asChild>
                <Button variant="outline" size="icon" aria-label="Ouvrir le menu">
                  <Menu className="h-5 w-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-72 p-3">
                <SheetTitle className="sr-only">Menu principal Remedia</SheetTitle>
                <SidebarNav
                  pathname={pathname}
                  onNavigate={() => setMobileOpen(false)}
                />
              </SheetContent>
            </Sheet>
            <RemediaLogo compact />
          </div>

          <div className="hidden items-center gap-2 text-sm text-muted-foreground lg:flex">
            <span className="font-medium text-foreground">{APP_IDENTITY.nom}</span>
            <span>·</span>
            <span>{APP_IDENTITY.sousTitre}</span>
          </div>

          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span className="rounded-full bg-secondary px-2.5 py-1 font-medium text-secondary-foreground">
              Année scolaire : à configurer
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 md:p-6">{children}</main>

        <footer className="no-print border-t bg-card px-4 py-3 text-center text-xs text-muted-foreground">
          {APP_IDENTITY.nom} — {APP_IDENTITY.signature}
        </footer>
      </div>
    </div>
  );
}
