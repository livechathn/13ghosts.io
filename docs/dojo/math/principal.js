/**
 * Conector principal del Dojo: une motor/sesion.js, arena Three.js (o fallback HTML),
 * sonido Web Audio, controles físicos/táctiles y HUD mínimo.
 * No hace aritmética ni decide reglas: todo vive en sesion.js y puertas/*.js.
 */

import { crearSesion } from './motor/sesion.js';
import { leerAvance, registrarAvance, borrarAvance, tieneAvance, storageDisponible } from './motor/avance.js';
import { PUERTAS, puertasAbiertas, resolverPuertaParam } from './motor/registro.js';
import { TEXTOS, PUERTAS_EXPLICACION, interpolar, pistaTecnica, textoPaso, textoPregunta } from './textos.js';
import { crearSonido } from './arena/sonido.js';
import { montarControles, debeHabilitarOpciones } from './arena/controles.js';
import { montarSimple } from './arena/simple.js';

const params = new URLSearchParams(window.location.search);
const modoPrueba = params.get('prueba') === '1';
const puertaInicialParam = resolverPuertaParam(params.get('gate') || params.get('puerta'));
const tieneSeedUrl = params.has('seed');
const semillaParam = Number(params.get('seed'));
const semillaFijaUrl = tieneSeedUrl && Number.isFinite(semillaParam) && semillaParam > 0 ? semillaParam : undefined;

function detectarIdiomaInicial() {
  try {
    const guardado = window.localStorage?.getItem('dojo-lang');
    if (guardado === 'es' || guardado === 'en') return guardado;
  } catch { /* localStorage bloqueado */ }
  const lista = Array.isArray(navigator.languages) && navigator.languages.length > 0
    ? navigator.languages
    : [navigator.language || 'es'];
  const primero = String(lista[0] || 'es').toLowerCase();
  return primero.startsWith('es') ? 'es' : 'en';
}

let idioma = detectarIdiomaInicial();
document.documentElement.lang = idioma;
const T = () => TEXTOS[idioma] || TEXTOS.es;

function esTactil() {
  return window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
}

// Referencias DOM
const dom = {
  stage: document.getElementById('dojo-stage'),
  hudTop: document.getElementById('hud-top'),
  linkDojos: document.getElementById('link-dojos'),
  hudEstado: document.getElementById('hud-estado'),
  faseTag: document.getElementById('fase-tag'),
  progreso: document.getElementById('progreso'),
  progresoVis: document.getElementById('progreso-vis'),
  progresoSr: document.getElementById('progreso-sr'),
  velas: document.getElementById('velas'),
  racha: document.getElementById('racha'),
  barraTiempo: document.getElementById('tiempo-barra'),
  barraWrap: document.getElementById('tiempo-wrap'),
  btnSonido: document.getElementById('btn-sonido'),
  btnIdioma: document.getElementById('btn-idioma'),
  btnPausa: document.getElementById('btn-pausa'),
  btnPuertasHud: document.getElementById('btn-puertas-hud'),
  cuentaRef: document.getElementById('cuenta-ref'),
  anuncioSr: document.getElementById('anuncio-sr'),
  puertasAccesibles: document.getElementById('puertas-accesibles'),
  frase: document.getElementById('frase'),
  panelPortada: document.getElementById('panel-portada'),
  btnJugar: document.getElementById('btn-jugar'),
  panelSeleccion: document.getElementById('panel-seleccion'),
  modoToggle: document.getElementById('modo-toggle'),
  puertaInfo: document.getElementById('puerta-info'),
  btnModoCalma: document.getElementById('btn-modo-calma'),
  btnModoReloj: document.getElementById('btn-modo-reloj'),
  avanceNota: document.getElementById('avance-nota'),
  btnBorrarAvance: document.getElementById('btn-borrar-avance'),
  avanceConfirmar: document.getElementById('avance-confirmar'),
  btnConfirmarBorrar: document.getElementById('btn-confirmar-borrar'),
  btnCancelarBorrar: document.getElementById('btn-cancelar-borrar'),
  panelEntrada: document.getElementById('panel-entrada'),
  entradaFila: document.getElementById('entrada-fila'),
  input: document.getElementById('respuesta'),
  btnConfirmar: document.getElementById('btn-confirmar'),
  btnSaltarForma: document.getElementById('btn-saltar-forma'),
  keypad: document.getElementById('keypad'),
  opcionesDias: document.getElementById('opciones-dias'),
  btnSiguientePaso: document.getElementById('btn-siguiente-paso'),
  panelPausa: document.getElementById('panel-pausa'),
  pausaTitulo: document.getElementById('pausa-titulo'),
  btnReanudar: document.getElementById('btn-reanudar'),
  btnCambiarModoPausa: document.getElementById('btn-cambiar-modo-pausa'),
  btnPuertasPausa: document.getElementById('btn-puertas-pausa'),
  panelFin: document.getElementById('panel-fin'),
  finTitulo: document.getElementById('fin-titulo'),
  finComparacion: document.getElementById('fin-comparacion'),
  finLblAntes: document.getElementById('fin-lbl-antes'),
  finValAntes: document.getElementById('fin-val-antes'),
  finLblDespues: document.getElementById('fin-lbl-despues'),
  finValDespues: document.getElementById('fin-val-despues'),
  finResumen: document.getElementById('fin-resumen'),
  finGuardian: document.getElementById('fin-guardian'),
  btnSeguirCalma: document.getElementById('btn-seguir-calma'),
  btnConReloj: document.getElementById('btn-con-reloj'),
  btnOtraVez: document.getElementById('btn-otra-vez'),
  btnPuertasFin: document.getElementById('btn-puertas-fin'),
  fuentesNota: document.getElementById('fuentes-nota'),
  app: document.querySelector('.dojo-app'),
};

const sonido = crearSonido();
let vista = null;
let animTimer = null;
let animSaltarCb = null;
let animReanudarCb = null;
let animSuspendidaCb = null;
let animVenceEn = 0;
let animRestanteMs = 0;
let fraseFnActual = () => '';
let fraseFnAntesDePausa = () => '';
let anuncioFnActual = () => '';
let anuncioFnAntesDePausa = () => '';
let cuentaRefFnActual = () => '';
let cuentaRefFnAntesDePausa = () => '';
let viendoPasoPrevio = false;
let velasPrevias = 3;
let relojInterval = null;
let modoSeleccionado = 'calma';
let avance = leerAvance();
const puedeGuardarAvance = storageDisponible();
let confirmandoBorrado = false;
let avisoBorrado = false;
let finRegistradoPartida = -1;
let puertaResaltadaId = null;
let restoExplicadoEnPuerta = null;
let ultimoFocoAntesModal = null;
let modalActivo = null;

function botonesVisiblesEn(el) {
  if (!el || el.hidden) return [];
  return [...el.querySelectorAll('button:not([hidden]):not([disabled])')].filter(
    (b) => !b.closest('[hidden]'),
  );
}

function gestionarFocoModal(modalEl, focoPreferido = null) {
  if (modalEl && modalEl !== modalActivo) {
    ultimoFocoAntesModal = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    modalActivo = modalEl;
    const btns = botonesVisiblesEn(modalEl);
    const objetivo = focoPreferido && btns.includes(focoPreferido) ? focoPreferido : btns[0];
    if (objetivo) objetivo.focus({ preventScroll: true });
  } else if (!modalEl && modalActivo) {
    modalActivo = null;
    if (ultimoFocoAntesModal && ultimoFocoAntesModal.isConnected && !ultimoFocoAntesModal.closest('[hidden]') && !ultimoFocoAntesModal.disabled) {
      ultimoFocoAntesModal.focus({ preventScroll: true });
    }
    ultimoFocoAntesModal = null;
  }
}

function renderPuertasAccesibles() {
  if (!dom.puertasAccesibles) return;
  dom.puertasAccesibles.innerHTML = '';
  dom.puertasAccesibles.setAttribute('aria-label', T().puertas);
  PUERTAS.forEach((p, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'puerta-acc-btn';
    const nombre = (p.textos[idioma] || p.textos.es).nombre;
    const prog = avance?.puertas?.[p.id];
    const marca = prog ? (prog.reloj ? ' ★' : prog.calma > 0 ? ' ✓' : '') : '';
    btn.textContent = `${idx + 1} · ${nombre}${marca}`;
    btn.addEventListener('click', () => elegirPuertaDesdeVista(p.id, p.estado === 'abierta'));
    btn.addEventListener('focus', () => onResaltarPuerta(p.id));
    dom.puertasAccesibles.appendChild(btn);
  });
}

function cancelarAnimacion() {
  if (animTimer) {
    clearTimeout(animTimer);
    animTimer = null;
  }
  animSaltarCb = null;
  animReanudarCb = null;
  animSuspendidaCb = null;
  animVenceEn = 0;
  animRestanteMs = 0;
}

function programarAnimacion(fn, esperaMs) {
  animReanudarCb = fn;
  animVenceEn = performance.now() + esperaMs;
  animRestanteMs = esperaMs;
  animTimer = setTimeout(() => {
    animTimer = null;
    animVenceEn = 0;
    animRestanteMs = 0;
    fn();
  }, esperaMs);
}

function suspenderAnimacion() {
  if (animTimer) {
    clearTimeout(animTimer);
    animTimer = null;
    animRestanteMs = Math.max(40, Math.round(animVenceEn - performance.now()));
    animSuspendidaCb = animReanudarCb;
  }
}

function reanudarAnimacion() {
  if (animSuspendidaCb) {
    const fn = animSuspendidaCb;
    const espera = Math.max(40, animRestanteMs || 40);
    animSuspendidaCb = null;
    programarAnimacion(fn, espera);
  }
}

function fijarFrase(txt) {
  fraseFnActual = typeof txt === 'function' ? txt : () => (txt || '');
  dom.frase.textContent = fraseFnActual() || '';
}

function anunciarLector(txt) {
  anuncioFnActual = typeof txt === 'function' ? txt : () => (txt || '');
  dom.anuncioSr.textContent = '';
  dom.anuncioSr.textContent = anuncioFnActual() || '';
}

function reglaTecnicaCuenta(puertaObj, cuenta) {
  const pack = puertaObj.textos[idioma] || puertaObj.textos.es;
  const info = pack?.tecnicas?.[cuenta.tecnica];
  if (!info) return '';
  if (info.reglaCeros && cuenta.datos && typeof cuenta.datos.b === 'number' && cuenta.datos.b % 10 === 0) {
    return info.reglaCeros;
  }
  return info.regla || '';
}

function pistaParaCuenta(puertaObj, cuenta) {
  // En bandera siempre genera la pista con los números reales de la cuenta en pantalla
  if (puertaObj.id === 'division-directa' && cuenta.tecnica === 'bandera') {
    return pistaTecnica(puertaObj.id, cuenta.tecnica, idioma, cuenta);
  }
  // En las demás técnicas, usar el texto del primer paso real de la cuenta
  if (cuenta?.pasos?.[0]) {
    const paso0 = textoPaso(puertaObj, idioma, cuenta.pasos[0]);
    if (paso0) return paso0;
  }
  const p = pistaTecnica(puertaObj.id, cuenta.tecnica, idioma, cuenta);
  return p || reglaTecnicaCuenta(puertaObj, cuenta);
}

function esPrimeraSumaFija(st) {
  return st.modo === 'calma' && st.cuenta && st.cuenta.texto === '7 + 3 + 5' && st.puerta === 'suma';
}

function actualizarPuertaInfo() {
  if (!dom.puertaInfo) return;
  const st = sesion.obtenerEstado();
  if (st.fase !== 'seleccion' || !puertaResaltadaId) {
    dom.puertaInfo.hidden = true;
    dom.puertaInfo.textContent = '';
    return;
  }
  const pack = PUERTAS_EXPLICACION[idioma] || PUERTAS_EXPLICACION.es;
  const info = pack[puertaResaltadaId];
  if (!info) {
    dom.puertaInfo.hidden = true;
    dom.puertaInfo.textContent = '';
    return;
  }
  dom.puertaInfo.textContent = `${info.queHaces} ${info.porQue} ${info.paraQue}`;
  dom.puertaInfo.hidden = false;
}

function onResaltarPuerta(puertaId) {
  puertaResaltadaId = puertaId || null;
  actualizarPuertaInfo();
}

function fraseSegundoPasoGuiado(st) {
  if (esPrimeraSumaFija(st)) return T().primeraSumaSigue;
  const cuenta = st.cuenta;
  const puertaRef = st.puertaObj;
  const infoHueco = st.huecoForma;
  if (!cuenta || !puertaRef) return T().calmaGuia;

  // En suma.parejas con un sumando restante, pide exactamente «Ahora suma {n}.»
  if (puertaRef.id === 'suma' && cuenta.tecnica === 'parejas' && cuenta.datos?.sumandos && cuenta.datos?.par) {
    const [iA, iB] = cuenta.datos.par;
    const restantes = cuenta.datos.sumandos.filter((_, i) => i !== iA && i !== iB);
    if (restantes.length === 1) {
      return interpolar(T().ahoraSuma, { n: restantes[0] });
    }
  }

  const respStr = puertaRef.entrada?.formato ? puertaRef.entrada.formato(cuenta.respuesta, idioma) : String(cuenta.respuesta);
  const pasos = cuenta.pasos || [];
  // Si hay un paso intermedio después del hueco (antes del paso final), úsalo si no revela el resultado
  if (infoHueco && infoHueco.indicePaso + 1 < pasos.length - 1) {
    const sig = pasos[infoHueco.indicePaso + 1];
    const txtSig = textoPaso(puertaRef, idioma, sig);
    if (txtSig && (!respStr || !txtSig.includes(respStr))) return txtSig;
  }
  // Si el paso del hueco ya describe la operación restante (ej. «Ahora suma 30 + 2.») sin revelar la respuesta
  if (infoHueco && infoHueco.paso) {
    const txtHueco = textoPaso(puertaRef, idioma, infoHueco.paso);
    if (txtHueco && (!respStr || !txtHueco.includes(respStr))) {
      // Evitar frases que solo confirman el paso anterior (ej. «7 + 3 = 10.») sin pedir el siguiente
      if (!/=\s*\d+\.?$/.test(txtHueco.trim())) return txtHueco;
    }
  }
  return puertaRef.entrada?.tipo === 'opcion' ? T().eligeDia : T().calmaPideFinal;
}

function textoCuenta(cuenta) {
  if (!cuenta) return '';
  return idioma === 'en' && cuenta.textoEn ? cuenta.textoEn : (cuenta.texto || '');
}

function mostrarCuentaRef(texto) {
  cuentaRefFnActual = typeof texto === 'function' ? texto : () => (texto || '');
  const val = cuentaRefFnActual();
  if (val) {
    dom.cuentaRef.textContent = val;
    dom.cuentaRef.hidden = false;
  } else {
    dom.cuentaRef.textContent = '';
    dom.cuentaRef.hidden = true;
  }
}

function renderVelas(n, max) {
  dom.velas.innerHTML = '';
  dom.velas.setAttribute('aria-label', interpolar(T().velasAria, { n, max }));
  for (let i = 0; i < max; i++) {
    const s = document.createElement('span');
    const recienApagada = i >= n && i < velasPrevias;
    s.className = i < n ? 'vela encendida' : recienApagada ? 'vela apagada extinguiendo' : 'vela apagada';
    s.setAttribute('aria-hidden', 'true');
    dom.velas.appendChild(s);
  }
  velasPrevias = n;
}

function formatearSeg(ms) {
  return (ms / 1000).toFixed(1);
}

const sesion = crearSesion({
  puertaId: puertasAbiertas()[0]?.id || 'suma',
  modo: 'calma',
  semilla: semillaFijaUrl,
  semillaFija: semillaFijaUrl !== undefined,
  primeraVisita: true,
  ahora: () => performance.now(),
});

const controles = montarControles({
  input: dom.input,
  keypad: dom.keypad,
  opcionesEl: dom.opcionesDias,
  onConfirmar: manejarConfirmar,
  onElegirOpcion: (idx) => {
    sonido.desbloquear();
    const st = sesion.obtenerEstado();
    if (st.estadoReloj === 'pausa' || animSaltarCb || st.esperandoContinuar) return;
    const res = sesion.responder(String(idx + 1));
    if (!res.valida) return;
    manejarResolucion(res);
  },
  onDigito: () => sonido.tocarTecla(),
  onEscape: manejarEscape,
  onElegirIndice: (idx) => {
    const st = sesion.obtenerEstado();
    if (st.fase !== 'seleccion') return false;
    const abiertas = puertasAbiertas();
    if (abiertas[idx]) {
      elegirPuertaDesdeVista(abiertas[idx].id, true);
      return true;
    }
    return false;
  },
});

function marcarHistorialPartida() {
  try {
    if (window.history?.state?.dojoVista !== 'partida') {
      window.history.pushState({ dojoVista: 'partida' }, '');
    }
  } catch { /* history restringido */ }
}

function salirAPuertas({ desdePopstate = false } = {}) {
  cancelarAnimacion();
  sesion.irASeleccion();
  if (!desdePopstate) {
    try {
      if (window.history?.state?.dojoVista === 'partida') {
        window.history.replaceState({ dojoVista: 'seleccion' }, '');
      }
    } catch { /* history restringido */ }
  }
  sincronizarTodo();
}

function elegirPuertaDesdeVista(puertaId, abierta) {
  sonido.desbloquear();
  if (!abierta) {
    sonido.tocarFallo(false);
    fijarFrase(() => T().selladaFrase);
    return;
  }
  sonido.tocarTecla();
  cancelarAnimacion();
  marcarHistorialPartida();
  sesion.elegirPuerta(puertaId, { modo: modoSeleccionado });
  sincronizarTodo();
}

async function iniciarVista() {
  const opts = {
    puertas: PUERTAS,
    idioma,
    avance,
    onElegirPuerta: elegirPuertaDesdeVista,
    onResaltarPuerta,
    onContextoPerdido: () => {
      // Si se pierde WebGL, caemos limpiamente a la vista HTML sin perder la partida
      if (vista) vista.dispose();
      vista = montarSimple(dom.stage, { puertas: PUERTAS, idioma, avance, onElegirPuerta: elegirPuertaDesdeVista, onResaltarPuerta });
      sincronizarTodo();
    },
  };

  try {
    const testCanvas = document.createElement('canvas');
    const gl = testCanvas.getContext('webgl2') || testCanvas.getContext('webgl');
    if (!gl) throw new Error('Sin WebGL');
    const { montarEscena } = await import('./arena/escena.js');
    vista = await montarEscena(dom.stage, opts);
  } catch {
    vista = montarSimple(dom.stage, opts);
  }
  if (puertaInicialParam) {
    // Entrada directa a una puerta en «Con calma» (p. ej. desde página compartida)
    const desbloquearPrimerGesto = () => sonido.desbloquear();
    window.addEventListener('pointerdown', desbloquearPrimerGesto, { once: true, passive: true });
    window.addEventListener('keydown', desbloquearPrimerGesto, { once: true });
    try { window.history.replaceState({ dojoVista: 'seleccion' }, ''); } catch { /* ok */ }
    marcarHistorialPartida();
    sesion.elegirPuerta(puertaInicialParam, { modo: 'calma' });
  } else {
    try { window.history.replaceState({ dojoVista: 'portada' }, ''); } catch { /* ok */ }
  }
  sincronizarTodo();
}

function correrPasos(cuenta, { duracionTotalMs = 950, alTerminar = null, incluirFrases = false } = {}) {
  cancelarAnimacion();
  const pasos = cuenta.pasos || [];
  if (pasos.length === 0) {
    if (alTerminar) alTerminar();
    return;
  }
  const st = sesion.obtenerEstado();
  const porPaso = Math.max(140, Math.floor(duracionTotalMs / pasos.length));
  let idx = 0;

  const finalizar = () => {
    cancelarAnimacion();
    if (alTerminar) alTerminar();
  };
  animSaltarCb = finalizar;

  function siguiente() {
    if (sesion.obtenerEstado().estadoReloj === 'pausa') {
      animSuspendidaCb = siguiente;
      return;
    }
    if (idx >= pasos.length) {
      finalizar();
      return;
    }
    const paso = pasos[idx];
    if (vista) {
      vista.mostrarPaso(paso, { duracion: Math.min(0.28, porPaso / 1000), mostrarHueco: false });
    }
    if (incluirFrases) {
      fijarFrase(() => textoPaso(st.puertaObj, idioma, paso));
    }
    idx++;
    programarAnimacion(siguiente, porPaso);
  }
  siguiente();
}

function correrFormaHastaHueco(st) {
  cancelarAnimacion();
  const cuenta = st.cuenta;
  const info = st.huecoForma;
  if (!cuenta || !info) {
    habilitarEscritura();
    return;
  }
  const pasosHastaHueco = cuenta.pasos.slice(0, info.indicePaso + 1);
  let idx = 0;

  const abrirHueco = () => {
    if (sesion.obtenerEstado().estadoReloj === 'pausa') {
      animSuspendidaCb = abrirHueco;
      return;
    }
    cancelarAnimacion();
    viendoPasoPrevio = false;
    const pasoHueco = cuenta.pasos[info.indicePaso];
    if (vista) vista.mostrarPaso(pasoHueco, { duracion: 0.25, mostrarHueco: true });
    if (esPrimeraSumaFija(st)) {
      fijarFrase(() => T().primeraSumaHueco);
    } else {
      fijarFrase(() => textoPregunta(st.puertaObj, idioma, pasoHueco) || (st.modo === 'calma' ? T().calmaGuia : T().formaGuia));
    }
    habilitarEscritura();
  };
  animSaltarCb = abrirHueco;
  viendoPasoPrevio = true;
  dom.input.placeholder = T().miraPlaceholder;

  function pasoSiguiente() {
    if (sesion.obtenerEstado().estadoReloj === 'pausa') {
      animSuspendidaCb = pasoSiguiente;
      return;
    }
    if (idx >= pasosHastaHueco.length - 1) {
      abrirHueco();
      return;
    }
    const p = pasosHastaHueco[idx];
    if (vista) vista.mostrarPaso(p, { duracion: 0.26, mostrarHueco: false });
    fijarFrase(() => textoPaso(st.puertaObj, idioma, p));
    const esPrevioAlHueco = idx === pasosHastaHueco.length - 2;
    idx++;
    programarAnimacion(pasoSiguiente, esPrevioAlHueco ? 1250 : 760);
  }
  pasoSiguiente();
}

function habilitarEscritura() {
  viendoPasoPrevio = false;
  const st = sesion.obtenerEstado();
  const esOpcion = st.puertaObj?.entrada?.tipo === 'opcion';
  dom.input.placeholder = T().inputPlaceholder;
  dom.input.disabled = esOpcion;
  dom.btnConfirmar.disabled = esOpcion;
  controles.limpiar();
  sesion.listoParaEscribir();
  actualizarHUD();
  controles.enfocar();
  actualizarBarraTiempo();
}

function configurarControlesPuerta(puertaObj) {
  const ent = puertaObj.entrada;
  const esOpcion = ent.tipo === 'opcion';
  if (dom.entradaFila) dom.entradaFila.hidden = esOpcion;
  const opciones = esOpcion && ent.opciones ? (ent.opciones[idioma] || ent.opciones.es) : null;
  const textos = T();
  controles.poblarTeclado(ent.teclas || [], {
    tipo: ent.tipo || 'entero',
    opciones,
    etiquetas: {
      confirmar: textos.teclaConfirmar,
      borrar: textos.teclaBorrar,
      resto: textos.teclaResto,
    },
  });
}

function presentarCuentaActual() {
  const st = sesion.obtenerEstado();
  if (!st.cuenta) return;
  dom.input.disabled = true;
  dom.btnConfirmar.disabled = true;
  controles.setOpcionesHabilitadas(false);
  configurarControlesPuerta(st.puertaObj);

  if (vista) {
    if (vista.limpiarCifras) vista.limpiarCifras();
    const indiceFantasma = st.fase === 'guardian' ? 12 : Math.max(0, (st.puestoCombate || st.turno) - 1) % 12;
    vista.prepararCombate({ guardian: st.fase === 'guardian', indice: indiceFantasma });
    vista.fijarRacha(st.fase === 'guardian' ? st.rachaGuardian * 1.4 : st.rachaCombate);
    if (vista.setAmenaza) vista.setAmenaza(0);
  }

  if (st.fase === 'forma' || st.fase === 'forma_repaso') {
    const cuentaRef = st.cuenta;
    mostrarCuentaRef(() => textoCuenta(cuentaRef));
    anunciarLector(() => interpolar(
      st.modo === 'calma' ? T().anuncioHuecoCalma : T().anuncioHueco,
      { texto: textoCuenta(cuentaRef) },
    ));
    if (st.fase === 'forma_repaso') {
      fijarFrase(() => T().sinVelasFrase);
    } else {
      fijarFrase('');
    }
    correrFormaHastaHueco(st);
  } else {
    const cuentaRef = st.cuenta;
    const puertaRef = st.puertaObj;
    mostrarCuentaRef('');
    if (vista) vista.mostrarCuenta(st.cuenta.texto, { textoEn: st.cuenta.textoEn });
    anunciarLector(() => interpolar(
      st.modo === 'calma' ? T().anuncioCuentaCalma : T().anuncioCuenta,
      { n: st.puestoCombate, total: st.totalPuestos, texto: textoCuenta(cuentaRef) },
    ));
    if (st.modo === 'calma') {
      const esCociente = puertaRef.entrada?.tipo === 'cociente';
      const tieneResto = esCociente && cuentaRef.respuesta && cuentaRef.respuesta.r > 0;
      const mostrarGuiaResto = tieneResto && restoExplicadoEnPuerta !== puertaRef.id;
      const fraseCalmaCuenta = () => {
        if (mostrarGuiaResto) return T().divisionResto;
        if (esCociente && cuentaRef.respuesta && cuentaRef.respuesta.r === 0 && st.puestoCombate <= 3) {
          return T().divisionExacta;
        }
        return pistaParaCuenta(puertaRef, cuentaRef);
      };
      if (mostrarGuiaResto) restoExplicadoEnPuerta = puertaRef.id;

      if (st.cambioTecnica || mostrarGuiaResto) {
        // Primero pista corta de la nueva técnica (o ejemplo de r), después se habilita la respuesta
        cancelarAnimacion();
        viendoPasoPrevio = true;
        dom.input.placeholder = T().miraPlaceholder;
        fijarFrase(fraseCalmaCuenta);
        const abrirRespuesta = () => {
          if (sesion.obtenerEstado().estadoReloj === 'pausa') {
            animSuspendidaCb = abrirRespuesta;
            return;
          }
          cancelarAnimacion();
          habilitarEscritura();
        };
        animSaltarCb = abrirRespuesta;
        programarAnimacion(abrirRespuesta, mostrarGuiaResto ? 1800 : 1400);
        return;
      }
      fijarFrase(fraseCalmaCuenta);
      habilitarEscritura();
      return;
    }
    if (st.fase === 'guardian' && st.rachaGuardian === 0 && st.intentosGuardian === 0) {
      sonido.tocarGuardian();
      fijarFrase(() => T().guardianEntrada);
    } else if (st.fase === 'combate' && st.puestoCombate <= 3) {
      fijarFrase(() => reglaTecnicaCuenta(puertaRef, cuentaRef));
    } else {
      fijarFrase('');
    }
    habilitarEscritura();
  }
}

function actualizarHUD() {
  const st = sesion.obtenerEstado();
  const textos = T();

  const esCalma = st.modo === 'calma';
  dom.btnJugar.textContent = textos.jugar;
  dom.btnConfirmar.textContent = esCalma ? textos.confirmarCalma : textos.confirmar;
  dom.btnSaltarForma.textContent = textos.saltarForma;
  const pausado = st.estadoReloj === 'pausa';
  dom.btnPausa.textContent = pausado ? '▶' : '❚❚';
  dom.btnPausa.setAttribute('aria-label', pausado ? textos.reanudar : textos.pausa);
  dom.btnPausa.title = pausado ? textos.reanudar : textos.pausa;
  dom.btnPuertasHud.setAttribute('aria-label', textos.salirPuertas);
  dom.btnPuertasHud.title = textos.salirPuertas;
  dom.btnReanudar.textContent = esCalma ? textos.reanudarCalma : textos.reanudar;
  dom.btnCambiarModoPausa.textContent = esCalma ? textos.conReloj : textos.conCalma;
  dom.btnPuertasPausa.textContent = textos.salirPuertas;
  dom.btnSeguirCalma.textContent = textos.seguirCalma;
  dom.btnConReloj.textContent = textos.conReloj;
  dom.btnOtraVez.textContent = esCalma ? textos.otraVezCalma : textos.otraVez;
  dom.btnPuertasFin.textContent = textos.salirPuertas;
  dom.btnModoCalma.textContent = textos.modoCalma;
  dom.btnModoReloj.textContent = textos.modoReloj;
  dom.btnModoCalma.setAttribute('aria-pressed', modoSeleccionado === 'calma' ? 'true' : 'false');
  dom.btnModoReloj.setAttribute('aria-pressed', modoSeleccionado === 'reloj' ? 'true' : 'false');
  const nCompletadas = Object.keys(avance.puertas || {}).length;
  if (!puedeGuardarAvance) {
    dom.avanceNota.textContent = textos.avanceBloqueado;
  } else if (confirmandoBorrado) {
    dom.avanceNota.textContent = textos.borrarConfirmar;
  } else if (avisoBorrado) {
    dom.avanceNota.textContent = textos.avanceBorrado;
  } else {
    dom.avanceNota.textContent = nCompletadas > 0
      ? interpolar(textos.avanceResumen, { n: nCompletadas, total: puertasAbiertas().length })
      : textos.avanceNota;
  }
  dom.btnBorrarAvance.textContent = textos.borrarAvance;
  dom.btnConfirmarBorrar.textContent = textos.borrarAvance;
  dom.btnCancelarBorrar.textContent = textos.cancelar;
  dom.btnBorrarAvance.hidden = !puedeGuardarAvance || !tieneAvance(avance) || confirmandoBorrado;
  dom.avanceConfirmar.hidden = !puedeGuardarAvance || !confirmandoBorrado;
  const conSonido = sonido.estaActivo();
  dom.btnSonido.textContent = '♪';
  dom.btnSonido.dataset.silencio = conSonido ? '0' : '1';
  dom.btnSonido.setAttribute('aria-label', conSonido ? textos.sonidoOn : textos.sonidoOff);
  dom.btnSonido.title = conSonido ? textos.sonidoOn : textos.sonidoOff;
  dom.btnIdioma.textContent = idioma.toUpperCase();
  dom.btnIdioma.setAttribute('aria-label', idioma === 'es' ? 'Idioma: Español' : 'Language: English');
  dom.input.placeholder = viendoPasoPrevio ? textos.miraPlaceholder : textos.inputPlaceholder;
  dom.input.setAttribute('aria-label', textos.inputPlaceholder);
  if (dom.modoToggle) dom.modoToggle.setAttribute('aria-label', textos.modoJuegoAria);
  if (dom.keypad) dom.keypad.setAttribute('aria-label', textos.tecladoAria);
  if (dom.opcionesDias) dom.opcionesDias.setAttribute('aria-label', textos.diasAria);
  if (dom.panelPausa) dom.panelPausa.setAttribute('aria-label', textos.pausa);
  if (dom.pausaTitulo) dom.pausaTitulo.textContent = textos.pausa;
  if (dom.puertasAccesibles) {
    dom.puertasAccesibles.hidden = st.fase !== 'seleccion';
    dom.puertasAccesibles.setAttribute('aria-label', textos.puertas);
  }
  dom.fuentesNota.textContent = textos.fuentesNota;
  dom.fuentesNota.hidden = st.fase !== 'seleccion';

  const enJuego = st.fase === 'forma' || st.fase === 'combate' || st.fase === 'forma_repaso' || st.fase === 'guardian';
  if (dom.linkDojos) {
    dom.linkDojos.hidden = enJuego;
    dom.linkDojos.textContent = textos.volverDojos;
    dom.linkDojos.setAttribute('aria-label', textos.volverDojosAria);
  }
  const revisandoErr = Boolean(st.revisandoError);
  controles.setOpcionesHabilitadas(debeHabilitarOpciones({
    fase: st.fase,
    tipoEntrada: st.puertaObj?.entrada?.tipo,
    estadoReloj: st.estadoReloj,
    esperandoContinuar: st.esperandoContinuar || revisandoErr,
    animando: Boolean(animTimer || animSuspendidaCb),
  }));
  dom.panelPortada.hidden = st.fase !== 'portada';
  dom.panelSeleccion.hidden = st.fase !== 'seleccion';
  dom.panelEntrada.hidden = !enJuego || st.estadoReloj === 'pausa';
  if (dom.btnSiguientePaso) {
    dom.btnSiguientePaso.hidden = !revisandoErr;
    dom.btnSiguientePaso.textContent = st.esperandoParecida ? textos.calmaTrasPasos : textos.siguientePaso;
  }
  const esOpcion = st.puertaObj?.entrada?.tipo === 'opcion';
  if (dom.entradaFila) dom.entradaFila.hidden = esOpcion || revisandoErr;
  if (dom.keypad) dom.keypad.hidden = esOpcion || revisandoErr;
  if (dom.opcionesDias) dom.opcionesDias.hidden = !esOpcion || revisandoErr;
  dom.panelPausa.hidden = st.estadoReloj !== 'pausa';
  dom.panelFin.hidden = st.fase !== 'fin';
  // Sonido e idioma siempre visibles (también en portada); estado izquierdo oculto en portada
  dom.hudTop.hidden = false;
  dom.hudEstado.hidden = st.fase === 'portada';
  dom.btnSaltarForma.hidden = esCalma || !(st.fase === 'forma' || st.fase === 'forma_repaso');
  dom.btnPausa.hidden = !enJuego;
  dom.btnPuertasHud.hidden = !enJuego;
  actualizarPuertaInfo();

  const usaReloj = Boolean(st.usaReloj);
  dom.barraWrap.hidden = !usaReloj;
  dom.velas.hidden = !usaReloj;
  dom.racha.hidden = !usaReloj;

  if (esCalma && enJuego) dom.faseTag.textContent = textos.modoCalma;
  else if (st.fase === 'forma') dom.faseTag.textContent = textos.faseForma;
  else if (st.fase === 'forma_repaso') dom.faseTag.textContent = textos.faseRepaso;
  else if (st.fase === 'combate') dom.faseTag.textContent = textos.faseCombate;
  else if (st.fase === 'guardian') dom.faseTag.textContent = textos.faseGuardian;
  else if (st.fase === 'seleccion') dom.faseTag.textContent = textos.puertas;
  else if (st.fase === 'fin') dom.faseTag.textContent = esCalma ? textos.finTituloCalma : textos.finTitulo;

  if (esCalma && enJuego) {
    const progCompleto = interpolar(textos.puestoDeCalma, { n: st.puestoCombate, total: st.totalPuestos });
    const angosta = typeof window !== 'undefined' && window.innerWidth <= 480;
    const progCorto = interpolar(textos.puestoDe, { n: st.puestoCombate, total: st.totalPuestos });
    if (dom.progresoVis) dom.progresoVis.textContent = angosta ? progCorto : progCompleto;
    if (dom.progresoSr) dom.progresoSr.textContent = progCompleto;
  } else if (st.fase === 'combate') {
    const txt = interpolar(textos.puestoDe, { n: st.puestoCombate, total: st.totalPuestos });
    if (dom.progresoVis) dom.progresoVis.textContent = txt;
    if (dom.progresoSr) dom.progresoSr.textContent = txt;
  } else if (st.fase === 'guardian') {
    const txt = interpolar(textos.guardianRacha, { n: st.rachaGuardian, obj: st.guardianObjetivo });
    if (dom.progresoVis) dom.progresoVis.textContent = txt;
    if (dom.progresoSr) dom.progresoSr.textContent = txt;
  } else {
    if (dom.progresoVis) dom.progresoVis.textContent = '';
    if (dom.progresoSr) dom.progresoSr.textContent = '';
  }

  renderVelas(st.velas, st.maxVelas);
  const rachaVal = st.fase === 'guardian' ? st.rachaGuardian : st.rachaCombate;
  dom.racha.textContent = rachaVal > 0 ? `×${rachaVal}` : '';
  dom.racha.setAttribute('aria-label', rachaVal > 0 ? interpolar(textos.racha, { n: rachaVal }) : '');
  dom.racha.dataset.activa = rachaVal > 0 ? '1' : '0';
  if (st.estadoReloj === 'pausa' || !enJuego) mostrarCuentaRef('');

  if (st.fase === 'fin' && st.resumenFinal) {
    if (st.resumenFinal.modo === 'calma') {
      const tieneSig = st.resumenFinal.siguienteRondaCalma !== null;
      dom.finTitulo.textContent = tieneSig ? textos.finTituloCalma : textos.finTituloCalmaMax;
      dom.finComparacion.hidden = true;
      const expFin = (PUERTAS_EXPLICACION[idioma] || PUERTAS_EXPLICACION.es)[st.puerta];
      dom.finGuardian.textContent = expFin ? expFin.paraQue : '';
      dom.finResumen.dataset.estado = 'mejoro';
      dom.finResumen.textContent = tieneSig ? textos.finProximaRonda : '';
      dom.btnSeguirCalma.hidden = !tieneSig;
      dom.btnConReloj.hidden = false;
      dom.btnOtraVez.hidden = tieneSig;
    } else {
      dom.btnSeguirCalma.hidden = true;
      dom.btnConReloj.hidden = true;
      dom.btnOtraVez.hidden = false;
      const comp = st.resumenFinal.comparacion;
      dom.finTitulo.textContent = textos.finTitulo;
      dom.finLblAntes.textContent = textos.finAntes;
      dom.finLblDespues.textContent = textos.finDespues;
      if (!comp.disponible) {
        dom.finComparacion.hidden = true;
        dom.finResumen.textContent = textos.finSinComp;
        dom.finResumen.dataset.estado = 'neutro';
      } else {
        dom.finComparacion.hidden = false;
        const antesStr = formatearSeg(comp.medianaAntesMs);
        const despuesStr = formatearSeg(comp.medianaDespuesMs);
        dom.finValAntes.textContent = `${antesStr} s`;
        dom.finValDespues.textContent = `${despuesStr} s`;
        const deltaDec = Number(despuesStr) - Number(antesStr);
        if (Math.abs(deltaDec) < 0.05) {
          dom.finResumen.textContent = interpolar(textos.finIgual, { pares: comp.pares });
          dom.finResumen.dataset.estado = 'neutro';
        } else if (deltaDec < 0) {
          dom.finResumen.textContent = interpolar(textos.finMejoro, {
            delta: Math.abs(deltaDec).toFixed(1),
            pares: comp.pares,
          });
          dom.finResumen.dataset.estado = 'mejoro';
        } else {
          dom.finResumen.textContent = interpolar(textos.finEmpeoro, {
            delta: deltaDec.toFixed(1),
            pares: comp.pares,
          });
          dom.finResumen.dataset.estado = 'empeoro';
        }
      }
      dom.finGuardian.textContent = interpolar(textos.finGuardianStats, {
        intentos: comp.intentosGuardian,
        fallos: comp.fallosGuardian,
      });
    }
  }
  const modalSiguiente = st.estadoReloj === 'pausa'
    ? dom.panelPausa
    : st.fase === 'fin'
      ? dom.panelFin
      : null;
  const focoFinRondaMax = modalSiguiente === dom.panelFin
    && st.resumenFinal?.modo === 'calma'
    && st.resumenFinal.siguienteRondaCalma === null
    ? dom.btnPuertasFin
    : null;
  gestionarFocoModal(modalSiguiente, focoFinRondaMax);
}

function sincronizarTodo() {
  const st = sesion.obtenerEstado();
  actualizarHUD();

  if (st.fase === 'portada') {
    controles.limpiar();
    viendoPasoPrevio = false;
    if (vista) {
      vista.prepararCombate({ guardian: false });
      vista.mostrarCuenta('7 + 3 + 5');
      vista.fijarRacha(1);
      if (vista.setAmenaza) vista.setAmenaza(0);
    }
    anunciarLector('');
    fijarFrase(() => T().portadaFrase);
    return;
  }

  if (st.fase === 'seleccion') {
    controles.limpiar();
    viendoPasoPrevio = false;
    puertaResaltadaId = null;
    restoExplicadoEnPuerta = null;
    renderPuertasAccesibles();
    actualizarPuertaInfo();
    if (vista) {
      if (vista.actualizarAvance) vista.actualizarAvance(avance);
      vista.mostrarPuertas(true);
    }
    const nAbiertas = puertasAbiertas().length;
    anunciarLector('');
    fijarFrase(() => (esTactil() ? T().seleccionFraseTactil : interpolar(T().seleccionFrase, { n: nAbiertas })));
    return;
  }

  if (st.fase === 'fin') {
    controles.limpiar();
    viendoPasoPrevio = false;
    if (finRegistradoPartida !== st.partidaId) {
      finRegistradoPartida = st.partidaId;
      avance = registrarAvance(st.puerta, { modo: st.modo, ronda: st.rondaCalma || 1 });
      if (vista && vista.actualizarAvance) vista.actualizarAvance(avance);
      actualizarHUD();
    }
    sonido.tocarVictoria();
    if (vista) vista.fijarRacha(6);
    anunciarLector(() => (st.modo === 'calma' ? T().finTituloCalma : T().finTitulo));
    fijarFrase('');
    return;
  }

  presentarCuentaActual();
}

function mostrarPasoErrorCalma() {
  cancelarAnimacion();
  const st = sesion.obtenerEstado();
  if (!st.revisandoError || !st.cuenta) return;
  const pasos = st.cuenta.pasos || [];
  const idx = st.pasoErrorIdx ?? 0;
  const paso = pasos[idx];
  mostrarCuentaRef(() => textoCuenta(st.cuenta));
  if (vista && paso) {
    vista.mostrarPaso(paso, { duracion: 0.25, mostrarHueco: false });
  }
  const puertaRef = st.puertaObj;
  if (paso) {
    fijarFrase(() => textoPaso(puertaRef, idioma, paso));
  } else {
    fijarFrase(() => T().falloCalma);
  }
  if (idx === 0) {
    anunciarLector(() => T().falloCalma);
  }
  actualizarHUD();
  if (dom.btnSiguientePaso && !dom.btnSiguientePaso.hidden) {
    dom.btnSiguientePaso.focus({ preventScroll: true });
  }
}

function avanzarPasoErrorUI() {
  const antes = sesion.obtenerEstado();
  if (!antes.revisandoError || antes.estadoReloj === 'pausa') return antes;
  const st = sesion.avanzarPasoError();
  if (st.revisandoError) {
    mostrarPasoErrorCalma();
  } else {
    sincronizarTodo();
  }
  return st;
}

function manejarResolucion(res) {
  const st = sesion.obtenerEstado();
  const textos = T();
  const trazo = (st.puertaObj.textos[idioma] || st.puertaObj.textos.es).trazo || 'derecha';

  if (res.acierto) {
    // En las 2 guiadas con calma, tras acertar el hueco se pide el resultado final de la cuenta
    if (res.pasoIntermedio && st.modo === 'calma' && st.fase === 'forma') {
      sonido.tocarCorte(1);
      const pasoHueco = st.huecoForma?.paso;
      if (vista && pasoHueco) {
        vista.mostrarPaso(pasoHueco, { duracion: 0.25, mostrarHueco: false });
      }
      const stSnap = sesion.obtenerEstado();
      const esCociente = stSnap.puertaObj?.entrada?.tipo === 'cociente';
      const tieneResto = esCociente && stSnap.cuenta?.respuesta && stSnap.cuenta.respuesta.r > 0;
      if (tieneResto && restoExplicadoEnPuerta !== stSnap.puerta) {
        restoExplicadoEnPuerta = stSnap.puerta;
        fijarFrase(() => T().divisionResto);
      } else {
        fijarFrase(() => fraseSegundoPasoGuiado(stSnap));
      }
      controles.limpiar();
      controles.enfocar();
      actualizarHUD();
      return;
    }

    dom.input.disabled = true;
    dom.btnConfirmar.disabled = true;
    controles.setOpcionesHabilitadas(false);
    const rachaActual = st.fase === 'guardian' ? st.rachaGuardian : st.rachaCombate;
    sonido.tocarCorte(Math.max(1, rachaActual));
    if (vista) {
      vista.cortar(trazo);
      vista.fijarRacha(st.fase === 'guardian' ? st.rachaGuardian * 1.4 : st.rachaCombate);
    }
    if (st.fase === 'forma' || st.fase === 'forma_repaso') {
      const pasoHueco = st.huecoForma?.paso;
      const puertaRef = st.puertaObj;
      if (esPrimeraSumaFija(st)) {
        fijarFrase(() => T().primeraSumaSigue);
      } else {
        fijarFrase(() => textoPaso(puertaRef, idioma, pasoHueco) || (st.modo === 'calma' ? T().aciertoCalma : T().aciertoFrase));
      }
    } else {
      fijarFrase(() => (st.modo === 'calma' ? T().aciertoCalma : T().aciertoFrase));
    }
    actualizarHUD();

    // Los pasos corren en < 1.2 s (950 ms) sin frenar el siguiente
    correrPasos(st.cuenta, {
      duracionTotalMs: 950,
      incluirFrases: false,
      alTerminar: () => {
        sesion.continuar();
        sincronizarTodo();
      },
    });
  } else {
    sonido.tocarFallo(res.motivo === 'tiempo');
    if (st.modo === 'calma') {
      // En calma (guiadas y libres): nunca embiste ni hay golpe rojo; los pasos avanzan manualmente sin timeout
      dom.input.disabled = true;
      dom.btnConfirmar.disabled = true;
      controles.setOpcionesHabilitadas(false);
      mostrarPasoErrorCalma();
      return;
    }

    if (st.fase === 'forma' || st.fase === 'forma_repaso') {
      const pasoHueco = st.huecoForma?.paso;
      const puertaRef = st.puertaObj;
      fijarFrase(() => {
        const preg = textoPregunta(puertaRef, idioma, pasoHueco);
        return preg ? `${preg} · ${T().formaError}` : T().formaError;
      });
      controles.limpiar();
      controles.enfocar();
      return;
    }

    dom.input.disabled = true;
    dom.btnConfirmar.disabled = true;
    controles.setOpcionesHabilitadas(false);
    const respObj = st.cuenta.respuesta;
    const puertaRef = st.puertaObj;
    const fmtResp = () => (puertaRef.entrada.formato ? puertaRef.entrada.formato(respObj, idioma) : String(respObj));

    // Consecuencia visible: el fantasma embiste, la pantalla acusa el golpe, la vela suelta humo y todo se frena antes de explicar
    if (vista && vista.embestir) vista.embestir();
    if (dom.app) {
      dom.app.classList.remove('golpe-rojo');
      void dom.app.offsetWidth;
      dom.app.classList.add('golpe-rojo');
    }
    if (st.fase === 'guardian') {
      fijarFrase(() => T().guardianReinicia);
    } else if (res.motivo === 'tiempo') {
      fijarFrase(() => interpolar(T().falloTiempo, { resp: fmtResp() }));
    } else {
      fijarFrase(() => interpolar(T().falloIncorrecta, { resp: fmtResp() }));
    }
    actualizarHUD();

    // Breve freno dramático (460 ms) antes de explicar los pasos (se suspende si se pausa)
    cancelarAnimacion();
    const iniciarExplicacion = () => {
      if (sesion.obtenerEstado().estadoReloj === 'pausa') {
        animSuspendidaCb = iniciarExplicacion;
        return;
      }
      mostrarCuentaRef(() => textoCuenta(st.cuenta));
      if (vista && vista.setAmenaza) vista.setAmenaza(0);
      correrPasos(st.cuenta, {
        duracionTotalMs: Math.min(3200, Math.max(1600, st.cuenta.pasos.length * 750)),
        incluirFrases: true,
        alTerminar: () => {
          sesion.continuar();
          sincronizarTodo();
        },
      });
    };
    animSaltarCb = iniciarExplicacion;
    programarAnimacion(iniciarExplicacion, 460);
  }
}

function pausarUI() {
  const st = sesion.obtenerEstado();
  if (st.estadoReloj === 'pausa') return false;
  if (st.fase === 'portada' || st.fase === 'seleccion' || st.fase === 'fin') return false;
  fraseFnAntesDePausa = fraseFnActual;
  anuncioFnAntesDePausa = anuncioFnActual;
  cuentaRefFnAntesDePausa = cuentaRefFnActual;
  suspenderAnimacion();
  const ok = sesion.pausar();
  if (ok) {
    if (vista) vista.ocultarCuenta(true);
    mostrarCuentaRef('');
    anunciarLector('');
    fijarFrase(() => (st.modo === 'calma' ? T().pausaFraseCalma : T().pausaFrase));
    actualizarHUD();
  }
  return ok;
}

function reanudarUI() {
  const ok = sesion.reanudar();
  if (!ok) return false;
  if (vista) vista.ocultarCuenta(false);
  mostrarCuentaRef(cuentaRefFnAntesDePausa);
  fijarFrase(fraseFnAntesDePausa);
  anunciarLector(anuncioFnAntesDePausa);
  actualizarHUD();
  if (animSuspendidaCb) {
    reanudarAnimacion();
  } else {
    controles.enfocar();
  }
  return true;
}

function manejarConfirmar() {
  sonido.desbloquear();
  const st = sesion.obtenerEstado();

  // La pausa SIEMPRE va antes que animSaltarCb para no saltar pasos ni avanzar estando pausado
  if (st.estadoReloj === 'pausa') {
    reanudarUI();
    return;
  }

  if (st.fase === 'portada') {
    sesion.jugar();
    sincronizarTodo();
    return;
  }

  if (st.revisandoError) {
    avanzarPasoErrorUI();
    return;
  }

  if (animSaltarCb) {
    animSaltarCb();
    return;
  }

  if (st.esperandoContinuar) {
    sesion.continuar();
    sincronizarTodo();
    return;
  }

  const valorCrudo = dom.input.value;
  const res = sesion.responder(valorCrudo);
  if (!res.valida) {
    if (res.faltaResto) {
      fijarFrase(() => (res.cocienteCorrecto ? T().faltaRestoCalma : T().divisionResto));
      controles.enfocar();
      return;
    }
    if (st.modo === 'calma') {
      const vacia = !valorCrudo || !valorCrudo.trim();
      const tipo = st.puertaObj?.entrada?.tipo;
      if (tipo === 'opcion') fijarFrase(() => T().eligeDia);
      else if (vacia) fijarFrase(() => T().sinRespuesta);
      else if (tipo === 'cociente') fijarFrase(() => T().formatoCociente);
    }
    return; // vacía o ilegible: no cuenta como fallo
  }
  manejarResolucion(res);
}

function manejarEscape() {
  const st = sesion.obtenerEstado();
  if (st.fase === 'portada') {
    sesion.irASeleccion();
    sincronizarTodo();
    return;
  }
  if (st.fase === 'seleccion') return;
  if (st.fase === 'fin') {
    sesion.irASeleccion();
    sincronizarTodo();
    return;
  }
  if (st.estadoReloj === 'pausa') {
    reanudarUI();
  } else {
    pausarUI();
  }
}

function actualizarBarraTiempo() {
  const st = sesion.obtenerEstado();
  if (st.restanteMs === null || !st.plazoActualMs) return;
  const pct = Math.max(0, Math.min(100, (st.restanteMs / st.plazoActualMs) * 100));
  dom.barraTiempo.style.width = `${pct.toFixed(1)}%`;
  dom.barraTiempo.dataset.alerta = pct < 25 ? '1' : '0';
  if (vista && vista.setAmenaza) {
    vista.setAmenaza(Math.max(0, Math.min(1, st.transcurridoMs / st.plazoActualMs)));
  }
}

// Tick ligero del reloj (congela en pausa/mostrando/hidden)
relojInterval = setInterval(() => {
  const st = sesion.obtenerEstado();
  if (st.estadoReloj !== 'respondiendo') return;
  const vencido = sesion.tick();
  actualizarBarraTiempo();
  if (vencido) manejarResolucion(vencido);
}, 80);

// Ocultar la pestaña pausa el reloj y suspende cualquier animación de pasos (también en Forma)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    pausarUI();
  }
});

window.addEventListener('resize', () => {
  actualizarHUD();
});

// Atrapar Tab dentro del diálogo modal activo (pausa o fin)
window.addEventListener('keydown', (ev) => {
  if (ev.key !== 'Tab' || !modalActivo) return;
  const btns = botonesVisiblesEn(modalActivo);
  if (btns.length === 0) return;
  const primero = btns[0];
  const ultimo = btns[btns.length - 1];
  if (ev.shiftKey && document.activeElement === primero) {
    ev.preventDefault();
    ultimo.focus();
  } else if (!ev.shiftKey && document.activeElement === ultimo) {
    ev.preventDefault();
    primero.focus();
  }
});

// Botones UI
dom.btnJugar.addEventListener('click', () => {
  sonido.desbloquear();
  sonido.tocarTecla();
  marcarHistorialPartida();
  sesion.jugar();
  sincronizarTodo();
});

dom.btnConfirmar.addEventListener('click', manejarConfirmar);

if (dom.btnSiguientePaso) {
  dom.btnSiguientePaso.addEventListener('click', () => {
    sonido.desbloquear();
    sonido.tocarTecla();
    avanzarPasoErrorUI();
  });
}

dom.btnSaltarForma.addEventListener('click', () => {
  sonido.desbloquear();
  sonido.tocarTecla();
  cancelarAnimacion();
  sesion.saltarForma();
  sincronizarTodo();
});

dom.btnPausa.addEventListener('click', manejarEscape);

dom.btnPuertasHud.addEventListener('click', () => {
  sonido.desbloquear();
  sonido.tocarTecla();
  salirAPuertas();
});

dom.btnModoCalma.addEventListener('click', () => {
  sonido.tocarTecla();
  modoSeleccionado = 'calma';
  actualizarHUD();
});

dom.btnModoReloj.addEventListener('click', () => {
  sonido.tocarTecla();
  modoSeleccionado = 'reloj';
  actualizarHUD();
});

dom.btnBorrarAvance.addEventListener('click', () => {
  sonido.tocarTecla();
  confirmandoBorrado = true;
  avisoBorrado = false;
  actualizarHUD();
});

dom.btnConfirmarBorrar.addEventListener('click', () => {
  sonido.tocarTecla();
  confirmandoBorrado = false;
  const ok = borrarAvance();
  avance = leerAvance();
  avisoBorrado = ok;
  if (vista && vista.actualizarAvance) vista.actualizarAvance(avance);
  actualizarHUD();
});

dom.btnCancelarBorrar.addEventListener('click', () => {
  sonido.tocarTecla();
  confirmandoBorrado = false;
  actualizarHUD();
});

dom.btnReanudar.addEventListener('click', () => {
  reanudarUI();
});

dom.btnCambiarModoPausa.addEventListener('click', () => {
  sonido.desbloquear();
  sonido.tocarTecla();
  cancelarAnimacion();
  const st = sesion.obtenerEstado();
  const nuevoModo = st.modo === 'calma' ? 'reloj' : 'calma';
  modoSeleccionado = nuevoModo;
  sesion.elegirPuerta(st.puerta, { modo: nuevoModo });
  sincronizarTodo();
});

dom.btnPuertasPausa.addEventListener('click', () => {
  salirAPuertas();
});

dom.btnSeguirCalma.addEventListener('click', () => {
  sonido.desbloquear();
  sonido.tocarTecla();
  cancelarAnimacion();
  sesion.siguienteRondaCalma();
  sincronizarTodo();
});

dom.btnConReloj.addEventListener('click', () => {
  sonido.desbloquear();
  sonido.tocarTecla();
  cancelarAnimacion();
  modoSeleccionado = 'reloj';
  sesion.elegirPuerta(sesion.obtenerEstado().puerta, { modo: 'reloj' });
  sincronizarTodo();
});

dom.btnOtraVez.addEventListener('click', () => {
  sonido.desbloquear();
  cancelarAnimacion();
  const st = sesion.obtenerEstado();
  sesion.elegirPuerta(st.puerta, { modo: st.modo });
  sincronizarTodo();
});

dom.btnPuertasFin.addEventListener('click', () => {
  salirAPuertas();
});

window.addEventListener('popstate', () => {
  const st = sesion.obtenerEstado();
  if (st.fase !== 'portada' && st.fase !== 'seleccion') {
    salirAPuertas({ desdePopstate: true });
  }
});

dom.btnSonido.addEventListener('click', () => {
  sonido.alternar();
  actualizarHUD();
});

dom.btnIdioma.addEventListener('click', () => {
  idioma = idioma === 'es' ? 'en' : 'es';
  document.documentElement.lang = idioma;
  try { window.localStorage?.setItem('dojo-lang', idioma); } catch { /* bloqueado */ }
  if (vista) vista.cambiarIdioma(idioma);
  const st = sesion.obtenerEstado();
  if (st.puertaObj) {
    configurarControlesPuerta(st.puertaObj);
  }
  if (st.fase === 'seleccion') renderPuertasAccesibles();
  // Re-traduce al instante la frase visible, la etiqueta superior, #anuncio-sr y también lo guardado en pausa
  dom.frase.textContent = fraseFnActual() || '';
  if (st.estadoReloj !== 'pausa') {
    mostrarCuentaRef(cuentaRefFnActual);
    anunciarLector(anuncioFnActual);
  }
  actualizarHUD();
});

// Un toque en el escenario salta pasos solo si NO está pausado
dom.stage.addEventListener('click', () => {
  if (sesion.obtenerEstado().estadoReloj === 'pausa') return;
  if (animSaltarCb) animSaltarCb();
});

// Gancho de prueba automatizada SOLO cuando ?prueba=1 está en la URL
if (modoPrueba) {
  window.__dojo = {
    estado: () => sesion.obtenerEstado(),
    cuenta: () => sesion.obtenerEstado().cuenta,
    avance: () => avance,
    jugar: (opts) => { sesion.jugar(opts); sincronizarTodo(); return sesion.obtenerEstado(); },
    elegirPuerta: (id, opts) => { sesion.elegirPuerta(id, opts); sincronizarTodo(); return sesion.obtenerEstado(); },
    siguienteRondaCalma: () => { sesion.siguienteRondaCalma(); sincronizarTodo(); return sesion.obtenerEstado(); },
    irASeleccion: () => { cancelarAnimacion(); sesion.irASeleccion(); sincronizarTodo(); return sesion.obtenerEstado(); },
    saltarForma: () => { cancelarAnimacion(); sesion.saltarForma(); sincronizarTodo(); return sesion.obtenerEstado(); },
    responder: (txt) => {
      if (animSaltarCb) animSaltarCb();
      dom.input.value = String(txt);
      const r = sesion.responder(String(txt));
      if (r.valida) manejarResolucion(r);
      return r;
    },
    siguientePaso: () => avanzarPasoErrorUI(),
    continuar: () => {
      if (sesion.obtenerEstado().revisandoError) {
        return avanzarPasoErrorUI();
      }
      if (animSaltarCb) animSaltarCb();
      else { sesion.continuar(); sincronizarTodo(); }
      return sesion.obtenerEstado();
    },
    pausar: () => pausarUI(),
    reanudar: () => reanudarUI(),
  };
}

iniciarVista();
