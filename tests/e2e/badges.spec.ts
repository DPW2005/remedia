import fs from "node:fs";
import { expect, test } from "@playwright/test";

test.describe("Gestion et impression des badges (Recto et verso)", () => {
  test("filtrer, trier (classe puis nom), aperçu, export PDF, marquage produit et permissions", async ({
    page,
  }) => {
    // 1. Connexion en tant qu'UTILISATEUR
    await page.goto("/connexion");
    await page.getByLabel("Identifiant de connexion").fill("utilisateur");
    await page.getByLabel("Mot de passe").fill("User@2026!");
    await page.getByRole("button", { name: "Se connecter" }).click();
    await expect(page).toHaveURL("/");

    // Vérifier qu'il n'y a pas de sous-menu Badges dans la barre de menu latérale
    await expect(page.locator("nav[aria-label='Navigation principale']").getByRole("link", { name: "Badges" })).toHaveCount(0);

    // Naviguer vers Badges depuis le menu Apprenants -> Gérer les badges
    await page.getByRole("link", { name: "Apprenants" }).click();
    await expect(page).toHaveURL(/\/apprenants$/);
    await page.getByRole("link", { name: "Gérer les badges" }).click();
    await expect(page).toHaveURL(/\/apprenants\/badges/);
    await expect(page.getByRole("heading", { name: /Badges d'accès/i })).toBeVisible();
    await expect(page.getByRole("link", { name: "Retour aux apprenants" })).toBeVisible();

    // Un UTILISATEUR ne doit pas avoir accès aux réglages modèle ADMIN
    await expect(page.getByRole("link", { name: "Réglages modèle" })).toHaveCount(0);

    // Vérifier les sélecteurs de couleur par niveau directement sur la page Badges (Jaune, Rouge, Bleu)
    await expect(page.getByLabel("Couleur badge niveau 3ème")).toHaveValue("#eab308");
    await expect(page.getByLabel("Couleur badge niveau Première")).toHaveValue("#dc2626");
    await expect(page.getByLabel("Couleur badge niveau Terminale")).toHaveValue("#006bb6");

    // 2. Tri : Classe ↑ puis Nom ↑
    await page.getByRole("button", { name: /^Classe/ }).click();
    await page
      .getByLabel("Ajouter un critère de tri secondaire")
      .selectOption("nom");
    await page.getByRole("button", { name: "Critère" }).click();
    await expect(page).toHaveURL(/tri=classe%3Aasc%2Cnom%3Aasc|tri=classe:asc,nom:asc/);

    // Lire l'ordre des premiers noms affichés à l'écran
    const premiereLigneCheckboxes = page.locator("tbody tr input[type='checkbox']");
    const totalVisibles = await premiereLigneCheckboxes.count();
    expect(totalVisibles).toBeGreaterThanOrEqual(5);

    const nomsSelectionnes: string[] = [];
    for (let i = 0; i < 5; i++) {
      await premiereLigneCheckboxes.nth(i).check();
      const nomCell = await page.locator("tbody tr").nth(i).locator("td").nth(1).innerText();
      nomsSelectionnes.push(nomCell.split("\n")[0]!.trim());
    }

    // 5 sélectionnés => 2 feuilles A4 => 4 pages Recto et verso
    await expect(page.getByText("5 sélectionné(s)")).toBeVisible();
    await expect(page.getByText(/2 feuilles A4 \(4 pages Recto et verso\)/)).toBeVisible();

    // 3. Aperçu des feuilles A4
    await page.getByRole("button", { name: /Aperçu \(2\)/ }).click();
    await expect(page.getByRole("heading", { name: /Aperçu des feuilles A4/i })).toBeVisible();
    await expect(page.getByText("Feuille 1 — Page Recto (A4)")).toBeVisible();
    await expect(page.getByText("Feuille 1 — Page Verso symétrique (A4)")).toBeVisible();
    await expect(page.locator("[role='img'][aria-label^='Badge recto de']").first()).toContainText(
      nomsSelectionnes[0]!,
    );
    await page.getByRole("button", { name: "Fermer" }).first().click();

    // 4. Exporter en PDF (Recto et verso)
    await page.getByRole("button", { name: /Exporter en PDF \(Recto et verso\)/ }).click();
    const modalManquants = page.getByRole("button", { name: "Continuer quand même" });
    if (await modalManquants.isVisible().catch(() => false)) {
      await modalManquants.click();
    }

    await expect(page.getByText("Confirmer l'export PDF des badges")).toBeVisible();
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Générer et télécharger le PDF" }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/^remedia_badges_recto_verso_.*\.pdf$/);

    const downloadPath = await download.path();
    expect(downloadPath).toBeTruthy();
    const pdfBuf = fs.readFileSync(downloadPath!);
    expect(pdfBuf.subarray(0, 5).toString()).toBe("%PDF-");
    const nbPages = (pdfBuf.toString("latin1").match(/\/Type\s*\/Page\b(?!s)/g) ?? []).length;
    expect(nbPages).toBe(4);

    // 5. Marquer le 1er élève sélectionné comme badge produit et vérifier qu'il disparaît de la sélection par défaut
    await page.getByRole("button", { name: "Tout désélectionner" }).click();
    const cibleRow = page.locator("tbody tr").first();
    const cibleNom = (await cibleRow.locator("td").nth(1).innerText()).split("\n")[0]!.trim();
    const cibleIdText = (await cibleRow.locator("td").nth(6).innerText()).split("/")[0]!.trim();

    await cibleRow.locator("input[type='checkbox']").check();
    await page.getByRole("button", { name: "Marquer produit" }).click();
    await page.getByRole("button", { name: "Confirmer (1)" }).click();

    await expect(
      page.locator("tbody tr").filter({ hasText: cibleIdText }),
    ).toHaveCount(0);

    // Remettre à l'état initial via filtre « Badge produit uniquement » pour garder la base propre
    await page.getByLabel("Filtrer par statut du badge").selectOption("AVEC");
    const ligneAvecBadge = page.locator("tbody tr").filter({ hasText: cibleIdText });
    await expect(ligneAvecBadge).toContainText(cibleNom);
    await ligneAvecBadge.getByRole("switch").click();
    await expect(page.locator("tbody tr").filter({ hasText: cibleIdText })).toHaveCount(0);
  });

  test("réglages du modèle réservés à l'ADMIN", async ({ page }) => {
    const envText = fs.existsSync(".env") ? fs.readFileSync(".env", "utf8") : "";
    const matchId = /^SEED_ADMIN_IDENTIFIANT="?([^"\r\n]+)"?/m.exec(envText);
    const matchPwd = /^SEED_ADMIN_PASSWORD="?([^"\r\n]+)"?/m.exec(envText);
    const adminId = process.env.SEED_ADMIN_IDENTIFIANT || matchId?.[1] || "admin";
    const adminPwd = process.env.SEED_ADMIN_PASSWORD || matchPwd?.[1] || "Admin@2026!";

    await page.goto("/connexion");
    await page.getByLabel("Identifiant de connexion").fill(adminId);
    await page.getByLabel("Mot de passe").fill(adminPwd);
    await page.getByRole("button", { name: "Se connecter" }).click();
    await expect(page).toHaveURL("/");

    await page.goto("/admin/parametres");
    await expect(page.getByText("Badges d'accès (Recto / Verso A4)")).toBeVisible();
    await expect(page.getByLabel("Largeur du badge (mm)")).toHaveValue("88");
    await expect(page.getByLabel("Hauteur du badge (mm)")).toHaveValue("125");

    // Vérifier la présence du bouton Réglages modèle pour l'ADMIN sur /apprenants/badges
    await page.goto("/apprenants/badges");
    await expect(page.getByRole("link", { name: "Réglages modèle" })).toBeVisible();

    // Vérifier les boutons Export PDF / Excel avec aperçu sur Apprenants et Tuteurs
    await page.goto("/apprenants");
    await expect(page.getByRole("button", { name: "Exporter PDF" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Exporter Excel" })).toBeVisible();

    await page.goto("/tuteurs");
    await expect(page.getByRole("button", { name: "Exporter PDF" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Exporter Excel" })).toBeVisible();
    await page.getByRole("button", { name: "Exporter PDF" }).click();
    await expect(page.getByText("Aperçu avant génération du PDF")).toBeVisible();
    await page.getByRole("button", { name: "Fermer" }).first().click();
  });
});
