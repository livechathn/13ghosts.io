import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

import { crearRng } from '../../docs/dojo/comun/azar.js';
import { crearSonido } from '../../docs/dojo/comun/sonido.js';
import { FIN, pares, contar, probabilidades, generar } from '../../docs/dojo/code/motor/pares.js';
import { reto, parecido, comprobar } from '../../docs/dojo/code/motor/retos.js';
import { LENGUAJES, TRADUCCIONES, armar, formatearTabla, simular } from '../../docs/dojo/code/motor/traducciones.js';
import { TEXTOS, interpolar, formatearPremioReto4, textoPasoReto5, textoPremioReto5, notaLenguajeCodigo } from '../../docs/dojo/code/textos.js';
import { leerAvance, registrarAvance, puestoParaReanudar } from '../../docs/dojo/code/motor/avance.js';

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

test('toda función llamada de sonido y de vista en principal.js existe en comun/sonido.js, escena.js y simple.js', () => {
  const principalSrc = fs.readFileSync(path.resolve('docs/dojo/code/principal.js'), 'utf8');
  const escenaSrc = fs.readFileSync(path.resolve('docs/dojo/code/arena/escena.js'), 'utf8');
  const simpleSrc = fs.readFileSync(path.resolve('docs/dojo/code/arena/simple.js'), 'utf8');

  const sonidoObj = crearSonido();
  const llamadasSonido = new Set([...principalSrc.matchAll(/\bsonido\.([a-zA-Z0-9_]+)\s*\(/g)].map((m) => m[1]));
  assert.ok(llamadasSonido.size >= 4, 'principal.js debe usar el motor de sonido');
  for (const fn of llamadasSonido) {
    assert.equal(typeof sonidoObj[fn], 'function', `sonido.${fn} no existe en comun/sonido.js`);
  }

  const llamadasVista = new Set([...principalSrc.matchAll(/\bvista\.([a-zA-Z0-9_]+)\s*\(/g)].map((m) => m[1]));
  assert.ok(llamadasVista.size >= 5, 'principal.js debe usar la vista 3D/2D');
  for (const fn of llamadasVista) {
    assert.match(escenaSrc, new RegExp(`\\b${fn}\\b`), `vista.${fn} falta en escena.js`);
    assert.match(simpleSrc, new RegExp(`\\b${fn}\\b`), `vista.${fn} falta en simple.js`);
  }
});

test('recorrido completo de los 8 puestos (fallando primero y luego acertando con comprobar + sonido real + opciones barajadas)', () => {
  const sonidoObj = crearSonido();

  for (const lang of ['es', 'en']) {
    const rng = crearRng(77);
    let primeraPosicionNoSiempreCorrecta = false;

    for (let p = 1; p <= 8; p++) {
      const r = reto(p, rng, lang, 'go');
      assert.equal(r.puesto, p);

      // Barajar opciones con rng y verificar que no siempre cae primera en 3, 5, 7, 8
      if (r.datos?.opciones) {
        const barajadas = rng.mezclar(r.datos.opciones);
        assert.equal(barajadas.length, r.datos.opciones.length);
        if (barajadas[0] !== r.respuesta) primeraPosicionNoSiempreCorrecta = true;
      }

      // 1) Fallar en cada puesto: comprobar devuelve ok=false y sonido.tocarFallo no lanza
      let mala;
      if (r.tipo === 'tocar') mala = [0];
      else if (r.tipo === 'siguientes') mala = r.respuesta.map(() => 'z');
      else if (r.tipo === 'por_que_no_para') mala = 'muy_larga';
      else if (r.tipo === 'fila_fin') mala = { n: 0, [FIN]: 0 };
      else if (r.tipo === 'sortear_fin') mala = r.palabra[0];
      else if (r.tipo === 'tabla_completa') mala = {};
      else mala = r.datos.opciones.find((o) => o !== r.respuesta);

      const resMal = comprobar(r, mala);
      assert.equal(resMal.ok, false, `Puesto ${p} (${lang}) debió fallar con respuesta errónea`);
      assert.ok(resMal.donde, `Puesto ${p} (${lang}) debe señalar dónde falló`);
      assert.doesNotThrow(() => sonidoObj.tocarFallo());

      // Todos los pasos de error tienen texto ES/EN sin llaves sueltas
      for (const paso of r.pasos) {
        if (paso.clave === 'reto.5.parada') continue; // en reto 5 se resuelve con la tirada real del jugador
        const txt = interpolar(TEXTOS[lang].pasos[paso.clave], paso.datos);
        assert.ok(txt.length > 0 && !txt.includes('{'), `Clave sin resolver ${paso.clave} (${lang}): ${txt}`);
      }

      // parecido() devuelve otra palabra válida en el mismo puesto
      const par = parecido(r, rng);
      assert.equal(par.puesto, p);
      assert.notEqual(par.palabra, r.palabra);

      // 2) Acertar en cada puesto: comprobar devuelve ok=true y sonido.tocarCorte / tocarVictoria no lanzan
      const resBien = comprobar(r, r.respuesta);
      assert.equal(resBien.ok, true, `Puesto ${p} (${lang}) debió pasar con r.respuesta`);
      assert.doesNotThrow(() => (p >= 8 ? sonidoObj.tocarVictoria() : sonidoObj.tocarCorte(p)));
    }

    assert.ok(primeraPosicionNoSiempreCorrecta, `Opciones barajadas nunca movieron la correcta de posición 0 (${lang})`);
  }
});

test('traducciones V2 de Turing: foco 1-indexed válido, simular() detecta fallos y textos sin spoilers', () => {
  assert.deepEqual(LENGUAJES, ['python', 'go', 'rust', 'cpp']);
  for (const l of LENGUAJES) {
    const tr = TRADUCCIONES[l];
    assert.ok(tr.lineas.length <= 25);
    assert.ok(tr.foco && tr.foco.desde >= 1 && tr.foco.hasta <= tr.lineas.length && tr.foco.desde < tr.foco.hasta);
    if (tr.comentarioClave) {
      assert.ok(TEXTOS.es.notas[tr.comentarioClave] && TEXTOS.en.notas[tr.comentarioClave]);
    }
    const simOk = simular(l, {}, 'banana');
    assert.deepEqual(simOk.tabla, contar('banana', { fin: true }));

    for (const nivel of ['indice', 'linea', 'orden']) {
      const h = tr.huecos[nivel];
      for (const op of h.opciones) {
        if (op === h.correcta) continue;
        const simMal = simular(l, { [nivel]: op }, 'banana');
        const esFallo = Boolean(simMal.error) || formatearTabla(simMal.tabla) !== formatearTabla(contar('banana', { fin: true }));
        assert.ok(esFallo, `${l}.${nivel} opción errónea "${op}" no falló en simular("banana")`);
        const claveErr = h.explicaciones[op];
        assert.ok(TEXTOS.es.errCodigo[claveErr] && TEXTOS.en.errCodigo[claveErr]);
      }
      assert.ok(armar(l, { [nivel]: h.correcta }).includes(h.correcta));
    }
  }

  // Reto 2 no regala la respuesta y portada tiene la frase exacta
  assert.equal(/no tiene siguiente|has none/i.test(TEXTOS.es.enunciado[2]), false);
  assert.equal(/no tiene siguiente|has none/i.test(TEXTOS.en.enunciado[2]), false);
  assert.equal(TEXTOS.es.portadaTitulo, 'Enséñale una palabra a una máquina.');
  assert.equal(TEXTOS.en.portadaTitulo, 'Teach a word to a machine.');

  // parecido() en puestos 7 y 8 conserva tipo, lenguaje y nivel de hueco
  const rngPar = crearRng(2026);
  for (const lang of ['es', 'en']) {
    for (const l of ['go', 'rust', 'cpp']) {
      for (const nivel of ['linea', 'orden']) {
        const r8 = reto(8, rngPar, lang, l, { nivelHueco: nivel });
        const p8 = parecido(r8, rngPar);
        assert.equal(p8.puesto, 8);
        assert.equal(p8.tipo, r8.tipo);
        assert.equal(p8.lenguaje, l);
        assert.equal(p8.datos.hueco, nivel, `parecido() en puesto 8 cambió el hueco de ${nivel} a ${p8.datos.hueco}`);
        assert.notEqual(p8.palabra, r8.palabra);
      }
    }
  }

  // Errores de bolsa con singular y plural en ES y EN
  assert.equal(interpolar(TEXTOS.es.errorFaltaUno, { de: 'a', simbolo: 'FIN', n: 1 }), 'Falta 1 ficha FIN en la bolsa de «a».');
  assert.equal(interpolar(TEXTOS.es.errorSobraUno, { de: 'a', simbolo: '«n»', n: 1 }), 'Sobra 1 ficha «n» en la bolsa de «a».');
  assert.equal(interpolar(TEXTOS.en.errorFaltaVarios, { de: 'a', simbolo: '"n"', n: 2 }), 'Missing 2 "n" tokens in the "a" bag.');

  // Punto 1 (Sophie): premio del reto 4 sale de la fila real (probado con «cadena», distinto de banana)
  const filaCadena = contar('cadena', { fin: true }).a;
  assert.equal(formatearPremioReto4('a', filaCadena, 'es', FIN), 'Bolsa de «a» lista: 1 de «d» y 1 de FIN.');
  assert.equal(formatearPremioReto4('a', filaCadena, 'en', FIN), 'Bag for "a" ready: 1 of "d" and 1 of END.');

  // Punto 2 (Sophie): reto 6 aclara que solo la última letra añade FIN
  assert.match(TEXTOS.es.enunciado[6], /Solo la última letra añade FIN/);
  assert.match(TEXTOS.en.enunciado[6], /Only the last letter adds END/);

  // Punto 3 (Sophie): reto 5 explica la tirada real (Salió FIN vs Cortamos tras 24 pasos vs sin tirada)
  assert.match(textoPasoReto5({ texto: 'casasa', paro: 'fin' }, 'es'), /Salió FIN.*casasa/);
  assert.match(textoPasoReto5({ texto: 'casasa', paro: 'fin' }, 'en'), /END came up.*casasa/);
  assert.match(textoPasoReto5({ texto: 'banananana', paro: 'tope' }, 'es'), /Cortamos tras 24 pasos/);
  assert.match(textoPasoReto5({ texto: 'banananana', paro: 'tope' }, 'en'), /Cut off after 24 steps/);
  assert.equal(textoPasoReto5(null, 'es').includes('banana'), false);
  assert.equal(textoPasoReto5(null, 'en').includes('banana'), false);
  const r5SinPreMuestra = reto(5, crearRng(1), 'es', 'go');
  assert.equal(r5SinPreMuestra.datos.muestra, undefined, 'Reto 5 no debe pre-sortear una muestra distinta antes de jugar');

  // Premio del reto 5 según genResultado real: paro 'fin', paro 'tope' (semilla 291) y sin tirada
  const genTope291 = generar(contar('banana', { fin: true }), 'b', crearRng(291), { tope: 24 });
  assert.equal(genTope291.paro, 'tope');
  assert.equal(textoPremioReto5({ texto: 'bana', paro: 'fin' }, 'es'), '¡Paró con FIN! Predecir es sortear lo contado.');
  assert.equal(textoPremioReto5({ texto: 'bana', paro: 'fin' }, 'en'), 'Stopped with END! Predicting is drawing from counts.');
  assert.equal(textoPremioReto5(genTope291, 'es'), '¡Correcto! FIN detiene el modelo. Esta vez llegamos al límite de 24 pasos.');
  assert.equal(textoPremioReto5(genTope291, 'en'), 'Correct! END stops the model. This time we reached the 24-step limit.');
  assert.equal(textoPremioReto5(null, 'es'), '¡Correcto! Cuando sale FIN, el modelo se detiene.');
  assert.equal(textoPremioReto5(null, 'en'), 'Correct! When END is drawn, the model stops.');

  // Nota de lenguaje en vista corta móvil vs programa completo vs escritorio (Go, Rust, C++ en ES y EN)
  for (const clave of ['trad.nota.go.slices', 'trad.nota.rust.propiedad', 'trad.nota.cpp.vector']) {
    assert.equal(notaLenguajeCodigo(clave, { lang: 'es', esMovil: true, programaCompleto: false }), '');
    assert.equal(
      notaLenguajeCodigo(clave, { lang: 'en', esMovil: true, programaCompleto: false }),
      'de = current, sig = next, tabla = counts',
    );
    assert.equal(notaLenguajeCodigo(clave, { lang: 'es', esMovil: true, programaCompleto: true }), TEXTOS.es.notas[clave]);
    assert.equal(notaLenguajeCodigo(clave, { lang: 'en', esMovil: true, programaCompleto: true }), TEXTOS.en.notas[clave]);
    assert.equal(notaLenguajeCodigo(clave, { lang: 'es', esMovil: false, programaCompleto: false }), TEXTOS.es.notas[clave]);
    assert.equal(notaLenguajeCodigo(clave, { lang: 'en', esMovil: false, programaCompleto: false }), TEXTOS.en.notas[clave]);
  }

  // Punto 4 (Sophie): avance.js tolera contadores corruptos, exige true booleano y respeta reinicio en 1
  const store = new Map();
  const prevWin = globalThis.window;
  globalThis.window = {
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k),
    },
  };
  try {
    store.set('dojo-code-avance', JSON.stringify({
      mejorPuesto: 6,
      puestoActual: 7,
      bananaCompletada: 'false',
      lenguajes: { go: { toString: 1 }, rust: -3, cpp: 2, python: 9 },
    }));
    const leido = leerAvance();
    assert.equal(leido.bananaCompletada, false, 'Cadena "false" no debe marcar completada');
    assert.deepEqual(leido.lenguajes, { cpp: 2 });
    assert.doesNotThrow(() => registrarAvance({ puesto: 7, lenguaje: 'go' }));
    assert.equal(leerAvance().lenguajes.go, 1);

    // Reiniciar a 1 con mejorPuesto 5 debe respetarse (no volver a ofrecer 6)
    store.set('dojo-code-avance', JSON.stringify({ mejorPuesto: 5, puestoActual: 1, bananaCompletada: false }));
    assert.equal(puestoParaReanudar(leerAvance()), 1);
    assert.equal(puestoParaReanudar({ mejorPuesto: 5, puestoActual: 1, bananaCompletada: false }), 1);
    // Migración sin puestoActual sí infiere mejorPuesto + 1
    store.set('dojo-code-avance', JSON.stringify({ mejorPuesto: 5, bananaCompletada: false }));
    assert.equal(puestoParaReanudar(leerAvance()), 6);
  } finally {
    globalThis.window = prevWin;
  }

  // Zonas de toque >= 44x44 y apilado visible de .code-hud/.code-main sobre #code-stage
  const css = fs.readFileSync(path.resolve('docs/dojo/code/code.css'), 'utf8');
  for (const sel of ['.code-hud', '.code-main']) {
    const idx = css.indexOf(`${sel} {`);
    assert.ok(idx >= 0, `Falta regla ${sel} en code.css`);
    const bloque = css.slice(idx, css.indexOf('}', idx));
    assert.match(bloque, /position:\s*relative/, `${sel} debe tener position: relative para quedar sobre #code-stage`);
    assert.match(bloque, /z-index:\s*[4-9]/, `${sel} debe tener z-index por encima de #code-stage`);
  }
  for (const sel of ['.chip-opt', '.bolsa-pill', '.codigo-opt-btn', '.ficha-soltar', '.lang-tab']) {
    const idx = css.indexOf(`${sel} {`);
    assert.ok(idx >= 0, `Falta regla ${sel} en code.css`);
    const bloque = css.slice(idx, css.indexOf('}', idx));
    assert.match(bloque, /min-width:\s*44px/, `${sel} debe tener min-width: 44px`);
    assert.match(bloque, /min-height:\s*44px/, `${sel} debe tener min-height: 44px`);
  }
});

test('integridad de /dojo/code/ y /dojo/comun/: sintaxis, imports, noindex, sin URLs externas y sin enlace en /dojo/', () => {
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
  for (const m of principal.matchAll(/getElementById\(['"]([^'"]+)['"]\)/g)) {
    assert.ok(html.includes(`id="${m[1]}"`), `Falta id="${m[1]}" en docs/dojo/code/index.html`);
  }

  const hub = fs.readFileSync(path.resolve('docs/dojo/index.html'), 'utf8');
  assert.equal(/\.\/code\/|\/dojo\/code\//i.test(hub), false, '/dojo/ no debe enlazar a /dojo/code/ todavía');
});
