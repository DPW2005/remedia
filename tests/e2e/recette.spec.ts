import { expect, test } from "@playwright/test";

test.describe("Recette Remedia (desktop & mobile)", () => {
  test("connexion, navigation métier, contrôle des rôles et responsive 360/768/1280", async ({
    page,
  }) => {
    // 1. Connexion en tant qu'UTILISATEUR (membre CCRN)
    await page.goto("/connexion");
    await expect(page.getByText("Connexion à Remedia")).toBeVisible();

    await page.getByLabel("Identifiant de connexion").fill("utilisateur");
    await page.getByLabel("Mot de passe").fill("User@2026!");
    await page.getByRole("button", { name: "Se connecter" }).click();

    await expect(page).toHaveURL("/");
    await expect(page.getByText("Tableau de bord — Remedia")).toBeVisible();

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

    // 4. Vérification responsive aux largeurs 360, 768 et 1280 px
    for (const width of [360, 768, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/");
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(overflow).toBe(false);
    }

    // Menu tiroir mobile à 360 px
    await page.setViewportSize({ width: 360, height: 800 });
    await page.getByRole("button", { name: "Ouvrir le menu" }).click();
    await expect(page.getByRole("link", { name: "Apprenants" })).toBeVisible();
  });
});
