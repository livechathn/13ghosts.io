import test from 'node:test';
import assert from 'node:assert/strict';

import {
  crearSesion,
  TOTAL_PUESTOS,
  MAX_VELAS,
  PLAZO_INICIAL_MS,
  PLAZO_MIN_MS,
  PLAZO_MAX_MS,
  GUARDIAN_RACHA_OBJETIVO,
} from '../../docs/academy/math/dojo/motor/sesion.js';

function crearRelojFalso(inicio = 1000) {
  let t = inicio;
  return {
    ahora: () => t,
    avanzar(ms) { t += ms; },
    fijar(ms) { t = ms; },
  };
}

test('primera visita abre en portada sobre suma y jugar() entra en Forma sin reloj', () => {
  const reloj = crearRelojFalso();
  const eventos = [];
  const sesion = crearSesion({ ahora: reloj.ahora, semilla: 7, primeraVisita: true, onEvento: (e) => eventos.push(e) });

  let st = sesion.obtenerEstado();
  assert.equal(st.fase, 'portada');
  assert.equal(st.puerta, 'suma');

  st = sesion.jugar();
  assert.equal(st.fase, 'forma');
  assert.equal(st.restanteMs, null);
  assert.ok(st.huecoForma !== null);

  // Avanzar el reloj en Forma no agota tiempo
  sesion.listoParaEscribir();
  reloj.avanzar(60000);
  assert.equal(sesion.tick(), null);

  // Completar las 3 técnicas de Forma
  for (let i = 0; i < 3; i++) {
    st = sesion.obtenerEstado();
    assert.equal(st.fase, 'forma');
    const r = sesion.responder(String(st.huecoForma.valorEsperado));
    assert.equal(r.acierto, true);
    sesion.continuar();
  }

  st = sesion.obtenerEstado();
  assert.equal(st.fase, 'combate');
  assert.equal(st.puestoCombate, 1);
  assert.equal(st.velas, MAX_VELAS);
  assert.ok(eventos.some((e) => e.tipo === 'inicio'));
});

test('respuesta vacía o ilegible no cuenta como fallo ni consume vela', () => {
  const reloj = crearRelojFalso();
  const sesion = crearSesion({ ahora: reloj.ahora, semilla: 11 });
  sesion.jugar();
  sesion.saltarForma();
  sesion.listoParaEscribir();

  for (const mala of ['', '   ', 'abc', '-7', '3.14']) {
    const r = sesion.responder(mala);
    assert.equal(r.valida, false);
    assert.equal(r.motivo, null);
  }
  const st = sesion.obtenerEstado();
  assert.equal(st.velas, MAX_VELAS);
  assert.equal(st.puestoCombate, 1);
  assert.equal(st.esperandoContinuar, false);
});

test('reloj: solo corre en respondiendo, pausa congela, y desde el instante límite gana tiempo', () => {
  const reloj = crearRelojFalso(0);
  const sesion = crearSesion({ ahora: reloj.ahora, semilla: 21 });
  sesion.jugar();
  sesion.saltarForma();

  // Antes de listoParaEscribir() está en 'mostrando': no corre el reloj
  reloj.avanzar(50000);
  assert.equal(sesion.obtenerEstado().transcurridoMs, 0);
  assert.equal(sesion.tick(), null);

  // Ahora sí arranca
  assert.equal(sesion.listoParaEscribir(), true);
  reloj.avanzar(9000);
  assert.equal(sesion.obtenerEstado().transcurridoMs, 9000);

  // Llamar listoParaEscribir() de nuevo estando en 'respondiendo' NO reinicia el reloj
  assert.equal(sesion.listoParaEscribir(), false);
  assert.equal(sesion.obtenerEstado().transcurridoMs, 9000);

  // Pausa congela el reloj
  assert.equal(sesion.pausar(), true);
  assert.equal(sesion.obtenerEstado().estadoReloj, 'pausa');
  reloj.avanzar(90000);
  assert.equal(sesion.obtenerEstado().transcurridoMs, 9000);
  assert.equal(sesion.tick(), null);

  // Reanudar retoma desde 9000 ms
  assert.equal(sesion.reanudar(), true);
  assert.equal(sesion.obtenerEstado().estadoReloj, 'respondiendo');
  reloj.avanzar(PLAZO_INICIAL_MS - 9000); // exactamente en el instante límite (20000 ms)

  // Aunque mande la respuesta correcta justo en el límite, gana el tiempo agotado
  const respCorrecta = String(sesion.obtenerEstado().cuenta.respuesta);
  const r = sesion.responder(respCorrecta);
  assert.equal(r.acierto, false);
  assert.equal(r.motivo, 'tiempo');
  assert.equal(sesion.obtenerEstado().velas, MAX_VELAS - 1);
});

test('velas: 0 velas en combate abre Forma de técnica más floja y sigue en el puesto siguiente con 3 velas', () => {
  const reloj = crearRelojFalso(0);
  const sesion = crearSesion({ ahora: reloj.ahora, semilla: 33 });
  sesion.jugar();
  sesion.saltarForma();

  // 3 fallos seguidos (puestos 1, 2, 3) -> 0 velas
  for (let i = 0; i < 3; i++) {
    sesion.listoParaEscribir();
    reloj.avanzar(2000);
    const mal = String(sesion.obtenerEstado().cuenta.respuesta + 99);
    const r = sesion.responder(mal);
    assert.equal(r.acierto, false);
    assert.equal(r.motivo, 'incorrecta');
    sesion.continuar();
  }

  let st = sesion.obtenerEstado();
  assert.equal(st.fase, 'forma_repaso');
  assert.equal(st.velas, 0);

  // Resolver la Forma de repaso -> vuelve a combate puesto 4 con 3 velas
  sesion.listoParaEscribir();
  const hueco = st.huecoForma.valorEsperado;
  assert.equal(sesion.responder(String(hueco)).acierto, true);
  sesion.continuar();

  st = sesion.obtenerEstado();
  assert.equal(st.fase, 'combate');
  assert.equal(st.puestoCombate, 4);
  assert.equal(st.velas, MAX_VELAS);
});

test('repaso: fallo en puesto p programa misma técnica/nivel 3 puestos después con otros números y se vacía al entrar al Guardián', () => {
  const reloj = crearRelojFalso(0);
  const sesion = crearSesion({ ahora: reloj.ahora, semilla: 44 });
  sesion.jugar();
  sesion.saltarForma();

  // Puesto 1: fallamos
  const c1 = sesion.obtenerEstado().cuenta;
  sesion.listoParaEscribir();
  reloj.avanzar(1500);
  sesion.responder(String(c1.respuesta + 7));
  sesion.continuar();

  // Puestos 2 y 3: acertamos
  for (let p = 2; p <= 3; p++) {
    sesion.listoParaEscribir();
    reloj.avanzar(1500);
    sesion.responder(String(sesion.obtenerEstado().cuenta.respuesta));
    sesion.continuar();
  }

  // Puesto 4 (1 + 3): debe ser repaso de la técnica y nivel del puesto 1 con otro texto
  const st4 = sesion.obtenerEstado();
  assert.equal(st4.puestoCombate, 4);
  assert.equal(st4.esRepaso, true);
  assert.equal(st4.cuenta.tecnica, c1.tecnica);
  assert.equal(st4.cuenta.nivel, c1.nivel);
  assert.notEqual(st4.cuenta.texto, c1.texto);

  // Acertamos hasta puesto 11, fallamos en puesto 11 (repaso no cabe en <=12 o quedaría pendiente)
  for (let p = 4; p <= 12; p++) {
    sesion.listoParaEscribir();
    reloj.avanzar(1500);
    const c = sesion.obtenerEstado().cuenta;
    const resp = p === 11 ? String(c.respuesta + 5) : String(c.respuesta);
    sesion.responder(resp);
    sesion.continuar();
  }

  const stG = sesion.obtenerEstado();
  assert.equal(stG.fase, 'guardian');
  assert.equal(stG.colaRepasoPendiente, 0);
});

test('ritmo v3: no adapta plazo antes de 3 aciertos, jugador rápido llega a nivel 3+, persiste al repetir puerta y Guardián no alimenta ritmo', () => {
  const reloj = crearRelojFalso(0);
  const sesion = crearSesion({ ahora: reloj.ahora, semilla: 55 });
  sesion.jugar();
  sesion.saltarForma();

  // Tras 1 y 2 aciertos rápidos, el plazo base (nivel 1) NO se adapta aún (< 3 aciertos)
  for (let p = 1; p <= 2; p++) {
    sesion.listoParaEscribir();
    reloj.avanzar(2000);
    assert.equal(sesion.responder(String(sesion.obtenerEstado().cuenta.respuesta)).acierto, true);
    sesion.continuar();
    assert.equal(sesion.obtenerEstado().plazoMs, PLAZO_INICIAL_MS);
  }

  // A partir del 3er acierto ya se adapta el plazo y un jugador constante y rápido sube a nivel 3 o 4 en la partida
  for (let p = 3; p <= TOTAL_PUESTOS; p++) {
    sesion.listoParaEscribir();
    reloj.avanzar(1200);
    assert.equal(sesion.responder(String(sesion.obtenerEstado().cuenta.respuesta)).acierto, true);
    sesion.continuar();
  }

  assert.ok(sesion.obtenerEstado().plazoMs < PLAZO_INICIAL_MS, 'El plazo debe adaptarse desde el 3er acierto');
  const niveles = sesion.obtenerEstado().niveles;
  assert.ok(
    Object.values(niveles).some((nv) => nv >= 3),
    `Un jugador rápido debe ver nivel 3 o más en una partida: ${JSON.stringify(niveles)}`,
  );

  // En Guardián, un acierto lento NO modifica plazoMs del ritmo
  const plazoAntesGuardian = sesion.obtenerEstado().plazoMs;
  assert.equal(sesion.obtenerEstado().fase, 'guardian');
  sesion.listoParaEscribir();
  reloj.avanzar(12000);
  sesion.responder(String(sesion.obtenerEstado().cuenta.respuesta));
  sesion.continuar();
  assert.equal(sesion.obtenerEstado().plazoMs, plazoAntesGuardian);

  // Al repetir la misma puerta en la misma visita se empieza en los niveles alcanzados
  const nivelesAlcanzados = { ...sesion.obtenerEstado().niveles };
  sesion.jugar();
  assert.deepEqual(sesion.obtenerEstado().niveles, nivelesAlcanzados);
});

test('Guardián cae con 5 seguidos, fallo reinicia racha sin reiniciar combate, comparación honesta y cero cuentas repetidas', () => {
  const reloj = crearRelojFalso(0);
  const textos = new Set();
  const sesion = crearSesion({ ahora: reloj.ahora, semilla: 77, puertaId: 'resta' });
  sesion.jugar();
  sesion.saltarForma();

  // 12 puestos de combate todos acertados a 2000 ms
  for (let p = 1; p <= TOTAL_PUESTOS; p++) {
    const c = sesion.obtenerEstado().cuenta;
    assert.equal(textos.has(c.texto), false, `Cuenta repetida en combate: ${c.texto}`);
    textos.add(c.texto);
    sesion.listoParaEscribir();
    reloj.avanzar(2000);
    sesion.responder(String(c.respuesta));
    sesion.continuar();
  }

  assert.equal(sesion.obtenerEstado().fase, 'guardian');

  // 2 aciertos en Guardián + 1 fallo -> reinicia racha a 0, NO reinicia combate
  for (let i = 0; i < 2; i++) {
    const c = sesion.obtenerEstado().cuenta;
    textos.add(c.texto);
    sesion.listoParaEscribir();
    reloj.avanzar(3000);
    sesion.responder(String(c.respuesta));
    sesion.continuar();
  }
  assert.equal(sesion.obtenerEstado().rachaGuardian, 2);

  // Fallo en el 3er intento
  const cFallo = sesion.obtenerEstado().cuenta;
  sesion.listoParaEscribir();
  reloj.avanzar(3000);
  sesion.responder(String(cFallo.respuesta + 1));
  sesion.continuar();
  assert.equal(sesion.obtenerEstado().fase, 'guardian');
  assert.equal(sesion.obtenerEstado().rachaGuardian, 0);
  assert.equal(sesion.obtenerEstado().fallosGuardian, 1);

  // Ahora 5 aciertos seguidos más lentos (3500 ms vs 2000 ms iniciales -> empeoró, debe decirlo sin adornar)
  for (let i = 0; i < GUARDIAN_RACHA_OBJETIVO; i++) {
    const c = sesion.obtenerEstado().cuenta;
    assert.equal(textos.has(c.texto), false, `Cuenta repetida en Guardián: ${c.texto}`);
    textos.add(c.texto);
    sesion.listoParaEscribir();
    reloj.avanzar(3500);
    sesion.responder(String(c.respuesta));
    sesion.continuar();
  }

  const stFin = sesion.obtenerEstado();
  assert.equal(stFin.fase, 'fin');
  assert.ok(stFin.resumenFinal);
  const comp = stFin.resumenFinal.comparacion;
  assert.equal(comp.disponible, true);
  assert.equal(comp.pares, 5);
  assert.equal(comp.medianaAntesMs, 2000);
  assert.equal(comp.medianaDespuesMs, 3500);
  assert.equal(comp.deltaMs, 1500);
  assert.equal(comp.mejoro, false);
  assert.equal(comp.intentosGuardian, 8);
  assert.equal(comp.fallosGuardian, 1);
});

test('comparación devuelve disponible=false (sin comparación) cuando hay menos de 3 pares acertados en ambos lados', () => {
  const reloj = crearRelojFalso(0);
  const sesion = crearSesion({ ahora: reloj.ahora, semilla: 88 });
  sesion.jugar();
  sesion.saltarForma();

  // En puestos 1..5 fallamos 3 (puestos 1, 2, 3 -> 0 velas -> forma_repaso -> retoma puesto 4 con 3 velas)
  for (let i = 0; i < 3; i++) {
    sesion.listoParaEscribir();
    reloj.avanzar(2000);
    sesion.responder(String(sesion.obtenerEstado().cuenta.respuesta + 3));
    sesion.continuar();
  }
  assert.equal(sesion.obtenerEstado().fase, 'forma_repaso');
  sesion.saltarForma();

  // Resto de combate (puestos 4..12) acertados -> solo 2 pares acertados en puestos 1..5
  for (let p = 4; p <= TOTAL_PUESTOS; p++) {
    sesion.listoParaEscribir();
    reloj.avanzar(2000);
    sesion.responder(String(sesion.obtenerEstado().cuenta.respuesta));
    sesion.continuar();
  }

  // Guardián: 5 aciertos seguidos
  for (let i = 0; i < GUARDIAN_RACHA_OBJETIVO; i++) {
    sesion.listoParaEscribir();
    reloj.avanzar(1500);
    sesion.responder(String(sesion.obtenerEstado().cuenta.respuesta));
    sesion.continuar();
  }

  const comp = sesion.obtenerEstado().resumenFinal.comparacion;
  assert.equal(comp.disponible, false);
  assert.equal(comp.pares, 2);
});

test('0 velas en Guardián lleva a Forma de técnica más floja y retoma Guardián con 3 velas y racha 0', () => {
  const reloj = crearRelojFalso(0);
  const sesion = crearSesion({ ahora: reloj.ahora, semilla: 99 });
  sesion.jugar();
  sesion.saltarForma();

  for (let p = 1; p <= TOTAL_PUESTOS; p++) {
    sesion.listoParaEscribir();
    reloj.avanzar(2000);
    sesion.responder(String(sesion.obtenerEstado().cuenta.respuesta));
    sesion.continuar();
  }
  assert.equal(sesion.obtenerEstado().fase, 'guardian');

  // 3 fallos seguidos en Guardián -> 0 velas -> forma_repaso
  for (let i = 0; i < 3; i++) {
    sesion.listoParaEscribir();
    reloj.avanzar(2000);
    sesion.responder(String(sesion.obtenerEstado().cuenta.respuesta + 1));
    sesion.continuar();
  }
  assert.equal(sesion.obtenerEstado().fase, 'forma_repaso');
  sesion.saltarForma();

  const st = sesion.obtenerEstado();
  assert.equal(st.fase, 'guardian');
  assert.equal(st.velas, MAX_VELAS);
  assert.equal(st.rachaGuardian, 0);
});

test('pausa tras acierto, tras fallo, en Forma y con pestaña oculta bloquea continuar() y no arranca el reloj', () => {
  const reloj = crearRelojFalso(0);
  const sesion = crearSesion({ ahora: reloj.ahora, semilla: 1234 });
  sesion.jugar();

  // 1) Pausa en Forma
  assert.equal(sesion.obtenerEstado().fase, 'forma');
  assert.equal(sesion.pausar(), true);
  assert.equal(sesion.obtenerEstado().estadoReloj, 'pausa');
  assert.equal(sesion.responder(String(sesion.obtenerEstado().huecoForma.valorEsperado)).valida, false);
  assert.equal(sesion.reanudar(), true);
  assert.equal(sesion.responder(String(sesion.obtenerEstado().huecoForma.valorEsperado)).acierto, true);

  // Pausa en Forma esperando continuar -> continuar() NO avanza
  const turnoAntes = sesion.obtenerEstado().turno;
  assert.equal(sesion.pausar(), true);
  sesion.continuar();
  assert.equal(sesion.obtenerEstado().turno, turnoAntes);
  assert.equal(sesion.reanudar(), true);
  sesion.saltarForma();

  // 2) Pausa tras acierto en combate (estado mostrando, durante los pasos)
  assert.equal(sesion.obtenerEstado().fase, 'combate');
  sesion.listoParaEscribir();
  reloj.avanzar(1500);
  assert.equal(sesion.responder(String(sesion.obtenerEstado().cuenta.respuesta)).acierto, true);
  assert.equal(sesion.obtenerEstado().estadoReloj, 'mostrando');
  assert.equal(sesion.pausar(), true);
  reloj.avanzar(30000);
  // Si un timer intentara llamar continuar() durante pausa, NO debe avanzar ni arrancar reloj
  sesion.continuar();
  assert.equal(sesion.obtenerEstado().puestoCombate, 1);
  assert.equal(sesion.obtenerEstado().estadoReloj, 'pausa');
  assert.equal(sesion.reanudar(), true);
  sesion.continuar();
  assert.equal(sesion.obtenerEstado().puestoCombate, 2);
  assert.equal(sesion.obtenerEstado().estadoReloj, 'mostrando');
  assert.equal(sesion.obtenerEstado().transcurridoMs, 0);

  // 3) Pausa tras fallo (freno de 460 ms / pasos) y pestaña oculta
  sesion.listoParaEscribir();
  reloj.avanzar(1200);
  assert.equal(sesion.responder(String(sesion.obtenerEstado().cuenta.respuesta + 9)).acierto, false);
  assert.equal(sesion.pausar(), true);
  reloj.avanzar(45000);
  sesion.continuar();
  assert.equal(sesion.obtenerEstado().puestoCombate, 2);
  assert.equal(sesion.obtenerEstado().estadoReloj, 'pausa');
  assert.equal(sesion.reanudar(), true);
  sesion.continuar();
  assert.equal(sesion.obtenerEstado().puestoCombate, 3);
  assert.equal(sesion.obtenerEstado().transcurridoMs, 0);
});

test('semilla nueva en cada partida normal cuando semillaFija es false, y fija cuando se pasa semilla explícita', () => {
  const sFija = crearSesion({ semilla: 9001 });
  sFija.jugar();
  const c1 = sFija.obtenerEstado().cuenta.texto;
  sFija.jugar();
  assert.equal(sFija.obtenerEstado().cuenta.texto, c1);

  const sLibre = crearSesion({ semillaFija: false });
  sLibre.jugar();
  const sem1 = sLibre.obtenerEstado().semilla;
  sLibre.jugar();
  const sem2 = sLibre.obtenerEstado().semilla;
  assert.notEqual(sem1, sem2);
});

test('una partida larga (múltiples fallos en Guardián) nunca repite una cuenta dentro de las últimas 5', () => {
  const reloj = crearRelojFalso(0);
  const sesion = crearSesion({ ahora: reloj.ahora, semilla: 31415 });
  sesion.jugar();
  sesion.saltarForma();

  const ventana = [];
  const registrar = (texto) => {
    assert.equal(ventana.includes(texto), false, `Cuenta repetida dentro de las últimas 5: ${texto}`);
    ventana.push(texto);
    if (ventana.length > 5) ventana.shift();
  };

  for (let p = 1; p <= TOTAL_PUESTOS; p++) {
    const c = sesion.obtenerEstado().cuenta;
    registrar(c.texto);
    sesion.listoParaEscribir();
    reloj.avanzar(1800);
    sesion.responder(String(c.respuesta));
    sesion.continuar();
  }

  // En Guardián provocamos varios ciclos de 2 aciertos + 1 fallo para generar muchas cuentas seguidas
  for (let ciclo = 0; ciclo < 4; ciclo++) {
    for (let k = 0; k < 2; k++) {
      const c = sesion.obtenerEstado().cuenta;
      registrar(c.texto);
      sesion.listoParaEscribir();
      reloj.avanzar(1800);
      sesion.responder(String(c.respuesta));
      sesion.continuar();
    }
    const cF = sesion.obtenerEstado().cuenta;
    registrar(cF.texto);
    sesion.listoParaEscribir();
    reloj.avanzar(1800);
    sesion.responder(String(cF.respuesta + 1));
    sesion.continuar();
    if (sesion.obtenerEstado().fase === 'forma_repaso') sesion.saltarForma();
  }
});


test('fase 2 en sesion: factorTiempo escala plazos y entradas cociente y opcion funcionan en Forma y combate', () => {
  const reloj = crearRelojFalso(0);
  const sesion = crearSesion({ ahora: reloj.ahora, semilla: 2026 });

  // 1) Puerta cociente (division-directa)
  sesion.elegirPuerta('division-directa');
  let st = sesion.obtenerEstado();
  const ftDiv = st.puertaObj.factorTiempo || 1;
  assert.ok(ftDiv >= 1 && ftDiv <= 3);
  sesion.saltarForma();
  st = sesion.obtenerEstado();
  assert.equal(st.plazoActualMs, Math.round(PLAZO_INICIAL_MS * ftDiv));
  sesion.listoParaEscribir();
  reloj.avanzar(1500);
  const respDiv = st.cuenta.respuesta;
  const txtDiv = respDiv.r === 0 ? `${respDiv.q}` : `${respDiv.q} r ${respDiv.r}`;
  assert.equal(sesion.responder(txtDiv).acierto, true);

  // 2) Puerta opcion (dia-semana) en Forma y combate
  sesion.elegirPuerta('dia-semana');
  st = sesion.obtenerEstado();
  const ftDia = st.puertaObj.factorTiempo || 1;
  assert.ok(ftDia > 1 && ftDia <= 3);
  const esperadoForma = st.huecoForma.valorEsperado;
  assert.equal(sesion.responder(String(esperadoForma + 1)).acierto, true);
  sesion.saltarForma();
  st = sesion.obtenerEstado();
  assert.equal(st.plazoActualMs, Math.round(PLAZO_INICIAL_MS * ftDia));
  sesion.listoParaEscribir();
  reloj.avanzar(2000);
  assert.equal(sesion.responder(String(st.cuenta.respuesta + 1)).acierto, true);
});
