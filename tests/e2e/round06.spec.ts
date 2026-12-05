import { expect, test } from "@playwright/test";

test("the pavilion threshold switches views and stays reversible", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/?nointro");
  const pavilion = page.getByRole("region", { name: "The Glass Pavilion" });
  await expect(pavilion.getByRole("status")).toContainText("Lakeside exterior");
  await pavilion.getByRole("button", { name: "Enter the pavilion" }).click();
  await expect(pavilion.getByRole("status")).toContainText("Ceremony aisle");
  await expect(pavilion.getByRole("img", { name: /ceremony aisle/i })).toBeVisible();
  await pavilion.getByRole("button", { name: "Back to the shore" }).click();
  await expect(pavilion.getByRole("status")).toContainText("Lakeside exterior");
});

test("the compact navigation and first concierge choice work from the keyboard", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/?intro=1");
  await expect(page.getByRole("region", { name: /film introduction/i })).toHaveCount(0);
  await expect(page.getByRole("navigation", { name: "Primary" })).toHaveCount(0);
  const menu = page.getByRole("button", { name: "Menu" });
  await menu.focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "The estate" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(menu).toBeFocused();
  await expect(menu).toHaveAttribute("aria-expanded", "false");

  await page.getByRole("link", { name: "Plan a wedding" }).click();
  const choice = page.getByRole("button", { name: /a single-day wedding/i });
  await choice.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "50 guests", exact: true })).toBeFocused();
  await expect(page.locator(".concierge__progress [aria-current='step']")).toHaveText("Guests and service");
});
