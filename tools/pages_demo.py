"""ZIP exclusivo para carga directa de una demo de la tienda en Cloudflare Pages."""
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
from subprocess import run
from zipfile import ZipFile, ZIP_DEFLATED
from base64 import b64encode

destino = Path(sys.argv[1])
with TemporaryDirectory() as temp:
    out = Path(temp) / 'tienda'
    run([sys.executable, Path(__file__).with_name('demo.py'), out], check=True)
    html = (out / 'index.html').read_text()
    sw = (out / 'sw.js').read_text()
    excluir = {'logo-mimarket.jpg','icon-96.png','entregas.html','entregas.webmanifest',
               'entregas-192.png','entregas-512.png','entregas-maskable-512.png'}
    for css in ('destacados.css','alternativas.css'):
        html = html.replace(f'<link rel="stylesheet" href="{css}">',
                            '<style>'+ (out/css).read_text() +'</style>')
        excluir.add(css)
    for nombre in excluir:
        sw = sw.replace(f", './{nombre}'", '')
    icon = b64encode((out / 'icon-96.png').read_bytes()).decode()
    html = html.replace('src="icon-96.png"',f'src="data:image/png;base64,{icon}"')
    (out / 'index.html').write_text(html)
    (out / 'sw.js').write_text(sw)
    archivos = [f for f in out.rglob('*') if f.is_file() and f.name not in excluir]
    if len(archivos)>1000 or 'demo.invalid/registro' not in html or 'DEMO ·' not in html:
        raise ValueError('Revisar límites y aislamiento de la demo')
    with ZipFile(destino,'x',ZIP_DEFLATED) as z:
        for f in archivos:
            z.write(f, f.relative_to(out))
    print(len(archivos),destino)
