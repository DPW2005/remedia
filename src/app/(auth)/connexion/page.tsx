import { redirect } from "next/navigation";
import { RemediaLogo } from "@/components/brand/remedia-logo";
import { ConnexionForm } from "@/components/auth/connexion-form";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getSessionActive } from "@/lib/auth-server";
import { APP_IDENTITY } from "@/lib/constants";

export const metadata = {
  title: "Connexion",
};

export default async function ConnexionPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string }>;
}) {
  const session = await getSessionActive();
  if (session) {
    if (session.doitChangerMotDePasse) {
      redirect("/changer-mot-de-passe");
    }
    redirect("/");
  }

  const params = await searchParams;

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
          <CardHeader className="text-center">
            <CardTitle className="text-xl">Connexion à {APP_IDENTITY.nom}</CardTitle>
            <CardDescription>
              Accès réservé aux membres de la CCRN et de la COMTI
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ConnexionForm callbackUrl={params.callbackUrl} />
          </CardContent>
        </Card>

        <p className="text-center text-xs text-muted-foreground">
          {APP_IDENTITY.nom} — {APP_IDENTITY.signature}
        </p>
      </div>
    </div>
  );
}
