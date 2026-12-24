/**
 * Lleva el tiempo de la animación: reproducir, pausar, un paso y barra.
 * La vista (three.js o 2D) solo recibe ir(paso, avance).
 */
import { crearPiezas2D } from './arena/piezas2d.js';

const suave = (x) => x * x * (3 - 2 * x);

export function crearReproductor({ caja, barra, boton, atras, adelante, alCambiar }) {
  const quieto = matchMedia('(prefers-reduced-motion: reduce)');
  let vista = null;
  let montar = null;
  let durPaso = 900;
  let pos = 0; // pasos completos + avance; 0 = estado inicial
  let andando = false;
  let antes = 0;
  let raf = 0;
  let alRepetir = null;

  const total = () => vista?.total() || 0;
  function pintar() {
    const n = total();
    if (!n) return;
    const p = pos <= 0 ? -1 : Math.min(n - 1, Math.ceil(pos) - 1);
    const a = p < 0 ? 0 : pos - p;
    vista.ir(p, suave(Math.min(1, a)));
    barra.max = n;
    barra.value = pos;
    alCambiar({ paso: p, total: n, andando, fin: pos >= n });
  }
  function cuadro(t) {
    if (!andando) return;
    pos = Math.min(total(), pos + Math.max(0, Math.min(100, t - antes)) / durPaso);
    antes = t;
    if (pos >= total()) andando = false;
    pintar();
    if (andando) raf = requestAnimationFrame(cuadro);
  }
  function andar(si) {
    cancelAnimationFrame(raf);
    andando = si && total() > 0;
    if (andando) {
      if (pos >= total()) { pos = 0; alRepetir?.(); }
      antes = performance.now();
      raf = requestAnimationFrame(cuadro);
    }
    pintar();
  }
  const saltar = (d) => { andar(false); pos = Math.max(0, Math.min(total(), d > 0 ? Math.floor(pos) + 1 : Math.ceil(pos) - 1)); pintar(); };

  boton.addEventListener('click', () => andar(!andando));
  atras.addEventListener('click', () => saltar(-1));
  adelante.addEventListener('click', () => saltar(1));
  barra.addEventListener('input', () => { const v = Number(barra.value); andar(false); pos = v; pintar(); });

  const a2D = () => { vista?.cerrar(); vista = crearPiezas2D(caja); montar?.(vista); pintar(); };
  const lista = import('./arena/piezas.js')
    .then((m) => m.crearPiezas(caja, { alPerder: a2D }))
    .then((v) => { vista = v; montar?.(v); pintar(); }, a2D);

  return {
    lista,
    /** monta(vista) dibuja el contenido; `repetir` se llama al volver a empezar. */
    poner(monta, { dur = 900, arrancar = false, repetir = null } = {}) {
      // Se detiene sin pintar: la posición vieja no vale para lo que se va a montar.
      cancelAnimationFrame(raf);
      andando = false;
      montar = monta;
      alRepetir = repetir;
      durPaso = dur;
      pos = 0;
      if (!vista) { lista.then(() => { if (montar === monta && arrancar && !quieto.matches) andar(true); }); return; }
      monta(vista);
      pintar();
      if (arrancar && !quieto.matches) andar(true);
    },
    remontar() { if (vista) { montar?.(vista); pintar(); } },
    refrescar: pintar,
    parar: () => andar(false),
  };
}
