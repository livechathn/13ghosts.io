/**
 * Escena 6: «El puente a Bitcoin»
 * - Modo Cadena: 5 bloques reales minados con doble SHA-256. Cambiar una transacción vieja
 *   rompe ese bloque y todos los siguientes en cascada; reminarlos cuesta trabajo real.
 * - Modo Objetivo: el hash debe ser <= target (entero de 256 bits), con control continuo
 *   para mostrar que «ceros al inicio» es solo una simplificación.
 * - Aviso explícito: cabecera de juguete; la real de Bitcoin mide 80 bytes y ajusta cada 2,016 bloques.
 */

import {
  objetivoDesdeBits,
  objetivoContinuo,
  objetivoAHex,
  crearCadena,
  validarCadena,
  minarBloque,
  GENESIS_PREV,
} from '../nucleo/cadena.js';
import { TEXTOS, plantilla, formatearNumero } from '../textos.js';

const BITS_CADENA = 10;
const TARGET_CADENA = objetivoDesdeBits(BITS_CADENA);
const DATOS_INICIALES = [
  'Génesis: 50 → Ana',
  'Ana → Bruno: 12',
  'Bruno → Carla: 5',
  'Carla → Diego: 3',
  'Diego → Elena: 1',
];

export function crearEscena6({ soporte3D, panelEl, respaldoEl, obtenerIdioma, esWebglActivo }) {
  let modo = 'cadena'; // 'cadena' | 'objetivo'
  let { bloques } = crearCadena(DATOS_INICIALES, TARGET_CADENA);
  let validacion = validarCadena(bloques, TARGET_CADENA);
  let bloqueSel = 1;
  let reminando = false;
  let cancelToken = 0;
  let ultimosIntentosReminar = 0;

  // Modo objetivo numérico continuo
  let bitsFrac = 12.5;

  // --- Escena 3D: 5 cubos encadenados + barra de objetivo ---
  let grupoLocal = null;
  let grupoCadena = null;
  let grupoObjetivo = null;
  const cubos = [];
  const enlaces = [];
  const rotulosBloques = [];
  let barraEspacio = null;
  let barraTarget = null;
  let marcadorHash = null;
  const geometrias = [];
  const materiales = [];

  if (soporte3D) {
    const { THREE, grupoEscena } = soporte3D;
    grupoLocal = new THREE.Group();
    grupoEscena.add(grupoLocal);

    grupoCadena = new THREE.Group();
    grupoLocal.add(grupoCadena);

    const paso = 3.6;
    for (let i = 0; i < 5; i++) {
      const x = (i - 2) * paso;
      const g = new THREE.Group();
      g.position.set(x, 0, 0);

      const boxGeo = new THREE.BoxGeometry(2.3, 2.7, 1.4);
      const fillMat = new THREE.MeshBasicMaterial({ color: 0x3cc878, transparent: true, opacity: 0.16, fog: false });
      const fill = new THREE.Mesh(boxGeo, fillMat);
      g.add(fill);

      const edgeGeo = new THREE.EdgesGeometry(boxGeo);
      const edgeMat = new THREE.LineBasicMaterial({ color: 0x3cc878, transparent: true, opacity: 0.96, fog: false });
      const edge = new THREE.LineSegments(edgeGeo, edgeMat);
      g.add(edge);

      const rot = soporte3D.crearRotulo({
        anchoPx: 256,
        altoPx: 144,
        anchoMundo: 2.05,
        altoMundo: 1.15,
        tamPx: 54,
        subTamPx: 30,
        color: '#eef4f1',
        subColor: '#7ff0b1',
      });
      rot.mesh.position.set(0, 0, 0.74);
      g.add(rot.mesh);
      rotulosBloques.push(rot);

      geometrias.push(boxGeo, edgeGeo);
      materiales.push(fillMat, edgeMat);
      cubos.push({ g, fillMat, edgeMat });
      grupoCadena.add(g);

      if (i > 0) {
        const lGeo = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(x - paso + 1.2, 0, 0),
          new THREE.Vector3(x - 1.2, 0, 0),
        ]);
        const lMat = new THREE.LineBasicMaterial({ color: 0x5be6f5, transparent: true, opacity: 0.9, fog: false });
        const line = new THREE.Line(lGeo, lMat);
        geometrias.push(lGeo);
        materiales.push(lMat);
        enlaces.push({ line, lMat });
        grupoCadena.add(line);
      }
    }

    // Visualización 3D del modo objetivo numérico (recta de 0 a 2^256)
    grupoObjetivo = new THREE.Group();
    grupoObjetivo.visible = false;
    grupoLocal.add(grupoObjetivo);

    const espGeo = new THREE.BoxGeometry(16, 1.1, 0.3);
    const espMat = new THREE.MeshBasicMaterial({ color: 0x364752, transparent: true, opacity: 0.65, fog: false });
    barraEspacio = new THREE.Mesh(espGeo, espMat);
    grupoObjetivo.add(barraEspacio);

    const tGeo = new THREE.BoxGeometry(1, 1.35, 0.5).translate(0.5, 0, 0);
    const tMat = new THREE.MeshBasicMaterial({ color: 0x3cc878, transparent: true, opacity: 0.82, fog: false });
    barraTarget = new THREE.Mesh(tGeo, tMat);
    barraTarget.position.set(-8, 0, 0.2);
    grupoObjetivo.add(barraTarget);

    const hGeo = new THREE.BoxGeometry(0.22, 2.6, 0.7);
    const hMat = new THREE.MeshBasicMaterial({ color: 0x5be6f5, fog: false });
    marcadorHash = new THREE.Mesh(hGeo, hMat);
    marcadorHash.position.set(-4, 0, 0.45);
    grupoObjetivo.add(marcadorHash);

    geometrias.push(espGeo, tGeo, hGeo);
    materiales.push(espMat, tMat, hMat);
  }

  function actualizar3D() {
    if (!soporte3D) return;
    grupoCadena.visible = modo === 'cadena';
    grupoObjetivo.visible = modo === 'objetivo';

    if (modo === 'cadena') {
      validacion.resultados.forEach((r, i) => {
        const c = cubos[i];
        const col = r.valido ? 0x3cc878 : 0xf26464;
        c.fillMat.color.setHex(col);
        c.edgeMat.color.setHex(col);
        c.fillMat.opacity = i === bloqueSel ? 0.30 : 0.14;
        c.g.scale.setScalar(i === bloqueSel ? 1.08 : 1);
        if (rotulosBloques[i]) {
          rotulosBloques[i].ponerTexto(
            `#${i}`,
            r.hashCalculado.slice(0, 8),
            r.valido ? '#eef4f1' : '#ffb5b5',
          );
        }
        if (i > 0) {
          const e = enlaces[i - 1];
          e.lMat.color.setHex(r.prevCoincide && r.valido ? 0x5be6f5 : 0xf26464);
          e.lMat.opacity = r.prevCoincide && r.valido ? 0.9 : 0.35;
        }
      });
    } else {
      // Escala visual sobre el tramo [2^(256-15) .. 2^(256-9)] para ver el movimiento fino del target
      const frac = Math.max(0.04, Math.min(1, Math.pow(2, -(bitsFrac - 9.5))));
      barraTarget.scale.x = frac * 16;
      const hashVal = validacion.resultados[0].valor;
      const target = objetivoContinuo(bitsFrac);
      const ratio = Number((hashVal * 1000n) / (target > 0n ? target : 1n)) / 1000;
      const xHash = -8 + Math.min(15.6, Math.max(0.2, frac * 16 * Math.min(2.2, ratio)));
      marcadorHash.position.x = xHash;
      marcadorHash.material.color.setHex(hashVal <= target ? 0x5be6f5 : 0xf26464);
    }
    soporte3D.pedirCuadro();
  }

  // --- Respaldo plano ---
  function sincronizarRespaldo() {
    respaldoEl.replaceChildren();
    const wrap = document.createElement('div');
    wrap.className = 'respaldo-bloques';
    validacion.resultados.forEach((r, i) => {
      const card = document.createElement('div');
      card.className = 'rbloque ' + (r.valido ? 'ok' : 'roto');
      const h = document.createElement('strong');
      h.textContent = `#${i}`;
      const c = document.createElement('code');
      c.textContent = r.hashCalculado.slice(0, 10);
      card.append(h, c);
      wrap.appendChild(card);
    });
    respaldoEl.appendChild(wrap);
  }

  // --- DOM ---
  panelEl.replaceChildren();

  const tele = document.createElement('div');
  tele.className = 'e3-telemetria';
  tele.dataset.zona = 'superior';
  const aviso80 = document.createElement('span');
  aviso80.className = 'met-lab';
  const estadoCad = document.createElement('strong');
  estadoCad.className = 'met-val';
  tele.append(aviso80, estadoCad);

  const panel = document.createElement('section');
  panel.className = 'e3-panel';
  panel.dataset.zona = 'inferior';
  panel.setAttribute('aria-labelledby', 'e6-titulo');

  const cab = document.createElement('div');
  cab.className = 'e3-cab';
  const kicker = document.createElement('span');
  kicker.className = 'kicker';
  const titulo = document.createElement('h1');
  titulo.id = 'e6-titulo';
  const tabsModo = document.createElement('div');
  tabsModo.className = 'e6-modos';
  const btnModoCad = document.createElement('button');
  btnModoCad.type = 'button';
  btnModoCad.className = 'chip-preset';
  const btnModoObj = document.createElement('button');
  btnModoObj.type = 'button';
  btnModoObj.className = 'chip-preset';
  tabsModo.append(btnModoCad, btnModoObj);
  const frase = document.createElement('p');
  frase.className = 'e3-frase';
  cab.append(kicker, titulo, tabsModo, frase);

  // Zona Modo A: cadena de 5 bloques
  const zonaCadena = document.createElement('div');
  zonaCadena.className = 'e6-cadena';

  const tabsBloques = document.createElement('div');
  tabsBloques.className = 'e6-bloques-tabs';
  const btnsBloque = bloques.map((_, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip-preset';
    b.addEventListener('click', () => {
      bloqueSel = i;
      actualizar3D();
      pintarUI();
    });
    tabsBloques.appendChild(b);
    return b;
  });

  const filaEdit = document.createElement('div');
  filaEdit.className = 'e1-fila';
  const inpDatos = document.createElement('input');
  inpDatos.type = 'text';
  inpDatos.className = 'e1-input';
  inpDatos.maxLength = 48;
  inpDatos.spellcheck = false;
  inpDatos.setAttribute('aria-label', 'Transacción');

  const btnReminar = document.createElement('button');
  btnReminar.type = 'button';
  btnReminar.className = 'btn primario';
  const btnCancelar = document.createElement('button');
  btnCancelar.type = 'button';
  btnCancelar.className = 'btn peligro';
  btnCancelar.hidden = true;
  filaEdit.append(inpDatos, btnReminar, btnCancelar);

  const infoBloque = document.createElement('p');
  infoBloque.className = 'e3-estado';
  zonaCadena.append(tabsBloques, filaEdit, infoBloque);

  // Zona Modo B: objetivo numérico (hash <= target)
  const zonaObjetivo = document.createElement('div');
  zonaObjetivo.className = 'e6-objetivo';
  zonaObjetivo.hidden = true;

  const objRangoFila = document.createElement('div');
  objRangoFila.className = 'e3-bits-fila';
  const objRango = document.createElement('input');
  objRango.type = 'range';
  objRango.min = '10';
  objRango.max = '14';
  objRango.step = '0.25';
  objRango.value = String(bitsFrac);
  objRango.setAttribute('aria-label', 'Target');
  const objBitsVal = document.createElement('strong');
  objBitsVal.className = 'e3-bits-val';
  objRangoFila.append(objRango, objBitsVal);

  const objHex = document.createElement('p');
  objHex.className = 'e6-hex-cmp';
  const objNota = document.createElement('p');
  objNota.className = 'e3-estado ok';
  zonaObjetivo.append(objRangoFila, objHex, objNota);

  panel.append(cab, zonaCadena, zonaObjetivo);
  panelEl.append(tele, panel);

  function reminarCadenaAsync() {
    if (reminando) return;
    const primeroRoto = validacion.resultados.findIndex((r) => !r.valido);
    if (primeroRoto < 0) return;

    const tok = ++cancelToken;
    reminando = true;
    ultimosIntentosReminar = 0;
    pintarUI();

    let idx = primeroRoto;
    function paso() {
      if (tok !== cancelToken) return;
      const prevHash = idx === 0 ? GENESIS_PREV : bloques[idx - 1].hash;
      const res = minarBloque({ indice: idx, prevHash, datos: bloques[idx].datos }, TARGET_CADENA);
      if (res.encontrado) {
        bloques[idx] = res.bloque;
        ultimosIntentosReminar += res.intentos;
      }
      validacion = validarCadena(bloques, TARGET_CADENA);
      actualizar3D();
      if (!esWebglActivo()) sincronizarRespaldo();
      idx += 1;
      if (idx < bloques.length) {
        pintarUI();
        setTimeout(paso, 35);
      } else {
        reminando = false;
        pintarUI();
      }
    }
    setTimeout(paso, 16);
  }

  inpDatos.addEventListener('input', () => {
    if (reminando) return;
    bloques[bloqueSel] = { ...bloques[bloqueSel], datos: inpDatos.value };
    validacion = validarCadena(bloques, TARGET_CADENA);
    actualizar3D();
    if (!esWebglActivo()) sincronizarRespaldo();
    pintarUI();
  });

  btnReminar.addEventListener('click', reminarCadenaAsync);
  btnCancelar.addEventListener('click', () => {
    cancelToken += 1;
    reminando = false;
    pintarUI();
  });

  btnModoCad.addEventListener('click', () => {
    modo = 'cadena';
    actualizar3D();
    pintarUI();
    if (soporte3D) requestAnimationFrame(() => soporte3D.reencuadrar());
  });
  btnModoObj.addEventListener('click', () => {
    modo = 'objetivo';
    actualizar3D();
    pintarUI();
    if (soporte3D) requestAnimationFrame(() => soporte3D.reencuadrar());
  });

  objRango.addEventListener('input', () => {
    bitsFrac = Number(objRango.value);
    actualizar3D();
    pintarUI();
  });

  function pintarUI() {
    const idioma = obtenerIdioma();
    const t = TEXTOS[idioma].e6;
    const rotos = validacion.resultados.filter((r) => !r.valido).length;

    kicker.textContent = t.kicker;
    titulo.textContent = t.titulo;
    btnModoCad.textContent = t.tabCadena;
    btnModoCad.setAttribute('aria-pressed', modo === 'cadena' ? 'true' : 'false');
    btnModoObj.textContent = t.tabObjetivo;
    btnModoObj.setAttribute('aria-pressed', modo === 'objetivo' ? 'true' : 'false');

    aviso80.textContent = t.aviso80;
    estadoCad.textContent = validacion.valida ? t.estadoValida : plantilla(t.estadoRota, { n: rotos });

    zonaCadena.hidden = modo !== 'cadena';
    zonaObjetivo.hidden = modo !== 'objetivo';

    if (modo === 'cadena') {
      frase.textContent = t.fraseCadena;
      btnsBloque.forEach((b, i) => {
        const ok = validacion.resultados[i].valido;
        b.textContent = `#${i} ${ok ? '✓' : '✕'}`;
        b.setAttribute('aria-pressed', i === bloqueSel ? 'true' : 'false');
      });
      if (document.activeElement !== inpDatos) {
        inpDatos.value = bloques[bloqueSel].datos;
      }
      inpDatos.disabled = reminando;

      btnReminar.hidden = reminando || validacion.valida;
      btnReminar.textContent = plantilla(t.btnReminar, { n: rotos });
      btnCancelar.hidden = !reminando;
      btnCancelar.textContent = t.btnCancelar;

      const r = validacion.resultados[bloqueSel];
      if (reminando) {
        infoBloque.className = 'e3-estado minando';
        infoBloque.textContent = plantilla(t.reminando, { intentos: formatearNumero(ultimosIntentosReminar, idioma) });
      } else if (!validacion.valida) {
        infoBloque.className = 'e3-estado mal';
        infoBloque.textContent = plantilla(t.cadenaRotaNota, {
          idx: bloqueSel,
          rotos,
          hash: r.hashCalculado.slice(0, 12),
        });
      } else if (ultimosIntentosReminar > 0) {
        infoBloque.className = 'e3-estado ok';
        infoBloque.textContent = plantilla(t.reparada, { intentos: formatearNumero(ultimosIntentosReminar, idioma) });
      } else {
        infoBloque.className = 'e3-estado';
        infoBloque.textContent = plantilla(t.bloqueInfo, {
          idx: bloqueSel,
          nonce: bloques[bloqueSel].nonce,
          hash: r.hashCalculado.slice(0, 12),
        });
      }
    } else {
      frase.textContent = t.fraseObjetivo;
      const target = objetivoContinuo(bitsFrac);
      const tHex = objetivoAHex(target).slice(0, 16);
      const hHex = validacion.resultados[0].hashCalculado.slice(0, 16);
      const pasa = validacion.resultados[0].valor <= target;
      objBitsVal.textContent = `${bitsFrac.toFixed(2)} bits`;
      objHex.textContent = `target = 0x${tHex}…  |  hash #0 = 0x${hHex}… → ${pasa ? '≤ target ✓' : '> target ✕'}`;
      objNota.textContent = t.notaObjetivo;
    }
  }

  actualizar3D();
  if (!esWebglActivo()) sincronizarRespaldo();
  pintarUI();

  return {
    redimensionar(caja, camera, calcularEncuadreLibre) {
      if (!grupoLocal || !camera) return;
      const enc = calcularEncuadreLibre({
        anchoPx: caja.anchoPx,
        altoPx: caja.altoPx,
        topPx: caja.topPx,
        bottomPx: caja.bottomPx,
        anchoObj: 17.5,
        altoObj: 4.2,
        fovGrados: camera.fov,
      });
      camera.position.set(0, 0, enc.dist);
      camera.lookAt(0, 0, 0);
      grupoLocal.position.set(0, enc.yMundo, 0);
    },
    actualizar(_dt, tAcum, reducido) {
      if (!grupoLocal) return;
      if (modo === 'cadena' && !reducido) {
        cubos.forEach((c, i) => {
          c.g.rotation.y = Math.sin(tAcum * 0.5 + i * 0.6) * 0.14;
        });
      }
    },
    necesitaAnimar() {
      return modo === 'cadena';
    },
    cambiarIdioma() {
      pintarUI();
      if (!esWebglActivo()) sincronizarRespaldo();
    },
    sincronizarRespaldo,
    destroy() {
      cancelToken += 1;
      if (soporte3D && grupoLocal) {
        soporte3D.grupoEscena.remove(grupoLocal);
        for (const g of geometrias) g.dispose();
        for (const m of materiales) m.dispose();
        for (const r of rotulosBloques) r.dispose();
      }
    },
  };
}
