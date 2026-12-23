/**
 * Puerta 6: División transponer y ajustar (Paravartya: paso a paso por columnas).
 * Módulo puro ESM sin DOM ni three.js.
 */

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

function fmtSigned(n) {
  return n < 0 ? `−${Math.abs(n)}` : String(n);
}

function fmtDelta(n) {
  return n < 0 ? `−${Math.abs(n)}` : `+${n}`;
}

function pasoFinalCociente(q, r, deQ, deR) {
  return {
    clave: 'divtr.final',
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
// Técnica única: division-transponer.transponer (Paravartya Yojayet)
// Nivel 1: 3 cifras ÷ 11, 12, 13 (base 10, 2 columnas de cociente)
// Nivel 2: 4 cifras ÷ 11, 12, 13, 14 (base 10, 3 columnas de cociente)
// Nivel 3: 4 cifras ÷ 102, 103, 111, 112, 113, 121 (base 100, 2 columnas de cociente)
// Nivel 4: 5 cifras ÷ 1002, 1011, 1012, 1021, 1112 (base 1000, 2 columnas de cociente)
// ---------------------------------------------------------------------------

function generarTransponer(rng, nivel, escalon = 1) {
  if (nivel === 0) {
    const esc = Math.max(1, Math.min(3, escalon));
    const base = 10;
    const ceros = 1;
    let divisor, dividendo;
    if (esc === 1) {
      // 2 cifras exactas (r === 0) entre 11, 12 o 13: 22 ÷ 11, 36 ÷ 12, 39 ÷ 13
      const validos = [];
      for (const e of [1, 2, 3]) {
        const div = 10 + e;
        for (let q = 2; q <= 9; q++) {
          const u = q * e;
          if (u <= 9) validos.push([q * 10 + u, div]);
        }
      }
      [dividendo, divisor] = rng.elegir(validos);
    } else if (esc === 2) {
      // 2 cifras con resto sin ajuste: 24 ÷ 11, 27 ÷ 13, 49 ÷ 12
      const validos = [];
      for (const e of [1, 2, 3]) {
        const div = 10 + e;
        for (let q = 2; q <= 9; q++) {
          for (let u = q * e + 1; u <= 9; u++) {
            validos.push([q * 10 + u, div]);
          }
        }
      }
      [dividendo, divisor] = rng.elegir(validos);
    } else {
      // 3 cifras entre 11 o 12 sin ajuste negativo: 132 ÷ 11, 254 ÷ 12
      const validos = [];
      for (const div of [11, 12]) {
        const e = div - 10;
        for (let q1 = 1; q1 <= 3; q1++) {
          for (let q0 = 1; q0 <= 3; q0++) {
            const q = q1 * 10 + q0;
            for (let r = 0; r <= 3; r++) {
              const n = div * q + r;
              if (n >= 100 && n <= 499) {
                const d = String(n).split('').map(Number);
                const c1 = d[1] - d[0] * e;
                const c2 = d[2] - c1 * e;
                if (c1 >= 0 && c1 <= 9 && c2 >= 0 && c2 < div) {
                  validos.push([n, div]);
                }
              }
            }
          }
        }
      }
      [dividendo, divisor] = rng.elegir(validos);
    }
    const exceso = divisor - base;
    return {
      datos: { dividendo, divisor, base, ceros, exceso },
      texto: `${dividendo} ÷ ${divisor}`,
      respuesta: { q: Math.floor(dividendo / divisor), r: dividendo % divisor },
      escalon: esc,
    };
  }

  const lv = Math.max(1, Math.min(4, nivel));
  let divisor, base, ceros, dividendo;

  if (lv === 1) {
    divisor = rng.elegir([11, 12, 13]);
    base = 10;
    ceros = 1;
    dividendo = rng.entero(124, 689);
  } else if (lv === 2) {
    divisor = rng.elegir([11, 12, 13, 14]);
    base = 10;
    ceros = 1;
    dividendo = rng.entero(1025, 4895);
  } else if (lv === 3) {
    divisor = rng.elegir([102, 103, 111, 112, 113, 121]);
    base = 100;
    ceros = 2;
    dividendo = rng.entero(1125, 5985);
  } else {
    divisor = rng.elegir([1002, 1011, 1012, 1021, 1112]);
    base = 1000;
    ceros = 3;
    dividendo = rng.entero(11234, 49876);
  }

  const exceso = divisor - base;
  return {
    datos: { dividendo, divisor, base, ceros, exceso },
    texto: `${dividendo} ÷ ${divisor}`,
    respuesta: { q: Math.floor(dividendo / divisor), r: dividendo % divisor },
  };
}

function pasosTransponer(cuenta) {
  const { dividendo, divisor, base, ceros, exceso } = cuenta.datos;
  const { q, r } = cuenta.respuesta;

  const sDiv = String(dividendo);
  const digs = sDiv.split('').map(Number);
  const nIzq = digs.length - ceros;
  const opuestos = String(exceso).padStart(ceros, '0').split('').map((c) => -Number(c));
  const opuestosTxt = opuestos.map((v) => (v === 0 ? '0' : `−${Math.abs(v)}`)).join(', ');

  const fichas0 = [
    ...digs.map((d, i) => ({ id: `d0_${i}`, txt: String(d), rol: 'dato', neg: false, fila: 0, col: i, grupo: i < nIzq ? 'a' : 'b' })),
    { id: 'op0', txt: '÷', rol: 'op', neg: false, fila: 0, col: digs.length, grupo: 'op' },
    { id: 'div0', txt: String(divisor), rol: 'dato', neg: false, fila: 0, col: digs.length + 1, grupo: 'd' },
  ];

  // Paso 1: transponer las cifras tras el 1 inicial (hueco en exceso)
  const fichas1 = [
    { id: 'tr1', txt: String(exceso), rol: 'resultado', neg: true, de: ['div0'], fila: 0, col: 0, grupo: 'tr' },
    { id: 'sep1', txt: '|', rol: 'op', neg: false, de: ['op0'], fila: 0, col: 1, grupo: 'op' },
    ...digs.map((d, i) => ({
      id: `c1_${i}`,
      txt: String(d),
      rol: 'apoyo',
      neg: false,
      de: [`d0_${i}`],
      fila: 0,
      col: 2 + i,
      grupo: i < nIzq ? 'q' : 'rem',
    })),
  ];

  const pasos = [
    {
      clave: ceros === 1 ? 'divtr.inicio.una' : 'divtr.inicio.varias',
      datos: { dividendo, divisor, base, ceros },
      fichas: fichas0,
      hueco: null,
    },
    {
      clave: 'divtr.transponer',
      pregunta: 'divtr.transponer.pregunta',
      datos: { divisor, base, exceso, opuestosTxt },
      fichas: fichas1,
      hueco: 'tr1',
    },
  ];

  // Pasos por columna: baja qd = trabajo[i], multiplica por cada opuesto y suma en columnas siguientes
  const trabajo = digs.slice();
  let prevColIds = digs.map((_, i) => `c1_${i}`);
  let prevTrId = 'tr1';
  let prevSepId = 'sep1';

  for (let i = 0; i < nIzq; i++) {
    const qd = trabajo[i];
    const sumandos = [];
    for (let j = 0; j < ceros; j++) {
      const aporte = qd * opuestos[j];
      trabajo[i + 1 + j] += aporte;
      sumandos.push(fmtDelta(aporte));
    }

    // Construimos fichas de columnas separando cociente (0..nIzq-1) y resto (nIzq..fin)
    const fichasCol = [];
    const nextColIds = [];
    for (let k = 0; k < digs.length; k++) {
      if (k === nIzq) {
        fichasCol.push({
          id: `sep_c${i}`,
          txt: '|',
          rol: 'op',
          neg: false,
          de: [prevSepId],
          fila: 0,
          col: k,
          grupo: 'op',
        });
      }
      const fid = `cc${i}_${k}`;
      const afectada = k > i && k <= i + ceros;
      const de = afectada ? [prevColIds[k], prevColIds[i], prevTrId] : [prevColIds[k]];
      fichasCol.push({
        id: fid,
        txt: String(Math.abs(trabajo[k])),
        rol: k === i || afectada ? 'resultado' : 'apoyo',
        neg: trabajo[k] < 0,
        de,
        fila: 0,
        col: k >= nIzq ? k + 1 : k,
        grupo: k < nIzq ? `q${k}` : `r${k - nIzq}`,
      });
      nextColIds.push(fid);
    }

    // Solo emitimos el paso si realmente cambió algún valor (o es la primera columna)
    const cambio = qd !== 0 || i === 0;
    if (cambio) {
      pasos.push({
        clave: 'divtr.columna',
        datos: {
          qdTxt: fmtSigned(qd),
          opuestosTxt,
          aportesTxt: sumandos.join(', '),
        },
        fichas: fichasCol,
        hueco: null,
      });
      prevColIds = nextColIds;
      prevTrId = nextColIds[i];
      prevSepId = `sep_c${i}`;
    }
  }

  let qProv = 0;
  for (let i = 0; i < nIzq; i++) qProv = qProv * 10 + trabajo[i];
  let rProv = 0;
  for (let j = 0; j < ceros; j++) rProv = rProv * 10 + trabajo[nIzq + j];

  let deQ = prevColIds.slice(0, nIzq);
  let deR = prevColIds.slice(nIzq);

  const colsIrregulares =
    trabajo.slice(0, nIzq).some((v) => v < 0 || v >= 10) ||
    trabajo.slice(nIzq).some((v) => v < 0 || v >= 10) ||
    ceros > 1;
  const restoFuera = rProv < 0 || rProv >= divisor;

  // Si hubo columnas negativas/≥10 o varias columnas en el resto, juntamos en (qProv | rProv)
  if (colsIrregulares && restoFuera) {
    const fichasJ = [
      { id: 'qj', txt: String(Math.abs(qProv)), rol: 'apoyo', neg: qProv < 0, de: deQ, fila: 0, col: 0, grupo: 'q' },
      { id: 'sepj', txt: '|', rol: 'op', neg: false, de: [prevSepId], fila: 0, col: 1, grupo: 'op' },
      { id: 'rj', txt: String(Math.abs(rProv)), rol: 'apoyo', neg: rProv < 0, de: deR, fila: 0, col: 2, grupo: 'rem' },
    ];
    pasos.push({
      clave: 'divtr.juntar',
      datos: { qProvTxt: fmtSigned(qProv), rProvTxt: fmtSigned(rProv) },
      fichas: fichasJ,
      hueco: null,
    });
    deQ = ['qj'];
    deR = ['rj'];
    prevSepId = 'sepj';
  }

  // Ajuste final del resto (0 <= r < divisor) o consolidación de columnas si no hubo ajuste de resto
  if (restoFuera) {
    const absDelta = Math.abs(q - qProv);
    const fichasAj = [
      { id: 'qa', txt: String(q), rol: 'resultado', neg: false, de: [...deQ, ...deR], fila: 0, col: 0, grupo: 'q' },
      { id: 'sepa', txt: '|', rol: 'op', neg: false, de: [prevSepId], fila: 0, col: 1, grupo: 'op' },
      { id: 'ra', txt: String(r), rol: 'resultado', neg: false, de: deR, fila: 0, col: 2, grupo: 'rem' },
    ];
    pasos.push({
      clave: rProv < 0 ? 'divtr.ajusteNeg' : 'divtr.ajustePos',
      datos: { rProvTxt: fmtSigned(rProv), divisor, absDelta, q, r },
      fichas: fichasAj,
      hueco: null,
    });
    deQ = ['qa'];
    deR = ['ra'];
  }

  pasos.push(pasoFinalCociente(q, r, deQ, deR));
  return pasos;
}

const puertaDivisionTransponer = {
  id: 'division-transponer',
  orden: 6,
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
      nombre: 'Ajustar los grupos',
      subtitulo: 'Divisores mayores que 10, 100 o 1000',
      trazo: 'horizontal',
      tecnicas: {
        transponer: {
          nombre: 'Transponer y ajustar',
          regla: 'Cambia de signo las cifras tras el 1 inicial, opera columna a columna y ajusta el resto.',
        },
      },
      pasos: {
        'divtr.inicio.una': "Separa la última cifra de {dividendo}.",
        'divtr.inicio.varias': "Separa las últimas {ceros} cifras de {dividendo}.",
        'divtr.transponer': "Calcula {divisor} − {base} y cambia el signo de cada cifra ({opuestosTxt}).",
        'divtr.transponer.pregunta': "{divisor} − {base} = ?",
        'divtr.columna': "Multiplica {qdTxt} por cada valor de ({opuestosTxt}) y suma a la derecha.",
        'divtr.juntar': "Junta las cifras de cada lado para obtener {qProvTxt} y {rProvTxt}.",
        'divtr.ajusteNeg': "Resta {absDelta} al total y calcula el resto con {rProvTxt} + {absDelta} × {divisor} = {r}.",
        'divtr.ajustePos': "Suma {absDelta} al total y calcula el resto con {rProvTxt} − {absDelta} × {divisor} = {r}.",
        'divtr.final': "Resultado: {q}, con resto {r}.",
      },
    },
    en: {
      nombre: 'Adjusting group sizes',
      subtitulo: 'Divisors just above 10, 100 or 1000',
      trazo: 'horizontal',
      tecnicas: {
        transponer: {
          nombre: 'Transpose and adjust',
          regla: 'Negate the digits after the leading 1, work column by column, and adjust the remainder.',
        },
      },
      pasos: {
        'divtr.inicio.una': "Separate the last digit of {dividendo}.",
        'divtr.inicio.varias': "Separate the last {ceros} digits of {dividendo}.",
        'divtr.transponer': "Find {divisor} − {base} and flip each digit’s sign ({opuestosTxt}).",
        'divtr.transponer.pregunta': "{divisor} − {base} = ?",
        'divtr.columna': "Multiply {qdTxt} by each value in ({opuestosTxt}) and add to the right.",
        'divtr.juntar': "Combine the digits on each side to get {qProvTxt} and {rProvTxt}.",
        'divtr.ajusteNeg': "Subtract {absDelta} from the count to leave {rProvTxt} + {absDelta} × {divisor} = {r}.",
        'divtr.ajustePos': "Add {absDelta} to the count to leave {rProvTxt} − {absDelta} × {divisor} = {r}.",
        'divtr.final': "Result: {q}, remainder {r}.",
      },
    },
  },
  tecnicas: [
    { id: 'transponer', generar: generarTransponer, pasos: pasosTransponer },
  ],
  escaleras: [
    // Ronda 1 (nivel 0): abre exacta, 2 -> 3 cifras
    [
      { tecnica: 'transponer', nivel: 0, escalon: 1 },
      { tecnica: 'transponer', nivel: 0, escalon: 1 },
      { tecnica: 'transponer', nivel: 0, escalon: 2 },
      { tecnica: 'transponer', nivel: 0, escalon: 2 },
      { tecnica: 'transponer', nivel: 0, escalon: 2 },
      { tecnica: 'transponer', nivel: 0, escalon: 3 },
      { tecnica: 'transponer', nivel: 0, escalon: 3 },
      { tecnica: 'transponer', nivel: 0, escalon: 3 },
    ],
    // Ronda 2: 3 -> 4 cifras (base 10)
    [
      { tecnica: 'transponer', nivel: 1, escalon: 1 },
      { tecnica: 'transponer', nivel: 1, escalon: 1 },
      { tecnica: 'transponer', nivel: 1, escalon: 1 },
      { tecnica: 'transponer', nivel: 1, escalon: 1 },
      { tecnica: 'transponer', nivel: 2, escalon: 1 },
      { tecnica: 'transponer', nivel: 2, escalon: 1 },
      { tecnica: 'transponer', nivel: 2, escalon: 1 },
      { tecnica: 'transponer', nivel: 2, escalon: 1 },
    ],
    // Ronda 3: 3 -> 4 cifras (entra base 100)
    [
      { tecnica: 'transponer', nivel: 1, escalon: 1 },
      { tecnica: 'transponer', nivel: 1, escalon: 1 },
      { tecnica: 'transponer', nivel: 2, escalon: 1 },
      { tecnica: 'transponer', nivel: 2, escalon: 1 },
      { tecnica: 'transponer', nivel: 2, escalon: 1 },
      { tecnica: 'transponer', nivel: 3, escalon: 1 },
      { tecnica: 'transponer', nivel: 3, escalon: 1 },
      { tecnica: 'transponer', nivel: 3, escalon: 1 },
    ],
    // Ronda 4: 4 -> 5 cifras (entra base 1000)
    [
      { tecnica: 'transponer', nivel: 2, escalon: 1 },
      { tecnica: 'transponer', nivel: 2, escalon: 1 },
      { tecnica: 'transponer', nivel: 2, escalon: 1 },
      { tecnica: 'transponer', nivel: 3, escalon: 1 },
      { tecnica: 'transponer', nivel: 3, escalon: 1 },
      { tecnica: 'transponer', nivel: 3, escalon: 1 },
      { tecnica: 'transponer', nivel: 4, escalon: 1 },
      { tecnica: 'transponer', nivel: 4, escalon: 1 },
    ],
    // Ronda 5: 4 -> 5 cifras sostenidas
    [
      { tecnica: 'transponer', nivel: 3, escalon: 1 },
      { tecnica: 'transponer', nivel: 3, escalon: 1 },
      { tecnica: 'transponer', nivel: 3, escalon: 1 },
      { tecnica: 'transponer', nivel: 4, escalon: 1 },
      { tecnica: 'transponer', nivel: 4, escalon: 1 },
      { tecnica: 'transponer', nivel: 4, escalon: 1 },
      { tecnica: 'transponer', nivel: 4, escalon: 1 },
      { tecnica: 'transponer', nivel: 4, escalon: 1 },
    ],
  ],
};

export default puertaDivisionTransponer;
