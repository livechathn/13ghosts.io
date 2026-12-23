/**
 * Puerta 1: Suma (parejas que hacen 10, redondeo a la decena, suma desde la izquierda).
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

function fichasNumero(prefijo, valor, rol, fila, colBase, grupo, de = undefined) {
  const s = String(valor);
  const fichas = [];
  for (let i = 0; i < s.length; i++) {
    const f = {
      id: `${prefijo}_${i}`,
      txt: s[i],
      rol,
      neg: false,
      fila,
      col: colBase + i,
      grupo,
    };
    if (de) f.de = de;
    fichas.push(f);
  }
  return fichas;
}

function pasoFinal(valor, deIds) {
  return {
    clave: 'suma.final',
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
// Técnica 1: suma.parejas (parejas cuyas unidades suman 10)
// Nivel 1: 3 sumandos de 1 cifra
// Nivel 2: 4 sumandos de 1 cifra (1 o 2 parejas)
// Nivel 3: 4 sumandos de 1-2 cifras (hasta 39)
// Nivel 4: 5 sumandos de 1-2 cifras (hasta 69)
// ---------------------------------------------------------------------------

function generarParejas(rng, nivel, escalon = 1) {
  if (nivel === 0) {
    const esc = Math.max(1, Math.min(3, escalon));
    const u1 = rng.entero(1, 9);
    const u2 = 10 - u1;
    const c = rng.entero(1, 9);
    let nums, par;
    if (esc === 1) {
      // Pareja al inicio: 7 + 3 + 5
      nums = [u1, u2, c];
      par = [0, 1];
    } else if (esc === 2) {
      // Pareja al final: 5 + 8 + 2
      nums = [c, u1, u2];
      par = [1, 2];
    } else {
      // 2+1+1 cifras con pareja junta al inicio o al final: 17 + 3 + 5 o 4 + 28 + 2
      const d = rng.entero(1, 4);
      const a = d * 10 + u1;
      if (rng.entero(0, 1) === 0) {
        nums = [a, u2, c];
        par = [0, 1];
      } else {
        nums = [c, a, u2];
        par = [1, 2];
      }
    }
    const respuesta = nums.reduce((acc, v) => acc + v, 0);
    return {
      datos: { sumandos: nums, par },
      texto: nums.join(' + '),
      respuesta,
      escalon: esc,
    };
  }

  const lv = Math.max(1, Math.min(4, nivel));
  const cantidad = lv === 1 ? 3 : lv === 2 ? 4 : lv === 3 ? 4 : 5;
  const u1 = rng.entero(1, 9);
  const u2 = 10 - u1;

  const sumandos = [];
  if (lv <= 2) {
    sumandos.push(u1, u2);
    if (lv === 2 && rng.entero(0, 1) === 1) {
      const u3 = rng.entero(1, 9);
      sumandos.push(u3, 10 - u3);
    } else {
      while (sumandos.length < cantidad) {
        sumandos.push(rng.entero(1, 9));
      }
    }
  } else {
    const maxDec = lv === 3 ? 3 : 6;
    const d1 = rng.entero(1, maxDec);
    const d2 = rng.entero(1, maxDec);
    sumandos.push(d1 * 10 + u1, d2 * 10 + u2);
    if (lv === 4) {
      const u3 = rng.entero(1, 9);
      const d3 = rng.entero(0, maxDec);
      const d4 = rng.entero(1, maxDec);
      sumandos.push(d3 * 10 + u3, d4 * 10 + (10 - u3));
    }
    while (sumandos.length < cantidad) {
      const d = rng.entero(0, maxDec);
      const u = rng.entero(1, 9);
      sumandos.push(d * 10 + u);
    }
  }

  // Mezclamos para que la pareja no siempre esté junta, pero registramos índices
  const marcados = sumandos.map((val, idx) => ({ val, par: idx < 2 ? 1 : 0 }));
  const ordenados = rng.mezclar(marcados);
  const nums = ordenados.map((x) => x.val);
  const idxA = ordenados.findIndex((x) => x.par === 1);
  const idxB = ordenados.findIndex((x, i) => x.par === 1 && i !== idxA);
  const respuesta = nums.reduce((acc, v) => acc + v, 0);

  return {
    datos: { sumandos: nums, par: [idxA, idxB] },
    texto: nums.join(' + '),
    respuesta,
  };
}

function pasosParejas(cuenta) {
  const { sumandos, par } = cuenta.datos;
  const [iA, iB] = par;
  const a = sumandos[iA];
  const b = sumandos[iB];
  const sumaPar = a + b;
  const resto = sumandos
    .map((v, i) => ({ v, i }))
    .filter((x) => x.i !== iA && x.i !== iB);

  // Paso 0: expresión inicial
  const fichas0 = [];
  sumandos.forEach((v, idx) => {
    if (idx > 0) {
      fichas0.push({ id: `op0_${idx}`, txt: '+', rol: 'op', neg: false, fila: 0, col: idx * 2 - 1, grupo: 'op' });
    }
    fichas0.push({ id: `n${idx}`, txt: String(v), rol: 'dato', neg: false, fila: 0, col: idx * 2, grupo: `s${idx}` });
  });

  // Paso 1: juntar la pareja que hace 10 en las unidades
  const fichas1 = [
    { id: `n${iA}`, txt: String(a), rol: 'apoyo', neg: false, fila: 0, col: 0, grupo: 'par' },
    { id: 'op1_par', txt: '+', rol: 'op', neg: false, fila: 0, col: 1, grupo: 'par' },
    { id: `n${iB}`, txt: String(b), rol: 'apoyo', neg: false, fila: 0, col: 2, grupo: 'par' },
  ];
  resto.forEach((item, k) => {
    fichas1.push({ id: `op1_${k}`, txt: '+', rol: 'op', neg: false, fila: 0, col: 3 + k * 2, grupo: 'op' });
    fichas1.push({ id: `n${item.i}`, txt: String(item.v), rol: 'dato', neg: false, fila: 0, col: 4 + k * 2, grupo: `s${item.i}` });
  });

  // Paso 2: fundir la pareja en su decena exacta (hueco en Forma)
  const fichas2 = [
    { id: 'par_sum', txt: String(sumaPar), rol: 'apoyo', neg: false, de: [`n${iA}`, `n${iB}`], fila: 0, col: 0, grupo: 'par' },
  ];
  resto.forEach((item, k) => {
    fichas2.push({ id: `op2_${k}`, txt: '+', rol: 'op', neg: false, fila: 0, col: 1 + k * 2, grupo: 'op' });
    fichas2.push({ id: `n${item.i}`, txt: String(item.v), rol: 'dato', neg: false, fila: 0, col: 2 + k * 2, grupo: `s${item.i}` });
  });

  const pasos = [
    { clave: 'suma.parejas.inicio', datos: { a, b }, fichas: fichas0, hueco: null },
    { clave: 'suma.parejas.juntar', datos: { a, b }, fichas: fichas1, hueco: null },
    { clave: 'suma.parejas.cerrar', pregunta: 'suma.parejas.cerrar.pregunta', datos: { a, b, sumaPar }, fichas: fichas2, hueco: 'par_sum' },
  ];

  // Si hay más de un resto, sumamos el resto en un paso intermedio para claridad
  if (resto.length > 1) {
    const sumaResto = resto.reduce((acc, x) => acc + x.v, 0);
    pasos.push({
      clave: 'suma.parejas.resto',
      datos: { sumaPar, sumaResto },
      fichas: [
        { id: 'par_sum', txt: String(sumaPar), rol: 'apoyo', neg: false, fila: 0, col: 0, grupo: 'par' },
        { id: 'op3', txt: '+', rol: 'op', neg: false, fila: 0, col: 1, grupo: 'op' },
        { id: 'resto_sum', txt: String(sumaResto), rol: 'dato', neg: false, de: resto.map((x) => `n${x.i}`), fila: 0, col: 2, grupo: 'resto' },
      ],
      hueco: null,
    });
    pasos.push(pasoFinal(cuenta.respuesta, ['par_sum', 'resto_sum']));
  } else {
    pasos.push(pasoFinal(cuenta.respuesta, ['par_sum', `n${resto[0].i}`]));
  }

  return pasos;
}

// ---------------------------------------------------------------------------
// Técnica 2: suma.decena (redondear a la decena/centena y compensar)
// Nivel 1: 2+1 cifras con acarreo (ej. 47 + 8 -> 50 + 5 -> 55)
// Nivel 2: 2+2 cifras con acarreo (ej. 47 + 38 -> 50 + 35 -> 85)
// Nivel 3: 3+2 cifras con acarreo (ej. 248 + 37 -> 250 + 35 -> 285)
// Nivel 4: 3+3 cifras con acarreo (ej. 387 + 256 -> 390 + 253 -> 643)
// ---------------------------------------------------------------------------

function generarDecena(rng, nivel, escalon = 1) {
  if (nivel === 0) {
    const esc = Math.max(1, Math.min(3, escalon));
    let uA, d;
    if (esc === 1) {
      // 1+1 cifras: 8 + b, 9 + b
      d = 0;
      uA = rng.entero(8, 9);
    } else if (esc === 2) {
      // 2+1 cifras decenas bajas: 18..39 + b
      d = rng.entero(1, 3);
      uA = rng.entero(8, 9);
    } else {
      // 2+1 cifras decenas medias/altas: 47..89 + b
      d = rng.entero(4, 8);
      uA = rng.entero(7, 9);
    }
    const falta = 10 - uA;
    const a = d * 10 + uA;
    const b = rng.entero(falta + 1, 9);
    return {
      datos: { a, b, falta, aRed: a + falta, bComp: b - falta },
      texto: `${a} + ${b}`,
      respuesta: a + b,
      escalon: esc,
    };
  }

  const lv = Math.max(1, Math.min(4, nivel));
  let a, b, falta;

  // Elegimos a con unidad 7, 8 o 9 para que redondear a la decena sea natural (falta = 1..3)
  const uA = rng.entero(7, 9);
  falta = 10 - uA; // 1..3

  if (lv === 1) {
    a = rng.entero(1, 8) * 10 + uA;
    b = rng.entero(falta + 1, 9); // garantiza acarreo (uA + b >= 11)
  } else if (lv === 2) {
    a = rng.entero(1, 8) * 10 + uA;
    b = rng.entero(1, 8) * 10 + rng.entero(falta + 1, 9);
  } else if (lv === 3) {
    a = rng.entero(10, 89) * 10 + uA;
    b = rng.entero(1, 8) * 10 + rng.entero(falta + 1, 9);
  } else {
    a = rng.entero(10, 88) * 10 + uA;
    b = rng.entero(10, 88) * 10 + rng.entero(falta + 1, 9);
  }

  return {
    datos: { a, b, falta, aRed: a + falta, bComp: b - falta },
    texto: `${a} + ${b}`,
    respuesta: a + b,
  };
}

function pasosDecena(cuenta) {
  const { a, b, falta, aRed, bComp } = cuenta.datos;
  return [
    {
      clave: 'suma.decena.inicio',
      datos: { a, b },
      fichas: [
        { id: 'a0', txt: String(a), rol: 'dato', neg: false, fila: 0, col: 0, grupo: 'a' },
        { id: 'op0', txt: '+', rol: 'op', neg: false, fila: 0, col: 1, grupo: 'op' },
        { id: 'b0', txt: String(b), rol: 'dato', neg: false, fila: 0, col: 2, grupo: 'b' },
      ],
      hueco: null,
    },
    {
      clave: 'suma.decena.prestar',
      datos: { a, b, falta, aRed, bComp },
      fichas: [
        { id: 'a0', txt: String(a), rol: 'dato', neg: false, fila: 0, col: 0, grupo: 'a' },
        { id: 'f_mas', txt: `+${falta}`, rol: 'apoyo', neg: false, de: ['b0'], fila: 0, col: 1, grupo: 'tr' },
        { id: 'op1', txt: '+', rol: 'op', neg: false, fila: 0, col: 2, grupo: 'op' },
        { id: 'b0', txt: String(b), rol: 'dato', neg: false, fila: 0, col: 3, grupo: 'b' },
        { id: 'f_menos', txt: `−${falta}`, rol: 'apoyo', neg: false, de: ['b0'], fila: 0, col: 4, grupo: 'tr' },
      ],
      hueco: null,
    },
    {
      clave: 'suma.decena.ajustado',
      pregunta: 'suma.decena.ajustado.pregunta',
      datos: { a, aRed, bComp, b, falta },
      fichas: [
        { id: 'a1', txt: String(aRed), rol: 'apoyo', neg: false, de: ['a0', 'f_mas'], fila: 0, col: 0, grupo: 'a' },
        { id: 'op2', txt: '+', rol: 'op', neg: false, fila: 0, col: 1, grupo: 'op' },
        { id: 'b1', txt: String(bComp), rol: 'dato', neg: false, de: ['b0', 'f_menos'], fila: 0, col: 2, grupo: 'b' },
      ],
      hueco: 'b1',
    },
    pasoFinal(cuenta.respuesta, ['a1', 'b1']),
  ];
}

// ---------------------------------------------------------------------------
// Técnica 3: suma.izquierda (sumar desde la izquierda reteniendo un acumulado)
// Nivel 1: 2+2 cifras
// Nivel 2: 3+2 cifras
// Nivel 3: 3+3 cifras
// Nivel 4: 4+4 cifras
// ---------------------------------------------------------------------------

function generarIzquierda(rng, nivel, escalon = 1) {
  if (nivel === 0) {
    const esc = Math.max(1, Math.min(3, escalon));
    const u1 = rng.entero(1, 8);
    const u2 = rng.entero(1, 9 - u1);
    let a, b;
    if (esc === 1) {
      // 2+2 cifras sin acarreo, decenas bajas: 23 + 14
      const d1 = rng.entero(1, 3);
      const d2 = rng.entero(1, 3);
      a = d1 * 10 + u1;
      b = d2 * 10 + u2;
    } else if (esc === 2) {
      // 2+2 cifras sin acarreo, decenas medias/altas: 46 + 32
      const d1 = rng.entero(4, 7);
      const d2 = rng.entero(1, 9 - d1);
      a = d1 * 10 + u1;
      b = d2 * 10 + u2;
    } else {
      // 3+2 cifras sin acarreo: 123 + 14
      const c1 = rng.entero(1, 5);
      const d1 = rng.entero(1, 8);
      const d2 = rng.entero(1, 9 - d1);
      a = c1 * 100 + d1 * 10 + u1;
      b = d2 * 10 + u2;
    }
    return {
      datos: { a, b },
      texto: `${a} + ${b}`,
      respuesta: a + b,
      escalon: esc,
    };
  }

  const lv = Math.max(1, Math.min(4, nivel));
  const rangos = {
    1: [[12, 89], [12, 89]],
    2: [[125, 899], [15, 89]],
    3: [[125, 899], [125, 899]],
    4: [[1125, 8899], [1125, 8899]],
  };
  const [[minA, maxA], [minB, maxB]] = rangos[lv];
  let a = rng.entero(minA, maxA);
  let b = rng.entero(minB, maxB);
  // Evitar b con todas sus cifras menores a cero o demasiados ceros triviales
  if (b % 10 === 0) b += rng.entero(1, 9);
  return {
    datos: { a, b },
    texto: `${a} + ${b}`,
    respuesta: a + b,
  };
}

function pasosIzquierda(cuenta) {
  const { a, b } = cuenta.datos;
  const sB = String(b);
  const pasos = [
    {
      clave: 'suma.izquierda.inicio',
      datos: { a, b },
      fichas: [
        { id: 'acc0', txt: String(a), rol: 'dato', neg: false, fila: 0, col: 0, grupo: 'acc' },
        { id: 'op0', txt: '+', rol: 'op', neg: false, fila: 0, col: 1, grupo: 'op' },
        { id: 'rem0', txt: String(b), rol: 'dato', neg: false, fila: 0, col: 2, grupo: 'rem' },
      ],
      hueco: null,
    },
  ];

  let acumulado = a;
  let restante = b;
  let prevAccId = 'acc0';
  let prevRemId = 'rem0';
  let etapa = 0;

  for (let i = 0; i < sB.length; i++) {
    const digito = Number(sB[i]);
    const potencia = 10 ** (sB.length - 1 - i);
    const parte = digito * potencia;
    if (parte === 0) continue;

    etapa++;
    const nuevoAcc = acumulado + parte;
    const nuevoRem = restante - parte;
    const accId = `acc${etapa}`;
    const remId = `rem${etapa}`;

    if (nuevoRem > 0) {
      const pasoTramo = {
        clave: 'suma.izquierda.tramo',
        datos: { parte, acumAnterior: acumulado, acumulado: nuevoAcc, restante: nuevoRem },
        fichas: [
          { id: accId, txt: String(nuevoAcc), rol: 'apoyo', neg: false, de: [prevAccId, prevRemId], fila: 0, col: 0, grupo: 'acc' },
          { id: `op${etapa}`, txt: '+', rol: 'op', neg: false, fila: 0, col: 1, grupo: 'op' },
          { id: remId, txt: String(nuevoRem), rol: 'dato', neg: false, de: [prevRemId], fila: 0, col: 2, grupo: 'rem' },
        ],
        hueco: etapa === 1 ? accId : null,
      };
      if (etapa === 1) pasoTramo.pregunta = 'suma.izquierda.tramo.pregunta';
      pasos.push(pasoTramo);
      acumulado = nuevoAcc;
      restante = nuevoRem;
      prevAccId = accId;
      prevRemId = remId;
    } else {
      pasos.push(pasoFinal(nuevoAcc, [prevAccId, prevRemId]));
      acumulado = nuevoAcc;
      restante = 0;
    }
  }

  return pasos;
}

const puertaSuma = {
  id: 'suma',
  orden: 1,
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
      nombre: 'Suma',
      subtitulo: 'De izquierda a derecha y por decenas',
      trazo: 'derecha',
      tecnicas: {
        parejas: {
          nombre: 'Parejas del 10',
          regla: 'Busca primero las cifras que cierran una decena.',
        },
        decena: {
          nombre: 'Redondear a la decena',
          regla: 'Completa la decena y quita lo mismo del otro número.',
        },
        izquierda: {
          nombre: 'Sumar desde la izquierda',
          regla: 'Suma las cifras grandes primero y retén un solo número.',
        },
      },
      pasos: {
        'suma.parejas.inicio': "Busca dos números cuyas últimas cifras sumen 10.",
        'suma.parejas.juntar': "Junta {a} y {b} para que la suma termine en 0.",
        'suma.parejas.cerrar': "{a} + {b} = {sumaPar}.",
        'suma.parejas.cerrar.pregunta': "{a} + {b} = ?",
        'suma.parejas.resto': "Ahora suma {sumaPar} + {sumaResto}.",
        'suma.decena.inicio': "Lleva {a} a la siguiente decena.",
        'suma.decena.prestar': "Pasa {falta} de {b} a {a}.",
        'suma.decena.ajustado': "Ahora suma {aRed} + {bComp}.",
        'suma.decena.ajustado.pregunta': "{b} − {falta} = ?",
        'suma.izquierda.inicio': "Empieza con las cifras de la izquierda.",
        'suma.izquierda.tramo': "Al sumar {parte} llegas a {acumulado} y falta sumar {restante}.",
        'suma.izquierda.tramo.pregunta': "{acumAnterior} + {parte} = ?",
        'suma.final': "Resultado: {resultado}.",
      },
    },
    en: {
      nombre: 'Addition',
      subtitulo: 'Left to right and making tens',
      trazo: 'derecha',
      tecnicas: {
        parejas: {
          nombre: 'Pairs to 10',
          regla: 'Spot the digits that complete a ten first.',
        },
        decena: {
          nombre: 'Round to a ten',
          regla: 'Complete the ten and take the same amount from the other number.',
        },
        izquierda: {
          nombre: 'Add left to right',
          regla: 'Add the largest place values first and hold one running total.',
        },
      },
      pasos: {
        'suma.parejas.inicio': "Find two numbers whose last digits add up to 10.",
        'suma.parejas.juntar': "Pair {a} with {b} so their sum ends in 0.",
        'suma.parejas.cerrar': "{a} + {b} = {sumaPar}.",
        'suma.parejas.cerrar.pregunta': "{a} + {b} = ?",
        'suma.parejas.resto': "Now add {sumaPar} + {sumaResto}.",
        'suma.decena.inicio': "Round {a} up to the next ten.",
        'suma.decena.prestar': "Move {falta} from {b} to {a}.",
        'suma.decena.ajustado': "Now add {aRed} + {bComp}.",
        'suma.decena.ajustado.pregunta': "{b} − {falta} = ?",
        'suma.izquierda.inicio': "Start with the digits on the left.",
        'suma.izquierda.tramo': "Adding {parte} gives {acumulado}, with {restante} still to add.",
        'suma.izquierda.tramo.pregunta': "{acumAnterior} + {parte} = ?",
        'suma.final': "Result: {resultado}.",
      },
    },
  },
  tecnicas: [
    { id: 'parejas', generar: generarParejas, pasos: pasosParejas },
    { id: 'decena', generar: generarDecena, pasos: pasosDecena },
    { id: 'izquierda', generar: generarIzquierda, pasos: pasosIzquierda },
  ],
  primeraCuenta: {
    datos: { sumandos: [7, 3, 5], par: [0, 1] },
    texto: '7 + 3 + 5',
    respuesta: 15,
    escalon: 1,
  },
  escaleras: [
    // Ronda 1 (nivel 0): 1(3 sumandos) -> 2 -> 2 -> 3 cifras sin bajar total de dígitos
    [
      { tecnica: 'parejas', nivel: 0, escalon: 1 },
      { tecnica: 'parejas', nivel: 0, escalon: 2 },
      { tecnica: 'decena', nivel: 0, escalon: 2 },
      { tecnica: 'decena', nivel: 0, escalon: 2 },
      { tecnica: 'decena', nivel: 0, escalon: 3 },
      { tecnica: 'izquierda', nivel: 0, escalon: 1 },
      { tecnica: 'izquierda', nivel: 0, escalon: 2 },
      { tecnica: 'izquierda', nivel: 0, escalon: 3 },
    ],
    // Ronda 2: calentamiento parejas L2 (sin repetir L1), sube a 3 cifras con acarreo
    [
      { tecnica: 'parejas', nivel: 2, escalon: 1 },
      { tecnica: 'parejas', nivel: 2, escalon: 1 },
      { tecnica: 'decena', nivel: 1, escalon: 1 },
      { tecnica: 'decena', nivel: 2, escalon: 1 },
      { tecnica: 'izquierda', nivel: 1, escalon: 1 },
      { tecnica: 'izquierda', nivel: 1, escalon: 1 },
      { tecnica: 'izquierda', nivel: 2, escalon: 1 },
      { tecnica: 'izquierda', nivel: 2, escalon: 1 },
    ],
    // Ronda 3: abre en 2+2 cifras (decena L2), sube a parejas L3 (4 sumandos) y cierra en 3+3 cifras
    [
      { tecnica: 'decena', nivel: 2, escalon: 1 },
      { tecnica: 'decena', nivel: 2, escalon: 1 },
      { tecnica: 'parejas', nivel: 3, escalon: 1 },
      { tecnica: 'parejas', nivel: 3, escalon: 1 },
      { tecnica: 'decena', nivel: 3, escalon: 1 },
      { tecnica: 'izquierda', nivel: 2, escalon: 1 },
      { tecnica: 'izquierda', nivel: 3, escalon: 1 },
      { tecnica: 'izquierda', nivel: 3, escalon: 1 },
    ],
    // Ronda 4: abre en parejas L4 (5 sumandos), cierra en 4+4 cifras
    [
      { tecnica: 'parejas', nivel: 4, escalon: 1 },
      { tecnica: 'decena', nivel: 3, escalon: 1 },
      { tecnica: 'decena', nivel: 3, escalon: 1 },
      { tecnica: 'decena', nivel: 4, escalon: 1 },
      { tecnica: 'izquierda', nivel: 3, escalon: 1 },
      { tecnica: 'izquierda', nivel: 3, escalon: 1 },
      { tecnica: 'izquierda', nivel: 4, escalon: 1 },
      { tecnica: 'izquierda', nivel: 4, escalon: 1 },
    ],
    // Ronda 5: abre en 3+3 cifras (decena L4), cierra con 4+4 cifras sostenidas
    [
      { tecnica: 'decena', nivel: 4, escalon: 1 },
      { tecnica: 'decena', nivel: 4, escalon: 1 },
      { tecnica: 'decena', nivel: 4, escalon: 1 },
      { tecnica: 'izquierda', nivel: 3, escalon: 1 },
      { tecnica: 'izquierda', nivel: 4, escalon: 1 },
      { tecnica: 'izquierda', nivel: 4, escalon: 1 },
      { tecnica: 'izquierda', nivel: 4, escalon: 1 },
      { tecnica: 'izquierda', nivel: 4, escalon: 1 },
    ],
  ],
};

export default puertaSuma;
