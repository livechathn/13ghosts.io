import test from 'node:test';
import assert from 'node:assert/strict';
import {
  verificarSello,
  validarFechaHashcash,
  esBase64Hashcash,
  acunarSello,
} from '../../docs/academy/math/cryptography/hashcash/nucleo/sello.js';
import { crearEscena2 } from '../../docs/academy/math/cryptography/hashcash/escenas/escena2.js';
import { crearEscena3 } from '../../docs/academy/math/cryptography/hashcash/escenas/escena3.js';
import { crearEscena4 } from '../../docs/academy/math/cryptography/hashcash/escenas/escena4.js';
import { TEXTOS } from '../../docs/academy/math/cryptography/hashcash/textos.js';

/** Mini DOM suficiente para ejercitar las escenas sin navegador ni WebGL. */
function crearMiniDom() {
  class MiniEl {
    constructor(tag) {
      this.tagName = tag.toUpperCase();
      this.children = [];
      this.dataset = {};
      this.attributes = {};
      this.listeners = new Map();
      this._text = '';
      this.className = '';
      this.hidden = false;
      this.disabled = false;
      this.value = '';
      this.type = '';
      this.id = '';
      this.classList = {
        add: (...cs) => {
          const set = new Set(this.className.split(/\s+/).filter(Boolean));
          for (const c of cs) set.add(c);
          this.className = Array.from(set).join(' ');
        },
        toggle: (c, force) => {
          const set = new Set(this.className.split(/\s+/).filter(Boolean));
          const on = force === undefined ? !set.has(c) : Boolean(force);
          if (on) set.add(c);
          else set.delete(c);
          this.className = Array.from(set).join(' ');
        },
      };
    }
    get textContent() {
      if (this.children.length === 0) return this._text;
      return this.children.map((c) => c.textContent).join('');
    }
    set textContent(v) {
      this._text = String(v ?? '');
      this.children = [];
    }
    append(...nodes) {
      for (const n of nodes) this.children.push(n);
    }
    appendChild(n) {
      this.children.push(n);
      return n;
    }
    replaceChildren(...nodes) {
      this.children = [];
      this._text = '';
      this.append(...nodes);
    }
    setAttribute(k, v) {
      this.attributes[k] = String(v);
    }
    getAttribute(k) {
      return this.attributes[k] ?? null;
    }
    addEventListener(ev, fn) {
      if (!this.listeners.has(ev)) this.listeners.set(ev, new Set());
      this.listeners.get(ev).add(fn);
    }
    removeEventListener(ev, fn) {
      if (this.listeners.has(ev)) this.listeners.get(ev).delete(fn);
    }
    dispatch(ev) {
      const fns = this.listeners.get(ev);
      if (fns) for (const fn of Array.from(fns)) fn({ target: this });
    }
    find(pred) {
      if (pred(this)) return this;
      for (const c of this.children) {
        const hit = c.find(pred);
        if (hit) return hit;
      }
      return null;
    }
    findAll(pred, out = []) {
      if (pred(this)) out.push(this);
      for (const c of this.children) c.findAll(pred, out);
      return out;
    }
  }

  return {
    createElement: (tag) => new MiniEl(tag),
    activeElement: null,
  };
}

function crearMockWorkerClass() {
  const instancias = [];
  class MockWorker {
    constructor(url, opts) {
      this.url = url;
      this.opts = opts;
      this.mensajes = [];
      this.terminated = false;
      this.listeners = new Map();
      instancias.push(this);
    }
    addEventListener(ev, fn) {
      if (!this.listeners.has(ev)) this.listeners.set(ev, new Set());
      this.listeners.get(ev).add(fn);
    }
    removeEventListener(ev, fn) {
      if (this.listeners.has(ev)) this.listeners.get(ev).delete(fn);
    }
    postMessage(msg) {
      this.mensajes.push(msg);
    }
    emit(ev, payload) {
      const fns = this.listeners.get(ev);
      if (fns) for (const fn of Array.from(fns)) fn(payload);
    }
    terminate() {
      this.terminated = true;
    }
  }
  return { MockWorker, instancias };
}

test('Bloqueo 1 (sello.js): rechaza fechas malformadas, azar vacío, contador vacío y campos inválidos antes del hash', () => {
  assert.equal(validarFechaHashcash('261227'), true);
  assert.equal(validarFechaHashcash('2612271830'), true);
  assert.equal(validarFechaHashcash('261227183059'), true);
  assert.equal(validarFechaHashcash('260230'), false);
  assert.equal(validarFechaHashcash('261301'), false);
  assert.equal(validarFechaHashcash('2612272500'), false);
  assert.equal(validarFechaHashcash('abc123'), false);

  // Con bits=0 el SHA-1 siempre tendría >= 0 ceros, así que cualquier aceptación probaría falta de validación previa
  const invalidos = [
    '1:0:269999:k@ejemplo.test::Abc123:AA', // fecha mes 99
    '1:0:260230:k@ejemplo.test::Abc123:AA', // 30 de febrero
    '1:0:no-fecha:k@ejemplo.test::Abc123:AA', // fecha no numérica
    '1:0:261227:k@ejemplo.test:::AA', // azar vacío
    '1:0:261227:k@ejemplo.test::Abc123:', // contador vacío
    '1:0:261227:::Abc123:AA', // recurso vacío
    '1:0:261227:k@ejemplo.test::bad!char:AA', // azar fuera de Base64
    '1:0:261227:k@ejemplo.test::Abc123:bad!cnt', // contador fuera de Base64
    '1:0:261227:k@ejemplo.test::=:AA', // relleno solo sin payload
    '1:0:261227:k@ejemplo.test::==:AA', // doble relleno sin payload
    '1:0:261227:k@ejemplo.test::A=B:AA', // relleno en medio del azar
    '1:0:261227:k@ejemplo.test::Abc123:=', // contador solo "="
    '1:0:261227:k@ejemplo.test::Abc123:==', // contador solo "=="
    '1:0:261227:k@ejemplo.test::Abc123:A=B', // relleno en medio del contador
    '1:0:261227:k@ejemplo.test::Abc===:AA', // más de dos "="
    '1:0:261227:k@ejemplo.test::AA=:AA', // relleno con longitud no múltiplo de 4
    '1:0:261227:k@ejemplo.test::ABCD=:AA', // relleno con longitud 5
    '1:0:261227:k@ejemplo.test::ABCDE==:AA', // relleno con longitud 7
    '1:0:261227:k@ejemplo.test::Abc123:AA=', // contador con relleno inválido
    '1:0:261227:k@ejemplo.test::Abc123:ABCD=', // contador longitud 5
    '1:0:261227:k@ejemplo.test::Abc123:ABCDE==', // contador longitud 7
    '0:0:261227:k@ejemplo.test::Abc123:AA', // versión 0
  ];

  for (const s of invalidos) {
    const v = verificarSello(s, { bitsMinimos: 0 });
    assert.equal(v.valido, false, `Sello malformado debió ser rechazado: ${s}`);
  }

  for (const mal of ['=', '==', 'A=B', 'AA=', 'ABCD=', 'ABCDE==']) {
    assert.equal(esBase64Hashcash(mal), false, `esBase64Hashcash debe rechazar ${mal}`);
  }
  for (const bien of ['AA', 'Abc123', 'AA==', 'AAA=', 'NcWu5vm3uHdwOlLX', 'E1Zq']) {
    assert.equal(esBase64Hashcash(bien), true, `esBase64Hashcash debe aceptar ${bien}`);
  }

  // Sellos bien formados (incluyendo relleno al final y los acuñados por nuestro código) sí pasan
  assert.equal(verificarSello('1:0:261227:k@ejemplo.test::Abc123:AA', { recursoEsperado: 'k@ejemplo.test', bitsMinimos: 0 }).valido, true);
  assert.equal(verificarSello('1:0:261227:k@ejemplo.test::AAA=:AA==', { recursoEsperado: 'k@ejemplo.test', bitsMinimos: 0 }).valido, true);
  const acunado = acunarSello({ recurso: 'k@ejemplo.test', bits: 8, fecha: '261227' });
  assert.equal(verificarSello(acunado.sello, { recursoEsperado: 'k@ejemplo.test', bitsMinimos: 8 }).valido, true);
});

test('Bloqueo 2 (escena3.js): cambiar destinatario tras 1 intento o tras Cancelar inicia sesión nueva y verifica contra el nuevo', () => {
  const prevDoc = globalThis.document;
  const prevWorker = globalThis.Worker;
  const dom = crearMiniDom();
  const { MockWorker, instancias } = crearMockWorkerClass();
  globalThis.document = dom;
  globalThis.Worker = MockWorker;

  try {
    const panelEl = dom.createElement('div');
    const respaldoEl = dom.createElement('div');
    const e3 = crearEscena3({
      soporte3D: null,
      panelEl,
      respaldoEl,
      obtenerIdioma: () => 'es',
      esWebglActivo: () => false,
    });

    const recInput = panelEl.find((el) => el.id === 'e3-recurso-in');
    const rango = panelEl.find((el) => el.id === 'e3-rango');
    const btnPaso = panelEl.find((el) => el.tagName === 'BUTTON' && el.textContent === TEXTOS.es.e3.btnPaso);
    const btnBuscar = panelEl.find((el) => el.tagName === 'BUTTON' && el.textContent === TEXTOS.es.e3.btnBuscar);
    const btnCancelar = panelEl.find((el) => el.tagName === 'BUTTON' && el.className.includes('peligro'));
    const btnVerificar = panelEl.find((el) => el.tagName === 'BUTTON' && el.className.includes('acento'));

    // 1) Dar un intento con k@ejemplo.test
    btnPaso.dispatch('click');

    // 2) Cambiar destinatario a ana@ejemplo.test y lanzar búsqueda
    recInput.value = 'ana@ejemplo.test';
    recInput.dispatch('change');
    btnBuscar.dispatch('click');

    assert.equal(instancias.length, 1);
    const msg1 = instancias[0].mensajes.find((m) => m.tipo === 'acunar');
    assert.ok(msg1.prefijo.includes(':ana@ejemplo.test:'), `Prefijo debió actualizarse a ana@ejemplo.test, fue ${msg1.prefijo}`);
    assert.equal(msg1.desde, 0, 'Al cambiar destinatario la sesión debe reiniciar desde 0');

    // 3) Cancelar, cambiar a bruno@ejemplo.test y bajar a 4 bits
    btnCancelar.dispatch('click');
    recInput.value = 'bruno@ejemplo.test';
    recInput.dispatch('input');
    rango.value = '4';
    rango.dispatch('input');
    btnBuscar.dispatch('click');

    const acunares = instancias[0].mensajes.filter((m) => m.tipo === 'acunar');
    const msg2 = acunares[acunares.length - 1];
    assert.ok(msg2.prefijo.includes(':bruno@ejemplo.test:'), `Tras cancelar, prefijo debió usar bruno@ejemplo.test, fue ${msg2.prefijo}`);

    // Acuñar un sello real para bruno@ejemplo.test y entregarlo por el worker
    const real = acunarSello({ recurso: 'bruno@ejemplo.test', bits: 4, fecha: '261227', azar: 'TestBruno001' });
    instancias[0].emit('message', {
      data: {
        tipo: 'hecho',
        id: msg2.id,
        sello: real.sello,
        intentos: real.intentos,
        ms: 12,
        hex: real.hex,
        ceros: real.ceros,
        bits: Array.from(real.bits),
      },
    });

    // Pulsar Verificar: debe enviar recursoEsperado === 'bruno@ejemplo.test'
    btnVerificar.dispatch('click');
    const msgVerif = instancias[0].mensajes.find((m) => m.tipo === 'medirVerificar');
    assert.equal(msgVerif.recursoEsperado, 'bruno@ejemplo.test');
    assert.equal(msgVerif.sello, real.sello);
    e3.destroy();
  } finally {
    globalThis.document = prevDoc;
    globalThis.Worker = prevWorker;
  }
});

test('Bloqueo 3 (escena3 y escena4): worker lento (>250ms) no duplica tarea; error termina worker y usa respaldo; lotes cancelados se descartan', async () => {
  const prevDoc = globalThis.document;
  const prevWorker = globalThis.Worker;
  const dom = crearMiniDom();
  const { MockWorker, instancias } = crearMockWorkerClass();
  globalThis.document = dom;
  globalThis.Worker = MockWorker;

  try {
    // A) Escena 4: worker tarda 300ms sin responder -> NO se termina ni duplica en hilo principal
    const panel4 = dom.createElement('div');
    const respaldo4 = dom.createElement('div');
    const e4 = crearEscena4({
      soporte3D: null,
      panelEl: panel4,
      respaldoEl: respaldo4,
      obtenerIdioma: () => 'es',
      esWebglActivo: () => false,
    });
    assert.equal(instancias.length, 1);
    const w4 = instancias[0];
    const lote1 = w4.mensajes.find((m) => m.tipo === 'lote');
    assert.ok(lote1);

    await new Promise((r) => setTimeout(r, 300));
    assert.equal(w4.terminated, false, 'Worker lento no debe terminarse por timeout arbitrario');

    // Lanzar lote #2 (cambiando bits) y enviar mensaje tardío del lote #1 -> debe descartarse
    const btn6 = panel4.find((el) => el.tagName === 'BUTTON' && el.dataset.bits === '6');
    btn6.dispatch('click');
    const lotes = w4.mensajes.filter((m) => m.tipo === 'lote');
    const lote2 = lotes[lotes.length - 1];
    assert.notEqual(lote1.id, lote2.id);

    // Inyectar mensaje tardío de lote1 (con 64 valores gigantes 999999)
    w4.emit('message', { data: { tipo: 'loteHecho', id: lote1.id, intentos: Array(64).fill(999999) } });
    const metMedia = panel4.findAll((el) => el.className === 'met-val')[1];
    assert.equal(metMedia.textContent, '—', 'Mensaje tardío de lote cancelado debe descartarse');

    // Ahora simular error real del worker -> debe terminar el worker y completar en hilo principal
    w4.emit('error', new Error('worker crashed'));
    assert.equal(w4.terminated, true, 'En error del worker debe llamarse terminate() antes del respaldo');
    await new Promise((r) => setTimeout(r, 120));
    assert.notEqual(metMedia.textContent, '—', 'Tras fallo del worker el respaldo local debe completar el lote');
    e4.destroy();

    // B) Escena 3: worker lento (>250ms) no duplica en hilo principal; error termina worker y cae a tandas
    const panel3 = dom.createElement('div');
    const respaldo3 = dom.createElement('div');
    const e3 = crearEscena3({
      soporte3D: null,
      panelEl: panel3,
      respaldoEl: respaldo3,
      obtenerIdioma: () => 'es',
      esWebglActivo: () => false,
    });
    const rango3 = panel3.find((el) => el.id === 'e3-rango');
    rango3.value = '4';
    rango3.dispatch('input');
    const btnBuscar3 = panel3.find((el) => el.tagName === 'BUTTON' && el.textContent === TEXTOS.es.e3.btnBuscar);
    btnBuscar3.dispatch('click');
    const w3 = instancias[instancias.length - 1];
    await new Promise((r) => setTimeout(r, 300));
    assert.equal(w3.terminated, false, 'En Escena 3, worker lento no debe terminarse ni duplicarse');
    // Error real en worker -> terminate() y tandas locales completan el sello de 4 bits (una sola vez)
    w3.emit('error', new Error('worker failed'));
    w3.emit('error', new Error('segundo error ignorado'));
    assert.equal(w3.terminated, true, 'En error de worker de Escena 3 debe llamarse terminate()');
    await new Promise((r) => setTimeout(r, 60));
    const zonaSello = panel3.find((el) => el.className === 'e3-sello-zona');
    assert.equal(zonaSello.hidden, false, 'Tras fallo del worker, las tandas locales deben acuñar el sello');
    e3.destroy();

    // C) Escena 3: crear -> cancelar -> error en carga del worker viejo -> buscar de nuevo -> termina
    //    y un error tardío del worker viejo NO debe tocar al worker nuevo
    const panel3b = dom.createElement('div');
    const respaldo3b = dom.createElement('div');
    const e3b = crearEscena3({
      soporte3D: null,
      panelEl: panel3b,
      respaldoEl: respaldo3b,
      obtenerIdioma: () => 'es',
      esWebglActivo: () => false,
    });
    const rango3b = panel3b.find((el) => el.id === 'e3-rango');
    rango3b.value = '4';
    rango3b.dispatch('input');
    const btnBuscar3b = panel3b.find((el) => el.tagName === 'BUTTON' && el.textContent === TEXTOS.es.e3.btnBuscar);
    const btnCancelar3b = panel3b.find((el) => el.tagName === 'BUTTON' && el.className.includes('peligro'));
    const zonaSello3b = panel3b.find((el) => el.className === 'e3-sello-zona');

    btnBuscar3b.dispatch('click');
    const wViejo3 = instancias[instancias.length - 1];
    btnCancelar3b.dispatch('click');
    // Falla la carga del worker ya cancelado: debe quedar terminado y en null, SIN arrancar respaldo del trabajo cancelado
    wViejo3.emit('error', new Error('module load failed after cancel'));
    assert.equal(wViejo3.terminated, true, 'Error tras cancelar debe terminar el worker muerto');
    assert.equal(zonaSello3b.hidden, true, 'Error tras cancelar no debe acuñar el trabajo cancelado');

    // Buscar de nuevo: debe crear un worker NUEVO (no quedarse esperando al muerto)
    btnBuscar3b.dispatch('click');
    const wNuevo3 = instancias[instancias.length - 1];
    assert.notEqual(wNuevo3, wViejo3, 'La nueva búsqueda debe instanciar un worker nuevo');
    // Un error tardío del worker viejo no toca al worker nuevo
    wViejo3.emit('error', new Error('late error from old worker'));
    assert.equal(wNuevo3.terminated, false, 'Error de instancia vieja no debe tocar a la nueva');
    // Si el nuevo falla durante búsqueda activa, cae a respaldo local y termina
    wNuevo3.emit('error', new Error('new worker failed'));
    assert.equal(wNuevo3.terminated, true);
    await new Promise((r) => setTimeout(r, 60));
    assert.equal(zonaSello3b.hidden, false, 'La nueva búsqueda debe completar al caer al respaldo');
    e3b.destroy();

    // D) Escena 4: crear -> cancelar -> error en worker viejo -> lanzar nuevo lote -> termina sin quedar colgado
    const panel4b = dom.createElement('div');
    const respaldo4b = dom.createElement('div');
    const e4b = crearEscena4({
      soporte3D: null,
      panelEl: panel4b,
      respaldoEl: respaldo4b,
      obtenerIdioma: () => 'es',
      esWebglActivo: () => false,
    });
    const wViejo4 = instancias[instancias.length - 1];
    const btnCancelar4b = panel4b.find((el) => el.tagName === 'BUTTON' && el.className.includes('peligro'));
    btnCancelar4b.dispatch('click');
    wViejo4.emit('error', new Error('load failed after cancel'));
    assert.equal(wViejo4.terminated, true, 'Escena 4: error tras cancelar debe terminar worker muerto');

    const btn6b = panel4b.find((el) => el.tagName === 'BUTTON' && el.dataset.bits === '6');
    btn6b.dispatch('click');
    const wNuevo4 = instancias[instancias.length - 1];
    assert.notEqual(wNuevo4, wViejo4, 'Escena 4: nuevo lote debe crear instancia nueva');
    wViejo4.emit('error', new Error('late error from old worker'));
    assert.equal(wNuevo4.terminated, false, 'Escena 4: error de instancia vieja no debe tocar a la nueva');
    wNuevo4.emit('error', new Error('active worker failed'));
    assert.equal(wNuevo4.terminated, true);
    await new Promise((r) => setTimeout(r, 120));
    const metMedia4b = panel4b.findAll((el) => el.className === 'met-val')[1];
    assert.notEqual(metMedia4b.textContent, '—', 'Escena 4: el nuevo lote debe completar tras error del worker');
    e4b.destroy();
  } finally {
    globalThis.document = prevDoc;
    globalThis.Worker = prevWorker;
  }
});

test('Bloqueo 4 (escena2.js): destroy() impide repintar respaldo ajeno tras await y subtle.verify=false nunca afirma firma real', async () => {
  const prevDoc = globalThis.document;
  const prevCrypto = globalThis.crypto;
  const dom = crearMiniDom();
  globalThis.document = dom;

  let resolverVerify;
  const subtleMock = {
    async generateKey() { return { publicKey: {}, privateKey: {} }; },
    async encrypt() { return new Uint8Array([1, 2, 3, 4]).buffer; },
    async decrypt() { return new TextEncoder().encode('Pago 10 a Ana').buffer; },
    async sign() { return new Uint8Array([9, 8, 7, 6]).buffer; },
    verify() {
      return new Promise((resolve) => { resolverVerify = resolve; });
    },
  };
  Object.defineProperty(globalThis, 'crypto', {
    configurable: true,
    value: {
      getRandomValues: (arr) => arr.fill(7),
      subtle: subtleMock,
    },
  });

  try {
    // Caso A: cambiar de escena mientras WebCrypto espera
    const panelA = dom.createElement('div');
    const respaldoA = dom.createElement('div');
    const e2a = crearEscena2({
      soporte3D: null,
      panelEl: panelA,
      respaldoEl: respaldoA,
      obtenerIdioma: () => 'es',
      esWebglActivo: () => false,
    });
    // Esperar a que llegue al await de verify
    await new Promise((r) => setTimeout(r, 15));
    e2a.destroy();
    respaldoA.textContent = 'RESPALDO_OTRA_ESCENA';
    resolverVerify(true);
    await new Promise((r) => setTimeout(r, 15));
    assert.equal(respaldoA.textContent, 'RESPALDO_OTRA_ESCENA', 'Escena 2 destruida no debe repintar respaldo de otra escena');

    // Caso B: subtle.verify devuelve false -> no afirmar firma real
    const panelB = dom.createElement('div');
    const respaldoB = dom.createElement('div');
    const e2b = crearEscena2({
      soporte3D: null,
      panelEl: panelB,
      respaldoEl: respaldoB,
      obtenerIdioma: () => 'es',
      esWebglActivo: () => false,
    });
    await new Promise((r) => setTimeout(r, 15));
    resolverVerify(false);
    await new Promise((r) => setTimeout(r, 15));

    const feedback = panelB.find((el) => el.getAttribute('role') === 'status');
    assert.equal(feedback.textContent, TEXTOS.es.e2.avisoFirmaFallida);
    assert.notEqual(feedback.textContent, TEXTOS.es.e2.avisoWebCrypto);
    e2b.destroy();
  } finally {
    globalThis.document = prevDoc;
    Object.defineProperty(globalThis, 'crypto', { configurable: true, value: prevCrypto });
  }
});
