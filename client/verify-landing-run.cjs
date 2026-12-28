const { chromium } = require('playwright');
(async () => {
  for (const w of [1440, 768, 390]) {
    const browser = await chromium.launch();
    const ctx = await browser.newContext({ viewport: { width: w, height: w === 390 ? 844 : 900 } });
    const page = await ctx.newPage();
    const errors = [];
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', e => errors.push(e.message));
    try {
      await page.goto('http://localhost:5181', { waitUntil: 'networkidle', timeout: 30000 });
    } catch (e) {
      console.log(w, 'PAGE LOAD FAILED:', e.message);
      await browser.close();
      continue;
    }

    const bgCount = await page.locator('img[src="/gemini-bg.png"]').count();
    const getStarted = await page.getByRole('link', { name: /Get Started/i }).count();
    const signIn = await page.getByRole('link', { name: /Sign In/i }).count();
    const homeBtn = await page.getByRole('button', { name: 'Home' }).count();
    const featuresBtn = await page.getByRole('button', { name: 'Features' }).count();
    const securityBtn = await page.getByRole('button', { name: 'Security' }).count();
    const workflowBtn = await page.getByRole('button', { name: 'Workflow' }).count();
    const featuresSec = await page.locator('#features').count();
    const workflowSec = await page.locator('#workflow').count();
    const securitySec = await page.locator('#security').count();
    const ctaSec = await page.locator('#cta').count();
    const footer = await page.locator('footer').count();

    let navClickOk = 'n/a';
    if (w >= 768 && featuresBtn > 0) {
      try {
        await page.getByRole('button', { name: 'Features' }).click();
        await page.waitForTimeout(500);
        navClickOk = page.url().includes('#features') ? 'yes' : 'no-url(' + page.url() + ')';
      } catch (e) { navClickOk = 'error:' + e.message.slice(0, 60); }
    }

    let drawer = null;
    if (w < 768) {
      const toggle = page.locator("button[aria-label='Toggle menu']");
      drawer = await toggle.count();
      if (drawer) { await toggle.click(); }
      const drawerSignIn = await page.getByRole('link', { name: /Sign In/i }).count();
      console.log(w, 'drawer-toggle:', drawer, 'drawer-signin:', drawerSignIn);
    }

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    console.log(w, 'bg:', bgCount, 'getStarted:', getStarted, 'signIn:', signIn, 'navPills:', homeBtn+featuresBtn+securityBtn+workflowBtn, 'sections:', featuresSec+workflowSec+securitySec+ctaSec+footer, 'navClick:', navClickOk, 'overflow:', overflow, 'errors:', errors.length, errors.slice(0, 3));
    await page.screenshot({ path: `C:/Users/KIIT0001/Desktop/medisync-hms/client/screenshots/landing-${w}.png`, fullPage: true });
    await browser.close();
  }
  console.log('DONE');
  process.exit(0);
})();
