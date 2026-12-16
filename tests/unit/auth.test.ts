import { describe, expect, it } from "vitest";
import {
  calculerVerrouillage,
  changementMotDePasseSchema,
  connexionSchema,
  doitMettreAJourActivite,
  estCompteVerrouille,
  estSessionExpireeParInactivite,
  extraireAdresseIp,
} from "@/lib/auth-security";

describe("règles de sécurité d'authentification", () => {
  it("valide les identifiants et rejette les champs vides", () => {
    expect(connexionSchema.safeParse({ identifiant: "admin", motDePasse: "secret" }).success).toBe(true);
    expect(connexionSchema.safeParse({ identifiant: "   ", motDePasse: "secret" }).success).toBe(false);
    expect(connexionSchema.safeParse({ identifiant: "admin", motDePasse: "" }).success).toBe(false);
  });

  it("exige un mot de passe robuste différent de l'ancien", () => {
    const ok = changementMotDePasseSchema.safeParse({
      ancienMotDePasse: "Ancien123",
      nouveauMotDePasse: "Nouveau123",
      confirmation: "Nouveau123",
    });
    expect(ok.success).toBe(true);

    const tropCourt = changementMotDePasseSchema.safeParse({
      ancienMotDePasse: "Ancien123",
      nouveauMotDePasse: "Abc12",
      confirmation: "Abc12",
    });
    expect(tropCourt.success).toBe(false);

    const identique = changementMotDePasseSchema.safeParse({
      ancienMotDePasse: "Ancien123",
      nouveauMotDePasse: "Ancien123",
      confirmation: "Ancien123",
    });
    expect(identique.success).toBe(false);

    const mismatch = changementMotDePasseSchema.safeParse({
      ancienMotDePasse: "Ancien123",
      nouveauMotDePasse: "Nouveau123",
      confirmation: "Autre1234",
    });
    expect(mismatch.success).toBe(false);
  });

  it("verrouille automatiquement après N échecs consécutifs", () => {
    const maintenant = new Date("2026-12-09T12:00:00Z");
    const r4 = calculerVerrouillage({
      echecsActuels: 3,
      maxEchecs: 5,
      dureeVerrouillageMinutes: 15,
      maintenant,
    });
    expect(r4).toEqual({ nouveauxEchecs: 4, verrouille: false, verrouilleJusqua: null });

    const r5 = calculerVerrouillage({
      echecsActuels: 4,
      maxEchecs: 5,
      dureeVerrouillageMinutes: 15,
      maintenant,
    });
    expect(r5.nouveauxEchecs).toBe(5);
    expect(r5.verrouille).toBe(true);
    expect(r5.verrouilleJusqua?.toISOString()).toBe("2026-12-09T12:15:00.000Z");
    expect(estCompteVerrouille(r5.verrouilleJusqua, new Date("2026-12-09T12:10:00Z"))).toBe(true);
    expect(estCompteVerrouille(r5.verrouilleJusqua, new Date("2026-12-09T12:16:00Z"))).toBe(false);
  });

  it("extrait la première adresse IP depuis X-Forwarded-For si un proxy est présent", () => {
    const headers = new Headers({
      "x-forwarded-for": "192.168.1.42, 172.18.0.2",
      "x-real-ip": "172.18.0.2",
    });
    expect(extraireAdresseIp(headers)).toBe("192.168.1.42");

    const headersRealOnly = new Headers({ "x-real-ip": "192.168.1.88" });
    expect(extraireAdresseIp(headersRealOnly)).toBe("192.168.1.88");
    expect(extraireAdresseIp(new Headers())).toBe("locale");
  });

  it("limite la fréquence de mise à jour de derniereActivite (seuil 60s)", () => {
    const t0 = new Date("2026-12-09T12:00:00Z");
    expect(doitMettreAJourActivite(t0, new Date("2026-12-09T12:00:30Z"))).toBe(false);
    expect(doitMettreAJourActivite(t0, new Date("2026-12-09T12:01:05Z"))).toBe(true);
  });

  it("détecte l'expiration d'une session après le délai d'inactivité configuré", () => {
    const derniere = new Date("2026-12-09T10:00:00Z");
    expect(
      estSessionExpireeParInactivite(derniere, 120, new Date("2026-12-09T11:59:00Z")),
    ).toBe(false);
    expect(
      estSessionExpireeParInactivite(derniere, 120, new Date("2026-12-09T12:00:00Z")),
    ).toBe(true);
    expect(
      estSessionExpireeParInactivite(derniere, 120, new Date("2026-12-09T13:00:00Z")),
    ).toBe(true);
  });
});
