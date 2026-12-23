/**
 * Puerta 5: División directa (por una cifra paso a paso y con cifra bandera cifra a cifra).
 * Módulo puro ESM sin DOM ni three.js.
 */

const SUPER = ['⁰', '¹', '²', '³', '⁴', '⁵', '⁶', '⁷', '⁸', '⁹'];

function aSuperindice(n) {
  return String(n).split('').map((c) => SUPER[Number(c)] ?? c).join('');
}

function leerCociente(texto) {
  if (typeof texto !== 'string') return null;
  const limpio = texto.trim();
  if (!limpio) return null;
  if (/^\d+$/.test(limpio)) {
    const q = Number(limpio);
    return Number.isSafeInteger(q) ? { q, r: 0 } : null;
  }
  const m = limpio.match(/^(\d+)\s*[rR]\s*(\d+)$/);
  if (!m) return null;
  const q = Number(m[1]);
  const r = Number(m[2]);
  if (!Number.isSafeInteger(q) || !Number.isSafeInteger(r)) return null;
  return { q, r };
}

function formatoCociente(valor) {
  if (!valor) return '';
  return `${valor.q} r ${valor.r}`;
}

function igualCociente(a, b) {
  return Boolean(a && b && a.q === b.q && a.r === b.r);
}

function pasoFinalCociente(q, r, deQ, deR) {
  return {
    clave: 'divdir.final',
    datos: { q, r },
    fichas: [
      { id: 'rq', txt: String(q), rol: 'resultado', neg: false, de: deQ, fila: 0, col: 0, grupo: 'q' },
      { id: 'rop', txt: 'r', rol: 'op', neg: false, de: deQ, fila: 0, col: 1, grupo: 'op' },
      { id: 'rr', txt: String(r), rol: 'resultado', neg: false, de: deR, fila: 0, col: 2, grupo: 'r' },
    ],
    hueco: null,
  };
}

// ---------------------------------------------------------------------------
// Técnica 1: division-directa.una (divisor de una cifra, un paso por cifra)
// Nivel 1: 3 cifras ÷ 2..5
// Nivel 2: 3 cifras ÷ 6..9
// Nivel 3: 4 cifras ÷ 2..9
// Nivel 4: 4 cifras grandes ÷ 6..9
// ---------------------------------------------------------------------------

function generarUna(rng, nivel, escalon = 1) {
  if (nivel === 0) {
    const esc = Math.max(1, Math.min(3, escalon));
    let divisor, dividendo;
    if (esc === 1) {
      // 2 cifras exactas sin acarreo: 48 ÷ 4, 63 ÷ 3
      const pares = [];
      for (const div of [2, 3, 4, 5]) {
        for (let d = div; d <= 9; d += div) {
          for (let u = 0; u <= 9; u += div) {
            pares.push([d * 10 + u, div]);
          }
        }
      }
      [dividendo, divisor] = rng.elegir(pares);
    } else if (esc === 2) {
      // 2 cifras con decena exacta y resto pequeño en unidades: 49 ÷ 4, 65 ÷ 3
      const pares = [];
      for (const div of [2, 3, 4, 5]) {
        for (let d = div; d <= 9; d += div) {
          for (let u = 1; u <= 9; u++) {
            if (u % div !== 0) pares.push([d * 10 + u, div]);
          }
        }
      }
      [dividendo, divisor] = rng.elegir(pares);
    } else {
      // 3 cifras exactas sin acarreo: 248 ÷ 2, 369 ÷ 3
      const pares = [];
      for (const div of [2, 3, 4]) {
        for (let c = div; c <= 9; c += div) {
          for (let d = 0; d <= 9; d += div) {
            for (let u = 0; u <= 9; u += div) {
              pares.push([c * 100 + d * 10 + u, div]);
            }
          }
        }
      }
      [dividendo, divisor] = rng.elegir(pares);
    }
    return {
      datos: { dividendo, divisor },
      texto: `${dividendo} ÷ ${divisor}`,
      respuesta: { q: Math.floor(dividendo / divisor), r: dividendo % divisor },
      escalon: esc,
    };
  }

  const lv = Math.max(1, Math.min(4, nivel));
  let divisor, dividendo;
  if (lv === 1) {
    divisor = rng.entero(2, 5);
    dividendo = rng.entero(102, 998);
  } else if (lv === 2) {
    divisor = rng.entero(6, 9);
    dividendo = rng.entero(105, 998);
  } else if (lv === 3) {
    divisor = rng.entero(2, 9);
    dividendo = rng.entero(1012, 9998);
  } else {
    divisor = rng.entero(6, 9);
    dividendo = rng.entero(2015, 9998);
  }
  const q = Math.floor(dividendo / divisor);
  const r = dividendo % divisor;
  return {
    datos: { dividendo, divisor },
    texto: `${dividendo} ÷ ${divisor}`,
    respuesta: { q, r },
  };
}

function pasosUna(cuenta) {
  const { dividendo, divisor } = cuenta.datos;
  const { q, r } = cuenta.respuesta;
  const digs = String(dividendo).split('').map(Number);

  const fichas0 = [
    ...digs.map((d, i) => ({ id: `d${i}`, txt: String(d), rol: 'dato', neg: false, fila: 0, col: i, grupo: 'a' })),
    { id: 'op0', txt: '÷', rol: 'op', neg: false, fila: 0, col: digs.length, grupo: 'op' },
    { id: 'div0', txt: String(divisor), rol: 'dato', neg: false, fila: 0, col: digs.length + 1, grupo: 'b' },
  ];

  const pasos = [
    { clave: 'divdir.una.inicio', datos: { dividendo, divisor }, fichas: fichas0, hueco: null },
  ];

  let idx = 0;
  let parcial = digs[0];
  let deInicial = ['d0', 'div0'];
  if (parcial < divisor && digs.length > 1) {
    parcial = parcial * 10 + digs[1];
    deInicial = ['d0', 'd1', 'div0'];
    idx = 1;
  }

  const etapas = [];
  let rem = parcial;
  for (let i = idx; i < digs.length; i++) {
    const cur = i === idx ? rem : rem * 10 + digs[i];
    const qDig = Math.floor(cur / divisor);
    const rDig = cur % divisor;
    const sigDig = i + 1 < digs.length ? digs[i + 1] : null;
    etapas.push({ cur, qDig, rDig, sigDig, idxDig: i });
    rem = rDig;
  }

  // Un paso visible por cada cifra del cociente (máximo 4 cifras -> máx. 6 pasos totales)
  let prevQIds = [];
  let prevPendId = null;
  let prevSepId = 'op0';

  for (let k = 0; k < etapas.length; k++) {
    const et = etapas[k];
    const esUltima = k === etapas.length - 1;
    const fichas = [];
    const curQIds = [];

    // Cifras del cociente acumuladas hasta k
    for (let j = 0; j <= k; j++) {
      const qid = `q${k}_${j}`;
      const de = j < k
        ? [prevQIds[j]]
        : (k === 0 ? deInicial : [prevPendId]);
      fichas.push({
        id: qid,
        txt: String(etapas[j].qDig),
        rol: j === k ? 'resultado' : 'dato',
        neg: false,
        de,
        fila: 0,
        col: j,
        grupo: 'q',
      });
      curQIds.push(qid);
    }

    const sepId = `sep_${k}`;
    fichas.push({ id: sepId, txt: '|', rol: 'op', neg: false, de: [prevSepId], fila: 0, col: k + 1, grupo: 'op' });

    let nextPendId;
    if (!esUltima) {
      // Muestra el resto pequeño delante de la cifra siguiente (ej. ²4) y las restantes
      const prefResto = et.rDig > 0 ? aSuperindice(et.rDig) : '';
      const pendId = `pend_${k}`;
      fichas.push({
        id: pendId,
        txt: `${prefResto}${et.sigDig}`,
        rol: 'apoyo',
        neg: false,
        de: k === 0 ? [deInicial[0], `d${et.idxDig + 1}`] : [prevPendId],
        fila: 0,
        col: k + 2,
        grupo: 'pend',
      });
      for (let m = et.idxDig + 2; m < digs.length; m++) {
        fichas.push({
          id: `rest_${k}_${m}`,
          txt: String(digs[m]),
          rol: 'dato',
          neg: false,
          de: k === 0 ? [`d${m}`] : [`rest_${k - 1}_${m}`],
          fila: 0,
          col: k + 2 + (m - (et.idxDig + 1)),
          grupo: 'pend',
        });
      }
      nextPendId = pendId;
    } else {
      const remId = `rem_${k}`;
      fichas.push({
        id: remId,
        txt: String(et.rDig),
        rol: 'resultado',
        neg: false,
        de: k === 0 ? deInicial : [prevPendId],
        fila: 0,
        col: k + 2,
        grupo: 'rem',
      });
      nextPendId = remId;
    }

    const vezEs = et.qDig === 1 ? 'vez' : 'veces';
    const vezEn = et.qDig === 1 ? 'time' : 'times';
    const paso = {
      clave: esUltima ? 'divdir.una.ultima' : 'divdir.una.cifra',
      datos: {
        cur: et.cur,
        divisor,
        qDig: et.qDig,
        rDig: et.rDig,
        sig: et.sigDig ?? '',
        prox: et.sigDig !== null ? et.rDig * 10 + et.sigDig : et.rDig,
        vezEs,
        vezEn,
      },
      fichas,
      hueco: k === 0 ? curQIds[0] : null,
    };
    if (k === 0) paso.pregunta = 'divdir.una.primero.pregunta';
    pasos.push(paso);

    prevQIds = curQIds;
    prevPendId = nextPendId;
    prevSepId = sepId;
  }

  pasos.push(pasoFinalCociente(q, r, prevQIds, [prevPendId]));
  return pasos;
}

// ---------------------------------------------------------------------------
// Técnica 2: division-directa.bandera (división directa cifra a cifra con bandera)
// Nivel 1: cociente de 1 cifra (3..9) ÷ {21, 31, 41, 51, 32, 42}
// Nivel 2: cociente de 2 cifras (11..29) ÷ 21..63 (bandera 1..3)
// Nivel 3: cociente de 2 cifras (12..49) ÷ 21..74 (bandera 1..4)
// Nivel 4: cociente de 2 cifras (21..89) ÷ 31..85 (bandera 1..5)
// ---------------------------------------------------------------------------

function generarBandera(rng, nivel, escalon = 1) {
  if (nivel === 0) {
    const esc = Math.max(1, Math.min(3, escalon));
    let p, b, dividendo, divisor, qObj, rObj;
    if (esc === 1) {
      // 2 cifras exactas (r === 0): 84 ÷ 21, 63 ÷ 21, 93 ÷ 31
      const validos = [];
      for (let pb = 2; pb <= 4; pb++) {
        for (let fb = 1; fb <= 2; fb++) {
          for (let q = 2; q * pb <= 9; q++) {
            const u = q * fb;
            if (u <= 9) validos.push([pb, fb, q * pb * 10 + u, q, 0]);
          }
        }
      }
      [p, b, dividendo, qObj, rObj] = rng.elegir(validos);
      divisor = p * 10 + b;
    } else if (esc === 2) {
      // 2 cifras con resto sin ajuste: 65 ÷ 21, 87 ÷ 42
      const validos = [];
      for (let pb = 2; pb <= 4; pb++) {
        for (let fb = 1; fb <= 2; fb++) {
          for (let q = 2; q * pb <= 9; q++) {
            for (let u = q * fb + 1; u <= 9; u++) {
              validos.push([pb, fb, q * pb * 10 + u, q, u - q * fb]);
            }
          }
        }
      }
      [p, b, dividendo, qObj, rObj] = rng.elegir(validos);
      divisor = p * 10 + b;
    } else {
      // 3 cifras entre 21 o 31 con cociente 11..23 y resto pequeño 0..3
      const validos = [];
      for (const pb of [2, 3]) {
        const fb = 1;
        const div = pb * 10 + fb;
        for (let q1 = 1; q1 <= 2; q1++) {
          for (let q0 = 1; q0 <= 3; q0++) {
            const q = q1 * 10 + q0;
            for (let r = 0; r <= 3; r++) {
              const n = div * q + r;
              if (n >= 100 && n <= 999) validos.push([pb, fb, n, q, r]);
            }
          }
        }
      }
      [p, b, dividendo, qObj, rObj] = rng.elegir(validos);
      divisor = p * 10 + b;
    }
    return {
      datos: { dividendo, divisor, principal: p, bandera: b },
      texto: `${dividendo} ÷ ${divisor}`,
      respuesta: { q: qObj, r: rObj },
      escalon: esc,
    };
  }

  const lv = Math.max(1, Math.min(4, nivel));
  let p, b, qObj;

  if (lv === 1) {
    const div = rng.elegir([21, 31, 41, 51, 32, 42]);
    p = Math.floor(div / 10);
    b = div % 10;
    qObj = rng.entero(3, 9);
    while (div * qObj < 100) qObj = rng.entero(4, 9);
  } else if (lv === 2) {
    p = rng.entero(2, 6);
    b = rng.entero(1, 3);
    qObj = rng.entero(11, 29);
  } else if (lv === 3) {
    p = rng.entero(2, 7);
    b = rng.entero(1, 4);
    qObj = rng.entero(12, 49);
  } else {
    p = rng.entero(3, 8);
    b = rng.entero(1, 5);
    qObj = rng.entero(21, 89);
  }

  const divisor = p * 10 + b;
  const rObj = rng.entero(0, divisor - 1);
  const dividendo = divisor * qObj + rObj;
  return {
    datos: { dividendo, divisor, principal: p, bandera: b },
    texto: `${dividendo} ÷ ${divisor}`,
    respuesta: { q: qObj, r: rObj },
  };
}

function pasosBandera(cuenta) {
  const { dividendo, divisor, principal, bandera } = cuenta.datos;
  const { q, r } = cuenta.respuesta;

  const sDiv = String(dividendo);
  const izqDigs = sDiv.slice(0, -1).split('').map(Number);
  const ultDig = Number(sDiv.slice(-1));

  // Agrupamos la parte izquierda en 1 o 2 bloques para dividir cifra a cifra entre principal
  let chunks;
  if (izqDigs.length === 1) {
    chunks = [izqDigs[0]];
  } else if (izqDigs.length === 2 && (izqDigs[0] < principal || q < 10)) {
    chunks = [izqDigs[0] * 10 + izqDigs[1]];
  } else if (izqDigs.length === 3) {
    chunks = [izqDigs[0] * 10 + izqDigs[1], izqDigs[2]];
  } else {
    chunks = izqDigs.slice();
  }

  const fichas0 = [
    ...chunks.map((c, i) => ({ id: `c0_${i}`, txt: String(c), rol: 'dato', neg: false, fila: 0, col: i, grupo: 'a' })),
    { id: 'u0', txt: String(ultDig), rol: 'dato', neg: false, fila: 0, col: chunks.length, grupo: 'u' },
    { id: 'op0', txt: '÷', rol: 'op', neg: false, fila: 0, col: chunks.length + 1, grupo: 'op' },
    { id: 'p0', txt: String(principal), rol: 'dato', neg: false, fila: 0, col: chunks.length + 2, grupo: 'p' },
    { id: 'f0', txt: String(bandera), rol: 'apoyo', neg: false, fila: 0, col: chunks.length + 3, grupo: 'f' },
  ];

  const pasos = [
    { clave: 'divdir.band.inicio', datos: { dividendo, divisor, principal, bandera }, fichas: fichas0, hueco: null },
  ];

  const qDigs = [];
  let curVal = chunks[0];
  let prevQIds = [];
  let prevValId = 'c0_0';
  let prevSepId = 'op0';
  let stepNum = 0;

  for (let c = 0; c < chunks.length; c++) {
    const nextDig = c + 1 < chunks.length ? chunks[c + 1] : ultDig;
    const esUltima = c === chunks.length - 1;
    let qDig = Math.min(9, Math.floor(curVal / principal));
    let rem = curVal - qDig * principal;
    let bruto = rem * 10 + nextDig;
    let ajustado = bruto - qDig * bandera;

    // Paso de la cifra c: divide entre principal, arrastra el resto y resta bandera × qDig
    stepNum++;
    const fichasC = [];
    const curQIds = [];
    for (let j = 0; j < qDigs.length; j++) {
      const qid = `qb${stepNum}_${j}`;
      fichasC.push({ id: qid, txt: String(qDigs[j]), rol: 'dato', neg: false, de: [prevQIds[j]], fila: 0, col: j, grupo: 'q' });
      curQIds.push(qid);
    }
    const qNewId = `qb${stepNum}_${qDigs.length}`;
    fichasC.push({
      id: qNewId,
      txt: String(qDig),
      rol: 'resultado',
      neg: false,
      de: c === 0 ? ['c0_0', 'p0'] : [prevValId],
      fila: 0,
      col: qDigs.length,
      grupo: 'q',
    });
    curQIds.push(qNewId);

    const sepId = `sb${stepNum}`;
    fichasC.push({ id: sepId, txt: '|', rol: 'op', neg: false, de: [prevSepId], fila: 0, col: qDigs.length + 1, grupo: 'op' });

    const valId = `vb${stepNum}`;
    fichasC.push({
      id: valId,
      txt: String(Math.abs(ajustado)),
      rol: 'apoyo',
      neg: ajustado < 0,
      de: c === 0 ? ['c0_0', esUltima ? 'u0' : `c0_${c + 1}`, 'f0'] : [prevValId],
      fila: 0,
      col: qDigs.length + 2,
      grupo: 'rem',
    });

    const vezEs = qDig === 1 ? 'vez' : 'veces';
    const vezEn = qDig === 1 ? 'time' : 'times';
    const ajTxt = ajustado < 0 ? `−${Math.abs(ajustado)}` : String(ajustado);
    const pasoC = {
      clave: 'divdir.band.pasoCifra',
      datos: {
        curVal,
        principal,
        qDig,
        vezEs,
        vezEn,
        rem,
        nextDig,
        bruto,
        bandera,
        prod: qDig * bandera,
        ajTxt,
      },
      fichas: fichasC,
      hueco: c === 0 ? qNewId : null,
    };
    if (c === 0) pasoC.pregunta = 'divdir.band.principal.pregunta';
    pasos.push(pasoC);

    prevQIds = curQIds;
    prevValId = valId;
    prevSepId = sepId;

    // Ajuste inmediato en esa misma cifra si ajustado < 0
    if (ajustado < 0) {
      let baja = 0;
      while (ajustado < 0 && qDig > 0) {
        qDig -= 1;
        baja += 1;
        rem += principal;
        bruto = rem * 10 + nextDig;
        ajustado = bruto - qDig * bandera;
      }
      stepNum++;
      const fichasAj = [];
      const ajQIds = [];
      for (let j = 0; j < qDigs.length; j++) {
        const qid = `qb${stepNum}_${j}`;
        fichasAj.push({ id: qid, txt: String(qDigs[j]), rol: 'dato', neg: false, de: [prevQIds[j]], fila: 0, col: j, grupo: 'q' });
        ajQIds.push(qid);
      }
      const qAjId = `qb${stepNum}_${qDigs.length}`;
      fichasAj.push({
        id: qAjId,
        txt: String(qDig),
        rol: 'resultado',
        neg: false,
        de: [prevQIds[qDigs.length], prevValId],
        fila: 0,
        col: qDigs.length,
        grupo: 'q',
      });
      ajQIds.push(qAjId);

      const sepAjId = `sb${stepNum}`;
      fichasAj.push({ id: sepAjId, txt: '|', rol: 'op', neg: false, de: [prevSepId], fila: 0, col: qDigs.length + 1, grupo: 'op' });

      const valAjId = `vb${stepNum}`;
      fichasAj.push({
        id: valAjId,
        txt: String(ajustado),
        rol: 'resultado',
        neg: false,
        de: [prevValId],
        fila: 0,
        col: qDigs.length + 2,
        grupo: 'rem',
      });

      pasos.push({
        clave: 'divdir.band.ajusteLocal',
        datos: { baja, qDig, principal, bruto, prod: qDig * bandera, ajustado },
        fichas: fichasAj,
        hueco: null,
      });

      prevQIds = ajQIds;
      prevValId = valAjId;
      prevSepId = sepAjId;
    }

    qDigs.push(qDig);
    curVal = ajustado;
  }

  // Si tras la última cifra el resto final alcanza al divisor (ej. por tope 9), ajuste final visible
  if (curVal >= divisor || curVal < 0) {
    stepNum++;
    const extra = Math.floor(curVal / divisor);
    const fichasFin = [
      { id: `qf_${stepNum}`, txt: String(q), rol: 'resultado', neg: false, de: [...prevQIds, prevValId], fila: 0, col: 0, grupo: 'q' },
      { id: `sf_${stepNum}`, txt: '|', rol: 'op', neg: false, de: [prevSepId], fila: 0, col: 1, grupo: 'op' },
      { id: `rf_${stepNum}`, txt: String(r), rol: 'resultado', neg: false, de: [prevValId], fila: 0, col: 2, grupo: 'rem' },
    ];
    pasos.push({
      clave: 'divdir.band.ajustePos',
      datos: { absDelta: Math.abs(extra), divisor, q, r },
      fichas: fichasFin,
      hueco: null,
    });
    prevQIds = [`qf_${stepNum}`];
    prevValId = `rf_${stepNum}`;
  }

  pasos.push(pasoFinalCociente(q, r, prevQIds, [prevValId]));
  return pasos;
}

const puertaDivisionDirecta = {
  id: 'division-directa',
  orden: 5,
  estado: 'abierta',
  factorTiempo: 1.8,
  entrada: {
    tipo: 'cociente',
    leer: leerCociente,
    formato: formatoCociente,
    igual: igualCociente,
    teclas: ['7', '8', '9', '4', '5', '6', '1', '2', '3', 'r', '0', '⌫', '↵'],
  },
  textos: {
    es: {
      nombre: 'División directa',
      subtitulo: 'Una cifra y divisor con bandera',
      trazo: 'horizontal',
      tecnicas: {
        una: {
          nombre: 'Divisor de una cifra',
          regla: 'Divide cifra a cifra de izquierda a derecha y arrastra cada resto delante de la siguiente.',
        },
        bandera: {
          nombre: 'División con bandera',
          regla: 'Divide cifra a cifra entre la decena, resta bandera por la última cifra del cociente y ajusta al momento.',
        },
      },
      pasos: {
        'divdir.una.inicio': "Divide {dividendo} entre {divisor} empezando por la izquierda.",
        'divdir.una.cifra': "{divisor} cabe {qDig} {vezEs} en {cur} y al juntar el resto {rDig} con {sig} queda {prox}.",
        'divdir.una.ultima': "{divisor} cabe {qDig} {vezEs} en {cur} y el resto es {rDig}.",
        'divdir.una.primero.pregunta': "¿Cuántas veces cabe {divisor} en {cur}?",
        'divdir.band.inicio': "Divide primero entre {principal} y guarda el {bandera} para ajustar.",
        'divdir.band.pasoCifra': "Prueba con {qDig} y ajusta lo que queda con {bruto} − {qDig} × {bandera} = {ajTxt}.",
        'divdir.band.principal.pregunta': "¿Cuántas veces cabe {principal} en {curVal} si solo puedes contar hasta 9?",
        'divdir.band.ajusteLocal': "Reduce la cifra en {baja} hasta {qDig} y calcula {bruto} − {prod} = {ajustado}.",
        'divdir.band.ajustePos': "Suma {absDelta} para obtener {q} con resto {r}.",
        'divdir.final': "Resultado: {q}, con resto {r}.",
      },
    },
    en: {
      nombre: 'Straight Division',
      subtitulo: 'Single digit and flag digit',
      trazo: 'horizontal',
      tecnicas: {
        una: {
          nombre: 'Single-digit divisor',
          regla: 'Divide digit by digit from left to right and carry each remainder before the next digit.',
        },
        bandera: {
          nombre: 'Flag division',
          regla: 'Divide digit by digit by the tens digit, subtract flag times the last quotient digit, and adjust immediately.',
        },
      },
      pasos: {
        'divdir.una.inicio': "Divide {dividendo} by {divisor}, starting on the left.",
        'divdir.una.cifra': "{divisor} fits into {cur} {qDig} {vezEn} and the leftover {rDig} joins {sig} to make {prox}.",
        'divdir.una.ultima': "{divisor} fits into {cur} {qDig} {vezEn} with {rDig} left.",
        'divdir.una.primero.pregunta': "How many times does {divisor} fit into {cur}?",
        'divdir.band.inicio': "Divide by {principal} first and save the {bandera} for the next step.",
        'divdir.band.pasoCifra': "Try {qDig} and adjust what’s left with {bruto} − {qDig} × {bandera} = {ajTxt}.",
        'divdir.band.principal.pregunta': "How many times does {principal} fit into {curVal}, counting up to 9?",
        'divdir.band.ajusteLocal': "Reduce the digit by {baja} to {qDig} and work out {bruto} − {prod} = {ajustado}.",
        'divdir.band.ajustePos': "Add {absDelta} to get {q} with remainder {r}.",
        'divdir.final': "Result: {q}, remainder {r}.",
      },
    },
  },
  tecnicas: [
    { id: 'una', generar: generarUna, pasos: pasosUna },
    { id: 'bandera', generar: generarBandera, pasos: pasosBandera },
  ],
  escaleras: [
    // Ronda 1 (nivel 0): abre exacta, 2 -> 3 cifras
    [
      { tecnica: 'una', nivel: 0, escalon: 1 },
      { tecnica: 'una', nivel: 0, escalon: 1 },
      { tecnica: 'una', nivel: 0, escalon: 2 },
      { tecnica: 'bandera', nivel: 0, escalon: 1 },
      { tecnica: 'bandera', nivel: 0, escalon: 2 },
      { tecnica: 'bandera', nivel: 0, escalon: 2 },
      { tecnica: 'una', nivel: 0, escalon: 3 },
      { tecnica: 'bandera', nivel: 0, escalon: 3 },
    ],
    // Ronda 2: 3 -> 4 cifras
    [
      { tecnica: 'una', nivel: 1, escalon: 1 },
      { tecnica: 'una', nivel: 1, escalon: 1 },
      { tecnica: 'una', nivel: 2, escalon: 1 },
      { tecnica: 'bandera', nivel: 1, escalon: 1 },
      { tecnica: 'bandera', nivel: 1, escalon: 1 },
      { tecnica: 'bandera', nivel: 2, escalon: 1 },
      { tecnica: 'una', nivel: 3, escalon: 1 },
      { tecnica: 'una', nivel: 3, escalon: 1 },
    ],
    // Ronda 3: 3 -> 4 cifras con divisores mayores
    [
      { tecnica: 'una', nivel: 2, escalon: 1 },
      { tecnica: 'una', nivel: 2, escalon: 1 },
      { tecnica: 'bandera', nivel: 1, escalon: 1 },
      { tecnica: 'bandera', nivel: 2, escalon: 1 },
      { tecnica: 'bandera', nivel: 2, escalon: 1 },
      { tecnica: 'bandera', nivel: 3, escalon: 1 },
      { tecnica: 'una', nivel: 3, escalon: 1 },
      { tecnica: 'una', nivel: 4, escalon: 1 },
    ],
    // Ronda 4: bandera 2-3 -> una 3-4
    [
      { tecnica: 'bandera', nivel: 2, escalon: 1 },
      { tecnica: 'bandera', nivel: 2, escalon: 1 },
      { tecnica: 'bandera', nivel: 3, escalon: 1 },
      { tecnica: 'bandera', nivel: 3, escalon: 1 },
      { tecnica: 'una', nivel: 3, escalon: 1 },
      { tecnica: 'una', nivel: 3, escalon: 1 },
      { tecnica: 'una', nivel: 4, escalon: 1 },
      { tecnica: 'una', nivel: 4, escalon: 1 },
    ],
    // Ronda 5: niveles 3 y 4 sostenidos
    [
      { tecnica: 'bandera', nivel: 3, escalon: 1 },
      { tecnica: 'bandera', nivel: 4, escalon: 1 },
      { tecnica: 'bandera', nivel: 4, escalon: 1 },
      { tecnica: 'bandera', nivel: 4, escalon: 1 },
      { tecnica: 'una', nivel: 4, escalon: 1 },
      { tecnica: 'una', nivel: 4, escalon: 1 },
      { tecnica: 'una', nivel: 4, escalon: 1 },
      { tecnica: 'una', nivel: 4, escalon: 1 },
    ],
  ],
};

export default puertaDivisionDirecta;
