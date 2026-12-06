import { expect, test } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import path from "node:path";

const artifacts = path.resolve(process.env.VG_REVIEW_ARTIFACTS ?? "artifacts");

async function loadEveryImage(page: import("@playwright/test").Page) {
  await page.evaluate(async () => {
    for (const image of Array.from(document.images)) image.loading = "eager";
    const height = document.body.scrollHeight;
    for (let y = 0; y < height; y += 700) {
      window.scrollTo(0, y);
      await new Promise((resolve) => window.setTimeout(resolve, 70));
    }
    window.scrollTo(0, 0);
    const deadline = Date.now() + 6_000;
    while (
      Array.from(document.images).some((image) => !image.complete) &&
      Date.now() < deadline
    ) {
      await new Promise((resolve) => window.setTimeout(resolve, 120));
    }
  });
  await page.waitForTimeout(350);
}

test("capture the arrival, estate, packages and proposal surfaces", async ({ page }) => {
  await mkdir(artifacts, { recursive: true });
  await page.emulateMedia({ reducedMotion: "reduce" });

  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.screenshot({ path: path.join(artifacts, "vistaglass-arrival.png") });
  await loadEveryImage(page);
  await page.screenshot({
    path: path.join(artifacts, "vistaglass-arrival-full.png"),
    fullPage: true,
  });

  await page.locator(".cinema").scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  await page.locator(".cinema").screenshot({
    path: path.join(artifacts, "vistaglass-cinema.png"),
  });

  await page.goto("/estate");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Twenty acres");
  await loadEveryImage(page);
  await page.locator(".spatial-section").scrollIntoViewIfNeeded();
  await page.getByRole("button", { name: /next space/i }).click();
  await page.waitForTimeout(500);
  await page.locator(".spatial-section").screenshot({
    path: path.join(artifacts, "vistaglass-estate-rotunda.png"),
  });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(200);
  await page.screenshot({
    path: path.join(artifacts, "vistaglass-estate-full.png"),
    fullPage: true,
  });

  await page.goto("/model?tier=1");
  await expect(page.getByRole("heading", { name: /the whole estate/i })).toBeVisible();
  await expect(page.locator(".pv3-stage canvas")).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText("Interactive 3D")).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(700);
  await page.screenshot({ path: path.join(artifacts, "vistaglass-model-page.png") });

  await page.goto("/packages");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("The right package");
  await loadEveryImage(page);
  await page.screenshot({
    path: path.join(artifacts, "vistaglass-packages-full.png"),
    fullPage: true,
  });

  await page.goto("/tour");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Prepare for the visit");
  await page.screenshot({
    path: path.join(artifacts, "vistaglass-tour-full.png"),
    fullPage: true,
  });

  await page.goto("/proposal");
  await expect(page.getByTestId("proposal-total")).toContainText("$34,365.20");
  await page.screenshot({ path: path.join(artifacts, "vistaglass-proposal.png") });
  await page.screenshot({
    path: path.join(artifacts, "vistaglass-proposal-full.png"),
    fullPage: true,
  });
});

test("capture the mobile arrival, estate and proposal surfaces", async ({ page }) => {
  await mkdir(artifacts, { recursive: true });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });

  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.screenshot({ path: path.join(artifacts, "vistaglass-arrival-mobile.png") });
  await loadEveryImage(page);
  await page.screenshot({
    path: path.join(artifacts, "vistaglass-arrival-mobile-full.png"),
    fullPage: true,
  });

  await page.goto("/estate");
  await loadEveryImage(page);
  await page.locator(".rotor-stage").scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  await page.locator(".rotunda").screenshot({
    path: path.join(artifacts, "vistaglass-estate-mobile.png"),
  });

  await page.goto("/model?tier=1");
  await expect(page.locator(".pv3-stage canvas")).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText("Interactive 3D")).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(700);
  await page.screenshot({ path: path.join(artifacts, "vistaglass-model-mobile.png") });

  await page.goto("/packages");
  await loadEveryImage(page);
  await page.screenshot({ path: path.join(artifacts, "vistaglass-packages-mobile.png") });

  await page.goto("/tour");
  await page.screenshot({ path: path.join(artifacts, "vistaglass-tour-mobile.png") });

  await page.goto("/proposal");
  await expect(page.getByTestId("proposal-total")).toContainText("$34,365.20");
  await page.screenshot({ path: path.join(artifacts, "vistaglass-proposal-mobile.png") });
});
