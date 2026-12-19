"""Botón Claro/Oscuro del menú (19 dic. 2026). Sin tráfico externo."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import os, shutil, sys
os.chdir(Path(__file__).resolve().parents[1])
FOTOS = Path(sys.argv[1]) if len(sys.argv) > 1 else None
with sync_playwright() as w:
    b = w.chromium.launch(executable_path=shutil.which("chromium"), args=["--no-sandbox"])
    c = b.new_context(viewport={"width": 390, "height": 800}, service_workers="block", is_mobile=True, has_touch=True, color_scheme="dark")
    def route(r):
        url = r.request.url
        f = Path(url.split("?")[0].split("/mimarket/")[-1] or "index.html")
        if not url.startswith("http://localhost/mimarket/") or not f.is_file(): return r.abort()
        r.fulfill(path=str(f))
    c.route("**/*", route)
    p = c.new_page(); err = []
    p.on("pageerror", lambda e: err.append(str(e)))
    p.add_init_script("localStorage.setItem('mm.guia','1');navigator.sendBeacon=()=>true")
    p.goto("http://localhost/mimarket/"); p.wait_for_timeout(700)
    fondo = lambda: p.evaluate("getComputedStyle(document.body).backgroundColor")
    oscuro = fondo()
    assert oscuro == "rgb(20, 18, 16)", oscuro
    p.click("#menuB"); assert p.inner_text("#temaB") == "☀️ Modo claro"
    if FOTOS: p.screenshot(path=str(FOTOS / "menu.png"))
    p.click("#temaB"); p.wait_for_timeout(200)
    assert fondo() == "rgb(255, 248, 239)", fondo()
    p.reload(); p.wait_for_timeout(700)
    assert fondo() == "rgb(255, 248, 239)", "no recordó el modo claro"
    if FOTOS: p.screenshot(path=str(FOTOS / "claro.png"))
    p.click("#menuB"); assert p.inner_text("#temaB") == "🌙 Modo oscuro"
    p.click("#temaB"); p.wait_for_timeout(200)
    assert fondo() == oscuro
    assert not err, err
    print("OK: botón Claro/Oscuro, se recuerda al volver a abrir")
    b.close()
