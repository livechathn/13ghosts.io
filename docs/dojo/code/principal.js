/**
 * Controlador principal de Dojo Code («banana»).
 * Conecta motor puro (pares, retos, traducciones, avance), escena Three.js (o respaldo 2D),
 * sonido compartido (/dojo/comun/sonido.js) e idioma compartido (dojo-lang).
 */

import { crearRng } from '../comun/azar.js';
import { crearSonido } from '../comun/sonido.js';
import { detectarIdiomaInicial, guardarIdioma } from '../comun/foco.js';
import { FIN, generar, contar } from './motor/pares.js';
import { reto, parecido, comprobar } from './motor/retos.js';
import { LENGUAJES_DESTINO, NOTA_LENGUAJE, PYTHON_BASE, plantillaCodigo, huecoPrincipal } from './motor/traducciones.js';
import { leerAvance, registrarAvance, borrarAvance, tieneAvance } from './motor/avance.js';
import { TEXTOS, interpolar } from './textos.js';
import { montarSimpleCode } from './arena/simple.js';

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
let totalPuestos = 8;
let lenguajeDestino = 'go';
let retoActual = null;
let enlaceActivo = null;
let respuestaUsuario = null;
let genResultado = null;
let genPasoVis = 0;
let revisandoError = false;
let pasoErrorIdx = 0;
let ultimoErrorDonde = null;
let avance = leerAvance();
let rondaExtra = false;

function anunciar(msg) {
  if (dom.anuncioSr) dom.anuncioSr.textContent = msg;
}

function fmtSimbolo(s) {
  return s === FIN ? T().finEtiqueta : s;
}

function nombreLang(l) {
  if (l === 'go') return 'Go';
  if (l === 'rust') return 'Rust';
  if (l === 'cpp') return 'C++';
  return 'Python';
}

function textoEnunciado(r) {
  const t = T();
  const tpl = t.enunciado[r.puesto] || t.enunciado[8];
  return interpolar(tpl, {
    palabra: r.palabra,
    letra: r.letra || '',
    lang: nombreLang(lenguajeDestino),
  });
}

function inicializarRespuesta(r) {
  genResultado = null;
  genPasoVis = 0;
  enlaceActivo = null;
  if (r.tipo === 'tocar-letra') return new Set();
  if (r.tipo === 'que-sigue') return r.indices.map(() => undefined);
  if (r.tipo === 'sin-fin' || r.tipo === 'sortear-con-fin') return null;
  if (r.tipo === 'fichas-letra') {
    const obj = {};
    for (const k of Object.keys(r.respuesta)) obj[k] = 0;
    return obj;
  }
  if (r.tipo === 'tabla-completa') {
    const obj = {};
    const letrasUnicas = [...new Set(Array.from(r.palabra))];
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
  const res = retoActual.tipo === 'tocar-letra' && respuestaUsuario instanceof Set
    ? [...respuestaUsuario]
    : retoActual.indices || [];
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
    dom.hudTag.textContent = retoActual.guiado ? t.guiado : t.calma;
    const nMostrar = Math.min(puesto, totalPuestos);
    dom.progresoVis.textContent = interpolar(t.puestoCorto, { n: nMostrar, total: totalPuestos });
    dom.progresoSr.textContent = interpolar(t.puestoDe, { n: nMostrar, total: totalPuestos });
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

  if (r.tipo === 'tocar-letra') {
    const fila = document.createElement('div');
    fila.className = 'palabra-fila';
    Array.from(r.palabra).forEach((ch, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'letra-tile';
      btn.textContent = ch;
      btn.setAttribute('aria-pressed', respuestaUsuario.has(idx) ? 'true' : 'false');
      if (ultimoErrorDonde && ultimoErrorDonde.indice === idx) btn.classList.add('error-mark');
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

  if (r.tipo === 'que-sigue') {
    const fila = document.createElement('div');
    fila.className = 'palabra-fila';
    Array.from(r.palabra).forEach((ch, idx) => {
      const span = document.createElement('span');
      span.className = 'letra-tile' + (r.indices.includes(idx) ? ' activa' : '');
      span.textContent = ch;
      fila.appendChild(span);
    });
    dom.zonaTrabajo.appendChild(fila);

    const opcionesBase = [...new Set([...Array.from(r.palabra).filter((c) => c !== r.letra), null])];
    const slots = document.createElement('div');
    slots.className = 'slots-lista';
    r.indices.forEach((idx, slotIdx) => {
      const card = document.createElement('div');
      card.className = 'slot-card';
      if (ultimoErrorDonde && ultimoErrorDonde.slot === slotIdx) card.classList.add('error-mark');
      const head = document.createElement('div');
      head.className = 'slot-head';
      head.textContent = `#${slotIdx + 1} · ${r.letra} → ?`;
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

  if (r.tipo === 'sin-fin' || r.tipo === 'sortear-con-fin') {
    const caja = document.createElement('div');
    caja.className = 'gen-caja';

    const acciones = document.createElement('div');
    acciones.className = 'barra-accion';
    const btnRun = document.createElement('button');
    btnRun.type = 'button';
    btnRun.className = 'btn-secundario';
    btnRun.textContent = r.tipo === 'sin-fin' ? t.dejarEscribir : t.sortearTodo;
    btnRun.addEventListener('click', () => {
      if (revisandoError) return;
      sonido.tocarTecla();
      genResultado = generar(r.tabla, r.inicio, rng, { tope: r.tope });
      genPasoVis = genResultado.pasos.length;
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
      : `${r.inicio}…`;
    caja.appendChild(out);

    if (genResultado) {
      const meta = document.createElement('div');
      meta.className = 'gen-meta';
      meta.textContent = genResultado.paro === 'tope'
        ? interpolar(t.corteTope, { tope: r.tope, texto: genResultado.texto.slice(0, 12) })
        : interpolar(t.aciertoGenerado, { pasos: genResultado.pasos.length, texto: genResultado.texto });
      caja.appendChild(meta);
    }

    dom.zonaTrabajo.appendChild(caja);

    const lista = document.createElement('div');
    lista.className = 'opciones-lista';
    r.opciones.forEach((opId) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'opcion-btn';
      b.textContent = t.opciones[opId] || opId;
      b.setAttribute('aria-pressed', respuestaUsuario === opId ? 'true' : 'false');
      b.addEventListener('click', () => {
        if (revisandoError) return;
        sonido.tocarTecla();
        respuestaUsuario = opId;
        renderZonaTrabajo();
      });
      lista.appendChild(b);
    });
    dom.zonaTrabajo.appendChild(lista);
    return;
  }

  if (r.tipo === 'fichas-letra' || r.tipo === 'tabla-completa') {
    const filaPal = document.createElement('div');
    filaPal.className = 'palabra-fila';
    Array.from(r.palabra).forEach((ch) => {
      const s = document.createElement('span');
      s.className = 'letra-tile' + (r.letra === ch ? ' activa' : '');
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
    const filas = r.tipo === 'fichas-letra'
      ? [[r.letra, Object.keys(respuestaUsuario)]]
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
        const val = r.tipo === 'fichas-letra' ? respuestaUsuario[dest] : respuestaUsuario[de][dest];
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
          const cur = r.tipo === 'fichas-letra' ? respuestaUsuario[dest] : respuestaUsuario[de][dest];
          const next = Math.max(0, cur - 1);
          if (r.tipo === 'fichas-letra') respuestaUsuario[dest] = next;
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
          const cur = r.tipo === 'fichas-letra' ? respuestaUsuario[dest] : respuestaUsuario[de][dest];
          const next = Math.min(9, cur + 1);
          if (r.tipo === 'fichas-letra') respuestaUsuario[dest] = next;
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

  // Puestos 7, 8 y 9: Python vs Go / Rust / C++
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
      // Cambiar de lenguaje NUNCA borra la cuenta/palabra actual ni el puesto
      const huecoNuevo = huecoPrincipal(lenguajeDestino, r.nivel);
      retoActual = {
        ...retoActual,
        lenguaje: lenguajeDestino,
        huecoId: huecoNuevo.id,
        respuesta: huecoNuevo.correcta,
      };
      respuestaUsuario = null;
      actualizarHUD();
      renderZonaTrabajo();
    });
    tabs.appendChild(b);
  });
  dom.zonaTrabajo.appendChild(tabs);

  const pack = plantillaCodigo(lenguajeDestino, r.nivel);
  const grid = document.createElement('div');
  grid.className = 'codigo-grid';

  function construirPanel(titulo, lineas) {
    const panel = document.createElement('div');
    panel.className = 'codigo-panel';
    const head = document.createElement('p');
    head.className = 'codigo-panel-head';
    head.textContent = titulo;
    panel.appendChild(head);

    const cont = document.createElement('div');
    cont.className = 'codigo-lineas';
    lineas.forEach((linea) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      const enlace = linea.partes.find((p) => p.enlace)?.enlace || null;
      btn.className = 'codigo-linea' + (enlace && enlace === enlaceActivo ? ' enlazada' : '');
      linea.partes.forEach((p) => {
        if (p.hueco) {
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

  grid.appendChild(construirPanel('Python', PYTHON_BASE));
  grid.appendChild(construirPanel(nombreLang(lenguajeDestino), pack.lineas));
  dom.zonaTrabajo.appendChild(grid);

  const notaClave = NOTA_LENGUAJE[lenguajeDestino];
  if (notaClave && t.notas[notaClave]) {
    const pNota = document.createElement('p');
    pNota.className = 'nota-lang';
    pNota.textContent = t.notas[notaClave];
    dom.zonaTrabajo.appendChild(pNota);
  }

  const optsWrap = document.createElement('div');
  optsWrap.className = 'codigo-opciones';
  pack.hueco.opciones.forEach((op) => {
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

  if (respuestaUsuario === pack.hueco.correcta) {
    const out = document.createElement('div');
    out.className = 'salida-tabla';
    const tabla = contar(r.palabra, { fin: true });
    const resumen = Object.entries(tabla)
      .map(([k, row]) => `${k}: { ${Object.entries(row).map(([a, n]) => `${fmtSimbolo(a)}:${n}`).join(', ')} }`)
      .join(' · ');
    out.textContent = `${interpolar(t.tablaSalida, { palabra: r.palabra })} → ${resumen}`;
    dom.zonaTrabajo.appendChild(out);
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

function iniciarPartida({ desdePuesto = 1, extra = false } = {}) {
  fase = 'jugando';
  rondaExtra = extra;
  puesto = desdePuesto;
  totalPuestos = extra ? 9 : 8;
  cargarReto(reto(puesto, rng, idioma, lenguajeDestino));
}

function abrirRevisionError(donde) {
  const t = T();
  revisandoError = true;
  pasoErrorIdx = 0;
  ultimoErrorDonde = donde;
  dom.barraAccion.hidden = true;
  dom.panelError.hidden = false;

  let msg = t.errorGenerico;
  if (donde?.tipo === 'par') {
    msg = interpolar(t.errorPar, {
      de: donde.de,
      a: fmtSimbolo(donde.a),
      dado: donde.dado,
      esperado: donde.esperado,
    });
  } else if (donde?.tipo === 'par-extra') {
    msg = interpolar(t.errorParExtra, { de: donde.de, a: fmtSimbolo(donde.a) });
  } else if (donde?.tipo === 'falta-indice') {
    msg = interpolar(t.errorIndiceFalta, { letra: retoActual.letra });
  } else if (donde?.tipo === 'sobra-indice') {
    msg = interpolar(t.errorIndiceSobra, { letra: retoActual.letra });
  } else if (donde?.tipo === 'posicion') {
    msg = interpolar(t.errorPosicion, { letra: retoActual.letra });
  } else if (donde?.tipo === 'hueco') {
    const h = huecoPrincipal(lenguajeDestino, retoActual.nivel);
    const clave = h.explicacion?.[donde.elegida];
    if (clave && t.errCodigo[clave]) msg = t.errCodigo[clave];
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

  if ((retoActual.tipo === 'sin-fin' || retoActual.tipo === 'sortear-con-fin') && !genResultado) {
    dom.frase.textContent = t.faltaEjecutar;
    anunciar(t.faltaEjecutar);
    return;
  }

  if ((retoActual.tipo === 'sin-fin' || retoActual.tipo === 'sortear-con-fin' || retoActual.tipo === 'codigo-indice' || retoActual.tipo === 'codigo-linea') && !respuestaUsuario) {
    dom.frase.textContent = t.faltaElegir;
    anunciar(t.faltaElegir);
    return;
  }

  const entrada = retoActual.tipo === 'tocar-letra' ? [...respuestaUsuario] : respuestaUsuario;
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

  const ultimoPuesto = rondaExtra ? 9 : 8;
  avance = registrarAvance({
    puesto: Math.min(puesto, 8),
    completada: puesto >= 8,
    lenguaje: puesto >= 7 ? lenguajeDestino : null,
  });

  if (puesto >= ultimoPuesto) {
    fase = 'fin';
    actualizarHUD();
    dom.btnSeguirFin.focus();
    return;
  }

  puesto += 1;
  cargarReto(reto(puesto, rng, idioma, lenguajeDestino));
}

// Eventos
dom.btnJugar.addEventListener('click', () => {
  sonido.tocarTecla();
  iniciarPartida({ desdePuesto: 1, extra: false });
});

dom.btnComprobar.addEventListener('click', manejarComprobar);

dom.btnSiguientePaso.addEventListener('click', () => {
  sonido.tocarTecla();
  avanzarPasoError();
});

dom.btnParecida.addEventListener('click', () => {
  sonido.tocarTecla();
  cargarReto(parecido(retoActual, rng, idioma));
});

dom.btnSeguirFin.addEventListener('click', () => {
  sonido.tocarTecla();
  const idx = LENGUAJES_DESTINO.indexOf(lenguajeDestino);
  lenguajeDestino = LENGUAJES_DESTINO[(idx + 1) % LENGUAJES_DESTINO.length];
  iniciarPartida({ desdePuesto: 7, extra: true });
});

dom.btnOtraVez.addEventListener('click', () => {
  sonido.tocarTecla();
  iniciarPartida({ desdePuesto: 1, extra: false });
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

// Montar escena 3D con respaldo 2D automático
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
      // Fallback 2D si WebGL no está disponible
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
      avance,
    }),
    comprobar: manejarComprobar,
    avanzarPasoError,
  };
}
