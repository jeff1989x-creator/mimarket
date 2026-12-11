# Reglas de Pedidos MiMarket

## REGLA: todo producto se agrega en LOS DOS lugares

Cada vez que se agregue, quite o cambie un producto del catálogo (el arreglo `const P=[[...]].map(` en `index.html`), hay que hacer el mismo cambio en:

1. **Esta app** (`index.html` de este repositorio, publicada en https://jeff1989x-creator.github.io/mimarket/). Es la que usan los clientes por el QR.
2. **La Tienda MiMarket en Claude** (artifact slug `25e74589-39d2-4564-a9e2-b8bcd2601de8`, https://claude.ai/artifact/5gU7eTRm9jb2uto3iebJyM, pública: publicar con `shared_live: "public"` y `artifact_title: "Tienda MiMarket"`). La tarea de cada hora toma de ahí la lista de productos para revisar precios y existencias en Facil POS.
3. **La hoja de precios** (Google Sheets `1BusGyzklO50FDFPaIYkF_3sDJnDK3XE_qgJVGC8zFS8`, pestaña `precios`, columnas id, precio, disponible): agregar una fila por producto nuevo para que funcione de inmediato (la tarea de cada hora la reescribe después).

Al terminar, comprobar que los dos catálogos tienen los mismos ids. Si falta uno de los lugares, el producto no se actualiza solo (precio ni "No disponible").

## Otras reglas

- Formato de cada producto: `[id_pos, nombre_tienda, precio, seccion, icono, oculto, por_libra, nombre_pos]`.
- Solo productos con existencia en Facil POS. No agregar medicamentos que necesitan receta (antibióticos, inyectables, presión, prednisona, Tramadol, Viagra) salvo que el dueño lo pida.
- Después de cambiar `index.html`, cambiar la versión de `CACHE` en `sw.js` para que los teléfonos descarguen la versión nueva.
- No quitar el registro de pedidos (`REG`, `regPedido`): es lo que alimenta el panel y la página de Entregas.

## Versión 2.0 (11 dic. 2026)

- Buscador: `buscar()` en `index.html` (palabras vacías, tamaños «3 litros = 3 L», sinónimos por prefijo, resultados parecidos). La lista de resultados y la lista inteligente usan la misma función.
- Lista de compras inteligente: `lista.js` (escribir o dictar la lista, foto por WhatsApp). Usa `window.MiMarketCore`; no inventa productos: lo que no encuentra va «por confirmar».
- Embudo: la función `embudo()` anota cada paso una vez por visita en la pestaña Visitas con Tipo «paso: …» (no cambia el conteo de visitantes del panel).
- La app busca versión nueva leyendo `sw.js`, no la página entera: siempre cambiar `CACHE` al publicar.
- `actualizar.py` está desactualizado frente a `index.html`: no usarlo sin revisarlo.
- Volver atrás: la rama `respaldo-antes-v2` tiene la versión anterior (ver RESTAURAR.md).
- Rastreo del cliente: `rastreo.js`. El teléfono guarda sus números de pedido (`mm.mis`); el estado sale de la pestaña pública `seguimiento` de la hoja de precios (fórmula IMPORTRANGE de la hoja privada: solo pedido, fecha, estado, seguimiento e historial, sin datos personales). El avance (Confirmado, En preparación, Listo, En camino) se guarda en las columnas W (Seguimiento) y X (Historial de estados) de la hoja de pedidos; la columna R (Estado) sigue siendo solo Entregado/Cancelado. Se marca desde el panel o desde Entregas con «🛵 Salgo con el pedido», que usa la acción `avance` del mismo Apps Script del registro (versión 5 de la implementación, mismo enlace /exec). No hay un Apps Script aparte.
