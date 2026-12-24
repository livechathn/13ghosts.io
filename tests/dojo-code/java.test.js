import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { compilar } from '../../docs/dojo/code/motor/expr.js';
import { probar, porId, archivo } from '../../docs/dojo/code/motor/nucleos.js';

const clave = (id, s) => { const r = probar(porId(id), 'java', s); return r.ok ? 'ok' : r.error?.clave || r.trampa || 'contra'; };

test('Java: soluciones alternativas válidas', () => {
  for (const [id, s] of [
    ['indice', 'j + m * p'],
    ['escala', 'dot / Math.sqrt((double) d)'],
    ['escala', 'dot * Math.pow(d, -0.5)'],
    ['escala', 'dot / Math.pow(d, 0.5d)'],
    ['oculta', '!(j <= i)'],
    ['oculta', 'i < j'],
    ['oculta', 'j - i > 0'],
    ['peso', 'Math.exp(-(max - x[j]))'],
    ['peso', '2.0 * Math.exp(x[j] - max)'],
    ['perdida', 'Math.log(1.0 / p[y])'],
    ['perdida', '-Math.log(p[y])'],
    ['delta', '-(t - p[j])'],
    ['paso', '-lr * g[i] + w[i]'],
  ]) assert.equal(clave(id, s), 'ok', `${id}: ${s}`);
});

test('Java: tipos, divisiones, módulo, Math, casts y boolean estricto', () => {
  // División entera vs doble
  assert.equal(compilar('1 / 2 * d', 'java', { d: 'float' }, 'float')({ d: 4 }), 0);
  assert.equal(compilar('1.0 / 2 * d', 'java', { d: 'float' }, 'float')({ d: 4 }), 2);
  assert.equal(compilar('(double) 1 / 2 * d', 'java', { d: 'float' }, 'float')({ d: 4 }), 2);
  assert.equal(compilar('-7 / 2', 'java', {}, 'int')({}), -3);
  assert.throws(() => compilar('1 / 0', 'java', {}, 'int')({}), (e) => e.clave === 'ceroJava');
  assert.throws(() => compilar('1 % 0', 'java', {}, 'int')({}), (e) => e.clave === 'ceroJava');
  assert.equal(compilar('1.0 / 0.0', 'java', {}, 'float')({}), Infinity);
  assert.equal(compilar('5.5 % 2.0', 'java', {}, 'float')({}), 1.5);
  assert.ok(Number.isNaN(compilar('1.0 % 0.0', 'java', {}, 'float')({})));

  // Ensanchamiento int -> double y retorno
  assert.equal(compilar('d', 'java', { d: 'int' }, 'float')({ d: 7 }), 7);
  assert.equal(compilar('(int) x', 'java', { x: 'float' }, 'int')({ x: 3.9 }), 3);
  assert.throws(() => compilar('x', 'java', { x: 'float' }, 'int'), (e) => e.clave === 'resultado');
  assert.throws(() => compilar('double(d)', 'java', { d: 'int' }, 'float'), (e) => e.clave === 'funcion');
  assert.throws(() => compilar('int(x)', 'java', { x: 'float' }, 'int'), (e) => e.clave === 'funcion');

  // Math.abs / Math.max / Math.min preservan int si todos son int
  assert.equal(compilar('Math.abs(-4)', 'java', {}, 'int')({}), 4);
  assert.equal(compilar('Math.max(2, 5)', 'java', {}, 'int')({}), 5);
  assert.equal(compilar('Math.min(2, 5)', 'java', {}, 'int')({}), 2);
  assert.throws(() => compilar('Math.abs(-4.0)', 'java', {}, 'int'), (e) => e.clave === 'resultado');
  assert.throws(() => compilar('Math.max(2, 5.0)', 'java', {}, 'int'), (e) => e.clave === 'resultado');

  // boolean no se mezcla con int ni double
  assert.equal(clave('delta', 'p[j] - (j == y)'), 'mezcla');
  assert.equal(clave('oculta', 'j - i'), 'resultado');
  assert.equal(clave('oculta', 'j && i'), 'mezcla');
  assert.equal(clave('oculta', '!j'), 'unario');
  assert.throws(() => compilar('(int) (j > i)', 'java', { i: 'int', j: 'int' }, 'int'), (e) => e.clave === 'conversion');
  assert.throws(() => compilar('Math.abs(j > i)', 'java', { i: 'int', j: 'int' }, 'float'), (e) => e.clave === 'argumento');

  // Índices y errores de rango
  assert.equal(clave('delta', 'p[t] - t'), 'indiceTipo');
  assert.equal(clave('paso', 'w[i + 9]'), 'rangoJava');
  assert.equal(clave('escala', 'dot / sqrt(d)'), 'funcion');
  assert.equal(clave('escala', 'dot / d'), 'entreD');
  assert.equal(clave('oculta', 'j >= i'), 'diagonal');
});

test('Java: el archivo descargable compila y produce la misma salida', (t) => {
  const src = archivo('java', {});
  assert.match(src, /public class Transformer/);
  const javac = ['/opt/homebrew/opt/openjdk/bin/javac', 'javac'].find((bin) => {
    try { execFileSync(bin, ['-version'], { stdio: 'ignore' }); return true; } catch { return false; }
  });
  if (!javac) { t.skip('javac no disponible'); return; }
  const java = javac.replace(/javac$/, 'java');
  const dir = mkdtempSync(join(tmpdir(), 'dojo-java-'));
  try {
    writeFileSync(join(dir, 'Transformer.java'), src);
    execFileSync(javac, ['Transformer.java'], { cwd: dir });
    const out = execFileSync(java, ['Transformer'], { cwd: dir, encoding: 'utf8' });
    assert.equal(out.trim(), [
      '4.000000 5.000000 10.000000 11.000000',
      '28.991378 -inf 67.175144 156.270599',
      '2.000000 5.000000',
      '89.095454 -1.000000 1.000000',
      '3.500000 4.500000 9.500000 10.500000',
    ].join('\n'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Java: (int) satura, NaN da 0 y -- no son dos signos', () => {
  const v = (s) => compilar(s, 'java', { x: 'float', i: 'int' }, 'int')({ x: 0, i: 2 });
  assert.equal(v('(int) (x / x)'), 0);
  assert.equal(v('(int) (1 / x)'), 2 ** 31 - 1);
  assert.equal(v('i - -2'), 4);
  for (const l of ['java', 'go', 'cpp']) assert.throws(() => compilar('i--2', l, { i: 'int' }, 'int'), (e) => e.clave === 'inesperado', l);
  assert.equal(compilar('i--2', 'python', { i: 'int' }, 'int')({ i: 2 }), 4);
});
