/**
 * Puerta 2: Resta (complemento a la base 10^k, múltiplo de base, vinculum).
 * Módulo puro ESM sin DOM ni three.js.
 */

function leerEntero(texto) {
  if (typeof texto !== 'string') return null;
  const limpio = texto.trim().replace(/\s+/g, '');
  if (!/^\d+$/.test(limpio)) return null;
  const n = Number(limpio);
  return Number.isSafeInteger(n) ? n : null;
}

function formatoEntero(valor) {
  return String(valor);
}

function igualEntero(a, b) {
  return a === b;
}

function pasoFinal(valor, deIds) {
  return {
    clave: 'resta.final',
    datos: { resultado: valor },
    fichas: [
      {
        id: 'res',
        txt: String(valor),
        rol: 'resultado',
        neg: false,
        de: deIds,
        fila: 0,
        col: 0,
        grupo: 'r',
      },
    ],
    hueco: null,
  };
}

// ---------------------------------------------------------------------------
// Técnica 1: resta.base (todos de 9 y el último distinto de cero de 10)
// Nivel 1: 100 - b (sin ceros finales)
// Nivel 2: 1000 - b (puede tener ceros finales)
// Nivel 3: 10000 - b (puede tener ceros finales)
// Nivel 4: 100000 - b (puede tener ceros finales)
// ---------------------------------------------------------------------------

function generarBase(rng, nivel) {
  const lv = Math.max(1, Math.min(4, nivel));
  const exp = lv + 1; // 2..5 -> 100..100000
  const base = 10 ** exp;
  let b;

  if (lv === 1) {
    // Sin ceros finales en nivel 1
    b = rng.entero(11, base - 1);
    while (b % 10 === 0) b = rng.entero(11, base - 1);
  } else {
    // En niveles 2..4 mezclamos con ceros finales (~35%) y sin ceros finales
    const conCeros = rng.siguiente() < 0.35;
    if (conCeros) {
      const ceros = rng.entero(1, Math.min(2, exp - 2));
      const factor = 10 ** ceros;
      const minPref = Math.max(1, Math.floor((base / factor) * 0.1));
      const maxPref = base / factor - 1;
      let pref = rng.entero(minPref, maxPref);
      if (pref % 10 === 0) pref = pref > 1 ? pref - 1 : 1;
      b = pref * factor;
    } else {
      b = rng.entero(Math.floor(base * 0.1) + 1, base - 1);
      if (b % 10 === 0) b -= rng.entero(1, 9);
    }
  }

  return {
    datos: { a: base, b, exp },
    texto: `${base} − ${b}`,
    respuesta: base - b,
  };
}

function calcularComplementoBase(exp, b) {
  const sB = String(b).padStart(exp, '0');
  let ultimoNoCero = sB.length - 1;
  while (ultimoNoCero > 0 && sB[ultimoNoCero] === '0') ultimoNoCero--;

  const cifras = [];
  for (let i = 0; i < sB.length; i++) {
    const d = Number(sB[i]);
    if (i < ultimoNoCero) {
      cifras.push({ d, regla: 9, res: 9 - d });
    } else if (i === ultimoNoCero) {
      cifras.push({ d, regla: 10, res: 10 - d });
    } else {
      cifras.push({ d: 0, regla: 0, res: 0 });
    }
  }
  return { sB, ultimoNoCero, cifras };
}

function pasosBase(cuenta) {
  const { a, b, exp } = cuenta.datos;
  const { sB, ultimoNoCero, cifras } = calcularComplementoBase(exp, b);

  // Paso 0: expresión inicial
  const fichas0 = [
    { id: 'a0', txt: String(a), rol: 'dato', neg: false, fila: 0, col: 0, grupo: 'a' },
    { id: 'op0', txt: '−', rol: 'op', neg: false, fila: 0, col: 1, grupo: 'op' },
    ...sB.split('').map((ch, i) => ({
      id: `b${i}`,
      txt: ch,
      rol: 'dato',
      neg: false,
      fila: 0,
      col: 2 + i,
      grupo: 'b',
    })),
  ];

  // Paso 1: regla 9...9, 10 (y ceros finales intactos); cada resta suelta en su propio grupo
  const fichas1 = cifras.map((c, i) => ({
    id: `m${i}`,
    txt: c.regla === 0 ? '0' : `${c.regla}−${c.d}`,
    rol: 'apoyo',
    neg: false,
    de: [`b${i}`],
    fila: 0,
    col: i,
    grupo: `m${i}`,
  }));

  // Paso 2: cifras del resultado (hueco en la última cifra distinta de cero)
  const resStr = String(cuenta.respuesta);
  const offset = cifras.length - resStr.length;
  const fichas2 = [];
  for (let i = offset; i < cifras.length; i++) {
    fichas2.push({
      id: `r${i}`,
      txt: String(cifras[i].res),
      rol: 'resultado',
      neg: false,
      de: [`m${i}`],
      fila: 0,
      col: i - offset,
      grupo: 'r',
    });
  }
  const huecoId = `r${ultimoNoCero}`;
  const ultimoDig = cifras[ultimoNoCero].d;

  const conCeros = b % 10 === 0;
  return [
    { clave: 'resta.base.inicio', datos: { a, b }, fichas: fichas0, hueco: null },
    { clave: conCeros ? 'resta.base.nueves.ceros' : 'resta.base.nueves', datos: { a, b }, fichas: fichas1, hueco: null },
    { clave: 'resta.base.cifras', pregunta: 'resta.base.cifras.pregunta', datos: { resultado: cuenta.respuesta, ultimoDig }, fichas: fichas2, hueco: huecoId },
    pasoFinal(cuenta.respuesta, fichas2.map((f) => f.id)),
  ];
}

// ---------------------------------------------------------------------------
// Técnica 2: resta.multiplo (k*10^p - b -> baja 1 a k y complemento a 10^p)
// Nivel 1: 300..900 - b (2 cifras)
// Nivel 2: 2000..9000 - b (3 cifras)
// Nivel 3: 12000..60000 - b (3 cifras)
// Nivel 4: 20000..70000 - b (4 cifras)
// ---------------------------------------------------------------------------

function generarMultiplo(rng, nivel) {
  const lv = Math.max(1, Math.min(4, nivel));
  let k, exp;
  if (lv === 1) {
    k = rng.entero(3, 9);
    exp = 2;
  } else if (lv === 2) {
    k = rng.entero(2, 9);
    exp = 3;
  } else if (lv === 3) {
    k = rng.entero(12, 60);
    exp = 3;
  } else {
    k = rng.entero(2, 7);
    exp = 4;
  }
  const base = 10 ** exp;
  const a = k * base;
  let b = rng.entero(Math.floor(base * 0.1) + 1, base - 1);
  if (lv === 1 && b % 10 === 0) b -= rng.entero(1, 9);

  return {
    datos: { a, b, k, exp, prefijo: k - 1, complemento: base - b },
    texto: `${a} − ${b}`,
    respuesta: a - b,
  };
}

function pasosMultiplo(cuenta) {
  const { a, b, k, exp, prefijo, complemento } = cuenta.datos;
  const compStr = String(complemento).padStart(exp, '0');
  const { sB, cifras } = calcularComplementoBase(exp, b);

  // Paso 0: separar múltiplo k y potencia 10^exp menos las cifras de b
  const fichas0 = [
    { id: 'k0', txt: String(k), rol: 'dato', neg: false, fila: 0, col: 0, grupo: 'a' },
    { id: 'z0', txt: '0'.repeat(exp), rol: 'dato', neg: false, fila: 0, col: 1, grupo: 'a' },
    { id: 'op0', txt: '−', rol: 'op', neg: false, fila: 0, col: 2, grupo: 'op' },
    ...sB.split('').map((ch, i) => ({
      id: `b${i}`,
      txt: ch,
      rol: 'dato',
      neg: false,
      fila: 0,
      col: 3 + i,
      grupo: 'b',
    })),
  ];

  // Paso 1: mostrar cómo se calcula el complemento (todos de 9, última no cero de 10; cada resta en su grupo)
  const fichas1 = [
    { id: 'k0', txt: `${k}−1`, rol: 'apoyo', neg: false, fila: 0, col: 0, grupo: 'pref' },
    { id: 'sep1', txt: '|', rol: 'op', neg: false, fila: 0, col: 1, grupo: 'op' },
    ...cifras.map((c, i) => ({
      id: `m${i}`,
      txt: c.regla === 0 ? '0' : `${c.regla}−${c.d}`,
      rol: 'apoyo',
      neg: false,
      de: [`b${i}`, 'z0'],
      fila: 0,
      col: 2 + i,
      grupo: `m${i}`,
    })),
  ];

  // Paso 2: prefijo bajado en 1 + complemento ya resuelto
  const mIds = cifras.map((_, i) => `m${i}`);
  const conCeros = b % 10 === 0;
  return [
    { clave: 'resta.multiplo.inicio', datos: { a, b }, fichas: fichas0, hueco: null },
    { clave: conCeros ? 'resta.multiplo.nueves.ceros' : 'resta.multiplo.nueves', datos: { k, b }, fichas: fichas1, hueco: null },
    {
      clave: 'resta.multiplo.bajar',
      pregunta: 'resta.multiplo.bajar.pregunta',
      datos: { k, prefijo, complemento: compStr },
      fichas: [
        { id: 'k1', txt: String(prefijo), rol: 'apoyo', neg: false, de: ['k0'], fila: 0, col: 0, grupo: 'pref' },
        { id: 'sep2', txt: '|', rol: 'op', neg: false, fila: 0, col: 1, grupo: 'op' },
        { id: 'c1', txt: compStr, rol: 'apoyo', neg: false, de: mIds, fila: 0, col: 2, grupo: 'comp' },
      ],
      hueco: 'k1',
    },
    pasoFinal(cuenta.respuesta, ['k1', 'c1']),
  ];
}

// ---------------------------------------------------------------------------
// Técnica 3: resta.vinculum (cifra a cifra con negativos / barra encima)
// Nivel 1: 2 cifras, al menos 1 préstamo
// Nivel 2: 3 cifras, al menos 1 préstamo
// Nivel 3: 4 cifras, al menos 1 préstamo
// Nivel 4: 5 cifras, al menos 2 préstamos
// ---------------------------------------------------------------------------

function generarVinculum(rng, nivel) {
  const lv = Math.max(1, Math.min(4, nivel));
  const len = lv + 1; // 2..5 cifras
  const minPrestamos = lv === 4 ? 2 : 1;

  for (let intento = 0; intento < 64; intento++) {
    const digA = [];
    const digB = [];
    // Primera cifra: A > B para garantizar resultado positivo
    const a0 = rng.entero(2, 9);
    const b0 = rng.entero(1, a0 - 1);
    digA.push(a0);
    digB.push(b0);

    let prestamos = 0;
    for (let i = 1; i < len; i++) {
      const da = rng.entero(0, 9);
      const db = rng.entero(0, 9);
      digA.push(da);
      digB.push(db);
      if (da < db) prestamos++;
    }

    // Forzamos al menos minPrestamos si no salieron al azar
    let pos = len - 1;
    while (prestamos < minPrestamos && pos >= 1) {
      if (digA[pos] >= digB[pos]) {
        digA[pos] = rng.entero(0, 4);
        digB[pos] = rng.entero(digA[pos] + 1, 9);
        prestamos++;
      }
      pos--;
    }

    const a = Number(digA.join(''));
    const b = Number(digB.join(''));
    if (a > b && prestamos >= minPrestamos) {
      return {
        datos: { a, b, digA, digB },
        texto: `${a} − ${b}`,
        respuesta: a - b,
      };
    }
  }

  // Fallback determinista imposible de fallar
  const a = Number('8' + '2'.repeat(len - 1));
  const b = Number('3' + '7'.repeat(len - 1));
  return {
    datos: { a, b, digA: String(a).split('').map(Number), digB: String(b).split('').map(Number) },
    texto: `${a} − ${b}`,
    respuesta: a - b,
  };
}

function pasosVinculum(cuenta) {
  const { a, b, digA, digB } = cuenta.datos;
  const diffs = digA.map((da, i) => da - digB[i]); // puede ser negativo (vinculum)

  // Paso 0: número arriba y abajo por columnas
  const fichas0 = [
    ...digA.map((d, i) => ({ id: `a${i}`, txt: String(d), rol: 'dato', neg: false, fila: 0, col: i, grupo: 'a' })),
    { id: 'op0', txt: '−', rol: 'op', neg: false, fila: 1, col: -1, grupo: 'op' },
    ...digB.map((d, i) => ({ id: `b${i}`, txt: String(d), rol: 'dato', neg: false, fila: 1, col: i, grupo: 'b' })),
  ];

  // Paso 1: resta cifra a cifra con barras de vinculum (neg: true)
  const fichas1 = diffs.map((v, i) => ({
    id: `v${i}`,
    txt: String(Math.abs(v)),
    rol: v < 0 ? 'apoyo' : 'dato',
    neg: v < 0,
    de: [`a${i}`, `b${i}`],
    fila: 0,
    col: i,
    grupo: 'v',
  }));

  // Separamos parte positiva y parte negativa (ej. 83-38 -> 5 y -5 -> 50 - 5 -> 45)
  let posVal = 0;
  let negVal = 0;
  for (let i = 0; i < diffs.length; i++) {
    const p = 10 ** (diffs.length - 1 - i);
    if (diffs[i] >= 0) posVal += diffs[i] * p;
    else negVal += (-diffs[i]) * p;
  }

  const primerNeg = diffs.findIndex((v) => v < 0);
  const daNeg = digA[primerNeg];
  const dbNeg = digB[primerNeg];
  // Sin doble negación: aquí ya hay signo '−', así que p_neg va con neg:false
  const fichas2 = [
    { id: 'p_pos', txt: String(posVal), rol: 'dato', neg: false, de: fichas1.filter((f) => !f.neg).map((f) => f.id), fila: 0, col: 0, grupo: 'pos' },
    { id: 'op2', txt: '−', rol: 'op', neg: false, fila: 0, col: 1, grupo: 'op' },
    { id: 'p_neg', txt: String(negVal), rol: 'apoyo', neg: false, de: fichas1.filter((f) => f.neg).map((f) => f.id), fila: 0, col: 2, grupo: 'neg' },
  ];

  return [
    { clave: 'resta.vinculum.inicio', datos: { a, b }, fichas: fichas0, hueco: null },
    { clave: 'resta.vinculum.cifras', pregunta: 'resta.vinculum.cifras.pregunta', datos: { a, b, daNeg, dbNeg }, fichas: fichas1, hueco: `v${primerNeg}` },
    { clave: 'resta.vinculum.resolver', datos: { posVal, negVal }, fichas: fichas2, hueco: null },
    pasoFinal(cuenta.respuesta, ['p_pos', 'p_neg']),
  ];
}

const puertaResta = {
  id: 'resta',
  orden: 2,
  estado: 'abierta',
  entrada: {
    tipo: 'entero',
    leer: leerEntero,
    formato: formatoEntero,
    igual: igualEntero,
    teclas: ['7', '8', '9', '4', '5', '6', '1', '2', '3', '⌫', '0', '↵'],
  },
  textos: {
    es: {
      nombre: 'Resta',
      subtitulo: 'Complementos y cifras con barra',
      trazo: 'diagonal',
      tecnicas: {
        base: {
          nombre: 'Todos de 9, último de 10',
          regla: 'Resta de 9 cada cifra; la última, de 10.',
          reglaCeros: 'Resta de 9 cada cifra; la última que no sea cero, de 10. Los ceros finales se quedan.',
        },
        multiplo: {
          nombre: 'Múltiplo de base',
          regla: 'Baja 1 al frente; resta de 9 cada cifra y la última, de 10.',
          reglaCeros: 'Baja 1 al frente; resta de 9 cada cifra y la última que no sea cero, de 10. Los ceros finales se quedan.',
        },
        vinculum: {
          nombre: 'Resta con barra (vinculum)',
          regla: 'Resta columna a columna; si falta, anota la barra y compensa al final.',
        },
      },
      pasos: {
        'resta.base.inicio': 'Prepara el complemento sobre {a}.',
        'resta.base.nueves': 'Resta de 9 cada cifra; la última, de 10.',
        'resta.base.nueves.ceros': 'Resta de 9 cada cifra; la última que no sea cero, de 10. Los ceros finales se quedan.',
        'resta.base.cifras': 'Lee las cifras de izquierda a derecha.',
        'resta.base.cifras.pregunta': '10 − {ultimoDig} = ?',
        'resta.multiplo.inicio': 'Separa el múltiplo de la potencia de 10.',
        'resta.multiplo.nueves': 'Baja 1 al frente; resta de 9 cada cifra y la última, de 10.',
        'resta.multiplo.nueves.ceros': 'Baja 1 al frente; resta de 9 cada cifra y la última que no sea cero, de 10. Los ceros finales se quedan.',
        'resta.multiplo.bajar': 'Baja {k} a {prefijo} y complementa hasta {complemento}.',
        'resta.multiplo.bajar.pregunta': '{k} − 1 = ?',
        'resta.vinculum.inicio': 'Resta cada columna sin pedir prestado todavía.',
        'resta.vinculum.cifras': 'Las cifras con barra restan; anota la diferencia.',
        'resta.vinculum.cifras.pregunta': '¿Cuánto le falta a {daNeg} para llegar a {dbNeg}? Se escribe con barra.',
        'resta.vinculum.resolver': 'Resuelve {posVal} − {negVal}.',
        'resta.final': 'Resultado: {resultado}.',
      },
    },
    en: {
      nombre: 'Subtraction',
      subtitulo: 'Complements and bar digits',
      trazo: 'diagonal',
      tecnicas: {
        base: {
          nombre: 'All from 9, last from 10',
          regla: 'Subtract each digit from 9, the last one from 10.',
          reglaCeros: 'Subtract each digit from 9, the last non-zero one from 10. Trailing zeros stay.',
        },
        multiplo: {
          nombre: 'Base multiple',
          regla: 'Drop the lead by 1; subtract each digit from 9, the last one from 10.',
          reglaCeros: 'Drop the lead by 1; subtract each digit from 9, the last non-zero one from 10. Trailing zeros stay.',
        },
        vinculum: {
          nombre: 'Bar subtraction (vinculum)',
          regla: 'Subtract column by column; mark deficits with a bar and resolve at the end.',
        },
      },
      pasos: {
        'resta.base.inicio': 'Prepare the complement against {a}.',
        'resta.base.nueves': 'Subtract each digit from 9, the last one from 10.',
        'resta.base.nueves.ceros': 'Subtract each digit from 9, the last non-zero one from 10. Trailing zeros stay.',
        'resta.base.cifras': 'Read the digits from left to right.',
        'resta.base.cifras.pregunta': '10 − {ultimoDig} = ?',
        'resta.multiplo.inicio': 'Split the multiple from the power of 10.',
        'resta.multiplo.nueves': 'Drop the lead by 1; subtract each digit from 9, the last one from 10.',
        'resta.multiplo.nueves.ceros': 'Drop the lead by 1; subtract each digit from 9, the last non-zero one from 10. Trailing zeros stay.',
        'resta.multiplo.bajar': 'Drop {k} to {prefijo} and complement to {complemento}.',
        'resta.multiplo.bajar.pregunta': '{k} − 1 = ?',
        'resta.vinculum.inicio': 'Subtract each column without borrowing yet.',
        'resta.vinculum.cifras': 'Barred digits are negative; record each difference.',
        'resta.vinculum.cifras.pregunta': 'How far is {daNeg} from {dbNeg}? It is written with a bar.',
        'resta.vinculum.resolver': 'Resolve {posVal} − {negVal}.',
        'resta.final': 'Result: {resultado}.',
      },
    },
  },
  tecnicas: [
    { id: 'base', generar: generarBase, pasos: pasosBase },
    { id: 'multiplo', generar: generarMultiplo, pasos: pasosMultiplo },
    { id: 'vinculum', generar: generarVinculum, pasos: pasosVinculum },
  ],
};

export default puertaResta;
