"""Buscador, cobertura al inicio, teléfono y compra (19 dic. 2026). Sin tráfico externo."""

from playwright.sync_api import sync_playwright
from pathlib import Path
from urllib.parse import unquote
import os, shutil, sys

os.chdir(Path(__file__).resolve().parents[1])
FOTOS = Path(sys.argv[1]) if len(sys.argv) > 1 else None

with sync_playwright() as w:
    b = w.chromium.launch(
        executable_path=shutil.which("chromium"), args=["--no-sandbox"]
    )
    c = b.new_context(
        viewport={"width": 360, "height": 740},
        service_workers="block",
        is_mobile=True,
        has_touch=True,
    )

    def route(r):
        url = r.request.url
        f = Path(url.split("?")[0].split("/mimarket/")[-1] or "index.html")
        if not url.startswith("http://localhost/mimarket/") or not f.is_file():
            return r.abort()
        if f.name == "index.html":
            return r.fulfill(
                content_type="text/html",
                body=f.read_text().replace(
                    "const WA=", "window.check=code=>eval(code);const WA="
                ),
            )
        r.fulfill(path=f)

    c.route("**/*", route)
    # mediodía en Nicaragua, con la promoción de diciembre activa
    p = c.new_page()
    p.clock.install(time="2026-12-19T18:00:00Z")
    errores = []
    p.on("pageerror", lambda e: errores.append(str(e)))
    p.add_init_script(
        "localStorage.setItem('mm.guia','1');window.logs=[];"
        "navigator.sendBeacon=(u,b)=>{b.text().then(t=>logs.push(JSON.parse(t)));return true}"
    )
    p.goto("http://localhost/mimarket/")
    p.wait_for_timeout(700)
    T = lambda code: p.evaluate("c=>window.check(c)", "(" + code + ")()")
    ver = lambda s: p.locator(s).is_visible()

    def foto(n):
        if FOTOS:
            p.clock.run_for(600)
            p.wait_for_timeout(400)
            p.screenshot(path=str(FOTOS / f"{n}.png"))

    T(
        "()=>document.addEventListener('click',e=>{if(e.target.closest('#waOtra,#confGo,.check-wa'))e.preventDefault()})"
    )

    # Buscador: lo esperado debe salir primero
    primero = {
        "chile dulce": "Chiltoma (unidad)", "chiles dulces": "Chiltoma (unidad)", "chiltoma": "Chiltoma (unidad)",
        "papel sanitario": "Papel higiénico", "papel toilet": "Papel higiénico", "papel higienico": "Papel higiénico",
        "queso": "Queso", "carne": "Carne", "aceite": "Aceite", "sal": "Sal ", "frijol": "Frijol ", "frijoles": "Frijol",
        "coca": "Coca Cola", "coca-cola": "Coca Cola", "pega escolar": "Pega", "pegamento": "Pegamento", "goma": "Goma",
        "condones": "Preservativos", "huebos": "Huevos", "arros": "Arroz", "asucar": "Azúcar", "tomate": "Tomate (libra)",
        "leche": "Leche", "cerdo": "", "jalapeño": "", "toña": "Toña lata 350 ml", "papa": "Papa (libra)", "cebolla": "Cebolla (libra)",
    }
    for q, x in primero.items():
        l = T(f"()=>buscar({q!r}).l.filter(p=>!p.o).slice(0,4).map(p=>p.n)")
        print(f"{q:16}", l)
        assert l and l[0].startswith(x), (q, l)
    assert T("()=>buscar('zxqwv').l.length") == 0

    # Cobertura visible desde el inicio
    assert ver("#deliveryZone") and not ver("#zonaB")
    foto("1-inicio")
    p.select_option("#deliveryZone", "Carretera Morrillo")
    txt = p.locator("#zonaB").inner_text()
    assert p.locator("#deliveryZone option:checked").text_content() == "Carretera Morrillo (hasta 4 km)"
    assert "Si vivís más lejos, elegí «Otra zona»" in p.locator("#deliveryStatus").text_content()
    assert T("()=>datosPedido().barrio") == "Carretera Morrillo"
    assert "Carretera Morrillo (hasta 4 km)" in txt and "Envío GRATIS" in txt and not ver("#deliveryZone"), txt
    foto("2-zona")
    p.click("#zonaB")
    assert ver("#deliveryZone")
    p.select_option("#deliveryZone", "Caño Luis")
    assert "Caño Luis" in p.locator("#zonaB").inner_text()
    p.reload()
    p.wait_for_timeout(600)
    assert "Caño Luis" in p.locator("#zonaB").inner_text()
    T(
        "()=>document.addEventListener('click',e=>{if(e.target.closest('#waOtra,#confGo,.check-wa'))e.preventDefault()})"
    )

    # quien tenía guardado el nombre anterior conserva su barrio
    T("()=>ls.set('mm.zone','Morrillo')")
    p.reload()
    p.wait_for_timeout(600)
    assert "Carretera Morrillo" in p.locator("#zonaB").inner_text()
    T(
        "()=>document.addEventListener('click',e=>{if(e.target.closest('#waOtra,#confGo,.check-wa'))e.preventDefault()})"
    )

    # Errores junto al campo
    T("()=>{zone='';ls.set('mm.zone','');horario();cart={23588:2};saveCart();openSlip(true)}")
    foto("3-carrito")
    enviar = lambda: T("()=>{HOJA_AT=Date.now();$('#send').click()}")
    enviar()
    assert p.locator("#checkoutZone + .fe").inner_text() == "Elegí tu barrio de entrega."
    p.select_option("#checkoutZone", "Carretera Morrillo")
    assert p.locator(".fe").count() == 0
    enviar()
    assert p.locator("#nom + .fe").count() == 1
    foto("4-error")
    p.fill("#nom", "Prueba")
    enviar()
    assert p.locator("#dir + .fe").count() == 1
    p.fill("#dir", "Casa")
    p.fill("#tel", "123")
    enviar()
    assert p.locator("#tel + .fe").count() == 1
    p.fill("#tel", "")

    # Teléfono: se pide una vez y se puede seguir sin él
    enviar()
    assert ver("#err #telSi") and ver("#telNo") and not ver("#conf")
    foto("5-telefono")
    T("()=>$('#telNo').click()")
    assert ver("#conf")
    T("()=>$('#confNo').click()")
    enviar()
    assert ver("#conf")
    T("()=>$('#confNo').click()")
    # cliente que vuelve: la tarjeta de datos guardados ofrece agregarlo
    T("()=>{editDat=false;datos()}")
    p.click("#datCard #telSi")
    p.fill("#tel", "8888 8888")
    T("()=>{editDat=false;datos()}")
    assert "8888 8888" in p.locator("#datCard").inner_text()

    # Entrega especial
    p.select_option("#checkoutZone", "otra")
    assert "Por confirmar" in p.locator("#cartTotals").inner_text()
    enviar()
    p.clock.run_for(400)
    assert "Por confirmar" in p.locator("#confRs").inner_text()
    foto("6-especial")
    T("()=>{ultimoGo=0;$('#confGo').click()}")
    p.wait_for_timeout(300)
    d = p.evaluate("logs.filter(x=>x.tipo==='pedido').at(-1)")
    m = unquote(p.locator("#confGo").get_attribute("href"))
    assert d["barrio"] == "Otra zona (por confirmar)" and d["env"] == 0 and d["tel"] == "+50588888888"
    assert d["nota"].startswith("Entrega especial") and "ENTREGA ESPECIAL" in m
    assert "Envío: por confirmar" in m and "Envío: GRATIS" not in m and "Total sin envío" in m
    # barrios nuevos: gratis en diciembre, con tiempo por confirmar
    def pedir(nuevo):
        T("()=>{$('#waNo').click();$('#confNo').click()}")
        p.select_option("#checkoutZone", nuevo)
        T("()=>{HOJA_AT=Date.now();$('#send').click();ultimoGo=0;$('#confGo').click()}")
        p.wait_for_timeout(300)
        return (
            p.evaluate("document.querySelector('#zonaB').textContent"),
            p.evaluate("logs.filter(x=>x.tipo==='pedido').at(-1)"),
            unquote(p.locator("#confGo").get_attribute("href")),
        )

    for nuevo in ("Las Argentinas", "La Culebra"):
        z, d, m = pedir(nuevo)
        assert nuevo in z and "Envío GRATIS" in z and "tiempo por confirmar" in z and "minutos" not in z, z
        assert "Gratis" in p.locator("#cartTotals").inner_text()
        assert d["barrio"] == nuevo and d["env"] == 0 and "Entrega especial" not in d["nota"]
        assert f"Barrio nuevo: {nuevo}" in m and "Envío: GRATIS" in m and f"· {nuevo}" in m
    foto("7-nuevo")
    # los barrios de siempre no cambian
    z, d, m = pedir("Cruz Verde")
    assert "Envío GRATIS" in z and "Barrio nuevo" not in m and d["barrio"] == "Cruz Verde"
    p.clock.set_fixed_time("2027-01-02T18:00:00Z")
    z, d, m = pedir("La Culebra")
    assert "envío y tiempo por confirmar" in z and d["env"] == 0 and "Envío: por confirmar" in m and "C$ 20" not in m, (z, m)
    p.select_option("#checkoutZone", "otra")
    # en enero vuelve la tarifa vigente, y la zona especial sigue por confirmar
    p.clock.set_fixed_time("2027-01-02T18:00:00Z")
    assert T("()=>tot(items()).env") == 0
    T("()=>{zone='Carretera Morrillo';horario();slip()}")
    assert T("()=>tot(items()).env") == 20
    assert "C$ 20" in p.evaluate("document.querySelector('#zonaB').textContent")
    assert "C$ 20" in p.locator("#cartTotals").inner_text()
    assert not errores, errores
    b.close()
print("OK: buscador, cobertura, errores, teléfono y entrega especial")
