/** Dojo Code: une las ocho operaciones, el entrenamiento y las vistas. */
import { crearRng } from '../comun/azar.js';
import { detectarIdiomaInicial, guardarIdioma } from '../comun/foco.js';
import { NUCLEOS, porId, probar, archivo, DEPURAR } from './motor/nucleos.js';
import { NOMBRES, nombreVar } from './motor/expr.js';
import { OPS, V, D, adelante, crearEntrenamiento, ejemplo, escribir, nllReservada, softmax } from './motor/modelo.js';
import { SIMBOLOS } from './motor/corpus.js';
import { TEXTOS } from './textos.js';
import { crearCurva } from './arena/curva.js';
import { crearRecorrido, crearTraza } from './motor/traza.js';
import { crearReproductor } from './reproductor.js';

const $ = (id) => document.getElementById(id);
const CLAVE = 'dojo-llm';
const ETAPAS = [...NUCLEOS.map((n) => n.id), 'entrenar', 'depurar'];
const PALABRAS = ['tela', 'yoro', 'copan ruinas', 'comayagua', 'tegucigalpa', 'la ceiba'];
const AZUL = '#3987e5';
const VERDE = '#2fae66';
const MAX_PASOS = 3000;
const SEMILLA = 13;

/* ---------- Estado ---------- */
let idioma = detectarIdiomaInicial();
let leng = 'go';
let expr = { go: {}, rust: {}, cpp: {}, python: {}, java: {} };
let depurado = false;
try {
  const g = JSON.parse(localStorage.getItem(CLAVE) || '{}');
  if (['go', 'rust', 'cpp', 'python', 'java'].includes(g.leng)) leng = g.leng;
  for (const l in expr) for (const n of NUCLEOS) if (typeof g.expr?.[l]?.[n.id] === 'string') expr[l][n.id] = g.expr[l][n.id].slice(0, 200);
  depurado = g.depurado === true;
} catch { /* sin almacenamiento */ }
const guardar = () => { try { localStorage.setItem(CLAVE, JSON.stringify({ leng, expr, depurado })); } catch { /* sin almacenamiento */ } };

/** Operaciones de la persona que ya pasan, por lenguaje. Se vuelven a comprobar al cargar. */
const ops = { go: {}, rust: {}, cpp: {}, python: {}, java: {} };
for (const l in expr) for (const id in expr[l]) {
  const r = probar(porId(id), l, expr[l][id]);
  if (r.ok) ops[l][id] = r.op;
}

let etapa = ETAPAS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'indice';
let borrador = {};
let salida = null; // último resultado de «Probar»
let pistaVista = false;
let depExpr = {};
let depSel = null;
let palabra = 'tela';
let fila = 3;
let relieve = null;
let relieveOn = false;

const t = () => TEXTOS[idioma];
const nucleoActual = () => (etapa === 'depurar' ? (depSel ? porId(depSel) : null) : porId(etapa));
const nombre = (s) => (s === '.' ? '.' : s === ' ' ? '␣' : s);

/* ---------- Entrenamiento ---------- */
let corrida = null;
let corriendo = false;

function nuevaVersion(misOps) {
  const rng = crearRng(SEMILLA);
  const e = crearEntrenamiento(rng, { ops: { ...OPS, ...misOps }, lr: Number($('lr').value) });
  return { e, ent: [], res: [[0, nllReservada(e.modelo)]], media: null, fin: null };
}

function reiniciar() {
  corriendo = false;
  corrida = { a: nuevaVersion(ops[leng]), b: null };
  pintarModelo();
}

function avanzar(v) {
  if (v.fin) return;
  try {
    const p = v.e.paso();
    if (v.e.roto) { v.fin = { n: v.e.pasoN }; return; }
    v.media = v.media === null ? p : v.media * 0.95 + p * 0.05;
    if (v.e.pasoN === 1 || v.e.pasoN % 20 === 0) v.ent.push([v.e.pasoN, v.media]);
    if (v.e.pasoN % 20 === 0) v.res.push([v.e.pasoN, nllReservada(v.e.modelo)]);
    if (v.e.pasoN >= MAX_PASOS) v.fin = { listo: true };
  } catch (x) {
    if (!x.clave) throw x;
    v.fin = { n: v.e.pasoN + 1, error: x };
  }
}

let ultimaPintura = 0;
function cuadro(ahora) {
  if (!corriendo) return;
  const limite = performance.now() + 11;
  do {
    avanzar(corrida.a);
    if (corrida.b) avanzar(corrida.b);
  } while (performance.now() < limite && !(corrida.a.fin && (!corrida.b || corrida.b.fin)));
  if (corrida.a.fin && (!corrida.b || corrida.b.fin)) corriendo = false;
  if (ahora - ultimaPintura > 150 || !corriendo) { ultimaPintura = ahora; pintarModelo(); }
  if (corriendo) requestAnimationFrame(cuadro);
}
function correr(si) {
  if (corriendo === si) return;
  corriendo = si;
  if (si) requestAnimationFrame(cuadro);
  pintarModelo();
}

/** Referencia y versión con el error: mismos pesos iniciales, mismos lotes. */
function comparar(id, op, clase) {
  corriendo = false;
  corrida = { a: nuevaVersion({}), b: nuevaVersion({ [id]: op }), clase };
  correr(true);
  if (matchMedia('(max-width: 900px)').matches) $('correr').scrollIntoView({ block: 'start' });
}

/* ---------- Vista: modelo ---------- */
const curva = crearCurva($('curva'), $('curva-l'));

function celdas(etq, filas) {
  const tb = document.createElement('table');
  const cab = tb.createTHead().insertRow();
  for (const c of etq) { const th = document.createElement('th'); th.scope = 'col'; th.textContent = c; cab.append(th); }
  const cuerpo = tb.createTBody();
  for (const [n, ...vals] of filas) {
    const r = cuerpo.insertRow();
    const th = document.createElement('th');
    th.scope = 'row';
    th.textContent = n;
    r.append(th);
    for (const v of vals) r.insertCell().textContent = v;
  }
  return tb;
}
const num = (v) => (v === null || v === undefined || !Number.isFinite(v) ? '—' : v.toFixed(2));

function pintarModelo() {
  const x = t();
  const { a, b } = corrida;
  const acabo = a.fin && (!b || b.fin);
  $('correr').textContent = corriendo ? x.pausar : a.e.pasoN ? x.seguir : x.entrenar;
  $('correr').disabled = Boolean(acabo);
  $('cerrar-cmp').hidden = !b;
  $('lr').disabled = corriendo;

  const roto = [a, b].find((v) => v?.fin && !v.fin.listo);
  const av = $('aviso');
  av.classList.toggle('mal', Boolean(roto));
  av.textContent = roto
    ? (roto.fin.error ? x.panico(roto.fin.n, x.errores[roto.fin.error.clave](roto.fin.error.datos)) : x.roto(roto.fin.n))
    : b ? `${x.cmpNota} ${corrida.clase === 'metrica' ? x.cmpMetrica : x.cmpAprende}` : x.tuyas(NUCLEOS.filter((n) => a.e.ops[n.id] !== OPS[n.id]).length);

  const filaDe = (n, v) => [n, v.e.pasoN, num(v.media), num(v.res.at(-1)?.[1])];
  $('cifras').replaceChildren(celdas(['', x.paso, x.nllEnt, x.nllRes], b ? [filaDe(x.referencia, a), filaDe(x.tuVersion, b)] : [filaDe('', a)]));

  // Si el error solo cambia la métrica, lo visible es la pérdida de entrenamiento.
  const metrica = b && corrida.clase === 'metrica';
  $('curva-t').textContent = b && !metrica ? x.curvaCmp : x.curva;
  curva.poner(b
    ? [{ nombre: x.referencia, color: VERDE, puntos: metrica ? a.ent : a.res }, { nombre: x.tuVersion, color: AZUL, puntos: metrica ? b.ent : b.res }]
    : [{ nombre: x.reservados, color: VERDE, puntos: a.res }, { nombre: x.entrenamiento, color: AZUL, puntos: a.ent }],
  { v: Math.log(V), nombre: x.azar }, $('curva-t').textContent);

  const v = b || a;
  $('nombres-t').textContent = b ? `${x.nombres} · ${x.tuVersion}` : x.nombres;
  const r = crearRng(7);
  let escritos = '';
  if (v.e.pasoN && !v.e.roto && !v.fin?.error) {
    try { escritos = Array.from({ length: 8 }, () => escribir(v.e.modelo, r, v.e.ops) || '∅').join(' · '); } catch (e) { if (!e.clave) throw e; }
  }
  $('nombres').textContent = escritos || (v.e.pasoN ? '—' : x.sinNombres);
  pintarAtencion();
}

let ultima = null;
function pintarAtencion() {
  const x = t();
  const v = corrida.b || corrida.a;
  const { ids } = ejemplo(palabra);
  const n = ids.length;
  const simb = ids.map((i) => nombre(SIMBOLOS[i]));
  let f = null;
  let oculta = OPS.oculta;
  try {
    f = adelante(v.e.modelo, ids, v.e.ops);
    oculta = v.e.ops.oculta;
  } catch (e) { if (!e.clave) throw e; f = adelante(v.e.modelo, ids); }
  ultima = { simb, A: f.A, no: (i, j) => oculta(i, j, n) };
  fila = Math.min(fila, n - 1);

  // Matriz plana: se crea una vez por palabra y luego solo cambian los colores.
  const m = $('matriz');
  if (m.dataset.palabra !== palabra) {
    m.dataset.palabra = palabra;
    m.style.gridTemplateColumns = `repeat(${n + 1}, minmax(0, 1fr))`;
    const hijos = [document.createElement('span')];
    for (const s of simb) { const e = document.createElement('span'); e.textContent = s; hijos.push(e); }
    for (let i = 0; i < n; i++) {
      const bt = document.createElement('button');
      bt.type = 'button';
      bt.textContent = simb[i];
      bt.dataset.fila = i;
      hijos.push(bt);
      for (let j = 0; j < n; j++) { const c = document.createElement('i'); c.dataset.fila = i; hijos.push(c); }
    }
    m.replaceChildren(...hijos);
  }
  const bts = m.querySelectorAll('button');
  bts.forEach((bt, i) => { bt.setAttribute('aria-pressed', String(i === fila)); bt.setAttribute('aria-label', `${x.desde(simb[i])} ${i + 1}/${n}`); });
  m.querySelectorAll('i').forEach((c, k) => {
    const i = Math.floor(k / n);
    const j = k % n;
    const no = ultima.no(i, j);
    const w = f.A[k];
    c.className = `${no ? 'no' : ''}${i === fila && !no ? ' sel' : ''}`;
    c.style.backgroundColor = no || !Number.isFinite(w) ? '' : `color-mix(in oklab, #7fe0a8 ${Math.round(Math.sqrt(w) * 100)}%, #10241a)`;
    c.title = no ? x.bloqueado : `${simb[i]} → ${simb[j]}: ${num(w)}`;
  });
  relieve?.poner(simb, f.A, ultima.no, fila);

  // Lectura de la fila elegida
  const pesos = simb.map((s, j) => [s, f.A[fila * n + j], j]).filter(([, , j]) => !ultima.no(fila, j)).sort((p, q) => q[1] - p[1]);
  const L = $('lectura');
  L.replaceChildren();
  const linea = (pre, pares) => {
    const d = document.createElement('div');
    d.append(`${pre} `);
    pares.forEach(([s, p], k) => { const b = document.createElement('b'); b.textContent = s; d.append(k ? ' · ' : '', b, ` ${num(p)}`); });
    L.append(d);
  };
  linea(x.desde(simb[fila]), pesos.slice(0, 4));
  const p = softmax(f.logits.subarray(fila * V, fila * V + V), OPS.peso);
  linea(`${x.predice}:`, p.map((q, i) => [i === 0 ? x.fin : i === 1 ? x.espacio : SIMBOLOS[i], q]).sort((c, d) => d[1] - c[1]).slice(0, 4));
  const futuro = pesos.some(([, , j]) => j > fila);
  const bloqueados = n - 1 - fila;
  if (futuro || bloqueados) { const d = document.createElement('div'); d.textContent = futuro ? `⚠ ${x.filtrado}` : `${x.bloqueado}: ${bloqueados}`; L.append(d); }

  if ($('tabla').parentElement.open) pintarTabla();
}
function pintarTabla() {
  const { simb, A, no } = ultima;
  const n = simb.length;
  $('tabla').replaceChildren(celdas(['', ...simb], simb.map((s, i) => [s, ...simb.map((_, j) => (no(i, j) ? '·' : num(A[i * n + j])))])));
}

async function alternarRelieve(si) {
  relieveOn = si;
  if (si) {
    $('escena').hidden = false;
    try {
      const nuevo = await import('./arena/relieve.js').then((m) => m.crearRelieve($('escena'), {
        alElegir: (i) => { fila = i; pintarAtencion(); },
        alPerder: () => { alternarRelieve(false); },
      }));
      if (relieveOn && !relieve) relieve = nuevo; else nuevo.cerrar();
    } catch { relieveOn = false; }
  }
  if (!relieveOn) { relieve?.cerrar(); relieve = null; $('escena').hidden = true; }
  $('matriz').hidden = relieveOn;
  $('relieve').setAttribute('aria-pressed', String(relieveOn));
  $('relieve').textContent = relieveOn ? t().plano : t().relieve;
  pintarAtencion();
}

/* ---------- Vista: lección ---------- */
const parrafo = (texto, clase) => { const p = document.createElement('p'); p.textContent = texto; if (clase) p.className = clase; return p; };
const mostrar = (v) => (Array.isArray(v) || ArrayBuffer.isView(v)
  ? `[${Array.from(v, mostrar).join(', ')}]`
  : typeof v === 'number' ? (Number.isInteger(v) ? String(v) : Number.isFinite(v) ? String(Number(v.toPrecision(5))) : Number.isNaN(v) ? 'NaN' : v > 0 ? 'inf' : '-inf') : String(v));

function pintarEtapas() {
  const x = t();
  const nav = $('etapas');
  nav.setAttribute('aria-label', x.navEtapas);
  if (!nav.children.length) {
    for (const id of ETAPAS) { const b = document.createElement('button'); b.type = 'button'; b.dataset.id = id; nav.append(b); }
  }
  for (const b of nav.children) {
    const { id } = b.dataset;
    const ok = id === 'depurar' ? depurado : Boolean(ops[leng][id]);
    b.textContent = x.etapas[id];
    b.classList.toggle('ok', ok);
    b.setAttribute('aria-label', ok ? `${x.etapas[id]}, ${x.hecho}` : x.etapas[id]);
    if (id === etapa) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
  }
}

function pintarCodigo() {
  const c = $('codigo');
  c.replaceChildren();
  if (etapa === 'depurar') {
    DEPURAR.funciones.forEach((id, k) => {
      const [antes, despues] = porId(id).codigo[leng].split('«»');
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'hueco';
      b.dataset.dep = id;
      b.textContent = depExpr[id];
      b.setAttribute('aria-pressed', String(id === depSel));
      c.append(k ? '\n\n' : '', antes, b, despues);
    });
    return;
  }
  const [antes, despues] = porId(etapa).codigo[leng].split('«»');
  const h = document.createElement('span');
  h.className = 'hueco';
  h.textContent = $('expr').value || '?';
  c.append(antes, h, despues);
  enLineas(c);
}

/** Envuelve cada línea para poder iluminar la que se ejecuta. */
function enLineas(c) {
  const lineas = [[]];
  for (const nodo of [...c.childNodes]) {
    if (nodo.nodeType !== Node.TEXT_NODE) { lineas.at(-1).push(nodo); continue; }
    nodo.data.split('\n').forEach((s, i) => { if (i) lineas.push([]); lineas.at(-1).push(s); });
  }
  c.replaceChildren(...lineas.map((partes) => {
    const l = document.createElement('span');
    l.className = 'linea';
    l.append(...partes, '\n');
    return l;
  }));
  iluminar();
}
let lineaViva = -1;
function iluminar() {
  [...$('codigo').querySelectorAll('.linea')].forEach((l, i) => l.classList.toggle('viva', i === lineaViva));
}

/* ---------- Animación ---------- */
let traza = null;
let suya = false;
let anterior = '';
const pelicula = crearReproductor({ caja: $('anim-caja'), barra: $('anim-barra'), boton: $('anim-ir'), atras: $('anim-menos'), adelante: $('anim-mas'), alCambiar: pintarPaso });

function pintarPaso({ paso, total, andando, fin }) {
  const x = t();
  $('anim-ir').textContent = andando ? x.anim.pausar : fin ? x.anim.otra : x.anim.ver;
  const p = traza?.pasos[paso];
  const nueva = p ? p.linea : -1;
  if (nueva !== lineaViva) { lineaViva = nueva; iluminar(); }
  const clave = [idioma, etapa, paso, total, andando, traza ? 1 : 0].join();
  if (clave === anterior) return;
  anterior = clave;
  const P = $('anim-paso');
  P.setAttribute('aria-live', andando ? 'off' : 'polite');
  P.replaceChildren();
  $('anim-barra').setAttribute('aria-valuetext', paso < 0 ? x.anim.inicio : x.anim.de(paso + 1, total));
  if (paso < 0) { P.textContent = x.anim.inicio; return; }
  if (!traza) { P.textContent = `${paso + 1}/${total} · ${x.recorrido[['x', 'q', 'k', 'v', 's', 'm', 'a', 'z', 'h', 'p', 'nll', 'dz'][paso] || 'vuelta']}`; return; }
  const b = document.createElement('b');
  b.textContent = p.texto;
  P.append(`${paso + 1}/${total} · `, b);
  if (!p.bien) {
    const m = document.createElement('div');
    m.className = 'mal';
    m.textContent = p.error ? `${x.errores[p.error.clave](p.error.datos)} ${x.anim.hecho}` : p.lee.some((c) => c.fuera) ? x.anim.fuera : x.anim.mal;
    P.append(m);
  }
}

/** Pone en escena la operación de la etapa; con `arrancar`, la reproduce. */
function ponerAnimacion(arrancar = false) {
  const x = t();
  anterior = '';
  lineaViva = -1;
  $('anim').hidden = etapa === 'depurar';
  if (etapa === 'depurar') { traza = null; pelicula.parar(); return; }
  if (etapa === 'entrenar') {
    $('sitio-rec').append($('anim'));
    traza = null;
    suya = false;
    const monta = (v) => v.recorrido(crearRecorrido(corrida.a.e.modelo, corrida.a.e.ops, 'tela'));
    pelicula.poner(monta, { dur: 1500, arrancar, repetir: () => pelicula.remontar() });
  } else {
    $('sitio-op').append($('anim'));
    // Solo es «tuya» si es exactamente lo que está escrito; con un borrador sin probar, la referencia.
    const op = salida?.op || (borrador[etapa] === undefined ? ops[leng][etapa] : null);
    suya = Boolean(op);
    traza = crearTraza(etapa, op || OPS[etapa], leng);
    const mia = traza;
    pelicula.poner((v) => v.operacion(mia), { dur: Math.max(520, Math.min(1300, 12000 / mia.pasos.length)), arrancar });
  }
  $('anim-t').textContent = etapa === 'entrenar' ? x.anim.rec : suya ? x.anim.tuya : x.anim.ref;
}

function pintarResultado() {
  const x = t();
  const R = $('resultado');
  R.replaceChildren();
  const n = nucleoActual();
  const r = salida;
  $('expr').setAttribute('aria-invalid', String(Boolean(r && !r.ok)));
  if (pistaVista && !(r?.ok)) {
    const pista = n ? x.nucleo[n.id][2] : x.tDepurar[2];
    R.append(parrafo(etapa === 'depurar' ? x.tDepurar[2] : pista));
  }
  if (r?.ok) R.append(parrafo(etapa === 'depurar' ? (depurado && r.id === 'oculta' ? x.depOk : x.depBien) : r.previa ? x.guardada : x.ok(r.casos), 'bien'));
  else if (r) {
    if (r.error) R.append(parrafo(`${r.contra ? x.corrida : x.tipo}: ${x.errores[r.error.clave](r.error.datos)}`, 'mal'));
    else if (r.real) R.append(parrafo(x.noReal, 'mal'));
    else if (r.trampa) R.append(parrafo(x.trampas[r.trampa], 'mal'));
    if (r.contra) {
      if (!r.error) R.append(parrafo(x.falla, r.trampa ? '' : 'mal'));
      const pre = document.createElement('pre');
      const vars = Object.entries(r.contra.v).map(([k, v]) => `${nombreVar(leng, k)} = ${mostrar(v)}`).join('   ');
      pre.textContent = `${vars}\n${x.esperado}  ${mostrar(r.contra.esperado)}${'obtenido' in r.contra ? `\n${x.obtenido}  ${mostrar(r.contra.obtenido)}` : ''}`;
      R.append(pre);
    } else if (r.error && r.error.pos > 0) {
      const pre = document.createElement('pre');
      pre.style.whiteSpace = 'pre';
      pre.style.overflowX = 'auto';
      pre.textContent = `${r.src}\n${' '.repeat(r.error.pos)}^`;
      R.append(pre);
    }
  }
  const clase = r && !r.ok && r.trampa && n?.comparables[r.trampa];
  $('comparar').hidden = !(clase || (etapa === 'depurar' && !depurado));
  $('comparar').textContent = etapa === 'depurar' ? x.evidencia : x.comparar;
  $('siguiente').hidden = !(r?.ok && etapa !== 'depurar');
  $('probar').hidden = Boolean(r?.ok && etapa !== 'depurar');
  $('solucion').hidden = !(pistaVista && etapa !== 'depurar' && !r?.ok);
  $('pista').hidden = pistaVista || Boolean(r?.ok);
}

function pintarLeccion() {
  const x = t();
  const n = nucleoActual();
  const [tit, tarea] = etapa === 'entrenar' ? x.tEntrenar : etapa === 'depurar' ? x.tDepurar : x.nucleo[etapa];
  $('titulo').textContent = tit;
  $('tarea').textContent = tarea;
  $('zona-codigo').hidden = etapa === 'entrenar';
  $('zona-archivo').hidden = etapa !== 'entrenar';
  if (etapa === 'entrenar') {
    $('archivo').textContent = archivo(leng, Object.fromEntries(Object.keys(ops[leng]).map((id) => [id, expr[leng][id]])));
  } else {
    $('forma').hidden = etapa === 'depurar' && !n;
    $('expr-t').textContent = etapa === 'depurar' && n ? x.etapas[n.id] : x.expr;
    $('expr').value = etapa === 'depurar' ? (depExpr[depSel] ?? '') : borrador[etapa] ?? expr[leng][etapa] ?? '';
    $('vars').textContent = n ? `${x.variables}: ${Object.entries(n.vars).map(([k, v]) => `${nombreVar(leng, k)} ${NOMBRES[leng][v]}`).join(' · ')}` : '';
    pintarCodigo();
    pintarResultado();
  }
  pintarEtapas();
}

function iniciarDepurar() {
  depExpr = Object.fromEntries(DEPURAR.funciones.map((id) => [id, porId(id).solucion[leng]]));
  depExpr[DEPURAR.error.id] = depurado ? porId(DEPURAR.error.id).solucion[leng] : DEPURAR.error[leng];
  depSel = DEPURAR.funciones[0];
}

function irA(id, foco = true) {
  etapa = id;
  salida = null;
  pistaVista = false;
  if (id === 'depurar') iniciarDepurar();
  else if (ops[leng][id] && borrador[id] === undefined) salida = { ok: true, previa: true };
  lineaViva = -1;
  try { history.replaceState(null, '', `#${id}`); } catch { /* file:// */ }
  pintarLeccion();
  ponerAnimacion();
  const b = $('etapas').querySelector('[aria-current]');
  if (b) $('etapas').scrollLeft = b.offsetLeft - $('etapas').offsetLeft - ($('etapas').clientWidth - b.offsetWidth) / 2;
  if (foco) $('titulo').focus({ preventScroll: false });
}

function ponerIdioma() {
  const x = t();
  document.documentElement.lang = idioma;
  document.title = x.titulo;
  for (const [id, k] of [['volver', 'volver'], ['idioma', 'idiomaBtn'], ['h1', 'h1'], ['intro', 'intro'], ['probar', 'probar'], ['pista', 'pista'], ['solucion', 'solucion'], ['siguiente', 'siguiente'],
    ['limite', 'limite'], ['archivo-t', 'archivo'], ['archivo-n', 'archivoNota'], ['copiar', 'copiar'], ['descargar', 'descargar'], ['borrar', 'borrar'], ['reiniciar', 'reiniciar'], ['lr-t', 'lr'],
    ['cerrar-cmp', 'cerrarCmp'], ['at-t', 'atencion'], ['palabra-t', 'palabra'], ['tabla-t', 'tabla'], ['reservado', 'reservado']]) $(id).textContent = x[k];
  $('idioma').setAttribute('aria-label', x.idioma);
  $('lenguajes').setAttribute('aria-label', x.lenguaje);
  $('relieve').textContent = relieveOn ? x.plano : x.relieve;
  $('anim-menos').setAttribute('aria-label', x.anim.menos);
  $('anim-mas').setAttribute('aria-label', x.anim.mas);
  $('anim-barra').setAttribute('aria-label', x.anim.barra);
  $('anim-t').textContent = etapa === 'entrenar' ? x.anim.rec : suya ? x.anim.tuya : x.anim.ref;
  pintarLeccion();
  pintarModelo();
  anterior = '';
  pelicula.refrescar();
}
function ponerLenguaje() {
  for (const b of $('lenguajes').children) b.setAttribute('aria-pressed', String(b.dataset.lang === leng));
}

/* ---------- Acciones ---------- */
$('forma').addEventListener('submit', (e) => {
  e.preventDefault();
  const n = nucleoActual();
  if (!n) return;
  const src = $('expr').value;
  salida = { ...probar(n, leng, src), src, id: n.id };
  if (etapa === 'depurar') {
    if (salida.ok && n.id === DEPURAR.error.id) { depurado = true; guardar(); }
  } else if (salida.ok) {
    ops[leng][n.id] = salida.op;
    expr[leng][n.id] = src;
    delete borrador[n.id];
    guardar();
    // La corrida normal adopta la expresión desde el siguiente paso; una comparación no se toca.
    if (!corrida.b) { corrida.a.e.ops[n.id] = salida.op; pintarModelo(); }
  }
  pintarResultado();
  pintarEtapas();
  if (etapa !== 'depurar') ponerAnimacion(Boolean(salida.op));
  if (salida.ok && etapa !== 'depurar') $('siguiente').focus({ preventScroll: true });
});
$('expr').addEventListener('input', () => {
  if (etapa === 'depurar') depExpr[depSel] = $('expr').value; else borrador[etapa] = $('expr').value;
  if (salida) { salida = null; pintarResultado(); }
  pintarCodigo();
  if (suya && etapa !== 'depurar') ponerAnimacion();
});
$('codigo').addEventListener('click', (e) => {
  const id = e.target.dataset?.dep;
  if (!id) return;
  depSel = id;
  salida = null;
  pintarLeccion();
  $('expr').focus();
});
$('siguiente').addEventListener('click', () => irA(ETAPAS[ETAPAS.indexOf(etapa) + 1]));
$('pista').addEventListener('click', () => { pistaVista = true; pintarResultado(); });
$('solucion').addEventListener('click', () => {
  borrador[etapa] = porId(etapa).solucion[leng];
  salida = null;
  pintarLeccion();
  ponerAnimacion();
  $('expr').focus();
});
$('comparar').addEventListener('click', () => {
  if (etapa === 'depurar') comparar(DEPURAR.error.id, probar(porId(DEPURAR.error.id), leng, DEPURAR.error[leng]).op, 'aprendizaje');
  else comparar(etapa, salida.op, nucleoActual().comparables[salida.trampa]);
});
$('correr').addEventListener('click', () => correr(!corriendo));
$('reiniciar').addEventListener('click', reiniciar);
$('cerrar-cmp').addEventListener('click', reiniciar);
$('lr').addEventListener('change', reiniciar);
$('etapas').addEventListener('click', (e) => { if (e.target.dataset.id) irA(e.target.dataset.id); });
$('lenguajes').addEventListener('click', (e) => {
  const l = e.target.dataset.lang;
  if (!l || l === leng) return;
  leng = l;
  borrador = {};
  guardar();
  ponerLenguaje();
  reiniciar();
  irA(etapa, false);
});
$('idioma').addEventListener('click', () => { idioma = idioma === 'es' ? 'en' : 'es'; guardarIdioma(idioma); ponerIdioma(); });
$('matriz').addEventListener('click', (e) => { if (e.target.dataset.fila) { fila = Number(e.target.dataset.fila); pintarAtencion(); } });
$('palabra').addEventListener('change', () => { palabra = $('palabra').value; fila = 99; pintarAtencion(); });
$('relieve').addEventListener('click', () => alternarRelieve(!relieveOn));
$('tabla').parentElement.addEventListener('toggle', () => { if ($('tabla').parentElement.open) pintarTabla(); });

$('copiar').addEventListener('click', async () => {
  let ok = true;
  try { await navigator.clipboard.writeText($('archivo').textContent); } catch { ok = false; }
  $('copiar').textContent = ok ? t().copiado : t().noCopia;
  setTimeout(() => { $('copiar').textContent = t().copiar; }, 1600);
});
$('descargar').addEventListener('click', () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([$('archivo').textContent], { type: 'text/plain' }));
  a.download = { go: 'transformer.go', rust: 'transformer.rs', cpp: 'transformer.cpp', python: 'transformer.py', java: 'Transformer.java' }[leng];
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});
$('borrar').addEventListener('click', () => {
  if (!$('borrar').dataset.seguro) {
    $('borrar').dataset.seguro = '1';
    $('borrar').textContent = t().borrarSi;
    setTimeout(() => { delete $('borrar').dataset.seguro; $('borrar').textContent = t().borrar; }, 4000);
    return;
  }
  try { localStorage.removeItem(CLAVE); } catch { /* sin almacenamiento */ }
  expr = { go: {}, rust: {}, cpp: {}, python: {}, java: {} };
  for (const l in ops) ops[l] = {};
  borrador = {};
  depurado = false;
  reiniciar();
  irA('indice');
});
document.addEventListener('visibilitychange', () => { if (document.hidden) { correr(false); pelicula.parar(); } });
window.addEventListener('hashchange', () => { const h = location.hash.slice(1); if (ETAPAS.includes(h) && h !== etapa) irA(h); });

/* ---------- Arranque ---------- */
for (const w of PALABRAS) $('palabra').append(new Option(w, w));
ponerLenguaje();
corrida = { a: nuevaVersion(ops[leng]), b: null };
if (etapa === 'depurar') iniciarDepurar();
else if (ops[leng][etapa]) salida = { ok: true, previa: true };
ponerIdioma();
ponerAnimacion();
