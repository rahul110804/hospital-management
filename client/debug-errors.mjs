import { chromium } from "playwright";

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });

page.on("console", (msg) => {
  console.log(`[CONSOLE ${msg.type()}]`, msg.text());
});
page.on("pageerror", (err) => {
  console.log("[PAGE ERROR]", err.message, "\n", err.stack);
});
page.on("requestfailed", (req) => {
  console.log("[REQ FAILED]", req.url(), req.failure()?.errorText);
});

await page.goto("http://localhost:5173/login", { waitUntil: "networkidle" });
await page.waitForTimeout(2000);

const html = await page.evaluate(() => document.getElementById("root").innerHTML.slice(0, 2000));
console.log("ROOT HTML:", html);

await browser.close();
