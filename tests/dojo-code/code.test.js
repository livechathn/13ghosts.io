import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

import { crearRng } from '../../docs/dojo/comun/azar.js';
import { FIN, pares, contar, probabilidades, generar } from '../../docs/dojo/code/motor/pares.js';
import { reto, parecido, comprobar } from '../../docs/dojo/code/motor/retos.js';
import { LENGUAJES, TRADUCCIONES, armar, formatearTabla } from '../../docs/dojo/code/motor/traducciones.js';
import { TEXTOS, interpolar } from '../../docs/dojo/code/textos.js';

test('pares y contar: banana con y sin FIN mantiene orden de aparición y cuentas exactas', () => {
  const sinFin = contar('banana', { fin: false });
  assert.deepEqual(Object.keys(sinFin), ['b', 'a', 'n']);
  assert.deepEqual(sinFin, { b: { a: 1 }, a: { n: 2 }, n: { a: 2 } });

  const conFin = contar('banana', { fin: true });
  assert.deepEqual(Object.keys(conFin), ['b', 'a', 'n']);
  assert.deepEqual(conFin, { b: { a: 1 }, a: { n: 2, [FIN]: 1 }, n: { a: 2 } });

  assert.equal(pares('banana', { fin: false }).length, 5);
  assert.equal(pares('banana', { fin: true }).length, 6);

  const probs = probabilidades(conFin.a);
  assert.deepEqual(probs, [
    { a: 'n', n: 2, total: 3 },
    { a: FIN, n: 1, total: 3 },
  ]);
});

test('generar: sin FIN corta en tope=24; con FIN en 10,000 corridas para y aproxima 2/3 n y 1/3 FIN', () => {
  const sinFin = contar('banana', { fin: false });
  const rLoop = generar(sinFin, 'b', crearRng(42), { tope: 24 });
  assert.equal(rLoop.paro, 'tope');
  assert.equal(rLoop.pasos.length, 24);
  assert.match(rLoop.texto, /^bananana/);

  const conFin = contar('banana', { fin: true });
  const rng = crearRng(1337);
  let paradasFin = 0;
  let totalA = 0;
  let finDesdeA = 0;
  for (let i = 0; i < 10000; i++) {
    const res = generar(conFin, 'b', rng, { tope: 128 });
    if (res.paro === 'fin') paradasFin++;
    for (const p of res.pasos) {
      if (p.de === 'a') {
        totalA++;
        if (p.elegida === FIN) finDesdeA++;
      }
    }
  }
  assert.equal(paradasFin, 10000, 'Con FIN y tope amplio todas las corridas deben poder parar');
  const freqFin = finDesdeA / totalA;
  assert.ok(Math.abs(freqFin - 1 / 3) < 0.02, `Frecuencia de FIN (${freqFin}) lejos de 1/3`);
});

test('retos 1..8 (Turing) y comprobar/parecido cumplen contrato y todas las claves de pasos existen en ES/EN', () => {
  for (const lang of ['es', 'en']) {
    const rng = crearRng(99);
    const r1 = reto(1, rng, lang, 'go');
    assert.equal(r1.palabra, 'banana');
    assert.equal(comprobar(r1, [1, 3, 5]).ok, true);
    assert.equal(comprobar(r1, [1, 3]).ok, false);
    assert.deepEqual(comprobar(r1, [1, 3]).donde, { falta: [5], sobra: [] });

    const r2 = reto(2, rng, lang, 'go');
    assert.equal(comprobar(r2, ['n', 'n', null]).ok, true);
    assert.equal(comprobar(r2, ['n', 'n', 'n']).ok, false);

    const r3 = reto(3, rng, lang, 'go');
    assert.equal(comprobar(r3, 'sin_fin').ok, true);
    assert.equal(comprobar(r3, 'muy_larga').ok, false);

    const r4 = reto(4, rng, lang, 'go');
    assert.equal(comprobar(r4, { n: 2, [FIN]: 1 }).ok, true);
    assert.equal(comprobar(r4, { n: 2, [FIN]: 0 }).ok, false);

    const r5 = reto(5, rng, lang, 'go');
    assert.equal(comprobar(r5, FIN).ok, true);
    assert.equal(comprobar(r5, 'b').ok, false);

    const r6 = reto(6, rng, lang, 'go');
    assert.equal(comprobar(r6, r6.respuesta).ok, true);
    const p6 = parecido(r6, rng);
    assert.notEqual(p6.palabra, r6.palabra);
    assert.equal(p6.puesto, 6);

    for (const r of [r1, r2, r3, r4, r5, r6]) {
      for (const paso of r.pasos) {
        const txt = interpolar(TEXTOS[lang].pasos[paso.clave], paso.datos);
        assert.ok(txt.length > 0 && !txt.includes('{'), `Clave sin resolver ${paso.clave} (${lang}): ${txt}`);
      }
    }

    for (const puesto of [7, 8]) {
      for (const l of ['go', 'rust', 'cpp']) {
        const rc = reto(puesto, rng, lang, l);
        assert.equal(comprobar(rc, rc.respuesta).ok, true);
        assert.equal(comprobar(rc, 'otra').ok, false);
        for (const paso of rc.pasos) {
          const txt = interpolar(TEXTOS[lang].pasos[paso.clave], paso.datos);
          assert.ok(txt.length > 0 && !txt.includes('{'), `Clave sin resolver ${paso.clave} (${lang}): ${txt}`);
        }
      }
    }
  }
});

test('traducciones de Turing: <=25 líneas, todas las claves de error y notas existen en ES y EN, y armar/formatearTabla funcionan', () => {
  assert.deepEqual(LENGUAJES, ['python', 'go', 'rust', 'cpp']);
  for (const l of LENGUAJES) {
    const tr = TRADUCCIONES[l];
    assert.ok(tr.lineas.length <= 25, `${l} supera 25 líneas (${tr.lineas.length})`);
    if (tr.comentarioClave) {
      assert.ok(TEXTOS.es.notas[tr.comentarioClave] && TEXTOS.en.notas[tr.comentarioClave], `Falta nota ${tr.comentarioClave}`);
    }
    for (const nivel of ['indice', 'linea', 'orden']) {
      const h = tr.huecos[nivel];
      assert.ok(h.opciones.length >= 3 && h.opciones.length <= 4);
      assert.ok(h.opciones.includes(h.correcta));
      for (const op of h.opciones) {
        if (op === h.correcta) continue;
        const claveErr = h.explicaciones[op];
        assert.ok(claveErr, `Falta clave de explicación para ${l}.${nivel}: ${op}`);
        assert.ok(TEXTOS.es.errCodigo[claveErr] && TEXTOS.en.errCodigo[claveErr], `Falta texto ES/EN para ${claveErr}`);
      }
      const armado = armar(l, { [nivel]: h.correcta });
      assert.ok(armado.includes(h.correcta));
    }
  }
  assert.equal(formatearTabla(contar('banana', { fin: true })), 'b: a=1\na: n=2 FIN=1\nn: a=2\n');
});

test('integridad de /dojo/code/ y /dojo/comun/: sintaxis, imports, noindex, sin URLs externas, botón ES/EN y preparación V2 (foco + simular)', () => {
  const dirs = [path.resolve('docs/dojo/code'), path.resolve('docs/dojo/comun')];
  const importRe = /(?:from\s+['"](\.[^'"]+)['"]|import\(\s*['"](\.[^'"]+)['"]\s*\)|new\s+URL\(\s*['"](\.[^'"]+)['"]\s*,\s*import\.meta\.url\s*\))/g;

  for (const base of dirs) {
    const stack = [base];
    while (stack.length) {
      const dir = stack.pop();
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          stack.push(full);
          continue;
        }
        const txt = fs.readFileSync(full, 'utf8');
        const limpio = full.endsWith('.html') ? txt.replace(/https:\/\/13ghosts\.io\/[^\s"'<>]+/g, '') : txt;
        assert.equal(/https?:\/\//i.test(limpio), false, `URL externa prohibida en ${full}`);
        if (full.endsWith('.js')) {
          execFileSync(process.execPath, ['--check', full]);
          let m;
          while ((m = importRe.exec(txt)) !== null) {
            const rel = m[1] || m[2] || m[3];
            const dest = path.resolve(path.dirname(full), rel);
            assert.ok(fs.existsSync(dest), `Import roto en ${full}: ${rel}`);
          }
        }
      }
    }
  }

  const html = fs.readFileSync(path.resolve('docs/dojo/code/index.html'), 'utf8');
  const principal = fs.readFileSync(path.resolve('docs/dojo/code/principal.js'), 'utf8');
  assert.match(html, /<meta\s+name="robots"\s+content="noindex,nofollow"/i);
  assert.match(html, /data-dojo="code"/);
  assert.ok(principal.includes('tr.foco') && principal.includes('tradMod.simular'), 'principal.js debe soportar foco y simular de V2');
  for (const m of principal.matchAll(/getElementById\(['"]([^'"]+)['"]\)/g)) {
    assert.ok(html.includes(`id="${m[1]}"`), `Falta id="${m[1]}" en docs/dojo/code/index.html`);
  }

  // /dojo/index.html todavía NO debe enlazar a /dojo/code/ hasta que K la juegue
  const hub = fs.readFileSync(path.resolve('docs/dojo/index.html'), 'utf8');
  assert.equal(/\.\/code\/|\/dojo\/code\//i.test(hub), false, '/dojo/ no debe enlazar a /dojo/code/ todavía');
});
