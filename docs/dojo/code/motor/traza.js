/**
 * Traza de cada operación: qué celdas lee, qué escribe y qué línea se ejecuta.
 * La animación solo dibuja estos pasos; los valores salen de la expresión de la persona,
 * también cuando está equivocada.
 *
 * Traza = { id, matrices: Matriz[], pasos: Paso[] }
 * Matriz = { id, nombre, filas, cols, valores: number[], rol: 'entrada'|'salida', etqF?: string[], etqC?: string[] }
 *          `valores` es el estado inicial. Las celdas van por filas: k = fila * cols + col.
 * Paso = { linea, vars, lee: [{ m, k, fuera? }], escribe: [{ m, k, valor }], texto, bien, error? }
 *          `linea` empieza en 0. `fuera` marca un índice que no existe. Un paso con `error` es el último.
 */
import { SIMBOLOS } from './corpus.js';
import { crearRng } from '../../comun/azar.js';
import { NUCLEOS } from './nucleos.js';
import { D, OPS, V, adelante, crearModelo, ejemplo, softmax } from './modelo.js';

const fmt = (v) => (Number.isNaN(v) ? 'NaN' : v === Infinity ? 'inf' : v === -Infinity ? '-inf' : String(Number(v.toFixed(3))));
const cerca = (a, b) => a === b || Object.is(a, b) || Math.abs(a - b) < 1e-9;
const matriz = (id, nombre, filas, cols, valores, rol = 'entrada', extra = {}) => ({ id, nombre, filas, cols, valores: Array.from(valores), rol, ...extra });
const ceros = (n) => new Array(n).fill(0);
const lineaCon = (codigo, marca) => codigo.split('\n').findIndex((l) => l.includes(marca));

/** Vigila arreglos y anota qué celdas lee de verdad la expresión. */
function espia(arreglos) {
  const vistas = new Map();
  const v = Object.fromEntries(Object.entries(arreglos).map(([m, a]) => [m, new Proxy(a, {
    get(o, k) {
      if (typeof k === 'string' && /^\d+$/.test(k)) vistas.set(`${m}.${k}`, { m, k: Number(k) });
      return Reflect.get(o, k);
    },
  })]));
  return { ...v, leidas: () => { const l = [...vistas.values()]; vistas.clear(); return l; } };
}
const origen = (lee, a, defecto) => (lee.length === 1 ? `${lee[0].m}[${lee[0].k}] = ${fmt(a[lee[0].k])}` : defecto);

const Q = [1, 0, 2, 1, 0, 1, 1, 0, 2, 1, 0, 1];
const K = [1, 1, 0, 1, 0, 2, 1, 0, 1, 0, 1, 2];
const LETRAS = ['t', 'e', 'l'];

const GUIONES = {
  indice(op, hueco) {
    const [n, k, m] = [2, 3, 2];
    const a = [1, 2, 3, 4, 5, 6];
    const b = [1, 0, 0, 1, 1, 1];
    const c = ceros(n * m);
    const paso = function* () {
      for (let i = 0; i < n; i++) for (let p = 0; p < k; p++) for (let j = 0; j < m; j++) {
        const kb = op(i, p, j, n, k, m);
        const dentro = Number.isInteger(kb) && kb >= 0 && kb < b.length;
        const s = i * m + j;
        const antes = c[s];
        c[s] += a[i * k + p] * (dentro ? b[kb] : NaN);
        yield {
          linea: hueco, vars: { i, p, j }, lee: [{ m: 'a', k: i * k + p }, { m: 'b', k: kb, ...(dentro ? {} : { fuera: true }) }],
          escribe: [{ m: 'c', k: s, valor: c[s] }], texto: `c[${s}] = ${fmt(antes)} + ${fmt(a[i * k + p])} × ${dentro ? fmt(b[kb]) : '?'} = ${fmt(c[s])}`, bien: kb === p * m + j,
        };
      }
    };
    return [[matriz('a', 'a', n, k, a), matriz('b', 'b', k, m, b), matriz('c', 'c', n, m, ceros(n * m), 'salida')], paso];
  },

  escala(op, hueco) {
    const [n, d] = [3, 4];
    const paso = function* () {
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        let dot = 0;
        const lee = [];
        for (let c = 0; c < d; c++) { dot += Q[i * d + c] * K[j * d + c]; lee.push({ m: 'q', k: i * d + c }, { m: 'k', k: j * d + c }); }
        const v = op(dot, d, i, j, n);
        yield { linea: hueco, vars: { i, j, dot }, lee, escribe: [{ m: 's', k: i * n + j, valor: v }], texto: `dot = ${fmt(dot)} → ${fmt(v)}`, bien: cerca(v, OPS.escala(dot, d)) };
      }
    };
    return [[matriz('q', 'q', n, d, Q, 'entrada', { etqF: LETRAS }), matriz('k', 'key', n, d, K, 'entrada', { etqF: LETRAS }), matriz('s', 's', n, n, ceros(n * n), 'salida', { etqF: LETRAS, etqC: LETRAS })], paso];
  },

  oculta(op, hueco) {
    const l = ['.', 't', 'e', 'l', 'a'];
    const n = l.length;
    const s = Array.from({ length: n * n }, (_, x) => ((x * 7) % 10) / 5);
    const paso = function* () {
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        const no = Boolean(op(i, j, n));
        const k = i * n + j;
        yield { linea: hueco, vars: { i, j }, lee: [{ m: 's', k }], escribe: no ? [{ m: 's', k, valor: -Infinity }] : [], texto: `${l[i]} → ${l[j]}: ${no ? '-inf' : fmt(s[k])}`, bien: no === j > i };
      }
    };
    return [[matriz('s', 's', n, n, s, 'salida', { etqF: l, etqC: l })], paso];
  },

  peso(op, hueco, codigo) {
    const x = [1, 3, 2, -Infinity];
    const max = 3;
    const norma = Math.max(codigo.split('\n').findIndex((l) => /\/= (sum|total)/.test(l)), hueco);
    const paso = function* () {
      const p = [];
      let suma = 0;
      const e = espia({ x });
      for (let j = 0; j < x.length; j++) {
        p.push(op(e.x, j, max));
        suma += p[j];
        const lee = e.leidas();
        yield { linea: hueco, vars: { j, max, sum: suma }, lee, escribe: [{ m: 'p', k: j, valor: p[j] }], texto: `${origen(lee, x, `j=${j}`)} → ${fmt(p[j])}`, bien: true }; // peso sin normalizar: aún no se juzga
      }
      for (let j = 0; j < x.length; j++) {
        const v = p[j] / suma;
        yield { linea: norma, vars: { j, sum: suma }, lee: [{ m: 'p', k: j }], escribe: [{ m: 'p', k: j, valor: v }], texto: `${fmt(p[j])} / ${fmt(suma)} = ${fmt(v)}`, bien: cerca(v, softmax(x, OPS.peso)[j]) };
      }
    };
    return [[matriz('x', 'x', 1, 4, x), matriz('p', 'p', 1, 4, ceros(4), 'salida')], paso];
  },

  mezcla(op, hueco) {
    const [n, d] = [3, 2];
    const a = [1, 0, 0, 0.3, 0.7, 0, 0.1, 0.6, 0.3];
    const v = [2, 0, -1, 1, 0, 3];
    const z = ceros(n * d);
    const e = espia({ a, v });
    const paso = function* () {
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (let c = 0; c < d; c++) {
        const r = op(e.a, e.v, i, j, c, n, d);
        const lee = e.leidas();
        const k = i * d + c;
        const antes = z[k];
        z[k] += r;
        yield { linea: hueco, vars: { i, j, c }, lee, escribe: [{ m: 'z', k, valor: z[k] }], texto: `z[${k}] = ${fmt(antes)} + ${r < 0 ? `(${fmt(r)})` : fmt(r)} = ${fmt(z[k])}`, bien: cerca(r, OPS.mezcla(a, v, i, j, c, n, d)) };
      }
    };
    return [[matriz('a', 'a', n, n, a, 'entrada', { etqF: LETRAS, etqC: LETRAS }), matriz('v', 'v', n, d, v, 'entrada', { etqF: LETRAS }), matriz('z', 'z', n, d, ceros(n * d), 'salida', { etqF: LETRAS })], paso];
  },

  perdida(op, hueco) {
    const l = ['a', 'e', 'i', 'o'];
    const p = [0.7, 0.2, 0.09, 0.01];
    const e = espia({ p });
    const paso = function* () {
      for (let y = 0; y < p.length; y++) {
        const v = op(e.p, y);
        const lee = e.leidas();
        yield { linea: hueco, vars: { y }, lee, escribe: [{ m: 'nll', k: y, valor: v }], texto: `y=${l[y]}: ${origen(lee, p, 'nll')} → ${fmt(v)}`, bien: cerca(v, OPS.perdida(p, y)) };
      }
    };
    return [[matriz('p', 'p', 1, 4, p, 'entrada', { etqC: l }), matriz('nll', 'nll(p, y)', 1, 4, ceros(4), 'salida', { etqC: l.map((s) => `y=${s}`) })], paso];
  },

  delta(op, hueco) {
    const l = ['a', 'e', 'i', 'o'];
    const p = [0.5, 0.3, 0.15, 0.05];
    const y = 1;
    const e = espia({ p });
    const paso = function* () {
      for (let j = 0; j < p.length; j++) {
        const t = j === y ? 1 : 0;
        const v = op(e.p, j, t, y);
        const lee = e.leidas();
        // t es un número suelto: se ilumina solo si cambiarlo cambia el resultado.
        if (!cerca(v, op(p, j, t + 1, y))) lee.push({ m: 't', k: j });
        yield { linea: hueco, vars: { j, y, t }, lee, escribe: [{ m: 'dz', k: j, valor: v }], texto: `dz[${j}] = ${fmt(v)}`, bien: cerca(v, OPS.delta(p, j, t)) };
      }
    };
    return [[matriz('p', 'p', 1, 4, p, 'entrada', { etqC: l }), matriz('t', 't', 1, 4, [0, 1, 0, 0], 'entrada', { etqC: l }), matriz('dz', 'dz', 1, 4, ceros(4), 'salida', { etqC: l })], paso];
  },

  paso(op, hueco) {
    const w = [1, -2, 0.5, 1.5];
    const g = [2, -1, 0, -3];
    const lr = 0.5;
    const e = espia({ w, g });
    const paso = function* () {
      for (let i = 0; i < w.length; i++) {
        const antes = w[i];
        const v = op(e.w, e.g, i, lr);
        const lee = e.leidas();
        const bien = cerca(v, OPS.paso(w, g, i, lr));
        w[i] = v;
        yield { linea: hueco, vars: { i, lr }, lee, escribe: [{ m: 'w', k: i, valor: v }], texto: `w[${i}]: ${fmt(antes)} → ${fmt(v)}`, bien };
      }
    };
    return [[matriz('g', 'g', 1, 4, g), matriz('w', 'w', 1, 4, w.slice(), 'salida')], paso];
  },
};

/** @param {string} id núcleo @param {Function} op operación ya adaptada (probar(...).op) o la de OPS */
export function crearTraza(id, op, lang) {
  const codigo = NUCLEOS.find((n) => n.id === id).codigo[lang];
  const [matrices, paso] = GUIONES[id](op, lineaCon(codigo, '«»'), codigo);
  const pasos = [];
  const it = paso();
  for (;;) {
    let r;
    try {
      r = it.next();
    } catch (e) {
      if (!e.clave) throw e;
      pasos.push({ linea: lineaCon(codigo, '«»'), vars: {}, lee: [], escribe: [], texto: '', bien: false, error: { clave: e.clave, datos: e.datos } });
      break;
    }
    if (r.done) break;
    pasos.push(r.value);
  }
  return { id, matrices, pasos };
}

/**
 * Recorrido completo con el modelo vivo: una matriz por etapa, con sus valores reales.
 * `nucleo` dice qué operación de la persona la produce (null si es una suma o una consulta).
 */
export function crearRecorrido(modelo, ops = OPS, palabra = 'tela') {
  const { ids, metas } = ejemplo(palabra);
  const f = adelante(modelo, ids, ops);
  const { n } = f;
  const l = ids.map((i) => (i === 0 ? '.' : i === 1 ? '␣' : SIMBOLOS[i]));
  const p = [];
  for (let i = 0; i < n; i++) p.push(...softmax(f.logits.subarray(i * V, i * V + V), ops.peso));
  const mt = (id, nombre, cols, val, etqC) => matriz(id, nombre, n, cols, val, 'salida', { etqF: l, ...(etqC ? { etqC } : {}) });
  const sim = SIMBOLOS.map((s) => (s === ' ' ? '␣' : s));
  const etapas = [
    { ...mt('x', 'x', D, f.x), nucleo: null, desde: [] },
    { ...mt('q', 'q', D, f.q), nucleo: 'indice', desde: ['x'] },
    { ...mt('k', 'key', D, f.k), nucleo: 'indice', desde: ['x'] },
    { ...mt('v', 'v', D, f.v), nucleo: 'indice', desde: ['x'] },
    { ...mt('s', 's', n, f.crudo.map((d, k) => ops.escala(d, D, Math.floor(k / n), k % n, n)), l), nucleo: 'escala', desde: ['q', 'k'] },
    { ...mt('m', 's', n, f.puntaje, l), nucleo: 'oculta', desde: ['s'] },
    { ...mt('a', 'a', n, f.A, l), nucleo: 'peso', desde: ['m'] },
    { ...mt('z', 'z', D, f.z), nucleo: 'mezcla', desde: ['a', 'v'] },
    { ...mt('h', 'h', D, f.h), nucleo: 'indice', desde: ['x', 'z'] },
    { ...mt('p', 'p', V, p, sim), nucleo: 'peso', desde: ['h'] },
    { ...mt('nll', 'nll', 1, metas.map((y, i) => ops.perdida(p.slice(i * V, i * V + V), y))), nucleo: 'perdida', desde: ['p'] },
    { ...mt('dz', 'dz', V, p.map((_, x) => { const i = Math.floor(x / V); const j = x % V; return ops.delta(p.slice(i * V, i * V + V), j, j === metas[i] ? 1 : 0, metas[i]); }), sim), nucleo: 'delta', desde: ['p'] },
  ];
  return { id: 'entrenar', etapas, metas };
}

/** Modelo sin entrenar, para probar las vistas. */
export const modeloDePrueba = () => crearModelo(crearRng(13));
