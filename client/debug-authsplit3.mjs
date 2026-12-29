import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const reqs = [];
page.on("response", (r) => { if (r.status() >= 400) reqs.push({ status: r.status(), url: r.url() }); });
page.on("requestfailed", (r) => reqs.push({ failed: true, url: r.url() }));
await page.goto("http://localhost:5173/login", { waitUntil: "networkidle" });
await page.waitForTimeout(1000);
console.log("NON-200:", JSON.stringify(reqs, null, 2));

// Which sub-note text exists in the DOM, exactly?
const variants = await page.evaluate(() => {
  const nodes = [...document.querySelectorAll("*")].filter(e => e.children.length === 0 && e.textContent.includes("Multi-branch"));
  return nodes.map(n => JSON.stringify(n.textContent));
});
console.log("SUBNOTE NODES:", variants);

// Visibility check helper
const vis = await page.evaluate(() => {
  const out = [];
  for (const el of document.querySelectorAll("h2, p")) {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    if (el.textContent.includes("Precision") || el.textContent.includes("Multi-branch")) {
      out.push({ text: el.textContent.slice(0, 60), x: Math.round(r.x), w: Math.round(r.width), y: Math.round(r.y), h: Math.round(r.height), vis: cs.visibility, op: cs.opacity, display: cs.display });
    }
  }
  return out;
});
console.log("QUOTE PANEL BOXES:", JSON.stringify(vis, null, 2));

await browser.close();