/**
 * Controlador principal de Dojo Code («banana»).
 * Une el motor V2 de Turing (pares, retos, traducciones + foco + simular),
 * la escena 3D (palabra única flotando, hilos de luz, bolsa de fichas, estela)
 * y el sonido compartido (/dojo/comun/sonido.js).
 */

import { crearRng } from '../comun/azar.js';
import { crearSonido } from '../comun/sonido.js';
import { detectarIdiomaInicial, guardarIdioma } from '../comun/foco.js';
import { crearHistorialDojo } from '../comun/historial.js';
import { FIN, generar, contar } from './motor/pares.js';
import { reto, parecido, comprobar } from './motor/retos.js';
import { TRADUCCIONES, formatearTabla, simular } from './motor/traducciones.js';
import { leerAvance, registrarAvance, borrarAvance, tieneAvance, puestoParaReanudar } from './motor/avance.js';
import { TEXTOS, interpolar, formatearPremioReto4, textoPasoReto5, textoPremioReto5, notaLenguajeCodigo } from './textos.js';
import { montarSimpleCode } from './arena/simple.js';

const LENGUAJES_DESTINO = ['go', 'rust', 'cpp'];

const params = new URLSearchParams(window.location.search);
const modoPrueba = params.get('prueba') === '1';
const seedParam = Number(params.get('seed'));
const semillaBase = Number.isFinite(seedParam) && seedParam > 0 ? seedParam : Math.floor(Date.now() % 100000) + 7;

let idioma = detectarIdiomaInicial();
const T = () => TEXTOS[idioma] || TEXTOS.es;
const sonido = crearSonido();

const dom = {
  stage: document.getElementById('code-stage'),
  capaLetras: document.getElementById('capa-letras'),
  arenaEstela: document.getElementById('arena-estela'),
  linkDojos: document.getElementById('link-dojos'),
  btnSalirPortada: document.getElementById('btn-salir-portada'),
  hudTag: document.getElementById('hud-tag'),
  hudProgreso: document.getElementById('hud-progreso'),
  progresoVis: document.getElementById('progreso-vis'),
  progresoSr: document.getElementById('progreso-sr'),
  btnSonido: document.getElementById('btn-sonido'),
  btnIdioma: document.getElementById('btn-idioma'),
  anuncioSr: document.getElementById('anuncio-sr'),
  panelPortada: document.getElementById('panel-portada'),
  portadaKicker: document.getElementById('portada-kicker'),
  portadaTitulo: document.getElementById('portada-titulo'),
  btnJugar: document.getElementById('btn-jugar'),
  btnEmpezarNuevo: document.getElementById('btn-empezar-nuevo'),
  avanceBar: document.getElementById('avance-bar'),
  avanceNota: document.getElementById('avance-nota'),
  btnBorrarAvance: document.getElementById('btn-borrar-avance'),
  avanceConfirmar: document.getElementById('avance-confirmar'),
  btnConfirmarBorrar: document.getElementById('btn-confirmar-borrar'),
  btnCancelarBorrar: document.getElementById('btn-cancelar-borrar'),
  panelReto: document.getElementById('panel-reto'),
  frase: document.getElementById('frase'),
  zonaTrabajo: document.getElementById('zona-trabajo'),
  panelError: document.getElementById('panel-error'),
  errorTexto: document.getElementById('error-texto'),
  btnSiguientePaso: document.getElementById('btn-siguiente-paso'),
  btnParecida: document.getElementById('btn-parecida'),
  barraAccion: document.getElementById('barra-accion'),
  btnComprobar: document.getElementById('btn-comprobar'),
  panelFin: document.getElementById('panel-fin'),
  finTitulo: document.getElementById('fin-titulo'),
  finSub: document.getElementById('fin-sub'),
  btnSeguirFin: document.getElementById('btn-seguir-fin'),
  btnOtraVez: document.getElementById('btn-otra-vez'),
};

let vista = null;
let rng = crearRng(semillaBase);
let fase = 'portada'; // 'portada' | 'jugando' | 'fin'
let puesto = 1;
let lenguajeDestino = 'go';
let nivelHuecoExtra = null;
let retoActual = null;
let opcionesBarajadas = [];
let bolsaActivaIdx = 0; // En reto 6: una bolsa a la vez
let enlaceActivo = null;
let mostrarProgramaCompleto = false;
let respuestaUsuario = null;
let genResultado = null;
let genAnimTimer = null;
let premioTimer = null;
let esperandoPremio = false;
let revisandoError = false;
let pasoErrorIdx = 0;
let ultimoErrorDonde = null;
let avance = leerAvance();

function esMovilViewport() {
  return typeof window !== 'undefined' && window.innerWidth <= 760;
}

function esReducido() {
  return typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function anunciar(msg) {
  if (dom.anuncioSr) dom.anuncioSr.textContent = msg;
}

function fmtSimbolo(s) {
  return s === FIN ? T().finEtiqueta : s;
}

function fmtSimboloError(s) {
  if (s === FIN) return T().finEtiqueta;
  return idioma === 'en' ? `"${s}"` : `«${s}»`;
}

function fmtTablaLocalizada(tabla) {
  const txt = formatearTabla(tabla).trim().replace(/\n/g, ' · ');
  if (idioma === 'en' && /\bFIN=/.test(txt)) {
    return `${txt} (FIN means END)`;
  }
  return txt;
}

function rangoVisibleCodigo(tr, esDestino, huecoActivo, enlaceObjetivo) {
  if (mostrarProgramaCompleto) {
    return { desde: 1, hasta: tr.lineas.length };
  }
  if (!esMovilViewport()) {
    return { desde: tr.foco?.desde ?? 1, hasta: tr.foco?.hasta ?? tr.lineas.length };
  }
  // En celular: mostrar primero la pareja (la línea clave ± 1 vecina)
  let centro = -1;
  if (esDestino) {
    centro = tr.lineas.findIndex((l) => l.partes.some((p) => p.hueco === huecoActivo));
  } else {
    centro = tr.lineas.findIndex((l) => l.partes.some((p) => p.hueco === huecoActivo));
    if (centro < 0 && enlaceObjetivo) {
      centro = tr.lineas.findIndex((l) => l.partes.some((p) => p.enlace === enlaceObjetivo));
    }
  }
  if (centro < 0) {
    return { desde: tr.foco?.desde ?? 1, hasta: tr.foco?.hasta ?? tr.lineas.length };
  }
  const num = centro + 1;
  return { desde: Math.max(1, num - 1), hasta: Math.min(tr.lineas.length, num + 1) };
}

function nombreLang(l) {
  return TRADUCCIONES[l]?.nombre || l;
}

function cancelarAnimaciones() {
  if (genAnimTimer) {
    clearInterval(genAnimTimer);
    genAnimTimer = null;
  }
  if (premioTimer) {
    clearTimeout(premioTimer);
    premioTimer = null;
  }
  esperandoPremio = false;
}

function textoEnunciado(r) {
  const t = T();
  const clave = r.tipo === 'codigo_hueco' ? (r.datos?.hueco || 'indice') : r.puesto;
  const tpl = t.enunciado[clave] || t.enunciado.linea;
  return interpolar(tpl, {
    palabra: r.palabra,
    objetivo: r.datos?.objetivo || '',
    letra: r.datos?.letra || '',
    lang: nombreLang(lenguajeDestino),
  });
}

function normalizarSangria(txt) {
  if (!esMovilViewport()) return txt;
  return String(txt || '').replace(/^( {4})+/g, (m) => '  '.repeat(m.length / 4));
}

function renderCapaLetras(proyecciones) {
  if (!dom.capaLetras) return;
  dom.capaLetras.innerHTML = '';
  if (fase !== 'jugando' || !retoActual || retoActual.tipo !== 'tocar') return;

  proyecciones.forEach((box) => {
    if (box.esFin) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'letra-hit';
    btn.style.left = `${box.left}px`;
    btn.style.top = `${box.top}px`;
    btn.style.width = `${box.width}px`;
    btn.style.height = `${box.height}px`;
    btn.textContent = box.ch;
    btn.setAttribute('aria-label', `${box.ch} (#${box.idx + 1})`);
    btn.setAttribute('aria-pressed', respuestaUsuario instanceof Set && respuestaUsuario.has(box.idx) ? 'true' : 'false');
    btn.addEventListener('click', () => {
      if (revisandoError || esperandoPremio) return;
      sonido.tocarTecla();
      if (respuestaUsuario.has(box.idx)) {
        respuestaUsuario.delete(box.idx);
      } else {
        respuestaUsuario.add(box.idx);
      }
      ultimoErrorDonde = null;
      actualizarEscena();
    });
    dom.capaLetras.appendChild(btn);
  });
}

function actualizarEscena() {
  if (!vista) return;

  if (fase === 'portada') {
    vista.limpiarHilos();
    vista.mostrarBolsa(false);
    dom.arenaEstela.hidden = true;
    vista.mostrarPalabra('banana', { resaltados: [1, 3, 5], onProyeccion: renderCapaLetras });
    return;
  }

  if (fase === 'fin') {
    vista.limpiarHilos();
    vista.mostrarBolsa(true);
    dom.arenaEstela.hidden = true;
    vista.mostrarPalabra('banana', { resaltados: [0, 1, 2, 3, 4, 5], mostrarFin: true, etiquetaFin: T().finEtiqueta });
    return;
  }

  if (!retoActual) return;
  const r = retoActual;
  const mostrarFin = r.tipo === 'fila_fin' || r.tipo === 'sortear_fin' || r.tipo === 'tabla_completa' || r.tipo === 'codigo_hueco';

  let resaltados = [];
  let errores = [];
  if (r.tipo === 'tocar') {
    resaltados = respuestaUsuario instanceof Set ? [...respuestaUsuario] : [];
    if (ultimoErrorDonde) {
      errores = [...(ultimoErrorDonde.falta || []), ...(ultimoErrorDonde.sobra || [])];
    }
  } else if (r.tipo === 'siguientes') {
    resaltados = r.datos.posiciones || [];
    if (ultimoErrorDonde && Number.isInteger(ultimoErrorDonde.pos)) errores = [ultimoErrorDonde.pos];
  } else if (r.tipo === 'fila_fin') {
    resaltados = Array.from(r.palabra).map((c, i) => (c === r.datos.letra ? i : -1)).filter((i) => i >= 0);
  } else if (r.tipo === 'tabla_completa') {
    const letraAct = (r.datos.letras || [])[bolsaActivaIdx];
    resaltados = Array.from(r.palabra).map((c, i) => (c === letraAct ? i : -1)).filter((i) => i >= 0);
  }

  vista.mostrarPalabra(r.palabra, {
    resaltados,
    errores,
    mostrarFin,
    etiquetaFin: T().finEtiqueta,
    onProyeccion: renderCapaLetras,
  });

  // Hilos de luz en retos 1 y 2 (y al señalar error de par)
  vista.limpiarHilos();
  if (r.tipo === 'tocar' && respuestaUsuario instanceof Set) {
    for (const idx of respuestaUsuario) {
      vista.mostrarHilo(idx, idx + 1 < r.palabra.length ? idx + 1 : null);
    }
  } else if (r.tipo === 'siguientes') {
    for (const idx of r.datos.posiciones) {
      vista.mostrarHilo(idx, idx + 1 < r.palabra.length ? idx + 1 : null);
    }
  } else if (revisandoError && ultimoErrorDonde?.de) {
    const idxPar = r.palabra.indexOf(ultimoErrorDonde.de);
    if (idxPar >= 0) {
      vista.mostrarHilo(idxPar, idxPar + 1 < r.palabra.length ? idxPar + 1 : null);
    }
  }

  const usarBolsa = r.tipo === 'fila_fin' || r.tipo === 'sortear_fin' || r.tipo === 'tabla_completa';
  vista.mostrarBolsa(usarBolsa);
}

function inicializarRespuesta(r) {
  genResultado = null;
  enlaceActivo = null;
  bolsaActivaIdx = 0;
  mostrarProgramaCompleto = false;
  dom.arenaEstela.hidden = true;
  dom.arenaEstela.textContent = '';

  if (r.datos?.opciones) {
    opcionesBarajadas = rng.mezclar(r.datos.opciones);
  } else {
    opcionesBarajadas = [];
  }

  if (r.tipo === 'tocar') return new Set();
  if (r.tipo === 'siguientes') return r.datos.posiciones.map(() => undefined);
  if (r.tipo === 'por_que_no_para' || r.tipo === 'sortear_fin' || r.tipo === 'codigo_hueco') return null;
  if (r.tipo === 'fila_fin') return {};
  if (r.tipo === 'tabla_completa') {
    const obj = {};
    for (const de of r.datos.letras || []) obj[de] = {};
    return obj;
  }
  return null;
}

function actualizarHUD() {
  const t = T();
  document.documentElement.lang = idioma;
  document.title = t.tituloDoc;
  dom.linkDojos.textContent = t.volverDojos;
  dom.linkDojos.setAttribute('aria-label', t.volverDojosAria);
  dom.linkDojos.hidden = fase === 'jugando';
  dom.btnSalirPortada.textContent = t.volverPortada;
  dom.btnSalirPortada.setAttribute('aria-label', t.volverPortadaAria);
  dom.btnSalirPortada.hidden = fase !== 'jugando';
  dom.btnIdioma.textContent = t.idiomaBtn;
  dom.btnIdioma.setAttribute('aria-label', t.cambiarIdioma);
  dom.btnSonido.setAttribute('aria-label', sonido.estaActivo() ? t.sonidoOn : t.sonidoOff);
  dom.btnSonido.textContent = sonido.estaActivo() ? '♪' : '✕';

  dom.portadaKicker.textContent = t.kicker;
  dom.portadaTitulo.textContent = t.portadaTitulo;
  const nReanudar = puestoParaReanudar(avance);
  if (nReanudar >= 2) {
    dom.btnJugar.textContent = interpolar(t.seguirEnReto, { n: nReanudar });
    dom.btnEmpezarNuevo.textContent = t.empezarNuevo;
    dom.btnEmpezarNuevo.hidden = false;
  } else {
    dom.btnJugar.textContent = t.jugar;
    dom.btnEmpezarNuevo.hidden = true;
  }

  dom.btnBorrarAvance.textContent = t.borrarAvance;
  dom.btnConfirmarBorrar.textContent = t.confirmarBorrar;
  dom.btnCancelarBorrar.textContent = t.cancelar;
  if (tieneAvance(avance)) {
    dom.avanceBar.hidden = false;
    dom.avanceNota.textContent = avance.bananaCompletada
      ? t.avanceCompleto
      : interpolar(t.avanceGuardado, { n: avance.mejorPuesto });
  } else {
    dom.avanceBar.hidden = true;
    dom.avanceConfirmar.hidden = true;
  }

  dom.panelPortada.hidden = fase !== 'portada';
  dom.panelReto.hidden = fase !== 'jugando';
  dom.panelFin.hidden = fase !== 'fin';

  const enJuego = fase === 'jugando' && retoActual;
  dom.hudTag.hidden = !enJuego;
  dom.hudProgreso.hidden = !enJuego;

  if (enJuego) {
    dom.hudTag.textContent = puesto <= 2 ? t.guiado : t.calma;
    dom.progresoVis.textContent = interpolar(t.puestoCorto, { n: puesto, total: 8 });
    dom.progresoSr.textContent = interpolar(t.puestoDe, { n: puesto, total: 8 });
    if (!esperandoPremio) {
      dom.frase.classList.remove('premio');
      dom.frase.textContent = textoEnunciado(retoActual);
    }
    dom.btnComprobar.textContent = t.comprobar;
    dom.btnSiguientePaso.textContent = t.siguientePaso;
    dom.btnParecida.textContent = t.probarParecida;
  }

  if (fase === 'fin') {
    dom.finTitulo.textContent = t.finTitulo;
    dom.finSub.textContent = t.finSub;
    dom.btnSeguirFin.textContent = t.finSeguir;
    dom.btnOtraVez.textContent = t.finOtraVez;
  }
}

function animarEstela(res, { esSinFin = false } = {}) {
  cancelarAnimaciones();
  dom.arenaEstela.hidden = false;
  dom.arenaEstela.className = 'arena-estela';

  const pasos = res.pasos || [];
  if (esReducido() || modoPrueba) {
    pintarEstelaFinal(res, esSinFin);
    return;
  }

  let idx = 0;
  let texto = retoActual.palabra[0];
  dom.arenaEstela.textContent = texto;

  const intervalo = esSinFin ? 65 : 150;
  genAnimTimer = setInterval(() => {
    if (idx >= pasos.length) {
      clearInterval(genAnimTimer);
      genAnimTimer = null;
      pintarEstelaFinal(res, esSinFin);
      return;
    }
    const p = pasos[idx];
    idx += 1;
    if (p.elegida === FIN) {
      if (vista) {
        vista.sacarFicha(FIN, { esFin: true, etiquetaFin: T().finEtiqueta });
        vista.pulsar('fin');
      }
      sonido.tocarCorte(5);
      clearInterval(genAnimTimer);
      genAnimTimer = null;
      pintarEstelaFinal(res, esSinFin);
      return;
    }
    texto += p.elegida;
    dom.arenaEstela.textContent = texto;
    sonido.tocarTecla();
    if (vista && !esSinFin) vista.sacarFicha(p.elegida, { esFin: false });
  }, intervalo);
}

function pintarEstelaFinal(res, esSinFin) {
  dom.arenaEstela.innerHTML = '';
  dom.arenaEstela.appendChild(document.createTextNode(res.texto));
  if (esSinFin || res.paro === 'tope') {
    dom.arenaEstela.className = 'arena-estela tope';
    const tag = document.createElement('span');
    tag.className = 'estela-corte';
    tag.textContent = `| ${retoActual.datos.tope || 24}`;
    dom.arenaEstela.appendChild(tag);
    if (vista) vista.pulsar('tope');
    sonido.tocarFallo();
  } else {
    dom.arenaEstela.className = 'arena-estela fin';
    const tag = document.createElement('span');
    tag.className = 'estela-fin';
    tag.textContent = T().finEtiqueta;
    dom.arenaEstela.appendChild(tag);
    if (vista) vista.pulsar('fin');
  }
}

function meterFichaEnBolsa(bolsaObj, simbolo) {
  bolsaObj[simbolo] = (bolsaObj[simbolo] || 0) + 1;
  sonido.tocarTecla();
  if (vista) vista.soltarFicha(simbolo, { esFin: simbolo === FIN, etiquetaFin: T().finEtiqueta });
  ultimoErrorDonde = null;
  renderZonaTrabajo();
}

function quitarFichaDeBolsa(bolsaObj, simbolo) {
  if (!bolsaObj[simbolo]) return;
  bolsaObj[simbolo] -= 1;
  if (bolsaObj[simbolo] <= 0) delete bolsaObj[simbolo];
  sonido.tocarTecla();
  ultimoErrorDonde = null;
  renderZonaTrabajo();
}

function renderBolsaInteractiva(letra, bolsaObj, simbolosDisponibles) {
  const t = T();
  const zona = document.createElement('div');
  zona.className = 'bolsa-zona';

  const cont = document.createElement('div');
  cont.className = 'bolsa-contenido';
  cont.setAttribute('aria-label', interpolar(t.bolsaDe, { letra }));
  cont.addEventListener('dragover', (e) => {
    e.preventDefault();
    cont.classList.add('drag-over');
  });
  cont.addEventListener('dragleave', () => cont.classList.remove('drag-over'));
  cont.addEventListener('drop', (e) => {
    e.preventDefault();
    cont.classList.remove('drag-over');
    if (revisandoError || esperandoPremio) return;
    const sim = e.dataTransfer?.getData('text/plain');
    if (sim && simbolosDisponibles.includes(sim)) {
      meterFichaEnBolsa(bolsaObj, sim);
    }
  });

  const fichasList = [];
  for (const [sim, n] of Object.entries(bolsaObj)) {
    for (let k = 0; k < n; k++) fichasList.push(sim);
  }

  if (fichasList.length === 0) {
    const empty = document.createElement('span');
    empty.className = 'bolsa-vacia';
    empty.textContent = t.bolsaVacia;
    cont.appendChild(empty);
  } else {
    fichasList.forEach((sim) => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'ficha-en-bolsa' + (sim === FIN ? ' fin' : '');
      chip.textContent = `${fmtSimbolo(sim)} ×`;
      chip.setAttribute('aria-label', interpolar(t.quitarFicha, { simbolo: fmtSimbolo(sim) }));
      chip.addEventListener('click', () => {
        if (revisandoError || esperandoPremio) return;
        quitarFichaDeBolsa(bolsaObj, sim);
      });
      cont.appendChild(chip);
    });
  }
  zona.appendChild(cont);

  const bandeja = document.createElement('div');
  bandeja.className = 'bandeja-fichas';
  simbolosDisponibles.forEach((sim) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ficha-soltar' + (sim === FIN ? ' fin' : '');
    b.draggable = true;
    b.textContent = `+ ${fmtSimbolo(sim)}`;
    b.setAttribute('aria-label', interpolar(t.agregarFicha, { simbolo: fmtSimbolo(sim), letra }));
    b.addEventListener('dragstart', (e) => {
      e.dataTransfer?.setData('text/plain', sim);
    });
    b.addEventListener('click', () => {
      if (revisandoError || esperandoPremio) return;
      meterFichaEnBolsa(bolsaObj, sim);
    });
    bandeja.appendChild(b);
  });
  zona.appendChild(bandeja);

  return zona;
}

function renderZonaTrabajo() {
  dom.zonaTrabajo.innerHTML = '';
  if (!retoActual) return;
  const r = retoActual;
  const t = T();
  dom.panelReto.classList.toggle('modo-codigo', r.tipo === 'codigo_hueco');

  // Reto 1: solo se toca la palabra del aire (cero cuadritos duplicados)
  if (r.tipo === 'tocar') {
    return;
  }

  // Reto 2: elegir qué letra sigue a cada posición (sin repetir la palabra arriba)
  if (r.tipo === 'siguientes') {
    const opcionesBase = [...new Set([...Array.from(r.palabra).filter((c) => c !== r.datos.objetivo), null])];
    const slots = document.createElement('div');
    slots.className = 'slots-lista';
    r.datos.posiciones.forEach((pos, slotIdx) => {
      const card = document.createElement('div');
      card.className = 'slot-card';
      if (ultimoErrorDonde && ultimoErrorDonde.i === slotIdx) card.classList.add('error-mark');
      const head = document.createElement('div');
      head.className = 'slot-head';
      head.textContent = `#${slotIdx + 1} · ${r.datos.objetivo} → ?`;
      card.appendChild(head);

      const opts = document.createElement('div');
      opts.className = 'slot-opts';
      opcionesBase.forEach((val) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'chip-opt';
        b.textContent = val === null ? t.nada : val;
        b.setAttribute('aria-pressed', respuestaUsuario[slotIdx] === val ? 'true' : 'false');
        b.addEventListener('click', () => {
          if (revisandoError || esperandoPremio) return;
          sonido.tocarTecla();
          respuestaUsuario[slotIdx] = val;
          ultimoErrorDonde = null;
          renderZonaTrabajo();
        });
        opts.appendChild(b);
      });
      card.appendChild(opts);
      slots.appendChild(card);
    });
    dom.zonaTrabajo.appendChild(slots);
    return;
  }

  // Retos 3 y 5: botón para escribir en la arena + opciones barajadas
  if (r.tipo === 'por_que_no_para' || r.tipo === 'sortear_fin') {
    const btnRun = document.createElement('button');
    btnRun.type = 'button';
    btnRun.className = 'btn-secundario';
    btnRun.textContent = r.tipo === 'por_que_no_para' ? t.dejarEscribir : t.sortearTodo;
    btnRun.addEventListener('click', () => {
      if (revisandoError || esperandoPremio) return;
      if (r.tipo === 'por_que_no_para') {
        const tablaSinFin = contar(r.palabra, { fin: false });
        genResultado = generar(tablaSinFin, r.palabra[0], rng, { tope: r.datos.tope || 24 });
        animarEstela(genResultado, { esSinFin: true });
      } else {
        // Un solo sorteo real por pulsación (sin descartar ni reintentar)
        genResultado = generar(r.datos.tabla, r.palabra[0], rng, { tope: r.datos.tope || 24 });
        animarEstela(genResultado, { esSinFin: false });
      }
      renderZonaTrabajo();
    });
    dom.zonaTrabajo.appendChild(btnRun);

    const lista = document.createElement('div');
    lista.className = r.tipo === 'sortear_fin' ? 'codigo-opciones' : 'opciones-lista';
    opcionesBarajadas.forEach((opVal) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = r.tipo === 'sortear_fin' ? 'codigo-opt-btn' : 'opcion-btn';
      b.textContent = r.tipo === 'sortear_fin' ? fmtSimbolo(opVal) : (t.opciones[opVal] || opVal);
      b.setAttribute('aria-pressed', respuestaUsuario === opVal ? 'true' : 'false');
      b.addEventListener('click', () => {
        if (revisandoError || esperandoPremio) return;
        sonido.tocarTecla();
        respuestaUsuario = opVal;
        renderZonaTrabajo();
      });
      lista.appendChild(b);
    });
    dom.zonaTrabajo.appendChild(lista);
    return;
  }

  // Reto 4: fichas que caen en la bolsa de una letra (sin - 0 +)
  if (r.tipo === 'fila_fin') {
    const simbolos = [...new Set([...Array.from(r.palabra), FIN])];
    dom.zonaTrabajo.appendChild(renderBolsaInteractiva(r.datos.letra, respuestaUsuario, simbolos));
    return;
  }

  // Reto 6: UNA bolsa a la vez (cabe completo en 640 px en celular)
  if (r.tipo === 'tabla_completa') {
    const letras = r.datos.letras || [];
    const nav = document.createElement('div');
    nav.className = 'bolsas-nav';
    letras.forEach((de, i) => {
      const nFichas = Object.values(respuestaUsuario[de] || {}).reduce((a, b) => a + b, 0);
      const pill = document.createElement('button');
      pill.type = 'button';
      pill.className = 'bolsa-pill' + (i === bolsaActivaIdx ? ' activa' : '') + (nFichas > 0 ? ' lista' : '');
      pill.textContent = `${de} (${nFichas})`;
      pill.addEventListener('click', () => {
        if (revisandoError || esperandoPremio) return;
        sonido.tocarTecla();
        bolsaActivaIdx = i;
        renderZonaTrabajo();
        actualizarEscena();
      });
      nav.appendChild(pill);
    });
    dom.zonaTrabajo.appendChild(nav);

    const letraActual = letras[bolsaActivaIdx] || letras[0];
    const simbolos = [...new Set([...Array.from(r.palabra), FIN])];
    dom.zonaTrabajo.appendChild(renderBolsaInteractiva(letraActual, respuestaUsuario[letraActual], simbolos));
    return;
  }

  // Retos 7 y 8 (`codigo_hueco`): foco de Turing V2 + sangría 2 espacios en móvil + simular()
  const topBar = document.createElement('div');
  topBar.className = 'codigo-topbar';

  const tabs = document.createElement('div');
  tabs.className = 'lang-tabs';
  tabs.setAttribute('role', 'group');
  LENGUAJES_DESTINO.forEach((l) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'lang-tab';
    b.textContent = nombreLang(l);
    b.setAttribute('aria-pressed', lenguajeDestino === l ? 'true' : 'false');
    b.addEventListener('click', () => {
      if (revisandoError || esperandoPremio || lenguajeDestino === l) return;
      sonido.tocarTecla();
      lenguajeDestino = l;
      const trNuevo = TRADUCCIONES[lenguajeDestino];
      const hNuevo = trNuevo.huecos[r.datos.hueco];
      retoActual = {
        ...retoActual,
        lenguaje: lenguajeDestino,
        datos: {
          ...retoActual.datos,
          lenguaje: lenguajeDestino,
          opciones: hNuevo.opciones.slice(),
          explicaciones: { ...hNuevo.explicaciones },
          comentarioClave: trNuevo.comentarioClave,
        },
        respuesta: hNuevo.correcta,
      };
      opcionesBarajadas = rng.mezclar(hNuevo.opciones);
      respuestaUsuario = null;
      actualizarHUD();
      renderZonaTrabajo();
    });
    tabs.appendChild(b);
  });
  topBar.appendChild(tabs);

  const btnToggleProg = document.createElement('button');
  btnToggleProg.type = 'button';
  btnToggleProg.className = 'btn-link';
  btnToggleProg.id = 'btn-ver-completo';
  btnToggleProg.textContent = mostrarProgramaCompleto ? t.verSoloBucle : t.verProgramaCompleto;
  btnToggleProg.addEventListener('click', () => {
    mostrarProgramaCompleto = !mostrarProgramaCompleto;
    renderZonaTrabajo();
  });
  topBar.appendChild(btnToggleProg);
  dom.zonaTrabajo.appendChild(topBar);

  const trPy = TRADUCCIONES.python;
  const trDest = TRADUCCIONES[lenguajeDestino];
  const huecoActivo = r.datos.hueco;
  const lineaHuecoDest = trDest.lineas.find((l) => l.partes.some((p) => p.hueco === huecoActivo));
  const enlaceObjetivo = lineaHuecoDest?.partes.find((p) => p.enlace)?.enlace || null;
  const grid = document.createElement('div');
  grid.className = 'codigo-grid';

  function construirPanel(tr, esDestino) {
    const panel = document.createElement('div');
    panel.className = 'codigo-panel';
    const head = document.createElement('p');
    head.className = 'codigo-panel-head';
    head.textContent = tr.nombre;
    panel.appendChild(head);

    const cont = document.createElement('div');
    cont.className = 'codigo-lineas';
    const { desde, hasta } = rangoVisibleCodigo(tr, esDestino, huecoActivo, enlaceObjetivo);
    const visibles = [];
    tr.lineas.forEach((linea, idx) => {
      const numLinea = idx + 1;
      if (numLinea >= desde && numLinea <= hasta) visibles.push(linea);
    });

    // En vista de pareja/foco quitamos la sangría común para que la línea clave quepa entera a 360 px
    let sangriaComun = 0;
    if (!mostrarProgramaCompleto && visibles.length > 0) {
      let minEsp = Infinity;
      for (const l of visibles) {
        const txt0 = l.partes[0]?.txt || '';
        const norm = normalizarSangria(txt0);
        if (!norm.trim() && l.partes.length === 1) continue;
        const m = norm.match(/^ */);
        const n = m ? m[0].length : 0;
        if (n < minEsp) minEsp = n;
      }
      if (Number.isFinite(minEsp)) sangriaComun = minEsp;
    }

    visibles.forEach((linea) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      const enlace = linea.partes.find((p) => p.enlace)?.enlace || null;
      btn.className = 'codigo-linea' + (enlace && enlace === enlaceActivo ? ' enlazada' : '');
      linea.partes.forEach((p, pi) => {
        if (esDestino && p.hueco === huecoActivo) {
          const span = document.createElement('span');
          span.className = 'hueco-pill';
          span.textContent = respuestaUsuario || '___';
          btn.appendChild(span);
        } else {
          let txt = pi === 0 ? normalizarSangria(p.txt || '') : (p.txt || '');
          if (pi === 0 && sangriaComun > 0) {
            txt = txt.slice(Math.min(sangriaComun, txt.length));
          }
          btn.appendChild(document.createTextNode(txt));
        }
      });
      if (enlace) {
        btn.addEventListener('click', () => {
          enlaceActivo = enlaceActivo === enlace ? null : enlace;
          renderZonaTrabajo();
        });
      }
      cont.appendChild(btn);
    });
    panel.appendChild(cont);

    // Difuminado al borde derecho solo si alguna línea vecina requiere desplazamiento horizontal
    window.requestAnimationFrame(() => {
      if (panel.scrollWidth > panel.clientWidth + 2) {
        panel.classList.add('tiene-scroll');
      }
    });
    return panel;
  }

  grid.appendChild(construirPanel(trPy, false));
  grid.appendChild(construirPanel(trDest, true));
  dom.zonaTrabajo.appendChild(grid);

  if (!revisandoError && trDest.comentarioClave) {
    const txtNota = notaLenguajeCodigo(trDest.comentarioClave, {
      lang: idioma,
      esMovil: esMovilViewport(),
      programaCompleto: mostrarProgramaCompleto,
    });
    if (txtNota) {
      const pNota = document.createElement('p');
      pNota.className = 'nota-lang';
      pNota.textContent = txtNota;
      dom.zonaTrabajo.appendChild(pNota);
    }
  }

  const optsWrap = document.createElement('div');
  optsWrap.className = 'codigo-opciones';
  opcionesBarajadas.forEach((op) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'codigo-opt-btn';
    b.textContent = op;
    b.setAttribute('aria-pressed', respuestaUsuario === op ? 'true' : 'false');
    b.addEventListener('click', () => {
      if (revisandoError || esperandoPremio) return;
      sonido.tocarTecla();
      respuestaUsuario = op;
      renderZonaTrabajo();
    });
    optsWrap.appendChild(b);
  });
  dom.zonaTrabajo.appendChild(optsWrap);

  // Simulación V2 de Turing (cero ejecución de código del alumno)
  if (respuestaUsuario) {
    const sim = simular(lenguajeDestino, { [huecoActivo]: respuestaUsuario }, r.palabra);
    const out = document.createElement('div');
    if (sim.error) {
      out.className = 'salida-tabla salida-error';
      const tplErr = sim.error === 'compilar' ? t.simErrorCompilar : t.simErrorIndice;
      out.textContent = interpolar(tplErr, { linea: sim.linea });
    } else {
      const okSim = respuestaUsuario === r.respuesta;
      out.className = 'salida-tabla' + (okSim ? '' : ' salida-error');
      const resumen = fmtTablaLocalizada(sim.tabla);
      out.textContent = `${interpolar(t.tablaSalida, { palabra: r.palabra })} ${resumen}`;
    }
    dom.zonaTrabajo.appendChild(out);
  }
}

function cargarReto(nuevoReto) {
  cancelarAnimaciones();
  retoActual = nuevoReto;
  revisandoError = false;
  pasoErrorIdx = 0;
  ultimoErrorDonde = null;
  dom.panelError.hidden = true;
  dom.barraAccion.hidden = false;
  respuestaUsuario = inicializarRespuesta(retoActual);
  actualizarHUD();
  renderZonaTrabajo();
  actualizarEscena();
}

const historial = crearHistorialDojo({
  clave: 'codeVista',
  onSalir: () => {
    if (fase !== 'portada') {
      cancelarAnimaciones();
      fase = 'portada';
      revisandoError = false;
      actualizarHUD();
      actualizarEscena();
    }
  },
  onRetomar: () => {
    const nReanudar = puestoParaReanudar(avance);
    if (fase === 'portada' && nReanudar >= 2) {
      iniciarPartida({ desdePuesto: nReanudar, nivelHueco: null, desdeHistorial: true });
      return true;
    }
    return false;
  },
});

function iniciarPartida({ desdePuesto = 1, nivelHueco = null, desdeHistorial = false } = {}) {
  fase = 'jugando';
  puesto = desdePuesto;
  nivelHuecoExtra = nivelHueco;
  if (!desdeHistorial) {
    historial.entrarPartida();
  }
  const opts = nivelHueco ? { nivelHueco } : {};
  cargarReto(reto(puesto, rng, idioma, lenguajeDestino, opts));
}

function salirAPortada() {
  if (fase === 'jugando' && puesto >= 2 && !avance.bananaCompletada) {
    avance = registrarAvance({ puestoActual: puesto });
  }
  historial.salirDesdeUI();
}

function abrirRevisionError(donde) {
  const t = T();
  revisandoError = true;
  pasoErrorIdx = 0;
  ultimoErrorDonde = donde;
  dom.barraAccion.hidden = true;
  dom.panelError.hidden = false;

  // En reto 6, saltar directamente a la bolsa que falló
  if (retoActual.tipo === 'tabla_completa' && donde?.de) {
    const idxBolsa = (retoActual.datos.letras || []).indexOf(donde.de);
    if (idxBolsa >= 0) bolsaActivaIdx = idxBolsa;
  }

  let msg = t.errorGenerico;
  if (retoActual.tipo === 'tocar') {
    msg = donde?.sobra?.length
      ? interpolar(t.errorIndiceSobra, { objetivo: retoActual.datos.objetivo })
      : interpolar(t.errorIndiceFalta, { objetivo: retoActual.datos.objetivo });
  } else if (retoActual.tipo === 'siguientes') {
    msg = interpolar(t.errorPosicion, { objetivo: retoActual.datos.objetivo });
  } else if ((retoActual.tipo === 'fila_fin' || retoActual.tipo === 'tabla_completa') && donde?.de) {
    const diff = Number(donde.esperado || 0) - Number(donde.recibido || 0);
    const n = Math.abs(diff);
    const simbolo = fmtSimboloError(donde.a);
    const clave = diff > 0
      ? (n === 1 ? 'errorFaltaUno' : 'errorFaltaVarios')
      : (n === 1 ? 'errorSobraUno' : 'errorSobraVarios');
    msg = interpolar(t[clave], { de: donde.de, simbolo, n });
  } else if (retoActual.tipo === 'codigo_hueco' && donde?.explicacion) {
    msg = t.errCodigo[donde.explicacion] || t.errorGenerico;
  }

  dom.errorTexto.textContent = msg;
  dom.btnSiguientePaso.hidden = false;
  dom.btnParecida.hidden = true;
  anunciar(msg);
  renderZonaTrabajo();
  actualizarEscena();
  dom.btnSiguientePaso.focus();
}

function avanzarPasoError() {
  if (!revisandoError || !retoActual) return;
  const pasos = retoActual.pasos || [];
  if (pasoErrorIdx < pasos.length) {
    const p = pasos[pasoErrorIdx];
    let txt = '';
    if (p.clave === 'reto.5.parada') {
      txt = textoPasoReto5(genResultado, idioma);
    } else if (p.clave === 'reto.3.razon' && retoActual.palabra !== 'banana') {
      txt = interpolar(T().pasos['reto.3.razonOtra'], { palabra: retoActual.palabra });
    } else {
      const tpl = T().pasos[p.clave] || '';
      const datos = { ...(p.datos || {}), lenguaje: nombreLang(lenguajeDestino) };
      txt = interpolar(tpl, datos);
    }
    dom.errorTexto.textContent = txt;
    anunciar(txt);
    pasoErrorIdx += 1;
    if (pasoErrorIdx >= pasos.length) {
      dom.btnSiguientePaso.hidden = true;
      dom.btnParecida.hidden = false;
      dom.btnParecida.focus();
    }
  }
}

function manejarComprobar() {
  if (fase !== 'jugando' || !retoActual || revisandoError || esperandoPremio) return;
  const t = T();

  if ((retoActual.tipo === 'por_que_no_para' || retoActual.tipo === 'sortear_fin') && !genResultado) {
    dom.frase.textContent = t.faltaEjecutar;
    anunciar(t.faltaEjecutar);
    return;
  }

  if ((retoActual.tipo === 'por_que_no_para' || retoActual.tipo === 'sortear_fin' || retoActual.tipo === 'codigo_hueco') && !respuestaUsuario) {
    dom.frase.textContent = t.faltaElegir;
    anunciar(t.faltaElegir);
    return;
  }

  const entrada = retoActual.tipo === 'tocar' ? [...respuestaUsuario] : respuestaUsuario;
  const res = comprobar(retoActual, entrada);

  if (!res.ok) {
    sonido.tocarFallo();
    if (vista) vista.pulsar('error');
    abrirRevisionError(res.donde);
    return;
  }

  // Premio de 1 segundo con sonido real (tocarCorte / tocarVictoria) y luz
  esperandoPremio = true;
  dom.barraAccion.hidden = true;
  if (puesto >= 8) sonido.tocarVictoria();
  else sonido.tocarCorte(puesto);
  if (vista) vista.pulsar(puesto === 5 ? 'fin' : 'ok');

  let msgPremio;
  if (retoActual.tipo === 'fila_fin') {
    msgPremio = formatearPremioReto4(retoActual.datos.letra, retoActual.respuesta, idioma, FIN);
  } else if (retoActual.tipo === 'sortear_fin') {
    msgPremio = textoPremioReto5(genResultado, idioma);
  } else {
    const clavePremio = retoActual.tipo === 'codigo_hueco' ? (retoActual.datos?.hueco || 'linea') : puesto;
    msgPremio = interpolar(t.premio[clavePremio] || t.premio.linea, {
      objetivo: retoActual.datos?.objetivo || '',
      palabra: retoActual.palabra,
      lang: nombreLang(lenguajeDestino),
    });
  }
  dom.frase.textContent = msgPremio;
  dom.frase.classList.add('premio');
  anunciar(msgPremio);

  avance = registrarAvance({
    puesto,
    completada: puesto >= 8,
    lenguaje: puesto >= 7 ? lenguajeDestino : null,
  });

  const pausaMs = modoPrueba ? 120 : 1000;
  premioTimer = setTimeout(() => {
    premioTimer = null;
    esperandoPremio = false;
    if (puesto >= 8) {
      fase = 'fin';
      actualizarHUD();
      actualizarEscena();
      dom.btnSeguirFin.focus();
      return;
    }
    puesto += 1;
    const opts = puesto === 8 && nivelHuecoExtra ? { nivelHueco: nivelHuecoExtra } : {};
    cargarReto(reto(puesto, rng, idioma, lenguajeDestino, opts));
  }, pausaMs);
}

// Eventos
dom.btnJugar.addEventListener('click', () => {
  sonido.tocarTecla();
  const nReanudar = puestoParaReanudar(avance);
  iniciarPartida({ desdePuesto: nReanudar, nivelHueco: null });
});

dom.btnEmpezarNuevo.addEventListener('click', () => {
  sonido.tocarTecla();
  avance = registrarAvance({ puestoActual: 1 });
  iniciarPartida({ desdePuesto: 1, nivelHueco: null });
});

dom.btnSalirPortada.addEventListener('click', () => {
  sonido.tocarTecla();
  salirAPortada();
});

dom.btnComprobar.addEventListener('click', manejarComprobar);

dom.btnSiguientePaso.addEventListener('click', () => {
  sonido.tocarTecla();
  avanzarPasoError();
});

dom.btnParecida.addEventListener('click', () => {
  sonido.tocarTecla();
  cargarReto(parecido(retoActual, rng));
});

dom.btnSeguirFin.addEventListener('click', () => {
  sonido.tocarTecla();
  const idx = LENGUAJES_DESTINO.indexOf(lenguajeDestino);
  lenguajeDestino = LENGUAJES_DESTINO[(idx + 1) % LENGUAJES_DESTINO.length];
  const proxNivel = nivelHuecoExtra === 'orden' ? 'linea' : 'orden';
  iniciarPartida({ desdePuesto: 7, nivelHueco: proxNivel });
});

dom.btnOtraVez.addEventListener('click', () => {
  sonido.tocarTecla();
  iniciarPartida({ desdePuesto: 1, nivelHueco: null });
});

dom.btnSonido.addEventListener('click', () => {
  sonido.alternar();
  actualizarHUD();
});

dom.btnIdioma.addEventListener('click', () => {
  idioma = idioma === 'es' ? 'en' : 'es';
  guardarIdioma(idioma);
  // Al cambiar idioma NO re-barajamos opcionesBarajadas
  actualizarHUD();
  actualizarEscena();
  if (fase === 'jugando') renderZonaTrabajo();
});

dom.btnBorrarAvance.addEventListener('click', () => {
  dom.avanceConfirmar.hidden = false;
  dom.btnConfirmarBorrar.focus();
});

dom.btnCancelarBorrar.addEventListener('click', () => {
  dom.avanceConfirmar.hidden = true;
  dom.btnBorrarAvance.focus();
});

dom.btnConfirmarBorrar.addEventListener('click', () => {
  avance = borrarAvance();
  dom.avanceConfirmar.hidden = true;
  actualizarHUD();
});

async function montarVista() {
  const sin3d = params.get('sin3d') === '1';
  if (!sin3d) {
    try {
      const mod = await import('./arena/escena.js');
      vista = await mod.montarEscenaCode(dom.stage, {
        onContextoPerdido() {
          vista = montarSimpleCode(dom.stage);
          actualizarEscena();
        },
      });
      actualizarEscena();
      return;
    } catch {
      // Respaldo 2D sin WebGL
    }
  }
  vista = montarSimpleCode(dom.stage);
  actualizarEscena();
}

historial.iniciarBase('portada');
actualizarHUD();
montarVista();

if (modoPrueba) {
  window.__dojoCode = {
    estado: () => ({
      fase,
      puesto,
      lenguajeDestino,
      idioma,
      retoActual,
      opcionesBarajadas,
      bolsaActivaIdx,
      revisandoError,
      pasoErrorIdx,
      esperandoPremio,
      mostrarProgramaCompleto,
      avance,
    }),
    comprobar: manejarComprobar,
    avanzarPasoError,
  };
}
