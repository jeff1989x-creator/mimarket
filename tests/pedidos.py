"""Pruebas locales con Python, Playwright y Chromium. Se bloquea todo tráfico externo."""

from playwright.sync_api import sync_playwright
from pathlib import Path
import os, shutil

os.chdir(Path(__file__).resolve().parents[1])
seguimiento = ""
errores = []
with sync_playwright() as w:
    b = w.chromium.launch(
        executable_path=shutil.which("chromium"), args=["--no-sandbox"]
    )
    c = b.new_context(viewport={"width": 360, "height": 760}, service_workers="block")

    def route(r):
        url = r.request.url
        if "sheet=seguimiento" in url and seguimiento:
            return r.fulfill(
                body=seguimiento, headers={"Access-Control-Allow-Origin": "*"}
            )
        if url.startswith("http://localhost/mimarket/"):
            f = Path(url.split("?")[0].split("/mimarket/")[1] or "index.html")
            if f.name == "index.html":
                return r.fulfill(
                    content_type="text/html",
                    body=f.read_text().replace(
                        "const WA=", "window.check=code=>eval(code);const WA="
                    ),
                )
            if f.is_file():
                return r.fulfill(path=f)
        r.abort()

    c.route("**/*", route)
    p = c.new_page()
    p.on("pageerror", lambda e: errores.append(str(e)))
    p.add_init_script(
        "window.logs=[];navigator.sendBeacon=(url,b)=>{b.text().then(t=>logs.push(JSON.parse(t)));return true}"
    )
    p.add_init_script("""{
      const original=window.fetch;
      window.fetch=async (url,opt)=>{
        if(opt?.method!=='POST')return original(url,opt);
        const d=JSON.parse(opt.body);
        logs.push(d);
        return Response.json({id:d.id,acuse:3,guardia:'pendiente',ok:false});
      };
    }""")
    p.goto("http://localhost/mimarket/")

    def test(code):
        return p.evaluate("code=>window.check(code)", "(" + code + ")()")

    p.wait_for_timeout(400)
    test(
        """()=>{zone=ZONAS[0];$('#nom').value='Prueba';$('#dir').value='Casa';PIDE=['2 aguacates'];ls.set('mm.pide',PIDE);saveCart();
 document.addEventListener('click',e=>{if(e.target.id==='waOtra'||e.target.id==='confGo'){window.blocked=e.defaultPrevented;e.preventDefault()}})}"""
    )

    def enviar():
        return test(
            """()=>{HOJA_AT=Date.now();ultimoGo=0;$('#send').click();$('#confGo').click();
   return [window.blocked,decodeURIComponent($('#confGo').href),pid()]}"""
        )

    c.set_offline(True)
    assert enviar()[0] and "sin conexión" in p.locator("#err").text_content()
    assert test("()=>PIDE.length===1&&!waPending")
    c.set_offline(False)

    def comprobar(cantidad):
        blocked, url, numero = enviar()
        assert not blocked and "Pedido #" + numero in url, (blocked, url, numero)
        p.wait_for_timeout(350)
        registros = p.evaluate("logs.filter(x=>x.tipo==='pedido')")
        assert len(registros) == cantidad and registros[-1]["id"] == numero, registros
        assert p.locator("#waOtra").get_attribute("href") == p.locator(
            "#confGo"
        ).get_attribute("href")
        assert "Pendiente de confirmación" in p.locator("#rastreo").text_content()
        assert test("()=>{$('#waOtra').click();return !window.blocked}")
        test("()=>$('#waNo').click()")
        return registros[-1]

    inicial = comprobar(1)
    assert comprobar(1) == inicial
    for i, (cambio, campo, valor) in enumerate(
        [
            ("zone=ZONAS[1]", "barrio", "Morrillo"),
            ("$('#tel').value='88888888'", "tel", "+50588888888"),
            ("$('#nota').value='Casa verde'", "nota", "Casa verde"),
            ("$('#ref').value='Parque'", "ref", "Parque"),
            (
                "cart[document.querySelector('[data-inc]').dataset.inc]=2;saveCart()",
                "pide",
                ["2 aguacates"],
            ),
        ],
        2,
    ):
        test("()=>{" + cambio + "}")
        nuevo = comprobar(i)
        assert nuevo[campo] == valor and nuevo["id"] != inicial["id"]
        inicial = nuevo
    assert nuevo["items"][0]["c"] == 2
    seguimiento = '"' + nuevo["id"] + '","hoy","Enviado","","En camino",""'
    p.evaluate("dispatchEvent(new Event('online'))")
    p.wait_for_function(
        "document.querySelector('#rastreo .tE').textContent.includes('En camino')",
        timeout=3000,
    )
    seguimiento = ""
    p.reload()
    p.wait_for_timeout(350)
    assert "En camino" in p.locator("#rastreo .tE").text_content()
    assert not errores, errores
    print("OK: sin conexión, consultas, reenvío, correcciones, seguimiento y recarga")
    test("""()=>{window.intentos=[];
      window.fetch=async(url,opts)=>{
        if(!opts?.body)throw Error('Simulación sin conexión');
        const d=JSON.parse(opts.body);
        intentos.push(d.id);
        if(d.id==='MM-CORTE')throw Error('Sin respuesta');
        return Response.json({acuse:3,id:d.id,ok:intentos.length>1,guardia:intentos.length===1?'ocupado':'registrado'});
      };
      ls.set('mm.mis',[{id:'MM-PRUEBA',at:Date.now()}]);
    }""")
    test("()=>registrarConAcuse({tipo:'pedido',id:'MM-PRUEBA'})")
    assert test("()=>ls.get('mm.mis',[])[0].recibido")
    test("()=>registrarConAcuse({tipo:'pedido',id:'MM-CORTE'})")
    assert p.evaluate("intentos") == ["MM-PRUEBA", "MM-PRUEBA", "MM-CORTE"]
    assert test("()=>ls.get('mm.fallos',{})['Registro sin acuse']") >= 1
    p.evaluate("localStorage.setItem('ajeno','conservar')")
    p.once("dialog", lambda d: d.accept())
    with p.expect_navigation():
        p.evaluate("document.querySelector('#privacidad').click()")
    assert p.evaluate(
        "localStorage.getItem('ajeno')==='conservar' && ['mm.loc','mm.mis','mm.pidSig','mm.waLink','mm.nom','mm.cart','mm.tel','mm.dir','mm.fallos'].every(k=>!localStorage.getItem(k))"
    )
    assert not errores, errores
    print("OK: reintento seguro, acuse, corte, diagnóstico y privacidad")
