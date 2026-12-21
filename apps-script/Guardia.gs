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
 *  - (21 dic. 2026) Limpia todo lo que llega de la app antes de guardarlo: un texto
 *    que empieza con = + - @ se guarda como texto (con ' adelante), no como fórmula.
 *    También corta textos muy largos y rechaza pedidos con un número que no sea MM-XXXXXX.
 *    Entregas (tipo «equipo-mm-v2») pasa sin cambios: su clave y su sesión no se tocan.
 *  - Pedidos de la cola P0 (traen «intento», app desde el 19 dic. 2026): la limpieza y el
 *    control del número se aplican, pero el duplicado lo resuelve doPostOriginal, que es quien
 *    responde el acuse JSON v2 (GUARDADO / CONFLICTO). Así un reintento de un pedido ya
 *    guardado recibe su acuse y el teléfono no queda en «registro pendiente».
 *    El control de duplicados de abajo queda solo para teléfonos con la app anterior.
 *  - Todo lo demás (visitas, búsquedas, estados, avance) sigue igual, ya limpio.
 */
var GUARDIA_SIN_LIMPIAR_ = { 'equipo-mm-v2': true };

function doPost(e) {
  var d;
  try { d = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (x) { return doPostOriginal(e); }
  if (!d || typeof d !== 'object' || Array.isArray(d) || GUARDIA_SIN_LIMPIAR_[d.tipo]) return doPostOriginal(e);

  var idRecibido = d.id, intento = d.intento;
  d = limpiar_(d, 0);
  e = eventoLimpio_(e, d);
  if (d.tipo !== 'pedido' || !d.id) return doPostOriginal(e);

  var id = String(d.id).trim();
  if (!/^MM-[A-Z0-9]{6}$/.test(id)) {
    console.warn('Guardia: número de pedido no válido');
    // Cola P0: respuesta v2 «INVALIDO» para que el teléfono deje de reintentar.
    if (intento) return json_({ v: 2, id: idRecibido, intento: intento, ok: false, code: 'INVALIDO' });
    return respuestaGuardia_('rechazado', '');
  }
  if (intento) return doPostOriginal(e);
  var cache = CacheService.getScriptCache();
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) {
    // Mejor no registrar que registrar dos veces: el pedido igual llega por WhatsApp.
    console.warn('Guardia: sin turno para ' + id);
    return respuestaGuardia_('ocupado', id);
  }
  try {
    if (cache.get('ped:' + id)) return respuestaGuardia_('duplicado', id);
    var libro = libroPedidos_();
    if (existeEnColumnaA_(libro.getSheetByName('Pedidos'), id)) {
      completarLineas_(libro, id, d);
      cache.put('ped:' + id, '1', 21600);
      console.log('Guardia: reenvío ignorado ' + id);
      return respuestaGuardia_('duplicado', id);
    }
    var r = doPostOriginal(e);
    SpreadsheetApp.flush();
    cache.put('ped:' + id, '1', 21600);
    return r;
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

/** Deja cada valor listo para una celda: textos que Sheets leería como fórmula quedan como texto,
 *  textos y listas con un tope de tamaño, números que no son números pasan a 0. */
function limpiar_(v, nivel) {
  if (nivel > 4) return null;
  if (typeof v === 'string') {
    var s = v.slice(0, 600);
    return /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
  }
  if (typeof v === 'number') return isFinite(v) ? v : 0;
  if (typeof v === 'boolean' || v === null || v === undefined) return v;
  if (Array.isArray(v)) return v.slice(0, 200).map(function (x) { return limpiar_(x, nivel + 1); });
  if (typeof v === 'object') {
    var o = {};
    Object.keys(v).slice(0, 60).forEach(function (k) { o[k] = limpiar_(v[k], nivel + 1); });
    return o;
  }
  return null;
}

/** El mismo evento de Apps Script, pero con el contenido ya limpio para doPostOriginal. */
function eventoLimpio_(e, d) {
  var copia = {};
  for (var k in e) copia[k] = e[k];
  var post = {};
  for (var j in e.postData) post[j] = e.postData[j];
  post.contents = JSON.stringify(d);
  post.length = post.contents.length;
  copia.postData = post;
  return copia;
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function respuestaGuardia_(estado, id) {
  return ContentService.createTextOutput(JSON.stringify({ ok: true, guardia: estado, id: id }))
    .setMimeType(ContentService.MimeType.JSON);
}

/** Prueba sin tocar la hoja real de clientes: ejecutar a mano desde el editor. */
function probarGuardia() {
  var libro = libroPedidos_();
  var ultimo = libro.getSheetByName('Pedidos').getRange(libro.getSheetByName('Pedidos').getLastRow(), 1).getValue();
  var r = doPost({ postData: { contents: JSON.stringify({ tipo: 'pedido', id: ultimo, items: [] }) } });
  Logger.log('Reenvío del pedido ' + ultimo + ' → ' + r.getContent() + ' (debe decir «duplicado» y no agregar filas)');
}

/** Prueba de la limpieza: no toca ninguna hoja. Ejecutar a mano desde el editor. */
function probarLimpieza() {
  var d = limpiar_({ tipo: 'pedido', id: 'MM-ABC123', nom: '=IMPORTXML("https://x.y/?"&B2)', tel: '+50588888888',
    nota: '- sin bolsa', tot: 120.5, items: [{ id: 15524, n: '@SUMA(A1)', c: 2, p: 3.5, lt: 7 }] }, 0);
  var ok = d.nom.charAt(0) === "'" && d.tel === "'+50588888888" && d.nota === "'- sin bolsa" &&
    d.items[0].n === "'@SUMA(A1)" && d.tot === 120.5 && d.items[0].id === 15524 && d.id === 'MM-ABC123';
  var rechazo = doPost({ postData: { contents: JSON.stringify({ tipo: 'pedido', id: '=1+1' }) } }).getContent();
  var rechazoP0 = doPost({ postData: { contents: JSON.stringify({ tipo: 'pedido', id: '=1+1', intento: 'abc' }) } }).getContent();
  Logger.log((ok ? 'OK' : 'FALLA') + ' limpieza · rechazo de número falso → ' + rechazo + ' (debe decir «rechazado»)' +
    ' · cola P0 → ' + rechazoP0 + ' (debe decir «INVALIDO»)');
}
