"""Actualiza la app instalable a partir de la tienda publicada en Claude.
Uso: python3 actualizar.py tienda.html   (escribe index.html y renueva sw.js)"""
import sys, time
# Desactualizado (dic. 2026): borraría Entregas de sw.js y los cambios de index.html desde la 2.0.
if '--forzar' not in sys.argv:
    sys.exit('actualizar.py está desactualizado y no se debe usar. Ver README.md y CLAUDE.md.')
sys.argv.remove('--forzar')
OUT='.'
ver = time.strftime('%Y%m%d%H%M')
open(f'{OUT}/sw.js', 'w').write(f"""// Pedidos MiMarket valida el catálogo al abrir y guarda una copia para cuando se pierde la conexión.
const CACHE = 'mimarket-{ver}';
const BASE = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './destacados.css', './destacados.js', './alternativas.css', './alternativas.js', './lista.js', './rastreo.js', './img/catalogo/fotos.json'];

self.addEventListener('install', event => {{
  const files = BASE.map(file => new Request(new URL(file, self.registration.scope), {{ cache: 'reload' }}));
  event.waitUntil(caches.open(CACHE)
    .then(cache => cache.addAll(files))
    .then(() => self.skipWaiting()));
}});

self.addEventListener('activate', event => {{
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys
      .filter(key => key.startsWith('mimarket-') && key !== CACHE)
      .map(key => caches.delete(key))))
    .then(() => self.clients.claim()));
}});

self.addEventListener('fetch', event => {{
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin || new URL(request.url).searchParams.has('v')) return;

  const navigation = request.mode === 'navigate';
  const revalidate = navigation || ['script', 'style'].includes(request.destination);
  const options = revalidate ? {{ cache: 'no-cache' }} : undefined;
  event.respondWith(fetch(request, options).then(response => {{
    if (response.ok) {{
      const copy = response.clone();
      event.waitUntil(caches.open(CACHE).then(cache => cache.put(request, copy)).catch(() => {{}}));
    }}
    return response;
  }}).catch(async () => {{
    const cache = await caches.open(CACHE);
    const cached = await cache.match(request);
    if (cached || !navigation) return cached || Response.error();
    return (await cache.match('./')) || (await cache.match('./index.html')) || Response.error();
  }}));
}});
""")

HEAD = """<link rel="manifest" href="manifest.webmanifest">
<meta name="theme-color" content="#111111">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="MiMarket">
<meta name="apple-mobile-web-app-status-bar-style" content="black">
<link rel="icon" type="image/png" sizes="192x192" href="icon-192.png">
<link rel="apple-touch-icon" href="icon-180.png">
<meta name="description" content="Haz tu pedido del super Mi Market y envíalo por WhatsApp.">
<meta property="og:title" content="Pedidos MiMarket">
<meta property="og:description" content="Arma tu pedido y envíalo por WhatsApp. Entrega a domicilio.">
<meta property="og:image" content="icon-512.png">
<link rel="stylesheet" href="destacados.css">
<script src="destacados.js" defer></script>
<style>
#inst{position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:60;display:flex;gap:10px;align-items:center;background:#111;color:#fff;border-radius:14px;padding:10px 12px;box-shadow:0 8px 24px #0005;max-width:520px;margin:0 auto}
#inst[hidden]{display:none}#inst img{width:40px;height:40px;border-radius:10px}
#inst p{margin:0;flex:1;font-size:14px;line-height:1.3}#inst b{display:block;font-size:15px}
#inst .si{background:#ffa000;color:#111;border:0;border-radius:10px;padding:9px 14px;font:800 15px "Nunito Sans",sans-serif}
#inst .no{background:none;border:0;color:#bbb;font-size:20px;padding:4px 6px}
</style>
"""

BODY = """<div id="inst" hidden role="dialog" aria-label="Instalar app"><img src="icon-96.png" alt=""><p><b>Instala la app MiMarket</b><span id="instTxt">Pide más rápido desde tu pantalla de inicio.</span></p><button type="button" class="si" id="instSi">Instalar</button><button type="button" class="no" id="instNo" aria-label="Cerrar">✕</button></div>
<script>
(()=>{
 if('serviceWorker' in navigator)addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));
 const box=document.getElementById('inst'),si=document.getElementById('instSi'),txt=document.getElementById('instTxt');
 const ya=matchMedia('(display-mode: standalone)').matches||navigator.standalone;
 let no=false;try{no=localStorage.getItem('mm.noinst')==='1'}catch(e){}
 if(ya||no)return;
 let ev=null;
 addEventListener('beforeinstallprompt',e=>{e.preventDefault();ev=e;setTimeout(()=>box.hidden=false,2500)});
 si.onclick=async()=>{if(ev){ev.prompt();await ev.userChoice;ev=null;box.hidden=true}else box.hidden=true};
 document.getElementById('instNo').onclick=()=>{box.hidden=true;try{localStorage.setItem('mm.noinst','1')}catch(e){}};
 addEventListener('appinstalled',()=>box.hidden=true);
 if(/iphone|ipad|ipod/i.test(navigator.userAgent)){txt.textContent='En Safari toca Compartir ⬆️ y luego "Agregar a inicio".';si.textContent='Entendido';setTimeout(()=>box.hidden=false,2500)}
})();
</script>
"""

src = open(sys.argv[1], encoding='utf-8').read()
src = src[src.index('<!DOCTYPE html>'):]
if 'id="inst"' in src: sys.exit('Ese archivo ya es la app; usa la tienda original.')
src = src.replace('<title>Tienda MiMarket</title>', '<title>Pedidos MiMarket</title>', 1)
src = src.replace('</head>', HEAD + '</head>', 1)
i = src.rindex('</body>')
src = src[:i] + BODY + src[i:]
open('index.html', 'w', encoding='utf-8').write(src)
print('index.html actualizado', len(src), ver)
