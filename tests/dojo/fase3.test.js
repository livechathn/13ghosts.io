import test from 'node:test';
import assert from 'node:assert/strict';
import { crearRng } from '../../docs/academy/math/dojo/motor/azar.js';

import puertaSuma from '../../docs/academy/math/dojo/puertas/suma.js';
import puertaResta from '../../docs/academy/math/dojo/puertas/resta.js';
import puertaMult from '../../docs/academy/math/dojo/puertas/multiplicacion.js';
import puertaDivDir from '../../docs/academy/math/dojo/puertas/division-directa.js';
import puertaDiv9 from '../../docs/academy/math/dojo/puertas/division-nueves.js';
import puertaDivTr from '../../docs/academy/math/dojo/puertas/division-transponer.js';
import puertaCuad from '../../docs/academy/math/dojo/puertas/cuadrados.js';
import puertaDia from '../../docs/academy/math/dojo/puertas/dia-semana.js';

const TODAS = [
  puertaSuma,
  puertaResta,
  puertaMult,
  puertaDiv9,
  puertaDivDir,
  puertaDivTr,
  puertaCuad,
  puertaDia,
];

function crearAzar(clave) {
  let h = 2166136261 >>> 0;
  const s = String(clave);
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return crearRng(h || 13);
}

function interpolar(tpl, datos) {
  return tpl.replace(/\{(\w+)\}/g, (_, k) => (datos && k in datos ? String(datos[k]) : `{${k}}`));
}

function firmaPaso(paso) {
  return paso.fichas
    .map((f) => `${f.id}:${f.txt}:${f.rol}:${f.neg ? 1 : 0}:${f.fila}:${f.col}:${f.grupo}`)
    .join('|');
}

function maxDigitosCuenta(puertaId, cuenta) {
  if (puertaId === 'dia-semana') {
    const nums = cuenta.texto.match(/\d+/g) || [];
    return nums.length ? Math.max(...nums.map((s) => s.length)) : 1;
  }
  const nums = cuenta.texto.match(/\d+/g) || [];
  assert.ok(nums.length > 0, `Sin números en texto: ${cuenta.texto}`);
  return Math.max(...nums.map((s) => s.length));
}

function verificarPasos(puerta, cuenta, pasos) {
  assert.ok(Array.isArray(pasos) && pasos.length >= 2 && pasos.length <= 8,
    `pasos.length inválido (${pasos?.length}) en ${puerta.id}: ${cuenta.texto}`);

  let huecos = 0;
  let prevIds = new Set();
  let prevFirma = null;

  for (let i = 0; i < pasos.length; i++) {
    const paso = pasos[i];
    const tplEs = puerta.textos.es.pasos[paso.clave];
    const tplEn = puerta.textos.en.pasos[paso.clave];
    assert.ok(tplEs, `Falta texto ES para ${paso.clave}`);
    assert.ok(tplEn, `Falta texto EN para ${paso.clave}`);
    const txtEs = interpolar(tplEs, paso.datos);
    const txtEn = interpolar(tplEn, paso.datos);
    assert.ok(!/[{}]/.test(txtEs), `Llave sin rellenar en ES (${paso.clave}): ${txtEs}`);
    assert.ok(!/[{}]/.test(txtEn), `Llave sin rellenar en EN (${paso.clave}): ${txtEn}`);

    const firma = firmaPaso(paso);
    if (prevFirma !== null) {
      assert.notEqual(firma, prevFirma, `Paso ${i} sin cambio visible en ${puerta.id}: ${cuenta.texto}`);
    }
    prevFirma = firma;

    const curIds = new Set();
    for (const f of paso.fichas) {
      assert.ok(f.id, `Ficha sin id en paso ${i}`);
      curIds.add(f.id);
      if (i > 0 && Array.isArray(f.de)) {
        for (const ref of f.de) {
          assert.ok(prevIds.has(ref), `Referencia de='${ref}' ausente en paso anterior (${puerta.id}, paso ${i}, ${cuenta.texto})`);
        }
      }
    }

    if (paso.hueco !== null && paso.hueco !== undefined) {
      huecos++;
      const fHueco = paso.fichas.find((f) => f.id === paso.hueco);
      assert.ok(fHueco, `Hueco '${paso.hueco}' no existe en fichas (${puerta.id}, ${cuenta.texto})`);
      assert.ok(paso.pregunta, `Falta pregunta para hueco en ${paso.clave}`);
      const pEs = interpolar(puerta.textos.es.pasos[paso.pregunta], paso.datos);
      const pEn = interpolar(puerta.textos.en.pasos[paso.pregunta], paso.datos);
      assert.ok(pEs && !/[{}]/.test(pEs), `Pregunta ES incompleta: ${pEs}`);
      assert.ok(pEn && !/[{}]/.test(pEn), `Pregunta EN incompleta: ${pEn}`);
    }
    prevIds = curIds;
  }

  assert.equal(huecos, 1, `Debe haber exactamente 1 hueco (hay ${huecos}) en ${puerta.id}: ${cuenta.texto}`);

  const ultimo = pasos[pasos.length - 1];
  const esperadoTxt = puerta.entrada.formato(cuenta.respuesta);
  if (puerta.entrada.tipo === 'cociente') {
    assert.equal(ultimo.fichas.length, 3, `Último paso cociente debe tener 3 fichas en ${puerta.id}: ${cuenta.texto}`);
    const actualTxt = `${ultimo.fichas[0].txt} ${ultimo.fichas[1].txt} ${ultimo.fichas[2].txt}`;
    assert.equal(actualTxt, esperadoTxt,
      `Último paso '${actualTxt}' != '${esperadoTxt}' en ${puerta.id}: ${cuenta.texto}`);
  } else {
    assert.equal(ultimo.fichas.length, 1, `Último paso debe tener 1 ficha en ${puerta.id}: ${cuenta.texto}`);
    assert.equal(ultimo.fichas[0].txt, esperadoTxt,
      `Último paso '${ultimo.fichas[0].txt}' != '${esperadoTxt}' en ${puerta.id}: ${cuenta.texto}`);
  }
}

function verificarDeterminismoNiveles1a4(puerta) {
  for (const tec of puerta.tecnicas) {
    for (let nivel = 1; nivel <= 4; nivel++) {
      const rng1 = crearAzar(`det-${puerta.id}-${tec.id}-${nivel}`);
      const rng2 = crearAzar(`det-${puerta.id}-${tec.id}-${nivel}`);
      for (let i = 0; i < 100; i++) {
        const c1 = tec.generar(rng1, nivel);
        const c2 = tec.generar(rng2, nivel, 3);
        assert.equal(c1.texto, c2.texto, `Niveles 1–4 deben ignorar escalon en ${puerta.id}.${tec.id} n${nivel}`);
        assert.deepEqual(c1.respuesta, c2.respuesta);
        assert.deepEqual(c1.datos, c2.datos);
      }
    }
  }
}

function verificarEscaleras(puerta, { esDivision = false } = {}) {
  assert.equal(puerta.escalera, undefined, `${puerta.id} debe exportar escaleras (no escalera)`);
  assert.ok(Array.isArray(puerta.escaleras), `${puerta.id} debe exportar escaleras`);
  assert.equal(puerta.escaleras.length, 5, `${puerta.id}.escaleras debe tener 5 rondas`);

  const tecnicasVistas = new Set();
  const aperturas = [];
  const cierres = [];

  for (let r = 0; r < 5; r++) {
    const ronda = puerta.escaleras[r];
    assert.ok(Array.isArray(ronda) && ronda.length === 8,
      `${puerta.id}.escaleras[${r}] debe tener 8 puestos`);

    let prevMinDig = 0;
    let prevMaxDig = 0;

    for (let p = 0; p < 8; p++) {
      const puesto = ronda[p];
      const tec = puerta.tecnicas.find((t) => t.id === puesto.tecnica);
      assert.ok(tec, `Técnica desconocida '${puesto.tecnica}' en ${puerta.id}.escaleras[${r}][${p}]`);
      tecnicasVistas.add(puesto.tecnica);

      if (r === 0) {
        assert.equal(puesto.nivel, 0, `${puerta.id}.escaleras[0][${p}] debe ser nivel 0`);
        assert.ok([1, 2, 3].includes(puesto.escalon), `escalon inválido en ${puerta.id}.escaleras[0][${p}]`);
      } else {
        assert.ok([1, 2, 3, 4].includes(puesto.nivel), `${puerta.id}.escaleras[${r}][${p}] debe ser nivel 1..4`);
      }

      const rng = crearAzar(`esc-${puerta.id}-r${r}-p${p}`);
      let minDig = Infinity;
      let maxDig = 0;
      let tuvoExacta = false;
      let tuvoResto = false;

      for (let i = 0; i < 200; i++) {
        const c = tec.generar(rng, puesto.nivel, puesto.escalon);
        if (r === 0) {
          assert.equal(c.escalon, puesto.escalon, `Cuenta sin escalon en ${puerta.id}.${puesto.tecnica}`);
        }
        const d = maxDigitosCuenta(puerta.id, c);
        if (d < minDig) minDig = d;
        if (d > maxDig) maxDig = d;
        if (esDivision) {
          if (c.respuesta.r === 0) tuvoExacta = true;
          else tuvoResto = true;
        }
      }

      assert.ok(minDig >= prevMinDig && maxDig >= prevMaxDig,
        `${puerta.id}.escaleras[${r}][${p}] (${puesto.tecnica} L${puesto.nivel} e${puesto.escalon}) baja dígitos: [${minDig},${maxDig}] < prev [${prevMinDig},${prevMaxDig}]`);
      prevMinDig = minDig;
      prevMaxDig = maxDig;

      if (esDivision && r === 0 && p === 0) {
        assert.ok(tuvoExacta && !tuvoResto,
          `${puerta.id}.escaleras[0][0] debe abrir solo con divisiones exactas (r === 0)`);
      }

      if (p === 0) aperturas.push({ minDig, maxDig, nivel: puesto.nivel });
      if (p === 7) cierres.push({ minDig, maxDig, nivel: puesto.nivel });
    }
  }

  for (let r = 1; r < 5; r++) {
    assert.ok(aperturas[r].minDig >= aperturas[r - 1].minDig && aperturas[r].nivel >= aperturas[r - 1].nivel,
      `${puerta.id}: apertura ronda ${r + 1} más fácil que ronda ${r}`);
    assert.ok(cierres[r].maxDig >= cierres[r - 1].maxDig && cierres[r].nivel >= cierres[r - 1].nivel,
      `${puerta.id}: cierre ronda ${r + 1} menos exigente que ronda ${r}`);
  }

  for (const tec of puerta.tecnicas) {
    assert.ok(tecnicasVistas.has(tec.id),
      `${puerta.id}: técnica '${tec.id}' nunca aparece en escaleras`);
  }
}

function solucionSuma(cuenta) {
  if (cuenta.datos.sumandos) {
    return cuenta.datos.sumandos.reduce((a, b) => a + b, 0);
  }
  return cuenta.datos.a + cuenta.datos.b;
}

test('todas las puertas: cada clave usada en pasos tiene texto ES/EN sin llaves sueltas (niveles 0–4)', () => {
  let clavesUsadas = 0;
  for (const puerta of TODAS) {
    const esKeys = Object.keys(puerta.textos.es.pasos);
    const enKeys = Object.keys(puerta.textos.en.pasos);
    assert.deepEqual(esKeys.sort(), enKeys.sort(), `Claves ES/EN distintas en ${puerta.id}`);
    for (const tec of puerta.tecnicas) {
      const combos = [
        ...(puerta.id === 'dia-semana' && tec.id === 'completa' ? [] : [[0, 1], [0, 2], [0, 3]]),
        [1, 1], [2, 1], [3, 1], [4, 1],
      ];
      for (const [nivel, esc] of combos) {
        const rng = crearAzar(`pasos-${puerta.id}-${tec.id}-${nivel}-${esc}`);
        for (let i = 0; i < 40; i++) {
          const c = tec.generar(rng, nivel, esc);
          const pasos = tec.pasos(c);
          for (const p of pasos) {
            clavesUsadas++;
            const tplEs = puerta.textos.es.pasos[p.clave];
            const tplEn = puerta.textos.en.pasos[p.clave];
            assert.ok(typeof tplEs === 'string' && tplEs.length > 0, `Falta ES ${p.clave}`);
            assert.ok(typeof tplEn === 'string' && tplEn.length > 0, `Falta EN ${p.clave}`);
            assert.ok(!/[{}]/.test(interpolar(tplEs, p.datos)), `Llave suelta ES en ${p.clave}`);
            assert.ok(!/[{}]/.test(interpolar(tplEn, p.datos)), `Llave suelta EN en ${p.clave}`);
            if (p.pregunta) {
              const pEs = puerta.textos.es.pasos[p.pregunta];
              const pEn = puerta.textos.en.pasos[p.pregunta];
              assert.ok(typeof pEs === 'string' && pEs.length > 0, `Falta pregunta ES ${p.pregunta}`);
              assert.ok(typeof pEn === 'string' && pEn.length > 0, `Falta pregunta EN ${p.pregunta}`);
              assert.ok(!/[{}]/.test(interpolar(pEs, p.datos)), `Llave suelta pregunta ES ${p.pregunta}`);
              assert.ok(!/[{}]/.test(interpolar(pEn, p.datos)), `Llave suelta pregunta EN ${p.pregunta}`);
            }
          }
        }
      }
    }
  }
  assert.ok(clavesUsadas > 10000);
});

test('suma: niveles 1–4 deterministas e ignoran escalon', () => {
  verificarDeterminismoNiveles1a4(puertaSuma);
});

test('suma: escaleras de 5 rondas × 8 puestos y primeraCuenta 7 + 3 + 5', () => {
  verificarEscaleras(puertaSuma);
  assert.ok(puertaSuma.primeraCuenta, 'suma debe exportar primeraCuenta');
  assert.equal(puertaSuma.primeraCuenta.texto, '7 + 3 + 5');
  assert.equal(puertaSuma.primeraCuenta.respuesta, 15);
  assert.deepEqual(puertaSuma.primeraCuenta.datos, { sumandos: [7, 3, 5], par: [0, 1] });
  const tecParejas = puertaSuma.tecnicas.find((t) => t.id === 'parejas');
  verificarPasos(puertaSuma, puertaSuma.primeraCuenta, tecParejas.pasos(puertaSuma.primeraCuenta));
});

for (const tecId of ['parejas', 'decena', 'izquierda']) {
  for (const esc of [1, 2, 3]) {
    test(`suma.${tecId} nivel 0 escalón ${esc}: 10,000 cuentas independientes y pasos`, () => {
      const tec = puertaSuma.tecnicas.find((t) => t.id === tecId);
      const rng = crearAzar(`f3-suma-${tecId}-e${esc}`);
      const vistas = new Set();
      for (let i = 0; i < 10000; i++) {
        const c = tec.generar(rng, 0, esc);
        assert.equal(c.escalon, esc);
        assert.equal(c.respuesta, solucionSuma(c));
        vistas.add(c.texto);
        if (i < 300) {
          verificarPasos(puertaSuma, c, tec.pasos(c));
        }
      }
      assert.ok(vistas.size >= 15, `Demasiado pocas cuentas distintas (${vistas.size}) en suma.${tecId} e${esc}`);
    });
  }
}

test('resta: niveles 1–4 deterministas e ignoran escalon', () => {
  verificarDeterminismoNiveles1a4(puertaResta);
});

test('resta: escaleras de 5 rondas × 8 puestos (ronda 1 abre con 10 − b, luego 30 − b, luego vinculum)', () => {
  verificarEscaleras(puertaResta);
  const r1 = puertaResta.escaleras[0];
  assert.equal(r1[0].tecnica, 'base');
  assert.equal(r1[1].tecnica, 'multiplo');
  assert.equal(r1[2].tecnica, 'vinculum');
  const rng = crearAzar('resta-r1-check');
  const c0 = puertaResta.tecnicas.find((t) => t.id === 'base').generar(rng, 0, 1);
  assert.equal(c0.datos.a, 10);
  const c1 = puertaResta.tecnicas.find((t) => t.id === 'multiplo').generar(rng, 0, 1);
  assert.equal(c1.datos.a % 10, 0);
  assert.ok(c1.datos.a >= 20 && c1.datos.a <= 90);
});

for (const tecId of ['base', 'multiplo', 'vinculum']) {
  for (const esc of [1, 2, 3]) {
    test(`resta.${tecId} nivel 0 escalón ${esc}: 10,000 cuentas independientes y pasos`, () => {
      const tec = puertaResta.tecnicas.find((t) => t.id === tecId);
      const rng = crearAzar(`f3-resta-${tecId}-e${esc}`);
      const vistas = new Set();
      for (let i = 0; i < 10000; i++) {
        const c = tec.generar(rng, 0, esc);
        assert.equal(c.escalon, esc);
        assert.equal(c.respuesta, c.datos.a - c.datos.b);
        vistas.add(c.texto);
        if (i < 300) {
          verificarPasos(puertaResta, c, tec.pasos(c));
        }
      }
      assert.ok(vistas.size >= 9, `Demasiado pocas cuentas distintas (${vistas.size}) en resta.${tecId} e${esc}`);
    });
  }
}

test('multiplicacion: niveles 1–4 deterministas e ignoran escalon', () => {
  verificarDeterminismoNiveles1a4(puertaMult);
});

test('multiplicacion: escaleras de 5 rondas × 8 puestos sin bajar dígitos', () => {
  verificarEscaleras(puertaMult);
});

for (const tecId of ['base', 'once', 'cruzada', 'complemento']) {
  for (const esc of [1, 2, 3]) {
    test(`multiplicacion.${tecId} nivel 0 escalón ${esc}: 10,000 cuentas independientes y pasos`, () => {
      const tec = puertaMult.tecnicas.find((t) => t.id === tecId);
      const rng = crearAzar(`f3-mult-${tecId}-e${esc}`);
      const vistas = new Set();
      for (let i = 0; i < 10000; i++) {
        const c = tec.generar(rng, 0, esc);
        assert.equal(c.escalon, esc);
        const esp = tecId === 'once' ? c.datos.n * 11 : c.datos.a * c.datos.b;
        assert.equal(c.respuesta, esp);
        vistas.add(c.texto);
        if (i < 300) {
          verificarPasos(puertaMult, c, tec.pasos(c));
        }
      }
      assert.ok(vistas.size >= 9, `Demasiado pocas cuentas distintas (${vistas.size}) en mult.${tecId} e${esc}`);
    });
  }
}

for (const puerta of [puertaDivDir, puertaDiv9, puertaDivTr]) {
  test(`${puerta.id}: niveles 1–4 deterministas e ignoran escalon`, () => {
    verificarDeterminismoNiveles1a4(puerta);
  });

  test(`${puerta.id}: escaleras de 5 rondas × 8 puestos sin bajar dígitos y abriendo con reparto exacto`, () => {
    verificarEscaleras(puerta, { esDivision: true });
  });

  for (const tec of puerta.tecnicas) {
    for (const esc of [1, 2, 3]) {
      test(`${puerta.id}.${tec.id} nivel 0 escalón ${esc}: 10,000 cuentas independientes y pasos`, () => {
        const rng = crearAzar(`f3-${puerta.id}-${tec.id}-e${esc}`);
        const vistas = new Set();
        for (let i = 0; i < 10000; i++) {
          const c = tec.generar(rng, 0, esc);
          assert.equal(c.escalon, esc);
          const { dividendo, divisor } = c.datos;
          assert.equal(c.respuesta.q, Math.floor(dividendo / divisor));
          assert.equal(c.respuesta.r, dividendo % divisor);
          assert.ok(c.respuesta.r >= 0 && c.respuesta.r < divisor);
          vistas.add(c.texto);
          if (i < 300) {
            verificarPasos(puerta, c, tec.pasos(c));
          }
        }
        assert.ok(vistas.size >= 8, `Demasiado pocas cuentas distintas (${vistas.size}) en ${puerta.id}.${tec.id} e${esc}`);
      });
    }
  }
}

test('cuadrados: niveles 1–4 deterministas e ignoran escalon', () => {
  verificarDeterminismoNiveles1a4(puertaCuad);
});

test('cuadrados: escaleras de 5 rondas × 8 puestos sin bajar dígitos', () => {
  verificarEscaleras(puertaCuad);
});

for (const tecId of ['cinco', 'base', 'duplex']) {
  for (const esc of [1, 2, 3]) {
    test(`cuadrados.${tecId} nivel 0 escalón ${esc}: 10,000 cuentas independientes y pasos`, () => {
      const tec = puertaCuad.tecnicas.find((t) => t.id === tecId);
      const rng = crearAzar(`f3-cuad-${tecId}-e${esc}`);
      const vistas = new Set();
      for (let i = 0; i < 10000; i++) {
        const c = tec.generar(rng, 0, esc);
        assert.equal(c.escalon, esc);
        assert.equal(c.respuesta, c.datos.n * c.datos.n);
        vistas.add(c.texto);
        if (i < 300) {
          verificarPasos(puertaCuad, c, tec.pasos(c));
        }
      }
      assert.ok(vistas.size >= 3, `Demasiado pocas cuentas distintas (${vistas.size}) en cuadrados.${tecId} e${esc}`);
    });
  }
}

test('dia-semana: niveles 1–4 deterministas e ignoran escalon', () => {
  verificarDeterminismoNiveles1a4(puertaDia);
});

test('dia-semana: escaleras de 5 rondas × 8 puestos (ronda 1 solo ancla, completa entra desde ronda 2)', () => {
  verificarEscaleras(puertaDia);
  assert.ok(puertaDia.escaleras[0].every((p) => p.tecnica === 'ancla'));
  assert.ok(puertaDia.escaleras[1].some((p) => p.tecnica === 'completa'));
});

for (const esc of [1, 2, 3]) {
  test(`dia-semana.ancla nivel 0 escalón ${esc}: 10,000 cuentas independientes y pasos`, () => {
    const tec = puertaDia.tecnicas.find((t) => t.id === 'ancla');
    const rng = crearAzar(`f3-dia-ancla-e${esc}`);
    const vistas = new Set();
    for (let i = 0; i < 10000; i++) {
      const c = tec.generar(rng, 0, esc);
      assert.equal(c.escalon, esc);
      const { d1, w1, d2, avance } = c.datos;
      assert.equal(avance, d2 - d1);
      assert.equal(c.respuesta, (w1 + (d2 - d1)) % 7);
      assert.ok(d2 <= 28, `d2 fuera de mes universal: ${d2}`);
      vistas.add(c.texto);
      if (i < 300) {
        verificarPasos(puertaDia, c, tec.pasos(c));
      }
    }
    assert.ok(vistas.size >= 50, `Demasiado pocas cuentas distintas (${vistas.size}) en dia-semana.ancla e${esc}`);
  });
}

test('dia-semana.ancla nivel 0: caso testigo «si el 1 es lunes, el 10 es miércoles» (9 días de avance) y ordinales EN', () => {
  const tec = puertaDia.tecnicas.find((t) => t.id === 'ancla');
  const cuenta = {
    datos: { tipo: 'salto', d1: 1, w1: 1, d2: 10, avance: 9, semanas: 1, saltoSem: 7, dAncla: 8, resto: 2, respuesta: 3 },
    texto: 'Si el 1 es lunes, ¿qué día es el 10?',
    textoEn: 'If the 1st is a Monday, what day is the 10th?',
    respuesta: 3,
    escalon: 2,
  };
  const pasos = tec.pasos(cuenta);
  verificarPasos(puertaDia, cuenta, pasos);
  assert.equal(pasos[1].datos.avance, 9);
  assert.equal(pasos[0].datos.d1Ord, '1st');
  assert.equal(pasos[0].datos.d2Ord, '10th');
  assert.equal(pasos[2].datos.dAnclaOrd, '8th');
  assert.equal(pasos[pasos.length - 1].fichas[0].txt, 'miércoles');

  // Comprobar ordinales generados (1st, 2nd, 3rd, 11th..13th, 21st..23rd, etc.)
  const rng = crearAzar('dia-ordinales-en');
  for (let i = 0; i < 200; i++) {
    const c = tec.generar(rng, 0, (i % 3) + 1);
    assert.match(c.textoEn, /^If the \d+(?:st|nd|rd|th) is a [A-Z][a-z]+, what day is the \d+(?:st|nd|rd|th)\?$/);
    assert.ok(!/\b(?:11st|12nd|13rd|1th|2th|3th|21th|22th|23th)\b/.test(c.textoEn), `Ordinal inválido: ${c.textoEn}`);
  }
});
