import { expect, test } from "@playwright/test";

// No question is submitted: e2e tests never call a model.
test("nav Ask link opens the ask page with an empty form", async ({ page }) => {
  await page.goto("/dashboard");
  await page.getByRole("navigation").getByRole("link", { name: "Ask", exact: true }).click();
  await expect(page).toHaveURL(/\/ask$/);
  await expect(page.getByRole("heading", { name: "Ask", level: 1 })).toBeVisible();

  const box = page.getByLabel("Your question");
  const button = page.getByRole("button", { name: "Ask" });
  await expect(button).toBeDisabled();
  await box.fill("What is the salary?");
  await expect(button).toBeEnabled();
});
