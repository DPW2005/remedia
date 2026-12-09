import Link from "next/link";
import { RemediaLogo } from "@/components/brand/remedia-logo";
import { ChangerMdpForm } from "@/components/auth/changer-mdp-form";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { exigerUtilisateurPage } from "@/lib/auth-server";
import { APP_IDENTITY } from "@/lib/constants";
import { seDeconnecterAction } from "@/actions/auth";

export const metadata = {
  title: "Changement de mot de passe",
};

export default async function ChangerMotDePassePage() {
  const utilisateur = await exigerUtilisateurPage({ autoriserChangementMdp: true });

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-background p-4">
      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>
      <div className="w-full max-w-md space-y-6">
        <div className="flex justify-center">
          <RemediaLogo />
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-xl">Changement de mot de passe</CardTitle>
            <CardDescription>
              {utilisateur.doitChangerMotDePasse
                ? "Pour votre sécurité, vous devez définir un nouveau mot de passe lors de votre première connexion."
                : `Compte connecté : ${utilisateur.prenom} ${utilisateur.nom} (${utilisateur.identifiant})`}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <ChangerMdpForm />

            <div className="flex items-center justify-between pt-2 text-xs">
              {!utilisateur.doitChangerMotDePasse ? (
                <Link href="/" className="text-primary hover:underline">
                  Retour au tableau de bord
                </Link>
              ) : (
                <span />
              )}
              <form action={seDeconnecterAction}>
                <Button type="submit" variant="ghost" size="sm">
                  Se déconnecter
                </Button>
              </form>
            </div>
          </CardContent>
        </Card>

        <p className="text-center text-xs text-muted-foreground">
          {APP_IDENTITY.nom} — {APP_IDENTITY.signature}
        </p>
      </div>
    </div>
  );
}
