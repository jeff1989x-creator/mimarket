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

## Mantenimiento 14 dic. 2026
- Al abrir «¿Todo bien con tu pedido?» la app vuelve a leer la hoja de precios (si la última lectura tiene más de 1 min) y muestra «⚠️ Cambiaron precios de tu pedido» si un producto del carrito cambió de precio o se agotó. El botón espera hasta 8 s mientras revisa.
- «Sí, enviar» ignora un segundo toque durante 5 s. El servidor debe rechazar números de pedido repetidos: `apps-script/Guardia.gs` (se instala a mano en el Apps Script de la hoja privada; instrucciones dentro del archivo).
- Teléfono: sigue opcional, se recuerda como nombre y dirección; si se escribe se valida (`telNI`) y se guarda +505XXXXXXXX.
- Respaldo de la versión anterior: rama `respaldo-antes-2026-12-14`.
- Hoja privada: pestaña «Inconsistencias» (fórmula sobre «Inventario», productos en 0 o negativos) y columna Y «Conciliación» de Pedidos (MM-MDPTQ4 fila 46 = duplicado técnico).

## Mejoras 19 dic. 2026
- Bloque 1: `light-dark()` siempre lleva un color de respaldo antes (navegadores anteriores a 2024). Si un pedido ya registrado se cambia antes de 1 hora, el nuevo dice «Corrige y reemplaza al pedido…» en WhatsApp y en la nota (`CORRIGE`, `mm.corrige`). Respaldo: rama `respaldo-antes-2026-12-19`.
- Buscador: `FRASES` cambia nombres populares de dos palabras; `VEND` y `BASICAS` solo ordenan los resultados.
- Cobertura: el barrio se elige en la portada (`#zonaIni`). «Otra zona» envía una entrega especial: envío por confirmar, C$0 en el registro y aviso en la nota.
- Barrios nuevos (`ZONAS_NUEVAS`: Las Argentinas, La Culebra): envío gratis en diciembre y tiempo por confirmar. Desde el 1 de enero el envío también queda por confirmar; al aprobar tarifa y tiempo, pasarlos a `ZONAS`. Respaldo previo a esta publicación: rama `respaldo-antes-cobertura-2026-12-19`.
- Teléfono: sigue opcional; se pide una vez por visita antes de confirmar, con «Seguir sin teléfono». Los errores salen junto al campo (`marcar`).
- Pruebas: `tests/pedidos.py`, `tests/bloque1.py` y `tests/bloques235.py`.
- Barrio «Morrillo» pasó a llamarse «Carretera Morrillo» (19 dic. 2026). En la hoja, los pedidos anteriores conservan «Morrillo»: sumarlos juntos en los informes. Se atiende hasta 4 km: `LIMITE` muestra ese aviso al cliente y en la hoja se guarda solo el nombre.

## Sistema visual (19 dic. 2026)
- Variables al inicio de los estilos de `index.html`: colores (`--k` negro del letrero, `--o` naranja de acciones, `--r` rojo solo ofertas y avisos, `--g`/`--wa` verde, `--o-soft`, `--r-soft`, `--g-soft`, `--surface`, `--o-strong` para enlaces), letra `--fs-1`…`--fs-6` (13/14/16/18/22/28), radios `--rd-1/2/3/p` (8/12/16/píldora) y sombras `--sh-1/2`. Títulos y precios en Baloo 2 (`--font-t`), texto en Nunito Sans.
- La capa «Sistema visual MiMarket» al final del primer `<style>` unifica tarjetas, botones, etiquetas y precios. Usar siempre estas variables, no colores ni tamaños sueltos.
- Respaldo previo: rama `respaldo-antes-estilo-2026-12-19`.

## Actualización automática (19 dic. 2026)
- Clientes (`index.html`, `updIntentar`/`nuevaVersion`): cada 3 min y al volver a la app se lee `sw.js` y se pide al teléfono revisar el service worker. Si cambió `CACHE`: sin carrito ni búsqueda recarga al momento; con carrito, búsqueda o pedido abierto avisa y recarga al salir de la app (el carrito queda guardado). Nunca recarga con un pedido «enviando» en `mm.p0.outbox.v1` ni en los 10 min después de enviarlo.
- Entregas (`revisarVersion`): igual, pero solo recarga si nadie tiene la sesión abierta (recargar cierra la sesión).
- Prueba: `tests/actualizacion.py`. Respaldo previo: rama `respaldo-antes-autoactualizar-2026-12-19`.
- Ojo: desde el «P0 piloto» (commit 143fd4a) `tests/pedidos.py`, `bloque1.py` y `bloques235.py` fallan porque esperan el registro por sendBeacon; hay que actualizarlas a la cola P0.
- Solo modo claro (decisión del dueño, 19 dic. 2026): `color-scheme:light` fijo y `<meta name="color-scheme" content="light">`; la app ya no sigue el modo oscuro del teléfono y se quitó el botón Claro/Oscuro. Los `light-dark()` del CSS quedan pero siempre dan el color claro. Prueba: `tests/tema.py`.

## Rifa con boletos numerados (20 dic. 2026)
- El boleto ya no es el número de pedido: el panel numera los pedidos entregados del 5 al 22 de dic. desde el 1, por hora de entrega (calc `rifa`), y muestra al lado el pedido y un botón «Avisar» que abre WhatsApp con el número. La app ya no muestra un número: avisa que el número llega por WhatsApp al entregar.

## Navidad (20 dic. 2026)
- Del 1 dic. al 6 ene. un script al inicio del `<head>` pone la clase `navidad` en `<html>`; el 7 de enero todo vuelve solo al estilo normal. Bloque CSS «Temporada navideña»: franja verde pino con puntitos, luces, árbol de Navidad (SVG dentro del CSS, `.top::before`), saludo `.nav-saludo`, etiquetas y barra en verde, rifa y ofertas en rojo, nieve liviana (`.nieve`, no sale con «reducir animaciones»). Los botones de compra siguen naranja.
- Carrusel «🎄 Para tu cena navideña»: ids en `NAVIDAD` (cerdo, piernas, manzana, sidra, vino, pasas, piña, mayonesa, Coca Cola 3 L, Eskimo ron con pasas).
- Logo del encabezado: ahora WebP sin fondo negro (queda para siempre).
- Respaldo previo: rama `respaldo-antes-navidad-2026-12-20`.
- El cliente ve en la tarjeta de la rifa cuántos boletos tiene («🎟️ Tenés N boletos»): `rifaContar` lee la pestaña pública `rifa` de la hoja de precios (A dispositivo, B boletos; fórmula QUERY+IMPORTRANGE de la hoja privada: pedidos Entregado del 5 al 22 dic., sin el teléfono interno zrzeapjl). Cuenta solo los pedidos hechos desde ese teléfono. Los números siguen llegando por WhatsApp desde el panel. Prueba: `tests/rifa.py`.

## Sin «Repetir pedido» (20 dic. 2026)
- El dueño pidió quitar el recuadro «¿Lo mismo de la vez pasada? · Repetir pedido» de la portada: no volver a ponerlo. `#rep` se conserva vacío porque `rastreo.js` ubica ahí el seguimiento. Prueba: `tests/sin_repetir.py`.

## Auditoría (21 dic. 2026)
- `apps-script/Guardia.gs` es una copia exacta de lo instalado en Google (versión 9 de la aplicación web, 21 dic. 2026, 18:24). Pedidos de la cola P0 (con `intento`): valida el número (`MM-…`, o `MMTEST-…`) y los guarda `p0Registrar_` (acuse v2; número inválido → `INVALIDO` v2). Pedidos de la app anterior: solo `MM-XXXXXX`. Lo demás se limpia (texto que empieza con = + - @ queda como texto) y pasa a `doPostOriginal`. Entregas (`equipo-mm-v2`) no se toca. Prueba sin tocar la hoja: `probarLimpieza()`.
- El servidor tiene además `Código.gs` (con las claves de entregas), `AccesoEntregas.gs` y `P0_RegistroSeguro_D.gs`, que NO están en el repositorio (es público): Guardia.gs no funciona sin ellos. No subir `Código.gs` a GitHub. Si se cambia Guardia.gs en Google, volver a copiarlo aquí.
- `actualizar.py` no corre sin `--forzar` (está desactualizado); el README ya no lo recomienda.
- «Ya envié el pedido» (`#waDone`) termina con `terminar()`, igual que «Ya envié el mensaje».
- `mimarket-privado` es una copia vieja (17 dic.): trabajar siempre en este repositorio. Respaldo previo: rama `respaldo-antes-auditoria-2026-12-21`.

## Ofertas con fecha propia (28 dic. 2026)
- En `OFE`, cada oferta puede llevar `h` (último día, AAAA-MM-DD). Sin `h` termina en `OFE_HASTA`. Igual en la Tienda de Claude.
- 12 ofertas nuevas aprobadas por el dueño, hasta el 31 de enero de 2027. Las anteriores y el Precio loco terminan el 31 de diciembre de 2026.
- Respaldo previo: rama `respaldo-antes-ofertas-2026-12-28`.
