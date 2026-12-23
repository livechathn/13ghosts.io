/**
 * Puerta 3: Multiplicación (cerca de base 100/1000, por 11, vertical y en cruz, complemento en unidades).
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
    clave: 'mult.final',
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

function textoDesvio(d) {
  return d < 0 ? `−${Math.abs(d)}` : `+${d}`;
}

// ---------------------------------------------------------------------------
// Técnica 1: multiplicacion.base (ambos cerca de 100 o 1000)
// Nivel 1: debajo de 100 (91..99)
// Nivel 2: encima de 100 (101..114, incluye casos con acarreo en derecha)
// Nivel 3: mixtos alrededor de 100 (uno debajo y otro encima -> signo contrario)
// Nivel 4: cerca de 1000 (debajo, encima y mixtos)
// ---------------------------------------------------------------------------

function generarBase(rng, nivel, escalon = 1) {
  if (nivel === 0) {
    const esc = Math.max(1, Math.min(3, escalon));
    const base = 100;
    const ceros = 2;
    let a, b;
    if (esc === 1) {
      a = rng.entero(97, 99);
      b = rng.entero(97, 99);
    } else if (esc === 2) {
      a = rng.entero(95, 99);
      b = rng.entero(95, 99);
    } else {
      a = rng.entero(101, 105);
      b = rng.entero(101, 105);
    }
    return {
      datos: { a, b, base, ceros, da: a - base, db: b - base },
      texto: `${a} × ${b}`,
      respuesta: a * b,
      escalon: esc,
    };
  }

  const lv = Math.max(1, Math.min(4, nivel));
  let base, ceros, a, b;

  if (lv === 1) {
    base = 100;
    ceros = 2;
    a = rng.entero(91, 99);
    b = rng.entero(91, 99);
  } else if (lv === 2) {
    base = 100;
    ceros = 2;
    // Mezcla casos sin acarreo (101..109) y con acarreo (110..115)
    if (rng.siguiente() < 0.4) {
      a = rng.entero(110, 115);
      b = rng.entero(110, 115);
    } else {
      a = rng.entero(101, 112);
      b = rng.entero(101, 109);
    }
  } else if (lv === 3) {
    base = 100;
    ceros = 2;
    a = rng.entero(89, 99);
    b = rng.entero(101, 112);
    if (rng.siguiente() < 0.5) [a, b] = [b, a];
  } else {
    base = 1000;
    ceros = 3;
    const tipo = rng.entero(0, 2);
    if (tipo === 0) {
      a = rng.entero(985, 999);
      b = rng.entero(985, 999);
    } else if (tipo === 1) {
      a = rng.entero(1001, 1015);
      b = rng.entero(1001, 1015);
    } else {
      a = rng.entero(988, 999);
      b = rng.entero(1001, 1012);
      if (rng.siguiente() < 0.5) [a, b] = [b, a];
    }
  }

  return {
    datos: { a, b, base, ceros, da: a - base, db: b - base },
    texto: `${a} × ${b}`,
    respuesta: a * b,
  };
}

function pasosBase(cuenta) {
  const { a, b, base, ceros, da, db } = cuenta.datos;
  const izq = a + db;
  const der = da * db;

  const fichas0 = [
    { id: 'a0', txt: String(a), rol: 'dato', neg: false, fila: 0, col: 0, grupo: 'a' },
    { id: 'op0', txt: '×', rol: 'op', neg: false, fila: 0, col: 1, grupo: 'op' },
    { id: 'b0', txt: String(b), rol: 'dato', neg: false, fila: 0, col: 2, grupo: 'b' },
  ];

  const fichas1 = [
    { id: 'da', txt: String(Math.abs(da)), rol: 'apoyo', neg: da < 0, de: ['a0'], fila: 0, col: 0, grupo: 'da' },
    { id: 'sep1', txt: '|', rol: 'op', neg: false, de: ['op0'], fila: 0, col: 1, grupo: 'op' },
    { id: 'db', txt: String(Math.abs(db)), rol: 'apoyo', neg: db < 0, de: ['b0'], fila: 0, col: 2, grupo: 'db' },
  ];

  const derNeg = der < 0;
  const derTxt = derNeg
    ? String(Math.abs(der)).padStart(ceros, '0')
    : (der >= base ? String(der) : String(der).padStart(ceros, '0'));

  const fichas2 = [
    { id: 'izq2', txt: String(izq), rol: 'resultado', neg: false, de: ['da', 'db'], fila: 0, col: 0, grupo: 'izq' },
    { id: 'sep2', txt: '|', rol: 'op', neg: false, de: ['sep1'], fila: 0, col: 1, grupo: 'op' },
    { id: 'der2', txt: derTxt, rol: 'apoyo', neg: derNeg, de: ['da', 'db'], fila: 0, col: 2, grupo: 'der' },
  ];

  const pasos = [
    {
      clave: 'mult.base.inicio',
      datos: { a, b, base },
      fichas: fichas0,
      hueco: null,
    },
    {
      clave: 'mult.base.desvios',
      datos: { base, daTxt: textoDesvio(da), dbTxt: textoDesvio(db) },
      fichas: fichas1,
      hueco: null,
    },
    {
      clave: 'mult.base.partes',
      pregunta: db < 0 ? 'mult.base.partes.preguntaResta' : 'mult.base.partes.preguntaSuma',
      datos: { a, absDb: Math.abs(db), izq, derTxt, ceros },
      fichas: fichas2,
      hueco: 'izq2',
    },
  ];

  let ultimosIds = ['izq2', 'der2'];

  // Paso propio de acarreo o de signo contrario cuando corresponda
  if (der >= base) {
    const acarreo = Math.floor(der / base);
    const izqAj = izq + acarreo;
    const derAj = String(der % base).padStart(ceros, '0');
    const fichas3 = [
      { id: 'izq3', txt: String(izqAj), rol: 'resultado', neg: false, de: ['izq2', 'der2'], fila: 0, col: 0, grupo: 'izq' },
      { id: 'sep3', txt: '|', rol: 'op', neg: false, de: ['sep2'], fila: 0, col: 1, grupo: 'op' },
      { id: 'der3', txt: derAj, rol: 'resultado', neg: false, de: ['der2'], fila: 0, col: 2, grupo: 'der' },
    ];
    pasos.push({
      clave: 'mult.base.acarreo',
      datos: { acarreo, ceros, izqAj, derAj },
      fichas: fichas3,
      hueco: null,
    });
    ultimosIds = ['izq3', 'der3'];
  } else if (der < 0) {
    const prestamo = Math.ceil(Math.abs(der) / base);
    const izqAj = izq - prestamo;
    const derAj = String(prestamo * base + der).padStart(ceros, '0');
    const fichas3 = [
      { id: 'izq3', txt: String(izqAj), rol: 'resultado', neg: false, de: ['izq2', 'der2'], fila: 0, col: 0, grupo: 'izq' },
      { id: 'sep3', txt: '|', rol: 'op', neg: false, de: ['sep2'], fila: 0, col: 1, grupo: 'op' },
      { id: 'der3', txt: derAj, rol: 'resultado', neg: false, de: ['der2'], fila: 0, col: 2, grupo: 'der' },
    ];
    pasos.push({
      clave: 'mult.base.signo',
      datos: { prestamo, base, absDer: Math.abs(der), izqAj, derAj },
      fichas: fichas3,
      hueco: null,
    });
    ultimosIds = ['izq3', 'der3'];
  }

  pasos.push(pasoFinal(cuenta.respuesta, ultimosIds));
  return pasos;
}

// ---------------------------------------------------------------------------
// Técnica 2: multiplicacion.once (por 11 sumando vecinos)
// Nivel 1: 2 cifras sin acarreo
// Nivel 2: 2 cifras con acarreo
// Nivel 3: 3 cifras
// Nivel 4: 4 cifras
// ---------------------------------------------------------------------------

function generarOnce(rng, nivel, escalon = 1) {
  if (nivel === 0) {
    const esc = Math.max(1, Math.min(3, escalon));
    let n;
    if (esc === 1) {
      const d0 = rng.entero(1, 3);
      const d1 = rng.entero(1, 3);
      n = d0 * 10 + d1;
    } else if (esc === 2) {
      const pares = [];
      for (let d0 = 1; d0 <= 5; d0++) {
        for (let d1 = 1; d1 <= 5; d1++) {
          if (d0 + d1 <= 9 && (d0 >= 4 || d1 >= 4)) pares.push(d0 * 10 + d1);
        }
      }
      n = rng.elegir(pares);
    } else {
      const d0 = rng.entero(1, 4);
      const d1 = rng.entero(1, 4);
      const d2 = rng.entero(1, 4);
      n = d0 * 100 + d1 * 10 + d2;
    }
    return {
      datos: { n, digitos: String(n).split('').map(Number) },
      texto: `${n} × 11`,
      respuesta: n * 11,
      escalon: esc,
    };
  }

  const lv = Math.max(1, Math.min(4, nivel));
  let n;

  if (lv === 1) {
    const d0 = rng.entero(1, 8);
    const d1 = rng.entero(1, 9 - d0);
    n = d0 * 10 + d1;
  } else if (lv === 2) {
    const d0 = rng.entero(2, 9);
    const d1 = rng.entero(10 - d0, 9);
    n = d0 * 10 + d1;
  } else if (lv === 3) {
    n = rng.entero(112, 989);
  } else {
    n = rng.entero(1123, 9876);
  }

  return {
    datos: { n, digitos: String(n).split('').map(Number) },
    texto: `${n} × 11`,
    respuesta: n * 11,
  };
}

function pasosAcarreo(columnas, idBase, prefijoId, deOpId) {
  const arr = columnas.slice();
  const etapas = [];
  let prevIds = columnas.map((_, i) => `${idBase}${i}`);
  let prevOp = deOpId;

  for (let j = arr.length - 1; j >= 1; j--) {
    if (arr[j] >= 10) {
      const orig = arr[j];
      const sube = Math.floor(orig / 10);
      const queda = orig % 10;
      arr[j] = queda;
      arr[j - 1] += sube;

      const stepTag = `${prefijoId}${etapas.length}`;
      const fichas = [];
      const nextIds = [];
      const nextOp = `${stepTag}_op`;
      for (let i = 0; i < arr.length; i++) {
        if (i > 0) {
          fichas.push({
            id: `${nextOp}_${i}`,
            txt: '|',
            rol: 'op',
            neg: false,
            de: [prevOp],
            fila: 0,
            col: i * 2 - 1,
            grupo: 'op',
          });
        }
        const fid = `${stepTag}_${i}`;
        const de = i === j - 1 ? [prevIds[j - 1], prevIds[j]] : [prevIds[i]];
        fichas.push({
          id: fid,
          txt: String(arr[i]),
          rol: i === j - 1 || i === j ? 'resultado' : 'apoyo',
          neg: false,
          de,
          fila: 0,
          col: i * 2,
          grupo: `c${i}`,
        });
        nextIds.push(fid);
      }
      etapas.push({ sube, orig, queda, fichas, ids: nextIds });
      prevIds = nextIds;
      prevOp = `${nextOp}_1`;
    }
  }
  return { etapas, ultimosIds: prevIds };
}

function pasosOnce(cuenta) {
  const { n, digitos } = cuenta.datos;
  const k = digitos.length;

  const fichas0 = [
    ...digitos.map((d, i) => ({ id: `d${i}`, txt: String(d), rol: 'dato', neg: false, fila: 0, col: i, grupo: 'n' })),
    { id: 'op0', txt: '×', rol: 'op', neg: false, fila: 0, col: k, grupo: 'op' },
    { id: 'once0', txt: '11', rol: 'dato', neg: false, fila: 0, col: k + 1, grupo: 'b' },
  ];

  // Sumas de vecinos: [d0, d0+d1, ..., d_{k-2}+d_{k-1}, d_{k-1}]
  const parciales = [];
  parciales.push({ val: digitos[0], de: ['d0'] });
  for (let i = 0; i < k - 1; i++) {
    parciales.push({ val: digitos[i] + digitos[i + 1], de: [`d${i}`, `d${i + 1}`] });
  }
  parciales.push({ val: digitos[k - 1], de: [`d${k - 1}`] });

  const fichas1 = [];
  parciales.forEach((p, i) => {
    if (i > 0) {
      fichas1.push({ id: `s1_${i}`, txt: '|', rol: 'op', neg: false, de: ['op0'], fila: 0, col: i * 2 - 1, grupo: 'op' });
    }
    fichas1.push({
      id: `p${i}`,
      txt: String(p.val),
      rol: i === 1 ? 'resultado' : 'apoyo',
      neg: false,
      de: p.de,
      fila: 0,
      col: i * 2,
      grupo: `p${i}`,
    });
  });

  const pasos = [
    { clave: 'mult.once.inicio', datos: { n }, fichas: fichas0, hueco: null },
    {
      clave: 'mult.once.vecinos',
      pregunta: 'mult.once.vecinos.pregunta',
      datos: { a: digitos[0], b: digitos[1] },
      fichas: fichas1,
      hueco: 'p1',
    },
  ];

  const { etapas, ultimosIds } = pasosAcarreo(
    parciales.map((p) => p.val),
    'p',
    'ac',
    's1_1',
  );

  for (const et of etapas) {
    pasos.push({
      clave: 'mult.once.acarreoPaso',
      datos: { sube: et.sube, orig: et.orig, queda: et.queda },
      fichas: et.fichas,
      hueco: null,
    });
  }

  pasos.push(pasoFinal(cuenta.respuesta, ultimosIds));
  return pasos;
}

// ---------------------------------------------------------------------------
// Técnica 3: multiplicacion.cruzada (vertical y en cruz, 2×2 y 3×2)
// Nivel 1: 2×2 cifras pequeñas (12..34 × 12..34)
// Nivel 2: 2×2 general (12..89 × 12..89)
// Nivel 3: 3×2 moderado (112..459 × 12..49)
// Nivel 4: 3×2 general (123..899 × 12..89)
// ---------------------------------------------------------------------------

function generarCruzada(rng, nivel, escalon = 1) {
  if (nivel === 0) {
    const esc = Math.max(1, Math.min(3, escalon));
    let a, b;
    if (esc === 1) {
      a = rng.entero(1, 2) * 10 + rng.entero(1, 2);
      b = rng.entero(1, 2) * 10 + rng.entero(1, 2);
    } else if (esc === 2) {
      const validos = [];
      for (let a1 = 1; a1 <= 3; a1++) {
        for (let a0 = 1; a0 <= 3; a0++) {
          for (let b1 = 1; b1 <= 3; b1++) {
            for (let b0 = 1; b0 <= 3; b0++) {
              if (a1 * b0 + a0 * b1 <= 9 && (a1 === 3 || a0 === 3 || b1 === 3 || b0 === 3)) {
                validos.push([a1 * 10 + a0, b1 * 10 + b0]);
              }
            }
          }
        }
      }
      [a, b] = rng.elegir(validos);
    } else {
      const validos = [];
      for (let a1 = 1; a1 <= 4; a1++) {
        for (let a0 = 1; a0 <= 4; a0++) {
          for (let b1 = 1; b1 <= 3; b1++) {
            for (let b0 = 1; b0 <= 3; b0++) {
              if (a0 * b0 <= 9 && a1 * b0 + a0 * b1 <= 12) {
                validos.push([a1 * 10 + a0, b1 * 10 + b0]);
              }
            }
          }
        }
      }
      [a, b] = rng.elegir(validos);
    }
    return {
      datos: { a, b },
      texto: `${a} × ${b}`,
      respuesta: a * b,
      escalon: esc,
    };
  }

  const lv = Math.max(1, Math.min(4, nivel));
  let a, b;

  if (lv === 1) {
    a = rng.entero(1, 3) * 10 + rng.entero(1, 4);
    b = rng.entero(1, 3) * 10 + rng.entero(1, 4);
  } else if (lv === 2) {
    a = rng.entero(12, 89);
    b = rng.entero(12, 89);
  } else if (lv === 3) {
    a = rng.entero(112, 459);
    b = rng.entero(12, 49);
  } else {
    a = rng.entero(123, 899);
    b = rng.entero(12, 89);
  }

  return {
    datos: { a, b },
    texto: `${a} × ${b}`,
    respuesta: a * b,
  };
}

function pasosCruzada(cuenta) {
  const { a, b } = cuenta.datos;
  const da = String(a).split('').map(Number); // 2 o 3 cifras
  const db = String(b).split('').map(Number); // 2 cifras

  const fichas0 = [
    ...da.map((d, i) => ({ id: `a${i}`, txt: String(d), rol: 'dato', neg: false, fila: 0, col: i, grupo: 'a' })),
    { id: 'op0', txt: '×', rol: 'op', neg: false, fila: 0, col: da.length, grupo: 'op' },
    ...db.map((d, i) => ({ id: `b${i}`, txt: String(d), rol: 'dato', neg: false, fila: 0, col: da.length + 1 + i, grupo: 'b' })),
  ];

  // Columnas de izquierda a derecha
  let cols;
  let pregDatos;
  let huecoIdx;
  if (da.length === 2) {
    // (a0, a1) × (b0, b1) -> [a0*b0, a0*b1 + a1*b0, a1*b1]
    cols = [
      { val: da[0] * db[0], de: ['a0', 'b0'] },
      { val: da[0] * db[1] + da[1] * db[0], de: ['a0', 'b1', 'a1', 'b0'] },
      { val: da[1] * db[1], de: ['a1', 'b1'] },
    ];
    huecoIdx = 1;
    pregDatos = { x1: da[0], y1: db[1], x2: da[1], y2: db[0] };
  } else {
    // (a0, a1, a2) × (b0, b1) -> [a0*b0, a0*b1 + a1*b0, a1*b1 + a2*b0, a2*b1]
    cols = [
      { val: da[0] * db[0], de: ['a0', 'b0'] },
      { val: da[0] * db[1] + da[1] * db[0], de: ['a0', 'b1', 'a1', 'b0'] },
      { val: da[1] * db[1] + da[2] * db[0], de: ['a1', 'b1', 'a2', 'b0'] },
      { val: da[2] * db[1], de: ['a2', 'b1'] },
    ];
    huecoIdx = 1;
    pregDatos = { x1: da[0], y1: db[1], x2: da[1], y2: db[0] };
  }

  const fichas1 = [];
  cols.forEach((c, i) => {
    if (i > 0) {
      fichas1.push({ id: `s${i}`, txt: '|', rol: 'op', neg: false, de: ['op0'], fila: 0, col: i * 2 - 1, grupo: 'op' });
    }
    fichas1.push({
      id: `k${i}`,
      txt: String(c.val),
      rol: i === huecoIdx ? 'resultado' : 'apoyo',
      neg: false,
      de: c.de,
      fila: 0,
      col: i * 2,
      grupo: `k${i}`,
    });
  });

  const pasos = [
    { clave: 'mult.cruzada.inicio', datos: { a, b }, fichas: fichas0, hueco: null },
    {
      clave: 'mult.cruzada.columnas',
      pregunta: 'mult.cruzada.columnas.pregunta',
      datos: pregDatos,
      fichas: fichas1,
      hueco: `k${huecoIdx}`,
    },
  ];

  const { etapas, ultimosIds } = pasosAcarreo(
    cols.map((c) => c.val),
    'k',
    'ac',
    's1',
  );

  for (const et of etapas) {
    pasos.push({
      clave: 'mult.cruzada.acarreoPaso',
      datos: { sube: et.sube, orig: et.orig, queda: et.queda },
      fichas: et.fichas,
      hueco: null,
    });
  }

  pasos.push(pasoFinal(cuenta.respuesta, ultimosIds));
  return pasos;
}

// ---------------------------------------------------------------------------
// Técnica 4: multiplicacion.complemento (mismas decenas y unidades suman 10)
// Nivel 1: prefijo 1..4 (2 cifras)
// Nivel 2: prefijo 5..9 (2 cifras)
// Nivel 3: prefijo 10..15 (3 cifras)
// Nivel 4: prefijo 16..29 (3 cifras, manejable de cabeza)
// ---------------------------------------------------------------------------

function generarComplemento(rng, nivel, escalon = 1) {
  if (nivel === 0) {
    const esc = Math.max(1, Math.min(3, escalon));
    let pref;
    if (esc === 1) pref = 1;
    else if (esc === 2) pref = rng.entero(2, 3);
    else pref = rng.entero(4, 6);
    const uA = rng.entero(1, 9);
    const uB = 10 - uA;
    const a = pref * 10 + uA;
    const b = pref * 10 + uB;
    return {
      datos: { a, b, pref, uA, uB, izq: pref * (pref + 1), der: uA * uB },
      texto: `${a} × ${b}`,
      respuesta: a * b,
      escalon: esc,
    };
  }

  const lv = Math.max(1, Math.min(4, nivel));
  let pref;
  if (lv === 1) pref = rng.entero(1, 4);
  else if (lv === 2) pref = rng.entero(5, 9);
  else if (lv === 3) pref = rng.entero(10, 15);
  else pref = rng.entero(16, 29);

  const uA = rng.entero(1, 9);
  const uB = 10 - uA;
  const a = pref * 10 + uA;
  const b = pref * 10 + uB;

  return {
    datos: { a, b, pref, uA, uB, izq: pref * (pref + 1), der: uA * uB },
    texto: `${a} × ${b}`,
    respuesta: a * b,
  };
}

function pasosComplemento(cuenta) {
  const { a, b, pref, uA, uB, izq, der } = cuenta.datos;
  const derStr = String(der).padStart(2, '0');

  const fichas0 = [
    { id: 'a0', txt: String(a), rol: 'dato', neg: false, fila: 0, col: 0, grupo: 'a' },
    { id: 'op0', txt: '×', rol: 'op', neg: false, fila: 0, col: 1, grupo: 'op' },
    { id: 'b0', txt: String(b), rol: 'dato', neg: false, fila: 0, col: 2, grupo: 'b' },
  ];

  const fichas1 = [
    { id: 'p1', txt: `${pref}×${pref + 1}`, rol: 'apoyo', neg: false, de: ['a0', 'b0'], fila: 0, col: 0, grupo: 'p1' },
    { id: 'sep1', txt: '|', rol: 'op', neg: false, de: ['op0'], fila: 0, col: 1, grupo: 'op' },
    { id: 'u1', txt: `${uA}×${uB}`, rol: 'apoyo', neg: false, de: ['a0', 'b0'], fila: 0, col: 2, grupo: 'u1' },
  ];

  const fichas2 = [
    { id: 'izq2', txt: String(izq), rol: 'resultado', neg: false, de: ['p1'], fila: 0, col: 0, grupo: 'izq' },
    { id: 'sep2', txt: '|', rol: 'op', neg: false, de: ['sep1'], fila: 0, col: 1, grupo: 'op' },
    { id: 'der2', txt: derStr, rol: 'resultado', neg: false, de: ['u1'], fila: 0, col: 2, grupo: 'der' },
  ];

  return [
    { clave: 'mult.comp.inicio', datos: { a, b }, fichas: fichas0, hueco: null },
    { clave: 'mult.comp.regla', datos: { pref, sig: pref + 1, uA, uB }, fichas: fichas1, hueco: null },
    {
      clave: 'mult.comp.partes',
      pregunta: 'mult.comp.partes.pregunta',
      datos: { pref, sig: pref + 1, derStr },
      fichas: fichas2,
      hueco: 'izq2',
    },
    pasoFinal(cuenta.respuesta, ['izq2', 'der2']),
  ];
}

const puertaMultiplicacion = {
  id: 'multiplicacion',
  orden: 3,
  estado: 'abierta',
  factorTiempo: 1.2,
  entrada: {
    tipo: 'entero',
    leer: leerEntero,
    formato: formatoEntero,
    igual: igualEntero,
    teclas: ['7', '8', '9', '4', '5', '6', '1', '2', '3', '⌫', '0', '↵'],
  },
  textos: {
    es: {
      nombre: 'Multiplicación',
      subtitulo: 'Base, por 11, en cruz y complemento',
      trazo: 'diagonal',
      tecnicas: {
        base: {
          nombre: 'Cerca de la base',
          regla: 'Toma desvíos a la base: suma en cruz a la izquierda y multiplica desvíos a la derecha.',
        },
        once: {
          nombre: 'Por 11',
          regla: 'Conserva los extremos y suma cada pareja de cifras vecinas.',
        },
        cruzada: {
          nombre: 'Vertical y en cruz',
          regla: 'Multiplica columnas en vertical y en cruz, luego pasa los acarreos.',
        },
        complemento: {
          nombre: 'Misma decena, unidades suman 10',
          regla: 'Multiplica el prefijo por el siguiente y pega el producto de las unidades.',
        },
      },
      pasos: {
        'mult.base.inicio': "Compara {a} y {b} con {base}.",
        'mult.base.desvios': "Desde {base}, los cambios son {daTxt} y {dbTxt}.",
        'mult.base.partes': "Suma en cruz y multiplica los cambios para las {ceros} cifras finales.",
        'mult.base.partes.preguntaSuma': "{a} + {absDb} = ?",
        'mult.base.partes.preguntaResta': "{a} − {absDb} = ?",
        'mult.base.acarreo': "Pasa {acarreo} a la izquierda y deja {ceros} cifras a la derecha.",
        'mult.base.signo': "Quita {prestamo} a la izquierda y calcula {prestamo} × {base} − {absDer} a la derecha.",
        'mult.once.inicio': "Para multiplicar {n} por 11, mira las cifras vecinas.",
        'mult.once.vecinos': "Deja los extremos y suma cada pareja de cifras vecinas.",
        'mult.once.vecinos.pregunta': "{a} + {b} = ?",
        'mult.once.acarreoPaso': "De {orig}, deja {queda} y pasa {sube} a la izquierda.",
        'mult.cruzada.inicio': "Pon {a} y {b} uno debajo del otro.",
        'mult.cruzada.columnas': "Multiplica en cruz y suma los productos de cada columna.",
        'mult.cruzada.columnas.pregunta': "{x1}×{y1} + {x2}×{y2} = ?",
        'mult.cruzada.acarreoPaso': "De {orig}, deja {queda} y pasa {sube} a la izquierda.",
        'mult.comp.inicio': "Las cifras de la izquierda son iguales y las últimas suman 10.",
        'mult.comp.regla': "Haz {pref} × {sig} para la izquierda y {uA} × {uB} para la derecha.",
        'mult.comp.partes': "Pon {derStr} como las dos últimas cifras.",
        'mult.comp.partes.pregunta': "{pref} × {sig} = ?",
        'mult.final': "Resultado: {resultado}.",
      },
    },
    en: {
      nombre: 'Multiplication',
      subtitulo: 'Base, by 11, crosswise and complement',
      trazo: 'diagonal',
      tecnicas: {
        base: {
          nombre: 'Near the base',
          regla: 'Use deviations from the base: cross-add on the left and multiply deviations on the right.',
        },
        once: {
          nombre: 'By 11',
          regla: 'Keep the outer digits and add each pair of adjacent digits.',
        },
        cruzada: {
          nombre: 'Vertically and crosswise',
          regla: 'Compute each vertical and cross column, then carry left.',
        },
        complemento: {
          nombre: 'Same prefix, units sum to 10',
          regla: 'Multiply the prefix by the next integer and append the product of units.',
        },
      },
      pasos: {
        'mult.base.inicio': "Compare {a} and {b} with {base}.",
        'mult.base.desvios': "From {base}, the two changes are {daTxt} and {dbTxt}.",
        'mult.base.partes': "Add across and multiply the changes for the last {ceros} digits.",
        'mult.base.partes.preguntaSuma': "{a} + {absDb} = ?",
        'mult.base.partes.preguntaResta': "{a} − {absDb} = ?",
        'mult.base.acarreo': "Carry {acarreo} left and keep {ceros} digits on the right.",
        'mult.base.signo': "Take {prestamo} off the left and use {prestamo} × {base} − {absDer} on the right.",
        'mult.once.inicio': "To multiply {n} by 11, look at its neighboring digits.",
        'mult.once.vecinos': "Keep the outer digits and add each pair of neighbors.",
        'mult.once.vecinos.pregunta': "{a} + {b} = ?",
        'mult.once.acarreoPaso': "From {orig}, keep {queda} and carry {sube} to the left.",
        'mult.cruzada.inicio': "Line up {a} and {b}, one above the other.",
        'mult.cruzada.columnas': "Multiply diagonally and add the products in each column.",
        'mult.cruzada.columnas.pregunta': "{x1}×{y1} + {x2}×{y2} = ?",
        'mult.cruzada.acarreoPaso': "From {orig}, keep {queda} and carry {sube} to the left.",
        'mult.comp.inicio': "The left parts match and the last digits add up to 10.",
        'mult.comp.regla': "Use {pref} × {sig} on the left and {uA} × {uB} on the right.",
        'mult.comp.partes': "Put {derStr} at the end.",
        'mult.comp.partes.pregunta': "{pref} × {sig} = ?",
        'mult.final': "Result: {resultado}.",
      },
    },
  },
  tecnicas: [
    { id: 'base', generar: generarBase, pasos: pasosBase },
    { id: 'once', generar: generarOnce, pasos: pasosOnce },
    { id: 'cruzada', generar: generarCruzada, pasos: pasosCruzada },
    { id: 'complemento', generar: generarComplemento, pasos: pasosComplemento },
  ],
  escaleras: [
    // Ronda 1 (nivel 0): 2 -> 3 cifras
    [
      { tecnica: 'once', nivel: 0, escalon: 1 },
      { tecnica: 'once', nivel: 0, escalon: 2 },
      { tecnica: 'cruzada', nivel: 0, escalon: 1 },
      { tecnica: 'cruzada', nivel: 0, escalon: 2 },
      { tecnica: 'complemento', nivel: 0, escalon: 1 },
      { tecnica: 'complemento', nivel: 0, escalon: 2 },
      { tecnica: 'base', nivel: 0, escalon: 1 },
      { tecnica: 'base', nivel: 0, escalon: 3 },
    ],
    // Ronda 2: 2 -> 3 cifras con acarreo
    [
      { tecnica: 'once', nivel: 1, escalon: 1 },
      { tecnica: 'once', nivel: 2, escalon: 1 },
      { tecnica: 'cruzada', nivel: 1, escalon: 1 },
      { tecnica: 'complemento', nivel: 1, escalon: 1 },
      { tecnica: 'base', nivel: 1, escalon: 1 },
      { tecnica: 'complemento', nivel: 2, escalon: 1 },
      { tecnica: 'once', nivel: 3, escalon: 1 },
      { tecnica: 'base', nivel: 2, escalon: 1 },
    ],
    // Ronda 3: 2 cifras con acarreo -> 3 cifras
    [
      { tecnica: 'once', nivel: 2, escalon: 1 },
      { tecnica: 'cruzada', nivel: 2, escalon: 1 },
      { tecnica: 'complemento', nivel: 2, escalon: 1 },
      { tecnica: 'once', nivel: 3, escalon: 1 },
      { tecnica: 'base', nivel: 3, escalon: 1 },
      { tecnica: 'cruzada', nivel: 3, escalon: 1 },
      { tecnica: 'base', nivel: 2, escalon: 1 },
      { tecnica: 'complemento', nivel: 3, escalon: 1 },
    ],
    // Ronda 4: 3 -> 4 cifras
    [
      { tecnica: 'once', nivel: 3, escalon: 1 },
      { tecnica: 'base', nivel: 3, escalon: 1 },
      { tecnica: 'cruzada', nivel: 3, escalon: 1 },
      { tecnica: 'cruzada', nivel: 4, escalon: 1 },
      { tecnica: 'base', nivel: 2, escalon: 1 },
      { tecnica: 'complemento', nivel: 3, escalon: 1 },
      { tecnica: 'once', nivel: 4, escalon: 1 },
      { tecnica: 'base', nivel: 4, escalon: 1 },
    ],
    // Ronda 5: 3 -> 4 cifras sostenidas
    [
      { tecnica: 'base', nivel: 3, escalon: 1 },
      { tecnica: 'cruzada', nivel: 4, escalon: 1 },
      { tecnica: 'complemento', nivel: 4, escalon: 1 },
      { tecnica: 'complemento', nivel: 4, escalon: 1 },
      { tecnica: 'once', nivel: 4, escalon: 1 },
      { tecnica: 'once', nivel: 4, escalon: 1 },
      { tecnica: 'base', nivel: 4, escalon: 1 },
      { tecnica: 'base', nivel: 4, escalon: 1 },
    ],
  ],
};

export default puertaMultiplicacion;
