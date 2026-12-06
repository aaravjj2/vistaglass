// Round 10 GPU verification. Real Chrome on the local machine, hardware ANGLE/D3D11,
// no mocked WebGL. Writes screenshots and a short recording into artifacts/round-10.
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const OUT = "artifacts/round-10";
await mkdir(OUT, { recursive: true });

const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--enable-unsafe-webgpu"],
});
// Stills only: the tour recording is produced by record.mjs so this script leaves
// no large video files behind in the workspace.
const context = await browser.newContext({ viewport: { width: 1440, height: 980 } });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
page.on("console", (message) => {
  if (message.type() === "error") errors.push(`console: ${message.text()}`);
});

async function report(label) {
  return page.evaluate((tag) => {
    const canvas = document.querySelector(".pv3-stage canvas");
    const diag = Array.from(document.querySelectorAll(".pv-diag dd")).map((node) => node.textContent.trim());
    return {
      tag,
      tier: document.querySelector(".pv")?.getAttribute("data-tier"),
      stop: document.querySelector(".pv")?.getAttribute("data-stop"),
      badge: document.querySelector(".pv-top span")?.textContent.trim(),
      note: document.querySelector(".pv-notes p")?.textContent?.slice(0, 90),
      canvas: canvas ? { css: [canvas.clientWidth, canvas.clientHeight], px: [canvas.width, canvas.height] } : null,
      diag,
    };
  }, label);
}

await page.goto("http://127.0.0.1:5173/model?tier=1");
await page.locator(".pv3-stage canvas").waitFor({ state: "visible", timeout: 60_000 });
await page.getByText("Interactive 3D").waitFor({ timeout: 60_000 });
await page.waitForTimeout(1200);
const capability = await page.evaluate(() => {
  const gl = document.createElement("canvas").getContext("webgl2");
  const dbg = gl?.getExtension("WEBGL_debug_renderer_info");
  return dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : "unknown";
});
console.log("RENDERER", capability);
console.log("APPROACH", JSON.stringify(await report("approach")));
await page.locator(".pv").screenshot({ path: `${OUT}/gpu-approach.png` });

const stops = [
  ["roof", "Roofline"],
  ["nave", "Ceremony aisle"],
  ["altar", "From the altar"],
];
for (const [id, name] of stops) {
  await page.locator(".pv-stops button", { hasText: name }).click();
  await page.waitForTimeout(6000);
  console.log(id.toUpperCase(), JSON.stringify(await report(id)));
  await page.locator(".pv").screenshot({ path: `${OUT}/gpu-${id}.png` });
}

// Back to the exterior, then daylight.
await page.locator(".pv-stops button", { hasText: "Approach" }).click();
await page.waitForTimeout(6000);
await page.locator(".pv3-mood").click();
await page.waitForTimeout(1500);
console.log("DAYLIGHT", JSON.stringify(await report("daylight")));
await page.locator(".pv").screenshot({ path: `${OUT}/gpu-daylight.png` });

// Drag to rotate on the real canvas.
const box = await page.locator(".pv3-stage canvas").boundingBox();
if (box) {
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.72, box.y + box.height * 0.46, { steps: 24 });
  await page.mouse.up();
  await page.waitForTimeout(900);
}
await page.locator(".pv").screenshot({ path: `${OUT}/gpu-dragged.png` });

// Zoom and reset.
await page.locator(".pv3-stage canvas").hover();
await page.mouse.wheel(0, -320);
await page.waitForTimeout(700);
await page.getByRole("button", { name: "Reset view" }).click();
await page.waitForTimeout(1600);

// Context loss: the stage must say so, then recover when the context is restored.
const lostAndRestored = await page.evaluate(async () => {
  const canvas = document.querySelector(".pv3-stage canvas");
  const gl = canvas?.getContext("webgl2");
  const ext = gl?.getExtension("WEBGL_lose_context");
  if (!ext) return "unsupported";
  ext.loseContext();
  await new Promise((resolve) => setTimeout(resolve, 700));
  const banner = document.querySelector(".pv-banner")?.textContent?.trim() ?? null;
  ext.restoreContext();
  await new Promise((resolve) => setTimeout(resolve, 1600));
  return { banner, cleared: !document.querySelector(".pv-banner") };
});
console.log("CONTEXT", JSON.stringify(lostAndRestored));

// Lightweight tier.
await page.goto("http://127.0.0.1:5173/model?tier=2");
await page.locator(".pv3-stage canvas").waitFor({ state: "visible", timeout: 60_000 });
await page.getByText("Interactive 3D").waitFor({ timeout: 60_000 });
await page.waitForTimeout(1500);
console.log("TIER2", JSON.stringify(await report("tier2")));
await page.locator(".pv").screenshot({ path: `${OUT}/gpu-tier2.png` });

// Non-WebGL plates.
await page.goto("http://127.0.0.1:5173/model?tier=3");
await page.locator(".pv").waitFor({ state: "visible" });
await page.waitForTimeout(900);
console.log("TIER3", JSON.stringify(await report("tier3")));
await page.locator(".pv").screenshot({ path: `${OUT}/plates-approach.png` });
await page.locator(".pv-stops button", { hasText: "Ceremony aisle" }).click();
await page.waitForTimeout(400);
await page.locator(".pv").screenshot({ path: `${OUT}/plates-nave.png` });
await page.locator(".pv-stops button", { hasText: "Approach" }).click();
await page.getByRole("button", { name: /Daylight/ }).click();
await page.waitForTimeout(500);
console.log("TIER3-DAY", JSON.stringify(await report("tier3-day")));
await page.locator(".pv").screenshot({ path: `${OUT}/plates-daylight.png` });

// Homepage integration.
await page.goto("http://127.0.0.1:5173/");
await page.locator("#pavilion").scrollIntoViewIfNeeded();
await page.waitForTimeout(2500);
const home = await page.evaluate(() => ({
  present: !!document.querySelector("#pavilion .pv"),
  model: document.querySelector("#pavilion .pv")?.getAttribute("data-tier"),
  heading: document.querySelector("#pavilion h2")?.textContent?.trim(),
}));
console.log("HOME", JSON.stringify(home));
await page.screenshot({ path: `${OUT}/homepage-pavilion.png` });

// Mobile layout, real Chrome, both tiers.
for (const [name, url] of [["mobile-3d", "/model?tier=1"], ["mobile-plates", "/model?tier=3"]]) {
  const mobile = await context.newPage();
  await mobile.setViewportSize({ width: 390, height: 844 });
  await mobile.goto(`http://127.0.0.1:5173${url}`);
  await mobile.locator(".pv").waitFor({ state: "visible" });
  await mobile.getByText("Interactive 3D").waitFor({ timeout: 30_000 }).catch(() => {});
  await mobile.waitForTimeout(1200);
  const overflow = await mobile.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  console.log(name.toUpperCase(), JSON.stringify({ overflow }));
  await mobile.locator(".pv").screenshot({ path: `${OUT}/${name}.png` });
  await mobile.close();
}

await page.goto("http://127.0.0.1:5173/model?tier=1");
await page.getByText("Interactive 3D").waitFor({ timeout: 60_000 });
await page.locator(".pv3-stage canvas").click();
await page.waitForTimeout(1500);
await page.locator(".pv-stops button", { hasText: "Roofline" }).click();
await page.waitForTimeout(4500);
await page.locator(".pv-stops button", { hasText: "Ceremony aisle" }).click();
await page.waitForTimeout(5000);
await page.locator(".pv3-mood").click();
await page.waitForTimeout(1500);
await page.locator(".pv-stops button", { hasText: "From the altar" }).click();
await page.waitForTimeout(5000);
await page.locator(".pv-stops button", { hasText: "Approach" }).click();
await page.waitForTimeout(4000);
await page.locator(".pv3-turn").click();
await page.waitForTimeout(2500);

console.log("ERRORS", JSON.stringify(errors));
await context.close();
await browser.close();
