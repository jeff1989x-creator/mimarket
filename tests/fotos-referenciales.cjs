// Regression test without browser dependencies: node tests/fotos-referenciales.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const referencias = JSON.parse(read('img/catalogo/fotos-referenciales.json')).fotos;

class Element {
  constructor(tag) { this.tag = tag; this.children = []; this.dataset = {}; this.attrs = {}; this.listener = {}; }
  append(el) { if (typeof el !== 'string') { el.parent = this; this.children.push(el); } }
  setAttribute(k, v) { this.attrs[k] = v; }
  removeAttribute(k) { delete this.attrs[k]; }
  addEventListener(k, f) { this.listener[k] = f; }
  querySelector(s) { return this.children.find(x => s === '.' + x.className); }
  querySelectorAll() { return []; }
  remove() { if (this.parent) this.parent.children = this.parent.children.filter(x => x !== this); }
}
const doc = {
  hidden: false, getElementById: () => new Element('div'), querySelector: () => null,
  createElement: tag => new Element(tag), addEventListener() {}
};
const ctx = vm.createContext({
  document: doc, window: { addEventListener() {} }, MutationObserver: class { observe() {} },
  setInterval() {}, fetch: async url => ({ ok: true, json: async () => JSON.parse(read(url)) }),
});
const source=read('destacados.js').replace(/\}\)\(\);\s*$/, 'globalThis.mmTest={marcoFoto,porCodigo,actualizarFotos};})();');
vm.runInContext(source, ctx);
(async () => {
  // The initial asynchronous manifest refresh runs on load.
  await new Promise(resolve => setImmediate(resolve));
  const api=ctx.mmTest;
  assert.ok(api, 'test fixture can inspect the real image functions');
  assert.ok(Object.keys(referencias).length > 0);
  const [first]=Object.values(referencias);
  const sample=api.porCodigo.get(Object.keys(referencias)[0]);
  assert.equal(sample.archivo, first.archivo);
  assert.equal(sample.referencia, true);
  const marco=api.marcoFoto(sample,'prod-photo');
  assert.equal(marco.children[0].src, first.archivo);
  assert.equal(marco.children[1].textContent, 'Ref.');
  assert.equal(marco.attrs['aria-label'],'Foto de referencia; la presentación puede variar');
  assert.equal(api.marcoFoto({archivo:first.archivo,referencia:false},'prod-photo').children.length,1);
  const fallback=api.marcoFoto(sample,'dcard-photo','🍎');
  fallback.children[0].listener.error();
  assert.equal(fallback.children.length,0);
  assert.equal(fallback.attrs['aria-hidden'],'true');
  assert.ok(read('sw.js').includes('./img/catalogo/fotos-referenciales.json'));
  assert.ok(read('img/catalogo/creditos.html').includes('fotos-referenciales.json'));
  console.log('OK: carga del manifiesto, foto orientativa, etiqueta, alternativa al error y créditos/caché');
})().catch(e=>{console.error(e);process.exit(1)});
