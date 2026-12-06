// Records a short tour of the interactive pavilion on the hardware GPU.
import { chromium } from "@playwright/test";
import { readdir, rename, rm } from "node:fs/promises";

const DIR = "artifacts/round-10/tour-video";
await rm(DIR, { recursive: true, force: true });

const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"],
});
const context = await browser.newContext({
  viewport: { width: 1360, height: 860 },
  recordVideo: { dir: DIR, size: { width: 1280, height: 800 } },
});
const page = await context.newPage();
await page.goto("http://127.0.0.1:5173/model?tier=1");
await page.locator(".pv3-stage canvas").waitFor({ state: "visible", timeout: 60_000 });
await page.getByText("Interactive 3D").waitFor({ timeout: 60_000 });
await page.waitForTimeout(2500);

const stops = ["Roofline", "Ceremony aisle", "From the altar", "Approach"];
for (const name of stops) {
  await page.locator(".pv-stops button", { hasText: name }).click();
  await page.waitForTimeout(5200);
}
await page.locator(".pv3-mood").click();
await page.waitForTimeout(1800);
await page.locator(".pv3-turn").click();
await page.waitForTimeout(3000);
await page.locator(".pv-stops button", { hasText: "Ceremony aisle" }).click();
await page.waitForTimeout(5200);
await page.locator(".pv3-mood").click();
await page.waitForTimeout(1800);

await page.locator(".pv").scrollIntoViewIfNeeded();
await page.waitForTimeout(1500);
await context.close();
await browser.close();

const files = await readdir(DIR);
const video = files.find((file) => file.endsWith(".webm"));
if (video) await rename(`${DIR}/${video}`, "artifacts/round-10/pavilion-tour.webm");
await rm(DIR, { recursive: true, force: true });
console.log("recorded", video);
