"""Reproduce una hora de navegación sin compras en una pestaña visible.
Ejecutar con python tests/trafico.py [carpeta de la versión a medir].
"""

from pathlib import Path
from playwright.sync_api import sync_playwright
import shutil, sys

root = (
    Path(sys.argv[1]).resolve()
    if len(sys.argv) > 1
    else Path(__file__).resolve().parents[1]
)
with sync_playwright() as w:
    b = w.chromium.launch(
        executable_path=shutil.which("chromium"), args=["--no-sandbox"]
    )
    p = b.new_page(viewport={"width": 360, "height": 760}, service_workers="block")
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))

    def local(r):
        url = r.request.url
        if url.startswith("http://localhost/mimarket/"):
            f = root / (url.split("?")[0].split("/mimarket/")[1] or "index.html")
            if f.is_file():
                return r.fulfill(path=f)
        r.abort()

    p.route("**/*", local)
    p.add_init_script("""{
 const original=fetch;
 window.tareas=[];
 window.contador={precios:0,fotos:0,version:0};
 window.setInterval=(fn,periodo)=>tareas.push({fn,periodo});
 const timeout=setTimeout;
 window.setTimeout=(fn,ms,...args)=>{
   if(['revisar','revisarHoja','preciosEnSegundoPlano'].includes(fn.name)){
     tareas.push({fn,una:true});return 0;
   }
   return timeout(fn,ms,...args);
 };
 navigator.sendBeacon=()=>true;
 window.fetch=async (url,opt)=>{
   if(url.includes('sheet=precios')){
     contador.precios++;
     return new Response('id,precio,disponible'+String.fromCharCode(10)+Array(120).fill('999999,10,1').join(String.fromCharCode(10)));
   }
   if(url.includes('sw.js'))contador.version++;
   if(url.includes('fotos'))contador.fotos++;
   return original(url,opt);
 };
 }""")
    p.goto("http://localhost/mimarket/")
    p.wait_for_timeout(300)
    counts = p.evaluate("""async()=>{
   const inicio=Date.now();
   for(let minuto=0;minuto<60;minuto++){
     Date.now=()=>inicio+minuto*60000;
     for(const tarea of tareas){
       if(tarea.una?minuto===0:minuto>0&&minuto*60000%tarea.periodo===0)await tarea.fn();
     }
   }
   return contador;
 }""")
    print(root.name, counts, sum(counts.values()))
    assert not errors, errors
    if len(sys.argv) == 1:
        assert counts == dict(precios=12, fotos=12, version=6), counts
