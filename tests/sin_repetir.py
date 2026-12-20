"""La portada no ofrece «Repetir pedido» y el seguimiento sigue visible. Sin tráfico externo."""

from playwright.sync_api import sync_playwright
from pathlib import Path
import os, shutil, sys

os.chdir(Path(__file__).resolve().parents[1])
with sync_playwright() as w:
    b = w.chromium.launch(executable_path=shutil.which("chromium"), args=["--no-sandbox"])
    c = b.new_context(
        viewport={"width": 360, "height": 740}, service_workers="block", is_mobile=True, has_touch=True
    )

    def route(r):
        url = r.request.url
        f = Path(url.split("?")[0].split("/mimarket/")[-1] or "index.html")
        if url.startswith("http://localhost/mimarket/") and f.is_file():
            if f.name == "index.html":
                t = f.read_text().replace("const WA=", "window.check=code=>eval(code);const WA=")
                return r.fulfill(body=t, content_type="text/html")
            return r.fulfill(path=f)
        r.abort()

    c.route("**/*", route)
    p = c.new_page()
    errores = []
    p.on("pageerror", lambda e: errores.append(str(e)))
    # cliente que ya compró antes y tiene un pedido reciente
    p.add_init_script(
        "navigator.sendBeacon=()=>true;localStorage.setItem('mm.guia','1');"
        "localStorage.setItem('mm.last',JSON.stringify({cart:{23588:2},at:Date.now()}));"
        "localStorage.setItem('mm.mis',JSON.stringify([{id:'MM-PRUEBA',at:Date.now()}]))"
    )
    p.goto("http://localhost/mimarket/")
    p.wait_for_timeout(1500)
    texto = lambda: p.locator("body").inner_text().lower()
    assert "repetir pedido" not in texto() and "lo mismo de la vez pasada" not in texto()
    assert p.locator("#rastreo").is_visible() and "mm-prueba" in texto(), "falta el seguimiento"
    if len(sys.argv) > 1:
        p.screenshot(path=sys.argv[1])
    # comprar sigue funcionando
    p.evaluate("window.check('cart={23588:2};saveCart();openSlip(true)')")
    p.wait_for_timeout(400)
    assert p.locator("#send").is_visible()
    p.evaluate("window.check('cart={};saveCart();openSlip(false)')")
    p.wait_for_timeout(300)
    assert "repetir pedido" not in texto()
    assert not errores, errores
    b.close()
print("OK: sin «Repetir pedido», con seguimiento y carrito")
