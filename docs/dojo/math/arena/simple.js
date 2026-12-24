/**
 * Vista de respaldo HTML puro (sin WebGL): misma partida, mismas fichas y pasos completos,
 * incluyendo barra de vinculum (neg:true) y selección de puertas accesible.
 */

export function montarSimple(contenedor, { puertas = [], idioma = 'es', avance = null, onElegirPuerta = null, onResaltarPuerta = null } = {}) {
  let lang = idioma;
  let avanceActual = avance;
  let ultimasFichas = null;
  let ultimoHueco = null;

  const caja = document.createElement('div');
  caja.className = 'dojo-simple';
  const fichasEl = document.createElement('div');
  fichasEl.className = 'dojo-simple-fichas';
  const puertasEl = document.createElement('div');
  puertasEl.className = 'dojo-simple-puertas';
  puertasEl.hidden = true;
  caja.append(fichasEl, puertasEl);
  contenedor.innerHTML = '';
  contenedor.appendChild(caja);

  function renderPuertas() {
    puertasEl.innerHTML = '';
    puertas.forEach((p, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = p.estado === 'abierta' ? 'puerta-btn abierta' : 'puerta-btn sellada';
      const nombre = (p.textos[lang] || p.textos.es).nombre;
      const prog = avanceActual?.puertas?.[p.id];
      const marca = prog ? (prog.reloj ? ' ★' : prog.calma > 0 ? ' ✓' : '') : '';
      btn.textContent = p.estado === 'abierta' ? `${idx + 1} · ${nombre}${marca}` : `${nombre}`;
      btn.setAttribute('aria-disabled', p.estado === 'abierta' ? 'false' : 'true');
      btn.addEventListener('click', () => {
        if (onElegirPuerta) onElegirPuerta(p.id, p.estado === 'abierta');
      });
      if (onResaltarPuerta && p.estado === 'abierta') {
        btn.addEventListener('pointerenter', () => onResaltarPuerta(p.id));
        btn.addEventListener('focus', () => onResaltarPuerta(p.id));
      }
      puertasEl.appendChild(btn);
    });
  }

  renderPuertas();

  function renderFichas(fichas, huecoId = null) {
    ultimasFichas = fichas;
    ultimoHueco = huecoId;
    fichasEl.innerHTML = '';
    const filas = new Map();
    for (const f of fichas) {
      const r = f.fila ?? 0;
      if (!filas.has(r)) filas.set(r, []);
      filas.get(r).push(f);
    }
    for (const filaKey of [...filas.keys()].sort((a, b) => a - b)) {
      const row = document.createElement('div');
      row.className = 'simple-fila';
      for (const f of filas.get(filaKey)) {
        const span = document.createElement('span');
        const esHueco = huecoId && f.id === huecoId;
        span.className = `simple-ficha rol-${f.rol}${f.neg ? ' neg' : ''}${esHueco ? ' hueco' : ''}`;
        const txt = lang === 'en' && f.txtEn ? f.txtEn : f.txt;
        span.textContent = esHueco ? '?' : txt;
        row.appendChild(span);
      }
      fichasEl.appendChild(row);
    }
  }

  return {
    mostrarPuertas(visible) {
      puertasEl.hidden = !visible;
      fichasEl.hidden = visible;
    },
    prepararCombate({ guardian = false } = {}) {
      puertasEl.hidden = true;
      fichasEl.hidden = false;
      caja.dataset.guardian = guardian ? '1' : '0';
    },
    mostrarCuenta(texto, { textoEn = null } = {}) {
      const partes = texto.split(/\s+/).filter(Boolean);
      if (texto.length > 18 || partes.length > 5) {
        const partir = (s) => {
          const clean = String(s || '').trim();
          const idx = clean.indexOf(', ');
          if (idx > 0 && idx < clean.length - 3) return [clean.slice(0, idx + 1), clean.slice(idx + 2)];
          const w = clean.split(/\s+/);
          const m = Math.ceil(w.length / 2);
          return [w.slice(0, m).join(' '), w.slice(m).join(' ')];
        };
        const [l1Es, l2Es] = partir(texto);
        const [l1En, l2En] = textoEn ? partir(textoEn) : [undefined, undefined];
        renderFichas([
          { id: 'q_l0', txt: l1Es, txtEn: l1En, rol: 'dato', neg: false, fila: 0 },
          { id: 'q_l1', txt: l2Es, txtEn: l2En, rol: 'dato', neg: false, fila: 1 },
        ], null);
        return;
      }
      const partesEn = textoEn ? String(textoEn).split(/\s+/).filter(Boolean) : null;
      const fichas = partes.map((p, i) => ({
        id: `q_${i}`,
        txt: p,
        txtEn: partesEn && partesEn[i] ? partesEn[i] : undefined,
        rol: p === '+' || p === '−' || p === '×' || p === '÷' ? 'op' : 'dato',
        neg: false,
        fila: 0,
      }));
      renderFichas(fichas, null);
    },
    ocultarCuenta(oculta) {
      fichasEl.hidden = Boolean(oculta);
    },
    mostrarPaso(paso, { mostrarHueco = false } = {}) {
      if (!paso || !paso.fichas) return;
      renderFichas(paso.fichas, mostrarHueco ? paso.hueco : null);
    },
    cortar() {
      caja.classList.remove('corte-flash');
      void caja.offsetWidth;
      caja.classList.add('corte-flash');
    },
    setAmenaza(v) {
      caja.style.setProperty('--amenaza', String(Math.max(0, Math.min(1, Number(v) || 0))));
    },
    embestir() {
      caja.classList.remove('golpe-flash');
      void caja.offsetWidth;
      caja.classList.add('golpe-flash');
    },
    fijarRacha(racha) {
      caja.style.setProperty('--racha-glow', String(Math.min(1, racha / 6)));
    },
    cambiarIdioma(nuevoLang) {
      lang = nuevoLang;
      renderPuertas();
      if (ultimasFichas) renderFichas(ultimasFichas, ultimoHueco);
    },
    actualizarAvance(nuevoAvance) {
      avanceActual = nuevoAvance;
      renderPuertas();
    },
    dispose() {
      contenedor.innerHTML = '';
    },
  };
}
