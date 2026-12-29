import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

async function dump(route) {
  await page.goto(`http://localhost:5173${route}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(900);
  const data = await page.evaluate(() => {
    const out = [];
    for (const d of document.querySelectorAll("div.flex.flex-col.p-8")) {
      const r = d.getBoundingClientRect();
      const cs = getComputedStyle(d);
      const h1 = d.querySelector("h1")?.textContent;
      out.push({
        h1,
        ariaHidden: d.getAttribute("aria-hidden"),
        left: Math.round(r.left), top: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height),
        transform: cs.transform.slice(0, 60),
        opacity: cs.opacity,
        pointerEvents: cs.pointerEvents,
        className: d.className.slice(0, 160),
      });
    }
    return out;
  });
  console.log(`\n=== ${route} ===`);
  console.log(JSON.stringify(data, null, 2));
}

await dump("/login");
await dump("/register");
await browser.close();