/**
 * Conector principal del Dojo: une motor/sesion.js, arena Three.js (o fallback HTML),
 * sonido Web Audio, controles físicos/táctiles y HUD mínimo.
 * No hace aritmética ni decide reglas: todo vive en sesion.js y puertas/*.js.
 */

import { crearSesion } from './motor/sesion.js';
import { PUERTAS, puertasAbiertas } from './motor/registro.js';
import { TEXTOS, interpolar, textoPaso, textoPregunta } from './textos.js';
import { crearSonido } from './arena/sonido.js';
import { montarControles, debeHabilitarOpciones } from './arena/controles.js';
import { montarSimple } from './arena/simple.js';

const params = new URLSearchParams(window.location.search);
const modoPrueba = params.get('prueba') === '1';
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
  hudEstado: document.getElementById('hud-estado'),
  faseTag: document.getElementById('fase-tag'),
  progreso: document.getElementById('progreso'),
  velas: document.getElementById('velas'),
  racha: document.getElementById('racha'),
  barraTiempo: document.getElementById('tiempo-barra'),
  barraWrap: document.getElementById('tiempo-wrap'),
  btnSonido: document.getElementById('btn-sonido'),
  btnIdioma: document.getElementById('btn-idioma'),
  btnPausa: document.getElementById('btn-pausa'),
  cuentaRef: document.getElementById('cuenta-ref'),
  anuncioSr: document.getElementById('anuncio-sr'),
  frase: document.getElementById('frase'),
  panelPortada: document.getElementById('panel-portada'),
  btnJugar: document.getElementById('btn-jugar'),
  panelEntrada: document.getElementById('panel-entrada'),
  entradaFila: document.getElementById('entrada-fila'),
  input: document.getElementById('respuesta'),
  btnConfirmar: document.getElementById('btn-confirmar'),
  btnSaltarForma: document.getElementById('btn-saltar-forma'),
  keypad: document.getElementById('keypad'),
  opcionesDias: document.getElementById('opciones-dias'),
  panelPausa: document.getElementById('panel-pausa'),
  btnReanudar: document.getElementById('btn-reanudar'),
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

function elegirPuertaDesdeVista(puertaId, abierta) {
  sonido.desbloquear();
  if (!abierta) {
    sonido.tocarFallo(false);
    fijarFrase(() => T().selladaFrase);
    return;
  }
  sonido.tocarTecla();
  cancelarAnimacion();
  sesion.elegirPuerta(puertaId);
  sincronizarTodo();
}

async function iniciarVista() {
  const opts = {
    puertas: PUERTAS,
    idioma,
    onElegirPuerta: elegirPuertaDesdeVista,
    onContextoPerdido: () => {
      // Si se pierde WebGL, caemos limpiamente a la vista HTML sin perder la partida
      if (vista) vista.dispose();
      vista = montarSimple(dom.stage, { puertas: PUERTAS, idioma, onElegirPuerta: elegirPuertaDesdeVista });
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
    fijarFrase(() => textoPregunta(st.puertaObj, idioma, pasoHueco) || T().formaGuia);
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
  controles.poblarTeclado(ent.teclas || [], { tipo: ent.tipo || 'entero', opciones });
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
    anunciarLector(() => interpolar(T().anuncioHueco, { texto: textoCuenta(cuentaRef) }));
    if (st.fase === 'forma_repaso') {
      fijarFrase(() => T().sinVelasFrase);
    } else {
      fijarFrase('');
    }
    correrFormaHastaHueco(st);
  } else {
    const cuentaRef = st.cuenta;
    mostrarCuentaRef('');
    if (vista) vista.mostrarCuenta(st.cuenta.texto, { textoEn: st.cuenta.textoEn });
    anunciarLector(() => interpolar(T().anuncioCuenta, { texto: textoCuenta(cuentaRef) }));
    if (st.fase === 'guardian' && st.rachaGuardian === 0 && st.intentosGuardian === 0) {
      sonido.tocarGuardian();
      fijarFrase(() => T().guardianEntrada);
    } else if (st.fase === 'combate' && st.puestoCombate <= 3) {
      const cuentaRef = st.cuenta;
      const puertaRef = st.puertaObj;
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

  dom.btnJugar.textContent = textos.jugar;
  dom.btnConfirmar.textContent = textos.confirmar;
  dom.btnSaltarForma.textContent = textos.saltarForma;
  const pausado = st.estadoReloj === 'pausa';
  dom.btnPausa.textContent = pausado ? '▶' : '❚❚';
  dom.btnPausa.setAttribute('aria-label', pausado ? textos.reanudar : textos.pausa);
  dom.btnPausa.title = pausado ? textos.reanudar : textos.pausa;
  dom.btnReanudar.textContent = textos.reanudar;
  dom.btnPuertasPausa.textContent = textos.salirPuertas;
  dom.btnOtraVez.textContent = textos.otraVez;
  dom.btnPuertasFin.textContent = textos.salirPuertas;
  const conSonido = sonido.estaActivo();
  dom.btnSonido.textContent = '♪';
  dom.btnSonido.dataset.silencio = conSonido ? '0' : '1';
  dom.btnSonido.setAttribute('aria-label', conSonido ? textos.sonidoOn : textos.sonidoOff);
  dom.btnSonido.title = conSonido ? textos.sonidoOn : textos.sonidoOff;
  dom.btnIdioma.textContent = idioma.toUpperCase();
  dom.btnIdioma.setAttribute('aria-label', idioma === 'es' ? 'Idioma: Español' : 'Language: English');
  dom.input.placeholder = viendoPasoPrevio ? textos.miraPlaceholder : textos.inputPlaceholder;
  dom.fuentesNota.textContent = textos.fuentesNota;
  dom.fuentesNota.hidden = st.fase !== 'seleccion';

  const enJuego = st.fase === 'forma' || st.fase === 'combate' || st.fase === 'forma_repaso' || st.fase === 'guardian';
  controles.setOpcionesHabilitadas(debeHabilitarOpciones({
    fase: st.fase,
    tipoEntrada: st.puertaObj?.entrada?.tipo,
    estadoReloj: st.estadoReloj,
    esperandoContinuar: st.esperandoContinuar,
    animando: Boolean(animTimer || animSuspendidaCb),
  }));
  dom.panelPortada.hidden = st.fase !== 'portada';
  dom.panelEntrada.hidden = !enJuego || st.estadoReloj === 'pausa';
  dom.panelPausa.hidden = st.estadoReloj !== 'pausa';
  dom.panelFin.hidden = st.fase !== 'fin';
  // Sonido e idioma siempre visibles (también en portada); estado izquierdo oculto en portada
  dom.hudTop.hidden = false;
  dom.hudEstado.hidden = st.fase === 'portada';
  dom.btnSaltarForma.hidden = !(st.fase === 'forma' || st.fase === 'forma_repaso');
  dom.btnPausa.hidden = !enJuego;

  const usaReloj = st.fase === 'combate' || st.fase === 'guardian';
  dom.barraWrap.hidden = !usaReloj;
  dom.velas.hidden = !usaReloj;
  dom.racha.hidden = !usaReloj;

  if (st.fase === 'forma') dom.faseTag.textContent = textos.faseForma;
  else if (st.fase === 'forma_repaso') dom.faseTag.textContent = textos.faseRepaso;
  else if (st.fase === 'combate') dom.faseTag.textContent = textos.faseCombate;
  else if (st.fase === 'guardian') dom.faseTag.textContent = textos.faseGuardian;
  else if (st.fase === 'seleccion') dom.faseTag.textContent = textos.puertas;
  else if (st.fase === 'fin') dom.faseTag.textContent = textos.finTitulo;

  if (st.fase === 'combate') {
    dom.progreso.textContent = interpolar(textos.puestoDe, { n: st.puestoCombate, total: st.totalPuestos });
  } else if (st.fase === 'guardian') {
    dom.progreso.textContent = interpolar(textos.guardianRacha, { n: st.rachaGuardian, obj: st.guardianObjetivo });
  } else {
    dom.progreso.textContent = '';
  }

  renderVelas(st.velas, st.maxVelas);
  const rachaVal = st.fase === 'guardian' ? st.rachaGuardian : st.rachaCombate;
  dom.racha.textContent = rachaVal > 0 ? `×${rachaVal}` : '';
  dom.racha.setAttribute('aria-label', rachaVal > 0 ? interpolar(textos.racha, { n: rachaVal }) : '');
  dom.racha.dataset.activa = rachaVal > 0 ? '1' : '0';
  if (st.estadoReloj === 'pausa' || !enJuego) mostrarCuentaRef('');

  if (st.fase === 'fin' && st.resumenFinal) {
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

function sincronizarTodo() {
  const st = sesion.obtenerEstado();
  actualizarHUD();

  if (st.fase === 'portada') {
    controles.limpiar();
    viendoPasoPrevio = false;
    if (vista) {
      vista.prepararCombate({ guardian: false });
      vista.mostrarCuenta('47 + 38');
      vista.fijarRacha(1);
    }
    anunciarLector('');
    fijarFrase(() => T().portadaFrase);
    return;
  }

  if (st.fase === 'seleccion') {
    controles.limpiar();
    viendoPasoPrevio = false;
    if (vista) vista.mostrarPuertas(true);
    const nAbiertas = puertasAbiertas().length;
    anunciarLector('');
    fijarFrase(() => (esTactil() ? T().seleccionFraseTactil : interpolar(T().seleccionFrase, { n: nAbiertas })));
    return;
  }

  if (st.fase === 'fin') {
    controles.limpiar();
    viendoPasoPrevio = false;
    sonido.tocarVictoria();
    if (vista) vista.fijarRacha(6);
    anunciarLector(() => T().finTitulo);
    fijarFrase('');
    return;
  }

  presentarCuentaActual();
}

function manejarResolucion(res) {
  const st = sesion.obtenerEstado();
  const textos = T();
  const trazo = (st.puertaObj.textos[idioma] || st.puertaObj.textos.es).trazo || 'derecha';

  if (res.acierto) {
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
      fijarFrase(() => textoPaso(puertaRef, idioma, pasoHueco) || T().aciertoFrase);
    } else {
      fijarFrase(() => T().aciertoFrase);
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
    // Consecuencia visible: el fantasma embiste, la pantalla acusa el golpe, la vela suelta humo y todo se frena antes de explicar
    if (vista && vista.embestir) vista.embestir();
    if (dom.app) {
      dom.app.classList.remove('golpe-rojo');
      void dom.app.offsetWidth;
      dom.app.classList.add('golpe-rojo');
    }
    const respObj = st.cuenta.respuesta;
    const puertaRef = st.puertaObj;
    const fmtResp = () => (puertaRef.entrada.formato ? puertaRef.entrada.formato(respObj, idioma) : String(respObj));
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
    fijarFrase(() => T().pausaFrase);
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

  if (animSaltarCb) {
    animSaltarCb();
    return;
  }

  if (st.esperandoContinuar) {
    sesion.continuar();
    sincronizarTodo();
    return;
  }

  const res = sesion.responder(dom.input.value);
  if (!res.valida) return; // vacía o ilegible: no cuenta como fallo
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

// Botones UI
dom.btnJugar.addEventListener('click', () => {
  sonido.desbloquear();
  sonido.tocarTecla();
  sesion.jugar();
  sincronizarTodo();
});

dom.btnConfirmar.addEventListener('click', manejarConfirmar);

dom.btnSaltarForma.addEventListener('click', () => {
  sonido.desbloquear();
  sonido.tocarTecla();
  cancelarAnimacion();
  sesion.saltarForma();
  sincronizarTodo();
});

dom.btnPausa.addEventListener('click', manejarEscape);

dom.btnReanudar.addEventListener('click', () => {
  reanudarUI();
});

dom.btnPuertasPausa.addEventListener('click', () => {
  cancelarAnimacion();
  sesion.irASeleccion();
  sincronizarTodo();
});

dom.btnOtraVez.addEventListener('click', () => {
  sonido.desbloquear();
  sesion.jugar();
  sincronizarTodo();
});

dom.btnPuertasFin.addEventListener('click', () => {
  sesion.irASeleccion();
  sincronizarTodo();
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
  if (st.puertaObj?.entrada?.tipo === 'opcion') {
    configurarControlesPuerta(st.puertaObj);
  }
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
    jugar: () => { sesion.jugar(); sincronizarTodo(); return sesion.obtenerEstado(); },
    elegirPuerta: (id) => { sesion.elegirPuerta(id); sincronizarTodo(); return sesion.obtenerEstado(); },
    irASeleccion: () => { cancelarAnimacion(); sesion.irASeleccion(); sincronizarTodo(); return sesion.obtenerEstado(); },
    saltarForma: () => { cancelarAnimacion(); sesion.saltarForma(); sincronizarTodo(); return sesion.obtenerEstado(); },
    responder: (txt) => {
      if (animSaltarCb) animSaltarCb();
      dom.input.value = String(txt);
      const r = sesion.responder(String(txt));
      if (r.valida) manejarResolucion(r);
      return r;
    },
    continuar: () => {
      if (animSaltarCb) animSaltarCb();
      else { sesion.continuar(); sincronizarTodo(); }
      return sesion.obtenerEstado();
    },
    pausar: () => pausarUI(),
    reanudar: () => reanudarUI(),
  };
}

iniciarVista();
