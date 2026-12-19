/* Lista de compras inteligente de Pedidos MiMarket.
   El cliente escribe o dicta su lista («5 libras de arroz, 6 huevos y una Coca Cola»),
   la app busca cada producto en el catálogo, muestra opciones cuando hay dudas y arma el carrito.
   No usa servicios pagados: todo se calcula en el teléfono con el catálogo de la app.
   Lo que no encuentra se agrega «por confirmar» para que el personal lo atienda. */
(() => {
  const core = window.MiMarketCore;
  if (!core) return;
  const { norm, esc, cs } = core;

  const NUM = { un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9,
    diez: 10, once: 11, doce: 12, quince: 15, veinte: 20, media: 0.5, medio: 0.5, otra: 1, otro: 1 };
  const METRICA = /^(l|lt|lts|litros?|ml|g|gr|grs|gramos?|kg|kilos?|oz|onzas?)$/;
  const LIBRA = /^(libras?|lbs?)$/;
  const esCantidad = w => /^\d+([.,]\d+)?$/.test(w) || /^\d+\/\d+$/.test(w) || w in NUM;

  /* 1. Partir el texto en renglones: comas, saltos de línea, «y» antes de una cantidad
        o una cantidad nueva después de un producto («maruchan de pollo 2 libras de crema») */
  function partir(texto) {
    const out = [];
    for (const parte of String(texto).replace(/\r/g, '').split(/\n|,|;|•|·|\s-\s/)) {
      const ws = parte.trim().split(/\s+/).filter(Boolean);
      let cur = [];
      const tienePalabra = () => cur.some(w => { const n = norm(w); return /[a-zñ]/.test(n) && !esCantidad(n) && !/^(de|del|y|e)$/.test(n) && !LIBRA.test(n); });
      for (let i = 0; i < ws.length; i++) {
        const n = norm(ws[i]), sig = norm(ws[i + 1] || ''), ant = norm(ws[i - 1] || '');
        if ((n === 'y' || n === 'e') && esCantidad(sig) && tienePalabra()) { out.push(cur.join(' ')); cur = []; continue; }
        if (esCantidad(n) && tienePalabra() && ant !== 'de' && ant !== 'del' && !METRICA.test(sig) && !(LIBRA.test(sig) && !norm(ws[i + 2] || '').startsWith('de') && i + 2 >= ws.length)) {
          out.push(cur.join(' ')); cur = [];
        }
        cur.push(ws[i]);
      }
      if (cur.length) out.push(cur.join(' '));
    }
    return out.map(x => x.trim()).filter(x => x.length > 1);
  }

  /* 2. Leer la cantidad y la unidad de cada renglón */
  function leer(txt, cabezaAnterior) {
    const ws = txt.split(/\s+/);
    let q = null, lb = false, soloDe = false;
    const n0 = norm(ws[0] || '');
    if (/^\d+([.,]\d+)?$/.test(n0)) { q = parseFloat(n0.replace(',', '.')); ws.shift(); }
    else if (/^\d+\/\d+$/.test(n0)) { const [a, b] = n0.split('/'); q = Number(a) / Number(b); ws.shift(); }
    else if (n0 in NUM) { q = NUM[n0]; ws.shift(); }
    if (q !== null && /^y$/.test(norm(ws[0] || '')) && /^medi[oa]$/.test(norm(ws[1] || ''))) { q += 0.5; ws.splice(0, 2); }
    if (/^docenas?$/.test(norm(ws[0] || ''))) { q = (q || 1) * 12; ws.shift(); }
    if (LIBRA.test(norm(ws[0] || ''))) { lb = true; ws.shift(); if (q === null) q = 1; }
    if (/^(de|del)$/.test(norm(ws[0] || ''))) { soloDe = q !== null && !lb; ws.shift(); }
    let producto = ws.join(' ').trim();
    // «una de camarón» después de «maruchan de pollo» = maruchan camarón
    if (soloDe && cabezaAnterior && producto.split(/\s+/).length <= 2) producto = cabezaAnterior + ' ' + producto;
    return { txt, q: q === null ? 1 : q, lb, producto };
  }

  /* 3. Buscar cada renglón en el catálogo (solo productos disponibles; nada inventado) */
  function analizar(texto) {
    const filas = [];
    let cabeza = '';
    for (const t of partir(texto)) {
      const it = leer(t, cabeza);
      const B = it.producto ? core.buscar(it.producto) : { l: [], exacto: false, hard: [] };
      let cand = B.l.filter(p => !p.o);
      if (it.lb) cand = [...cand.filter(p => p.w), ...cand.filter(p => !p.w)];
      it.opciones = cand.slice(0, 5);
      it.exacto = B.exacto && it.opciones.length > 0;
      // Duda: no coincide todo, o el segundo candidato empata con el primero
      it.duda = !it.exacto || (cand.length > 1 && B.pts && B.pts.get(cand[0].id) - B.pts.get(cand[1].id) < 1);
      // Coincidencia completa: se elige el mejor. Parecida: queda «por confirmar» y el cliente puede elegir una opción.
      it.elegido = it.exacto ? it.opciones[0].id : '';
      if (it.lb && it.opciones[0] && !it.opciones[0].w) it.duda = true;
      if (it.lb && it.exacto && cand.filter(p => p.w).length === 1) it.duda = false; // un solo producto por libra: es ese
      it.cant = cantidad(it, it.opciones[0]);
      filas.push(it);
      const h = B.hard && B.hard[0];
      if (h) cabeza = h;
    }
    return filas;
  }
  function cantidad(it, p) {
    if (!p) return it.q;
    if (p.w) return Math.max(0.5, Math.round(it.q * 2) / 2);
    return Math.max(1, Math.round(it.q));
  }
  const precio = p => p.of && !(p.of.n > 1) ? Math.round(p.p * (100 - p.of.d)) / 100 : p.p;
  const getP = id => core.P.find(p => String(p.id) === String(id));

  /* ---------- Pantalla ---------- */
  const css = document.createElement('style');
  css.textContent = `
.acc{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0 0}
.acc button,.acc a{flex:1 1 140px;min-height:48px;display:flex;align-items:center;justify-content:center;gap:6px;border-radius:14px;font-weight:800;text-decoration:none;font-size:15px;padding:0 12px}
.acc .l1{background:var(--o);color:#111}
.acc .l2{background:var(--card);color:var(--ink);box-shadow:inset 0 0 0 2px var(--line)}
.lsug{margin:4px 0 12px;padding:14px;border:2px solid var(--o);border-radius:14px;background:var(--card)}
.lsug button{background:var(--o);color:#111;width:100%}
#lista .box{max-width:560px;width:100%;max-height:92vh;overflow:auto}
#lista textarea{min-height:120px}
#lista h3{font-family:"Baloo 2",system-ui,sans-serif;font-size:24px;margin:0 0 4px}
.lsBtns{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}
.lsBtns button{flex:1 1 130px}
.lsGo{background:var(--o);color:#111;width:100%;min-height:52px;border-radius:14px;margin-top:12px}
.lsSec{background:var(--card);color:var(--ink);box-shadow:inset 0 0 0 2px var(--line)}
.lsMic.on{background:var(--r);color:#fff;box-shadow:none}
.lsR{display:grid;gap:8px;margin-top:12px}
.lsF{border:2px solid var(--line);border-radius:14px;padding:10px 12px;background:var(--card)}
.lsF.duda{border-color:var(--o)}
.lsF.no{border-style:dashed}
.lsF q{display:block;font-size:13px;color:var(--soft);quotes:"«" "»"}
.lsF .lsT{display:grid;grid-template-columns:minmax(0,1fr) 92px;gap:8px;align-items:center;margin-top:6px}
.lsF select,.lsF input{min-height:42px;padding:6px 8px}
.lsF .lsP{display:flex;justify-content:space-between;gap:8px;font-size:14px;margin-top:6px}
.lsF .lsP b{white-space:nowrap}
.lsF .lsA{font-size:13px;font-weight:800;color:#8a5300;color:light-dark(#8a5300,#ffbf55)}
.lsTot{display:flex;justify-content:space-between;font-weight:900;font-size:18px;margin-top:12px}
.lsX{display:block;width:100%;margin-top:8px;background:transparent;color:var(--ink);font-weight:700;min-height:44px}`;
  document.head.appendChild(css);

  const ov = document.createElement('div');
  ov.className = 'ov'; ov.id = 'lista'; ov.hidden = true;
  ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-labelledby', 'lsT');
  ov.innerHTML = `<div class="box">
  <h3 id="lsT">📝 Tu lista de compras</h3>
  <div id="lsPaso1">
    <p class="note" style="margin:0 0 8px">Escribila como en papel: un producto por renglón o separados por coma. Nosotros buscamos todo y vos revisás antes de enviar.</p>
    <label for="lsTxt" style="margin-top:0">Lista</label>
    <textarea id="lsTxt" maxlength="1500" placeholder="Ej.: 5 libras de arroz, 2 libras de azúcar, 6 huevos, un aceite y una Coca Cola"></textarea>
    <p class="note" id="lsMsg" role="status" style="margin:6px 0 0"></p>
    <div class="lsBtns"><button type="button" class="lsSec lsMic" id="lsMic" hidden>🎤 Dictar</button><button type="button" class="lsSec" id="lsLimpiar">Borrar</button></div>
    <button type="button" class="lsGo" id="lsBuscar">Buscar mis productos →</button>
    <p class="note" style="margin:12px 0 0">📷 ¿Tenés la lista en papel? <a id="lsFoto" href="#" target="_blank" rel="noopener" style="font-weight:800">Mandá la foto por WhatsApp</a> y te armamos el pedido.</p>
  </div>
  <div id="lsPaso2" hidden>
    <p class="note" style="margin:0" id="lsRes"></p>
    <div class="lsR" id="lsFilas"></div>
    <div class="lsTot"><span>Total aprox. de productos</span><span id="lsTotal">C$ 0</span></div>
    <p class="note" style="margin:4px 0 0">El envío y el total final los ves en tu pedido antes de enviarlo.</p>
    <button type="button" class="lsGo" id="lsAgregar">Agregar al pedido</button>
    <button type="button" class="lsX" id="lsVolver">← Corregir la lista</button>
  </div>
  <button type="button" class="lsX" id="lsCerrar">Cerrar</button>
</div>`;
  document.body.appendChild(ov);
  const $ = s => ov.querySelector(s);
  let filas = [], antes = null;

  function abrir(texto) {
    antes = document.activeElement;
    const t = String(texto || '').trim();
    if (t) $('#lsTxt').value = t;
    $('#lsPaso1').hidden = false; $('#lsPaso2').hidden = true; $('#lsMsg').textContent = '';
    ov.hidden = false;
    core.embudo('abrió la lista de compras');
    if (t) buscarTodo(); else setTimeout(() => $('#lsTxt').focus(), 60);
  }
  function cerrar() { ov.hidden = true; antes?.focus?.(); }

  function buscarTodo() {
    const t = $('#lsTxt').value.trim();
    if (t.length < 2) { $('#lsMsg').textContent = 'Escribí al menos un producto.'; $('#lsTxt').focus(); return; }
    filas = analizar(t);
    if (!filas.length) { $('#lsMsg').textContent = 'No entendimos la lista. Probá un producto por renglón.'; return; }
    pintar();
    $('#lsPaso1').hidden = true; $('#lsPaso2').hidden = false;
    $('#lsFilas').querySelector('select,input')?.focus();
  }

  function pintar() {
    const ok = filas.filter(f => f.elegido !== '').length, no = filas.length - ok, dudas = filas.filter(f => f.elegido !== '' && f.duda).length;
    $('#lsRes').textContent = `Encontramos ${ok} de ${filas.length}.` + (dudas ? ` Revisá ${dudas === 1 ? 'el marcado' : 'los ' + dudas + ' marcados'} en naranja.` : '') + (no ? ` ${no === 1 ? 'Uno va' : no + ' van'} «por confirmar»: el personal te avisa si los hay.` : '');
    $('#lsFilas').innerHTML = filas.map((f, i) => {
      const p = f.elegido !== '' ? getP(f.elegido) : null;
      const ops = f.opciones.map(o => `<option value="${o.id}"${String(o.id) === String(f.elegido) ? ' selected' : ''}>${esc(o.n)} · ${esc(cs(precio(o)))}${o.w ? '/lb' : ''}</option>`).join('');
      return `<div class="lsF${p ? (f.duda ? ' duda' : '') : ' no'}" data-i="${i}">
        <q>${esc(f.txt)}</q>
        <div class="lsT"><select aria-label="Producto para ${esc(f.txt)}" data-sel="${i}">${ops}<option value=""${p ? '' : ' selected'}>🙋 No es ninguno: pedirlo por confirmar</option></select>
        <input type="number" inputmode="decimal" min="${p && p.w ? 0.5 : 1}" step="${p && p.w ? 0.5 : 1}" value="${p ? f.cant : f.q}" aria-label="Cantidad${p && p.w ? ' en libras' : ''}" data-cant="${i}"${p ? '' : ' disabled'}></div>
        <div class="lsP">${p ? `<span>${f.duda ? '<span class="lsA">¿Es este? </span>' : '✓ '}${p.w ? 'por libra' : 'unidades'}</span><b>${esc(cs(Math.round(precio(p) * f.cant * 100) / 100))}</b>` : '<span>Va en el pedido para que el personal lo confirme</span><b>Por confirmar</b>'}</div>
      </div>`;
    }).join('');
    const tot = filas.reduce((a, f) => { const p = f.elegido !== '' ? getP(f.elegido) : null; return a + (p ? precio(p) * f.cant : 0); }, 0);
    $('#lsTotal').textContent = cs(Math.round(tot * 100) / 100);
    $('#lsAgregar').textContent = `Agregar al pedido (${filas.length} ${filas.length === 1 ? 'renglón' : 'renglones'})`;
  }

  ov.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset.sel !== undefined) {
      const f = filas[+t.dataset.sel];
      f.elegido = t.value === '' ? '' : Number(t.value);
      f.duda = false;
      f.cant = cantidad(f, getP(f.elegido));
      pintar();
      ov.querySelector(`[data-sel="${t.dataset.sel}"]`)?.focus();
    } else if (t.dataset.cant !== undefined) {
      const f = filas[+t.dataset.cant], p = getP(f.elegido);
      const v = Number(String(t.value).replace(',', '.'));
      f.cant = p ? cantidad({ q: v > 0 ? v : 1 }, p) : f.q;
      pintar();
      ov.querySelector(`[data-cant="${t.dataset.cant}"]`)?.focus();
    }
  });

  $('#lsBuscar').addEventListener('click', buscarTodo);
  $('#lsLimpiar').addEventListener('click', () => { $('#lsTxt').value = ''; $('#lsTxt').focus(); });
  $('#lsVolver').addEventListener('click', () => { $('#lsPaso2').hidden = true; $('#lsPaso1').hidden = false; $('#lsTxt').focus(); });
  $('#lsCerrar').addEventListener('click', cerrar);
  ov.addEventListener('keydown', e => { if (e.key === 'Escape') cerrar(); });
  $('#lsAgregar').addEventListener('click', () => {
    const lineas = [], pide = [];
    for (const f of filas) {
      if (f.elegido !== '' && getP(f.elegido)) lineas.push([f.elegido, f.cant]);
      else pide.push(f.txt);
    }
    core.embudo('agregó productos desde la lista');
    cerrar();
    core.agregar(lineas, pide);
    $('#lsTxt').value = '';
  });
  $('#lsFoto').addEventListener('click', e => {
    const nom = core.nombre();
    e.currentTarget.href = core.whatsapp(`Hola Mi Market 👋 Les mando la foto de mi lista de compras para que me armen el pedido a domicilio.${nom ? '\nMi nombre: ' + nom : ''}`);
    core.embudo('mandó foto de la lista por WhatsApp');
  });

  // Dictar la lista (gratis, con el reconocimiento de voz del teléfono)
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (SR) {
    const m = $('#lsMic'); m.hidden = false; let rec = null;
    m.addEventListener('click', () => {
      if (rec) { rec.stop(); return; }
      try {
        rec = new SR(); rec.lang = 'es-NI'; rec.interimResults = false; rec.continuous = true;
        m.classList.add('on'); m.textContent = '⏹ Terminar'; $('#lsMsg').textContent = 'Te escucho… decí tu lista y tocá Terminar.';
        rec.onresult = e => {
          for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) {
            const t = e.results[i][0].transcript.trim();
            const box = $('#lsTxt'); box.value = (box.value.trim() ? box.value.trim() + ', ' : '') + t;
          }
        };
        rec.onerror = e => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { m.hidden = true; $('#lsMsg').textContent = 'No diste permiso al micrófono. Podés escribir la lista.'; } };
        rec.onend = () => { rec = null; m.classList.remove('on'); m.textContent = '🎤 Dictar'; if ($('#lsMsg').textContent.startsWith('Te escucho')) $('#lsMsg').textContent = ''; };
        rec.start();
      } catch (err) { rec = null; m.hidden = true; }
    });
  }

  // Accesos en la pantalla principal
  const acc = document.createElement('div');
  acc.className = 'acc'; acc.id = 'accesos';
  acc.innerHTML = `<button type="button" class="l1" id="accLista">📝 Mandar mi lista</button><a class="l2" id="accWa" href="#" target="_blank" rel="noopener"><svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path fill="#25D366" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.3-.4.8-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.2 2.2 2.2 0 0 0 .1-1.3c0-.1-.2-.2-.4-.3z"/></svg>Pedir por WhatsApp</a>`;
  // Debajo del buscador: primero buscar, después las otras formas de pedir
  const ancla = document.querySelector('.sbox') || document.querySelector('#rep');
  if (ancla) ancla.after(acc);
  acc.querySelector('#accLista').addEventListener('click', () => abrir(''));
  acc.querySelector('#accWa').addEventListener('click', e => {
    e.currentTarget.href = core.whatsapp('Hola Mi Market 👋 Quiero hacer un pedido a domicilio.');
    core.embudo('pidió directo por WhatsApp');
  });

  window.MiMarketLista = { abrir, analizar, partir };
})();
