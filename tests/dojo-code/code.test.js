import test from 'node:test';
import assert from 'node:assert/strict';
import { crearRng } from '../../docs/dojo/comun/azar.js';
import { compilar } from '../../docs/dojo/code/motor/expr.js';
import { NUCLEOS, probar, porId } from '../../docs/dojo/code/motor/nucleos.js';
import * as M from '../../docs/dojo/code/motor/modelo.js';

const LANGS = ['go', 'rust', 'cpp', 'python', 'java'];
const clave = (id, l, s) => { const r = probar(porId(id), l, s); return r.ok ? 'ok' : r.error?.clave || r.trampa || 'contra'; };

test('las 40 soluciones pasan', () => {
  for (const n of NUCLEOS) for (const l of LANGS) assert.equal(clave(n.id, l, n.solucion[l]), 'ok', `${n.id} ${l}`);
});

test('acepta formas equivalentes', () => {
  for (const [id, l, s] of [
    ['indice', 'go', 'j + m*p'], ['indice', 'rust', '(p*m) + j'],
    ['escala', 'go', 'dot * math.Pow(float64(d), -0.5)'], ['escala', 'rust', 'dot / f64::sqrt(d as f64)'],
    ['escala', 'cpp', 'dot / sqrt((double)d)'], ['escala', 'cpp', 'dot / std::sqrt(static_cast<double>(d))'], ['escala', 'rust', 'dot * (d as f64).powf(-0.5)'],
    ['oculta', 'go', '!(j <= i)'], ['oculta', 'rust', 'i < j'], ['oculta', 'cpp', 'j - i > 0'], ['oculta', 'rust', 'j >= i + 1'],
    ['peso', 'go', 'math.Exp(x[j]-max+1)'], ['peso', 'cpp', 'exp(-(max - x[j]))'],
    ['perdida', 'go', 'math.Log(1 / p[y])'], ['perdida', 'rust', '(1.0 / p[y]).ln()'],
    ['delta', 'go', '-(t - p[j])'], ['delta', 'cpp', 'p[j] - (j == y)'], ['paso', 'rust', '-lr * g[i] + w[i]'],
  ]) assert.equal(clave(id, l, s), 'ok', `${id} ${l}: ${s}`);
});

test('los errores de tipos son los de cada compilador', () => {
  for (const [id, l, s, e] of [
    ['escala', 'go', 'dot / math.Sqrt(d)', 'argumento'], ['escala', 'go', 'dot / d', 'mezcla'],
    ['escala', 'rust', 'dot / d', 'mezcla'], ['escala', 'rust', 'dot / d.sqrt()', 'metodo'], ['escala', 'rust', 'dot / d as f64.sqrt()', 'parentesisAs'],
    ['escala', 'rust', 'dot / 2', 'mezcla'], ['escala', 'cpp', 'dot / d', 'entreD'], ['oculta', 'rust', 'j - i > 0', 'desborde'],
    ['oculta', 'go', 'j', 'resultado'], ['perdida', 'rust', '-p[y].log()', 'logRust'], ['perdida', 'go', '-math.Log(p)', 'argumento'],
    ['delta', 'go', 'p[j] - y', 'mezcla'], ['delta', 'go', 'p[t] - t', 'indiceTipo'], ['indice', 'go', 'p*m+', 'incompleta'],
    ['indice', 'go', 'q*m+j', 'desconocida'], ['indice', 'go', '(p*m+j', 'falta'], ['indice', 'go', 'p*m+j;', 'simbolo'], ['indice', 'cpp', 'p m', 'sobra'],
    ['indice', 'go', '', 'vacio'], ['indice', 'go', 'constructor(1)', 'funcion'], ['indice', 'go', 'toString', 'desconocida'], ['paso', 'rust', 'lr.valueOf()', 'metodo'], ['paso', 'go', 'w[i+9]', 'rango'], ['indice', 'cpp', 'p/0', 'cero'],
  ]) assert.equal(clave(id, l, s), e, `${id} ${l}: ${s}`);
});

test('cada trampa se reconoce y ninguna pasa', () => {
  for (const n of NUCLEOS) for (const [t, f] of n.trampas) {
    const ev = n.evaluar || ((g, v) => g(v));
    assert.ok(n.casos().some((c) => JSON.stringify(ev(f, c)) !== JSON.stringify(ev(n.ref, c))), `${n.id}/${t}`);
  }
  assert.equal(clave('oculta', 'go', 'j >= i'), 'diagonal');
  assert.equal(clave('peso', 'go', 'math.Exp(x[j])'), 'sinMax');
  assert.equal(clave('delta', 'cpp', 't - p[j]'), 'signo');
  assert.equal(clave('paso', 'go', 'w[i] + lr*g[i]'), 'sube');
  assert.equal(clave('indice', 'cpp', 'j*k+p'), 'columna');
});

test('división entera y precedencia', () => {
  assert.equal(compilar('1/2*d', 'cpp', { d: 'float' }, 'float')({ d: 4 }), 0);
  assert.equal(compilar('1.0/2*d', 'cpp', { d: 'float' }, 'float')({ d: 4 }), 2);
  assert.equal(compilar('2 + 3*4 - 1', 'go', {}, 'int')({}), 13);
});

test('gradiente a mano = diferencias finitas', () => {
  const r = crearRng(5);
  const m = M.crearModelo(r);
  const g = M.gradVacio();
  const e = M.ejemplo('comayagua');
  M.atras(m, g, e.ids, e.metas, 1);
  const L = () => M.atras(m, M.gradVacio(), e.ids, e.metas, 1);
  for (const n in g) for (let t = 0; t < 12; t++) {
    const i = r.entero(0, g[n].length - 1);
    const o = m[n][i];
    m[n][i] = o + 1e-5; const a = L();
    m[n][i] = o - 1e-5; const b = L();
    m[n][i] = o;
    assert.ok(Math.abs((a - b) / 2e-5 - g[n][i]) < 1e-6, `${n}[${i}]`);
  }
});

test('el código de la persona entrena igual que la referencia', () => {
  const correr = (ops) => { const e = M.crearEntrenamiento(crearRng(13), { ops }); for (let i = 0; i < 40; i++) e.paso(); return e.perdida; };
  const ref = correr(M.OPS);
  for (const l of LANGS) {
    const ops = Object.fromEntries(NUCLEOS.map((n) => [n.id, probar(n, l, n.solucion[l]).op]));
    assert.ok(Math.abs(correr(ops) - ref) < 1e-9, l);
  }
  assert.ok(ref < 2.7);
});

test('sin máscara la pérdida miente; al revés, se rompe', () => {
  const correr = (ops, n) => { const e = M.crearEntrenamiento(crearRng(13), { ops: { ...M.OPS, ...ops } }); for (let i = 0; i < n && !e.roto; i++) e.paso(); return e; };
  assert.ok(correr({ oculta: () => false }, 400).perdida < 0.2);
  assert.ok(correr({ paso: (w, g, i, lr) => w[i] + lr * g[i] }, 60).roto);
});

test('expresiones que solo aciertan en casos fáciles no pasan', () => {
  for (const [id, l, s] of [
    ['perdida', 'go', '-math.Log(0.0)'], ['indice', 'go', 'p*5+j'], ['oculta', 'go', 'j > i && n == 4'], ['oculta', 'go', 'j > i && n != 9'],
    ['escala', 'go', 'dot / math.Sqrt(float64(d)) + float64(j)-2.0'], ['peso', 'go', 'math.Exp(x[j])'], ['perdida', 'go', '-math.Log(p[y]) + 0.001'],
    ['mezcla', 'go', 'a[j*n+i] * v[j*d+c]'], ['indice', 'cpp', 'p*m + j + (m > 20)'],
  ]) assert.notEqual(clave(id, l, s), 'ok', `${id}: ${s}`);
});

test('reservados fuera del entrenamiento; la fuga de un símbolo se nota ahí', () => {
  assert.ok(M.RESERVADOS.length >= 20 && M.RESERVADOS.every((w) => !M.ENTRENO.includes(w)));
  const fuga = probar(porId('oculta'), 'go', 'j > i+1');
  assert.equal(fuga.trampa, 'filtraUno');
  const correr = (ops) => { const e = M.crearEntrenamiento(crearRng(13), { ops: { ...M.OPS, ...ops } }); for (let i = 0; i < 400; i++) e.paso(); return [e.perdida, M.nllReservada(e.modelo)]; };
  const [a, ra] = correr({});
  const [b, rb] = correr({ oculta: fuga.op });
  assert.ok(b < a - 0.8 && rb > ra + 0.8, JSON.stringify({ a, ra, b, rb }));
});

test('cambiar solo la pérdida cambia la lectura, no los pesos', () => {
  const op = probar(porId('perdida'), 'go', '1 - p[y]').op;
  const pesos = (ops) => { const e = M.crearEntrenamiento(crearRng(13), { ops: { ...M.OPS, ...ops } }); for (let i = 0; i < 10; i++) e.paso(); return [...e.modelo.U]; };
  assert.deepEqual(pesos({ perdida: op }), pesos({}));
});

test('una operación aprobada con el entrenamiento en pausa se usa al reanudar', () => {
  for (const n of NUCLEOS) {
    const e = M.crearEntrenamiento(crearRng(13), { ops: { ...M.OPS } });
    e.paso();
    let llamadas = 0;
    const { op } = probar(n, 'go', n.solucion.go);
    e.ops[n.id] = (...a) => { llamadas += 1; return op(...a); };
    e.paso();
    assert.ok(llamadas > 0, n.id);
  }
});
