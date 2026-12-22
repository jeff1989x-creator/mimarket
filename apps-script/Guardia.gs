/*
 * Copia de Guardia.gs tal como está instalado en el Apps Script de la hoja privada
 * «Pedidos app MiMarket (PRIVADO - datos de clientes)»: versión 9 de la aplicación web
 * (21 dic. 2026, 18:24). Este encabezado es lo único que no está allá.
 *
 * NO funciona solo. Usa funciones de los otros archivos del proyecto, que no están en
 * este repositorio (el repositorio es público y Código.gs tiene las claves de entregas):
 *  - Código.gs: doPostOriginal, texto, numero, MAX_TEXTO (registro anterior, visitas, estados…).
 *  - AccesoEntregas.gs: peticionEquipo_ (Entregas).
 *  - P0_RegistroSeguro_D.gs: p0Registrar_ (pedidos de la cola P0, con la pestaña P0_Idempotencia).
 *
 * Qué hace doPost:
 *  - Entregas (tipo «equipo-mm-v2») y lo que no es JSON pasan directo a doPostOriginal.
 *  - Pedido de la cola P0 (trae «intento»): valida el número y lo guarda p0Registrar_, que
 *    limpia las celdas y responde el acuse v2 (GUARDADO / CONFLICTO / INVALIDO…).
 *  - Pedido de la app anterior: número MM-XXXXXX o «rechazado».
 *  - Todo lo demás se limpia (texto que empieza con = + - @ queda como texto; tamaños
 *    limitados) y pasa a doPostOriginal.
 * Prueba sin tocar la hoja: probarLimpieza(). No ejecutar probarGuardia en producción sin revisar.
 *
 * Si se cambia en Google, volver a copiarlo aquí para que no queden distintos.
 */
// Valida el número de pedido antes de guardar y protege los textos del flujo anterior.
function doPost(e) {
  let datos;
  try {
    datos = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (_) {
    return doPostOriginal(e);
  }
  if (!datos || typeof datos !== 'object' || Array.isArray(datos) ||
      datos.tipo === 'equipo-mm-v2') {
    return doPostOriginal(e);
  }

  if (datos.tipo === 'pedido') {
    const esP0 = Object.prototype.hasOwnProperty.call(datos, 'intento');
    if (esP0) {
      const equipo = peticionEquipo_(e);
      if (equipo) return equipo;
    }
    const rechazo = validarNumeroGuardia_(datos, esP0);
    if (rechazo) return salidaJSONGuardia_(rechazo);

    if (esP0) {
      // P0 ya limpia los valores de las celdas y usa los datos originales para los reintentos.
      const respuesta = p0Registrar_(SpreadsheetApp.getActiveSpreadsheet(), datos, true);
      return salidaJSONGuardia_(respuesta);
    }
    datos.id = datos.id.trim();
  }

  if (!e || !e.postData) return doPostOriginal(e);
  const contents = JSON.stringify(limpiarEntradaGuardia_(datos, 0));
  const postData = Object.assign({}, e.postData, { contents, length: contents.length });
  return doPostOriginal(Object.assign({}, e, { postData }));
}

function validarNumeroGuardia_(datos, esP0) {
  // El formato de P0 coincide con el que acepta su registrador, incluidos los pedidos de prueba.
  const formato = esP0 ? /^MM(?:TEST)?-[A-Za-z0-9-]{5,80}$/ : /^MM-[A-Z0-9]{6}$/;
  const id = datos.id;
  if (typeof id === 'string' && formato.test(esP0 ? id : id.trim())) return null;
  if (esP0) return { v: 2, id, intento: datos.intento, ok: false, code: 'INVALIDO' };
  return { ok: true, guardia: 'rechazado', id: '' };
}

function limpiarEntradaGuardia_(valor, nivel) {
  if (nivel > 4) return null;
  if (typeof valor === 'string') {
    const texto = valor.slice(0, 600);
    return /^[=+\-@\t\r]/.test(texto) ? "'" + texto : texto;
  }
  if (typeof valor === 'number') return Number.isFinite(valor) ? valor : 0;
  if (Array.isArray(valor)) {
    return valor.slice(0, 200).map(elemento => limpiarEntradaGuardia_(elemento, nivel + 1));
  }
  if (valor && typeof valor === 'object') {
    const limpio = Object.create(null);
    Object.keys(valor).slice(0, 60).forEach(clave => {
      limpio[clave] = limpiarEntradaGuardia_(valor[clave], nivel + 1);
    });
    return limpio;
  }
  return valor;
}

function salidaJSONGuardia_(respuesta) {
  return ContentService.createTextOutput(JSON.stringify(respuesta))
    .setMimeType(ContentService.MimeType.JSON);
}

// Usa datos ficticios y las mismas validaciones que doPost, sin llamar al registro de pedidos.
function probarLimpieza() {
  const datos = limpiarEntradaGuardia_({
    tipo: 'pedido', id: 'MM-ABC123', nom: '=1+1', tel: '+50588888888',
    nota: '- sin bolsa', tot: 120.5, items: [{ id: 15524, n: '@SUMA(A1)' }]
  }, 0);
  const limpio = datos.nom === "'=1+1" && datos.tel === "'+50588888888" &&
    datos.nota === "'- sin bolsa" && datos.tot === 120.5 &&
    datos.items[0].n === "'@SUMA(A1)" && datos.items[0].id === 15524;
  const rechazo = validarNumeroGuardia_({ id: '=1+1' }, false);
  const rechazoP0 = validarNumeroGuardia_({ id: '=1+1', intento: 'abc' }, true);
  const valido = validarNumeroGuardia_(datos, false) === null &&
    validarNumeroGuardia_({ id: 'MM-ABC123' }, true) === null;
  const ok = limpio && valido && rechazo.guardia === 'rechazado' && rechazoP0.code === 'INVALIDO';
  Logger.log((ok ? 'OK' : 'FALLA') + ' limpieza · ' + JSON.stringify(rechazo) +
    ' · cola P0 → ' + JSON.stringify(rechazoP0));
  if (!ok) throw new Error('Falló la prueba de limpieza o validación.');
}

function buscarIdGuardia_(hoja, id) {
  const ultima = hoja.getLastRow();
  if (!id || ultima < 2) return null;
  return hoja.getRange(2, 1, ultima - 1, 1)
    .createTextFinder(id).matchEntireCell(true).matchCase(true).findNext();
}

// Se ejecuta con el bloqueo adquirido por doPostOriginal.
function verificarDuplicadoGuardia_(libro, d) {
  const id = String(d.id == null ? '' : d.id).slice(0, MAX_TEXTO);
  const pedido = buscarIdGuardia_(libro.getSheetByName('Pedidos'), id);
  if (!pedido) return null;

  const items = (Array.isArray(d.items) ? d.items : []).slice(0, 80);
  if (items.length) completarLineasGuardia_(libro, pedido, id, d, items);
  return ContentService.createTextOutput(JSON.stringify({ ok: true, guardia: 'duplicado', id: id }))
    .setMimeType(ContentService.MimeType.JSON);
}

function completarLineasGuardia_(libro, pedido, id, d, items) {
  const productos = libro.getSheetByName('Productos');
  if (!productos || buscarIdGuardia_(productos, id)) return;

  const hoja = pedido.getSheet();
  const fila = pedido.getRow();
  const guardado = hoja.getRange(fila, 9, 1, 8).getValues()[0];
  const detalle = items.map(i => numero(i.c) + ' x ' + texto(i.n)).join('\n');
  const dispositivo = texto(d.dev);
  if (!dispositivo || String(guardado[7]) !== dispositivo || guardado[0] !== detalle) return;

  const fecha = hoja.getRange(fila, 2).getValue();
  const filas = items.map(i => [texto(d.id), fecha, numero(i.id), texto(i.n), texto(i.s),
    numero(i.c), numero(i.p), numero(i.lt)]);
  productos.getRange(productos.getLastRow() + 1, 1, filas.length, 8).setValues(filas);
  SpreadsheetApp.flush();
}

function probarGuardia() {
  doPostOriginal(null, true);
}

function probarReenvioGuardia_(libro) {
  const pedidos = libro.getSheetByName('Pedidos');
  const productos = libro.getSheetByName('Productos');
  const filasPedidos = pedidos.getLastRow();
  const filasProductos = productos.getLastRow();
  if (filasPedidos < 2) throw new Error('Pedidos no contiene registros para la prueba.');
  const id = pedidos.getRange(filasPedidos, 1).getValue();
  if (!id) throw new Error('La última fila de Pedidos no tiene identificador.');

  const respuesta = verificarDuplicadoGuardia_(libro, { tipo: 'pedido', id: id, items: [] });
  const resultado = respuesta ? JSON.parse(respuesta.getContent()).guardia : 'sin coincidencia';
  const nuevasPedidos = pedidos.getLastRow() - filasPedidos;
  const nuevasProductos = productos.getLastRow() - filasProductos;
  const resumen = resultado + ' | Pedidos: ' + nuevasPedidos + ' filas nuevas | Productos: '
    + nuevasProductos + ' filas nuevas';
  if (resultado !== 'duplicado' || nuevasPedidos !== 0 || nuevasProductos !== 0) throw new Error(resumen);
  Logger.log(resumen);
}
