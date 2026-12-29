import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto("http://localhost:5173/login", { waitUntil: "networkidle" });
await page.waitForTimeout(900);

const info = await page.evaluate(() => {
  const pw = [...document.querySelectorAll('input[type="password"]')];
  return pw.map((p, i) => {
    const wrapper = p.parentElement;
    const btn = wrapper.querySelector("button");
    const demo = document.querySelector('button.flex-1.inline-flex.items-center.justify-center.gap-1\\.5');
    return {
      i,
      type: p.type,
      wrapperClass: wrapper.className,
      btnPresent: !!btn,
      btnText: btn?.innerText,
      btnClass: btn?.className?.slice(0, 80),
      demoPresent: !!demo,
      demoText: demo?.innerText,
    };
  });
});
console.log(JSON.stringify(info, null, 2));

// Real click on the eye by clicking its box via bounding box (not locator)
const pw2 = page.locator('input[type="password"]').nth(0);
const wrapperBox = await pw2.evaluate((el) => {
  const btn = el.parentElement.querySelector("button");
  const r = btn.getBoundingClientRect();
  return { x: r.x, y: r.y, w: r.width, h: r.height };
});
console.log("eye box:", wrapperBox);
await page.mouse.click(wrapperBox.x + wrapperBox.w / 2, wrapperBox.y + wrapperBox.h / 2);
await page.waitForTimeout(300);
console.log("type after real click:", await pw2.getAttribute("type"));

// Demo buttons: click by text + visibility
const demo = page.locator('button.flex-1.inline-flex.items-center.justify-center.gap-1\\.5');
console.log("demo count:", await demo.count());
await demo.nth(0).click();
await page.waitForTimeout(300);
const vals = await page.evaluate(() => [...document.querySelectorAll("input[type=email], input[type=password]")].map(i => i.value));
console.log("after click values:", vals);
await browser.close();