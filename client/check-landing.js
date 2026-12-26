const { chromium } = require('playwright');
(async () => {
  for (const w of [1440,768,390]) {
    const browser = await chromium.launch();
    const ctx = await browser.newContext({ viewport: { width: w, height: 900 } });
    const page = await ctx.newPage();
    const errors = [];
    page.on('console', m => { if (m.type()==='error') errors.push(m.text()); });
    page.on('pageerror', e => errors.push(e.message));
    await page.goto('http://localhost:5174', { waitUntil: 'networkidle' });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    console.log(w, 'overflow:', overflow, 'errors:', errors.length, errors.slice(0,3));
    await page.screenshot({ path: `C:/Users/KIIT0001/Desktop/medisync-hms/client/screenshots/landing-${w}.png`, fullPage: true });
    await browser.close();
  }
  console.log('DONE');
  process.exit(0);
})();
