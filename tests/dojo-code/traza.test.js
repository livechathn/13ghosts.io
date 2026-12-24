import test from 'node:test';
import assert from 'node:assert/strict';
import { NUCLEOS, porId, probar } from '../../docs/dojo/code/motor/nucleos.js';
import { OPS } from '../../docs/dojo/code/motor/modelo.js';
import { crearTraza, crearRecorrido, modeloDePrueba } from '../../docs/dojo/code/motor/traza.js';

const LANGS = ['go', 'rust', 'cpp'];
const final = (t, m) => { const v = [...t.matrices.find((x) => x.id === m).valores]; for (const p of t.pasos) for (const e of p.escribe) if (e.m === m) v[e.k] = e.valor; return v; };

test('las 24 trazas correctas son coherentes y marcan la línea del hueco', () => {
  for (const n of NUCLEOS) for (const l of LANGS) {
    const t = crearTraza(n.id, probar(n, l, n.solucion[l]).op, l);
    const lineas = n.codigo[l].split('\n');
    assert.ok(t.pasos.length >= 4 && t.pasos.length <= 25, n.id);
    assert.ok(lineas[t.pasos[0].linea].includes('«»'));
    for (const p of t.pasos) {
      assert.ok(p.bien && !p.error && p.texto && lineas[p.linea] !== undefined, `${n.id} ${l}`);
      for (const c of [...p.lee, ...p.escribe]) { const m = t.matrices.find((x) => x.id === c.m); assert.ok(m && c.k >= 0 && c.k < m.filas * m.cols, `${n.id}.${c.m}[${c.k}]`); }
    }
    for (const m of t.matrices) assert.equal(m.valores.length, m.filas * m.cols);
  }
});

test('resultados finales conocidos', () => {
  const t = (id) => crearTraza(id, OPS[id], 'go');
  assert.deepEqual(final(t('indice'), 'c'), [4, 5, 10, 11]);
  assert.ok(Math.abs(final(t('peso'), 'p').reduce((a, b) => a + b) - 1) < 1e-12);
  assert.deepEqual(final(t('paso'), 'w'), [0, -1.5, 0.5, 3]);
  assert.equal(final(t('oculta'), 's').filter((v) => v === -Infinity).length, 10);
});

test('un error se ve: celda equivocada, índice fuera y fallo al ejecutar', () => {
  const con = (id, l, s) => crearTraza(id, probar(porId(id), l, s).op, l);
  const a = con('indice', 'go', 'j*k+p');
  assert.ok(a.pasos.some((p) => !p.bien) && a.pasos.some((p) => p.bien));
  assert.ok(con('indice', 'go', 'p*k+j').pasos.some((p) => p.lee.some((c) => c.fuera)));
  const r = con('oculta', 'rust', 'j - i > 0').pasos.at(-1);
  assert.equal(r.error.clave, 'desborde');
  assert.equal(con('oculta', 'go', 'j > i+1').pasos.filter((p) => !p.bien).length, 4);
});

test('el recorrido completo usa el modelo real y encadena etapas existentes', () => {
  const r = crearRecorrido(modeloDePrueba());
  const vistos = new Set();
  for (const e of r.etapas) { assert.ok(e.desde.every((d) => vistos.has(d)), e.id); assert.equal(e.valores.length, e.filas * e.cols); vistos.add(e.id); }
  assert.deepEqual(new Set(r.etapas.map((e) => e.nucleo).filter(Boolean)), new Set(NUCLEOS.map((n) => n.id).filter((x) => x !== 'paso')));
});
