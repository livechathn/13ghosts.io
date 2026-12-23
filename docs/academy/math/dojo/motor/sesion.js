/**
 * Motor de sesión del Dojo: única dueña de fases, velas, reloj, ritmo, repaso, Guardián y comparación.
 * JS puro ESM sin DOM ni three.js. Recibe el reloj `ahora()` desde fuera.
 */

import { crearRng } from './azar.js';
import { puertaPorId } from './registro.js';

export const TOTAL_PUESTOS = 12;
export const TOTAL_ACIERTOS_CALMA = 8;
export const GUIADAS_CALMA = 2;
export const MAX_RONDA_CALMA = 5;
export const MAX_VELAS = 3;
export const GUARDIAN_RACHA_OBJETIVO = 5;
export const PLAZO_INICIAL_MS = 20000;
export const PLAZO_MIN_MS = 4000;
export const PLAZO_MAX_MS = 25000;
export const PESOS_NIVEL = [1, 1.6, 2.3, 3.2];

export function pesoNivel(nivel) {
  const idx = Math.max(1, Math.min(4, nivel)) - 1;
  return PESOS_NIVEL[idx];
}

export function mediana(valores) {
  if (!valores || valores.length === 0) return null;
  const ord = valores.slice().sort((a, b) => a - b);
  const mid = Math.floor(ord.length / 2);
  return ord.length % 2 === 1 ? ord[mid] : (ord[mid - 1] + ord[mid]) / 2;
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function pesoDigitosCuenta(cuenta) {
  if (!cuenta || !cuenta.texto) return { maxW: 0, totalW: 0 };
  const nums = (String(cuenta.texto).match(/\d+/g) || []).map((s) => s.length);
  const maxW = nums.length ? Math.max(...nums) : 0;
  const totalW = nums.reduce((a, b) => a + b, 0);
  return { maxW, totalW };
}

function cmpDigitos(a, b) {
  return a.maxW - b.maxW;
}

export function crearSesion(opciones = {}) {
  const ahora = typeof opciones.ahora === 'function' ? opciones.ahora : () => Date.now();
  const onEvento = typeof opciones.onEvento === 'function' ? opciones.onEvento : null;
  const resolverPuerta = typeof opciones.resolverPuerta === 'function' ? opciones.resolverPuerta : puertaPorId;
  const primeraVisita = opciones.primeraVisita !== false;
  const tieneSemillaExplicita = opciones.semilla !== undefined && opciones.semilla !== null;
  const semillaFija = opciones.semillaFija !== undefined ? Boolean(opciones.semillaFija) : tieneSemillaExplicita;
  let semillaActual = tieneSemillaExplicita ? opciones.semilla : ((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0);
  let partidasIniciadas = 0;

  let rng = crearRng(semillaActual);
  let puerta = resolverPuerta(opciones.puertaId || 'suma');
  if (!puerta || puerta.estado !== 'abierta') {
    throw new Error(`Puerta inválida o sellada: ${opciones.puertaId}`);
  }

  let modo = opciones.modo === 'calma' ? 'calma' : 'reloj';
  let rondaCalma = clamp(Number(opciones.rondaCalma) || 1, 1, MAX_RONDA_CALMA);
  const rondasCalmaPorPuerta = new Map();
  let escaleraActiva = [];
  let aciertosCalma = 0;
  let etapaFormaCalma = 'hueco'; // 'hueco' | 'final'
  let revisandoErrorCalma = false;
  let pasoErrorCalmaIdx = 0;
  let ultimaCuentaTexto = null;
  let ultimoPesoDigitosCalma = null;
  let pesoCuentaActualCalma = null;
  let tecnicaAnteriorCalma = null;
  let cambioTecnicaCalma = false;

  let fase = primeraVisita ? 'portada' : 'seleccion';
  let estadoReloj = 'mostrando'; // 'respondiendo' | 'mostrando' | 'pausa'
  let estadoAntesDePausa = 'mostrando';

  let turno = 0;
  let puestoCombate = 0; // 1..12
  let indiceForma = 0;
  let destinoTrasFormaRepaso = 'combate'; // 'combate' | 'guardian'
  let velas = MAX_VELAS;
  let rachaCombate = 0;
  let rachaGuardian = 0;
  let intentosGuardian = 0;
  let fallosGuardian = 0;

  let plazoMs = PLAZO_INICIAL_MS;
  let tiemposRitmo = []; // últimos 5 aciertos de combate normal como ms / peso(nivel)
  const nivelesPorPuerta = new Map(); // persiste niveles alcanzados al repetir puerta en la misma visita
  let niveles = {}; // { tecnicaId: 1..4 }
  let rachaRapida = {}; // { tecnicaId: count }
  let rachaFallos = {}; // { tecnicaId: count }
  let statsTecnica = {}; // { tecnicaId: { aciertos, fallos } }
  let ultimaTecnicaFallada = null;

  let colaRepaso = new Map(); // puesto (1..12) -> { tecnica, nivel }
  let paresCongelados = []; // puestos 1..5 -> { tecnica, nivel, plazoMs, inicioMs, inicioAcierto, guardianMs, guardianAcierto }
  let guardianParActual = 0;
  let textosVistos = new Set();
  let ultimasCinco = [];
  let contadorCuentas = 0;

  let cuentaActual = null;
  let esRepasoActual = false;
  let plazoActualMs = PLAZO_INICIAL_MS;
  let intentoResuelto = false;
  let esperandoContinuar = false;

  // Reloj interno: solo avanza en estadoReloj === 'respondiendo'
  let acumuladoMs = 0;
  let inicioTramoMs = null;

  let ultimoResultado = null;
  let resumenFinal = null;
  const suscriptores = new Set();
  if (onEvento) suscriptores.add(onEvento);

  function factorTiempoActual() {
    const f = Number(puerta && puerta.factorTiempo);
    if (!Number.isFinite(f) || f <= 0) return 1;
    return clamp(f, 1, 3);
  }

  function construirEscaleraCalma(puertaObj, ronda) {
    // Contrato: puerta.escaleras = 5 rondas de 8 puestos leídas tal cual, sin sustituir niveles
    if (Array.isArray(puertaObj.escaleras) && puertaObj.escaleras.length > 0) {
      const idxRonda = clamp(ronda - 1, 0, puertaObj.escaleras.length - 1);
      const rondaEsc = puertaObj.escaleras[idxRonda];
      if (Array.isArray(rondaEsc) && rondaEsc.length > 0) {
        const out = [];
        for (let i = 0; i < TOTAL_ACIERTOS_CALMA; i++) {
          const p = rondaEsc[Math.min(i, rondaEsc.length - 1)];
          out.push({
            tecnica: p.tecnica,
            nivel: p.nivel,
            escalon: p.escalon ?? 1,
          });
        }
        return out;
      }
    }
    const nivelFallback = Math.min(4, Math.max(1, ronda - 1));
    return Array.from({ length: TOTAL_ACIERTOS_CALMA }, (_, i) => ({
      tecnica: puertaObj.tecnicas[i % puertaObj.tecnicas.length].id,
      nivel: nivelFallback,
      escalon: 1,
    }));
  }

  function inicializarContadores() {
    if (!semillaFija && partidasIniciadas > 0) {
      semillaActual = ((Date.now() ^ Math.floor(Math.random() * 0x7fffffff) ^ (partidasIniciadas * 2654435761)) >>> 0) || 13;
    }
    rng = crearRng(semillaActual);
    turno = 0;
    puestoCombate = 0;
    indiceForma = 0;
    destinoTrasFormaRepaso = 'combate';
    velas = MAX_VELAS;
    rachaCombate = 0;
    rachaGuardian = 0;
    intentosGuardian = 0;
    fallosGuardian = 0;
    const ft = factorTiempoActual();
    plazoMs = Math.round(PLAZO_INICIAL_MS * ft);
    tiemposRitmo = [];
    niveles = {};
    rachaRapida = {};
    rachaFallos = {};
    statsTecnica = {};
    ultimaTecnicaFallada = null;
    colaRepaso = new Map();
    paresCongelados = [];
    guardianParActual = 0;
    textosVistos = new Set();
    ultimasCinco = [];
    contadorCuentas = 0;
    cuentaActual = null;
    esRepasoActual = false;
    plazoActualMs = Math.round(PLAZO_INICIAL_MS * ft);
    intentoResuelto = false;
    esperandoContinuar = false;
    acumuladoMs = 0;
    inicioTramoMs = null;
    ultimoResultado = null;
    resumenFinal = null;
    aciertosCalma = 0;
    etapaFormaCalma = 'hueco';
    revisandoErrorCalma = false;
    pasoErrorCalmaIdx = 0;
    ultimaCuentaTexto = null;
    ultimoPesoDigitosCalma = null;
    pesoCuentaActualCalma = null;
    tecnicaAnteriorCalma = null;
    cambioTecnicaCalma = false;

    if (modo === 'calma') {
      escaleraActiva = construirEscaleraCalma(puerta, rondaCalma);
      for (const tec of puerta.tecnicas) {
        niveles[tec.id] = rondaCalma <= 1 ? 0 : Math.min(4, rondaCalma - 1);
        rachaRapida[tec.id] = 0;
        rachaFallos[tec.id] = 0;
        statsTecnica[tec.id] = { aciertos: 0, fallos: 0 };
      }
    } else {
      escaleraActiva = [];
      const guardados = nivelesPorPuerta.get(puerta.id) || {};
      for (const tec of puerta.tecnicas) {
        niveles[tec.id] = guardados[tec.id] || 1;
        rachaRapida[tec.id] = 0;
        rachaFallos[tec.id] = 0;
        statsTecnica[tec.id] = { aciertos: 0, fallos: 0 };
      }
      nivelesPorPuerta.set(puerta.id, niveles);
    }
  }

  inicializarContadores();

  function emitir(tipo, extra = {}) {
    const payload = {
      tipo,
      fase,
      turno,
      cuentaId: cuentaActual ? cuentaActual.id : null,
      tecnica: cuentaActual ? cuentaActual.tecnica : null,
      nivel: cuentaActual ? cuentaActual.nivel : null,
      ms: extra.ms ?? null,
      motivo: extra.motivo ?? null,
      ...extra,
    };
    for (const fn of suscriptores) fn(payload);
  }

  function suscribir(fn) {
    suscriptores.add(fn);
    return () => suscriptores.delete(fn);
  }

  function usaReloj() {
    return modo === 'reloj' && (fase === 'combate' || fase === 'guardian');
  }

  function transcurridoMs() {
    if (!usaReloj()) return 0;
    if (estadoReloj === 'respondiendo' && inicioTramoMs !== null) {
      return acumuladoMs + Math.max(0, ahora() - inicioTramoMs);
    }
    return acumuladoMs;
  }

  function restanteMs() {
    if (!usaReloj()) return null;
    return Math.max(0, plazoActualMs - transcurridoMs());
  }

  function congelarReloj() {
    if (estadoReloj === 'respondiendo' && inicioTramoMs !== null) {
      acumuladoMs += Math.max(0, ahora() - inicioTramoMs);
      inicioTramoMs = null;
    }
  }

  function tecnicaPorId(tecId) {
    return puerta.tecnicas.find((t) => t.id === tecId) || puerta.tecnicas[0];
  }

  function generarCuentaUnica(tecId, nivel, escalon = 1, filtroDigitos = null) {
    const tec = tecnicaPorId(tecId);
    let generada = null;
    let seedUsada = 0;

    function cumpleFiltro(cand) {
      if (!filtroDigitos) return true;
      const peso = pesoDigitosCuenta(cand);
      if (filtroDigitos.exactoMaxW != null && peso.maxW !== filtroDigitos.exactoMaxW) return false;
      if (filtroDigitos.min && cmpDigitos(peso, filtroDigitos.min) < 0) return false;
      return true;
    }

    const maxIntentos = filtroDigitos ? 256 : 64;
    for (let i = 0; i < maxIntentos; i++) {
      seedUsada = (rng.entero(1, 0x7fffffff) ^ (++contadorCuentas * 2654435761)) >>> 0;
      const subRng = crearRng(seedUsada);
      const base = tec.generar(subRng, nivel, escalon);
      if (!textosVistos.has(base.texto) && base.texto !== ultimaCuentaTexto && cumpleFiltro(base)) {
        generada = base;
        break;
      }
    }
    if (!generada) {
      // Si se agota el espacio de cuentas únicas, evita las últimas 5; con pocas combinaciones, evita al menos la última
      let mejorCand = null;
      let mejorSeed = 0;
      let mejorAntiguedad = -1;
      let distintaUltima = null;
      let distintaUltimaSeed = 0;
      for (let i = 0; i < maxIntentos; i++) {
        const sCand = ((rng.entero(1, 0x7fffffff) ^ (++contadorCuentas * 2654435761)) >>> 0) || 1;
        const cand = tec.generar(crearRng(sCand), nivel, escalon);
        if (!cumpleFiltro(cand)) continue;
        if (cand.texto !== ultimaCuentaTexto && !distintaUltima) {
          distintaUltima = cand;
          distintaUltimaSeed = sCand;
        }
        const posReciente = ultimasCinco.lastIndexOf(cand.texto);
        if (posReciente === -1) {
          generada = cand;
          seedUsada = sCand;
          break;
        }
        const antiguedad = ultimasCinco.length - 1 - posReciente;
        if (antiguedad > mejorAntiguedad) {
          mejorAntiguedad = antiguedad;
          mejorCand = cand;
          mejorSeed = sCand;
        }
      }
      if (!generada) {
        if (mejorCand && mejorCand.texto !== ultimaCuentaTexto) {
          generada = mejorCand;
          seedUsada = mejorSeed;
        } else if (distintaUltima) {
          generada = distintaUltima;
          seedUsada = distintaUltimaSeed;
        } else if (mejorCand) {
          generada = mejorCand;
          seedUsada = mejorSeed;
        } else {
          // Último recurso solo si el filtro exacto no tiene candidatos en ese generador
          const sFallback = ((rng.entero(1, 0x7fffffff) ^ (++contadorCuentas * 2654435761)) >>> 0) || 1;
          generada = tec.generar(crearRng(sFallback), nivel, escalon);
          seedUsada = sFallback;
        }
      }
    }

    textosVistos.add(generada.texto);
    ultimasCinco.push(generada.texto);
    if (ultimasCinco.length > 5) ultimasCinco.shift();
    ultimaCuentaTexto = generada.texto;
    const cuenta = {
      id: `${puerta.id}.${tec.id}:${seedUsada.toString(16)}`,
      puerta: puerta.id,
      tecnica: tec.id,
      nivel,
      escalon: generada.escalon ?? escalon,
      seed: seedUsada,
      datos: generada.datos,
      texto: generada.texto,
      textoEn: generada.textoEn || null,
      respuesta: generada.respuesta,
      pasos: [],
    };
    cuenta.pasos = tec.pasos(cuenta);
    return cuenta;
  }

  function crearCuentaFijaInicial(tecId, nivel, escalon) {
    const tec = tecnicaPorId(tecId);
    let base = null;
    if (typeof puerta.primeraCuenta === 'function') {
      base = puerta.primeraCuenta();
    } else if (puerta.primeraCuenta && typeof puerta.primeraCuenta === 'object') {
      base = puerta.primeraCuenta;
    }
    if (!base) return null;
    const tecCuenta = base.tecnica ? tecnicaPorId(base.tecnica) : tec;
    textosVistos.add(base.texto);
    ultimasCinco.push(base.texto);
    if (ultimasCinco.length > 5) ultimasCinco.shift();
    ultimaCuentaTexto = base.texto;
    const cuenta = {
      id: `${puerta.id}.${tecCuenta.id}:fija`,
      puerta: puerta.id,
      tecnica: tecCuenta.id,
      nivel: base.nivel ?? nivel,
      escalon: base.escalon ?? escalon,
      seed: 0,
      datos: base.datos,
      texto: base.texto,
      textoEn: base.textoEn || null,
      respuesta: base.respuesta,
      pasos: [],
    };
    cuenta.pasos = tecCuenta.pasos(cuenta);
    return cuenta;
  }

  function obtenerPasoConHueco(cuenta) {
    if (!cuenta) return null;
    const idx = cuenta.pasos.findIndex((p) => p.hueco !== null);
    if (idx === -1) return null;
    const paso = cuenta.pasos[idx];
    const ficha = paso.fichas.find((f) => f.id === paso.hueco);
    if (!ficha) return null;
    return {
      indicePaso: idx,
      paso,
      ficha,
      valorEsperado: puerta.entrada.leer(ficha.txt),
    };
  }

  function prepararCuenta(tecId, nivel, plazo, esRepaso = false, escalon = 1, cuentaForzada = null, filtroDigitos = null) {
    turno++;
    esRepasoActual = esRepaso;
    plazoActualMs = plazo;
    intentoResuelto = false;
    esperandoContinuar = false;
    ultimoResultado = null;
    acumuladoMs = 0;
    inicioTramoMs = null;
    estadoReloj = 'mostrando';

    cuentaActual = cuentaForzada || generarCuentaUnica(tecId, nivel, escalon, filtroDigitos);
    emitir('cuenta', { ms: 0, motivo: null, esRepaso });
    return cuentaActual;
  }

  function prepararPuestoCalma(indicePuesto, { esReintento = false } = {}) {
    const idx = clamp(indicePuesto, 0, TOTAL_ACIERTOS_CALMA - 1);
    const puesto = escaleraActiva[idx];
    puestoCombate = idx + 1;
    etapaFormaCalma = 'hueco';
    revisandoErrorCalma = false;
    pasoErrorCalmaIdx = 0;
    cambioTecnicaCalma = !esReintento
      && idx >= GUIADAS_CALMA
      && tecnicaAnteriorCalma !== null
      && puesto.tecnica !== tecnicaAnteriorCalma;

    let cuentaForzada = null;
    if (idx === 0 && rondaCalma === 1 && !esReintento) {
      cuentaForzada = crearCuentaFijaInicial(puesto.tecnica, puesto.nivel, puesto.escalon);
    }

    let filtroDigitos = null;
    if (puerta.id !== 'dia-semana' && !cuentaForzada) {
      if (esReintento && pesoCuentaActualCalma) {
        filtroDigitos = { exactoMaxW: pesoCuentaActualCalma.maxW, min: ultimoPesoDigitosCalma };
      } else if (ultimoPesoDigitosCalma) {
        filtroDigitos = { min: ultimoPesoDigitosCalma };
      }
    }

    const c = prepararCuenta(puesto.tecnica, puesto.nivel, PLAZO_INICIAL_MS, esReintento, puesto.escalon, cuentaForzada, filtroDigitos);
    if (puerta.id !== 'dia-semana') {
      pesoCuentaActualCalma = pesoDigitosCuenta(c);
      if (!esReintento) {
        ultimoPesoDigitosCalma = pesoCuentaActualCalma;
      }
    }
    return c;
  }

  function tecnicaMasFloja() {
    let peor = puerta.tecnicas[0].id;
    let peorScore = Infinity;
    for (const tec of puerta.tecnicas) {
      const s = statsTecnica[tec.id];
      const total = s.aciertos + s.fallos;
      const tasa = total === 0 ? 1 : s.aciertos / total;
      // Priorizamos menor tasa de aciertos; en empate, más fallos; luego la última fallada
      const score = tasa - s.fallos * 0.001 - (tec.id === ultimaTecnicaFallada ? 0.0001 : 0);
      if (score < peorScore) {
        peorScore = score;
        peor = tec.id;
      }
    }
    return peor;
  }

  function cambiarFase(nuevaFase) {
    fase = nuevaFase;
    emitir('fase', { ms: null, motivo: null });
  }

  function iniciarPartida(puertaId = puerta.id, opts = {}) {
    const p = resolverPuerta(puertaId);
    if (!p || p.estado !== 'abierta') {
      throw new Error(`Puerta inválida o sellada: ${puertaId}`);
    }
    if (opts && (opts.modo === 'calma' || opts.modo === 'reloj')) {
      modo = opts.modo;
    }
    if (modo === 'calma') {
      rondaCalma = clamp(Number(opts && opts.ronda) || 1, 1, MAX_RONDA_CALMA);
    }
    puerta = p;
    partidasIniciadas++;
    inicializarContadores();
    emitir('inicio', { ms: 0, motivo: null, modo, rondaCalma: modo === 'calma' ? rondaCalma : null });
    cambiarFase('forma');
    indiceForma = 0;
    if (modo === 'calma') {
      prepararPuestoCalma(0);
    } else {
      const tec = puerta.tecnicas[0];
      prepararCuenta(tec.id, 1, PLAZO_INICIAL_MS, false);
    }
    return obtenerEstado();
  }

  function jugar(opts = {}) {
    return iniciarPartida(puerta.id, opts);
  }

  function elegirPuerta(puertaId, opts = {}) {
    return iniciarPartida(puertaId, opts);
  }

  function siguienteRondaCalma() {
    const prox = clamp(rondaCalma + 1, 1, MAX_RONDA_CALMA);
    return iniciarPartida(puerta.id, { modo: 'calma', ronda: prox });
  }

  function irASeleccion() {
    congelarReloj();
    cuentaActual = null;
    estadoReloj = 'mostrando';
    cambiarFase('seleccion');
    return obtenerEstado();
  }

  function listoParaEscribir() {
    if (!cuentaActual || intentoResuelto || estadoReloj === 'pausa' || estadoReloj === 'respondiendo') {
      return false;
    }
    estadoReloj = 'respondiendo';
    if (usaReloj()) {
      inicioTramoMs = ahora();
    }
    return true;
  }

  function pausar() {
    if (estadoReloj === 'pausa' || fase === 'portada' || fase === 'seleccion' || fase === 'fin') {
      return false;
    }
    congelarReloj();
    estadoAntesDePausa = estadoReloj;
    estadoReloj = 'pausa';
    emitir('pausa', { ms: acumuladoMs, motivo: null, pausado: true });
    return true;
  }

  function reanudar() {
    if (estadoReloj !== 'pausa') return false;
    estadoReloj = estadoAntesDePausa;
    if (estadoReloj === 'respondiendo' && usaReloj()) {
      inicioTramoMs = ahora();
    }
    emitir('pausa', { ms: acumuladoMs, motivo: null, pausado: false });
    return true;
  }

  function calcularPlazoParaNivel(nivel) {
    const p = pesoNivel(nivel);
    const ft = factorTiempoActual();
    const minBase = PLAZO_MIN_MS * ft;
    const maxBase = PLAZO_MAX_MS * ft;
    const iniBase = PLAZO_INICIAL_MS * ft;
    if (tiemposRitmo.length < 3) {
      return Math.min(Math.round(maxBase), Math.round(iniBase * p));
    }
    const med = mediana(tiemposRitmo);
    return clamp(Math.round(1.8 * med * p), Math.round(minBase * p), Math.round(maxBase));
  }

  function recalcularPlazo() {
    plazoMs = calcularPlazoParaNivel(1);
  }

  function actualizarRitmoAcierto(tecId, ms, nivelCuenta, plazoUsado) {
    // Forma, repasos y Guardián NO alimentan el ritmo
    if (fase !== 'combate' || esRepasoActual) return;

    tiemposRitmo.push(ms / pesoNivel(nivelCuenta));
    if (tiemposRitmo.length > 5) tiemposRitmo.shift();
    recalcularPlazo();

    rachaFallos[tecId] = 0;
    const ultraRapido = ms < 0.35 * plazoUsado;
    const rapido = ms < 0.6 * plazoUsado;
    if (ultraRapido) {
      rachaRapida[tecId] = 0;
      if (niveles[tecId] < 4) {
        niveles[tecId] += 1;
        emitir('nivel', { ms, motivo: null, tecnica: tecId, nivel: niveles[tecId], cambio: 1 });
      }
    } else if (rapido) {
      rachaRapida[tecId] = (rachaRapida[tecId] || 0) + 1;
      if (rachaRapida[tecId] >= 2) {
        rachaRapida[tecId] = 0;
        if (niveles[tecId] < 4) {
          niveles[tecId] += 1;
          emitir('nivel', { ms, motivo: null, tecnica: tecId, nivel: niveles[tecId], cambio: 1 });
        }
      }
    } else {
      rachaRapida[tecId] = 0;
    }
  }

  function actualizarRitmoFallo(tecId, ms) {
    if (fase !== 'combate' || esRepasoActual) return;

    rachaRapida[tecId] = 0;
    rachaFallos[tecId] = (rachaFallos[tecId] || 0) + 1;
    if (rachaFallos[tecId] >= 2) {
      rachaFallos[tecId] = 0;
      if (niveles[tecId] > 1) {
        niveles[tecId] -= 1;
        emitir('nivel', { ms, motivo: null, tecnica: tecId, nivel: niveles[tecId], cambio: -1 });
      }
    }
  }

  function programarRepaso(tecId, nivel) {
    if (fase !== 'combate') return;
    let destino = puestoCombate + 3;
    while (destino <= TOTAL_PUESTOS && colaRepaso.has(destino)) {
      destino++;
    }
    if (destino <= TOTAL_PUESTOS) {
      colaRepaso.set(destino, { tecnica: tecId, nivel });
    }
  }

  function siguientePuestoCombate() {
    if (puestoCombate >= TOTAL_PUESTOS) {
      entrarAGuardian();
      return;
    }
    puestoCombate++;
    if (colaRepaso.has(puestoCombate)) {
      const rep = colaRepaso.get(puestoCombate);
      colaRepaso.delete(puestoCombate);
      prepararCuenta(rep.tecnica, rep.nivel, calcularPlazoParaNivel(rep.nivel), true);
    } else {
      const tec = puerta.tecnicas[(puestoCombate - 1) % puerta.tecnicas.length];
      const nv = niveles[tec.id];
      prepararCuenta(tec.id, nv, calcularPlazoParaNivel(nv), false);
    }
  }

  function entrarAGuardian() {
    colaRepaso.clear();
    rachaGuardian = 0;
    guardianParActual = 0;
    cambiarFase('guardian');
    prepararSiguienteGuardian();
  }

  function prepararSiguienteGuardian() {
    const par = paresCongelados[guardianParActual % paresCongelados.length];
    prepararCuenta(par.tecnica, par.nivel, par.plazoMs, false);
  }

  function calcularComparacion() {
    const antes = [];
    const despues = [];
    for (const par of paresCongelados) {
      if (par.inicioAcierto && par.guardianAcierto) {
        antes.push(par.inicioMs);
        despues.push(par.guardianMs);
      }
    }
    if (antes.length < 3) {
      return {
        disponible: false,
        pares: antes.length,
        medianaAntesMs: null,
        medianaDespuesMs: null,
        deltaMs: null,
        mejoro: null,
        intentosGuardian,
        fallosGuardian,
      };
    }
    const medAntes = Math.round(mediana(antes));
    const medDespues = Math.round(mediana(despues));
    const deltaMs = medDespues - medAntes;
    return {
      disponible: true,
      pares: antes.length,
      medianaAntesMs: medAntes,
      medianaDespuesMs: medDespues,
      deltaMs,
      mejoro: deltaMs < 0,
      intentosGuardian,
      fallosGuardian,
    };
  }

  function finalizarPartida() {
    congelarReloj();
    estadoReloj = 'mostrando';
    if (modo === 'calma') {
      rondasCalmaPorPuerta.set(puerta.id, Math.max(rondasCalmaPorPuerta.get(puerta.id) || 0, rondaCalma));
      resumenFinal = {
        puerta: puerta.id,
        modo: 'calma',
        rondaCalma,
        siguienteRondaCalma: rondaCalma < MAX_RONDA_CALMA ? rondaCalma + 1 : null,
        siguienteNivelCalma: rondaCalma < MAX_RONDA_CALMA ? Math.min(4, rondaCalma) : null,
        aciertos: aciertosCalma,
        comparacion: null,
        statsTecnica: JSON.parse(JSON.stringify(statsTecnica)),
        niveles: { ...niveles },
        puestosCompletados: aciertosCalma,
      };
    } else {
      resumenFinal = {
        puerta: puerta.id,
        modo: 'reloj',
        comparacion: calcularComparacion(),
        statsTecnica: JSON.parse(JSON.stringify(statsTecnica)),
        niveles: { ...niveles },
        puestosCompletados: puestoCombate,
      };
    }
    cambiarFase('fin');
    emitir('fin', { ms: null, motivo: null, resumen: resumenFinal });
  }

  function registrarParCongelado(acierto, ms) {
    if (fase === 'combate' && puestoCombate >= 1 && puestoCombate <= 5) {
      paresCongelados[puestoCombate - 1] = {
        indice: puestoCombate - 1,
        tecnica: cuentaActual.tecnica,
        nivel: cuentaActual.nivel,
        plazoMs: plazoActualMs,
        inicioMs: ms,
        inicioAcierto: acierto,
        guardianMs: null,
        guardianAcierto: false,
      };
    }
  }

  function resolverIntento(acierto, motivo, ms) {
    intentoResuelto = true;
    esperandoContinuar = true;
    congelarReloj();
    estadoReloj = 'mostrando';

    const tecId = cuentaActual.tecnica;

    if (fase === 'combate') {
      if (acierto) {
        statsTecnica[tecId].aciertos += 1;
        rachaCombate += 1;
        registrarParCongelado(true, ms);
        actualizarRitmoAcierto(tecId, ms, cuentaActual.nivel, plazoActualMs);
        ultimoResultado = { acierto: true, motivo: null, ms, respuesta: cuentaActual.respuesta };
        emitir('acierto', { ms, motivo: null });
      } else {
        statsTecnica[tecId].fallos += 1;
        ultimaTecnicaFallada = tecId;
        rachaCombate = 0;
        velas = Math.max(0, velas - 1);
        registrarParCongelado(false, ms);
        actualizarRitmoFallo(tecId, ms);
        programarRepaso(tecId, cuentaActual.nivel);
        ultimoResultado = { acierto: false, motivo, ms, respuesta: cuentaActual.respuesta };
        emitir('fallo', { ms, motivo });
      }
      return { valida: true, acierto, motivo, ms, velas, fase };
    }

    if (fase === 'guardian') {
      intentosGuardian += 1;
      const par = paresCongelados[guardianParActual % paresCongelados.length];
      if (acierto) {
        statsTecnica[tecId].aciertos += 1;
        par.guardianMs = ms;
        par.guardianAcierto = true;
        rachaGuardian += 1;
        guardianParActual += 1;
        ultimoResultado = { acierto: true, motivo: null, ms, respuesta: cuentaActual.respuesta };
        emitir('acierto', { ms, motivo: null });
      } else {
        statsTecnica[tecId].fallos += 1;
        ultimaTecnicaFallada = tecId;
        fallosGuardian += 1;
        rachaGuardian = 0;
        guardianParActual = 0;
        velas = Math.max(0, velas - 1);
        ultimoResultado = { acierto: false, motivo, ms, respuesta: cuentaActual.respuesta };
        emitir('fallo', { ms, motivo });
      }
      return { valida: true, acierto, motivo, ms, velas, fase, rachaGuardian };
    }

    return { valida: true, acierto, motivo, ms, velas, fase };
  }

  function tick() {
    if (!usaReloj() || estadoReloj !== 'respondiendo' || intentoResuelto || !cuentaActual) {
      return null;
    }
    const ms = transcurridoMs();
    if (ms >= plazoActualMs) {
      return resolverIntento(false, 'tiempo', plazoActualMs);
    }
    return null;
  }

  function verificarCocienteSinResto(textoCrudo, valorLeido) {
    if (modo !== 'calma' || puerta.entrada?.tipo !== 'cociente') return null;
    if (!cuentaActual?.respuesta || cuentaActual.respuesta.r <= 0) return null;
    if (/r/i.test(String(textoCrudo || ''))) return null;
    if (!valorLeido || valorLeido.r !== 0) return null;
    return {
      valida: false,
      faltaResto: true,
      cocienteCorrecto: valorLeido.q === cuentaActual.respuesta.q,
      motivo: 'falta_resto',
    };
  }

  function entrarRevisionErrorCalma(respuestaEsperada) {
    intentoResuelto = true;
    esperandoContinuar = true;
    revisandoErrorCalma = true;
    pasoErrorCalmaIdx = 0;
    estadoReloj = 'mostrando';
    statsTecnica[cuentaActual.tecnica].fallos += 1;
    ultimoResultado = { acierto: false, motivo: 'incorrecta', ms: 0, respuesta: respuestaEsperada };
    emitir('fallo', { ms: 0, motivo: 'incorrecta' });
  }

  function responder(texto) {
    if (!cuentaActual || intentoResuelto || revisandoErrorCalma || estadoReloj === 'pausa') {
      return { valida: false, motivo: null };
    }

    // En combate y Guardián, desde el instante límite gana el tiempo agotado
    if (usaReloj() && estadoReloj === 'respondiendo') {
      const msActual = transcurridoMs();
      if (msActual >= plazoActualMs) {
        return resolverIntento(false, 'tiempo', plazoActualMs);
      }
    }

    const valor = puerta.entrada.leer(texto);
    if (valor === null) {
      return { valida: false, motivo: null };
    }

    if (fase === 'forma' || fase === 'forma_repaso') {
      const infoHueco = obtenerPasoConHueco(cuentaActual);
      if (modo === 'calma' && fase === 'forma') {
        const huecoEsFinal = !infoHueco || puerta.entrada.igual(infoHueco.valorEsperado, cuentaActual.respuesta);
        if (etapaFormaCalma === 'hueco' && !huecoEsFinal) {
          const aciertoHueco = puerta.entrada.igual(valor, infoHueco.valorEsperado);
          if (aciertoHueco) {
            etapaFormaCalma = 'final';
            ultimoResultado = { acierto: true, motivo: null, ms: 0, respuesta: infoHueco.valorEsperado, pasoIntermedio: true };
            emitir('paso_forma', { ms: 0, motivo: null });
            return { valida: true, acierto: true, pasoIntermedio: true, etapaForma: 'final', motivo: null, ms: 0, velas, fase };
          }
          // Error en guiada con calma: revisión paso a paso manual y luego una parecida en el mismo puesto
          entrarRevisionErrorCalma(infoHueco.valorEsperado);
          return { valida: true, acierto: false, pasoIntermedio: false, etapaForma: 'hueco', motivo: 'incorrecta', ms: 0, velas, fase };
        }
        // Si en división con resto escribió un número sin `r`, no cuenta como error
        const sinResto = verificarCocienteSinResto(texto, valor);
        if (sinResto) return sinResto;
        // Etapa final de la cuenta guiada: pide la respuesta completa de la cuenta
        const aciertoFinal = puerta.entrada.igual(valor, cuentaActual.respuesta);
        if (aciertoFinal) {
          intentoResuelto = true;
          esperandoContinuar = true;
          estadoReloj = 'mostrando';
          statsTecnica[cuentaActual.tecnica].aciertos += 1;
          aciertosCalma += 1;
          tecnicaAnteriorCalma = cuentaActual.tecnica;
          ultimoResultado = { acierto: true, motivo: null, ms: 0, respuesta: cuentaActual.respuesta, pasoIntermedio: false };
          emitir('acierto', { ms: 0, motivo: null });
          return { valida: true, acierto: true, pasoIntermedio: false, etapaForma: 'completada', motivo: null, ms: 0, velas, fase };
        }
        entrarRevisionErrorCalma(cuentaActual.respuesta);
        return { valida: true, acierto: false, pasoIntermedio: false, etapaForma: 'final', motivo: 'incorrecta', ms: 0, velas, fase };
      }

      const esperado = infoHueco ? infoHueco.valorEsperado : cuentaActual.respuesta;
      const acierto = puerta.entrada.igual(valor, esperado);
      if (acierto) {
        intentoResuelto = true;
        esperandoContinuar = true;
        estadoReloj = 'mostrando';
        ultimoResultado = { acierto: true, motivo: null, ms: 0, respuesta: esperado };
        emitir('acierto', { ms: 0, motivo: null });
        return { valida: true, acierto: true, motivo: null, ms: 0, velas, fase };
      }
      // En Forma un error no consume velas ni alimenta el ritmo; permite reintentar
      ultimoResultado = { acierto: false, motivo: 'incorrecta', ms: 0, respuesta: esperado };
      emitir('fallo', { ms: 0, motivo: 'incorrecta' });
      return { valida: true, acierto: false, motivo: 'incorrecta', ms: 0, velas, fase };
    }

    if (modo === 'calma' && fase === 'combate') {
      const sinResto = verificarCocienteSinResto(texto, valor);
      if (sinResto) return sinResto;
      const acierto = puerta.entrada.igual(valor, cuentaActual.respuesta);
      if (acierto) {
        intentoResuelto = true;
        esperandoContinuar = true;
        estadoReloj = 'mostrando';
        const tecId = cuentaActual.tecnica;
        statsTecnica[tecId].aciertos += 1;
        aciertosCalma += 1;
        tecnicaAnteriorCalma = tecId;
        ultimoResultado = { acierto: true, motivo: null, ms: 0, respuesta: cuentaActual.respuesta };
        emitir('acierto', { ms: 0, motivo: null });
        return { valida: true, acierto: true, motivo: null, ms: 0, velas, fase };
      }
      // En calma un fallo no consume velas, no usa programarRepaso y entra a revisión paso a paso manual
      entrarRevisionErrorCalma(cuentaActual.respuesta);
      return { valida: true, acierto: false, motivo: 'incorrecta', ms: 0, velas, fase };
    }

    if (usaReloj()) {
      // Si la vista olvidó llamar listoParaEscribir, no arrancamos retroactivamente: ms = transcurridoMs()
      const ms = Math.round(transcurridoMs());
      const acierto = puerta.entrada.igual(valor, cuentaActual.respuesta);
      return resolverIntento(acierto, acierto ? null : 'incorrecta', ms);
    }

    return { valida: false, motivo: null };
  }

  function avanzarPasoError() {
    if (modo !== 'calma' || !revisandoErrorCalma || estadoReloj === 'pausa') {
      return obtenerEstado();
    }
    const total = cuentaActual?.pasos?.length || 0;
    if (pasoErrorCalmaIdx < total - 1) {
      pasoErrorCalmaIdx += 1;
      emitir('paso_error', { ms: 0, motivo: null, pasoIdx: pasoErrorCalmaIdx });
      return obtenerEstado();
    }
    // Ya estaba en el último paso: pasa a una cuenta parecida en el mismo puesto
    revisandoErrorCalma = false;
    pasoErrorCalmaIdx = 0;
    return continuar();
  }

  function continuar() {
    if (!esperandoContinuar || estadoReloj === 'pausa') return obtenerEstado();
    if (modo === 'calma' && revisandoErrorCalma) {
      return avanzarPasoError();
    }
    esperandoContinuar = false;

    if (modo === 'calma') {
      if (fase === 'forma') {
        if (ultimoResultado && !ultimoResultado.acierto) {
          prepararPuestoCalma(aciertosCalma, { esReintento: true });
          return obtenerEstado();
        }
        if (aciertosCalma < GUIADAS_CALMA) {
          prepararPuestoCalma(aciertosCalma);
        } else {
          cambiarFase('combate');
          prepararPuestoCalma(aciertosCalma);
        }
        return obtenerEstado();
      }
      if (fase === 'combate') {
        if (ultimoResultado && !ultimoResultado.acierto) {
          // Otra cuenta parecida en el mismo puesto: misma técnica, nivel y escalón
          prepararPuestoCalma(aciertosCalma, { esReintento: true });
          return obtenerEstado();
        }
        if (aciertosCalma >= TOTAL_ACIERTOS_CALMA) {
          finalizarPartida();
          return obtenerEstado();
        }
        prepararPuestoCalma(aciertosCalma);
        return obtenerEstado();
      }
      return obtenerEstado();
    }

    if (fase === 'forma') {
      indiceForma++;
      if (indiceForma < puerta.tecnicas.length) {
        const tec = puerta.tecnicas[indiceForma];
        prepararCuenta(tec.id, 1, PLAZO_INICIAL_MS, false);
      } else {
        cambiarFase('combate');
        siguientePuestoCombate();
      }
      return obtenerEstado();
    }

    if (fase === 'forma_repaso') {
      velas = MAX_VELAS;
      if (destinoTrasFormaRepaso === 'guardian') {
        rachaGuardian = 0;
        guardianParActual = 0;
        cambiarFase('guardian');
        prepararSiguienteGuardian();
      } else {
        cambiarFase('combate');
        siguientePuestoCombate();
      }
      return obtenerEstado();
    }

    if (fase === 'combate') {
      if (velas === 0) {
        destinoTrasFormaRepaso = puestoCombate >= TOTAL_PUESTOS ? 'guardian' : 'combate';
        cambiarFase('forma_repaso');
        const floja = tecnicaMasFloja();
        prepararCuenta(floja, niveles[floja], PLAZO_INICIAL_MS, false);
        return obtenerEstado();
      }
      siguientePuestoCombate();
      return obtenerEstado();
    }

    if (fase === 'guardian') {
      if (rachaGuardian >= GUARDIAN_RACHA_OBJETIVO) {
        finalizarPartida();
        return obtenerEstado();
      }
      if (velas === 0) {
        destinoTrasFormaRepaso = 'guardian';
        cambiarFase('forma_repaso');
        const floja = tecnicaMasFloja();
        prepararCuenta(floja, niveles[floja], PLAZO_INICIAL_MS, false);
        return obtenerEstado();
      }
      prepararSiguienteGuardian();
      return obtenerEstado();
    }

    return obtenerEstado();
  }

  function saltarForma() {
    if (modo === 'calma') {
      if (fase === 'forma') {
        esperandoContinuar = false;
        cambiarFase('combate');
        prepararPuestoCalma(aciertosCalma);
      }
      return obtenerEstado();
    }
    if (fase === 'forma') {
      esperandoContinuar = false;
      cambiarFase('combate');
      siguientePuestoCombate();
      return obtenerEstado();
    }
    if (fase === 'forma_repaso') {
      esperandoContinuar = false;
      velas = MAX_VELAS;
      if (destinoTrasFormaRepaso === 'guardian') {
        rachaGuardian = 0;
        guardianParActual = 0;
        cambiarFase('guardian');
        prepararSiguienteGuardian();
      } else {
        cambiarFase('combate');
        siguientePuestoCombate();
      }
      return obtenerEstado();
    }
    return obtenerEstado();
  }

  function respuestaEsperadaActual() {
    if (!cuentaActual) return null;
    if (fase === 'forma' || fase === 'forma_repaso') {
      const infoHueco = obtenerPasoConHueco(cuentaActual);
      if (modo === 'calma' && fase === 'forma') {
        const huecoEsFinal = !infoHueco || puerta.entrada.igual(infoHueco.valorEsperado, cuentaActual.respuesta);
        if (etapaFormaCalma === 'hueco' && !huecoEsFinal) {
          return infoHueco.valorEsperado;
        }
        return cuentaActual.respuesta;
      }
      return infoHueco ? infoHueco.valorEsperado : cuentaActual.respuesta;
    }
    return cuentaActual.respuesta;
  }

  function obtenerEstado() {
    return {
      puerta: puerta.id,
      puertaObj: puerta,
      modo,
      usaReloj: usaReloj(),
      rondaCalma: modo === 'calma' ? rondaCalma : null,
      maxRondaCalma: MAX_RONDA_CALMA,
      aciertosCalma,
      etapaFormaCalma: modo === 'calma' && fase === 'forma' ? etapaFormaCalma : null,
      revisandoError: modo === 'calma' && revisandoErrorCalma,
      esperandoSiguientePaso: modo === 'calma' && revisandoErrorCalma && pasoErrorCalmaIdx < ((cuentaActual?.pasos?.length || 1) - 1),
      esperandoParecida: modo === 'calma' && revisandoErrorCalma && pasoErrorCalmaIdx >= ((cuentaActual?.pasos?.length || 1) - 1),
      pasoErrorIdx: modo === 'calma' && revisandoErrorCalma ? pasoErrorCalmaIdx : null,
      totalPasosError: modo === 'calma' && revisandoErrorCalma ? (cuentaActual?.pasos?.length || 0) : null,
      respuestaEsperada: respuestaEsperadaActual(),
      cambioTecnica: modo === 'calma' ? cambioTecnicaCalma : false,
      escalon: cuentaActual ? (cuentaActual.escalon ?? 1) : null,
      semilla: semillaActual,
      partidaId: partidasIniciadas,
      fase,
      estadoReloj,
      turno,
      puestoCombate,
      totalPuestos: modo === 'calma' ? TOTAL_ACIERTOS_CALMA : TOTAL_PUESTOS,
      velas,
      maxVelas: MAX_VELAS,
      rachaCombate,
      rachaGuardian,
      guardianObjetivo: GUARDIAN_RACHA_OBJETIVO,
      intentosGuardian,
      fallosGuardian,
      plazoMs,
      plazoActualMs,
      transcurridoMs: Math.round(transcurridoMs()),
      restanteMs: restanteMs() === null ? null : Math.round(restanteMs()),
      niveles: { ...niveles },
      esRepaso: esRepasoActual,
      colaRepasoPendiente: colaRepaso.size,
      cuenta: cuentaActual,
      huecoForma: fase === 'forma' || fase === 'forma_repaso' ? obtenerPasoConHueco(cuentaActual) : null,
      ultimoResultado,
      esperandoContinuar,
      resumenFinal,
    };
  }

  return {
    jugar,
    elegirPuerta,
    siguienteRondaCalma,
    irASeleccion,
    listoParaEscribir,
    responder,
    avanzarPasoError,
    continuar,
    saltarForma,
    pausar,
    reanudar,
    tick,
    suscribir,
    obtenerEstado,
  };
}
