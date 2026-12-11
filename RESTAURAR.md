# Cómo volver a la versión anterior de Pedidos MiMarket

La versión publicada antes de la 2.0 (11 dic. 2026, commit 32aa205) está guardada en la rama `respaldo-antes-v2` de este repositorio.

## Opción rápida (desde GitHub, sin programar)
1. Abrir https://github.com/jeff1989x-creator/mimarket/compare/main...respaldo-antes-v2
2. Pedirle a Claude: «Restaurá Pedidos MiMarket a la rama respaldo-antes-v2».

## Opción técnica
```
git checkout main
git checkout respaldo-antes-v2 -- index.html sw.js
git rm --cached lista.js && rm lista.js   # opcional
# cambiar CACHE en sw.js a una versión nueva para que los teléfonos se actualicen
git commit -am "Volver a la versión anterior" && git push
```
Los pedidos, la hoja de Google y el panel no se tocan: solo cambia la página de los clientes. El enlace y el QR siguen iguales.
