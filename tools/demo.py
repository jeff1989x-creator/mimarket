"""Genera una tienda aislada en una carpeta nueva, sin servidores reales."""

import sys, shutil, re
from pathlib import Path

root = Path(__file__).resolve().parents[1]
out = Path(sys.argv[1])
out.mkdir()
shutil.copytree(root / "img", out / "img")
for f in root.iterdir():
    if f.suffix not in (".html", ".css", ".js", ".png", ".jpg", ".webmanifest"):
        continue
    if f.suffix in (".png", ".jpg"):
        shutil.copyfile(f, out / f.name)
        continue
    text = f.read_text()
    text = re.sub(r"^const BANCO=.*$", 'const BANCO="";', text, flags=re.M)
    text = re.sub(r"^const WA=.*$", "const WA='DEMO';", text, flags=re.M)
    text = text.replace("https://jeff1989x-creator.github.io/mimarket/", "https://demo.invalid/")
    text = re.sub(
        r"https://script\.google\.com/[^']+", "https://demo.invalid/registro", text
    )
    text = re.sub(
        r"https://docs\.google\.com/[^']+", "https://demo.invalid/hoja?", text
    )
    text = text.replace("https://wa.me/", "https://demo.invalid/whatsapp/")
    if f.suffix == ".html":
        text = text.replace(
            "<head>",
            """<head>
<meta name="robots" content="noindex">
<meta http-equiv="Content-Security-Policy" content="connect-src 'self'; form-action 'none'">
<script>
document.addEventListener('click',e=>{
  const enlace=e.target.closest('a');
  if(enlace && enlace.origin!==location.origin)e.preventDefault();
},true);
</script>""",
        )
        text = re.sub(
            r"(<body[^>]*>)",
            r'\1<div style="background:#ffd34d;color:#111;text-align:center;font-weight:bold">DEMO · Usá datos ficticios · Sin envíos reales</div>',
            text,
            count=1,
        )
        assert "DEMO ·" in text and "connect-src" in text
    (out / f.name).write_text(text)
