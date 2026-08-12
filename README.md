# Pixel Studio

**Convert images to pixel art or ASCII art. One HTML file, no backend, no build step.**

## Why

I wanted a local image-to-pixel-art tool with palettes, plus a small ASCII-art
mode, without sending images anywhere. This is that tool: everything runs in the
browser on the Canvas API.

- Pixel Art tab reuses the original [pixelit](https://github.com/giventofly/pixelit)
  library and its 12 palettes, verbatim.
- ASCII tab adds the useful ideas from ascii-magic.com: character ramps, block
  characters, real Braille output, dots, and a dither engine (Bayer,
  Floyd–Steinberg, Atkinson) with retro palettes.

## Preview

<p align="center">
  <img src="docs/assets/pixel-tab.png" alt="Pixel Studio, Pixel Art tab: demo image pixelated with a 16-color palette" width="920" />
</p>

<details>
<summary>More screens</summary>

![ASCII tab: Terminal recipe applied to the demo image](docs/assets/ascii-tab.png)

</details>

## What it does

| Capability | What you get |
|---|---|
| Image input | Upload button, drag & drop, paste from clipboard, built-in demo image |
| Pixelate | Original pixelit engine: block size 1–50, greyscale, max width/height, PNG download |
| Palettes | 12 built-in pixelit palettes, palette-file upload (.hex / pixilart / Paint.net / csv-like), manual palette builder saved in localStorage |
| ASCII styles | Characters, Block chars, Braille (2×4 dots), Dots, Dither |
| Dither | Bayer (ordered), Floyd–Steinberg, Atkinson; 6 palettes (mono, green phosphor, amber, Game Boy, ink, vaporwave) |
| Adjustments | Font size, 3 character sets, invert mapping, brightness, contrast, 4 color modes, background (dark / light / transparent) |
| Recipes | Classic, Terminal, Amber CRT, Noir, Game Boy, Vaporwave, Halftone, Braille HD |
| Effects | Scan lines, vignette |
| Export | PNG/JPG at 1–4× resolution, ASCII as .txt download or clipboard copy |

## Requirements

- Any modern browser. No server, no dependencies.

## Quick start

```bash
git clone https://github.com/Ahmed-Sleem/pixel-ascii-studio.git
cd pixel-ascii-studio
```

Open `index.html` in a browser. To try it: move the **Block size** slider, or
switch to the **ASCII & Styles** tab and click a recipe.

Optional local server (avoids any `file://` restrictions in strict browsers):

```bash
python3 -m http.server 8000   # then open http://localhost:8000
```

## Repository layout

```text
index.html          # the whole app (UI + engine, self-contained)
tests/              # headless browser checks (Playwright), 20 checks
docs/assets/        # README screenshots
```

## Tests

The `tests/` scripts run the published `index.html` through headless Chromium and
check every renderer, palette integrity, localStorage persistence, and downloads:

```bash
npx playwright install chromium-headless-shell
python3 -m http.server 8000 &   # serve the repo root
node tests/audit-test.js
node tests/audit-test2.js
```

## License

MIT — see [LICENSE](LICENSE). The pixelit library is © José Moreira, MIT,
included inline in `index.html` per that license.

## Credits

- [pixelit](https://github.com/giventofly/pixelit) by José Moreira — pixel art engine and palettes.
- ASCII feature set inspired by [ascii-magic.com](https://www.ascii-magic.com/app) (concept only; engine written from scratch).
