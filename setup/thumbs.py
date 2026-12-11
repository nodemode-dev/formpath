#!/usr/bin/env python3
import base64
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "frontend" / "public" / "demo-thumbs"
DEMOS = ["poster", "icons", "pattern"]
WIDTH, HEIGHT, PAD = 960, 540, 30
USAGE = """./formpath thumbs [WINDOW_ADDRESS]

  Opens each demo in a running development window (./formpath boot; give the address it prints, with its
  #claim= code), renders its artboards with formpath's own raster code, and writes a light (white artboards)
  and a dark (black artboards) picture per demo to frontend/public/demo-thumbs/. Run it after changing a demo.
  Needs Python's playwright package and a Chromium (FORMPATH_CHROME names another browser program)."""

RENDER = """async ([W, H, PAD]) => {
  const p = window.formpath.engine.current;
  const { renderRegion } = await import('/src/io/raster.ts');
  const abs = p.doc.artboards;
  const x0 = Math.min(...abs.map((a) => a.x)), y0 = Math.min(...abs.map((a) => a.y));
  const x1 = Math.max(...abs.map((a) => a.x + a.w)), y1 = Math.max(...abs.map((a) => a.y + a.h));
  const region = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  const s = Math.min((W - 2 * PAD) / region.w, (H - 2 * PAD) / region.h);
  const art = await renderRegion(p, { region, scale: s, transparent: true });
  const ox = (W - region.w * s) / 2, oy = (H - region.h * s) / 2, out = {};
  for (const mode of ['light', 'dark']) {
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');
    g.fillStyle = mode === 'light' ? '#ffffff' : '#000000';
    for (const a of abs) g.fillRect(Math.round(ox + (a.x - x0) * s), Math.round(oy + (a.y - y0) * s), Math.round(a.w * s), Math.round(a.h * s));
    g.drawImage(art, ox, oy, region.w * s, region.h * s);
    out[mode] = c.toDataURL('image/webp', 0.9);
  }
  return out;
}"""


def main(argv: list[str]) -> int:
    if argv and argv[0] in ("-h", "--help", "help"):
        print(USAGE)
        return 0
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        print("thumbs: Python's playwright package is needed (pip install playwright, then python -m playwright install chromium)")
        return 1
    address = argv[0] if argv else "http://localhost:5230"
    OUT.mkdir(parents=True, exist_ok=True)
    chrome = os.environ.get("FORMPATH_CHROME") or None
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=chrome)
        for i, demo in enumerate(DEMOS):
            ctx = browser.new_context(viewport={"width": 1400, "height": 900})
            page = ctx.new_page()
            page.goto(address if i == 0 else address.split("#")[0], timeout=180000)
            page.wait_for_selector(f'[data-demo-open="{demo}"]', timeout=180000)
            try:
                page.wait_for_function("window.formpath && window.formpath.engine", timeout=60000)
            except Exception:
                print("thumbs: the window has no window.formpath; give the address of a development window (./formpath boot)")
                return 1
            page.locator(f'[data-demo-open="{demo}"]').click()
            page.wait_for_function("window.formpath.engine.current && window.formpath.engine.current.doc.artboards.length > 0", timeout=240000)
            page.wait_for_function(f"document.querySelector('[data-demo-open=\"{demo}\"]').getAttribute('aria-busy') === 'false'", timeout=240000)
            page.wait_for_timeout(1500)
            shots = page.evaluate(RENDER, [WIDTH, HEIGHT, PAD])
            for mode, url in shots.items():
                path = OUT / f"{demo}-{mode}.webp"
                path.write_bytes(base64.b64decode(url.split(",", 1)[1]))
                print(f"thumbs: wrote {path.relative_to(ROOT)} ({path.stat().st_size // 1024} KB)")
            ctx.close()
        browser.close()
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
