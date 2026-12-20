"""Boletos de la rifa en la portada (20 dic. 2026). Simula la pestaña pública «rifa»; sin tráfico externo."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import os, shutil, sys
os.chdir(Path(__file__).resolve().parents[1])
FOTO = sys.argv[1] if len(sys.argv) > 1 else None
with sync_playwright() as w:
    b = w.chromium.launch(executable_path=shutil.which("chromium"), args=["--no-sandbox"])
    for n, esperado in ((3, "Tenés 3 boletos"), (1, "Tenés 1 boleto"), (0, "Cada pedido entregado = 1 boleto")):
        c = b.new_context(viewport={"width": 390, "height": 844}, service_workers="block", is_mobile=True, has_touch=True, device_scale_factor=2)
        pedidas = []
        def hacer(n):
          def route(r):
            url = r.request.url
            if "docs.google.com" in url and "sheet=rifa" in url:
                pedidas.append(url)
                body = '"boletos"\n' + (f'"{n}"\n' if n else "")
                return r.fulfill(content_type="text/csv", body=body, headers={"Access-Control-Allow-Origin": "*"})
            f = Path(url.split("?")[0].split("/mimarket/")[-1] or "index.html")
            if not url.startswith("http://localhost/mimarket/") or not f.is_file(): return r.abort()
            r.fulfill(path=str(f))
          return route
        c.route("**/*", hacer(n))
        p = c.new_page(); err = []
        p.on("pageerror", lambda e: err.append(str(e)))
        p.clock.install(time="2026-12-20T18:00:00Z")
        p.add_init_script("localStorage.setItem('mm.guia','1');localStorage.setItem('mm.dev','\"abc123\"');navigator.sendBeacon=()=>true")
        p.goto("http://localhost/mimarket/"); p.wait_for_timeout(600); p.clock.run_for(1500); p.wait_for_timeout(1200); p.clock.run_for(500); p.wait_for_timeout(600)
        t = p.inner_text(".lanza.rifa")
        assert esperado in t, (n, t)
        assert pedidas and "abc123" in pedidas[0], pedidas
        if FOTO and n == 3:
            p.locator(".lanza.rifa").scroll_into_view_if_needed(); p.mouse.wheel(0, -200); p.wait_for_timeout(300)
            p.screenshot(path=FOTO)
        assert not err, err
        c.close()
    print("OK: la portada muestra cuántos boletos tiene el cliente (3, 1 y 0)")
    b.close()
