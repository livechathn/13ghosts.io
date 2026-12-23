import test from 'node:test';
import assert from 'node:assert/strict';
import { crearRng } from '../../docs/academy/math/dojo/motor/azar.js';
import puertaSuma from '../../docs/academy/math/dojo/puertas/suma.js';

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
    assert.ok(puerta.textos.es.pasos[paso.clave], `Falta texto ES para ${paso.clave}`);
    assert.ok(puerta.textos.en.pasos[paso.clave], `Falta texto EN para ${paso.clave}`);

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
      assert.ok(pEs && !pEs.includes('{'), `Pregunta ES incompleta: ${pEs}`);
      assert.ok(pEn && !pEn.includes('{'), `Pregunta EN incompleta: ${pEn}`);
    }
    prevIds = curIds;
  }

  assert.equal(huecos, 1, `Debe haber exactamente 1 hueco (hay ${huecos}) en ${puerta.id}: ${cuenta.texto}`);

  const ultimo = pasos[pasos.length - 1];
  assert.equal(ultimo.fichas.length, 1, `Último paso debe tener 1 ficha en ${puerta.id}: ${cuenta.texto}`);
  const esperadoTxt = puerta.entrada.formato(cuenta.respuesta);
  assert.equal(ultimo.fichas[0].txt, esperadoTxt,
    `Último paso '${ultimo.fichas[0].txt}' != '${esperadoTxt}' en ${puerta.id}: ${cuenta.texto}`);
}

function verificarEscalera(puerta, { esDivision = false } = {}) {
  const escalera = Array.isArray(puerta.escaleras) ? puerta.escaleras[0] : puerta.escalera;
  assert.ok(Array.isArray(escalera), `${puerta.id} debe exportar escalera o escaleras`);
  assert.equal(escalera.length, 8, `${puerta.id} escalera debe tener 8 puestos`);

  let maxDigPrev = 0;

  for (let p = 0; p < escalera.length; p++) {
    const puesto = escalera[p];
    const tec = puerta.tecnicas.find((t) => t.id === puesto.tecnica);
    assert.ok(tec, `Técnica desconocida '${puesto.tecnica}' en ${puerta.id}.escalera[${p}]`);
    assert.equal(puesto.nivel, 0, `${puerta.id}.escalera[${p}] debe ser nivel 0`);
    assert.ok([1, 2, 3].includes(puesto.escalon), `escalon inválido en ${puerta.id}.escalera[${p}]`);

    const rng = crearAzar(`esc-${puerta.id}-${p}`);
    let minDig = Infinity;
    let maxDig = 0;
    let tuvoExacta = false;
    let tuvoResto = false;

    for (let i = 0; i < 200; i++) {
      const c = tec.generar(rng, puesto.nivel, puesto.escalon);
      assert.equal(c.escalon, puesto.escalon, `Cuenta sin escalon en ${puerta.id}.${puesto.tecnica}`);
      const d = maxDigitosCuenta(puerta.id, c);
      if (d < minDig) minDig = d;
      if (d > maxDig) maxDig = d;

      if (esDivision) {
        if (c.respuesta.r === 0) tuvoExacta = true;
        else tuvoResto = true;
      }
    }

    assert.ok(minDig >= maxDigPrev,
      `${puerta.id}.escalera[${p}] (${puesto.tecnica} e${puesto.escalon}) baja dígitos: min=${minDig} < prevMax=${maxDigPrev}`);
    maxDigPrev = maxDig;

    if (esDivision && p === 0) {
      assert.ok(tuvoExacta && !tuvoResto,
        `${puerta.id}.escalera[0] debe abrir solo con divisiones exactas (r === 0)`);
    }
  }
}

function solucionSuma(cuenta) {
  if (cuenta.datos.sumandos) {
    return cuenta.datos.sumandos.reduce((a, b) => a + b, 0);
  }
  return cuenta.datos.a + cuenta.datos.b;
}

test('suma: niveles 1–4 deterministas e ignoran escalon', () => {
  for (const tec of puertaSuma.tecnicas) {
    for (let nivel = 1; nivel <= 4; nivel++) {
      const rng1 = crearAzar(`n14-${tec.id}-${nivel}`);
      const rng2 = crearAzar(`n14-${tec.id}-${nivel}`);
      for (let i = 0; i < 100; i++) {
        const c1 = tec.generar(rng1, nivel);
        const c2 = tec.generar(rng2, nivel, 3);
        assert.equal(c1.texto, c2.texto);
        assert.deepEqual(c1.respuesta, c2.respuesta);
        assert.equal(c1.respuesta, solucionSuma(c1));
      }
    }
  }
});

test('suma: escalera de 8 puestos sin bajar dígitos', () => {
  verificarEscalera(puertaSuma);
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
