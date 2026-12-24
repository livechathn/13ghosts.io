/**
 * Respaldo ligero sin WebGL para Dojo Code.
 * Implementa exactamente la misma interfaz que escena.js y dibuja la palabra única
 * en la zona superior para que los botones accesibles proyectados funcionen igual sin 3D.
 */

export function montarSimpleCode(contenedor) {
  contenedor.innerHTML = '<div class="code-simple-bg" aria-hidden="true"><div class="simple-word" id="simple-word"></div><div class="simple-bag" id="simple-bag" hidden></div></div>';
  const wordEl = contenedor.querySelector('#simple-word');
  const bagEl = contenedor.querySelector('#simple-bag');
  let ultimoTokens = [];

  function proyectarLetras() {
    const out = [];
    const spans = wordEl ? [...wordEl.children] : [];
    spans.forEach((sp, i) => {
      const r = sp.getBoundingClientRect();
      const tk = ultimoTokens[i];
      if (!tk) return;
      out.push({
        idx: tk.idx,
        ch: tk.ch,
        esFin: tk.esFin,
        left: r.left,
        top: r.top,
        width: Math.max(32, r.width),
        height: Math.max(36, r.height),
      });
    });
    return out;
  }

  function mostrarPalabra(palabra, { resaltados = [], errores = [], mostrarFin = false, etiquetaFin = 'FIN', onProyeccion = null } = {}) {
    if (!wordEl) return;
    wordEl.innerHTML = '';
    const chars = Array.from(String(palabra || ''));
    const tokens = chars.map((ch, idx) => ({ ch, idx, esFin: false }));
    if (mostrarFin) tokens.push({ ch: etiquetaFin || 'FIN', idx: chars.length, esFin: true });
    ultimoTokens = tokens;

    const setRes = new Set(resaltados);
    const setErr = new Set(errores);
    tokens.forEach((tk) => {
      const s = document.createElement('span');
      s.className = 'simple-glyph' + (setRes.has(tk.idx) ? ' activa' : '') + (setErr.has(tk.idx) ? ' error' : '') + (tk.esFin ? ' fin' : '');
      s.textContent = tk.ch;
      wordEl.appendChild(s);
    });
    if (onProyeccion) {
      window.requestAnimationFrame(() => onProyeccion(proyectarLetras()));
    }
  }

  return {
    mostrarPalabra,
    mostrarHilo() {},
    limpiarHilos() {},
    mostrarBolsa(visible) {
      if (bagEl) bagEl.hidden = !visible;
    },
    soltarFicha() {},
    sacarFicha() {},
    pulsar() {},
    proyectarLetras,
    dispose() {
      contenedor.innerHTML = '';
    },
  };
}
