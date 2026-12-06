import { expect, test } from "@playwright/test";

test("the proposal stays usable during the opening film", async ({ page }) => {
  await page.goto("/?intro=1");
  await expect(page.getByRole("region", { name: /film introduction/i })).toBeVisible();
  const proposal = page.getByRole("link", { name: /begin your proposal/i });
  await proposal.click({ trial: true, timeout: 1_500 });
});

test("guided pavilion views update the exhibit caption", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/model?tier=1");
  const canvas = page.locator(".pv3-stage canvas");
  await expect(canvas).toBeVisible({ timeout: 60_000 });
  const roof = page.locator(".pv-stops button", { hasText: "Roofline" });
  await expect(roof).toBeEnabled();
  const approach = await canvas.screenshot();
  await roof.click();
  await expect(roof).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".pv-notes p")).toHaveText(/ridge/i);
  await expect.poll(async () => Buffer.compare(await canvas.screenshot(), approach), {
    timeout: 15_000,
  }).not.toBe(0);
});

test("the estate still and actions survive an unavailable arrival film", async ({ page }) => {
  await page.route("**/glass-and-water.mp4", (route) => route.abort());
  await page.goto("/?intro=1");
  await expect(page.getByRole("region", { name: /film introduction/i })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /begin your proposal/i })).toBeVisible();
  await expect(page.locator(".journal-cover__media img")).toBeVisible();
});
