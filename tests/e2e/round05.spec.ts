import { expect, test } from "@playwright/test";

test("the proposal stays usable during the opening film", async ({ page }) => {
  await page.goto("/?intro=1");
  await expect(page.getByRole("region", { name: /film introduction/i })).toBeVisible();
  const proposal = page.getByRole("link", { name: /begin your proposal/i });
  await proposal.click({ trial: true, timeout: 1_500 });
});

test("guided pavilion views update the exhibit caption", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/model");
  const canvas = page.locator(".model-stage__canvas");
  await expect(page.locator(".model-stage__loader")).toHaveCount(0);
  const roof = page.getByRole("button", { name: "Roofline", exact: true });
  await expect(roof).toBeEnabled();
  const approach = await canvas.screenshot();
  await roof.click();
  await expect(roof).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("status").filter({ hasText: /ridge/i })).toBeVisible();
  expect(await canvas.screenshot()).not.toEqual(approach);
});

test("the estate still and actions survive an unavailable arrival film", async ({ page }) => {
  await page.route("**/glass-and-water.mp4", (route) => route.abort());
  await page.goto("/?intro=1");
  await expect(page.getByRole("region", { name: /film introduction/i })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /begin your proposal/i })).toBeVisible();
  await expect(page.locator(".journal-cover__media img")).toBeVisible();
});
