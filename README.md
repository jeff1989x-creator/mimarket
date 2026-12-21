# Pedidos MiMarket

App instalable de pedidos a domicilio del super Mi Market.
Dirección: https://jeff1989x-creator.github.io/mimarket/

Para cambiar precios o productos: editar el catálogo (`const P=[[...]]`) en `index.html`,
siguiendo las reglas de `CLAUDE.md` (los tres lugares: esta app, la Tienda MiMarket en Claude y la hoja de precios),
y cambiar la versión de `CACHE` en `sw.js` antes de subir.
Los precios y la disponibilidad del día llegan solos desde la hoja de precios.

No usar `actualizar.py`: está desactualizado y reemplazaría `index.html` y `sw.js` con una versión vieja
(sin Entregas ni los cambios desde la 2.0).
