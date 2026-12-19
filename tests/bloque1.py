"""Bloque 1 (19 dic. 2026): aviso de corrección, reenvío por WhatsApp y colores de respaldo. Sin tráfico externo."""

from playwright.sync_api import sync_playwright
from pathlib import Path
from urllib.parse import unquote
import os, shutil

os.chdir(Path(__file__).resolve().parents[1])
TIPOS = {".html": "text/html", ".css": "text/css", ".js": "text/javascript"}


def abrir(b, antiguo=False, tema="light"):
    c = b.new_context(
        viewport={"width": 360, "height": 740},
        service_workers="block",
        color_scheme=tema,
        is_mobile=True,
        has_touch=True,
    )

    def route(r):
        url = r.request.url
        f = Path(url.split("?")[0].split("/mimarket/")[-1] or "index.html")
        if not url.startswith("http://localhost/mimarket/") or not f.is_file():
            return r.abort()
        if f.suffix not in TIPOS:
            return r.fulfill(path=f)
        t = f.read_text()
        if f.name == "index.html":
            t = t.replace("const WA=", "window.check=code=>eval(code);const WA=")
        if antiguo:  # imita un navegador que no conoce light-dark()
            t = t.replace("light-dark(", "desconocida(")
        r.fulfill(body=t, content_type=TIPOS[f.suffix])

    c.route("**/*", route)
    p = c.new_page()
    p.errores = []
    p.on("pageerror", lambda e: p.errores.append(str(e)))
    p.add_init_script(
        "localStorage.setItem('mm.guia','1');window.logs=[];"
        "navigator.sendBeacon=(u,b)=>{b.text().then(t=>logs.push(JSON.parse(t)));return true}"
    )
    p.goto("http://localhost/mimarket/")
    p.wait_for_timeout(500)
    return c, p


with sync_playwright() as w:
    b = w.chromium.launch(
        executable_path=shutil.which("chromium"), args=["--no-sandbox"]
    )
    c, p = abrir(b)
    T = lambda code: p.evaluate("c=>window.check(c)", "(" + code + ")()")
    sin_salir = "()=>document.addEventListener('click',e=>{if(e.target.closest('#waOtra,#confGo,#exAgain'))e.preventDefault()})"
    T(sin_salir)

    def preparar(cantidad):
        T(
            "()=>{sinTel=true;zone=ZONAS[0];$('#nom').value='Prueba';$('#dir').value='Casa';$('#nota').value='Timbre';"
            f"cart={{23588:{cantidad}}};saveCart()}}"
        )

    def enviar():
        T("()=>{HOJA_AT=Date.now();ultimoGo=0;$('#send').click();$('#confGo').click()}")
        p.wait_for_timeout(350)
        return (
            p.evaluate("logs.filter(x=>x.tipo==='pedido').at(-1)"),
            unquote(p.locator("#confGo").get_attribute("href")),
        )

    preparar(1)
    uno, m = enviar()
    assert uno["nota"] == "Timbre" and "Corrige" not in m
    p.click("#waNo")
    preparar(2)
    dos, m = enviar()
    assert dos["nota"] == f"Corrige y reemplaza al pedido {uno['id']} · Timbre"
    assert f"Corrige y reemplaza al pedido {uno['id']}" in m and dos["id"] in m
    # la corrección se recuerda aunque se cierre la app
    p.reload()
    p.wait_for_timeout(500)
    T(sin_salir)
    p.click("#waNo")
    preparar(3)
    tres, m = enviar()
    assert f"a los pedidos {uno['id']}, {dos['id']}" in tres["nota"], tres["nota"]
    assert f"a los pedidos {uno['id']}, {dos['id']}" in m

    # tras «Ya envié», el reenvío abre el mismo mensaje y no registra otro pedido
    p.click("#waSi")
    p.wait_for_timeout(200)
    antes = p.evaluate("logs.filter(x=>x.tipo==='pedido').length")
    enlace = p.locator("#exAgain").get_attribute("href")
    assert p.locator("#exAgain").is_visible() and unquote(enlace) == m
    p.click("#exAgain")
    assert p.evaluate("logs.filter(x=>x.tipo==='pedido').length") == antes
    p.click("#exOk")

    # la compra siguiente es un pedido nuevo, sin aviso
    preparar(1)
    cuatro, m = enviar()
    assert cuatro["nota"] == "Timbre" and "Corrige" not in m
    assert cuatro["id"] not in (uno["id"], dos["id"], tres["id"])
    # pasada una hora ya no se trata como corrección
    p.click("#waNo")
    T("()=>ls.set('mm.pidAt',Date.now()-61*6e4)")
    preparar(5)
    cinco, m = enviar()
    assert cinco["id"] != cuatro["id"] and "Corrige" not in m
    assert cinco["nota"] == "Timbre"
    # doble toque: un solo registro
    p.click("#waNo")
    preparar(6)
    n = p.evaluate("logs.filter(x=>x.tipo==='pedido').length")
    T(
        "()=>{HOJA_AT=Date.now();ultimoGo=0;$('#send').click();for(let i=0;i<3;i++)$('#confGo').click()}"
    )
    p.wait_for_timeout(300)
    assert p.evaluate("logs.filter(x=>x.tipo==='pedido').length") == n + 1
    assert not p.errores, p.errores
    c.close()

    for tema in ("light", "dark"):
        c, p = abrir(b, antiguo=True, tema=tema)
        p.evaluate(
            "window.check(\"cart={23588:2};saveCart();openSlip(true)\")"
        )
        p.wait_for_timeout(500)
        fondo = p.evaluate("getComputedStyle(document.querySelector('#slip')).backgroundColor")
        texto = p.evaluate("getComputedStyle(document.body).color")
        assert (fondo, texto) == ("rgb(255, 255, 255)", "rgb(29, 25, 21)"), (fondo, texto)
        assert not p.errores, p.errores
        c.close()
    b.close()
print("OK: corrección, reenvío, pedido nuevo, límite de una hora, doble toque y colores de respaldo")
