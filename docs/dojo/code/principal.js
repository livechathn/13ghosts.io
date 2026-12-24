/**
 * Controlador principal de Dojo Code («banana»).
 * Conecta el motor de Turing (pares, retos, traducciones) con la escena Three.js
 * (o respaldo 2D), sonido compartido (/dojo/comun/sonido.js) e idioma compartido (dojo-lang).
 * Preparado para los campos V2 de Turing: `foco: { desde, hasta }` y `simular(lenguaje, elecciones, palabra)`.
 */

import { crearRng } from '../comun/azar.js';
import { crearSonido } from '../comun/sonido.js';
import { detectarIdiomaInicial, guardarIdioma } from '../comun/foco.js';
import { FIN, generar, contar } from './motor/pares.js';
import { reto, parecido, comprobar } from './motor/retos.js';
import * as tradMod from './motor/traducciones.js';
import { leerAvance, registrarAvance, borrarAvance, tieneAvance } from './motor/avance.js';
import { TEXTOS, interpolar } from './textos.js';
import { montarSimpleCode } from './arena/simple.js';

const { TRADUCCIONES, formatearTabla } = tradMod;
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
  linkDojos: document.getElementById('link-dojos'),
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
  portadaSub: document.getElementById('portada-sub'),
  btnJugar: document.getElementById('btn-jugar'),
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
let nivelHuecoExtra = null; // null en partida normal; 'orden' al repetir 7/8 en «Seguir»
let retoActual = null;
let enlaceActivo = null;
let mostrarProgramaCompleto = false;
let respuestaUsuario = null;
let genResultado = null;
let revisandoError = false;
let pasoErrorIdx = 0;
let ultimoErrorDonde = null;
let avance = leerAvance();

function esPantallaMovil() {
  return typeof window !== 'undefined' && window.innerWidth <= 760;
}

function anunciar(msg) {
  if (dom.anuncioSr) dom.anuncioSr.textContent = msg;
}

function fmtSimbolo(s) {
  return s === FIN ? T().finEtiqueta : s;
}

function nombreLang(l) {
  return TRADUCCIONES[l]?.nombre || l;
}

function textoEnunciado(r) {
  const t = T();
  const clave = r.tipo === 'codigo_hueco' && r.datos?.hueco === 'orden' ? 'orden' : r.puesto;
  const tpl = t.enunciado[clave] || t.enunciado[8];
  return interpolar(tpl, {
    palabra: r.palabra,
    objetivo: r.datos?.objetivo || '',
    letra: r.datos?.letra || '',
    lang: nombreLang(lenguajeDestino),
  });
}

function rangoFocoDe(tr) {
  if (tr.foco && Number.isInteger(tr.foco.desde) && Number.isInteger(tr.foco.hasta)) {
    return tr.foco;
  }
  // Respaldo inteligente para V1: centrar en el bucle (desde enlace 'bucle' hasta 'sumar' + 1)
  const idxBucle = tr.lineas.findIndex((l) => l.partes.some((p) => p.enlace === 'bucle'));
  const idxSumar = tr.lineas.findIndex((l) => l.partes.some((p) => p.enlace === 'sumar'));
  if (idxBucle >= 0 && idxSumar >= idxBucle) {
    return { desde: Math.max(0, idxBucle - 1), hasta: Math.min(tr.lineas.length - 1, idxSumar + 2) };
  }
  return { desde: 0, hasta: tr.lineas.length - 1 };
}

function inicializarRespuesta(r) {
  genResultado = null;
  enlaceActivo = null;
  mostrarProgramaCompleto = !esPantallaMovil();

  if (r.tipo === 'tocar') return new Set();
  if (r.tipo === 'siguientes') return r.datos.posiciones.map(() => undefined);
  if (r.tipo === 'por_que_no_para' || r.tipo === 'sortear_fin' || r.tipo === 'codigo_hueco') return null;
  if (r.tipo === 'fila_fin') {
    const obj = {};
    for (const k of Object.keys(r.respuesta)) obj[k] = 0;
    return obj;
  }
  if (r.tipo === 'tabla_completa') {
    const obj = {};
    const letrasUnicas = r.datos.letras || [...new Set(Array.from(r.palabra))];
    for (const de of letrasUnicas) {
      obj[de] = {};
      for (const a of [...letrasUnicas, FIN]) obj[de][a] = 0;
    }
    return obj;
  }
  return null;
}

function actualizarEscena() {
  if (!vista || !retoActual) return;
  const res = retoActual.tipo === 'tocar' && respuestaUsuario instanceof Set
    ? [...respuestaUsuario]
    : retoActual.datos?.posiciones || [];
  vista.mostrarPalabra(retoActual.palabra, { resaltados: res });
}

function actualizarHUD() {
  const t = T();
  document.documentElement.lang = idioma;
  document.title = t.tituloDoc;
  dom.linkDojos.textContent = t.volverDojos;
  dom.btnIdioma.textContent = t.idiomaBtn;
  dom.btnIdioma.setAttribute('aria-label', t.cambiarIdioma);
  dom.btnSonido.setAttribute('aria-label', sonido.estaActivo() ? t.sonidoOn : t.sonidoOff);
  dom.btnSonido.textContent = sonido.estaActivo() ? '♪' : '✕';

  dom.portadaKicker.textContent = t.kicker;
  dom.portadaTitulo.textContent = t.portadaTitulo;
  dom.portadaSub.textContent = t.portadaSub;
  dom.btnJugar.textContent = tieneAvance(avance) && !avance.bananaCompletada ? t.continuar : t.jugar;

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
    dom.frase.textContent = textoEnunciado(retoActual);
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

function renderZonaTrabajo() {
  dom.zonaTrabajo.innerHTML = '';
  if (!retoActual) return;
  const r = retoActual;
  const t = T();

  if (r.tipo === 'tocar') {
    const fila = document.createElement('div');
    fila.className = 'palabra-fila';
    Array.from(r.palabra).forEach((ch, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'letra-tile';
      btn.textContent = ch;
      btn.setAttribute('aria-pressed', respuestaUsuario.has(idx) ? 'true' : 'false');
      if (ultimoErrorDonde && (ultimoErrorDonde.falta?.includes(idx) || ultimoErrorDonde.sobra?.includes(idx))) {
        btn.classList.add('error-mark');
      }
      btn.addEventListener('click', () => {
        if (revisandoError) return;
        sonido.tocarTecla();
        if (respuestaUsuario.has(idx)) respuestaUsuario.delete(idx);
        else respuestaUsuario.add(idx);
        ultimoErrorDonde = null;
        renderZonaTrabajo();
        actualizarEscena();
      });
      fila.appendChild(btn);
    });
    dom.zonaTrabajo.appendChild(fila);
    return;
  }

  if (r.tipo === 'siguientes') {
    const fila = document.createElement('div');
    fila.className = 'palabra-fila';
    Array.from(r.palabra).forEach((ch, idx) => {
      const span = document.createElement('span');
      span.className = 'letra-tile' + (r.datos.posiciones.includes(idx) ? ' activa' : '');
      span.textContent = ch;
      fila.appendChild(span);
    });
    dom.zonaTrabajo.appendChild(fila);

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
          if (revisandoError) return;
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

  if (r.tipo === 'por_que_no_para' || r.tipo === 'sortear_fin') {
    const caja = document.createElement('div');
    caja.className = 'gen-caja';

    const acciones = document.createElement('div');
    acciones.className = 'barra-accion';
    const btnRun = document.createElement('button');
    btnRun.type = 'button';
    btnRun.className = 'btn-secundario';
    btnRun.textContent = r.tipo === 'por_que_no_para' ? t.dejarEscribir : t.sortearTodo;
    btnRun.addEventListener('click', () => {
      if (revisandoError) return;
      sonido.tocarTecla();
      if (r.tipo === 'por_que_no_para') {
        const tablaSinFin = contar(r.palabra, { fin: false });
        genResultado = generar(tablaSinFin, r.palabra[0], rng, { tope: r.datos.tope || 24 });
      } else {
        genResultado = generar(r.datos.tabla, r.palabra[0], rng, { tope: 24 });
        for (let k = 0; k < 12 && genResultado.paro !== 'fin'; k++) {
          genResultado = generar(r.datos.tabla, r.palabra[0], rng, { tope: 24 });
        }
      }
      if (vista) {
        genResultado.pasos.slice(-6).forEach((p) => {
          vista.emitirLetraGenerada(p.elegida, { esFin: p.elegida === FIN, tope: genResultado.paro === 'tope' });
        });
        vista.pulsar(genResultado.paro === 'tope' ? 'tope' : 'fin');
      }
      renderZonaTrabajo();
    });
    acciones.appendChild(btnRun);
    caja.appendChild(acciones);

    const out = document.createElement('div');
    out.className = 'gen-salida' + (genResultado ? (genResultado.paro === 'tope' ? ' tope' : ' fin') : '');
    out.textContent = genResultado
      ? (genResultado.paro === 'tope' ? `${genResultado.texto}…` : `${genResultado.texto} [${t.finEtiqueta}]`)
      : `${r.palabra[0]}…`;
    caja.appendChild(out);

    if (genResultado) {
      const meta = document.createElement('div');
      meta.className = 'gen-meta';
      meta.textContent = genResultado.paro === 'tope'
        ? interpolar(t.corteTope, { tope: r.datos.tope || 24, texto: genResultado.texto.slice(0, 12) })
        : interpolar(t.aciertoGenerado, { pasos: genResultado.pasos.length, texto: genResultado.texto });
      caja.appendChild(meta);
    }

    dom.zonaTrabajo.appendChild(caja);

    const lista = document.createElement('div');
    lista.className = r.tipo === 'sortear_fin' ? 'codigo-opciones' : 'opciones-lista';
    r.datos.opciones.forEach((opVal) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = r.tipo === 'sortear_fin' ? 'codigo-opt-btn' : 'opcion-btn';
      b.textContent = r.tipo === 'sortear_fin' ? fmtSimbolo(opVal) : (t.opciones[opVal] || opVal);
      b.setAttribute('aria-pressed', respuestaUsuario === opVal ? 'true' : 'false');
      b.addEventListener('click', () => {
        if (revisandoError) return;
        sonido.tocarTecla();
        respuestaUsuario = opVal;
        renderZonaTrabajo();
      });
      lista.appendChild(b);
    });
    dom.zonaTrabajo.appendChild(lista);
    return;
  }

  if (r.tipo === 'fila_fin' || r.tipo === 'tabla_completa') {
    const filaPal = document.createElement('div');
    filaPal.className = 'palabra-fila';
    Array.from(r.palabra).forEach((ch) => {
      const s = document.createElement('span');
      s.className = 'letra-tile' + (r.datos.letra === ch ? ' activa' : '');
      s.textContent = ch;
      filaPal.appendChild(s);
    });
    const finSpan = document.createElement('span');
    finSpan.className = 'letra-tile fin-tile';
    finSpan.textContent = t.finEtiqueta;
    filaPal.appendChild(finSpan);
    dom.zonaTrabajo.appendChild(filaPal);

    const wrap = document.createElement('div');
    wrap.className = 'tabla-conteo';
    const filas = r.tipo === 'fila_fin'
      ? [[r.datos.letra, Object.keys(respuestaUsuario)]]
      : Object.keys(respuestaUsuario).map((de) => [de, Object.keys(respuestaUsuario[de])]);

    filas.forEach(([de, destinos]) => {
      const box = document.createElement('div');
      box.className = 'fila-bolsa';
      const titulo = document.createElement('div');
      titulo.className = 'fila-bolsa-titulo';
      titulo.textContent = interpolar(t.modeloBolsa, { letra: de });
      box.appendChild(titulo);

      const grid = document.createElement('div');
      grid.className = 'contadores-grid';
      destinos.forEach((dest) => {
        const val = r.tipo === 'fila_fin' ? respuestaUsuario[dest] : respuestaUsuario[de][dest];
        const item = document.createElement('div');
        item.className = 'contador-item';
        if (ultimoErrorDonde && ultimoErrorDonde.de === de && ultimoErrorDonde.a === dest) {
          item.classList.add('error-mark');
        }

        const lbl = document.createElement('span');
        lbl.className = 'contador-lbl' + (dest === FIN ? ' fin' : '');
        lbl.textContent = fmtSimbolo(dest);

        const btnMenos = document.createElement('button');
        btnMenos.type = 'button';
        btnMenos.className = 'btn-step';
        btnMenos.textContent = '−';
        btnMenos.setAttribute('aria-label', `${de} → ${fmtSimbolo(dest)} −`);
        btnMenos.addEventListener('click', () => {
          if (revisandoError) return;
          sonido.tocarTecla();
          const cur = r.tipo === 'fila_fin' ? respuestaUsuario[dest] : respuestaUsuario[de][dest];
          const next = Math.max(0, cur - 1);
          if (r.tipo === 'fila_fin') respuestaUsuario[dest] = next;
          else respuestaUsuario[de][dest] = next;
          ultimoErrorDonde = null;
          renderZonaTrabajo();
        });

        const vSpan = document.createElement('span');
        vSpan.className = 'contador-val';
        vSpan.textContent = String(val);

        const btnMas = document.createElement('button');
        btnMas.type = 'button';
        btnMas.className = 'btn-step';
        btnMas.textContent = '+';
        btnMas.setAttribute('aria-label', `${de} → ${fmtSimbolo(dest)} +`);
        btnMas.addEventListener('click', () => {
          if (revisandoError) return;
          sonido.tocarTecla();
          const cur = r.tipo === 'fila_fin' ? respuestaUsuario[dest] : respuestaUsuario[de][dest];
          const next = Math.min(9, cur + 1);
          if (r.tipo === 'fila_fin') respuestaUsuario[dest] = next;
          else respuestaUsuario[de][dest] = next;
          ultimoErrorDonde = null;
          if (vista) vista.soltarFicha(dest, { esFin: dest === FIN });
          renderZonaTrabajo();
        });

        item.append(lbl, btnMenos, vSpan, btnMas);
        grid.appendChild(item);
      });

      box.appendChild(grid);
      wrap.appendChild(box);
    });
    dom.zonaTrabajo.appendChild(wrap);
    return;
  }

  // Puestos 7 y 8 (`codigo_hueco`): Python a la izquierda, Go/Rust/C++ a la derecha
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
      if (revisandoError || lenguajeDestino === l) return;
      sonido.tocarTecla();
      lenguajeDestino = l;
      // Cambiar de lenguaje NUNCA borra la palabra ni la cuenta esperada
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
      respuestaUsuario = null;
      actualizarHUD();
      renderZonaTrabajo();
    });
    tabs.appendChild(b);
  });
  topBar.appendChild(tabs);

  // Botón «Ver programa completo» (útil especialmente en celular cuando se muestra solo el foco)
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
    const foco = rangoFocoDe(tr);

    tr.lineas.forEach((linea, idx) => {
      if (!mostrarProgramaCompleto && (idx < foco.desde || idx > foco.hasta)) return;
      const btn = document.createElement('button');
      btn.type = 'button';
      const enlace = linea.partes.find((p) => p.enlace)?.enlace || null;
      btn.className = 'codigo-linea' + (enlace && enlace === enlaceActivo ? ' enlazada' : '');
      linea.partes.forEach((p) => {
        if (esDestino && p.hueco === huecoActivo) {
          const span = document.createElement('span');
          span.className = 'hueco-pill';
          span.textContent = respuestaUsuario || '___';
          btn.appendChild(span);
        } else {
          btn.appendChild(document.createTextNode(p.txt || ''));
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
    return panel;
  }

  grid.appendChild(construirPanel(trPy, false));
  grid.appendChild(construirPanel(trDest, true));
  dom.zonaTrabajo.appendChild(grid);

  if (trDest.comentarioClave && t.notas[trDest.comentarioClave]) {
    const pNota = document.createElement('p');
    pNota.className = 'nota-lang';
    pNota.textContent = t.notas[trDest.comentarioClave];
    dom.zonaTrabajo.appendChild(pNota);
  }

  const optsWrap = document.createElement('div');
  optsWrap.className = 'codigo-opciones';
  r.datos.opciones.forEach((op) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'codigo-opt-btn';
    b.textContent = op;
    b.setAttribute('aria-pressed', respuestaUsuario === op ? 'true' : 'false');
    b.addEventListener('click', () => {
      if (revisandoError) return;
      sonido.tocarTecla();
      respuestaUsuario = op;
      renderZonaTrabajo();
    });
    optsWrap.appendChild(b);
  });
  dom.zonaTrabajo.appendChild(optsWrap);

  // Vista previa simulada: usa tradMod.simular() si está disponible (V2), o tabla esperada al acertar (V1)
  if (respuestaUsuario) {
    if (typeof tradMod.simular === 'function') {
      const sim = tradMod.simular(lenguajeDestino, { [huecoActivo]: respuestaUsuario }, r.palabra);
      const out = document.createElement('div');
      const esOk = sim && sim.ok !== false && !sim.error;
      out.className = 'salida-tabla' + (esOk ? '' : ' salida-error');
      if (esOk) {
        const textoTabla = typeof sim.salida === 'string'
          ? sim.salida.trim()
          : sim.tabla ? formatearTabla(sim.tabla).trim() : '';
        out.textContent = `${interpolar(t.tablaSalida, { palabra: r.palabra })}: ${textoTabla.replace(/\n/g, ' · ')}`;
      } else {
        const claveErr = sim?.clave || r.datos.explicaciones?.[respuestaUsuario] || 'trad.err.generico';
        const detalle = t.errCodigo[claveErr] || sim?.error || '';
        out.textContent = `${t.simError} ${detalle}`;
      }
      dom.zonaTrabajo.appendChild(out);
    } else if (respuestaUsuario === r.respuesta) {
      const out = document.createElement('div');
      out.className = 'salida-tabla';
      const resumen = formatearTabla(r.datos.tablaEsperada).trim().replace(/\n/g, ' · ');
      out.textContent = `${interpolar(t.tablaSalida, { palabra: r.palabra })}: ${resumen}`;
      dom.zonaTrabajo.appendChild(out);
    }
  }
}

function cargarReto(nuevoReto) {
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

function iniciarPartida({ desdePuesto = 1, nivelHueco = null } = {}) {
  fase = 'jugando';
  puesto = desdePuesto;
  nivelHuecoExtra = nivelHueco;
  const opts = nivelHueco ? { nivelHueco } : {};
  cargarReto(reto(puesto, rng, idioma, lenguajeDestino, opts));
}

function abrirRevisionError(donde) {
  const t = T();
  revisandoError = true;
  pasoErrorIdx = 0;
  ultimoErrorDonde = donde;
  dom.barraAccion.hidden = true;
  dom.panelError.hidden = false;

  let msg = t.errorGenerico;
  if (retoActual.tipo === 'tocar') {
    msg = donde?.sobra?.length
      ? interpolar(t.errorIndiceSobra, { objetivo: retoActual.datos.objetivo })
      : interpolar(t.errorIndiceFalta, { objetivo: retoActual.datos.objetivo });
  } else if (retoActual.tipo === 'siguientes') {
    msg = interpolar(t.errorPosicion, { objetivo: retoActual.datos.objetivo });
  } else if ((retoActual.tipo === 'fila_fin' || retoActual.tipo === 'tabla_completa') && donde?.de) {
    msg = interpolar(t.errorPar, {
      de: donde.de,
      a: fmtSimbolo(donde.a),
      recibido: donde.recibido,
      esperado: donde.esperado,
    });
  } else if (retoActual.tipo === 'codigo_hueco' && donde?.explicacion) {
    msg = t.errCodigo[donde.explicacion] || t.errorGenerico;
  }

  dom.errorTexto.textContent = msg;
  dom.btnSiguientePaso.hidden = false;
  dom.btnParecida.hidden = true;
  anunciar(msg);
  renderZonaTrabajo();
  dom.btnSiguientePaso.focus();
}

function avanzarPasoError() {
  if (!revisandoError || !retoActual) return;
  const pasos = retoActual.pasos || [];
  if (pasoErrorIdx < pasos.length) {
    const p = pasos[pasoErrorIdx];
    const tpl = T().pasos[p.clave] || '';
    const txt = interpolar(tpl, p.datos || {});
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
  if (fase !== 'jugando' || !retoActual || revisandoError) return;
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

  sonido.tocarAcierto(puesto);
  if (vista) vista.pulsar('ok');
  anunciar(t.acierto);

  avance = registrarAvance({
    puesto,
    completada: puesto >= 8,
    lenguaje: puesto >= 7 ? lenguajeDestino : null,
  });

  if (puesto >= 8) {
    fase = 'fin';
    actualizarHUD();
    dom.btnSeguirFin.focus();
    return;
  }

  puesto += 1;
  const opts = puesto === 8 && nivelHuecoExtra ? { nivelHueco: nivelHuecoExtra } : {};
  cargarReto(reto(puesto, rng, idioma, lenguajeDestino, opts));
}

// Eventos
dom.btnJugar.addEventListener('click', () => {
  sonido.tocarTecla();
  iniciarPartida({ desdePuesto: 1, nivelHueco: null });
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
  actualizarHUD();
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
        },
      });
      return;
    } catch {
      // Respaldo 2D sin WebGL
    }
  }
  vista = montarSimpleCode(dom.stage);
}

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
      revisandoError,
      pasoErrorIdx,
      mostrarProgramaCompleto,
      avance,
    }),
    comprobar: manejarComprobar,
    avanzarPasoError,
  };
}
