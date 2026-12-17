"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Role } from "@prisma/client";
import { aPermission, type Permission } from "@/lib/permissions";
import { cn } from "@/lib/utils";

interface AdminTabDef {
  href: string;
  label: string;
  permission: Permission;
}

const ONGLETS_ADMIN: AdminTabDef[] = [
  { href: "/admin/utilisateurs", label: "Utilisateurs", permission: "admin:utilisateurs:lire" },
  { href: "/admin/logs", label: "Logs", permission: "admin:logs:lire" },
  { href: "/admin/sauvegardes", label: "Sauvegardes", permission: "admin:sauvegardes:etat" },
  { href: "/admin/annee-scolaire", label: "Année scolaire", permission: "admin:annee_scolaire:gerer" },
  { href: "/admin/corbeille", label: "Corbeille", permission: "admin:corbeille:lire" },
  { href: "/admin/anomalies", label: "Anomalies", permission: "admin:anomalies:lire" },
  { href: "/admin/import", label: "Import en masse", permission: "admin:import:executer" },
  { href: "/admin/activite", label: "Statistiques d'activité", permission: "admin:activite:lire" },
  { href: "/admin/rapports", label: "Rapports périodiques", permission: "admin:rapports:generer" },
  { href: "/admin/sessions", label: "Sessions & sécurité", permission: "admin:sessions:gerer" },
  { href: "/admin/parametres", label: "Paramètres", permission: "admin:parametres:gerer" },
];

export function AdminNav({ role }: { role: Role }) {
  const pathname = usePathname();
  const visibles = ONGLETS_ADMIN.filter((t) => aPermission(role, t.permission));

  return (
    <div className="w-full min-w-0 border-b pb-3">
      <nav aria-label="Onglets d'administration" className="flex flex-wrap gap-1.5">
        {visibles.map((tab) => {
          const actif = pathname === tab.href || pathname.startsWith(`${tab.href}/`);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={cn(
                "rounded-md border px-2.5 py-1 text-xs font-medium transition-colors sm:px-3 sm:py-1.5 sm:text-sm",
                actif
                  ? "border-primary bg-primary text-primary-foreground shadow-xs"
                  : "bg-card text-foreground/80 hover:bg-accent hover:text-foreground",
              )}
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
