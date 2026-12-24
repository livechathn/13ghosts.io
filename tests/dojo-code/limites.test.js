import test from 'node:test';
import assert from 'node:assert/strict';
import { compilar } from '../../docs/dojo/code/motor/expr.js';
import { porId, probar } from '../../docs/dojo/code/motor/nucleos.js';
import { TEXTOS } from '../../docs/dojo/code/textos.js';

const clave = (id, l, s) => { const r = probar(porId(id), l, s); return r.ok ? 'ok' : r.error?.clave; };

test('un nombre a medias da un diagnóstico, no una excepción interna', () => {
  for (const [l, m] of [['go', 'math.'], ['python', 'math.'], ['java', 'Math.']]) {
    assert.equal(clave('peso', l, m), 'incompleta', l);
    assert.equal(clave('peso', l, `${m}+1`), 'inesperado', l);
  }
});

test('log(0) solo cuenta como infinito en la pérdida de Python', () => {
  assert.equal(clave('perdida', 'python', '-math.log(p[y])'), 'ok');
  assert.equal(clave('perdida', 'python', '-math.log(p[y]) if p[y] else math.sqrt(-1)'), 'dominio');
  assert.equal(clave('perdida', 'python', '-math.log(p[y]) if p[y] else math.log(-1)'), 'dominio');
});

test('Python: int ** negativo es float aunque valga 1.0', () => {
  assert.equal(clave('indice', 'python', 'p*m + j + 1**-1 - 1'), 'resultado');
  assert.equal(clave('indice', 'python', 'p*m + j + 1**(j - j - 1) - 1'), 'expNegativo');
  assert.equal(clave('indice', 'python', 'p*m + j + int(1**-1) - 1'), 'ok');
  assert.equal(clave('indice', 'python', 'p*m**1 + j'), 'ok');
  assert.equal(clave('escala', 'python', 'dot * d ** -0.5'), 'ok');
});

test('octales, 32 bits y enteros enormes se rechazan en vez de aproximarse', () => {
  for (const l of ['go', 'cpp', 'java']) for (const n of ['010-10', '08-8']) assert.equal(clave('indice', l, `p*m+j+${n}`), 'octal', `${l} ${n}`);
  assert.equal(clave('indice', 'rust', 'p*m+j+010-10'), 'ok');
  assert.equal(clave('indice', 'java', 'p*m+j+(int)(16777217f-16777216f)-1'), 'float32');
  assert.equal(clave('escala', 'cpp', 'dot / sqrt(1.0f*d)'), 'float32');
  assert.equal(clave('indice', 'java', 'p*m+j+2147483647-2147483647'), 'enteroGrande');
  assert.equal(clave('indice', 'python', 'p*m+j+10**17-10**17'), 'enteroGrande');
  assert.equal(compilar('1.5d + 2D', 'java', {}, 'float')({}), 3.5);
});

test('Go no convierte 1.5 a int; en Rust max ignora NaN', () => {
  assert.equal(clave('indice', 'go', 'p*m+j+int(0.5)'), 'truncada');
  assert.equal(clave('indice', 'go', 'p*m+j+int(2.0)-2'), 'ok');
  assert.equal(compilar('(x / x).max(2.0)', 'rust', { x: 'float' }, 'float')({ x: 0 }), 2);
});

test('cada error tiene su texto en ambos idiomas', () => {
  for (const x of Object.values(TEXTOS)) for (const k of ['octal', 'float32', 'enteroGrande', 'expNegativo', 'ceroJava', 'rangoJava', 'rangoPy', 'ceroPy', 'dominio', 'exceso']) assert.equal(typeof x.errores[k], 'function', k);
});
