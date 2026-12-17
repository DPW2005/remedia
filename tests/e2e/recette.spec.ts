import fs from "node:fs";
import { expect, test } from "@playwright/test";

test.describe("Recette Remedia (desktop & mobile)", () => {
  test("connexion, navigation métier, contrôle des rôles et responsive 360/768/1280", async ({
    page,
  }) => {
    test.setTimeout(60_000);
    // 1. Connexion en tant qu'UTILISATEUR (membre CCRN)
    await page.goto("/connexion");
    await expect(page.getByText("Connexion à Remedia")).toBeVisible();

    await page.getByLabel("Identifiant de connexion").fill("utilisateur");
    await page.getByLabel("Mot de passe").fill("User@2026!");
    await page.getByRole("button", { name: "Se connecter" }).click();

    await expect(page).toHaveURL("/", { timeout: 15_000 });
    await expect(
      page.getByRole("heading", { name: "Tableau de bord — Remedia" }),
    ).toBeVisible();

    // 2. Un UTILISATEUR ne doit pas voir le lien Administration et doit recevoir 403 sur /admin
    await expect(page.getByRole("link", { name: "Administration" })).toHaveCount(0);
    await page.goto("/admin/utilisateurs");
    await expect(page.getByText("Accès refusé (403)")).toBeVisible();

    // 3. Vérification des pages métier
    await page.goto("/apprenants");
    await expect(page.getByRole("heading", { name: "Apprenants" })).toBeVisible();

    await page.goto("/cours");
    await expect(page.getByRole("heading", { name: /Cours/i })).toBeVisible();

    await page.goto("/emploi-du-temps");
    await expect(page.getByRole("heading", { name: "Emploi du temps" })).toBeVisible();

    await page.goto("/seances");
    await expect(page.getByRole("heading", { name: "Séances & Appel" })).toBeVisible();

    await page.goto("/examens");
    await expect(page.getByRole("heading", { name: "Examens & Notes" })).toBeVisible();
    await page.getByRole("button", { name: "Fiches de report (PDF)" }).first().click();
    await expect(page.getByText(/Fiches de report de notes \(PDF\)/)).toBeVisible();
    await expect(page.getByLabel("Choisir l'évaluation à prévisualiser")).toBeVisible();
    const dlPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: /Télécharger toutes les fiches PDF/ }).click();
    const dl = await dlPromise;
    expect(dl.suggestedFilename()).toMatch(/^remedia_fiches_notes_.*\.pdf$/);
    const dlPath = await dl.path();
    expect(fs.readFileSync(dlPath!).subarray(0, 5).toString()).toBe("%PDF-");

    // 4. Vérification responsive (aucun débordement horizontal) aux largeurs 320, 425, 768, 1024 et 1280 px
    for (const url of ["/", "/apprenants", "/apprenants/badges", "/tuteurs"]) {
      await page.goto(url);
      for (const width of [320, 425, 768, 1024, 1280]) {
        await page.setViewportSize({ width, height: 800 });
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
        );
        expect(overflow, `Débordement horizontal détecté sur ${url} à ${width}px`).toBe(false);
      }
    }

    // Vérifier que les champs de date du tableau de bord ont une largeur confortable sur bureau
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");
    const debutBox = await page.locator("#dash-debut").boundingBox();
    expect(debutBox?.width ?? 0).toBeGreaterThanOrEqual(145);

    // Vérifier que le padding gauche des barres de recherche laisse la place à l'icône loupe
    await page.goto("/apprenants");
    const paddingLeftPx = await page
      .getByPlaceholder(/Rechercher par ID/)
      .evaluate((el) => parseFloat(getComputedStyle(el).paddingLeft));
    expect(paddingLeftPx).toBeGreaterThanOrEqual(30);

    // Menu tiroir mobile à 320 px
    await page.setViewportSize({ width: 320, height: 800 });
    await page.getByRole("button", { name: "Ouvrir le menu" }).click();
    await expect(page.getByRole("link", { name: "Apprenants" })).toBeVisible();
  });
});
