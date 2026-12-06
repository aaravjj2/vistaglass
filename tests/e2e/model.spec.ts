import { expect, test } from "@playwright/test";
import path from "node:path";

const artifacts = path.resolve(process.env.VG_REVIEW_ARTIFACTS ?? "artifacts");

// The Round 09 pavilion replaced the earlier procedural model stage. These tests
// drive the integrated exhibit: the same four viewpoints in WebGL and in the
// Blender-plate fallback, the lighting toggle, and a real context loss.
test.describe("pavilion model room", () => {
  test("loads the Round 09 pavilion and drives every viewpoint", async ({ page }) => {
    test.setTimeout(120_000);
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });

    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/model?tier=1");

    const exhibit = page.locator(".pv");
    const canvas = page.locator(".pv3-stage canvas");
    await expect(canvas).toBeVisible({ timeout: 60_000 });
    await expect(page.getByText("Interactive 3D")).toBeVisible({ timeout: 60_000 });
    await expect(page.getByRole("heading", { name: /the whole estate/i })).toBeVisible();

    const size = await canvas.evaluate((node) => {
      const element = node as HTMLCanvasElement;
      return { width: element.width, height: element.height };
    });
    expect(size.width).toBeGreaterThan(400);
    expect(size.height).toBeGreaterThan(300);

    // reduced motion keeps the slow turn off
    const turn = page.locator(".pv3-turn");
    await expect(turn).toHaveAttribute("aria-pressed", "false");

    await exhibit.scrollIntoViewIfNeeded();
    await page.waitForTimeout(1000);
    await exhibit.screenshot({ path: path.join(artifacts, "model-room-desktop.png") });

    // each guided stop updates the pressed state and the live caption
    for (const [name, note] of [
      ["Roofline", /ridge/i],
      ["Ceremony aisle", /aisle/i],
      ["From the altar", /dais|altar/i],
    ] as const) {
      await page.locator(".pv-stops button", { hasText: name }).click();
      await expect(page.locator(".pv-stops button", { hasText: name })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await expect(page.locator(".pv-notes p")).toHaveText(note);
    }

    await page.locator(".pv-stops button", { hasText: "Approach" }).click();
    await page.waitForTimeout(1200);
    await page.locator(".pv3-mood").click();
    await expect(page.locator(".pv3-mood")).toHaveAttribute("aria-pressed", "true");
    await page.waitForTimeout(800);
    await exhibit.screenshot({ path: path.join(artifacts, "model-room-daylight.png") });
    await page.locator(".pv3-mood").click();

    // orbit with the mouse on the real canvas
    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();
    if (box) {
      await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width * 0.68, box.y + box.height * 0.44, { steps: 18 });
      await page.mouse.up();
      await page.waitForTimeout(900);
      await exhibit.screenshot({ path: path.join(artifacts, "model-room-orbit.png") });
    }

    await page.getByRole("button", { name: "Reset view" }).click();
    await page.locator(".pv3-turn").click();
    await expect(turn).toHaveAttribute("aria-pressed", "true");

    expect(errors).toEqual([]);
  });

  test("auto-rotates in 3D on arrival and pauses immediately on drag", async ({ page }) => {
    test.setTimeout(90_000);
    await page.goto("/model?tier=1");
    const canvas = page.locator(".pv3-stage canvas");
    await expect(canvas).toBeVisible({ timeout: 60_000 });
    await expect(page.getByText("Interactive 3D")).toBeVisible({ timeout: 60_000 });

    const turn = page.locator(".pv3-turn");
    await expect(turn).toHaveAttribute("aria-pressed", "true");

    const slider = page.locator(".pv3-dial");
    const h0 = await slider.getAttribute("aria-valuenow");
    await expect
      .poll(async () => await slider.getAttribute("aria-valuenow"), { timeout: 6_000 })
      .not.toBe(h0);

    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();
    if (box) {
      await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width * 0.65, box.y + box.height * 0.48, { steps: 10 });
      await page.mouse.up();
    }
    await expect(turn).toHaveAttribute("aria-pressed", "false");
  });

  test("fits the pavilion on a phone", async ({ page }) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/model?tier=1");
    await expect(page.locator(".pv3-stage canvas")).toBeVisible({ timeout: 60_000 });
    await expect(page.getByText("Interactive 3D")).toBeVisible({ timeout: 60_000 });

    const exhibit = page.locator(".pv");
    await exhibit.scrollIntoViewIfNeeded();
    await page.waitForTimeout(900);
    await exhibit.screenshot({ path: path.join(artifacts, "model-room-mobile.png") });

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
  });

  test("recovers from a lost WebGL context", async ({ page }) => {
    test.setTimeout(120_000);
    await page.goto("/model?tier=1");
    await expect(page.locator(".pv3-stage canvas")).toBeVisible({ timeout: 60_000 });
    await expect(page.getByText("Interactive 3D")).toBeVisible({ timeout: 60_000 });

    const lost = await page.evaluate(() => {
      const canvas = document.querySelector(".pv3-stage canvas") as HTMLCanvasElement | null;
      const gl = canvas?.getContext("webgl2") as WebGL2RenderingContext | null;
      const ext = gl?.getExtension("WEBGL_lose_context");
      if (!ext) return false;
      ext.loseContext();
      return true;
    });
    test.skip(!lost, "WEBGL_lose_context is unavailable in this browser");

    const banner = page.locator(".pv-banner");
    await expect(banner).toBeVisible({ timeout: 10_000 });
    await expect(banner).toContainText(/context was lost/i);

    // the user can rebuild the stage on a fresh context
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(banner).toHaveCount(0, { timeout: 60_000 });
    await expect(page.locator(".pv3-stage canvas")).toBeVisible({ timeout: 60_000 });
    await expect(page.getByText("Interactive 3D")).toBeVisible({ timeout: 60_000 });
  });

  test("shows a Round 09 plate while the model is still loading", async ({ page }) => {
    await page.route("**/vistaglass-pavilion-09.glb", (route) => route.abort());
    await page.goto("/model?tier=1");
    await expect(page.locator(".pv-photo img")).toBeVisible({ timeout: 8_000 });
    await expect(page.getByText(/Opening the model|Architectural plates/)).toBeVisible();
  });

  test("keeps the model page composed at desktop widths", async ({ page }) => {
    test.setTimeout(120_000);
    for (const width of [1440, 1280, 1024]) {
      await page.setViewportSize({ width, height: 980 });
      await page.goto("/model?tier=3");
      await expect(page.locator(".pv")).toBeVisible();
      const layout = await page.evaluate(() => {
        const box = (selector: string) => {
          const element = document.querySelector(selector);
          if (!element) return null;
          const rect = element.getBoundingClientRect();
          return { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom, width: rect.width };
        };
        return {
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          intro: box(".model-intro"),
          exhibit: box(".model-room .pv"),
        };
      });
      expect(layout.overflow, `horizontal overflow at ${width}px`).toBeLessThanOrEqual(1);
      expect(layout.intro, `intro visible at ${width}px`).not.toBeNull();
      expect(layout.exhibit, `exhibit visible at ${width}px`).not.toBeNull();
      if (layout.intro && layout.exhibit) {
        expect(layout.exhibit.top, `exhibit overlaps the intro at ${width}px`).toBeGreaterThanOrEqual(
          layout.intro.bottom - 1,
        );
        expect(layout.exhibit.width, `exhibit spans the stage at ${width}px`).toBeGreaterThanOrEqual(width * 0.8);
      }
    }
    await page.setViewportSize({ width: 1440, height: 980 });
    await page.goto("/model?tier=3");
    await expect(page.locator(".pv")).toBeVisible();
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(artifacts, "model-room-page.png"), fullPage: true });
  });

  test("serves Blender plates with the same viewpoints when 3D is unavailable", async ({ page }) => {
    await page.goto("/model?tier=3");

    const exhibit = page.locator(".pv");
    await expect(exhibit).toHaveAttribute("data-tier", "3");
    await expect(page.getByText("Architectural plates")).toBeVisible();
    await expect(page.locator(".pv3-stage canvas")).toHaveCount(0);

    const plate = page.locator(".pv-photo img");
    await expect(plate).toBeVisible();
    await expect(plate).toHaveAttribute("src", /09-render-exterior-blue-hour\.webp$/);
    await expect(page.getByRole("button", { name: "Retry 3D" })).toBeVisible();

    await page.locator(".pv-stops button", { hasText: "Roofline" }).click();
    await expect(plate).toHaveAttribute("src", /09-render-roof-structure\.webp$/);
    await page.locator(".pv-stops button", { hasText: "Ceremony aisle" }).click();
    await expect(plate).toHaveAttribute("src", /09-render-interior-ceremony\.webp$/);
    await page.locator(".pv-stops button", { hasText: "From the altar" }).click();
    await expect(plate).toHaveAttribute("src", /09-render-cutaway\.webp$/);

    // daylight selects the daylight Blender render of the same viewpoint
    await page.locator(".pv-stops button", { hasText: "Approach" }).click();
    await page.getByRole("button", { name: /^Daylight$/ }).click();
    await expect(plate).toHaveAttribute("src", /09-render-exterior-day\.webp$/);

    // returning to dusk Approach exposes the interactive 36-angle Blender turntable
    await page.getByRole("button", { name: /^Evening$/ }).click();
    await expect(plate).toHaveAttribute("src", /09-render-exterior-blue-hour\.webp$/);
    await page.getByRole("button", { name: "Turn right" }).click();
    await expect(plate).toHaveAttribute("src", /\/atelier-assets\/turntable\/frame-01\.webp$/);

    await exhibit.screenshot({ path: path.join(artifacts, "model-room-plates.png") });
  });

  test("explains a missing WebGL2 and offers no dead retry", async ({ page }) => {
    await page.addInitScript(`
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
        if (type === "webgl2" || type === "webgl") return null;
        return original.apply(this, [type, ...rest]);
      };
    `);
    await page.goto("/model");

    await expect(page.locator(".pv")).toHaveAttribute("data-tier", "3");
    await expect(page.getByText("Architectural plates", { exact: true })).toBeVisible();
    await expect(page.getByText(/This browser has no WebGL2/).first()).toBeVisible();
    await expect(page.locator(".pv3-stage canvas")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Retry 3D" })).toHaveCount(0);
    await expect(page.locator(".pv-photo img")).toBeVisible();
  });

  test("names a failed decoder instead of blaming the model", async ({ page }) => {
    test.setTimeout(60_000);
    await page.route("**/draco_decoder.wasm", (route) => route.abort());
    await page.goto("/model?tier=1");

    await expect(page.getByText(/model decoder failed/i).first()).toBeVisible({ timeout: 30_000 });
    await expect(page.locator(".pv")).toHaveAttribute("data-tier", "3");
    await page.locator(".pv-diag summary").click();
    await expect(page.getByText(/decoder-error —/)).toBeVisible();
  });

  test("runs the lightweight WebGL2 tier", async ({ page }) => {
    test.setTimeout(90_000);
    await page.goto("/model?tier=2");

    await expect(page.locator(".pv")).toHaveAttribute("data-tier", "2");
    await expect(page.getByText("Interactive 3D")).toBeVisible({ timeout: 30_000 });
    await expect(page.locator(".pv3-stage canvas")).toBeVisible();
    await expect(page.getByText(/Tier 2 · live/)).toBeVisible();
    await expect(page.locator(".pv-photo")).toHaveCSS("opacity", "0");
  });
});
