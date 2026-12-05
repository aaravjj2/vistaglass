import { expect, test } from "@playwright/test";

const filmRegion = (page: import("@playwright/test").Page) =>
  page.getByRole("region", { name: /film introduction/i });

// The arrival film is an introduction, never a gate: if it is on screen it must
// offer a skip control, and one is enough to return to the hero.
async function dismissIntro(page: import("@playwright/test").Page) {
  const film = filmRegion(page);
  try {
    await film.waitFor({ state: "visible", timeout: 1_200 });
  } catch {
    return;
  }
  try {
    await page.getByRole("button", { name: /skip introduction/i }).click({ timeout: 2_500 });
  } catch {
    // the overlay may have retired on its own (media error or hard ceiling)
  }
  await expect(film).toBeHidden({ timeout: 5_000 });
}

test.describe("Vistaglass arrival experience", () => {
  test("opens with the estate hero and reaches the proposal studio", async ({ page }) => {
    await page.goto("/");
    await dismissIntro(page);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "Through the glass.",
    );
    await expect(page.locator(".glass-threshold__image--shore")).toHaveAttribute(
      "src",
      "/through-the-glass/shore.webp",
    );
    await expect(page.getByText("Conceptual architectural visualization · fictional estate").first()).toBeVisible();

    await page.getByRole("link", { name: /begin your proposal/i }).click();
    await expect(page).toHaveURL(/\/proposal$/);
    await expect(page.getByRole("heading", { name: /a considered estimate/i })).toBeVisible();
    await expect(page.getByTestId("proposal-total")).toContainText("$34,365.20");
    await expect(page.getByTestId("proposal-total")).toContainText("$34,532.64");
  });

  test("introduces the estate film once, skippably, and never replays it", async ({ page }) => {
    // ?intro=1 forces the film past the automation gate, so this proves it plays.
    await page.goto("/?intro=1");
    const film = filmRegion(page);
    await expect(film).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole("button", { name: /skip introduction/i })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(film).toBeHidden({ timeout: 5_000 });
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    await page.goto("/estate");
    await page.goto("/");
    await expect(filmRegion(page)).toHaveCount(0);
  });

  test("recalculates live and pivots from Saturday to Friday", async ({ page }) => {
    await page.goto("/proposal");
    await expect(page.getByTestId("proposal-total")).toContainText("$34,365.20");

    const guests = page.getByTestId("guest-count");
    await guests.fill("225");
    await expect(page.getByTestId("proposal-total")).toContainText("$43,033.50", {
      timeout: 10_000,
    });
    await expect(page.getByTestId("proposal-total")).toContainText("$43,302.60");

    await guests.fill("140");
    await expect(page.getByTestId("proposal-total")).toContainText("$34,365.20");
    await page.getByRole("button", { name: /a winter date/i }).click();
    await expect(page.getByTestId("proposal-total")).toContainText("$32,617.20");
    await expect(page.getByTestId("proposal-total")).toContainText("$32,784.64");
    await page.getByRole("button", { name: /reset proposal/i }).click();
    await expect(page.getByTestId("proposal-total")).toContainText("$34,365.20");
    await page.getByRole("button", { name: /use friday/i }).click();
    await expect(page.getByTestId("proposal-total")).toContainText("$33,277.20", {
      timeout: 10_000,
    });
    await expect(page.getByTestId("proposal-total")).toContainText("$33,444.64");
  });

  test("keeps the pricing boundary on the server", async ({ request }) => {
    const health = await request.get("/api/health");
    expect(health.ok()).toBeTruthy();
    expect(await health.json()).toMatchObject({
      status: "ok",
      pricingVersion: "vistaglass-prd-2026-12-04",
    });

    const catalogue = await request.get("/api/catalog");
    expect(catalogue.ok()).toBeTruthy();
    const body = (await catalogue.json()) as { packages: unknown[]; maxEventCapacity: number };
    expect(body.packages).toHaveLength(6);
    expect(body.maxEventCapacity).toBe(225);
  });

  test("turns the estate rotunda in three dimensions", async ({ page }) => {
    await page.goto("/estate");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Twenty acres");

    const stage = page.locator(".rotor-stage");
    await stage.scrollIntoViewIfNeeded();
    await expect(page.locator(".rotor-panel--active")).toHaveAttribute("aria-label", /00/);

    await page.getByRole("button", { name: /next space/i }).click();
    await expect(page.locator(".rotor-caption h3")).toHaveText("The Glass Pavilion");
    await expect(page.locator(".rotor-panel--active")).toHaveAttribute("aria-label", /01/);

    await page.getByRole("button", { name: /previous space/i }).click();
    await expect(page.locator(".rotor-caption h3")).toHaveText("The arrival");
  });

  test("compares packages and prepares a tour brief", async ({ page }) => {
    await page.goto("/packages");
    await expect(page.locator(".pk-band[aria-labelledby]")).toHaveCount(6);
    await page.getByRole("checkbox", { name: /add to compare/i }).first().click();
    await expect(page.locator(".compare-table")).toBeVisible();

    await page.goto("/tour");
    await page.locator('input[autocomplete="name"]').fill("Alex and Jordan");
    await page.locator('input[autocomplete="email"]').fill("alex@example.com");
    await page.getByRole("button", { name: /prepare my visit/i }).click();
    await expect(page.getByRole("heading", { name: /ready for the visit/i })).toBeVisible();
    await expect(page.locator(".tour-brief__summary")).toContainText("In-person tour");
    await expect(page.locator(".tour-brief__note strong")).toHaveText("Not a booking.");
  });

  test("keeps the mobile proposal free of horizontal overflow", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/proposal");
    await expect(page.getByTestId("proposal-total")).toContainText("$34,365.20");

    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth + 1);

    const summary = page.locator(".mobile-summary");
    await expect(summary).toBeVisible();
    await expect(summary).toContainText("View proposal");
  });

  test("keeps every route free of horizontal overflow on mobile", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    for (const route of ["/", "/estate", "/packages", "/proposal", "/tour"]) {
      await page.goto(route);
      await dismissIntro(page);
      const overflow = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      expect(overflow.scrollWidth, `horizontal overflow on ${route}`).toBeLessThanOrEqual(
        overflow.innerWidth + 1,
      );
    }
  });
});
