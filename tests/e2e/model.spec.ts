import { expect, test } from "@playwright/test";
import path from "node:path";

const artifacts = path.resolve(process.env.VG_REVIEW_ARTIFACTS ?? "artifacts");

test.describe("model room", () => {
  test("loads the pavilion model and drives every control", async ({ page }) => {
    test.setTimeout(90_000);
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });

    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/model");

    const stage = page.locator(".model-stage");
    const canvas = page.locator(".model-stage__canvas");
    await expect(canvas).toBeVisible({ timeout: 30_000 });

    // the GLB arrives and the loader retires
    await expect(page.locator(".model-stage__loader")).toHaveCount(0, { timeout: 30_000 });
    await expect(page.getByRole("heading", { name: /the whole estate/i })).toBeVisible();

    const size = await canvas.evaluate((node) => {
      const element = node as HTMLCanvasElement;
      return { width: element.width, height: element.height };
    });
    expect(size.width).toBeGreaterThan(400);
    expect(size.height).toBeGreaterThan(300);

    await page.getByText("Orbit and lighting controls", { exact: true }).click();
    // reduced motion keeps auto-rotate off
    const rotate = page.getByRole("button", { name: /auto-rotate/i });
    await expect(rotate).toHaveAttribute("aria-pressed", "false");

    await stage.scrollIntoViewIfNeeded();
    await page.waitForTimeout(900);
    await stage.screenshot({ path: path.join(artifacts, "model-room-desktop.png") });

    // daylight / wireframe / reset
    await page.getByRole("button", { name: /^daylight$/i }).click();
    await expect(page.getByRole("button", { name: /^dusk$/i })).toBeVisible();
    await page.waitForTimeout(500);
    await stage.screenshot({ path: path.join(artifacts, "model-room-daylight.png") });

    await page.getByRole("button", { name: /wireframe/i }).click();
    await expect(page.getByRole("button", { name: /wireframe/i })).toHaveAttribute("aria-pressed", "true");
    await page.waitForTimeout(400);
    await stage.screenshot({ path: path.join(artifacts, "model-room-wireframe.png") });
    await page.getByRole("button", { name: /wireframe/i }).click();

    // orbit with the mouse
    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();
    if (box) {
      await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width * 0.68, box.y + box.height * 0.44, { steps: 18 });
      await page.mouse.up();
      await page.waitForTimeout(700);
      await stage.screenshot({ path: path.join(artifacts, "model-room-orbit.png") });
    }

    await page.getByRole("button", { name: /reset view/i }).click();
    await page.getByRole("button", { name: /auto-rotate/i }).click();
    await expect(rotate).toHaveAttribute("aria-pressed", "true");

    expect(errors).toEqual([]);
  });

  test("fits the model room on a phone", async ({ page }) => {
    test.setTimeout(90_000);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/model");
    await expect(page.locator(".model-stage__canvas")).toBeVisible({ timeout: 30_000 });
    await expect(page.locator(".model-stage__loader")).toHaveCount(0, { timeout: 30_000 });

    const stage = page.locator(".model-stage");
    await stage.scrollIntoViewIfNeeded();
    await page.waitForTimeout(800);
    await stage.screenshot({ path: path.join(artifacts, "model-room-mobile.png") });

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
  });

  test("recovers from a lost WebGL context with Try again", async ({ page }) => {
    test.setTimeout(90_000);
    await page.goto("/model");
    await expect(page.locator(".model-stage__canvas")).toBeVisible({ timeout: 30_000 });
    await expect(page.locator(".model-stage__loader")).toHaveCount(0, { timeout: 30_000 });

    const isTurning = async () => {
      const canvas = page.locator(".model-stage__canvas");
      const first = await canvas.screenshot();
      await page.waitForTimeout(700);
      const second = await canvas.screenshot();
      return Buffer.compare(first, second) !== 0;
    };

    await page.getByText("Orbit and lighting controls", { exact: true }).click();
    // auto-rotate is on by default: prove the scene turns before the loss, so
    // the retry has something visible to preserve
    await expect(page.getByRole("button", { name: /auto-rotate/i })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(await isTurning()).toBe(true);

    const lost = await page.evaluate(() => {
      const canvas = document.querySelector(".model-stage__canvas") as HTMLCanvasElement | null;
      if (!canvas) return false;
      const gl = (canvas.getContext("webgl2") || canvas.getContext("webgl")) as WebGL2RenderingContext | null;
      const ext = gl?.getExtension("WEBGL_lose_context");
      if (!ext) return false;
      ext.loseContext();
      return true;
    });
    test.skip(!lost, "WEBGL_lose_context is unavailable in this browser");

    const retry = page.getByRole("button", { name: /try again/i });
    await expect(retry).toBeVisible({ timeout: 10_000 });
    await retry.click();

    await expect(page.locator(".model-stage__error")).toHaveCount(0, { timeout: 30_000 });
    await expect(page.locator(".model-stage__loader")).toHaveCount(0, { timeout: 30_000 });
    await expect(page.locator(".model-stage__canvas")).toBeVisible();
    expect(await isTurning()).toBe(true);
  });
});
