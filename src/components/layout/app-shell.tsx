"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { Role, StatutAnneeScolaire } from "@prisma/client";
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
  LogOut,
  KeyRound,
} from "lucide-react";
import { changerAnneeCouranteAction } from "@/actions/annee-cookie";
import { seDeconnecterAction } from "@/actions/auth";
import { RemediaLogo } from "@/components/brand/remedia-logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Separator } from "@/components/ui/separator";
import { APP_IDENTITY } from "@/lib/constants";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { aPermission } from "@/lib/permissions";
import { cn } from "@/lib/utils";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

export interface InfoUtilisateurShell {
  identifiant: string;
  nom: string;
  prenom: string;
  role: Role;
}

export interface OptionAnneeScolaire {
  id: string;
  libelle: string;
  statut: StatutAnneeScolaire;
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

const LIBELLE_ROLE: Record<Role, string> = {
  ADMIN: "Administrateur",
  DELEGUE: "Délégué",
  UTILISATEUR: "Membre CCRN",
};

function SidebarNav({
  pathname,
  utilisateur,
  onNavigate,
}: {
  pathname: string;
  utilisateur: InfoUtilisateurShell;
  onNavigate?: () => void;
}) {
  const peutVoirAdmin = aPermission(utilisateur.role, "admin:acces_onglets");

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

        {peutVoirAdmin && (
          <>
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
          </>
        )}
      </nav>
      <Separator className="my-3" />
      <div className="space-y-2 px-2 py-1">
        <div className="rounded-md bg-muted/60 px-2.5 py-2 text-xs">
          <p className="truncate font-semibold text-foreground">
            {utilisateur.prenom} {utilisateur.nom}
          </p>
          <p className="truncate text-muted-foreground">
            @{utilisateur.identifiant} · {LIBELLE_ROLE[utilisateur.role]}
          </p>
        </div>
        <div className="flex flex-col gap-1">
          <Link
            href="/changer-mot-de-passe"
            onClick={onNavigate}
            className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <KeyRound className="h-3.5 w-3.5" />
            Changer mon mot de passe
          </Link>
          <form action={seDeconnecterAction}>
            <button
              type="submit"
              className="flex w-full cursor-pointer items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium text-destructive hover:bg-destructive/10"
            >
              <LogOut className="h-3.5 w-3.5" />
              Se déconnecter
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export function AppShell({
  children,
  utilisateur,
  anneesScolaires,
  anneeSelectionneeId,
}: {
  children: React.ReactNode;
  utilisateur: InfoUtilisateurShell;
  anneesScolaires: OptionAnneeScolaire[];
  anneeSelectionneeId: string | null;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [enCoursAnnee, startTransition] = useTransition();

  function handleChangerAnnee(nouvelId: string) {
    startTransition(async () => {
      await changerAnneeCouranteAction(nouvelId);
      router.refresh();
    });
  }

  return (
    <div className="flex min-h-screen w-full max-w-full flex-col overflow-x-clip bg-background lg:flex-row">
      {/* Barre latérale ordinateur */}
      <aside className="no-print hidden w-60 shrink-0 border-r bg-card p-3 lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:overflow-y-auto xl:w-64">
        <SidebarNav pathname={pathname} utilisateur={utilisateur} />
      </aside>

      {/* Zone principale */}
      <div className="flex min-w-0 w-full flex-1 flex-col">
        {/* En-tête mobile et barre d'informations */}
        <header className="no-print sticky top-0 z-30 flex h-12 w-full items-center justify-between gap-2 border-b bg-card/95 px-2.5 backdrop-blur-xs sm:h-14 sm:gap-3 sm:px-4">
          <div className="flex min-w-0 items-center gap-1.5 sm:gap-2 lg:hidden">
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger asChild>
                <Button variant="outline" size="icon" aria-label="Ouvrir le menu" className="shrink-0">
                  <Menu className="h-4 w-4 sm:h-5 sm:w-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-72 p-3">
                <SheetTitle className="sr-only">Menu principal Remedia</SheetTitle>
                <SidebarNav
                  pathname={pathname}
                  utilisateur={utilisateur}
                  onNavigate={() => setMobileOpen(false)}
                />
              </SheetContent>
            </Sheet>
            <RemediaLogo compact className="min-w-0" />
          </div>

          <div className="hidden min-w-0 items-center gap-2 text-xs text-muted-foreground lg:flex xl:text-sm">
            <span className="truncate font-medium text-foreground">{APP_IDENTITY.nom}</span>
            <span>·</span>
            <span className="truncate">{APP_IDENTITY.sousTitre}</span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 text-xs sm:gap-2">
            {anneesScolaires.length > 0 ? (
              <label className="flex items-center gap-1 sm:gap-1.5">
                <span className="hidden text-muted-foreground md:inline">Année :</span>
                <select
                  aria-label="Sélectionner l'année scolaire"
                  value={anneeSelectionneeId ?? ""}
                  disabled={enCoursAnnee}
                  onChange={(e) => handleChangerAnnee(e.target.value)}
                  className="h-8 max-w-[7.25rem] rounded-md border border-input bg-secondary px-1.5 text-xs font-medium text-secondary-foreground focus:outline-none focus:ring-2 focus:ring-ring sm:max-w-none sm:px-2"
                >
                  {anneesScolaires.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.libelle} {a.statut === "CLOTUREE" ? "(Clôturée)" : ""}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <Badge variant="secondary">Année : Non définie</Badge>
            )}
            <Badge variant="outline" className="hidden md:inline-flex">
              {LIBELLE_ROLE[utilisateur.role]}
            </Badge>
            <ThemeToggle />
          </div>
        </header>

        <main className="min-w-0 w-full flex-1 p-2.5 sm:p-4 lg:p-6">{children}</main>

        <footer className="no-print border-t bg-card px-3 py-2.5 text-center text-[11px] text-muted-foreground sm:px-4 sm:py-3 sm:text-xs">
          {APP_IDENTITY.nom} — {APP_IDENTITY.signature}
        </footer>
      </div>
    </div>
  );
}
