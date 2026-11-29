(() => {
  const familias = [
    ['cola', /^(?:coca cola|pepsi|big cola(?: negra)?)(?:$| (?!naranja\b|roja\b|toronja\b|uva\b))/],
    ['energizante', /^(?:energizantes?|raptor|amp|adrenalina|fury energy|monster energy|red bull)\b/],
    ['chicharron', /^chicharron(?:es)?\b/],
    ['cafe molido', /^(?:cafe\b.*\bmolido|cafe agapito diaz)\b/],
  ];
  const nombresGenericos = new Set([
    'aceite', 'agua', 'alimento', 'barra', 'bebida', 'cafe', 'carne', 'cereal', 'chocolate',
    'crema', 'detergente', 'dulce', 'galleta', 'harina', 'helado', 'jabon', 'jugo', 'leche',
    'mani', 'mantequilla', 'masa', 'pan', 'panal', 'papel', 'pasta', 'polvo', 'queso', 'salsa', 'sopa',
    'te', 'torta', 'veladora',
  ]);
  const omitidas = new Set(['a', 'al', 'con', 'de', 'del', 'el', 'en', 'la', 'las', 'los', 'y']);
  const unidades = new Map([
    ['ml', ['volumen', 1]], ['mililitro', ['volumen', 1]], ['mililitros', ['volumen', 1]],
    ['l', ['volumen', 1000]], ['lt', ['volumen', 1000]], ['lts', ['volumen', 1000]],
    ['litro', ['volumen', 1000]], ['litros', ['volumen', 1000]],
    ['galon', ['volumen', 3785]], ['galones', ['volumen', 3785]],
    ['g', ['peso', 1]], ['gr', ['peso', 1]], ['gramo', ['peso', 1]], ['gramos', ['peso', 1]],
    ['kg', ['peso', 1000]], ['kilo', ['peso', 1000]], ['kilos', ['peso', 1000]],
    ['lb', ['peso', 454]], ['lbs', ['peso', 454]], ['libra', ['peso', 454]], ['libras', ['peso', 454]],
    ['oz', ['onzas', 1]], ['onza', ['onzas', 1]], ['onzas', ['onzas', 1]],
    ['unidad', ['cantidad', 1]], ['unidades', ['cantidad', 1]], ['und', ['cantidad', 1]],
  ]);
  const medida = new RegExp(`(^|[^a-z0-9])(\\d+(?:\\.\\d+)?)\\s*(${[...unidades.keys()].join('|')})\\b`);
  const envase = /\b(?:bandeja|bolsa|botella|caja|desechable|frasco|lata|laton|paquete|retornable|rollo|sobre|sobrecito|vaso|vidrio)\b/g;
  const dieta = /\b(?:descremad[ao]|deslactosad[ao]|enter[ao]|integral|light|regular|semidescremad[ao]|ultra|zero|sin\s+(?:azucar|gluten|lactosa|sal))\b/g;
  const proteina = /\b(?:pollo|res|cerdo|camaron)\b/;
  const descripciones = new WeakMap();

  function normalizar(texto) {
    return texto.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/(\d),(\d)/g, '$1.$2').replace(/½|medio(?=\s+litro)/g, '0.5')
      .replace(/[^a-z0-9.+\s]/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function describir(nombre) {
    const texto = normalizar(nombre);
    const encontrado = texto.match(medida);
    const [tipo, factor] = encontrado ? unidades.get(encontrado[3]) : [];
    const palabras = texto.replace(medida, ' ').replace(envase, ' ').split(/\s+/)
      .filter(palabra => /^[a-z][a-z0-9]*$/.test(palabra) && !omitidas.has(palabra));
    const variante = [
      ...texto.matchAll(dieta),
      ...(/^leche\s+nido\b/.test(texto) ? texto.matchAll(/\b\d+\s*\+/g) : []),
      ...(/^(?:panal|panales)\b/.test(texto) ? texto.matchAll(/\b(?:xxg|xxl|xg|xl|grande|mediano|pequeno)\b/g) : []),
      ...texto.matchAll(/\b(?:adulto|cachorro|gatito)\b/g),
    ].map(([valor]) => valor.replace(/\s/g, '')).sort().join(' ');

    return {
      palabras,
      familia: familias.find(([, patron]) => patron.test(texto))?.[0],
      envases: [...texto.matchAll(envase)].map(([valor]) => valor),
      variante,
      proteina: texto.match(proteina)?.[0],
      tipo,
      cantidad: encontrado ? Number(encontrado[2]) * factor : 0,
    };
  }

  function descripcion(producto) {
    if (!descripciones.has(producto)) descripciones.set(producto, describir(producto.n));
    return descripciones.get(producto);
  }

  function puntuar(origen, opcion) {
    let prefijo = 0;
    while (prefijo < origen.palabras.length && origen.palabras[prefijo] === opcion.palabras[prefijo]) prefijo++;
    const mismaFamilia = origen.familia && origen.familia === opcion.familia;
    const nombreEspecifico = prefijo === 1 && !nombresGenericos.has(origen.palabras[0]);
    if (!(mismaFamilia || prefijo >= 2 || nombreEspecifico)) return null;
    if (origen.variante !== opcion.variante) return null;
    if (origen.proteina && opcion.proteina && origen.proteina !== opcion.proteina) return null;

    return {
      prefijo,
      comunes: origen.palabras.filter(palabra => opcion.palabras.includes(palabra)).length,
      diferencias: opcion.palabras.filter(palabra => !origen.palabras.includes(palabra)).length,
      envases: origen.envases.filter(valor => opcion.envases.includes(valor)).length,
      distancia: origen.tipo && origen.tipo === opcion.tipo && origen.cantidad && opcion.cantidad
        ? Math.abs(Math.log2(opcion.cantidad / origen.cantidad)) : Number.MAX_VALUE,
    };
  }

  function comparar(a, b) {
    return b.prefijo - a.prefijo || b.comunes - a.comunes || a.diferencias - b.diferencias || a.distancia - b.distancia
      || b.envases - a.envases || a.producto.n.localeCompare(b.producto.n, 'es');
  }

  function seleccionar(origen, catalogo, agotado) {
    const opciones = [];
    for (const producto of catalogo) {
      if (producto.o || !(producto.p > 0) || producto.s === 'Farmacia') continue;
      if (agotado && (producto.id === agotado.id || producto.s !== agotado.s)) continue;
      const puntos = puntuar(origen, descripcion(producto));
      if (puntos) opciones.push({ producto, ...puntos });
    }
    return opciones.sort(comparar).slice(0, 3).map(({ producto }) => producto);
  }

  function bloque(productos, { esc, prH, cart, pq }) {
    if (!productos.length) return '';
    const filas = productos.map(producto => {
      const cantidad = cart?.[producto.id];
      return `<li class="stock-alt-row" data-product-id="${esc(producto.id)}">
        <span class="stock-alt-name">${esc(producto.n)}</span>
        <span class="price">${prH(producto)}</span>
        <span class="stock-alt-step">${cantidad && pq ? `<small aria-label="En tu pedido">${pq(cantidad, producto.w)}</small>` : ''}
          <button type="button" data-inc="${esc(producto.id)}" aria-label="Agregar ${esc(producto.n)}">+</button>
        </span>
      </li>`;
    });
    return `<div class="stock-alt"><strong>Alternativas disponibles</strong><ul>${filas.join('')}</ul></div>`;
  }

  window.MiMarketAlternativas = {
    producto(agotado, catalogo, formato) {
      if (!agotado.o || agotado.combo || agotado.s === 'Farmacia') return '';
      return bloque(seleccionar(descripcion(agotado), catalogo, agotado), formato);
    },
    busqueda(texto, catalogo, formato) {
      return bloque(seleccionar(describir(texto), catalogo), formato);
    },
  };
})();
