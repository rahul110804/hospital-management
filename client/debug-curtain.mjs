import { chromium } from "playwright";

const browser = await chromium.launch();

for (const path of ["/login", "/register"]) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto(`http://localhost:5173${path}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1200);

  const info = await page.evaluate(() => {
    const all = [...document.querySelectorAll("h2")].map((h) => {
      const r = h.getBoundingClientRect();
      const cs = getComputedStyle(h);
      return {
        text: h.textContent,
        x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height),
        display: cs.display, opacity: cs.opacity, visibility: cs.visibility,
        ancestors: (() => {
          let out = [];
          let p = h.parentElement;
          for (let i = 0; p && i < 4; i++, p = p.parentElement) {
            const cr = p.getBoundingClientRect();
            const ccs = getComputedStyle(p);
            out.push({ cls: p.className.slice(0, 70), x: Math.round(cr.x), w: Math.round(cr.width), transform: ccs.transform, overflow: ccs.overflow });
          }
          return out;
        })(),
      };
    });
    return all;
  });

  console.log("=== " + path + " ===");
  console.log(JSON.stringify(info, null, 2));
  await page.close();
}

await browser.close();
