import { expect, test } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import path from "node:path";

const artifacts = path.resolve(process.env.VG_REVIEW_ARTIFACTS ?? "artifacts");
const reviewPause = process.env.VG_REVIEW_ARTIFACTS ? 1_600 : 450;

async function captureFilmThenSkip(page: import("@playwright/test").Page, file: string) {
  const film = page.getByRole("region", { name: /film introduction/i });
  try {
    await film.waitFor({ state: "visible", timeout: 1_500 });
  } catch {
    return;
  }
  await page.waitForTimeout(1_400);
  await page.screenshot({ path: path.join(artifacts, file) });
  await page
    .getByRole("button", { name: /skip introduction/i })
    .click({ timeout: 2_500 })
    .catch(() => {});
  await expect(film).toBeHidden({ timeout: 5_000 });
}

test.use({
  viewport: { width: 1440, height: 900 },
  actionTimeout: 15_000,
  navigationTimeout: 30_000,
  video: {
    mode: "on",
    size: { width: 960, height: 540 },
    fps: 25,
  },
});

/**
 * A single recorded journey through the whole product: the estate film, the
 * concierge, the live estimate, the proposal ledger, package comparison, the
 * tour brief and the spatial rotunda — then back to the arrival page to prove
 * the film does not replay.
 */
test("records the customer journey", async ({ page }) => {
  test.setTimeout(300_000);
  await mkdir(artifacts, { recursive: true });

  // ?intro=1 forces the film past the automation gate so the journey records it
  await page.goto("/?intro=1");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Through the glass.");

  const opening = page.getByRole("region", { name: /film introduction/i });
  await expect(opening).toBeVisible();
  await expect(page.locator(".glass-threshold__stage")).toHaveAttribute("data-playing", "true");
  await page.screenshot({ path: path.join(artifacts, "vistaglass-arrival-film.png") });
  await expect(page.getByRole("status").filter({ hasText: "Ceremony aisle" })).toBeVisible();
  await expect(opening).toHaveCount(0, { timeout: 10_000 });
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(artifacts, "vistaglass-arrival-desktop.png") });

  // the concierge
  await page.locator("#concierge").scrollIntoViewIfNeeded();
  await page.getByRole("button", { name: /a single-day wedding/i }).click();
  await page.getByRole("button", { name: /^140 guests$/ }).click();
  await page.getByRole("button", { name: /all-inclusive/i }).click();
  await page.getByRole("button", { name: /^Peak Saturday · 16 October 2027$/ }).click();
  await expect(page.locator(".concierge__quote")).toBeVisible({ timeout: 10_000 });
  await page.waitForTimeout(reviewPause);
  await page.screenshot({ path: path.join(artifacts, "vistaglass-concierge.png") });

  // the proposal ledger
  await page.getByRole("link", { name: /open this proposal/i }).click();
  await expect(page).toHaveURL(/\/proposal/);
  await expect(page.getByTestId("proposal-total")).toContainText("$34,365.20");
  await page.waitForTimeout(reviewPause);
  await page.screenshot({ path: path.join(artifacts, "vistaglass-proposal-desktop.png") });

  // package comparison
  await page.goto("/packages");
  await page.getByRole("checkbox", { name: /add to compare/i }).first().click();
  await expect(page.locator(".compare-table")).toBeVisible({ timeout: 10_000 });
  await page.locator(".compare-table").scrollIntoViewIfNeeded();
  await page.waitForTimeout(reviewPause);
  await page.screenshot({ path: path.join(artifacts, "vistaglass-packages-desktop.png") });

  // tour brief
  await page.goto("/tour");
  await page.locator('input[autocomplete="name"]').fill("Alex and Jordan");
  await page.locator('input[autocomplete="email"]').fill("alex@example.com");
  await page.getByRole("button", { name: /prepare my visit/i }).click();
  await expect(page.getByRole("heading", { name: /ready for the visit/i })).toBeVisible();
  await page.locator(".tour-brief").scrollIntoViewIfNeeded();
  await page.waitForTimeout(reviewPause);
  await page.screenshot({ path: path.join(artifacts, "vistaglass-tour-brief.png") });

  // the estate rotunda
  await page.goto("/estate");
  await page.locator(".rotor-stage").scrollIntoViewIfNeeded();
  await page.getByRole("button", { name: /next space/i }).click();
  await page.waitForTimeout(reviewPause);
  await page.screenshot({ path: path.join(artifacts, "vistaglass-estate-rotunda-desktop.png") });

  // the interactive model of the pavilion
  await page.goto("/model");
  await expect(page.locator(".model-stage__loader")).toHaveCount(0, { timeout: 30_000 });
  await page.locator(".model-stage").scrollIntoViewIfNeeded();
  await page.waitForTimeout(1_400);
  await page.screenshot({ path: path.join(artifacts, "vistaglass-model-journey.png") });
  await page.getByRole("button", { name: "Roofline", exact: true }).click();
  await page.waitForTimeout(reviewPause);
  await page.getByRole("button", { name: "Ceremony aisle", exact: true }).click();
  await page.waitForTimeout(reviewPause);

  // returning to the arrival page must not replay the film
  await page.goto("/");
  await expect(page.getByRole("region", { name: /film introduction/i })).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.waitForTimeout(700);
  // The recording itself is written by Playwright to artifacts/journey-video on
  // teardown; the release script copies the newest file to vistaglass-journey.webm.
});

test("records the mobile arrival and concierge", async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  await captureFilmThenSkip(page, "vistaglass-arrival-film-mobile.png");
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(artifacts, "vistaglass-arrival-desktop-mobile.png") });

  await page.locator("#concierge").scrollIntoViewIfNeeded();
  await page.getByRole("button", { name: /an intimate ceremony/i }).click();
  await page.getByRole("button", { name: /^20 guests$/ }).click();
  await page.getByRole("button", { name: /winter saturday/i }).first().click().catch(() => {});
  await expect(page.locator(".concierge__quote")).toBeVisible({ timeout: 10_000 });
  await page.locator(".concierge__quote").scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(artifacts, "vistaglass-concierge-mobile.png") });
});
