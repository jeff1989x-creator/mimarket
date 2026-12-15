/**
 * Guardia de pedidos MiMarket — evita pedidos duplicados en el servidor.
 * (14 dic. 2026)
 *
 * Cómo instalar (5 minutos, no cambia el enlace /exec ni la app):
 *  1. Abrir la hoja privada «Pedidos app MiMarket» → Extensiones → Apps Script.
 *  2. En el archivo donde está `function doPost(e)`, cambiarle el nombre a
 *     `function doPostOriginal(e)` (solo el nombre; no tocar nada más).
 *  3. Crear un archivo nuevo (+ → Secuencia de comandos) llamado «Guardia»
 *     y pegar TODO este texto.
 *  4. Implementar → Administrar implementaciones → lápiz → Versión: «Nueva versión»
 *     → Implementar. (Así el enlace /exec sigue siendo el mismo.)
 *
 * Cómo volver atrás: borrar el archivo «Guardia», devolverle el nombre `doPost`
 * a `doPostOriginal` y publicar una versión nueva.
 *
 * Qué hace:
 *  - Un solo pedido a la vez (LockService): dos envíos simultáneos no se cruzan.
 *  - Si el número de pedido (MM-…) ya está en la pestaña Pedidos, no lo vuelve
 *    a escribir: ni la fila del pedido, ni sus productos, ni el seguimiento.
 *  - Si un envío anterior quedó a medias (pedido sin productos), completa las
 *    líneas que faltan con los datos del reenvío.
 *  - Todo lo demás (visitas, búsquedas, estados, avance) pasa sin cambios.
 */
function doPost(e) {
  var d = {};
  try { d = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (x) { d = {}; }
  if (d.tipo !== 'pedido' || !d.id) return doPostOriginal(e);

  var id = String(d.id).trim();
  var cache = CacheService.getScriptCache();
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) {
    // Mejor no registrar que registrar dos veces: el pedido igual llega por WhatsApp.
    console.warn('Guardia: sin turno para ' + id);
    return respuestaGuardia_('ocupado', id);
  }
  try {
    if (d.items && d.items.length && cache.get('ped3:' + id) === String(d.items.length)) return respuestaGuardia_('duplicado', id);
    var libro = libroPedidos_();
    if (existeEnColumnaA_(libro.getSheetByName('Pedidos'), id)) {
      completarLineas_(libro, id, d);
      SpreadsheetApp.flush();
      if (!lineasCompletas_(libro, id, d))
        return respuestaGuardia_('pendiente', id);
      cache.put('ped3:' + id, String(d.items.length), 21600);
      console.log('Guardia: reenvío ignorado ' + id);
      return respuestaGuardia_('duplicado', id);
    }
    var r = doPostOriginal(e);
    SpreadsheetApp.flush();
    if (!existeEnColumnaA_(libro.getSheetByName('Pedidos'), id) ||
        !lineasCompletas_(libro, id, d))
      return respuestaGuardia_('pendiente', id);
    cache.put('ped3:' + id, String(d.items.length), 21600);
    return d.acuse === 3 ? respuestaGuardia_('registrado', id) : r;
  } finally {
    lock.releaseLock();
  }
}

/** La hoja de pedidos: la del propio script o, si el script no está dentro de la hoja,
 *  la indicada en Propiedades del proyecto → HOJA_PEDIDOS (el id de la hoja, no se publica aquí). */
function libroPedidos_() {
  return SpreadsheetApp.getActive() ||
    SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('HOJA_PEDIDOS'));
}

function existeEnColumnaA_(hoja, id) {
  if (!hoja || hoja.getLastRow() < 2) return false;
  return !!hoja.getRange(2, 1, hoja.getLastRow() - 1, 1)
    .createTextFinder(id).matchEntireCell(true).findNext();
}

function lineasCompletas_(libro, id, d) {
  var hoja = libro.getSheetByName('Productos');
  if (!hoja || hoja.getLastRow() < 2 || !d.items || !d.items.length) return false;
  return hoja.getRange(2, 1, hoja.getLastRow() - 1, 1)
    .createTextFinder(id).matchEntireCell(true).findAll().length === d.items.length;
}

/** Si el pedido existe pero no tiene líneas en «Productos», las agrega una sola vez. */
function completarLineas_(libro, id, d) {
  var prod = libro.getSheetByName('Productos');
  if (!prod || existeEnColumnaA_(prod, id) || !d.items || !d.items.length) return;
  var f = Utilities.formatDate(new Date(), 'America/Managua', 'yyyy-MM-dd HH:mm:ss');
  var filas = d.items.map(function (i) {
    return [id, f, i.id === 'consulta' ? '0' : String(i.id), i.n, i.s || '', i.c, i.p, i.lt];
  });
  prod.getRange(prod.getLastRow() + 1, 1, filas.length, 8).setValues(filas);
  console.log('Guardia: líneas recuperadas para ' + id);
}

function respuestaGuardia_(estado, id) {
  return ContentService.createTextOutput(JSON.stringify({ ok: estado === 'registrado' || estado === 'duplicado', acuse: 3, guardia: estado, id: id }))
    .setMimeType(ContentService.MimeType.JSON);
}

/** Prueba sin tocar la hoja real de clientes: ejecutar a mano desde el editor. */
function probarGuardia() {
  var libro = libroPedidos_();
  var ultimo = libro.getSheetByName('Pedidos').getRange(libro.getSheetByName('Pedidos').getLastRow(), 1).getValue();
  var r = doPost({ postData: { contents: JSON.stringify({ tipo: 'pedido', id: ultimo, items: [] }) } });
  Logger.log('Reenvío del pedido ' + ultimo + ' → ' + r.getContent() + ' (debe decir «duplicado» y no agregar filas)');
}
