/**
 * Escena 5: «El correo de hoy» (SPF · DKIM · DMARC)
 * - Carta luminosa 3D cruzando tres puertas (SPF, DKIM, DMARC) en 4 casos reales:
 *   legítimo, reenviado, alterado y dominio parecido (banc0.ejemplo.test).
 * - La persona predice cada puerta y luego se revela.
 * - Cierre: el dominio parecido pasa las tres; autenticar no es ser honesto.
 */

import { CASOS_CORREO, evaluarCorreo } from '../nucleo/correo.js';
import { TEXTOS, plantilla } from '../textos.js';

const PUERTAS = ['spf', 'dkim', 'dmarc'];
const POS_X = { spf: -5.4, dkim: 0, dmarc: 5.4 };

export function crearEscena5({ soporte3D, panelEl, respaldoEl, obtenerIdioma, esWebglActivo }) {
  let casoIdx = 0;
  let revelado = false;
  let pred = { spf: true, dkim: true, dmarc: true };
  let progresoCarta = 0; // 0 = inicio izquierda, 1 = cruzó las 3 puertas

  // --- Escena 3D: 3 puertas + carta deslizante ---
  let grupoLocal = null;
  let carta = null;
  let cartaMat = null;
  const puertas3D = {};
  const geometrias = [];
  const materiales = [];

  if (soporte3D) {
    const { THREE, grupoEscena } = soporte3D;
    grupoLocal = new THREE.Group();
    grupoEscena.add(grupoLocal);

    for (const id of PUERTAS) {
      const g = new THREE.Group();
      g.position.set(POS_X[id], 0, 0);
      const mGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(3.4, 5.4, 0.5));
      const mMat = new THREE.LineBasicMaterial({ color: 0x5be6f5, transparent: true, opacity: 0.85 });
      g.add(new THREE.LineSegments(mGeo, mMat));

      const pGeo = new THREE.PlaneGeometry(3.1, 5.1);
      const pMat = new THREE.MeshBasicMaterial({ color: 0x5be6f5, transparent: true, opacity: 0.08, side: THREE.DoubleSide });
      g.add(new THREE.Mesh(pGeo, pMat));

      geometrias.push(mGeo, pGeo);
      materiales.push(mMat, pMat);
      puertas3D[id] = { g, mMat, pMat };
      grupoLocal.add(g);
    }

    const rielGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-8.5, -2.9, 0),
      new THREE.Vector3(8.5, -2.9, 0),
    ]);
    const rielMat = new THREE.LineBasicMaterial({ color: 0x3b4d54, transparent: true, opacity: 0.65 });
    grupoLocal.add(new THREE.Line(rielGeo, rielMat));

    const cGeo = new THREE.BoxGeometry(2.0, 1.35, 0.28);
    cartaMat = new THREE.MeshBasicMaterial({ color: 0xeef4f1, wireframe: false, transparent: true, opacity: 0.92 });
    carta = new THREE.Mesh(cGeo, cartaMat);
    const bordeGeo = new THREE.EdgesGeometry(cGeo);
    const bordeMat = new THREE.LineBasicMaterial({ color: 0x040608 });
    carta.add(new THREE.LineSegments(bordeGeo, bordeMat));
    carta.position.set(-7.6, 0, 0.9);
    grupoLocal.add(carta);

    geometrias.push(rielGeo, cGeo, bordeGeo);
    materiales.push(rielMat, cartaMat, bordeMat);
  }

  function actualizarColores3D() {
    if (!soporte3D) return;
    const ev = evaluarCorreo(CASOS_CORREO[casoIdx]);
    for (const id of PUERTAS) {
      const p = puertas3D[id];
      if (!revelado) {
        p.mMat.color.setHex(pred[id] ? 0x5be6f5 : 0x8a9aa0);
        p.pMat.color.setHex(pred[id] ? 0x5be6f5 : 0x8a9aa0);
        p.pMat.opacity = 0.08;
      } else {
        const col = ev[id] ? 0x3cc878 : 0xf26464;
        p.mMat.color.setHex(col);
        p.pMat.color.setHex(col);
        p.pMat.opacity = 0.2;
      }
    }
    if (cartaMat) {
      cartaMat.color.setHex(revelado && ev.esEngano ? 0xf5ab3d : 0xeef4f1);
    }
    soporte3D.pedirCuadro();
  }

  // --- Respaldo plano ---
  function sincronizarRespaldo() {
    respaldoEl.replaceChildren();
    const t = TEXTOS[obtenerIdioma()].e5;
    const ev = evaluarCorreo(CASOS_CORREO[casoIdx]);
    const wrap = document.createElement('div');
    wrap.className = 'respaldo-puertas';
    for (const id of PUERTAS) {
      const item = document.createElement('div');
      const ok = ev[id];
      item.className = 'rpuerta' + (revelado ? (ok ? ' activa' : ' falla') : '');
      const h = document.createElement('strong');
      h.textContent = id.toUpperCase();
      const s = document.createElement('span');
      s.textContent = revelado ? (ok ? t.pasa : t.falla) : (pred[id] ? t.pasa : t.falla);
      item.append(h, s);
      wrap.appendChild(item);
    }
    respaldoEl.appendChild(wrap);
  }

  // --- DOM ---
  panelEl.replaceChildren();

  const tele = document.createElement('div');
  tele.className = 'e3-telemetria';
  tele.dataset.zona = 'superior';
  const avisoModelo = document.createElement('span');
  avisoModelo.className = 'met-lab';
  const fromVista = document.createElement('code');
  fromVista.className = 'met-hex';
  tele.append(avisoModelo, fromVista);

  const panel = document.createElement('section');
  panel.className = 'e3-panel';
  panel.dataset.zona = 'inferior';
  panel.setAttribute('aria-labelledby', 'e5-titulo');

  const cab = document.createElement('div');
  cab.className = 'e3-cab';
  const kicker = document.createElement('span');
  kicker.className = 'kicker';
  const titulo = document.createElement('h1');
  titulo.id = 'e5-titulo';
  const descCaso = document.createElement('p');
  descCaso.className = 'e3-frase';
  cab.append(kicker, titulo, descCaso);

  const tabsCasos = document.createElement('div');
  tabsCasos.className = 'e5-casos';
  const btnsCasos = CASOS_CORREO.map((c, idx) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip-preset';
    b.addEventListener('click', () => seleccionarCaso(idx));
    tabsCasos.appendChild(b);
    return b;
  });

  const filaPuertas = document.createElement('div');
  filaPuertas.className = 'e5-puertas';
  const btnsPuerta = {};
  for (const id of PUERTAS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn e5-puerta-btn';
    b.addEventListener('click', () => {
      if (revelado) return;
      pred[id] = !pred[id];
      actualizarColores3D();
      pintarUI();
    });
    btnsPuerta[id] = b;
    filaPuertas.appendChild(b);
  }

  const acciones = document.createElement('div');
  acciones.className = 'e3-acciones';
  const btnRevelar = document.createElement('button');
  btnRevelar.type = 'button';
  btnRevelar.className = 'btn primario';
  const btnSiguiente = document.createElement('button');
  btnSiguiente.type = 'button';
  btnSiguiente.className = 'btn';
  btnSiguiente.hidden = true;
  acciones.append(btnRevelar, btnSiguiente);

  const estado = document.createElement('p');
  estado.className = 'e3-estado';
  estado.setAttribute('role', 'status');

  panel.append(cab, tabsCasos, filaPuertas, acciones, estado);
  panelEl.append(tele, panel);

  function seleccionarCaso(idx) {
    casoIdx = idx;
    revelado = false;
    pred = { spf: true, dkim: true, dmarc: true };
    progresoCarta = 0;
    actualizarColores3D();
    if (!esWebglActivo()) sincronizarRespaldo();
    pintarUI();
    if (soporte3D) requestAnimationFrame(() => soporte3D.reencuadrar());
  }

  btnRevelar.addEventListener('click', () => {
    revelado = true;
    progresoCarta = 0.01;
    actualizarColores3D();
    if (!esWebglActivo()) sincronizarRespaldo();
    pintarUI();
    if (soporte3D) soporte3D.pedirCuadro();
  });

  btnSiguiente.addEventListener('click', () => {
    seleccionarCaso((casoIdx + 1) % CASOS_CORREO.length);
  });

  function pintarUI() {
    const t = TEXTOS[obtenerIdioma()].e5;
    const caso = CASOS_CORREO[casoIdx];
    const ev = evaluarCorreo(caso);

    avisoModelo.textContent = t.avisoModelo;
    fromVista.textContent = `From: avisos@${caso.fromDominio}`;
    kicker.textContent = t.kicker;
    titulo.textContent = t.titulo;
    descCaso.textContent = t.casos[caso.id].desc;

    btnsCasos.forEach((b, i) => {
      b.textContent = t.casos[CASOS_CORREO[i].id].nombre;
      b.setAttribute('aria-pressed', i === casoIdx ? 'true' : 'false');
    });

    for (const id of PUERTAS) {
      const b = btnsPuerta[id];
      const etiqueta = id.toUpperCase();
      if (!revelado) {
        b.textContent = `${etiqueta}: ${pred[id] ? t.pasa : t.falla}`;
        b.className = 'btn e5-puerta-btn' + (pred[id] ? ' acento' : '');
      } else {
        const real = ev[id];
        const acerto = pred[id] === real;
        b.textContent = `${etiqueta}: ${real ? t.pasa : t.falla} ${acerto ? '✓' : '·'}`;
        b.className = 'btn e5-puerta-btn ' + (real ? 'primario' : 'peligro');
      }
    }

    btnRevelar.hidden = revelado;
    btnRevelar.textContent = t.btnRevelar;
    btnSiguiente.hidden = !revelado;
    btnSiguiente.textContent = t.btnSiguiente;

    estado.className = 'e3-estado';
    if (!revelado) {
      estado.textContent = t.instruccion;
    } else {
      const aciertos = PUERTAS.filter((id) => pred[id] === ev[id]).length;
      estado.classList.add(caso.id === 'parecido' ? 'minando' : 'ok');
      estado.textContent = `${plantilla(t.aciertos, { n: aciertos })} ${t.casos[caso.id].revelacion}`;
    }
  }

  actualizarColores3D();
  pintarUI();
  if (!esWebglActivo()) sincronizarRespaldo();

  return {
    redimensionar(caja, camera, calcularEncuadreLibre) {
      if (!grupoLocal || !camera) return;
      const enc = calcularEncuadreLibre({
        anchoPx: caja.anchoPx,
        altoPx: caja.altoPx,
        topPx: caja.topPx,
        bottomPx: caja.bottomPx,
        anchoObj: 17.8,
        altoObj: 6.8,
        fovGrados: camera.fov,
      });
      camera.position.set(0, 0, enc.dist);
      camera.lookAt(0, 0, 0);
      grupoLocal.position.set(0, enc.yMundo, 0);
    },
    actualizar(dt, _tAcum, reducido) {
      if (!carta) return;
      if (revelado && progresoCarta < 1) {
        progresoCarta = reducido ? 1 : Math.min(1, progresoCarta + dt * 1.1);
      }
      const x = -7.6 + progresoCarta * 15.2;
      carta.position.x = x;
      carta.position.y = Math.sin(progresoCarta * Math.PI * 3) * 0.25;
    },
    necesitaAnimar() {
      return revelado && progresoCarta < 1;
    },
    cambiarIdioma() {
      pintarUI();
      if (!esWebglActivo()) sincronizarRespaldo();
    },
    sincronizarRespaldo,
    destroy() {
      if (soporte3D && grupoLocal) {
        soporte3D.grupoEscena.remove(grupoLocal);
        for (const g of geometrias) g.dispose();
        for (const m of materiales) m.dispose();
      }
    },
  };
}
