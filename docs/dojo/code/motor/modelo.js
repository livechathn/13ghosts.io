/**
 * Transformer mínimo: una capa, una cabeza, atención causal con residual.
 * Gradientes escritos a mano. Las operaciones que escribe la persona
 * (escala, máscara, softmax, pérdida, gradiente y paso) entran como funciones.
 */
import { MUNICIPIOS, SIMBOLOS, INDICE } from './corpus.js';

export const V = SIMBOLOS.length;
export const T = 16;
export const D = 24;

/** Operaciones correctas; cada una se puede reemplazar por la de la persona. */
export const OPS = {
  indice: (i, p, j, n, k, m) => p * m + j,
  escala: (s, d, i, j, n) => s / Math.sqrt(d),
  oculta: (i, j, n) => j > i,
  peso: (x, j, max) => Math.exp(x[j] - max),
  mezcla: (a, v, i, j, c, n, d) => a[i * n + j] * v[j * d + c],
  perdida: (p, y) => -Math.log(p[y]),
  delta: (p, j, t, y) => p[j] - t,
  paso: (w, g, i, lr) => w[i] - lr * g[i],
};

const FORMAS = { E: [V, D], P: [T, D], Q: [D, D], K: [D, D], W: [D, D], O: [D, D], U: [D, V] };

export function crearModelo(rng) {
  const m = {};
  for (const [n, [f, c]] of Object.entries(FORMAS)) {
    const a = new Float64Array(f * c);
    const s = n === 'E' || n === 'P' ? 0.3 : 1 / Math.sqrt(D);
    for (let i = 0; i < a.length; i += 2) {
      const r = Math.sqrt(-2 * Math.log(1 - rng.siguiente())) * s;
      const u = 2 * Math.PI * rng.siguiente();
      a[i] = r * Math.cos(u);
      if (i + 1 < a.length) a[i + 1] = r * Math.sin(u);
    }
    m[n] = a;
  }
  return m;
}

export const parametros = () => Object.values(FORMAS).reduce((s, [a, b]) => s + a * b, 0);
export const gradVacio = () => Object.fromEntries(Object.entries(FORMAS).map(([n, [a, b]]) => [n, new Float64Array(a * b)]));

/** Tabla de índices que produce la expresión de la persona, una vez por tamaño. */
const tablas = new WeakMap();
function tabla(f, n, k, m) {
  let t = tablas.get(f);
  if (!t) tablas.set(f, t = new Map());
  const clave = (n * 64 + k) * 64 + m;
  let a = t.get(clave);
  if (!a) {
    a = new Int32Array(n * k * m);
    for (let i = 0, c = 0; i < n; i++) for (let p = 0; p < k; p++) for (let j = 0; j < m; j++) a[c++] = f(i, p, j, n, k, m);
    t.set(clave, a);
  }
  return a;
}

/** out[n×m] += a[n×k] · b[k×m] */
function mul(out, a, b, n, k, m, ops = OPS) {
  const t = tabla(ops.indice, n, k, m);
  for (let i = 0, c = 0; i < n; i++) for (let p = 0; p < k; p++) {
    const x = a[i * k + p];
    for (let j = 0; j < m; j++) out[i * m + j] += x * b[t[c++]];
  }
  return out;
}
/** out[k×m] += aᵀ · b, con a[n×k], b[n×m] */
function mulT(out, a, b, n, k, m) {
  for (let i = 0; i < n; i++) for (let p = 0; p < k; p++) {
    const x = a[i * k + p];
    if (x !== 0) for (let j = 0; j < m; j++) out[p * m + j] += x * b[i * m + j];
  }
  return out;
}
/** out[n×m] += a · bᵀ, con a[n×k], b[m×k] */
function mulB(out, a, b, n, k, m) {
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    let s = 0;
    for (let p = 0; p < k; p++) s += a[i * k + p] * b[j * k + p];
    out[i * m + j] += s;
  }
  return out;
}

export function softmax(x, peso) {
  let max = -Infinity;
  for (const v of x) if (v > max) max = v;
  const w = Array.from(x, (v, j) => (v === -Infinity ? 0 : peso(x, j, max)));
  const s = w.reduce((a, b) => a + b, 0);
  return w.map((v) => v / s);
}

export function adelante(m, ids, ops = OPS) {
  const n = ids.length;
  const x = new Float64Array(n * D);
  for (let i = 0; i < n; i++) for (let c = 0; c < D; c++) x[i * D + c] = m.E[ids[i] * D + c] + m.P[i * D + c];
  const q = mul(new Float64Array(n * D), x, m.Q, n, D, D, ops);
  const k = mul(new Float64Array(n * D), x, m.K, n, D, D, ops);
  const v = mul(new Float64Array(n * D), x, m.W, n, D, D, ops);
  const crudo = mulB(new Float64Array(n * n), q, k, n, D, n);
  const puntaje = new Float64Array(n * n);
  const A = new Float64Array(n * n);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) puntaje[i * n + j] = ops.oculta(i, j, n) ? -Infinity : ops.escala(crudo[i * n + j], D, i, j, n);
    A.set(softmax(puntaje.subarray(i * n, i * n + n), ops.peso), i * n);
  }
  const z = new Float64Array(n * D);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (let c = 0; c < D; c++) z[i * D + c] += ops.mezcla(A, v, i, j, c, n, D);
  const h = mul(Float64Array.from(x), z, m.O, n, D, D, ops);
  const logits = mul(new Float64Array(n * V), h, m.U, n, D, V, ops);
  return { n, x, q, k, v, crudo, puntaje, A, z, h, logits };
}

/** Suma en g el gradiente de una secuencia; devuelve la pérdida sumada. */
export function atras(m, g, ids, metas, peso, ops = OPS) {
  const f = adelante(m, ids, ops);
  const { n, x, q, k, v, A, z, h } = f;
  const dl = new Float64Array(n * V);
  let perdida = 0;
  for (let i = 0; i < n; i++) {
    const p = softmax(f.logits.subarray(i * V, i * V + V), ops.peso);
    perdida += ops.perdida(p, metas[i]);
    for (let j = 0; j < V; j++) dl[i * V + j] = ops.delta(p, j, j === metas[i] ? 1 : 0, metas[i]) * peso;
  }
  mulT(g.U, h, dl, n, D, V);
  const dh = mulB(new Float64Array(n * D), dl, m.U, n, V, D);
  mulT(g.O, z, dh, n, D, D);
  const dz = mulB(new Float64Array(n * D), dh, m.O, n, D, D);
  const dv = mulT(new Float64Array(n * D), A, dz, n, n, D);
  const dA = mulB(new Float64Array(n * n), dz, v, n, D, n);
  const dS = new Float64Array(n * n);
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let j = 0; j < n; j++) s += A[i * n + j] * dA[i * n + j];
    for (let j = 0; j < n; j++) dS[i * n + j] = A[i * n + j] * (dA[i * n + j] - s) * (ops.escala(1, D, i, j, n) - ops.escala(0, D, i, j, n));
  }
  const dq = mul(new Float64Array(n * D), dS, k, n, n, D);
  const dk = mulT(new Float64Array(n * D), dS, q, n, n, D);
  mulT(g.Q, x, dq, n, D, D);
  mulT(g.K, x, dk, n, D, D);
  mulT(g.W, x, dv, n, D, D);
  const dx = Float64Array.from(dh);
  mulB(dx, dq, m.Q, n, D, D);
  mulB(dx, dk, m.K, n, D, D);
  mulB(dx, dv, m.W, n, D, D);
  for (let i = 0; i < n; i++) for (let c = 0; c < D; c++) {
    g.E[ids[i] * D + c] += dx[i * D + c];
    g.P[i * D + c] += dx[i * D + c];
  }
  return perdida;
}

/** «tela» → entrada [. t e l a], meta [t e l a .] */
export function ejemplo(palabra) {
  const c = Array.from(palabra, (s) => INDICE.get(s));
  return { ids: [0, ...c], metas: [...c, 0] };
}

/** Uno de cada diez nombres se reserva: el modelo nunca entrena con ellos. */
export const RESERVADOS = MUNICIPIOS.filter((_, i) => i % 10 === 4);
export const ENTRENO = MUNICIPIOS.filter((_, i) => i % 10 !== 4);

/** NLL media de los nombres reservados con las operaciones de referencia: sin futuro. */
export function nllReservada(m) {
  let suma = 0;
  let total = 0;
  for (const w of RESERVADOS) {
    const { ids, metas } = ejemplo(w);
    const f = adelante(m, ids);
    for (let i = 0; i < f.n; i++) suma += OPS.perdida(softmax(f.logits.subarray(i * V, i * V + V), OPS.peso), metas[i]);
    total += f.n;
  }
  return suma / total;
}

export function crearEntrenamiento(rng, { ops = OPS, lr = 0.5, lote = 16, modelo = crearModelo(rng) } = {}) {
  const datos = ENTRENO.map(ejemplo);
  const g = gradVacio();
  const est = { modelo, ops, lr, pasoN: 0, perdida: Math.log(V), roto: false };
  est.paso = () => {
    for (const a of Object.values(g)) a.fill(0);
    const b = Array.from({ length: lote }, () => rng.elegir(datos));
    const total = b.reduce((s, e) => s + e.ids.length, 0);
    let suma = 0;
    for (const e of b) suma += atras(modelo, g, e.ids, e.metas, 1 / total, ops);
    for (const n of Object.keys(g)) {
      const w = modelo[n];
      const d = g[n];
      for (let i = 0; i < w.length; i++) w[i] = ops.paso(w, d, i, est.lr);
    }
    est.pasoN += 1;
    est.perdida = suma / total;
    if (!Number.isFinite(est.perdida)) est.roto = true;
    return est.perdida;
  };
  return est;
}

/** Escribe un nombre símbolo por símbolo. */
export function escribir(m, rng, ops = OPS, temperatura = 0.8) {
  const ids = [0];
  while (ids.length < T) {
    const f = adelante(m, ids, ops);
    const fila = f.logits.subarray((ids.length - 1) * V).map((x) => x / temperatura);
    const p = softmax(fila, OPS.peso);
    let r = rng.siguiente();
    let c = 0;
    while (c < V - 1 && !((r -= p[c]) < 0)) c++;
    if (c === 0) break;
    ids.push(c);
  }
  return ids.slice(1).map((i) => SIMBOLOS[i]).join('');
}
