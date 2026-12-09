"use client";

import { useActionState } from "react";
import { LogIn } from "lucide-react";
import { seConnecterAction, type EtatActionAuth } from "@/actions/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const ETAT_INITIAL: EtatActionAuth = {};

export function ConnexionForm({ callbackUrl }: { callbackUrl?: string }) {
  const [etat, formAction, enCours] = useActionState(seConnecterAction, ETAT_INITIAL);

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="callbackUrl" value={callbackUrl ?? "/"} />

      {etat.erreur && (
        <div
          role="alert"
          className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
        >
          {etat.erreur}
        </div>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="identifiant">Identifiant de connexion</Label>
        <Input
          id="identifiant"
          name="identifiant"
          type="text"
          autoComplete="username"
          placeholder="Ex. admin"
          required
          disabled={enCours}
        />
        {etat.erreursChamps?.identifiant?.[0] && (
          <p className="text-xs text-destructive">{etat.erreursChamps.identifiant[0]}</p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="motDePasse">Mot de passe</Label>
        <Input
          id="motDePasse"
          name="motDePasse"
          type="password"
          autoComplete="current-password"
          placeholder="••••••••"
          required
          disabled={enCours}
        />
        {etat.erreursChamps?.motDePasse?.[0] && (
          <p className="text-xs text-destructive">{etat.erreursChamps.motDePasse[0]}</p>
        )}
      </div>

      <Button type="submit" className="w-full" disabled={enCours}>
        <LogIn className="h-4 w-4" />
        {enCours ? "Connexion en cours..." : "Se connecter"}
      </Button>
    </form>
  );
}
