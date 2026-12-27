/**
 * Escena 5: «El correo de hoy» (SPF · DKIM · DMARC)
 * - Tres puertas 3D rotuladas (SPF, DKIM, DMARC) + carta luminosa deslizándose a través de ellas.
 * - Remitente (From: avisos@banc0.ejemplo.test) SIEMPRE visible también en celular.
 * - Las tres predicciones empiezan en «?» y «Cruzar puertas» solo se activa al elegir las tres.
 */

import { CASOS_CORREO, evaluarCorreo } from '../nucleo/correo.js';
import { TEXTOS, plantilla } from '../textos.js';

const PUERTAS = ['spf', 'dkim', 'dmarc'];
const POS_X = { spf: -5.2, dkim: 0, dmarc: 5.2 };

export function crearEscena5({ soporte3D, panelEl, respaldoEl, obtenerIdioma, esWebglActivo }) {
  let casoIdx = 0;
  let revelado = false;
  let pred = { spf: null, dkim: null, dmarc: null };
  let progresoCarta = 0;

  let grupoLocal = null;
  let carta = null;
  let cartaMat = null;
  const puertas3D = {};
  const rotulos = [];
  const geometrias = [];
  const materiales = [];

  if (soporte3D) {
    const { THREE, grupoEscena } = soporte3D;
    grupoLocal = new THREE.Group();
    grupoEscena.add(grupoLocal);

    for (const id of PUERTAS) {
      const g = new THREE.Group();
      g.position.set(POS_X[id], 0, 0);
      const mGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(3.4, 5.0, 0.5));
      const mMat = new THREE.LineBasicMaterial({ color: 0x5be6f5, transparent: true, opacity: 0.92, fog: false });
      g.add(new THREE.LineSegments(mGeo, mMat));

      const pGeo = new THREE.PlaneGeometry(3.15, 4.75);
      const pMat = new THREE.MeshBasicMaterial({
        color: 0x5be6f5,
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide,
        fog: false,
      });
      g.add(new THREE.Mesh(pGeo, pMat));

      const rot = soporte3D.crearRotulo({
        anchoPx: 320,
        altoPx: 88,
        anchoMundo: 3.4,
        altoMundo: 0.94,
        tamPx: 56,
        color: '#eef4f1',
      });
      rot.ponerTexto(id.toUpperCase());
      rot.mesh.position.set(0, 3.2, 0.25);
      g.add(rot.mesh);
      rotulos.push(rot);

      geometrias.push(mGeo, pGeo);
      materiales.push(mMat, pMat);
      puertas3D[id] = { g, mMat, pMat };
      grupoLocal.add(g);
    }

    const rielGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-8.2, -2.75, 0),
      new THREE.Vector3(8.2, -2.75, 0),
    ]);
    const rielMat = new THREE.LineBasicMaterial({ color: 0x5d7680, transparent: true, opacity: 0.78, fog: false });
    grupoLocal.add(new THREE.Line(rielGeo, rielMat));

    const cGeo = new THREE.BoxGeometry(2.0, 1.35, 0.28);
    cartaMat = new THREE.MeshBasicMaterial({ color: 0xeef4f1, transparent: true, opacity: 0.96, fog: false });
    carta = new THREE.Mesh(cGeo, cartaMat);
    const bordeGeo = new THREE.EdgesGeometry(cGeo);
    const bordeMat = new THREE.LineBasicMaterial({ color: 0x040608, fog: false });
    carta.add(new THREE.LineSegments(bordeGeo, bordeMat));
    carta.position.set(-7.4, 0, 0.9);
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
        const v = pred[id];
        const col = v === null ? 0x6f848c : v ? 0x5be6f5 : 0xf5ab3d;
        p.mMat.color.setHex(col);
        p.pMat.color.setHex(col);
        p.pMat.opacity = v === null ? 0.1 : 0.18;
      } else {
        const col = ev[id] ? 0x3cc878 : 0xf26464;
        p.mMat.color.setHex(col);
        p.pMat.color.setHex(col);
        p.pMat.opacity = 0.24;
      }
    }
    if (cartaMat) {
      cartaMat.color.setHex(revelado && ev.esEngano ? 0xf5ab3d : 0xeef4f1);
    }
    soporte3D.pedirCuadro();
  }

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
      s.textContent = revelado
        ? (ok ? t.pasa : t.falla)
        : (pred[id] === null ? '?' : pred[id] ? t.pasa : t.falla);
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
  fromVista.className = 'met-dato';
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
      pred[id] = pred[id] === null ? true : !pred[id];
      actualizarColores3D();
      if (!esWebglActivo()) sincronizarRespaldo();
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
    pred = { spf: null, dkim: null, dmarc: null };
    progresoCarta = 0;
    actualizarColores3D();
    if (!esWebglActivo()) sincronizarRespaldo();
    pintarUI();
    if (soporte3D) requestAnimationFrame(() => soporte3D.reencuadrar());
  }

  btnRevelar.addEventListener('click', () => {
    if (PUERTAS.some((id) => pred[id] === null)) return;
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
    const todasElegidas = PUERTAS.every((id) => pred[id] !== null);

    avisoModelo.textContent = t.avisoModelo;
    fromVista.textContent = `From: avisos@${caso.fromDominio}`;
    fromVista.className = 'met-dato' + (caso.id === 'parecido' ? ' alerta' : '');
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
        const val = pred[id];
        b.textContent = val === null ? `${etiqueta}: ?` : `${etiqueta}: ${val ? t.pasa : t.falla}`;
        b.className = 'btn e5-puerta-btn' + (val === true ? ' acento' : val === false ? ' peligro' : '');
      } else {
        const real = ev[id];
        const acerto = pred[id] === real;
        b.textContent = `${etiqueta}: ${real ? t.pasa : t.falla} ${acerto ? '✓' : '·'}`;
        b.className = 'btn e5-puerta-btn ' + (real ? 'primario' : 'peligro');
      }
    }

    btnRevelar.hidden = revelado;
    btnRevelar.disabled = !todasElegidas;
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
      const vertical = caja.anchoPx < 640;
      const sep = vertical ? 4.1 : 5.2;
      PUERTAS.forEach((id, i) => {
        puertas3D[id].g.position.x = (i - 1) * sep;
        puertas3D[id].g.scale.setScalar(vertical ? 0.88 : 1);
      });
      const enc = calcularEncuadreLibre({
        anchoPx: caja.anchoPx,
        altoPx: caja.altoPx,
        topPx: caja.topPx,
        bottomPx: caja.bottomPx,
        anchoObj: vertical ? 13.0 : 16.4,
        altoObj: vertical ? 7.2 : 7.8,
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
      const span = puertas3D.dmarc ? Math.abs(puertas3D.dmarc.g.position.x) + 1.8 : 7.0;
      carta.position.x = -span + progresoCarta * (span * 2);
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
        for (const r of rotulos) r.dispose();
      }
    },
  };
}
