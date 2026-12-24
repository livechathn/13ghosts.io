import test from 'node:test';
import assert from 'node:assert/strict';

import { NUCLEOS, porId, probar } from '../../docs/dojo/code/motor/nucleos.js';
import { OPS } from '../../docs/dojo/code/motor/modelo.js';
import { crearTraza, crearRecorrido, modeloDePrueba } from '../../docs/dojo/code/motor/traza.js';
import {
  crearPiezas,
  estadoValoresOperacion,
  calcularLayoutOperacion,
  calcularLayoutRecorrido,
  calcularFocoRecorrido,
  aristasGradiente,
  posicionCelda,
  colorValor,
  colorTextoCelda,
  formatearCelda,
} from '../../docs/dojo/code/arena/piezas.js';

function crearMockEntorno() {
  let renders = 0;
  let disposes = 0;
  let contextLostForced = false;
  let contextLostHandler = null;
  let resizeDisconnected = false;

  const mockCanvas = {
    width: 128,
    height: 128,
    setAttribute() {},
    addEventListener(ev, fn) { if (ev === 'webglcontextlost') contextLostHandler = fn; },
    removeEventListener(ev, fn) { if (ev === 'webglcontextlost' && contextLostHandler === fn) contextLostHandler = null; },
    getContext: () => ({
      clearRect() {},
      fillRect() {},
      strokeRect() {},
      fillText() {},
      beginPath() {},
      moveTo() {},
      lineTo() {},
      stroke() {},
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
      font: '',
      textAlign: '',
      textBaseline: '',
    }),
  };

  class DummyGeo {
    constructor() { this.attributes = { position: { array: new Float32Array(51), needsUpdate: false } }; }
    translate() { return this; }
    rotateX() { return this; }
    setAttribute(k, v) { this.attributes[k] = v; }
    dispose() { disposes++; }
  }
  class DummyMat {
    constructor() { this.color = { set() {} }; this.opacity = 1; }
    dispose() { disposes++; }
  }
  class DummyMesh {
    constructor() { this.position = { set() {}, y: 0 }; this.visible = true; }
  }

  const mockTHREE = {
    Scene: class { add() {} },
    Group: class { add() {} remove() {} },
    PerspectiveCamera: class {
      constructor(fov) { this.fov = fov; this.aspect = 1; this.position = { set() {} }; }
      lookAt() {}
      updateProjectionMatrix() {}
    },
    HemisphereLight: class {},
    DirectionalLight: class { constructor() { this.position = { set() {} }; } },
    BoxGeometry: DummyGeo,
    PlaneGeometry: DummyGeo,
    BufferGeometry: DummyGeo,
    BufferAttribute: class { constructor(arr) { this.array = arr; this.needsUpdate = false; } },
    MeshStandardMaterial: DummyMat,
    MeshBasicMaterial: DummyMat,
    LineBasicMaterial: DummyMat,
    Mesh: DummyMesh,
    Line: DummyMesh,
    CanvasTexture: class { constructor() { this.needsUpdate = false; } dispose() { disposes++; } },
    Matrix4: class {
      makeScale() { return this; }
      setPosition() { return this; }
    },
    Color: class {
      constructor() { this.r = 0; this.g = 0; this.b = 0; }
      setRGB(r, g, b) { this.r = r; this.g = g; this.b = b; return this; }
      lerp() { return this; }
    },
    InstancedMesh: class {
      constructor(g, m, count) {
        this.count = count;
        this.instanceMatrix = { needsUpdate: false };
        this.instanceColor = { needsUpdate: false };
      }
      setMatrixAt() {}
      setColorAt() {}
      dispose() { disposes++; }
    },
    WebGLRenderer: class {
      constructor() { this.domElement = mockCanvas; }
      setClearColor() {}
      setPixelRatio() {}
      setSize() {}
      render() { renders++; }
      dispose() { disposes++; }
      forceContextLoss() { contextLostForced = true; }
    },
  };

  const caja = {
    clientWidth: 360,
    clientHeight: 300,
    children: [],
    replaceChildren(...els) { this.children = els; },
  };

  const prevDoc = globalThis.document;
  const prevRO = globalThis.ResizeObserver;
  globalThis.document = { createElement: () => mockCanvas };
  globalThis.ResizeObserver = class {
    observe() {}
    disconnect() { resizeDisconnected = true; }
  };

  return {
    caja,
    mockTHREE,
    stats: () => ({ renders, disposes, contextLostForced, resizeDisconnected }),
    dispararContextLost: () => contextLostHandler && contextLostHandler({ preventDefault() {} }),
    restaurar() {
      globalThis.document = prevDoc;
      globalThis.ResizeObserver = prevRO;
    },
  };
}

test('piezas.js: las 8 operaciones, expresión equivocada j*k+p, fuera:true, error, ir hacia atrás y cerrar sin fugas', async () => {
  const env = crearMockEntorno();
  let perdio = 0;
  try {
    const piezas = await crearPiezas(env.caja, { alPerder: () => { perdio++; }, threeModule: env.mockTHREE });

    // 1) Las ocho operaciones correctas: monta, recorre adelante, atrás y vuelve a -1
    for (const n of NUCLEOS) {
      const traza = crearTraza(n.id, OPS[n.id], 'go');
      const layout = calcularLayoutOperacion(traza.matrices);
      assert.equal(layout.items.length, traza.matrices.length);
      assert.ok(layout.bounds.maxX > layout.bounds.minX);

      piezas.operacion(traza);
      assert.equal(piezas.total(), traza.pasos.length);

      // Determinismo hacia adelante y hacia atrás
      const antes = estadoValoresOperacion(traza, 0, false);
      const medio = estadoValoresOperacion(traza, Math.floor(traza.pasos.length / 2), true);
      const deVuelta = estadoValoresOperacion(traza, 0, false);
      assert.deepEqual(antes, deVuelta, `volver atrás en ${n.id} debe restaurar estado exacto`);
      assert.ok(medio.size === traza.matrices.length);

      piezas.ir(0, 0.35);
      piezas.ir(traza.pasos.length - 1, 0.9);
      piezas.ir(0, 0.1);
      piezas.ir(-1, 0);
    }

    // 2) Expresión equivocada (j*k+p) y fuera:true (p*k+j) y error (j - i > 0 en rust)
    const trazaMal = crearTraza('indice', probar(porId('indice'), 'go', 'j*k+p').op, 'go');
    piezas.operacion(trazaMal);
    const idxMal = trazaMal.pasos.findIndex((p) => !p.bien);
    assert.ok(idxMal >= 0);
    piezas.ir(idxMal, 0.5);
    piezas.ir(idxMal, 0.9);

    const trazaFuera = crearTraza('indice', probar(porId('indice'), 'go', 'p*k+j').op, 'go');
    piezas.operacion(trazaFuera);
    const idxFuera = trazaFuera.pasos.findIndex((p) => p.lee.some((c) => c.fuera));
    assert.ok(idxFuera >= 0);
    piezas.ir(idxFuera, 0.45);

    const trazaErr = crearTraza('oculta', probar(porId('oculta'), 'rust', 'j - i > 0').op, 'rust');
    piezas.operacion(trazaErr);
    piezas.ir(trazaErr.pasos.length - 1, 0.5);

    // 3) Encuadre en 360×300, 390×320 y 640×380 sin errores
    for (const [w, h] of [[360, 300], [390, 320], [640, 380]]) {
      env.caja.clientWidth = w;
      env.caja.clientHeight = h;
      piezas.ir(0, 0.5);
    }

    // 4) Colores y formato deterministas (-Infinity, negativos, NaN, texto oscuro en celdas claras)
    assert.equal(formatearCelda(-Infinity), '-inf');
    assert.equal(formatearCelda(NaN), 'NaN');
    assert.deepEqual(colorValor(-Infinity), [0.051, 0.043, 0.071]);
    assert.ok(colorValor(-2, 4)[2] > colorValor(2, 4)[2], 'negativos van hacia azul #3987e5');
    assert.equal(colorTextoCelda(10, 10), '#04140b', 'celda clara debe usar texto oscuro #04140b');
    assert.equal(colorTextoCelda(0, 10), '#f2eff4', 'celda oscura debe usar texto claro #f2eff4');

    // Posición fuera de matriz queda fuera de sus límites
    const lay = calcularLayoutOperacion(trazaFuera.matrices);
    const bItem = lay.items.find((x) => x.matriz.id === 'b');
    const [fx] = posicionCelda(bItem, 99, true);
    assert.ok(Math.abs(fx - bItem.cx) > bItem.ancho / 2, 'fuera:true debe salir de fuera de la matriz');

    // 5) Pérdida de contexto y cierre limpio sin fugas
    env.dispararContextLost();
    assert.equal(perdio, 1);
    piezas.cerrar();
    const st = env.stats();
    assert.equal(st.contextLostForced, true);
    assert.equal(st.resizeDisconnected, true);
    assert.ok(st.renders > 20);
    assert.ok(st.disposes > 10);
    assert.equal(env.caja.children.length, 0);
  } finally {
    env.restaurar();
  }
});

test('piezas.js: recorrido completo de «tela» (12 etapas + gradiente dz->x), ida/vuelta y 3 tamaños', async () => {
  const env = crearMockEntorno();
  try {
    const rec = crearRecorrido(modeloDePrueba());
    const layout = calcularLayoutRecorrido(rec.etapas);
    assert.equal(layout.items.length, rec.etapas.length);
    assert.ok(layout.bounds.maxX > layout.bounds.minX);
    assert.ok(layout.bounds.maxZ > layout.bounds.minZ);

    const aristas = aristasGradiente(rec.etapas);
    assert.ok(aristas.length >= 10);
    assert.equal(aristas[0].de, 'dz', 'el gradiente arranca en dz');
    assert.ok(aristas.some((a) => a.a === 'x'), 'el gradiente llega de vuelta hasta x');

    const piezas = await crearPiezas(env.caja, { alPerder: () => {}, threeModule: env.mockTHREE });
    piezas.recorrido(rec);
    assert.equal(piezas.total(), rec.etapas.length + 1);

    // Recorrer todas las etapas adelante, la etapa final de gradiente y luego hacia atrás
    for (let p = 0; p < piezas.total(); p++) {
      piezas.ir(p, 0.25);
      piezas.ir(p, 0.85);
    }
    piezas.ir(rec.etapas.length, 0.5);
    piezas.ir(4, 0.4);
    piezas.ir(-1, 0);

    for (const [w, h] of [[550, 340], [358, 320], [360, 300], [390, 320], [640, 380]]) {
      env.caja.clientWidth = w;
      env.caja.clientHeight = h;
      piezas.ir(rec.etapas.length, 0.6);
    }

    // Cámara determinista en recorrido: plano general en -1 y final; se acerca a etapa activa + fuentes `desde`
    const fInit = calcularFocoRecorrido(layout, rec, -1, 0);
    const fFinal = calcularFocoRecorrido(layout, rec, rec.etapas.length, 0.5);
    const fEtapa = calcularFocoRecorrido(layout, rec, 4, 0.6); // s con fuentes q, k
    assert.deepEqual(fInit, fFinal, 'plano general igual en -1 y en el paso final');
    assert.ok(fEtapa.spanX < fInit.spanX || fEtapa.spanZ < fInit.spanZ, 'la cámara debe acercarse a la etapa activa y sus fuentes');
    assert.deepEqual(
      calcularFocoRecorrido(layout, rec, 4, 0.6),
      fEtapa,
      'calcularFocoRecorrido debe ser 100 % determinista',
    );

    // Verificar tamaño proyectado >= 12 px para etiquetas en 550×340 y 358×320
    const vFovRad = (30 * Math.PI) / 180;
    for (const [w, h] of [[550, 340], [358, 320]]) {
      const hFovRad = 2 * Math.atan(Math.tan(vFovRad / 2) * (w / h));
      const distH = (fEtapa.spanX * 0.5 / 0.87) / Math.tan(hFovRad / 2);
      const distV = ((fEtapa.spanZ * 0.5 * 0.91 + 0.24) / 0.87) / Math.tan(vFovRad / 2);
      const dist = Math.max(distH, distV, 2.6);
      const worldH = 2 * dist * Math.tan(vFovRad / 2);
      const pxGlyph = (66 / 96) * (0.64 / worldH) * h;
      assert.ok(pxGlyph >= 12, `Etiqueta de etapa en ${w}x${h} debe medir >= 12 px (midió ${pxGlyph.toFixed(1)} px)`);
    }

    piezas.cerrar();
    const st = env.stats();
    assert.equal(st.contextLostForced, true);
    assert.equal(st.resizeDisconnected, true);
    assert.ok(st.renders >= 30);
    assert.equal(env.caja.children.length, 0);
  } finally {
    env.restaurar();
  }
});
