import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { compilar } from '../../docs/dojo/code/motor/expr.js';
import { NUCLEOS, porId, probar, archivo } from '../../docs/dojo/code/motor/nucleos.js';

const env = { i: 3, j: 5, n: 4, x: -1.25, max: 2.5, sum: 3.75, p: [0.1, 0.7, 0.2, 0.4, 0.6, 0.3] };
const vars = { i: 'int', j: 'int', n: 'int', x: 'float', max: 'float', sum: 'float', p: 'vec' };
const py = (s, t = 'float') => compilar(s, 'python', vars, t)(env);

test('Python conserva sus propias reglas', () => {
  for (const [s, v] of [['7 / 2', 3.5], ['-7 // 2', -4], ['-7 % 3', 2], ['4 // 0.4', 9], ['-2 ** 2', -4], ['2 ** -1', 0.5], ['p[-1]', 0.3], ['i < j <= n', 0], ['not i > j', 1], ['(i < j) == 1', 1],
    ['1.0 if j == n else 0.5', 0.5], ['(j > i) + x', -0.25], ['top + total', 6.25], ['max(i, j) - abs(-n)', 1]]) assert.ok(Math.abs(py(s) - v) < 1e-12, `${s} = ${py(s)}`);
  for (const [s, c, t] of [['i / 2', 'resultado', 'int'], ['p[i / 2]', 'indiceTipo'], ['p[i ** -1]', 'indiceTipo'], ['1 / 0', 'ceroPy'], ['math.exp(1000)', 'exceso'], ['math.log(0)', 'dominio'], ['i && j', 'simbolo'], ['p[9]', 'rangoPy'],
    ['np.exp(x)', 'desconocida'], ['max', 'desconocida'], ['x if j', 'falta']]) assert.throws(() => py(s, t), (e) => e.clave === c, s);
});

test('acepta otras formas correctas en Python y explica las incorrectas', () => {
  for (const [id, s] of [['escala', 'dot / d ** 0.5'], ['escala', 'dot * math.pow(d, -0.5)'], ['oculta', 'not j <= i'], ['oculta', 'i < j < n'], ['peso', '2 * math.exp(x[j] - top)'],
    ['perdida', '-math.log(p[y])'], ['delta', 'p[j] - (j == y)'], ['delta', 'p[j] - 1 if j == y else p[j]']]) assert.ok(probar(porId(id), 'python', s).ok, s);
  assert.equal(probar(porId('peso'), 'python', 'math.exp(x[j])').error.clave, 'exceso');
  assert.equal(probar(porId('perdida'), 'python', 'math.log(p[y])').ok, false);
  assert.equal(probar(porId('oculta'), 'python', 'j >= i').trampa, 'diagonal');
});

test('el archivo .py se ejecuta y coincide', () => {
  const src = archivo('python', Object.fromEntries(NUCLEOS.map((n) => [n.id, n.solucion.python])));
  const r = spawnSync('python3', ['-I', '-'], { input: src, encoding: 'utf8' });
  if (r.error) return; // sin Python instalado no hay con qué ejecutarlo
  assert.equal(r.stdout, '4.000000 5.000000 10.000000 11.000000\n28.991378 -inf 67.175144 156.270599\n2.000000 5.000000\n89.095454 -1.000000 1.000000\n3.500000 4.500000 9.500000 10.500000\n');
});
