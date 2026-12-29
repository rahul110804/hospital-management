import { chromium } from "playwright";

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
await page.goto("http://localhost:5173/login", { waitUntil: "networkidle" });
await page.waitForTimeout(2000);

// Inspect each auth panel layer's opacity/visibility/transform
const panels = await page.evaluate(() => {
  const root = document.querySelector(".min-h-screen > div.relative");
  if (!root) return "no card";
  const card = root.querySelector("div.rounded-3xl");
  if (!card) return "no rounded-3xl";
  return [...card.children].map((child) => {
    const cs = getComputedStyle(child);
    return {
      cls: child.className?.toString().slice(0, 120),
      opacity: cs.opacity,
      visibility: cs.visibility,
      pointerEvents: cs.pointerEvents,
      position: cs.position,
      transform: cs.transform,
      translateX: cs.translate,
      hasContent: child.innerText?.length > 0,
    };
  });
});

console.log("PANEL STATES:", JSON.stringify(panels, null, 2));

// Screenshot
await page.screenshot({ path: "login-1280.png" });
console.log("screenshot saved");

await browser.close();
