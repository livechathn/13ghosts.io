import test from 'node:test';
import assert from 'node:assert/strict';

import {
  crearSesion,
  TOTAL_ACIERTOS_CALMA,
  GUIADAS_CALMA,
  MAX_VELAS,
} from '../../docs/academy/math/dojo/motor/sesion.js';
import {
  CLAVE_AVANCE,
  leerAvance,
  registrarAvance,
  borrarAvance,
  tieneAvance,
} from '../../docs/academy/math/dojo/motor/avance.js';
import { puertaPorId } from '../../docs/academy/math/dojo/motor/registro.js';

function crearRelojFalso(inicio = 1000) {
  let t = inicio;
  return {
    ahora: () => t,
    avanzar(ms) { t += ms; },
  };
}

/**
 * Escalera provisional SOLO para pruebas del motor (no toca docs/.../puertas/).
 * Registra cada llamada a generar(rng, nivel, escalon).
 */
function crearPuertaSumaProvisional({ pocasCombinaciones = false } = {}) {
  const sumaReal = puertaPorId('suma');
  const llamadas = [];

  function wrapTecnica(tecReal) {
    return {
      ...tecReal,
      generar(rng, nivel, escalon = 1) {
        llamadas.push({ tecnica: tecReal.id, nivel, escalon });
        if (nivel === 0) {
          if (pocasCombinaciones) {
            const par = rng.entero(0, 1) === 0 ? [6, 4, 2] : [8, 2, 3];
            return {
              datos: { sumandos: par, par: [0, 1] },
              texto: par.join(' + '),
              respuesta: par[0] + par[1] + par[2],
              escalon,
            };
          }
          if (tecReal.id === 'parejas') {
            const a = rng.entero(1, 9);
            const b = 10 - a;
            const c = escalon === 1 ? rng.entero(1, 9) : rng.entero(10, 29);
            return {
              datos: { sumandos: [a, b, c], par: [0, 1] },
              texto: `${a} + ${b} + ${c}`,
              respuesta: 10 + c,
              escalon,
            };
          }
          if (tecReal.id === 'decena') {
            const base = escalon <= 2 ? 0 : rng.entero(1, 5) * 10;
            const a = base + rng.entero(8, 9);
            const falta = 10 - (a % 10);
            const b = rng.entero(falta + 1, 9);
            return {
              datos: { a, b, falta, aRed: a + falta, bComp: b - falta },
              texto: `${a} + ${b}`,
              respuesta: a + b,
              escalon,
            };
          }
          const a = escalon <= 2 ? rng.entero(11, 35) : rng.entero(41, 65);
          const b = escalon <= 2 ? rng.entero(11, 24) : rng.entero(21, 34);
          return {
            datos: { a, b, aDec: Math.floor(a / 10) * 10, aUni: a % 10, bDec: Math.floor(b / 10) * 10, bUni: b % 10 },
            texto: `${a} + ${b}`,
            respuesta: a + b,
            escalon,
          };
        }
        return tecReal.generar(rng, nivel, escalon);
      },
    };
  }

  const ronda1 = [
    { tecnica: 'parejas', nivel: 0, escalon: 1 },
    { tecnica: 'parejas', nivel: 0, escalon: 1 },
    { tecnica: 'parejas', nivel: 0, escalon: 2 },
    { tecnica: 'decena', nivel: 0, escalon: 1 },
    { tecnica: 'decena', nivel: 0, escalon: 2 },
    { tecnica: 'izquierda', nivel: 0, escalon: 1 },
    { tecnica: 'izquierda', nivel: 0, escalon: 2 },
    { tecnica: 'izquierda', nivel: 0, escalon: 3 },
  ];

  // Nuevo contrato: 5 rondas de 8 puestos en `escaleras` + `primeraCuenta` en la puerta
  const escaleras = [
    ronda1,
    ronda1.map((p) => ({ tecnica: p.tecnica, nivel: 1, escalon: 1 })),
    ronda1.map((p) => ({ tecnica: p.tecnica, nivel: 2, escalon: 1 })),
    ronda1.map((p) => ({ tecnica: p.tecnica, nivel: 3, escalon: 1 })),
    ronda1.map((p) => ({ tecnica: p.tecnica, nivel: 4, escalon: 1 })),
  ];

  const puerta = {
    ...sumaReal,
    escaleras,
    primeraCuenta: {
      tecnica: 'parejas',
      nivel: 0,
      escalon: 1,
      datos: { sumandos: [7, 3, 5], par: [0, 1] },
      texto: '7 + 3 + 5',
      respuesta: 15,
    },
    tecnicas: sumaReal.tecnicas.map(wrapTecnica),
  };

  return { puerta, llamadas, ronda1 };
}

test('modo por defecto sigue siendo reloj; calma desactiva reloj, velas y Guardián', () => {
  const reloj = crearRelojFalso();
  const sDefault = crearSesion({ ahora: reloj.ahora, semilla: 5 });
  assert.equal(sDefault.obtenerEstado().modo, 'reloj');

  const { puerta } = crearPuertaSumaProvisional();
  const sCalma = crearSesion({
    ahora: reloj.ahora,
    semilla: 5,
    modo: 'calma',
    resolverPuerta: () => puerta,
  });

  let st = sCalma.jugar();
  assert.equal(st.modo, 'calma');
  assert.equal(st.fase, 'forma');
  assert.equal(st.usaReloj, false);
  assert.equal(st.restanteMs, null);
  assert.equal(st.totalPuestos, TOTAL_ACIERTOS_CALMA);

  // Primera cuenta fija de suma: 7 + 3 + 5, hueco en el 10
  assert.equal(st.cuenta.texto, '7 + 3 + 5');
  assert.equal(st.cuenta.respuesta, 15);
  assert.equal(st.huecoForma.valorEsperado, 10);

  // Avanzar mucho el reloj no dispara tiempo agotado
  sCalma.listoParaEscribir();
  reloj.avanzar(600000);
  assert.equal(sCalma.tick(), null);
});

test('calma exige 8 aciertos (2 guiados en 2 pasos: hueco y resultado final + 6 libres), sigue escaleras y falla reintenta en el mismo puesto', () => {
  const reloj = crearRelojFalso();
  const { puerta, llamadas, ronda1 } = crearPuertaSumaProvisional();
  const sesion = crearSesion({
    ahora: reloj.ahora,
    semilla: 42,
    modo: 'calma',
    resolverPuerta: () => puerta,
  });

  let st = sesion.jugar();
  const vistos = [];

  // 2 guiadas en Forma: primero hueco (ej. 10), luego resultado final (ej. 15)
  for (let i = 0; i < GUIADAS_CALMA; i++) {
    const st = sesion.obtenerEstado();
    assert.equal(st.fase, 'forma');
    assert.equal(st.puestoCombate, i + 1);
    assert.equal(st.etapaFormaCalma, 'hueco');
    assert.equal(st.respuestaEsperada, st.huecoForma.valorEsperado);
    vistos.push({ tecnica: st.cuenta.tecnica, nivel: st.cuenta.nivel, escalon: st.cuenta.escalon });

    const rHueco = sesion.responder(String(st.huecoForma.valorEsperado));
    assert.equal(rHueco.acierto, true);
    assert.equal(rHueco.pasoIntermedio, true);
    assert.equal(sesion.obtenerEstado().aciertosCalma, i, 'El hueco solo no cuenta el acierto aún');
    assert.equal(sesion.obtenerEstado().etapaFormaCalma, 'final');
    assert.equal(sesion.obtenerEstado().respuestaEsperada, st.cuenta.respuesta);

    const rFinal = sesion.responder(String(st.cuenta.respuesta));
    assert.equal(rFinal.acierto, true);
    assert.equal(rFinal.pasoIntermedio, false);
    assert.equal(sesion.obtenerEstado().aciertosCalma, i + 1);
    sesion.continuar();
  }

  // Puesto 3 (índice 2): entra a combate sin reloj, misma técnica -> cambioTecnica false
  st = sesion.obtenerEstado();
  assert.equal(st.fase, 'combate');
  assert.equal(st.puestoCombate, 3);
  assert.equal(st.usaReloj, false);
  assert.equal(st.restanteMs, null);
  assert.equal(st.cambioTecnica, false);

  // Fallar en puesto 3: NO consume velas, NO programa repaso, NO avanza aciertosCalma
  const textoFallado = st.cuenta.texto;
  const tecFallada = st.cuenta.tecnica;
  const nivelFallado = st.cuenta.nivel;
  const escalonFallado = st.cuenta.escalon;

  sesion.listoParaEscribir();
  reloj.avanzar(120000);
  assert.equal(sesion.tick(), null);

  const rFail = sesion.responder('999999');
  assert.equal(rFail.valida, true);
  assert.equal(rFail.acierto, false);
  assert.equal(rFail.motivo, 'incorrecta');
  assert.equal(sesion.obtenerEstado().velas, MAX_VELAS);
  assert.equal(sesion.obtenerEstado().colaRepasoPendiente, 0);
  assert.equal(sesion.obtenerEstado().aciertosCalma, 2);
  assert.equal(sesion.obtenerEstado().revisandoError, true);
  assert.equal(sesion.obtenerEstado().esperandoSiguientePaso, true);

  // En calma el error avanza paso a paso manualmente hasta esperandoParecida y luego entrega otra parecida
  while (sesion.obtenerEstado().revisandoError) {
    sesion.avanzarPasoError();
  }
  st = sesion.obtenerEstado();
  assert.equal(st.fase, 'combate');
  assert.equal(st.puestoCombate, 3);
  assert.equal(st.cuenta.tecnica, tecFallada);
  assert.equal(st.cuenta.nivel, nivelFallado);
  assert.equal(st.cuenta.escalon, escalonFallado);
  assert.notEqual(st.cuenta.texto, textoFallado);

  // Completar los 6 aciertos restantes (puestos 3..8) y comprobar cambioTecnica
  let vioCambioADecena = false;
  let vioCambioAIzquierda = false;
  for (let p = 3; p <= TOTAL_ACIERTOS_CALMA; p++) {
    st = sesion.obtenerEstado();
    assert.equal(st.fase, 'combate');
    assert.equal(st.puestoCombate, p);
    if (p === 4) vioCambioADecena = st.cambioTecnica;
    if (p === 6) vioCambioAIzquierda = st.cambioTecnica;
    vistos.push({ tecnica: st.cuenta.tecnica, nivel: st.cuenta.nivel, escalon: st.cuenta.escalon });
    const r = sesion.responder(String(st.cuenta.respuesta));
    assert.equal(r.acierto, true);
    sesion.continuar();
  }

  assert.equal(vioCambioADecena, true, 'Debe marcar cambioTecnica al pasar a suma.decena');
  assert.equal(vioCambioAIzquierda, true, 'Debe marcar cambioTecnica al pasar a suma.izquierda');

  // Cierra directo a fin sin Guardián
  st = sesion.obtenerEstado();
  assert.equal(st.fase, 'fin');
  assert.equal(st.resumenFinal.modo, 'calma');
  assert.equal(st.resumenFinal.rondaCalma, 1);
  assert.equal(st.resumenFinal.siguienteRondaCalma, 2);
  assert.equal(st.resumenFinal.siguienteNivelCalma, 1);
  assert.equal(st.resumenFinal.aciertos, 8);
  assert.equal(st.resumenFinal.comparacion, null);

  // Verificar escalera exacta en los 8 puestos completados
  assert.deepEqual(vistos, ronda1);
  // Verificar que generar recibió escalon como 3er argumento (ej. puesto 8 tiene escalon 3)
  assert.ok(llamadas.some((c) => c.tecnica === 'izquierda' && c.nivel === 0 && c.escalon === 3));
});

test('siguienteRondaCalma sube de nivel 0 -> 1 -> 2 -> 3 -> 4 todavía sin reloj y sin tocar nivelesPorPuerta', () => {
  const reloj = crearRelojFalso();
  const { puerta } = crearPuertaSumaProvisional();
  const sesion = crearSesion({
    ahora: reloj.ahora,
    semilla: 19,
    modo: 'calma',
    resolverPuerta: () => puerta,
  });

  // Ronda 1 (nivel 0) -> Seguir -> Ronda 2 (nivel 1) -> Ronda 3 (nivel 2) -> Ronda 4 (nivel 3) -> Ronda 5 (nivel 4)
  sesion.jugar();
  assert.equal(sesion.obtenerEstado().cuenta.nivel, 0);

  for (let rondaEsperada = 2; rondaEsperada <= 5; rondaEsperada++) {
    const st = sesion.siguienteRondaCalma();
    assert.equal(st.modo, 'calma');
    assert.equal(st.rondaCalma, rondaEsperada);
    assert.equal(st.usaReloj, false);
    assert.equal(st.cuenta.nivel, rondaEsperada - 1);
  }

  // Cambiar a reloj arranca en nivel 1 limpio (calma no contaminó nivelesPorPuerta)
  const stReloj = sesion.elegirPuerta('suma', { modo: 'reloj' });
  assert.equal(stReloj.modo, 'reloj');
  assert.equal(stReloj.niveles.parejas, 1);
  assert.equal(stReloj.niveles.decena, 1);
  assert.equal(stReloj.niveles.izquierda, 1);
});

test('con pocas combinaciones en nivel 0 evita repetir la última cuenta y no se cuelga', () => {
  const { puerta } = crearPuertaSumaProvisional({ pocasCombinaciones: true });
  const sesion = crearSesion({
    semilla: 77,
    modo: 'calma',
    resolverPuerta: () => puerta,
  });

  sesion.jugar();
  // Pasar 2 guiadas (hueco + final)
  for (let i = 0; i < GUIADAS_CALMA; i++) {
    const st = sesion.obtenerEstado();
    sesion.responder(String(st.huecoForma.valorEsperado));
    sesion.responder(String(st.cuenta.respuesta));
    sesion.continuar();
  }

  // Fallar 6 veces seguidas en puesto 3 (donde solo existen 2 cuentas posibles)
  let anterior = sesion.obtenerEstado().cuenta.texto;
  for (let i = 0; i < 6; i++) {
    sesion.responder('99999');
    while (sesion.obtenerEstado().revisandoError) sesion.avanzarPasoError();
    const st = sesion.obtenerEstado();
    assert.notEqual(st.cuenta.texto, anterior, 'No debe repetir la última cuenta al reintentar');
    anterior = st.cuenta.texto;
  }
});

test('avance: guarda en dojo-avance v1, sube ronda máxima, borra y tolera storage bloqueado o corrupto', () => {
  const mem = new Map();
  const fakeStorage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
    removeItem: (k) => mem.delete(k),
  };

  let av = leerAvance(fakeStorage);
  assert.equal(av.v, 1);
  assert.equal(tieneAvance(av), false);

  av = registrarAvance('suma', { modo: 'calma', ronda: 1 }, fakeStorage);
  assert.equal(av.puertas.suma.calma, 1);
  assert.equal(av.puertas.suma.reloj, false);
  assert.equal(tieneAvance(av), true);

  av = registrarAvance('suma', { modo: 'calma', ronda: 3 }, fakeStorage);
  assert.equal(av.puertas.suma.calma, 3);
  // No retrocede si repite ronda 1
  av = registrarAvance('suma', { modo: 'calma', ronda: 1 }, fakeStorage);
  assert.equal(av.puertas.suma.calma, 3);

  av = registrarAvance('suma', { modo: 'reloj' }, fakeStorage);
  assert.equal(av.puertas.suma.calma, 3);
  assert.equal(av.puertas.suma.reloj, true);

  assert.equal(borrarAvance(fakeStorage), true);
  assert.equal(tieneAvance(leerAvance(fakeStorage)), false);

  // JSON corrupto o versión vieja no rompe
  mem.set(CLAVE_AVANCE, '{corrupto');
  assert.equal(tieneAvance(leerAvance(fakeStorage)), false);
  mem.set(CLAVE_AVANCE, JSON.stringify({ v: 99, puertas: { suma: { calma: 2 } } }));
  assert.equal(tieneAvance(leerAvance(fakeStorage)), false);

  // Storage que lanza SecurityError no rompe
  const bloqueado = {
    getItem() { throw new Error('blocked'); },
    setItem() { throw new Error('blocked'); },
    removeItem() { throw new Error('blocked'); },
  };
  assert.equal(tieneAvance(leerAvance(bloqueado)), false);
  assert.equal(registrarAvance('suma', { modo: 'calma', ronda: 1 }, bloqueado).puertas.suma.calma, 1);
  assert.equal(borrarAvance(bloqueado), false);
});

test('textos de portada y calma no contienen amenazas, prisa ni mención de reloj', async () => {
  const { TEXTOS, PISTAS_TECNICA, PUERTAS_EXPLICACION, pistaTecnica } = await import('../../docs/academy/math/dojo/textos.js');
  const clavesCalma = [
    'portadaFrase',
    'aciertoCalma',
    'falloCalma',
    'pausaFraseCalma',
    'finTituloCalma',
    'finTituloCalmaMax',
    'finProximaRonda',
    'anuncioCuentaCalma',
    'anuncioHuecoCalma',
    'avanceNota',
    'avanceBloqueado',
    'borrarConfirmar',
  ];
  const prohibido = /\b(reloj|clock|timer|alcan[zc]|reach|tiempo agotado|time ran out|castigo|wrong)\b/i;
  for (const lang of ['es', 'en']) {
    for (const k of clavesCalma) {
      const txt = TEXTOS[lang][k];
      assert.equal(typeof txt, 'string', `Falta clave ${lang}.${k}`);
      assert.ok(txt.length > 0, `Clave vacía ${lang}.${k}`);
      assert.equal(prohibido.test(txt), false, `Tono impropio en ${lang}.${k}: "${txt}"`);
    }
    assert.equal(Object.keys(PUERTAS_EXPLICACION[lang]).length, 8);
    assert.equal(Object.keys(PISTAS_TECNICA[lang]).length, 21);
  }
  // 7·base nivel 4 usa 1000 en ES y 1,000 en EN
  assert.match(pistaTecnica('cuadrados', 'base', 'es', { nivel: 4 }), /1000/);
  assert.match(pistaTecnica('cuadrados', 'base', 'en', { nivel: 4 }), /1,000/);
  assert.match(pistaTecnica('cuadrados', 'base', 'es', { nivel: 2 }), /\b100\b/);
  // dia-semana nivel 0 usa pista de mismo mes
  assert.equal(
    pistaTecnica('dia-semana', 'ancla', 'es', { nivel: 0 }),
    PISTAS_TECNICA.es['dia-semana.mismo-mes'],
  );
  // Nombres de las 8 puertas coinciden con los textos de Sophie en ES y EN
  for (const id of Object.keys(PUERTAS_EXPLICACION.es)) {
    const p = puertaPorId(id);
    assert.equal(p.textos.es.nombre, PUERTAS_EXPLICACION.es[id].nombre, `Nombre ES distinto en ${id}`);
    assert.equal(p.textos.en.nombre, PUERTAS_EXPLICACION.en[id].nombre, `Nombre EN distinto en ${id}`);
  }
  // Todas las 21 pistas en ES y EN son suficientemente breves para caber en 2 líneas a 360px y no llevan ejemplos ajenos
  const ejemplosAjenos = /84\s*÷\s*21|105\s*÷\s*99|32²|Si el día 1 es lunes/i;
  for (const lang of ['es', 'en']) {
    for (const [k, txt] of Object.entries(PISTAS_TECNICA[lang])) {
      assert.ok(txt.length <= 85, `Pista demasiado larga para 2 líneas a 360px (${lang}.${k}: ${txt.length} chars): ${txt}`);
      assert.equal(ejemplosAjenos.test(txt), false, `Ejemplo ajeno en pista (${lang}.${k}): ${txt}`);
    }
  }
  // En bandera la pista lee directamente de divdir.band.pasoCifra (sin recalcular)
  const pDir = puertaPorId('division-directa');
  const tecBand = pDir.tecnicas.find((t) => t.id === 'bandera');

  function cuentaBanderaDesde(dividendo, divisor) {
    const principal = Math.floor(divisor / 10);
    const bandera = divisor % 10;
    const c = {
      datos: { dividendo, divisor, principal, bandera },
      texto: `${dividendo} ÷ ${divisor}`,
      respuesta: { q: Math.floor(dividendo / divisor), r: dividendo % divisor },
    };
    c.pasos = tecBand.pasos(c);
    return c;
  }

  // 82 ÷ 41 -> curVal = 8 < 40 (forma normal)
  const c82 = cuentaBanderaDesde(82, 41);
  assert.equal(
    pistaTecnica('division-directa', 'bandera', 'es', c82),
    'Empieza con 8 ÷ 4 y guarda el 1 de 41 para ajustar.',
  );
  assert.equal(
    pistaTecnica('division-directa', 'bandera', 'en', c82),
    'Start with 8 ÷ 4 and save the 1 in 41 for the next step.',
  );

  // 409 ÷ 41 -> curVal = 40 >= 40 (sin pasar de 9)
  const c409 = cuentaBanderaDesde(409, 41);
  assert.equal(
    pistaTecnica('division-directa', 'bandera', 'es', c409),
    '¿Cuántas veces cabe 4 en 40 sin pasar de 9? Guarda el 1.',
  );
  assert.equal(
    pistaTecnica('division-directa', 'bandera', 'en', c409),
    'How many times does 4 fit into 40, up to 9? Save the 1.',
  );

  // 3044 ÷ 34 -> curVal = 30 >= 30 (sin pasar de 9)
  const c3044 = cuentaBanderaDesde(3044, 34);
  assert.equal(
    pistaTecnica('division-directa', 'bandera', 'es', c3044),
    '¿Cuántas veces cabe 3 en 30 sin pasar de 9? Guarda el 4.',
  );
  assert.equal(
    pistaTecnica('division-directa', 'bandera', 'en', c3044),
    'How many times does 3 fit into 30, up to 9? Save the 4.',
  );

  // General: 80 semillas × 5 rondas en division-directa, cada pista de bandera coincide con divdir.band.pasoCifra en ES y EN
  const fmtDir = pDir.entrada.formato;
  for (let ronda = 1; ronda <= 5; ronda++) {
    for (let seed = 1; seed <= 80; seed++) {
      const s = crearSesion({ puertaId: 'division-directa', modo: 'calma', semilla: seed, semillaFija: true });
      s.jugar({ modo: 'calma', ronda });
      for (let p = 0; p < TOTAL_ACIERTOS_CALMA; p++) {
        const st = s.obtenerEstado();
        if (st.cuenta.tecnica === 'bandera') {
          const pasoCifra = st.cuenta.pasos.find((x) => x.clave === 'divdir.band.pasoCifra');
          assert.ok(pasoCifra?.datos, `Falta divdir.band.pasoCifra en ${st.cuenta.texto}`);
          const { curVal, principal, bandera } = pasoCifra.datos;
          const { divisor } = st.cuenta.datos;
          const pEs = pistaTecnica('division-directa', 'bandera', 'es', st.cuenta);
          const pEn = pistaTecnica('division-directa', 'bandera', 'en', st.cuenta);
          if (curVal >= 10 * principal) {
            assert.equal(pEs, `¿Cuántas veces cabe ${principal} en ${curVal} sin pasar de 9? Guarda el ${bandera}.`);
            assert.equal(pEn, `How many times does ${principal} fit into ${curVal}, up to 9? Save the ${bandera}.`);
          } else {
            assert.equal(pEs, `Empieza con ${curVal} ÷ ${principal} y guarda el ${bandera} de ${divisor} para ajustar.`);
            assert.equal(pEn, `Start with ${curVal} ÷ ${principal} and save the ${bandera} in ${divisor} for the next step.`);
          }
        }
        let resuelta = false;
        if (st.fase === 'forma' && st.etapaFormaCalma === 'hueco') {
          const r1 = s.responder(fmtDir(st.huecoForma.valorEsperado));
          if (!r1.pasoIntermedio) resuelta = true;
        }
        if (!resuelta) {
          s.responder(fmtDir(s.obtenerEstado().cuenta.respuesta));
        }
        s.continuar();
      }
    }
  }
});

test('partidaId sube en cada partida: dos puertas y dos rondas seguidas con los mismos 8 turnos guardan avance', () => {
  const mem = new Map();
  const fakeStorage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
    removeItem: (k) => mem.delete(k),
  };

  const sesion = crearSesion({ semilla: 31, modo: 'calma' });
  let finRegistradoPartida = -1;

  function jugarRondaSinFallos() {
    for (let i = 0; i < TOTAL_ACIERTOS_CALMA; i++) {
      const st = sesion.obtenerEstado();
      if (st.fase === 'forma' && st.etapaFormaCalma === 'hueco') {
        sesion.responder(String(st.huecoForma.valorEsperado));
      }
      const st2 = sesion.obtenerEstado();
      sesion.responder(String(st2.cuenta.respuesta));
      sesion.continuar();
    }
    const fin = sesion.obtenerEstado();
    assert.equal(fin.fase, 'fin');
    assert.equal(fin.turno, TOTAL_ACIERTOS_CALMA);
    if (finRegistradoPartida !== fin.partidaId) {
      finRegistradoPartida = fin.partidaId;
      registrarAvance(fin.puerta, { modo: fin.modo, ronda: fin.rondaCalma || 1 }, fakeStorage);
    }
    return fin;
  }

  // Puerta 1 (suma ronda 1)
  sesion.jugar({ modo: 'calma' });
  const fin1 = jugarRondaSinFallos();

  // Puerta 1 (suma ronda 2) con exactamente los mismos 8 turnos
  sesion.siguienteRondaCalma();
  const fin2 = jugarRondaSinFallos();

  // Puerta 2 (resta ronda 1) con exactamente los mismos 8 turnos
  sesion.elegirPuerta('resta', { modo: 'calma' });
  const fin3 = jugarRondaSinFallos();

  assert.equal(fin1.turno, 8);
  assert.equal(fin2.turno, 8);
  assert.equal(fin3.turno, 8);
  assert.ok(fin1.partidaId < fin2.partidaId && fin2.partidaId < fin3.partidaId);

  const av = leerAvance(fakeStorage);
  assert.equal(av.puertas.suma.calma, 2, 'Debe guardar la ronda 2 de suma');
  assert.equal(av.puertas.resta.calma, 1, 'Debe guardar la segunda puerta (resta)');
});

test('división con resto en calma: sin r con cociente correcto dice Vas bien; con otro número sin r conserva instrucción sin confirmar', () => {
  const sesion = crearSesion({ puertaId: 'division-nueves', semilla: 1, semillaFija: true, modo: 'calma' });
  sesion.jugar({ modo: 'calma', ronda: 1 });
  // Puesto 1 (guiada exacta)
  let st = sesion.obtenerEstado();
  const fmt = st.puertaObj.entrada.formato;
  const r1 = sesion.responder(fmt(st.huecoForma.valorEsperado));
  if (r1.pasoIntermedio) sesion.responder(fmt(st.cuenta.respuesta));
  sesion.continuar();

  // Puesto 2 (guiada con resto): avanzar el hueco y probar ambos casos sin `r`
  st = sesion.obtenerEstado();
  assert.equal(st.puestoCombate, 2);
  assert.ok(st.cuenta.respuesta.r > 0, `Esperaba resto > 0 en p2 (${st.cuenta.texto})`);
  const rHueco = sesion.responder(fmt(st.huecoForma.valorEsperado));
  if (rHueco.pasoIntermedio) {
    // Caso A: otro número sin r -> NO confirma nada (cocienteCorrecto: false)
    const otroNumero = String(st.cuenta.respuesta.q + 1);
    const rOtro = sesion.responder(otroNumero);
    assert.equal(rOtro.valida, false);
    assert.equal(rOtro.faltaResto, true);
    assert.equal(rOtro.cocienteCorrecto, false);
    assert.equal(sesion.obtenerEstado().revisandoError, false);

    // Caso B: cociente correcto sin r -> cocienteCorrecto: true («Vas bien…»)
    const soloCociente = String(st.cuenta.respuesta.q);
    const rParcial = sesion.responder(soloCociente);
    assert.equal(rParcial.valida, false);
    assert.equal(rParcial.faltaResto, true);
    assert.equal(rParcial.cocienteCorrecto, true);
    assert.equal(sesion.obtenerEstado().revisandoError, false, 'No debe contar como error');
    assert.equal(sesion.obtenerEstado().aciertosCalma, 1);

    // Ahora sí con `r` y resto completo -> acierta
    const rOk = sesion.responder(`${st.cuenta.respuesta.q} r ${st.cuenta.respuesta.r}`);
    assert.equal(rOk.acierto, true);
    assert.equal(sesion.obtenerEstado().aciertosCalma, 2);
  }
});

test('error en guiada con calma entra a revisión paso a paso manual y al final entrega una parecida en el mismo puesto', () => {
  const sesion = crearSesion({ puertaId: 'suma', semilla: 9, semillaFija: true, modo: 'calma' });
  sesion.jugar({ modo: 'calma', ronda: 1 });
  const inicial = sesion.obtenerEstado();
  assert.equal(inicial.fase, 'forma');
  assert.equal(inicial.puestoCombate, 1);

  const rFail = sesion.responder('999');
  assert.equal(rFail.acierto, false);
  let st = sesion.obtenerEstado();
  assert.equal(st.revisandoError, true);
  assert.equal(st.esperandoSiguientePaso, true);
  assert.equal(st.esperandoParecida, false);
  assert.equal(st.pasoErrorIdx, 0);

  let pasosVistos = 1;
  while (sesion.obtenerEstado().esperandoSiguientePaso) {
    sesion.avanzarPasoError();
    pasosVistos++;
  }
  st = sesion.obtenerEstado();
  assert.equal(st.esperandoParecida, true);
  assert.equal(pasosVistos, st.totalPasosError);

  // Pulsar «Probar una parecida» mantiene puesto 1 en forma
  st = sesion.avanzarPasoError();
  assert.equal(st.revisandoError, false);
  assert.equal(st.fase, 'forma');
  assert.equal(st.puestoCombate, 1);
  assert.equal(st.aciertosCalma, 0);
});

test('monotonía de ancho en calma: 8 puertas × 5 rondas × 80 semillas sin bajar el número más ancho ni repetir cuentas', async () => {
  const { puertasAbiertas } = await import('../../docs/academy/math/dojo/motor/registro.js');

  function anchoMax(cuenta) {
    const nums = (String(cuenta.texto).match(/\d+/g) || []).map((s) => s.length);
    return nums.length ? Math.max(...nums) : 0;
  }

  for (const puerta of puertasAbiertas()) {
    const fmt = (v) => (puerta.entrada.formato ? puerta.entrada.formato(v) : String(v));
    for (let ronda = 1; ronda <= 5; ronda++) {
      for (let seed = 1; seed <= 80; seed++) {
        const s = crearSesion({ puertaId: puerta.id, modo: 'calma', semilla: seed, semillaFija: true });
        s.jugar({ modo: 'calma', ronda });
        let prevW = 0;
        let prevTxt = '';
        const vistas = new Set();
        for (let p = 0; p < TOTAL_ACIERTOS_CALMA; p++) {
          const st = s.obtenerEstado();
          assert.equal(vistas.has(st.cuenta.texto), false, `Cuenta repetida en ${puerta.id} R${ronda} seed=${seed}: ${st.cuenta.texto}`);
          vistas.add(st.cuenta.texto);
          if (puerta.id !== 'dia-semana') {
            const curW = anchoMax(st.cuenta);
            assert.ok(
              curW >= prevW,
              `Bajada de ancho en ${puerta.id} R${ronda} p${p + 1} seed=${seed}: "${prevTxt}" (${prevW}) -> "${st.cuenta.texto}" (${curW})`,
            );
            prevW = curW;
            prevTxt = st.cuenta.texto;
          }
          let resuelta = false;
          if (st.fase === 'forma' && st.etapaFormaCalma === 'hueco') {
            const r1 = s.responder(fmt(st.huecoForma.valorEsperado));
            assert.equal(r1.acierto, true);
            if (!r1.pasoIntermedio) resuelta = true;
          }
          if (!resuelta) {
            const st2 = s.obtenerEstado();
            const r2 = s.responder(fmt(st2.cuenta.respuesta));
            assert.equal(r2.acierto, true);
          }
          s.continuar();
        }
        assert.equal(s.obtenerEstado().fase, 'fin');
      }
    }
  }

  // Verificar que la parecida tras un error conserva técnica, nivel y exactamente el mismo ancho
  for (const [puertaId, ronda, seed] of [
    ['multiplicacion', 5, 2],
    ['division-directa', 4, 1],
    ['cuadrados', 5, 1],
  ]) {
    const sErr = crearSesion({ puertaId, modo: 'calma', semilla: seed, semillaFija: true });
    sErr.jugar({ modo: 'calma', ronda });
    const antes = sErr.obtenerEstado().cuenta;
    const anchoAntes = anchoMax(antes);
    const respMala = sErr.obtenerEstado().puertaObj.entrada.tipo === 'cociente' ? '999 r 0' : '999999999';
    sErr.responder(respMala);
    while (sErr.obtenerEstado().revisandoError) sErr.avanzarPasoError();
    const despues = sErr.obtenerEstado().cuenta;
    assert.equal(despues.tecnica, antes.tecnica, `Técnica distinta en ${puertaId}`);
    assert.equal(despues.nivel, antes.nivel, `Nivel distinto en ${puertaId}`);
    assert.equal(anchoMax(despues), anchoAntes, `Ancho distinto tras error en ${puertaId}: "${antes.texto}" -> "${despues.texto}"`);
    assert.notEqual(despues.texto, antes.texto);
  }
});
