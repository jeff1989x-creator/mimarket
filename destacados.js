(() => {
  const destacados = document.getElementById('dest');
  const lista = document.getElementById('list');
  if (!destacados || !lista) return;

  const iconosDestacados = {
    23588: '🍺', 19802: '🥚', 16098: '🍚', 21796: '🍗',
    21384: '🍞', 15524: '🍌', 17335: '🥤', 15969: '💧',
    23393: '🍅', 21798: '🍗', 22664: '🥫', 21667: '🥤',
  };
  const porCodigo = new Map();
  const fotosPorArchivo = new Map([
    ['img/catalogo/fotos-adicionales.json', {}],
    ['img/catalogo/fotos.json', {}],
  ]);
  const medida = String.raw`(?:\d+(?:[.,]\d+)?(?:\s*[¼½¾])?|[¼½¾])\s*(?:kg|mg|ml|oz|lbs?|g|l|gal|litros?|libras?|unidades?|hojas?|rollos?|mm|cm|m)`;
  const envase = 'vidrio|lata|latón|botella|retornable|desechable|sobre|bolsa|paquete|frasco|caja';
  const sufijoPresentacion = new RegExp(String.raw`\s((?:(?:${envase})\s+)?${medida}(?:\s+(?:\([^()]+\)|${envase}))?|galón|${envase}|(?:\([^()]+\)\s*)+)$`, 'iu');
  let cargandoFotos = false;

  function mostrarPresentacion(nombre) {
    if (nombre.querySelector('.product-spec')) return;
    const partes = [...nombre.childNodes].filter(nodo => nodo.nodeType === Node.TEXT_NODE || nodo.nodeName === 'MARK');
    const texto = partes.map(parte => parte.textContent).join('');
    const variante = texto.match(sufijoPresentacion);
    if (!variante || !variante.index) return;

    // Extrae el sufijo completo sin perder las coincidencias resaltadas de la búsqueda.
    let desplazamiento = variante.index + 1;
    const inicio = partes.find(parte => {
      if (desplazamiento < parte.textContent.length) return true;
      desplazamiento -= parte.textContent.length;
      return false;
    });
    const ultimo = partes.at(-1);
    const siguiente = ultimo.nextSibling;
    const rango = document.createRange();
    rango.setStart(inicio.nodeType === Node.TEXT_NODE ? inicio : inicio.firstChild, desplazamiento);
    rango.setEndAfter(ultimo);

    const etiqueta = document.createElement('span');
    etiqueta.className = 'product-spec';
    etiqueta.append(rango.extractContents());
    nombre.insertBefore(etiqueta, siguiente);
    if (variante[1] === '(libra)') {
      const peso = nombre.querySelector('.wt');
      if (peso?.textContent === 'por libra') peso.remove();
    }
  }

  function marcoFoto(archivo, clase, icono = '') {
    const marco = document.createElement('div');
    marco.className = clase;
    marco.setAttribute('aria-hidden', 'true');
    marco.textContent = icono;
    if (!archivo) return marco;

    const imagen = document.createElement('img');
    imagen.alt = '';
    imagen.width = 320;
    imagen.height = 224;
    imagen.loading = 'lazy';
    imagen.decoding = 'async';
    imagen.addEventListener('error', () => {
      if (icono) {
        imagen.remove();
        marco.dataset.archivo = '';
      } else marco.remove();
    }, { once: true });
    imagen.src = archivo;
    marco.append(imagen);
    return marco;
  }

  function mostrarFoto(tarjeta, nombre, archivo, clase, icono = '') {
    const anterior = tarjeta.querySelector(`.${clase}`);
    if (!archivo && !icono) {
      anterior?.remove();
      return;
    }

    const ruta = archivo || '';
    if (anterior?.dataset.archivo === ruta) return;
    const marco = marcoFoto(archivo, clase, icono);
    marco.dataset.archivo = ruta;
    if (anterior) anterior.replaceWith(marco);
    else nombre.before(marco);
  }

  function codigoProducto(tarjeta) {
    const control = tarjeta.querySelector('[data-inc], [data-fav]');
    return tarjeta.dataset.productId || control?.dataset.inc || control?.dataset.fav;
  }

  function mostrarCarruseles() {
    for (const tarjeta of destacados.querySelectorAll('.dcard')) {
      const nombre = tarjeta.querySelector('.nm');
      if (!nombre) continue;
      const codigo = codigoProducto(tarjeta);
      if (!/^\d+$/.test(codigo)) continue;
      mostrarPresentacion(nombre);
      const archivo = porCodigo.get(codigo);
      const icono = tarjeta.closest('[data-k="d"]') ? iconosDestacados[codigo] : '';
      mostrarFoto(tarjeta, nombre, archivo, 'dcard-photo', icono);
    }
  }

  function mostrarLista() {
    for (const fila of lista.querySelectorAll('.prod')) {
      const nombre = fila.querySelector('.n');
      if (!nombre) continue;
      mostrarPresentacion(nombre);
      const codigo = codigoProducto(fila);
      if (!/^\d+$/.test(codigo)) continue;
      const archivo = porCodigo.get(codigo);
      mostrarFoto(fila, nombre, archivo, 'prod-photo');
    }
  }

  async function leerArchivoDeFotos(ruta) {
    try {
      const respuesta = await fetch(ruta, { cache: 'no-cache' });
      if (!respuesta.ok) return;
      const { fotos } = await respuesta.json();
      if (!fotos || typeof fotos !== 'object' || Array.isArray(fotos)) return;

      fotosPorArchivo.set(ruta, fotos);
    } catch {
      // Conserva las fotos de esta fuente si el catálogo queda sin conexión.
    }
  }

  let ultimaCarga = 0;
  async function actualizarFotos() {
    if (cargandoFotos || document.hidden || Date.now() - ultimaCarga < 595000) return;
    cargandoFotos = true;
    try {
      await Promise.all([...fotosPorArchivo.keys()].map(leerArchivoDeFotos));
      if ([...fotosPorArchivo.values()].every(f => Object.keys(f).length)) ultimaCarga = Date.now();
      porCodigo.clear();
      for (const fotos of fotosPorArchivo.values()) {
        for (const [codigo, registro] of Object.entries(fotos)) {
          const { archivo } = registro || {};
          if (!/^\d+$/.test(codigo) || !/^img\/(catalogo|destacados)\/[a-z0-9-]+\.webp$/.test(archivo)) continue;
          porCodigo.set(codigo, archivo);
        }
      }
      mostrarCarruseles();
      mostrarLista();
    } finally {
      cargandoFotos = false;
    }
  }

  mostrarCarruseles();
  mostrarLista();
  new MutationObserver(mostrarCarruseles).observe(destacados, { childList: true });
  new MutationObserver(mostrarLista).observe(lista, { childList: true });
  document.addEventListener('visibilitychange', actualizarFotos);
  window.addEventListener('online', actualizarFotos);
  setInterval(actualizarFotos, 600_000);
  actualizarFotos();

  const nota = document.querySelector('main > section > .note');
  if (nota) {
    const creditos = document.createElement('a');
    creditos.className = 'photo-credits';
    creditos.href = 'img/catalogo/creditos.html';
    creditos.target = '_blank';
    creditos.rel = 'noopener';
    creditos.textContent = 'Créditos de fotos';
    nota.append(' · ', creditos);
  }
})();

