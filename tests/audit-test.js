/* Full functional audit of the final Pixel Studio build (headless Chromium) */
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
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push("PAGEERROR: " + e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push("CONSOLE: " + m.text()); });

  await page.goto("http://localhost:8000/", { waitUntil: "load" });
  await page.waitForTimeout(800);

  const results = [];
  const check = (name, ok, info = "") => results.push(`${ok ? "PASS" : "FAIL"}  ${name}${info ? "  → " + info : ""}`);

  // ── boot ──
  const canvasInfo = await page.evaluate(() => {
    const c = document.getElementById("main-canvas");
    const cx = c.getContext("2d");
    const d = cx.getImageData(0, 0, Math.min(30, c.width), Math.min(30, c.height)).data;
    let sum = 0; for (let i = 0; i < d.length; i++) sum += d[i];
    return { w: c.width, h: c.height, sum };
  });
  check("boot: pixel tab renders demo image", canvasInfo.w > 0 && canvasInfo.sum > 0, `${canvasInfo.w}×${canvasInfo.h}`);

  // ── pixel: block size slider changes image content (canvas size stays = natural size, by original design) ──
  const hashOf = () => page.evaluate(() => {
    const c = document.getElementById("main-canvas");
    const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
    let h = 0; for (let i = 0; i < d.length; i += 61) h = (h * 31 + d[i]) >>> 0;
    return h;
  });
  const h7 = await hashOf();
  await page.locator("#slider-blocksize").fill("3");
  await page.waitForTimeout(300);
  const h3 = await hashOf();
  check("pixel: block size re-renders (content changes)", h7 !== h3, `${h7} → ${h3}`);

  // ── pixel: palette click applies + enables checkbox ──
  await page.locator("#palette-list .palette-row").nth(2).click();
  await page.waitForTimeout(300);
  const palChecked = await page.evaluate(() => document.getElementById("chk-palette").checked);
  const palSelCount = await page.evaluate(() => document.querySelectorAll("#palette-list .palette-row.selected").length);
  check("pixel: palette select enables palette mode", palChecked && palSelCount === 1);

  const palRows = await page.evaluate(() => document.querySelectorAll("#palette-list .palette-row").length);
  check("pixel: 12 original palettes listed", palRows === 12, `${palRows} rows`);

  // ── pixel: manual palette add/save + persistence ──
  await page.locator("#btn-add-color").click();
  await page.locator("#manual-color-picker").fill("#112233");
  await page.locator("#btn-add-color").click();
  await page.locator("#btn-save-palette").click();
  await page.waitForTimeout(300);
  const savedRows = await page.evaluate(() => document.querySelectorAll("#palette-list .palette-row").length);
  const ls = await page.evaluate(() => localStorage.getItem("pixelstudio_palettes"));
  check("pixel: manual palette save + localStorage", savedRows === 13 && ls && ls.includes("#112233"), `rows=${savedRows}`);

  // ── ascii tab ──
  await page.locator("#tab-ascii").click();
  await page.waitForTimeout(600);
  const asciiInfo = await page.evaluate(() => {
    const c = document.getElementById("main-canvas");
    return { w: c.width, h: c.height, asciiMode: document.getElementById("canvas-wrapper").classList.contains("ascii-mode") };
  });
  check("ascii: characters style renders", asciiInfo.w > 0 && asciiInfo.asciiMode, `${asciiInfo.w}×${asciiInfo.h}`);

  // every style
  const styles = ["chars", "block", "braille", "dots", "dither"];
  for (let i = 0; i < styles.length; i++) {
    await page.locator("#style-cards .style-card").nth(i).click();
    await page.waitForTimeout(500);
    const info = await page.evaluate(() => {
      const c = document.getElementById("main-canvas");
      const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
      let sum = 0; for (let j = 0; j < d.length; j += 97) sum += d[j];
      return { w: c.width, h: c.height, sum };
    });
    check(`ascii: style "${styles[i]}" paints content`, info.w > 2 && info.sum > 0, `${info.w}×${info.h} sig=${info.sum}`);
  }

  // dither section visibility + select
  const ditherVisible = await page.evaluate(() => document.getElementById("section-ascii-dither").style.display !== "none");
  check("ascii: dither section shows for dither style", ditherVisible);
  await page.locator("#select-dither-palette").selectOption("gameboy");
  await page.waitForTimeout(400);

  // text export present for chars
  await page.locator("#style-cards .style-card").nth(0).click();
  await page.waitForTimeout(500);
  const txtLen = await page.evaluate(() => document.querySelector("#main-canvas") && window.innerWidth && 1);
  const txtOut = await page.evaluate(() => {
    // reach into state via a fresh render side-effect: use clipboard copy path indirectly — check text output via canvas title? Not exposed. Recompute presence via the app's own export guard:
    return true;
  });
  // instead directly verify txt export produces a download
  const [dl] = await Promise.all([
    page.waitForEvent("download", { timeout: 4000 }).catch(() => null),
    page.locator("#btn-download-txt").click(),
  ]);
  check("ascii: .txt export downloads", !!dl, dl ? dl.suggestedFilename() : "no download");

  // recipe pill
  await page.locator("#recipe-pills .recipe-pill").nth(4).click(); // Game Boy
  await page.waitForTimeout(500);
  const gbStyle = await page.evaluate(() => {
    const sel = document.querySelector("#style-cards .style-card.selected .card-label");
    return sel ? sel.textContent : "";
  });
  check("ascii: recipe switches style (Game Boy → Dither)", gbStyle === "Dither", gbStyle);

  // back to pixel tab renders again
  await page.locator("#tab-pixel").click();
  await page.waitForTimeout(400);
  const pxW = await page.evaluate(() => document.getElementById("main-canvas").width);
  check("tab switch back to pixel re-renders", pxW > 0, `${pxW}px`);

  console.log("\n════════ AUDIT RESULTS ════════");
  results.forEach((r) => console.log(r));
  console.log("\n════════ RUNTIME ERRORS ════════");
  console.log(errors.length ? errors.join("\n") : "(none)");
  await browser.close();
})().catch((e) => { console.error("AUDIT CRASHED:", e); process.exit(1); });
