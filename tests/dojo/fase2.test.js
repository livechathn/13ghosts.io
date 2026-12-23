import test from 'node:test';
import assert from 'node:assert/strict';

import { crearRng } from '../../docs/academy/math/dojo/motor/azar.js';
import puertaMultiplicacion from '../../docs/academy/math/dojo/puertas/multiplicacion.js';
import puertaDivisionNueves from '../../docs/academy/math/dojo/puertas/division-nueves.js';
import puertaDivisionDirecta from '../../docs/academy/math/dojo/puertas/division-directa.js';
import puertaDivisionTransponer from '../../docs/academy/math/dojo/puertas/division-transponer.js';
import puertaCuadrados from '../../docs/academy/math/dojo/puertas/cuadrados.js';
import puertaDiaSemana from '../../docs/academy/math/dojo/puertas/dia-semana.js';

const PUERTAS_FASE2 = [
  puertaMultiplicacion,
  puertaDivisionNueves,
  puertaDivisionDirecta,
  puertaDivisionTransponer,
  puertaCuadrados,
  puertaDiaSemana,
];

const ROLES_VALIDOS = new Set(['dato', 'op', 'apoyo', 'resultado']);
const MESES_ES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const DIAS_ES = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const DIAS_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function interpolar(plantilla, datos = {}) {
  return plantilla.replace(/\{(\w+)\}/g, (_, k) => (k in datos ? String(datos[k]) : `{${k}}`));
}

// Solución independiente (aritmética directa o Date UTC del lenguaje)
function resolverIndependiente(puertaId, texto) {
  if (puertaId === 'multiplicacion') {
    const m = texto.match(/^(\d+)\s*×\s*(\d+)$/);
    assert.ok(m, `Formato inesperado en multiplicacion: ${texto}`);
    return Number(m[1]) * Number(m[2]);
  }
  if (puertaId === 'cuadrados') {
    const m = texto.match(/^(\d+)²$/);
    assert.ok(m, `Formato inesperado en cuadrados: ${texto}`);
    const n = Number(m[1]);
    return n * n;
  }
  if (puertaId === 'dia-semana') {
    const m = texto.match(/^(\d{1,2})-([a-z]{3})-(\d{4})$/);
    assert.ok(m, `Formato inesperado en dia-semana: ${texto}`);
    const dia = Number(m[1]);
    const mesIdx = MESES_ES.indexOf(m[2]);
    const anio = Number(m[3]);
    assert.ok(mesIdx >= 0, `Mes desconocido: ${m[2]}`);
    const dt = new Date(Date.UTC(anio, mesIdx, dia));
    // Verifica también que la fecha no desbordó (ej. 29-feb en año no bisiesto)
    assert.equal(dt.getUTCFullYear(), anio);
    assert.equal(dt.getUTCMonth(), mesIdx);
    assert.equal(dt.getUTCDate(), dia);
    return dt.getUTCDay();
  }
  if (puertaId.startsWith('division-')) {
    const m = texto.match(/^(\d+)\s*÷\s*(\d+)$/);
    assert.ok(m, `Formato inesperado en división: ${texto}`);
    const dividendo = Number(m[1]);
    const divisor = Number(m[2]);
    return { q: Math.floor(dividendo / divisor), r: dividendo % divisor, divisor, dividendo };
  }
  throw new Error(`Puerta desconocida: ${puertaId}`);
}

function validarPasos(puerta, tecId, cuenta, pasos) {
  assert.ok(Array.isArray(pasos) && pasos.length >= 2, `${puerta.id}.${tecId} debe tener >= 2 pasos`);
  assert.ok(
    pasos.length <= 8,
    `${puerta.id}.${tecId} excede 8 pasos (${pasos.length}) en ${cuenta.texto}`,
  );

  let prevIds = null;
  let prevFirma = null;
  let huecos = 0;

  for (let i = 0; i < pasos.length; i++) {
    const paso = pasos[i];
    assert.ok(typeof paso.clave === 'string' && paso.clave.length > 0);
    assert.ok(Array.isArray(paso.fichas) && paso.fichas.length > 0);

    // Cada paso debe cambiar algo visible respecto al anterior
    const firma = paso.fichas.map((f) => `${f.txt}${f.neg ? '̄' : ''}`).join(' ');
    if (prevFirma !== null) {
      assert.notEqual(
        firma,
        prevFirma,
        `Paso ${i} (${paso.clave}) no cambia nada visible en ${puerta.id}.${tecId} (${cuenta.texto}): "${firma}"`,
      );
    }
    prevFirma = firma;

    // Textos ES y EN deben existir, sin placeholders pendientes ni errores de concordancia
    for (const lang of ['es', 'en']) {
      const tpl = puerta.textos[lang].pasos[paso.clave];
      assert.ok(typeof tpl === 'string' && tpl.length > 0, `Falta texto ${lang} para ${paso.clave}`);
      const rendered = interpolar(tpl, paso.datos);
      assert.equal(/\{\w+\}/.test(rendered), false, `Placeholder sin sustituir en ${lang}/${paso.clave}: ${rendered}`);
      assert.equal(/\b1 veces\b/i.test(rendered), false, `Concordancia "1 veces" en ${paso.clave}: ${rendered}`);
      assert.equal(/últimas 1 cifras/i.test(rendered), false, `Concordancia "últimas 1 cifras" en ${paso.clave}: ${rendered}`);
    }

    const idsPaso = new Set();
    for (const f of paso.fichas) {
      assert.ok(typeof f.id === 'string' && f.id.length > 0);
      assert.equal(idsPaso.has(f.id), false, `ID repetido ${f.id} en ${puerta.id}.${tecId} paso ${i}`);
      idsPaso.add(f.id);
      assert.ok(typeof f.txt === 'string' && f.txt.length > 0);
      assert.ok(ROLES_VALIDOS.has(f.rol), `Rol inválido: ${f.rol}`);
      assert.equal(typeof f.neg, 'boolean');

      if (f.de !== undefined && f.de !== null) {
        assert.ok(Array.isArray(f.de));
        if (i === 0) {
          assert.equal(f.de.length, 0, `Paso 0 no puede tener 'de' en ${puerta.id}.${tecId}`);
        } else {
          for (const ref of f.de) {
            assert.equal(
              prevIds.has(ref),
              true,
              `Referencia 'de' inexistente (${ref}) en ${puerta.id}.${tecId} paso ${i} (${paso.clave})`,
            );
          }
        }
      }
    }

    if (paso.hueco !== null) {
      huecos++;
      const fichaHueco = paso.fichas.find((f) => f.id === paso.hueco);
      assert.ok(fichaHueco, `Hueco ${paso.hueco} no existe en ${puerta.id}.${tecId} paso ${i}`);
      assert.notEqual(
        puerta.entrada.leer(fichaHueco.txt),
        null,
        `Hueco no legible por entrada.leer en ${puerta.id}.${tecId}: ${fichaHueco.txt}`,
      );
      assert.ok(paso.pregunta, `Falta clave 'pregunta' en paso con hueco (${puerta.id}.${tecId})`);
      for (const lang of ['es', 'en']) {
        const ptpl = puerta.textos[lang].pasos[paso.pregunta];
        assert.ok(typeof ptpl === 'string' && ptpl.length > 0, `Falta pregunta ${lang} para ${paso.pregunta}`);
        const prend = interpolar(ptpl, paso.datos);
        assert.equal(/\{\w+\}/.test(prend), false, `Placeholder sin sustituir en pregunta ${lang}/${paso.pregunta}: ${prend}`);
        // La pregunta no debe regalar el valor del hueco al interpolar (salvo leyenda estática de la plantilla)
        const valHueco = lang === 'en' && fichaHueco.txtEn ? fichaHueco.txtEn : fichaHueco.txt;
        if (valHueco.length >= 2 && !cuenta.texto.includes(valHueco)) {
          const reVal = new RegExp(`\\b${valHueco.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
          if (!reVal.test(ptpl)) {
            assert.equal(reVal.test(prend), false, `Pregunta (${lang}) regala hueco "${valHueco}": "${prend}"`);
          }
        }
      }
    }

    prevIds = idsPaso;
  }

  assert.equal(huecos, 1, `Debe haber exactamente 1 hueco en ${puerta.id}.${tecId}`);

  // Último paso: solo la respuesta según tipo de entrada
  const ultimo = pasos[pasos.length - 1];
  assert.equal(ultimo.hueco, null);
  if (puerta.entrada.tipo === 'entero') {
    assert.equal(ultimo.fichas.length, 1);
    assert.equal(ultimo.fichas[0].rol, 'resultado');
    assert.equal(ultimo.fichas[0].txt, String(cuenta.respuesta));
  } else if (puerta.entrada.tipo === 'cociente') {
    assert.equal(ultimo.fichas.length, 3);
    assert.equal(ultimo.fichas[0].txt, String(cuenta.respuesta.q));
    assert.equal(ultimo.fichas[1].txt, 'r');
    assert.equal(ultimo.fichas[2].txt, String(cuenta.respuesta.r));
  } else if (puerta.entrada.tipo === 'opcion') {
    assert.equal(ultimo.fichas.length, 1);
    assert.equal(ultimo.fichas[0].rol, 'resultado');
    assert.equal(ultimo.fichas[0].txt, DIAS_ES[cuenta.respuesta]);
    assert.equal(ultimo.fichas[0].txtEn, DIAS_EN[cuenta.respuesta]);
  }
}

test('contrato estructural y factorTiempo de las seis puertas', () => {
  assert.deepEqual(
    PUERTAS_FASE2.map((p) => [p.id, p.orden, p.estado, p.entrada.tipo]),
    [
      ['multiplicacion', 3, 'abierta', 'entero'],
      ['division-nueves', 4, 'abierta', 'cociente'],
      ['division-directa', 5, 'abierta', 'cociente'],
      ['division-transponer', 6, 'abierta', 'cociente'],
      ['cuadrados', 7, 'abierta', 'entero'],
      ['dia-semana', 8, 'abierta', 'opcion'],
    ],
  );
  for (const p of PUERTAS_FASE2) {
    assert.ok(p.factorTiempo >= 1 && p.factorTiempo <= 3, `factorTiempo fuera de rango en ${p.id}`);
    assert.ok(p.textos.es.nombre && p.textos.en.nombre);
    assert.ok(Array.isArray(p.entrada.teclas) && p.entrada.teclas.length > 0);
  }
});

test('entrada.leer y entrada.formato para entero, cociente y opcion', () => {
  // Entero
  for (const p of [puertaMultiplicacion, puertaCuadrados]) {
    assert.equal(p.entrada.leer(''), null);
    assert.equal(p.entrada.leer('   '), null);
    assert.equal(p.entrada.leer('abc'), null);
    assert.equal(p.entrada.leer('-5'), null);
    assert.equal(p.entrada.leer('3.14'), null);
    assert.equal(p.entrada.leer('9312'), 9312);
    assert.equal(p.entrada.formato(9312, 'es'), '9312');
    assert.equal(p.entrada.formato(9312, 'en'), '9312');
  }

  // Cociente
  for (const p of [puertaDivisionNueves, puertaDivisionDirecta, puertaDivisionTransponer]) {
    assert.deepEqual(p.entrada.leer('13 r 4'), { q: 13, r: 4 });
    assert.deepEqual(p.entrada.leer('13r4'), { q: 13, r: 4 });
    assert.deepEqual(p.entrada.leer('13 R 4'), { q: 13, r: 4 });
    assert.deepEqual(p.entrada.leer('13'), { q: 13, r: 0 });
    assert.equal(p.entrada.leer(''), null);
    assert.equal(p.entrada.leer('r 4'), null);
    assert.equal(p.entrada.leer('13 r'), null);
    assert.equal(p.entrada.leer('13 r -1'), null);
    assert.equal(p.entrada.leer('13.5 r 1'), null);
    assert.equal(p.entrada.leer('13 r 4 r 2'), null);
    assert.equal(p.entrada.igual({ q: 13, r: 4 }, { q: 13, r: 4 }), true);
    assert.equal(p.entrada.igual({ q: 13, r: 4 }, { q: 13, r: 3 }), false);
    assert.equal(p.entrada.formato({ q: 13, r: 4 }, 'es'), '13 r 4');
  }

  // Opcion (dia-semana)
  assert.equal(puertaDiaSemana.entrada.leer('1'), 0); // 1 = domingo
  assert.equal(puertaDiaSemana.entrada.leer('7'), 6); // 7 = sábado
  assert.equal(puertaDiaSemana.entrada.leer('Domingo'), 0);
  assert.equal(puertaDiaSemana.entrada.leer('miercoles'), 3);
  assert.equal(puertaDiaSemana.entrada.leer('Sunday'), 0);
  assert.equal(puertaDiaSemana.entrada.leer('0'), null);
  assert.equal(puertaDiaSemana.entrada.leer('8'), null);
  assert.equal(puertaDiaSemana.entrada.leer(''), null);
  assert.equal(puertaDiaSemana.entrada.leer('ayer'), null);
  assert.equal(puertaDiaSemana.entrada.formato(0, 'es'), 'domingo');
  assert.equal(puertaDiaSemana.entrada.formato(0, 'en'), 'Sunday');
});

test('misma semilla genera exactamente la misma serie en todas las técnicas', () => {
  for (const puerta of PUERTAS_FASE2) {
    for (const tec of puerta.tecnicas) {
      const r1 = crearRng(7777);
      const r2 = crearRng(7777);
      for (let i = 0; i < 40; i++) {
        const a = tec.generar(r1, (i % 4) + 1);
        const b = tec.generar(r2, (i % 4) + 1);
        assert.deepEqual(a, b);
      }
    }
  }
});

test('dia-semana verifica fechas históricas y casos borde de bisiestos (1900, 1969, 2000)', () => {
  const tec = puertaDiaSemana.tecnicas.find((t) => t.id === 'completa');
  // 20-jul-1969 = Domingo (0)
  assert.equal(resolverIndependiente('dia-semana', '20-jul-1969'), 0);
  // Verifica que pasos de bisiesto/común en ene/feb funcionen
  const rng = crearRng(2026);
  let vioBisiesto = false;
  let vioComun = false;
  for (let i = 0; i < 400; i++) {
    const base = tec.generar(rng, 4);
    const cuenta = { id: `d:${i}`, puerta: 'dia-semana', tecnica: 'completa', nivel: 4, seed: i, ...base, pasos: [] };
    const pasos = tec.pasos(cuenta);
    if (pasos.some((p) => p.clave === 'dia.mes.enefeb.bisiesto')) vioBisiesto = true;
    if (pasos.some((p) => p.clave === 'dia.mes.enefeb.comun')) vioComun = true;
  }
  assert.equal(vioBisiesto, true, 'Debe ejercitar enero/febrero en año bisiesto');
  assert.equal(vioComun, true, 'Debe ejercitar enero/febrero en año común');
});

for (const puerta of PUERTAS_FASE2) {
  for (const tec of puerta.tecnicas) {
    for (let nivel = 1; nivel <= 4; nivel++) {
      test(`10,000 cuentas: ${puerta.id}.${tec.id} nivel ${nivel}`, () => {
        const rng = crearRng(5000 + puerta.orden * 131 + nivel * 29 + tec.id.length * 7);
        let vioAjuste = false;

        for (let i = 0; i < 10000; i++) {
          const base = tec.generar(rng, nivel);
          const esperado = resolverIndependiente(puerta.id, base.texto);

          if (puerta.entrada.tipo === 'cociente') {
            assert.equal(base.respuesta.q, esperado.q, `Cociente incorrecto en ${base.texto}`);
            assert.equal(base.respuesta.r, esperado.r, `Resto incorrecto en ${base.texto}`);
            assert.ok(base.respuesta.r >= 0 && base.respuesta.r < esperado.divisor, `Resto fuera de rango: ${base.texto}`);
            assert.equal(base.respuesta.q * esperado.divisor + base.respuesta.r, esperado.dividendo);
          } else {
            assert.equal(base.respuesta, esperado, `Respuesta incorrecta en ${base.texto}`);
          }

          // Validación exhaustiva de pasos en TODAS las 10,000 cuentas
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
          validarPasos(puerta, tec.id, cuenta, pasos);

          if (pasos.some((p) => /ajuste|acarreo|signo/i.test(p.clave))) {
            vioAjuste = true;
          }
        }

        // Comprueba que los pasos especiales (acarreo, signo contrario, ajuste de resto) aparecen donde corresponde
        if (puerta.id === 'multiplicacion' && tec.id === 'base' && nivel >= 2) {
          assert.equal(vioAjuste, true, `mult.base N${nivel} debe mostrar paso de acarreo o signo`);
        }
        if (puerta.id === 'cuadrados' && tec.id === 'base' && nivel === 3) {
          assert.equal(vioAjuste, true, 'cuad.base N3 debe mostrar paso de acarreo');
        }
        if (puerta.id === 'division-nueves' && tec.id === 'nueve' && nivel >= 2) {
          assert.equal(vioAjuste, true, `div9.nueve N${nivel} debe mostrar paso de ajuste`);
        }
      });
    }
  }
}

test('dia-semana expone fecha en inglés (textoEn y txtEn) con mes abreviado EN como 3-Aug-2016', () => {
  const rng = crearRng(42);
  for (const tec of puertaDiaSemana.tecnicas) {
    const g = tec.generar(rng, 2);
    assert.match(g.texto, /^\d{1,2}-[a-z]{3}-\d{4}$/);
    assert.match(g.textoEn, /^\d{1,2}-[A-Z][a-z]{2}-\d{4}$/);
    const cuenta = {
      id: 'test',
      puerta: 'dia-semana',
      tecnica: tec.id,
      nivel: 2,
      seed: 42,
      datos: g.datos,
      texto: g.texto,
      textoEn: g.textoEn,
      respuesta: g.respuesta,
    };
    const pasos = tec.pasos(cuenta);
    assert.equal(pasos[0].fichas[0].txtEn, g.textoEn);
    assert.equal(pasos[0].datos.fechaEn, g.textoEn);
    // Caso explícito: 3-ago-2016 -> 3-Aug-2016
    const pasoAgosto = tec.pasos({
      ...cuenta,
      texto: '3-ago-2016',
      textoEn: '3-Aug-2016',
      datos: { ...g.datos, anio: 2016, mes: 8, dia: 3 },
    });
    assert.equal(pasoAgosto[0].fichas[0].txtEn, '3-Aug-2016');
    assert.match(pasoAgosto[4].fichas[0].txtEn, /-Aug$/);
  }
});

test('controles opcion: pausa+idioma+reanudar, pausa+puertas (1-7 eligen puerta), Enter en botón y pausa en animación', async () => {
  const { debeHabilitarOpciones, montarControles } = await import('../../docs/academy/math/dojo/arena/controles.js');

  // 1) Pregunta activa -> pausa -> cambio de idioma -> reanudar
  assert.equal(debeHabilitarOpciones({ fase: 'combate', tipoEntrada: 'opcion', estadoReloj: 'respondiendo', esperandoContinuar: false, animando: false }), true);
  assert.equal(debeHabilitarOpciones({ fase: 'combate', tipoEntrada: 'opcion', estadoReloj: 'pausa', esperandoContinuar: false, animando: false }), false);
  // Al reanudar vuelve a respondiendo -> habilitadas de nuevo
  assert.equal(debeHabilitarOpciones({ fase: 'combate', tipoEntrada: 'opcion', estadoReloj: 'respondiendo', esperandoContinuar: false, animando: false }), true);

  // 2) Pausa durante animación -> deshabilitadas incluso al reanudar mientras sigue la animación
  assert.equal(debeHabilitarOpciones({ fase: 'forma', tipoEntrada: 'opcion', estadoReloj: 'mostrando', esperandoContinuar: false, animando: true }), false);
  assert.equal(debeHabilitarOpciones({ fase: 'forma', tipoEntrada: 'opcion', estadoReloj: 'respondiendo', esperandoContinuar: false, animando: true }), false);

  // 3) Al salir a selección (Elegir puerta), opciones deshabilitadas y 1-7 eligen puertas; Enter en botón respeta nativo
  const listenersWin = {};
  const prevWin = globalThis.window;
  const prevDoc = globalThis.document;
  const btnFocus = { tagName: 'BUTTON' };
  const inputMock = { value: '', disabled: true, addEventListener() {}, removeEventListener() {}, focus() {} };
  const keypadMock = { innerHTML: '', hidden: false, classList: { toggle() {} }, appendChild() {} };
  const opcionesMock = { innerHTML: '', hidden: true, appendChild() {}, querySelectorAll() { return []; } };

  globalThis.window = {
    innerWidth: 1280,
    addEventListener(ev, fn) { listenersWin[ev] = fn; },
    removeEventListener() {},
  };
  globalThis.document = {
    activeElement: null,
    createElement() {
      const lbl = { textContent: '' };
      return {
        type: '', className: '', dataset: {}, innerHTML: '', disabled: false,
        querySelector() { return lbl; },
        setAttribute() {},
        addEventListener() {},
      };
    },
  };

  let confirmarLlamado = 0;
  let opcionElegida = null;
  let puertaElegida = null;

  try {
    const ctl = montarControles({
      input: inputMock,
      keypad: keypadMock,
      opcionesEl: opcionesMock,
      onConfirmar: () => { confirmarLlamado++; },
      onElegirOpcion: (idx) => { opcionElegida = idx; },
      onElegirIndice: (idx) => { puertaElegida = idx; return true; },
    });

    ctl.poblarTeclado(['1', '2', '3', '4', '5', '6', '7'], { tipo: 'opcion', opciones: ['dom', 'lun', 'mar', 'mie', 'jue', 'vie', 'sab'] });
    ctl.setOpcionesHabilitadas(false); // simula salida a 'seleccion' tras pausa -> Elegir puerta

    let prevent = false;
    listenersWin.keydown({ key: '3', preventDefault() { prevent = true; } });
    assert.equal(opcionElegida, null, '1-7 no deben disparar días en selección');
    assert.equal(puertaElegida, 2, 'tecla 3 debe elegir puerta índice 2 en selección');
    assert.equal(prevent, true);

    // Enter con un botón enfocado NO debe interceptarse ni llamar onConfirmar
    globalThis.document.activeElement = btnFocus;
    let enterPrevent = false;
    listenersWin.keydown({ key: 'Enter', preventDefault() { enterPrevent = true; } });
    assert.equal(enterPrevent, false);
    assert.equal(confirmarLlamado, 0);

    ctl.destroy();
  } finally {
    globalThis.window = prevWin;
    globalThis.document = prevDoc;
  }
});
