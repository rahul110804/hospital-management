import { chromium } from "playwright";

const BASE = "http://localhost:5173";
const results = [];

const check = (name, ok, detail = "") => {
  results.push({ name, ok });
  console.log(`${ok ? "PASS" : "FAIL"} | ${name}${detail ? ` | ${detail}` : ""}`);
};

const isAuthProbe = (url) => /\/api\/auth\/(me|refresh)(\?|$|\/)/.test(url);

const browser = await chromium.launch();

/** Read the ACTIVE layer's email/password values (aria-hidden="false" is the visible layer). */
const activeValues = (page) =>
  page.evaluate(() => {
    const layer = document.querySelector('div[aria-hidden="false"]');
    if (!layer) return null;
    return [...layer.querySelectorAll("input[type=email], input[type=password]")].map((i) => i.value);
  });

/** Count forms whose layer is actually rendered (opacity > 0 and not hidden). */
const visibleFormCount = (page) =>
  page.evaluate(() => {
    return [...document.querySelectorAll("form")].filter((f) => {
      // walk up to the layer carrying aria-hidden / opacity
      let el = f;
      let opacity = 1;
      while (el && el !== document.body) {
        const cs = getComputedStyle(el);
        if (cs.opacity !== "1") opacity = Number(cs.opacity);
        if (cs.display === "none" || cs.visibility === "hidden") return false;
        el = el.parentElement;
      }
      return opacity > 0.5;
    }).length;
  });

for (const [w, h, label] of [
  [1440, 900, "1440"],
  [1024, 768, "1024"],
  [390, 844, "390"],
]) {
  for (const route of ["/login", "/register"]) {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    const consoleErrors = [];
    const responses401 = [];
    page.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text()); });
    page.on("pageerror", (e) => consoleErrors.push(String(e)));
    page.on("response", (r) => { if (r.status() === 401) responses401.push(r.url()); });

    await page.goto(`${BASE}${route}`, { waitUntil: "networkidle" });
    await page.waitForTimeout(900);

    // leftover branding — ACTIVE layer text only
    const leftovers = await page.evaluate(() => {
      const layer = document.querySelector('div[aria-hidden="false"]');
      const text = layer ? layer.innerText : document.body.innerText;
      return {
        v2: text.includes("v2.0"),
        hms: /\bHMS\b/.test(text),
        clin: /CLINICAL OS/.test(text),
      };
    });
    check(`${label} ${route}: no 'v2.0' leftover`, !leftovers.v2, JSON.stringify(leftovers));
    check(`${label} ${route}: no 'HMS' leftover`, !leftovers.hms, JSON.stringify(leftovers));
    check(`${label} ${route}: no 'CLINICAL OS' leftover`, !leftovers.clin, JSON.stringify(leftovers));

    // bottom void: root fills viewport exactly, no scroll growth
    const metrics = await page.evaluate(() => {
      const root = document.querySelector("div.min-h-dvh");
      const r = root?.getBoundingClientRect();
      return {
        rootH: r?.height ?? 0,
        rootTop: r?.top ?? 0,
        innerH: document.documentElement.clientHeight,
        scrollH: document.documentElement.scrollHeight,
        pageScrollable: document.documentElement.scrollHeight > document.documentElement.clientHeight + 1,
      };
    });
    const bottomVoid = Math.max(0, metrics.innerH - metrics.rootH - metrics.rootTop);
    check(
      `${label} ${route}: zero bottom void`,
      bottomVoid === 0 && !metrics.pageScrollable,
      `rootH=${metrics.rootH} innerH=${metrics.innerH} rootTop=${metrics.rootTop} scrollH=${metrics.scrollH} pageScrollable=${metrics.pageScrollable}`
    );

    // quick-fill demo accounts (login only, active layer scoped)
    if (route === "/login") {
      const demo = page.locator('div[aria-hidden="false"] button.flex-1.inline-flex.items-center.justify-center.gap-1\\.5');
      const n = await demo.count();
      check(`${label} ${route}: 3 quick-fill demo buttons`, n === 3, `found=${n}`);
      if (n === 3) {
        for (const [idx, role] of [["admin@medisync.com", "Admin@12345"], ["doctor@medisync.com", "Doctor@12345"], ["patient@medisync.com", "Patient@12345"]]) {
          // index by order: 0 Admin, 1 Doctor, 2 Patient
        }
        const expected = [
          ["admin@medisync.com", "Admin@12345"],
          ["doctor@medisync.com", "Doctor@12345"],
          ["patient@medisync.com", "Patient@12345"],
        ];
        const roles = ["Admin", "Doctor", "Patient"];
        for (let i = 0; i < 3; i++) {
          await demo.nth(i).click();
          await page.waitForTimeout(250);
          const v = await activeValues(page);
          check(
            `${label} /login: ${roles[i]} quick-fill`,
            v && v[0] === expected[i][0] && v[1] === expected[i][1],
            JSON.stringify(v)
          );
        }
        // demo buttons must remain clickable/usable after fills
        await demo.nth(0).click();
        await page.waitForTimeout(150);
        check(`${label} /login: demo buttons re-usable`, (await activeValues(page))[0] === "admin@medisync.com");
      }
    }

    // password visibility toggle (login only, active layer scoped)
    if (route === "/login") {
      // Match "the password field" without pinning its type: the eye toggle flips
      // password -> text, so a type-scoped locator would go stale after the click.
      const pw = page.locator('div[aria-hidden="false"] input:not([type="email"]):not([type="checkbox"])');
      check(`${label} /login: exactly one login password input`, (await pw.count()) === 1, `found=${await pw.count()}`);
      if ((await pw.count()) === 1) {
        const wrapper = pw.locator("xpath=ancestor::div[contains(@class,'relative')][1]");
        const eye = wrapper.locator("button");
        check(`${label} /login: password eye toggle present`, (await eye.count()) === 1, `found=${await eye.count()}`);
        if ((await eye.count()) === 1) {
          const before = await pw.getAttribute("type");
          await eye.click();
          await page.waitForTimeout(250);
          const after = await pw.getAttribute("type");
          check(`${label} /login: password visibility flips password->text`, before === "password" && after === "text", `${before}->${after}`);
          // toggle back so the final screenshot shows the normal masked field
          await eye.click();
          await page.waitForTimeout(150);
        }
      }
    }

    // URL sync
    check(`${label} ${route}: URL synced`, (await page.evaluate(() => location.pathname)) === route);

    // exactly one form layer rendered at this breakpoint
    const forms = await visibleFormCount(page);
    check(`${label} ${route}: exactly one form layer rendered`, forms === 1, `forms=${forms}`);

    // console errors: 401s from anonymous /api/auth/me + /api/auth/refresh are expected app probes
    const nonAuth401 = responses401.filter((u) => !isAuthProbe(u));
    const realErrors = consoleErrors.filter((t) => !/Failed to load resource: the server responded with a status of 401/.test(t));
    if (nonAuth401.length) realErrors.push(`unexpected 401: ${nonAuth401.join(" | ")}`);
    check(`${label} ${route}: zero console errors`, realErrors.length === 0, realErrors.join(" | ").slice(0, 250) || "none");

    await page.screenshot({ path: `client/final-${label}-${route.replace("/", "")}.png`, fullPage: false });
    await page.close();
  }
}

// --- desktop transition: curtain slides, lands with correct copy, forms on opposite halves ---
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const consoleErrors = [];
  const responses401 = [];
  page.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text()); });
  page.on("pageerror", (e) => consoleErrors.push(String(e)));
  page.on("response", (r) => { if (r.status() === 401) responses401.push(r.url()); });
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.waitForTimeout(900);

  const curtainBox = () =>
    page.evaluate(() => {
      const c = document.querySelector("div.z-30.absolute");
      if (!c) return null;
      const r = c.getBoundingClientRect();
      return { l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width) };
    });
  const visibleCopy = () =>
    page.evaluate(() => {
      const c = document.querySelector("div.z-30.absolute");
      if (!c) return [];
      const cr = c.getBoundingClientRect();
      const inner = c.querySelector(":scope > div:last-child");
      if (!inner) return [];
      return [...inner.querySelectorAll("h2, p, button")]
        .filter((e) => {
          const r = e.getBoundingClientRect();
          return r.left < cr.right - 2 && r.right > cr.left + 2 && r.bottom > cr.top + 2 && r.top < cr.bottom - 2;
        })
        .map((e) => e.textContent.trim().replace(/\s+/g, " ").slice(0, 60));
    });
  // which form layer is visible, and where its inputs sit
  const layerState = () =>
    page.evaluate(() => {
      const out = [];
      for (const layer of document.querySelectorAll('div[aria-hidden="true"], div[aria-hidden="false"]')) {
        const cs = getComputedStyle(layer);
        const r = layer.getBoundingClientRect();
        const email = layer.querySelector("input[type=email]");
        const er = email?.getBoundingClientRect();
        out.push({
          hidden: layer.getAttribute("aria-hidden"),
          opacity: cs.opacity,
          left: Math.round(r.left),
          right: Math.round(r.right),
          emailLeft: er ? Math.round(er.left) : null,
        });
      }
      return out;
    });

  const before = await curtainBox();
  const copyBefore = (await visibleCopy()).join(" | ");
  check("1440 /login: curtain shows 'New to MediSync?'", copyBefore.includes("New to MediSync?"), copyBefore.slice(0, 120));
  check("1440 /login: login form on left half", (await layerState()).some((s) => s.hidden === "false" && s.emailLeft !== null && s.emailLeft < 720), JSON.stringify(await layerState()));

  const curtainToggle = page.locator("div.z-30 button", { hasText: "Create Account" }).first();
  check("1440: curtain Create Account toggle clickable", (await curtainToggle.count()) === 1, `found=${await curtainToggle.count()}`);
  await curtainToggle.click();
  await page.waitForTimeout(200);
  const mid = await curtainBox();
  const transitioning = !before || !mid || before.l !== mid.l || before.r !== mid.r;
  check("1440: curtain is mid-transition (geometry changed)", transitioning, `${JSON.stringify(before)} -> ${JSON.stringify(mid)}`);

  await page.waitForTimeout(800);
  const after = await curtainBox();
  const copyAfter = (await visibleCopy()).join(" | ");
  check("1440: /register curtain shows clinical quote", copyAfter.includes("Precision in every record turns scattered visits into continuous care."), copyAfter.slice(0, 160));
  check("1440: /register curtain shows sub-note", copyAfter.includes("Multi-branch routing"), copyAfter.slice(0, 160));
  check("1440: /register curtain shows 'Sign In' toggle", copyAfter.includes("Sign In"), copyAfter.slice(0, 160));
  check("1440: /login curtain shows 'Create Account' toggle", copyAfter.includes("Create Account"), copyAfter.slice(0, 160));

  const url = await page.evaluate(() => location.pathname);
  check("1440: /login -> /register URL sync without remount", url === "/register", url);
  const regState = await layerState();
  check("1440: register form visible (opacity 1) on /register", regState.some((s) => s.hidden === "false" && s.opacity === "1" && s.emailLeft !== null), JSON.stringify(regState));
  check("1440: login layer inert on /register", regState.some((s) => s.hidden === "true" && Number(s.opacity) === 0), JSON.stringify(regState));
  check("1440: exactly one form layer visible on /register", (await visibleFormCount(page)) === 1, `forms=${await visibleFormCount(page)}`);

  await page.screenshot({ path: "client/final-1440-register.png" });

  await page.locator("div.z-30 button", { hasText: "Sign In" }).first().click();
  await page.waitForTimeout(900);
  const backUrl = await page.evaluate(() => location.pathname);
  check("1440: /register -> /login URL sync", backUrl === "/login", backUrl);
  const backCopy = (await visibleCopy()).join(" | ");
  check("1440: login curtain no longer shows quote", !backCopy.includes("Precision in every record"), backCopy.slice(0, 120));
  check("1440: login curtain shows 'New to MediSync?'", backCopy.includes("New to MediSync?"), backCopy.slice(0, 120));
  check("1440: exactly one form layer visible on /login", (await visibleFormCount(page)) === 1, `forms=${await visibleFormCount(page)}`);

  const realErrors = consoleErrors.filter((t) => !/Failed to load resource: the server responded with a status of 401/.test(t));
  check("1440: zero console errors after transitions", realErrors.length === 0, realErrors.join(" | ").slice(0, 250) || "none");

  await page.close();
}

await browser.close();

const failed = results.filter((r) => !r.ok);
console.log(`\n=== ${results.length - failed.length}/${results.length} checks passed ===`);
if (failed.length) {
  console.log("FAILURES:");
  failed.forEach((f) => console.log(` - ${f.name}`));
  process.exitCode = 1;
}