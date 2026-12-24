import test from 'node:test';
import assert from 'node:assert/strict';

import fs from 'node:fs';
import path from 'node:path';
import { crearRng } from '../../docs/dojo/math/motor/azar.js';
import { PUERTAS, SLUGS_PUERTA, slugDePuerta, fusionarPuertas, puertaPorId, puertasAbiertas, puertasSelladas, resolverPuertaParam } from '../../docs/dojo/math/motor/registro.js';
import { textoPregunta } from '../../docs/dojo/math/textos.js';
import puertaSuma from '../../docs/dojo/math/puertas/suma.js';
import puertaResta from '../../docs/dojo/math/puertas/resta.js';

const ROLES_VALIDOS = new Set(['dato', 'op', 'apoyo', 'resultado']);

function evaluarExpresion(texto) {
  const normal = texto.replace(/−/g, '-');
  if (normal.includes('+')) {
    return normal.split('+').reduce((acc, p) => acc + Number(p.trim()), 0);
  }
  if (normal.includes('-')) {
    const [a, b] = normal.split('-').map((p) => Number(p.trim()));
    return a - b;
  }
  throw new Error(`Expresión no reconocida: ${texto}`);
}

test('registro expone las 8 puertas abiertas en orden 1..8 (fase 2 completa)', () => {
  assert.equal(PUERTAS.length, 8);
  assert.deepEqual(PUERTAS.map((p) => p.orden), [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.deepEqual(
    puertasAbiertas().map((p) => p.id),
    ['suma', 'resta', 'multiplicacion', 'division-nueves', 'division-directa', 'division-transponer', 'cuadrados', 'dia-semana'],
  );
  assert.deepEqual(puertasSelladas(), []);
  assert.equal(puertaPorId('suma'), puertaSuma);
  assert.equal(puertaPorId('resta'), puertaResta);
  assert.equal(puertaPorId('inexistente'), null);
});

test('resolverPuertaParam mapea slugs en inglés e ids legados y las 8 páginas de compartir + redirecciones legadas cumplen contrato', () => {
  const ESPERADO = {
    suma: 'addition',
    resta: 'subtraction',
    multiplicacion: 'multiplication',
    'division-nueves': 'divide-by-9',
    'division-directa': 'direct-division',
    'division-transponer': 'adjust-groups',
    cuadrados: 'squares',
    'dia-semana': 'day-of-week',
  };
  assert.deepEqual(SLUGS_PUERTA, ESPERADO);

  for (const p of puertasAbiertas()) {
    const slug = slugDePuerta(p.id);
    assert.ok(slug, `Falta slug en inglés para ${p.id}`);
    assert.equal(resolverPuertaParam(slug), p.id);
    assert.equal(resolverPuertaParam(p.id), p.id);

    // Nueva página canónica en docs/dojo/math/<slug>/index.html
    const htmlPath = path.resolve('docs/dojo/math', slug, 'index.html');
    assert.ok(fs.existsSync(htmlPath), `Falta página de compartir: ${htmlPath}`);
    const html = fs.readFileSync(htmlPath, 'utf8');
    assert.match(html, /<meta\s+name="robots"\s+content="noindex,nofollow"/i);
    assert.match(html, new RegExp(`rel="canonical"\\s+href="https://13ghosts\\.io/dojo/math/${slug}/"`));
    assert.match(html, new RegExp(`property="og:url"\\s+content="https://13ghosts\\.io/dojo/math/${slug}/"`));
    assert.match(html, new RegExp(`property="og:image"\\s+content="https://13ghosts\\.io/assets/og/${p.id}\\.jpg"`));
    assert.match(html, /property="og:image:width"\s+content="1200"/);
    assert.match(html, /property="og:image:height"\s+content="630"/);
    assert.match(html, /name="twitter:card"\s+content="summary_large_image"/);
    assert.match(html, new RegExp(`href="\\.\\./\\?gate=${slug}"`));
    assert.match(html, /<noscript>/i);

    // Redirección legada en docs/academy/math/dojo/<id>/index.html
    const oldPath = path.resolve('docs/academy/math/dojo', p.id, 'index.html');
    assert.ok(fs.existsSync(oldPath), `Falta redirección legada: ${oldPath}`);
    const oldHtml = fs.readFileSync(oldPath, 'utf8');
    assert.match(oldHtml, /<meta\s+name="robots"\s+content="noindex,nofollow"/i);
    assert.match(oldHtml, new RegExp(`rel="canonical"\\s+href="https://13ghosts\\.io/dojo/math/${slug}/"`));
    assert.match(oldHtml, new RegExp(`href="\\.\\./\\.\\./\\.\\./\\.\\./dojo/math/${slug}/"`));
    assert.match(oldHtml, /<noscript>/i);
  }

  // Redirección legada raíz docs/academy/math/dojo/index.html
  const oldRoot = fs.readFileSync(path.resolve('docs/academy/math/dojo/index.html'), 'utf8');
  assert.match(oldRoot, /<meta\s+name="robots"\s+content="noindex,nofollow"/i);
  assert.match(oldRoot, /rel="canonical"\s+href="https:\/\/13ghosts\.io\/dojo\/math\/"/);
  assert.match(oldRoot, /href="\.\.\/\.\.\/\.\.\/dojo\/math\/"/);
  assert.match(oldRoot, /params\.set\("gate"/);

  for (const invalida of [null, undefined, '', '   ', 'inexistente', '../etc/passwd', '<script>']) {
    assert.equal(resolverPuertaParam(invalida), null);
  }
});

test('fusionarPuertas prioriza la puerta abierta sobre una sellada con el mismo id', () => {
  const sellada = { id: 'cuadrados', orden: 7, estado: 'sellada' };
  const abierta = { id: 'cuadrados', orden: 7, estado: 'abierta' };
  const res = fusionarPuertas([sellada, abierta]);
  assert.equal(res.length, 1);
  assert.equal(res[0].estado, 'abierta');
  const resInv = fusionarPuertas([abierta, sellada]);
  assert.equal(resInv.length, 1);
  assert.equal(resInv[0].estado, 'abierta');
});

test('textos de resta diferencian sustraendo con y sin cero final, y vinculum pregunta cuánto falta', () => {
  assert.equal(/ceros finales/i.test(puertaResta.textos.es.tecnicas.base.regla), false);
  assert.match(puertaResta.textos.es.tecnicas.base.reglaCeros, /ceros finales/i);
  assert.equal(/trailing zeros/i.test(puertaResta.textos.en.tecnicas.base.regla), false);
  assert.match(puertaResta.textos.en.tecnicas.base.reglaCeros, /trailing zeros/i);
  assert.equal(/ceros finales/i.test(puertaResta.textos.es.pasos['resta.base.nueves']), false);
  assert.match(puertaResta.textos.es.pasos['resta.base.nueves.ceros'], /ceros finales/i);
  assert.equal(/ceros finales/i.test(puertaResta.textos.es.pasos['resta.multiplo.nueves']), false);
  assert.match(puertaResta.textos.es.pasos['resta.multiplo.nueves.ceros'], /ceros finales/i);
  assert.match(puertaResta.textos.es.pasos['resta.vinculum.cifras'], /falta/i);
  assert.match(puertaResta.textos.en.pasos['resta.vinculum.cifras'], /short/i);
  assert.equal(puertaResta.textos.es.pasos['resta.vinculum.cifras.pregunta'], '{dbNeg} − {daNeg} = ?');
  assert.equal(puertaResta.textos.en.pasos['resta.vinculum.cifras.pregunta'], '{dbNeg} − {daNeg} = ?');

  // Verificar que pasosBase elige clave .ceros SOLO si b termina en 0
  const tecBase = puertaResta.tecnicas.find((t) => t.id === 'base');
  const pSinCero = tecBase.pasos({ datos: { a: 1000, b: 357, exp: 3 }, respuesta: 643 });
  const pConCero = tecBase.pasos({ datos: { a: 1000, b: 350, exp: 3 }, respuesta: 650 });
  assert.equal(pSinCero[1].clave, 'resta.base.nueves');
  assert.equal(pConCero[1].clave, 'resta.base.nueves.ceros');
});

test('entrada.leer rechaza vacías, letras, negativos y decimales', () => {
  for (const puerta of [puertaSuma, puertaResta]) {
    assert.equal(puerta.entrada.leer(''), null);
    assert.equal(puerta.entrada.leer('   '), null);
    assert.equal(puerta.entrada.leer('abc'), null);
    assert.equal(puerta.entrada.leer('-12'), null);
    assert.equal(puerta.entrada.leer('12.5'), null);
    assert.equal(puerta.entrada.leer('4 2'), 42);
    assert.equal(puerta.entrada.leer('0643'), 643);
  }
});

test('misma semilla genera exactamente la misma serie', () => {
  for (const puerta of [puertaSuma, puertaResta]) {
    for (const tec of puerta.tecnicas) {
      const r1 = crearRng(4242);
      const r2 = crearRng(4242);
      for (let i = 0; i < 50; i++) {
        const a = tec.generar(r1, (i % 4) + 1);
        const b = tec.generar(r2, (i % 4) + 1);
        assert.deepEqual(a, b);
      }
    }
  }
});

test('resta.base con ceros finales: 1000 − 350 = 650 aplica 10 al 5 y conserva el 0 final', () => {
  const tecBase = puertaResta.tecnicas.find((t) => t.id === 'base');
  const cuenta = {
    id: 'resta.base:test',
    puerta: 'resta',
    tecnica: 'base',
    nivel: 2,
    seed: 1,
    datos: { a: 1000, b: 350, exp: 3 },
    texto: '1000 − 350',
    respuesta: 650,
    pasos: [],
  };
  cuenta.pasos = tecBase.pasos(cuenta);
  const pasoNueves = cuenta.pasos[1];
  assert.deepEqual(pasoNueves.fichas.map((f) => f.txt), ['9−3', '10−5', '0']);
  // Cada resta suelta en la fila tiene grupo distinto
  const gruposBase = pasoNueves.fichas.map((f) => f.grupo);
  assert.equal(new Set(gruposBase).size, gruposBase.length);
  const ultimo = cuenta.pasos[cuenta.pasos.length - 1];
  assert.equal(ultimo.fichas.length, 1);
  assert.equal(ultimo.fichas[0].txt, '650');
});

test('resta.multiplo incluye paso intermedio 9−d / 10−d con grupos distintos por resta suelta', () => {
  const tecMult = puertaResta.tecnicas.find((t) => t.id === 'multiplo');
  const cuenta = {
    id: 'resta.multiplo:test',
    puerta: 'resta',
    tecnica: 'multiplo',
    nivel: 2,
    seed: 1,
    datos: { a: 4000, b: 357, k: 4, exp: 3, prefijo: 3, complemento: 643 },
    texto: '4000 − 357',
    respuesta: 3643,
    pasos: [],
  };
  cuenta.pasos = tecMult.pasos(cuenta);
  const pasoNueves = cuenta.pasos.find((p) => p.clave === 'resta.multiplo.nueves');
  assert.ok(pasoNueves, 'Falta paso intermedio resta.multiplo.nueves');
  const restas = pasoNueves.fichas.filter((f) => f.id.startsWith('m'));
  assert.deepEqual(restas.map((f) => f.txt), ['9−3', '9−5', '10−7']);
  assert.equal(new Set(restas.map((f) => f.grupo)).size, restas.length);
});

test('resta.vinculum.resolver no niega dos veces (neg:false en p_neg)', () => {
  const tecVinc = puertaResta.tecnicas.find((t) => t.id === 'vinculum');
  const rng = crearRng(2026);
  for (let i = 0; i < 100; i++) {
    const base = tecVinc.generar(rng, (i % 4) + 1);
    const cuenta = { id: `v:${i}`, puerta: 'resta', tecnica: 'vinculum', nivel: (i % 4) + 1, seed: i, ...base, pasos: [] };
    const pasos = tecVinc.pasos(cuenta);
    const pasoResolver = pasos.find((p) => p.clave === 'resta.vinculum.resolver');
    assert.ok(pasoResolver);
    assert.equal(pasoResolver.fichas.some((f) => f.neg === true), false, `Doble negación en ${base.texto}`);
  }
});

test('pasos con hueco tienen frase pregunta que no regala la respuesta', () => {
  for (const puerta of [puertaSuma, puertaResta]) {
    for (const tec of puerta.tecnicas) {
      const rng = crearRng(909 + tec.id.length);
      for (let i = 0; i < 60; i++) {
        const base = tec.generar(rng, (i % 4) + 1);
        const cuenta = { id: `${puerta.id}.${tec.id}:${i}`, puerta: puerta.id, tecnica: tec.id, nivel: (i % 4) + 1, seed: i, ...base, pasos: [] };
        const pasos = tec.pasos(cuenta);
        const pasoHueco = pasos.find((p) => p.hueco !== null);
        assert.ok(pasoHueco && pasoHueco.pregunta, `Falta pregunta en ${puerta.id}.${tec.id}`);
        const fichaHueco = pasoHueco.fichas.find((f) => f.id === pasoHueco.hueco);
        const valorStr = fichaHueco.txt;
        const numerosEnCuenta = new Set(base.texto.match(/\d+/g) || []);
        for (const lang of ['es', 'en']) {
          const frase = textoPregunta(puerta, lang, pasoHueco);
          assert.ok(frase.length > 0, `Pregunta vacía en ${lang} para ${pasoHueco.pregunta}`);
          if (!numerosEnCuenta.has(valorStr) && valorStr.length >= 2) {
            const reVal = new RegExp(`\\b${valorStr}\\b`);
            assert.equal(reVal.test(frase), false, `La pregunta (${lang}) regala el hueco "${valorStr}": "${frase}"`);
          }
        }
      }
    }
  }
});

for (const puerta of [puertaSuma, puertaResta]) {
  for (const tec of puerta.tecnicas) {
    for (let nivel = 1; nivel <= 4; nivel++) {
      test(`10,000 cuentas: ${puerta.id}.${tec.id} nivel ${nivel}`, () => {
        const rng = crearRng(1000 + puerta.orden * 100 + nivel * 13 + tec.id.length);
        let cerosFinalesVistos = 0;

        for (let i = 0; i < 10000; i++) {
          const base = tec.generar(rng, nivel);
          assert.equal(Number.isSafeInteger(base.respuesta), true);
          assert.ok(base.respuesta > 0, `Respuesta debe ser > 0: ${base.texto} = ${base.respuesta}`);
          assert.equal(evaluarExpresion(base.texto), base.respuesta, `Aritmética exacta falló en ${base.texto}`);

          // Verificaciones específicas de cada técnica
          if (puerta.id === 'suma' && tec.id === 'parejas') {
            const [iA, iB] = base.datos.par;
            const uA = base.datos.sumandos[iA] % 10;
            const uB = base.datos.sumandos[iB] % 10;
            assert.equal(uA + uB, 10, `Pareja no suma 10 en unidades: ${base.texto}`);
          }
          if (puerta.id === 'resta' && tec.id === 'base') {
            if (nivel === 1) {
              assert.notEqual(base.datos.b % 10, 0, `Nivel 1 no debe tener ceros finales: ${base.texto}`);
            } else if (base.datos.b % 10 === 0) {
              cerosFinalesVistos++;
            }
          }

          // Validar pasos completos en muestra amplia (todos los primeros 500 + 1 de cada 20 = 975 por nivel)
          if (i < 500 || i % 20 === 0) {
            const cuenta = {
              id: `${puerta.id}.${tec.id}:${i}`,
              puerta: puerta.id,
              tecnica: tec.id,
              nivel,
              seed: i,
              datos: base.datos,
              texto: base.texto,
              respuesta: base.respuesta,
              pasos: [],
            };
            const pasos = tec.pasos(cuenta);
            assert.ok(pasos.length >= 2, 'Debe haber al menos 2 pasos');

            let huecos = 0;
            let tieneNeg = false;
            for (const paso of pasos) {
              assert.ok(typeof paso.clave === 'string' && paso.clave.length > 0);
              assert.ok(Array.isArray(paso.fichas) && paso.fichas.length > 0);
              for (const f of paso.fichas) {
                assert.ok(typeof f.id === 'string' && f.id.length > 0);
                assert.ok(typeof f.txt === 'string' && f.txt.length > 0);
                assert.ok(ROLES_VALIDOS.has(f.rol), `Rol inválido: ${f.rol}`);
                assert.equal(typeof f.neg, 'boolean');
                if (f.neg) tieneNeg = true;
              }
              if (paso.hueco !== null) {
                huecos++;
                const fichaHueco = paso.fichas.find((f) => f.id === paso.hueco);
                assert.ok(fichaHueco, `Hueco ${paso.hueco} no existe en fichas`);
                assert.notEqual(puerta.entrada.leer(fichaHueco.txt), null, `Hueco no es entero legible: ${fichaHueco.txt}`);
              }
            }
            assert.equal(huecos, 1, `Debe haber exactamente 1 hueco en Forma (${puerta.id}.${tec.id})`);

            if (puerta.id === 'resta' && tec.id === 'vinculum') {
              assert.equal(tieneNeg, true, `Vinculum debe tener al menos una cifra con barra (neg:true): ${base.texto}`);
            }

            const ultimo = pasos[pasos.length - 1];
            assert.equal(ultimo.fichas.length, 1, 'Último paso debe contener solo la respuesta');
            assert.equal(ultimo.fichas[0].rol, 'resultado');
            assert.equal(ultimo.fichas[0].txt, String(base.respuesta));
            assert.equal(ultimo.hueco, null);
          }
        }

        if (puerta.id === 'resta' && tec.id === 'base' && nivel >= 2) {
          assert.ok(cerosFinalesVistos > 500, `Nivel ${nivel} de resta.base debe incluir casos con ceros finales`);
        }
      });
    }
  }
}
