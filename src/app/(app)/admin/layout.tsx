import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { AdminNav } from "@/components/admin/admin-nav";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { exigerUtilisateurPage } from "@/lib/auth-server";
import { aPermission } from "@/lib/permissions";

export default async function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const utilisateur = await exigerUtilisateurPage();

  if (!aPermission(utilisateur.role, "admin:acces_onglets")) {
    return (
      <div className="mx-auto max-w-lg py-12">
        <Card className="border-destructive/40">
          <CardHeader>
            <div className="flex items-center gap-2 text-destructive">
              <ShieldAlert className="h-5 w-5" />
              <CardTitle>Accès refusé (403)</CardTitle>
            </div>
            <CardDescription>
              L&apos;espace d&apos;administration est réservé aux administrateurs et aux délégués.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline">
              <Link href="/">Retour au tableau de bord</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <AdminNav role={utilisateur.role} />
      {children}
    </div>
  );
}
