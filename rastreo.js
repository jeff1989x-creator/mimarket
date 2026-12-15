/* Rastreo del pedido para el cliente (Pedidos MiMarket 2.0).
   El teléfono guarda solo los números de SUS pedidos (mm.mis). El estado se lee de la pestaña
   pública «seguimiento» de la hoja de precios, que trae únicamente número de pedido, fecha y estado:
   ningún nombre, teléfono ni dirección. */
(() => {
  const HOJA = 'https://docs.google.com/spreadsheets/d/1BusGyzklO50FDFPaIYkF_3sDJnDK3XE_qgJVGC8zFS8/gviz/tq?tqx=out:csv&sheet=seguimiento&tq=';
  const PASOS = ['Recibido', 'Confirmado', 'En preparación', 'Listo', 'En camino', 'Entregado'];
  const ICON = { 'Recibido': '📥', 'Confirmado': '✅', 'En preparación': '🧺', 'Listo': '📦', 'En camino': '🛵', 'Entregado': '🏠' };
  const ls = {
    get: (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const cs = n => 'C$ ' + Number(n || 0).toLocaleString('es-NI', { maximumFractionDigits: 2 });
  const hora = t => new Date(t).toLocaleTimeString('es-NI', { hour: 'numeric', minute: '2-digit' });

  const css = document.createElement('style');
  css.textContent = `
.trk{background:var(--card);border:2px solid var(--o);border-radius:16px;padding:12px 14px;margin:0 0 14px}
.trk.fin{border-color:var(--wa)}.trk.can{border-color:var(--r)}
.trk h3{margin:0;font-family:"Baloo 2",system-ui,sans-serif;font-size:20px;line-height:1.2}
.trk .tS{font-size:13px;color:var(--soft);margin:2px 0 10px}
.trk .tE{font-weight:900;font-size:18px;margin:0 0 8px}
.trk ol{list-style:none;display:grid;grid-template-columns:repeat(6,1fr);gap:3px;padding:0;margin:0 0 6px}
.trk li{height:8px;border-radius:4px;background:var(--line)}
.trk li.ok{background:var(--o)}.trk.fin li.ok{background:var(--wa)}
.trk .tL{display:flex;justify-content:space-between;font-size:11px;color:var(--soft);margin-bottom:8px}
.trk .tH{font-size:13px;margin:0 0 8px;color:var(--soft)}
.trk .tB{display:flex;gap:8px;flex-wrap:wrap}
.trk .tB a,.trk .tB button{flex:1 1 130px;min-height:44px;border-radius:12px;display:flex;align-items:center;justify-content:center;font-weight:800;text-decoration:none;font-size:14px;padding:0 10px}
.trk .tB a{background:var(--o);color:#111}
.trk .tB button{background:transparent;color:var(--ink);box-shadow:inset 0 0 0 2px var(--line)}
.trk .tC{margin:10px 0 0;padding:10px;border-radius:12px;background:light-dark(#fdeceb,#3a1f1f)}
.trk .tC label{display:block;font-weight:800;margin:0 0 6px}
.trk .tC select{width:100%;min-height:44px;margin:0 0 8px}
.trk [hidden]{display:none!important}
.trk .tC a{display:flex;align-items:center;justify-content:center;text-align:center;padding:4px 10px;min-height:44px;border-radius:12px;background:var(--r);color:#fff;font-weight:800;text-decoration:none}
.trk .tX{display:block;margin:8px auto 0;background:transparent;color:var(--r);font-weight:800;text-decoration:underline;min-height:40px;box-shadow:none}`;
  document.head.appendChild(css);

  const box = document.createElement('section');
  box.id = 'rastreo'; box.setAttribute('aria-live', 'polite'); box.hidden = true;
  const ancla = document.querySelector('#rep');
  if (ancla) ancla.before(box); else return;

  let est = {}, timer = null, ultima = 0, formAbierto = false;

  // Pedido activo: el más reciente de las últimas 36 h que el cliente no ocultó
  function activo() {
    const mis = (ls.get('mm.mis', []) || []).filter(p => p && p.id && Date.now() - p.at < 36 * 3600e3 && !p.oculto);
    return mis.sort((a, b) => b.at - a.at)[0] || null;
  }

  function parseCSV(t) {
    const out = []; let row = [], cur = '', q = false;
    for (let i = 0; i < t.length; i++) {
      const c = t[i];
      if (q) { if (c === '"' && t[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
      else if (c === '"') q = true; else if (c === ',') { row.push(cur); cur = ''; }
      else if (c === '\n') { row.push(cur); out.push(row); row = []; cur = ''; } else if (c !== '\r') cur += c;
    }
    if (cur || row.length) { row.push(cur); out.push(row); }
    return out;
  }

  async function consultar(p) {
    try {
      const r = await fetch(HOJA + encodeURIComponent(`select * where A='${p.id.replace(/[^A-Z0-9-]/gi, '')}'`) + '&_=' + Date.now(), { cache: 'no-store' });
      if (!r.ok) return null;
      const rows = parseCSV(await r.text());
      const f = rows.find(x => x[0] === p.id);
      if (!f) return null;
      return { estado: f[2] || '', final: f[3] || '', seg: f[4] || '', hist: f[5] || '' };
    } catch (e) { return null; }
  }

  function paso(d) {
    if (!d) return 'Pendiente de confirmación';
    if (/cancel/i.test(d.estado)) return 'Cancelado';
    if (/entreg/i.test(d.estado)) return 'Entregado';
    const s = PASOS.find(x => x.toLowerCase() === String(d.seg).trim().toLowerCase());
    return s || 'Recibido';
  }

  function pintar() {
    if (formAbierto) { clearTimeout(timer); timer = setTimeout(actualizar, 60000); return; } // no cerrar el formulario mientras lo llenan
    const p = activo();
    if (!p) { box.hidden = true; box.innerHTML = ''; return; }
    const d = est[p.id] || p.seguimiento || (p.recibido ? { estado: 'Recibido' } : null);
    const ahora = paso(d), k = PASOS.indexOf(ahora);
    if (ahora === 'Entregado' && d && d.final && Date.now() - p.at > 6 * 3600e3) { box.hidden = true; return; }
    const can = ahora === 'Cancelado', fin = ahora === 'Entregado';
    const wa = (window.MiMarketCore && window.MiMarketCore.whatsapp) ? window.MiMarketCore.whatsapp(`Hola Mi Market 👋 Quiero saber cómo va mi pedido ${p.id}.`) : '#';
    const hist = d && d.hist ? String(d.hist).split('·').map(s => s.trim()).filter(Boolean) : [];
    box.className = 'trk' + (fin ? ' fin' : can ? ' can' : '');
    box.hidden = false;
    box.innerHTML = `<h3>📦 Tu pedido ${esc(p.id)}</h3>
      <p class="tS">Hecho a las ${esc(hora(p.at))}${p.total ? ' · ' + esc(cs(p.total)) : ''}</p>
      <p class="tE">${!d ? '⏳ Pendiente de confirmación' : can ? '❌ Pedido cancelado' : esc(ICON[ahora] + ' ' + ahora)}</p>
      ${!d ? '<p class="tH">Todavía no pudimos verificar el registro. Si ya enviaste el mensaje, consultanos por WhatsApp antes de repetir el pedido.</p>' : can ? '<p class="tH">Si tenés dudas, escribinos por WhatsApp.</p>' : `<ol aria-label="Avance del pedido: paso ${k + 1} de ${PASOS.length}">${PASOS.map((s, i) => `<li class="${i <= k ? 'ok' : ''}" title="${esc(s)}"></li>`).join('')}</ol>
      <div class="tL"><span>Recibido</span><span>En camino</span><span>Entregado</span></div>`}
      ${hist.length ? `<p class="tH">${esc(hist.join(' · '))}</p>` : ''}
      <div class="tB"><a href="${esc(wa)}" target="_blank" rel="noopener">💬 Preguntar por WhatsApp</a><button type="button" id="trkOcultar">${fin || can ? 'Listo, ocultar' : 'Ocultar'}</button></div>
      ${fin || can ? '' : p.pidioCancelar ? '<p class="tH" style="margin-top:10px">❌ Pediste cancelar este pedido. Te confirmamos por WhatsApp.</p>' : '<button type="button" class="tX" id="trkCancelar">Cancelar mi pedido</button><div class="tC" id="trkCForm" hidden></div>'}`;
    const bc = box.querySelector('#trkCancelar');
    if (bc) bc.addEventListener('click', () => {
      const f = box.querySelector('#trkCForm'); bc.hidden = true; f.hidden = false; formAbierto = true;
      const enCamino = k >= PASOS.indexOf('En camino');
      f.innerHTML = `${enCamino ? '<p class="tH" style="margin:0 0 8px">🛵 Tu pedido ya va en camino: avisanos ya para ver si se puede cancelar.</p>' : ''}
        <label for="trkMot">¿Por qué lo cancelás?</label>
        <select id="trkMot"><option>Me equivoqué de productos</option><option>Ya no lo necesito</option><option>Está tardando mucho</option><option>Lo voy a pedir de nuevo</option><option>Otro motivo</option></select>
        <a id="trkCEnviar" href="#" target="_blank" rel="noopener">❌ Enviar cancelación por WhatsApp</a>
        <button type="button" class="tX" id="trkCNo">No, mantener mi pedido</button>`;
      const env = f.querySelector('#trkCEnviar');
      const armar = () => { env.href = (window.MiMarketCore && window.MiMarketCore.whatsapp) ? window.MiMarketCore.whatsapp(`❌ Quiero CANCELAR mi pedido ${p.id}.\nMotivo: ${f.querySelector('#trkMot').value}`) : '#'; };
      armar(); f.querySelector('#trkMot').addEventListener('change', armar);
      env.addEventListener('click', () => {
        armar();
        const mis = ls.get('mm.mis', []) || []; const m = mis.find(x => x.id === p.id); if (m) m.pidioCancelar = true; ls.set('mm.mis', mis);
        try { window.MiMarketCore && window.MiMarketCore.embudo('pidió cancelar su pedido'); } catch (e) {}
        formAbierto = false; setTimeout(pintar, 300);
      });
      f.querySelector('#trkCNo').addEventListener('click', () => { f.hidden = true; bc.hidden = false; formAbierto = false; });
      f.querySelector('#trkMot').focus();
    });
    box.querySelector('#trkOcultar').addEventListener('click', () => {
      const mis = ls.get('mm.mis', []) || [];
      const m = mis.find(x => x.id === p.id); if (m) m.oculto = true; ls.set('mm.mis', mis); pintar();
    });
    clearTimeout(timer);
    if (!fin && !can) timer = setTimeout(actualizar, 60000);
  }

  async function actualizar() {
    const p = activo();
    if (!p) { pintar(); return; }
    if (document.hidden) { clearTimeout(timer); timer = setTimeout(actualizar, 60000); return; }
    if (Date.now() - ultima < 15000) { pintar(); return; }
    ultima = Date.now();
    const d = await consultar(p);
    if (d) {
      est[p.id] = d;
      const mis = ls.get('mm.mis', []);
      const registrado = mis.find(x => x.id === p.id);
      if (registrado) {
        registrado.seguimiento = d;
        ls.set('mm.mis', mis);
      }
    }
    pintar();
  }

  window.addEventListener('mm:acuse', pintar);
  window.addEventListener('online', () => { ultima = 0; actualizar(); });
  window.addEventListener('mm:pedido', () => { ultima = 0; actualizar(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) actualizar(); });
  actualizar();
  window.MiMarketRastreo = { actualizar, paso };
})();
