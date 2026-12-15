// node tests/servidor.cjs — simulaciones en memoria sin Google ni datos reales.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const cache = new Map(), filas = { Pedidos: [], Productos: [] };
cache.put = cache.set.bind(cache);
let ocupado = true, parcial = true, escrituras = 0, copias = 0, privado = true;
const lock = { tryLock: () => !ocupado, releaseLock() {} };
const libro = { getSheetByName: nombre => ({
  getLastRow: () => filas[nombre].length + 1,
  getRange: () => ({
    createTextFinder: id => ({
      matchEntireCell: () => ({
        findNext: () => filas[nombre].includes(id),
        findAll: () => filas[nombre].filter(x => x === id)
      })
    })
  })
}) };
const carpeta = {
  isTrashed: () => false, getSharingAccess: () => privado ? 'privado' : 'publico',
  getEditors: () => [], getViewers: () => [],
  getFilesByName: nombre => ({hasNext: () => nombre === carpeta.nombre})
};
const ctx = {
  console, CacheService: {getScriptCache: () => cache},
  LockService: { getScriptLock: () => lock, getUserLock: () => lock },
  SpreadsheetApp: { getActive: () => libro, openById: () => libro, flush() {} },
  ContentService: {MimeType: {JSON: 1},createTextOutput: s => ({setMimeType: () => JSON.parse(s)})},
  doPostOriginal(e) {
    escrituras++;
    const {id,items} = JSON.parse(e.postData.contents);
    filas.Pedidos.push(id);
    filas.Productos.push(...items.slice(parcial ? 1 : 0).map(() => id));
  },
  PropertiesService: {getUserProperties: () => ({getProperty: k => k})},
  Utilities: {formatDate: () => '2026-12-15'},
  DriveApp: { Access: {PRIVATE:'privado'}, getFolderById: () => carpeta,
    getFileById: () => ({makeCopy: () => {
      copias++;
      return {getId: () => 'copia',setName: n => carpeta.nombre=n};
    }})
  }
};
for (const nombre of ['Guardia','Respaldo'])
  vm.runInNewContext(fs.readFileSync('apps-script/'+nombre+'.gs','utf8'),ctx);
function enviar(id) {
  return ctx.doPost({postData:{contents:JSON.stringify({id, tipo:'pedido', acuse:3,items:[{},{}]})}});
}
assert.equal(enviar('MM-1').guardia,'ocupado');
assert.equal(escrituras,0);
ocupado=false;
assert.equal(enviar('MM-1').guardia,'pendiente');
assert.equal(enviar('MM-1').ok,false);
parcial=false;
assert.equal(enviar('MM-2').guardia,'registrado');
assert.equal(enviar('MM-2').guardia,'duplicado');
cache.clear();
assert.equal(enviar('MM-2').guardia,'duplicado');
assert.equal(escrituras,2);
ctx.respaldoMiMarket();
ctx.respaldoMiMarket();
assert.equal(copias,1);
privado=false;
assert.throws(()=>ctx.respaldoMiMarket(),/privada/);
console.log('OK: bloqueo, escritura parcial, duplicados con y sin caché, respaldo diario privado');
