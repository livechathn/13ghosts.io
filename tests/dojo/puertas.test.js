import test from 'node:test';
import assert from 'node:assert/strict';

import { crearRng } from '../../docs/academy/math/dojo/motor/azar.js';
import { PUERTAS, puertaPorId, puertasAbiertas, puertasSelladas } from '../../docs/academy/math/dojo/motor/registro.js';
import puertaSuma from '../../docs/academy/math/dojo/puertas/suma.js';
import puertaResta from '../../docs/academy/math/dojo/puertas/resta.js';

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

test('registro expone 2 puertas abiertas y 6 selladas en orden 1..8', () => {
  assert.equal(PUERTAS.length, 8);
  assert.deepEqual(PUERTAS.map((p) => p.orden), [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.deepEqual(puertasAbiertas().map((p) => p.id), ['suma', 'resta']);
  assert.equal(puertasSelladas().length, 6);
  assert.equal(puertaPorId('suma'), puertaSuma);
  assert.equal(puertaPorId('resta'), puertaResta);
  assert.equal(puertaPorId('inexistente'), null);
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
  const ultimo = cuenta.pasos[cuenta.pasos.length - 1];
  assert.equal(ultimo.fichas.length, 1);
  assert.equal(ultimo.fichas[0].txt, '650');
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
