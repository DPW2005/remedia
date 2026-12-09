"use client";

import { useActionState } from "react";
import { KeyRound } from "lucide-react";
import { changerMotDePasseAction, type EtatActionAuth } from "@/actions/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const ETAT_INITIAL: EtatActionAuth = {};

export function ChangerMdpForm() {
  const [etat, formAction, enCours] = useActionState(
    changerMotDePasseAction,
    ETAT_INITIAL,
  );

  return (
    <form action={formAction} className="space-y-4">
      {etat.erreur && (
        <div
          role="alert"
          className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
        >
          {etat.erreur}
        </div>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="ancienMotDePasse">Mot de passe actuel</Label>
        <Input
          id="ancienMotDePasse"
          name="ancienMotDePasse"
          type="password"
          autoComplete="current-password"
          required
          disabled={enCours}
        />
        {etat.erreursChamps?.ancienMotDePasse?.[0] && (
          <p className="text-xs text-destructive">{etat.erreursChamps.ancienMotDePasse[0]}</p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="nouveauMotDePasse">Nouveau mot de passe</Label>
        <Input
          id="nouveauMotDePasse"
          name="nouveauMotDePasse"
          type="password"
          autoComplete="new-password"
          required
          disabled={enCours}
        />
        <p className="text-xs text-muted-foreground">
          Au moins 8 caractères, avec majuscule, minuscule et chiffre.
        </p>
        {etat.erreursChamps?.nouveauMotDePasse?.[0] && (
          <p className="text-xs text-destructive">{etat.erreursChamps.nouveauMotDePasse[0]}</p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="confirmation">Confirmer le nouveau mot de passe</Label>
        <Input
          id="confirmation"
          name="confirmation"
          type="password"
          autoComplete="new-password"
          required
          disabled={enCours}
        />
        {etat.erreursChamps?.confirmation?.[0] && (
          <p className="text-xs text-destructive">{etat.erreursChamps.confirmation[0]}</p>
        )}
      </div>

      <Button type="submit" className="w-full" disabled={enCours}>
        <KeyRound className="h-4 w-4" />
        {enCours ? "Enregistrement..." : "Mettre à jour le mot de passe"}
      </Button>
    </form>
  );
}
