"""Solo modo claro (19 dic. 2026): aunque el teléfono esté en modo oscuro, la app se ve clara. Sin tráfico externo."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import os, shutil
os.chdir(Path(__file__).resolve().parents[1])
with sync_playwright() as w:
    b = w.chromium.launch(executable_path=shutil.which("chromium"), args=["--no-sandbox"])
    for modo in ("dark", "light"):
        c = b.new_context(viewport={"width": 390, "height": 800}, service_workers="block", is_mobile=True, has_touch=True, color_scheme=modo)
        def route(r):
            url = r.request.url
            f = Path(url.split("?")[0].split("/mimarket/")[-1] or "index.html")
            if not url.startswith("http://localhost/mimarket/") or not f.is_file(): return r.abort()
            r.fulfill(path=str(f))
        c.route("**/*", route)
        p = c.new_page(); err = []
        p.on("pageerror", lambda e: err.append(str(e)))
        p.add_init_script("localStorage.setItem('mm.guia','1');localStorage.setItem('mm.tema','\"dark\"');navigator.sendBeacon=()=>true")
        p.goto("http://localhost/mimarket/"); p.wait_for_timeout(700)
        ver = lambda sel: p.evaluate(f"getComputedStyle(document.querySelector('{sel}')).backgroundColor")
        assert ver("body") == "rgb(255, 248, 239)", (modo, ver("body"))
        assert ver(".prod, .dcard") in ("rgb(255, 255, 255)",), (modo, ver(".prod, .dcard"))
        p.click("#menuB"); assert p.locator("#temaB").count() == 0
        assert not err, err
        c.close()
    print("OK: solo modo claro, también con el teléfono en modo oscuro")
    b.close()
