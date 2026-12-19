"""Actualización automática de la app de clientes y de Entregas (19 dic. 2026). Sin tráfico externo.
Simula una versión nueva cambiando CACHE en sw.js y comprueba cuándo se recarga la página."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import os, shutil

os.chdir(Path(__file__).resolve().parents[1])
VER = {"v": "mimarket-prueba-1"}

with sync_playwright() as w:
    b = w.chromium.launch(executable_path=shutil.which("chromium"), args=["--no-sandbox"])
    c = b.new_context(viewport={"width": 390, "height": 800}, service_workers="block", is_mobile=True, has_touch=True)

    def route(r):
        url = r.request.url
        f = Path(url.split("?")[0].split("/mimarket/")[-1] or "index.html")
        if not url.startswith("http://localhost/mimarket/") or not f.is_file():
            return r.abort()
        if f.name == "sw.js":
            return r.fulfill(content_type="text/javascript", body=f"const CACHE = '{VER['v']}';")
        r.fulfill(path=str(f))

    c.route("**/*", route)
    errores = []

    def abrir(ruta):
        p = c.new_page()
        p.on("pageerror", lambda e: errores.append(str(e)))
        p.clock.install(time="2026-12-19T18:00:00Z")
        p.add_init_script("localStorage.setItem('mm.guia','1');navigator.sendBeacon=()=>true;"
                          "if(!sessionStorage.cargas)sessionStorage.cargas=0;sessionStorage.cargas=+sessionStorage.cargas+1;"
                          "Object.defineProperty(document,'hidden',{get:()=>!!window.__oculta,configurable:true})")
        p.goto("http://localhost/mimarket/" + ruta)
        p.wait_for_timeout(600)
        p.clock.run_for(5000); p.wait_for_timeout(300)
        return p

    cargas = lambda p: int(p.evaluate("sessionStorage.cargas"))
    def nueva(p, v):
        VER["v"] = v
        p.clock.run_for(181000); p.wait_for_timeout(800)
    def ocultar(p):
        p.evaluate("window.__oculta=true;document.dispatchEvent(new Event('visibilitychange'))"); p.wait_for_timeout(800)

    # 1. Sin carrito ni búsqueda: se recarga sola
    p = abrir("")
    assert cargas(p) == 1
    nueva(p, "mimarket-prueba-2")
    assert cargas(p) == 2, "sin carrito debía recargar al momento"

    # 2. Con carrito: avisa, no recarga; al salir de la app recarga y el carrito sigue
    p.clock.run_for(5000); p.wait_for_timeout(300)
    p.fill("#q", "leche"); p.wait_for_timeout(300)
    p.locator(".prod .step button:not(.m)").first.click(); p.wait_for_timeout(200)
    p.locator("#q").blur()
    nueva(p, "mimarket-prueba-3")
    assert cargas(p) == 2, "con carrito no debía recargar"
    assert p.locator("#toast.on").is_visible(), "debía avisar"
    ocultar(p)
    assert cargas(p) == 3, "al salir de la app debía recargar"
    assert p.evaluate("Object.keys(JSON.parse(localStorage.getItem('mm.cart')||'{}')).length") >= 1, "el carrito se perdió"

    # 3. Pedido enviado hace poco: no recarga ni al salir
    p.clock.run_for(5000); p.wait_for_timeout(300)
    p.evaluate("localStorage.setItem('mm.p0.outbox.v1',JSON.stringify([{id:'MM-X',intento:1,at:Date.now(),n:1,estado:'enviando',payload:{id:'MM-X',items:[]}}]))")
    nueva(p, "mimarket-prueba-4")
    ocultar(p)
    assert cargas(p) == 3, "no debía recargar con un pedido enviándose"
    p.close()

    # 4. Entregas: sin sesión se recarga; con sesión no
    VER["v"] = "e-1"
    e = abrir("entregas.html")
    nueva(e, "e-2")
    assert cargas(e) == 2, "Entregas sin sesión debía recargar"
    e.clock.run_for(5000); e.wait_for_timeout(300)
    e.evaluate("sesion={token:'x',nombre:'Prueba',hasta:Date.now()+3600000}")
    nueva(e, "e-3")
    ocultar(e)
    assert cargas(e) == 2, "Entregas con sesión abierta no debía recargar"

    assert not errores, errores
    print("OK: actualización automática en clientes y Entregas (sin carrito, con carrito, pedido enviándose, sesión abierta)")
    b.close()
