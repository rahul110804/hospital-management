import { chromium } from "playwright";

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
await page.goto("http://localhost:5173/login", { waitUntil: "networkidle" });
await page.waitForTimeout(1500);

const info = await page.evaluate(() => {
  const root = document.getElementById("root");
  const cs = getComputedStyle(root);
  const result = {
    root: {
      tag: root?.tagName,
      className: root?.className,
      height: root?.offsetHeight,
      display: cs.display,
      minHeight: cs.minHeight,
    },
    bodyText: document.body.innerText?.slice(0, 500),
    htmlText: document.documentElement.innerText?.slice(0, 500),
    svgCount: document.querySelectorAll("svg").length,
    inputs: document.querySelectorAll("input").length,
    buttons: document.querySelectorAll("button").length,
    headings: [...document.querySelectorAll("h1, h2")].map((h) => ({
      text: h.textContent,
      tag: h.tagName,
    })),
  };
  return result;
});

console.log(JSON.stringify(info, null, 2));

// Check if body has any non-background painted content
const rects = await page.evaluate(() => {
  return [...document.querySelectorAll("*")].map((el) => {
    const r = el.getBoundingClientRect();
    return {
      tag: el.tagName,
      cls: (el.className?.toString() || "").slice(0, 80),
      x: Math.round(r.x),
      y: Math.round(r.y),
      w: Math.round(r.width),
      h: Math.round(r.height),
      opacity: getComputedStyle(el).opacity,
      visibility: getComputedStyle(el).visibility,
    };
  }).filter((r) => r.w > 0 && r.h > 0);
});

console.log("Non-zero size elements:", rects.length);
console.log(JSON.stringify(rects.slice(0, 40), null, 2));

await browser.close();
