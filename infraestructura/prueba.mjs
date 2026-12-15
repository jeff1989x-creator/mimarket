import { PGlite } from '@electric-sql/pglite';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const db = new PGlite();
await db.exec(await readFile(new URL('./001_ensayo.sql',import.meta.url),'utf8'));
async function registrar(id, cantidad, numero='MM-DEMO') {
  const items = [{producto:'A',cantidad:1,precio:25},{producto:'B',cantidad,precio:10}];
  const result = await db.query('select mm_ensayo.registrar($1,$2,$3,$4) as estado',
    ['00000000-0000-4000-8000-00000000000'+id,numero,20,JSON.stringify(items)]);
  return result.rows[0].estado;
}
assert.equal(await registrar(1,2),'registrado');
assert.equal(await registrar(1,2),'repetido');
await assert.rejects(registrar(1,3),/otros datos/);
await assert.rejects(registrar(2,2),/unique/);
await assert.rejects(registrar(3,-1,'MM-INVALIDO'),/check constraint/);
for(const [tabla,n] of [['pedido',1],['linea',2],['exportacion',1]]){
  assert.equal(Number((await db.query('select count(*) as n from mm_ensayo.'+tabla)).rows[0].n),n);
}
await db.exec('create role visitante; set role visitante');
await assert.rejects(db.query('select * from mm_ensayo.pedido'),/permission denied/);
await db.close();
console.log('OK: registro, duplicado, conflicto, número repetido, reversión completa y acceso anónimo denegado');
