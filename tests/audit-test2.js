/* Deep audit #2 — content-level checks + screenshots */
// resolve playwright wherever it is installed (npx cache or project install)
let chromium;
try { ({ chromium } = require("playwright")); }
catch {
  try { ({ chromium } = require("playwright-core")); }
  catch {
    const fs = require("fs"), path = require("path");
    const npx = path.join(process.env.HOME, ".npm/_npx");
    const dir = fs.readdirSync(npx).map(d => path.join(npx, d, "node_modules/playwright-core")).find(fs.existsSync);
    ({ chromium } = require(dir));
  }
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://localhost:8000/", { waitUntil: "load" });
  await page.waitForTimeout(700);

  const results = [];
  const check = (name, ok, info = "") => results.push(`${ok ? "PASS" : "FAIL"}  ${name}${info ? "  → " + info : ""}`);
  const canvasPixels = () => page.evaluate(() => {
    const c = document.getElementById("main-canvas");
    const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
    let h = 0; for (let i = 0; i < d.length; i += 53) h = (h * 31 + d[i]) >>> 0;
    return { w: c.width, h: c.height, hash: h };
  });

  const a = await canvasPixels();
  await page.locator("#slider-blocksize").fill("25");
  await page.waitForTimeout(400);
  const b = await canvasPixels();
  check("pixel: block size 7→25 changes image content", a.hash !== b.hash, `${a.hash} → ${b.hash}`);

  // greyscale ⇒ r===g===b everywhere
  await page.locator("#chk-greyscale").check();
  await page.waitForTimeout(400);
  const grey = await page.evaluate(() => {
    const c = document.getElementById("main-canvas");
    const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
    for (let i = 0; i < d.length; i += 4) if (d[i] !== d[i + 1] || d[i + 1] !== d[i + 2]) return false;
    return true;
  });
  check("pixel: greyscale ⇒ every pixel r=g=b", grey);

  // palette mapping ⇒ every pixel in palette
  await page.locator("#chk-greyscale").uncheck();
  await page.locator("#chk-palette").check();
  await page.locator("#palette-list .palette-row").nth(3).click(); // 4-color palette
  await page.waitForTimeout(400);
  const palOK = await page.evaluate(() => {
    const c = document.getElementById("main-canvas");
    const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
    const allowed = new Set();
    document.querySelectorAll("#palette-list .palette-row.selected .palette-chip")
      .forEach((chip) => {
        const m = chip.style.backgroundColor.match(/\d+/g).map(Number);
        allowed.add(m[0] + "," + m[1] + "," + m[2]);
      });
    let bad = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (!allowed.has(d[i] + "," + d[i + 1] + "," + d[i + 2])) bad++;
    }
    return { bad, total: d.length / 4 };
  });
  check("pixel: palette mode ⇒ every pixel ∈ palette", palOK.bad === 0, `${palOK.bad}/${palOK.total} off-palette`);
  await page.screenshot({ path: "audit-pixel-tab.png" });

  // pixel PNG download
  const [dl0] = await Promise.all([
    page.waitForEvent("download", { timeout: 4000 }).catch(() => null),
    page.locator("#btn-download-png").click(),
  ]);
  check("pixel: PNG download (pxArt.png)", !!dl0 && dl0.suggestedFilename() === "pxArt.png", dl0 && dl0.suggestedFilename());

  // ascii tab screenshots
  await page.locator("#tab-ascii").click();
  await page.waitForTimeout(700);
  await page.screenshot({ path: "audit-ascii-chars.png" });

  await page.locator("#recipe-pills .recipe-pill").nth(1).click(); // Terminal
  await page.waitForTimeout(600);
  await page.screenshot({ path: "audit-ascii-terminal.png" });

  // image export at 2x doubles pixels of current render
  await page.locator("#select-export-scale").selectOption("2");
  const cur = await canvasPixels();
  const [dl1] = await Promise.all([
    page.waitForEvent("download", { timeout: 4000 }).catch(() => null),
    page.locator("#btn-export-ascii-img").click(),
  ]);
  check("ascii: image export downloads", !!dl1, dl1 && dl1.suggestedFilename());

  console.log("\n════════ DEEP AUDIT ════════");
  results.forEach((r) => console.log(r));
  console.log("runtime errors:", errors.length ? errors.join(" | ") : "(none)");
  await browser.close();
})().catch((e) => { console.error("AUDIT CRASHED:", e.message); process.exit(1); });
