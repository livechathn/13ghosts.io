/**
 * Puerta 4: División: todos de 9 (entre 9 por sumas acumuladas y entre 99/98/89/... con complemento).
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

function pasoFinalCociente(q, r, deQ, deR) {
  return {
    clave: 'div9.final',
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
// Técnica 1: division-nueves.nueve (división entre 9 por sumas acumuladas)
// Nivel 1: 3 cifras ÷ 9 sin ajuste de resto (suma de cifras < 9)
// Nivel 2: 3 cifras ÷ 9 con ajuste de resto (suma >= 9)
// Nivel 3: 4 cifras ÷ 9
// Nivel 4: 5 cifras ÷ 9 (manejable de cabeza)
// ---------------------------------------------------------------------------

function generarNueve(rng, nivel, escalon = 1) {
  if (nivel === 0) {
    const esc = Math.max(1, Math.min(3, escalon));
    let dividendo;
    if (esc === 1) {
      // 2 cifras exactas entre 9 (r === 0): 18, 27, ..., 81
      dividendo = rng.entero(2, 9) * 9;
    } else if (esc === 2) {
      // 2 cifras con suma de cifras <= 8 (sin ajuste): 21 ÷ 9, 30 ÷ 9
      const d0 = rng.entero(1, 8);
      const d1 = rng.entero(0, 8 - d0);
      dividendo = d0 * 10 + d1;
    } else {
      // 3 cifras con suma de cifras <= 8 (sin ajuste): 123 ÷ 9, 210 ÷ 9
      const d0 = rng.entero(1, 4);
      const d1 = rng.entero(0, 7 - d0);
      const d2 = rng.entero(0, 8 - d0 - d1);
      dividendo = d0 * 100 + d1 * 10 + d2;
    }
    return {
      datos: { dividendo, divisor: 9 },
      texto: `${dividendo} ÷ 9`,
      respuesta: { q: Math.floor(dividendo / 9), r: dividendo % 9 },
      escalon: esc,
    };
  }

  const lv = Math.max(1, Math.min(4, nivel));
  let dividendo;

  if (lv === 1) {
    // 3 cifras cuya suma total es <= 8 (sin acarreo ni ajuste)
    const d0 = rng.entero(1, 5);
    const d1 = rng.entero(0, 7 - d0);
    const d2 = rng.entero(0, 8 - d0 - d1);
    dividendo = d0 * 100 + d1 * 10 + d2;
  } else if (lv === 2) {
    // 3 cifras con suma >= 9 para practicar ajuste del resto
    dividendo = rng.entero(145, 899);
    while (String(dividendo).split('').reduce((s, c) => s + Number(c), 0) < 9) {
      dividendo = rng.entero(145, 899);
    }
  } else if (lv === 3) {
    dividendo = rng.entero(1012, 8998);
  } else {
    dividendo = rng.entero(10112, 54321);
  }

  return {
    datos: { dividendo, divisor: 9 },
    texto: `${dividendo} ÷ 9`,
    respuesta: { q: Math.floor(dividendo / 9), r: dividendo % 9 },
  };
}

function pasosNueve(cuenta) {
  const { dividendo } = cuenta.datos;
  const { q, r } = cuenta.respuesta;
  const digs = String(dividendo).split('').map(Number);
  const k = digs.length;

  const fichas0 = [
    ...digs.map((d, i) => ({ id: `d${i}`, txt: String(d), rol: 'dato', neg: false, fila: 0, col: i, grupo: 'a' })),
    { id: 'op0', txt: '÷', rol: 'op', neg: false, fila: 0, col: k, grupo: 'op' },
    { id: 'div0', txt: '9', rol: 'dato', neg: false, fila: 0, col: k + 1, grupo: 'b' },
  ];

  // Sumas acumuladas: [d0, d0+d1, ..., suma hasta d_{k-2}] | suma total (resto provisional)
  const pref = [];
  let acc = 0;
  for (let i = 0; i < k - 1; i++) {
    acc += digs[i];
    pref.push(acc);
  }
  const rProv = acc + digs[k - 1];

  // Valor entero del cociente provisional formado posicionalmente por pref
  let qProv = 0;
  for (const v of pref) qProv = qProv * 10 + v;

  const fichas1 = [];
  for (let i = 0; i < pref.length; i++) {
    fichas1.push({
      id: `s${i}`,
      txt: String(pref[i]),
      rol: i === 1 ? 'resultado' : 'apoyo',
      neg: false,
      de: i === 0 ? ['d0'] : [`d${i - 1}`, `d${i}`],
      fila: 0,
      col: i,
      grupo: `s${i}`,
    });
  }
  fichas1.push({ id: 'sep1', txt: '|', rol: 'op', neg: false, de: ['op0'], fila: 0, col: pref.length, grupo: 'op' });
  fichas1.push({
    id: 'rp1',
    txt: String(rProv),
    rol: k === 2 ? 'resultado' : 'apoyo',
    neg: false,
    de: k === 2 ? ['d0', 'd1', 'div0'] : [`d${k - 1}`, 'div0'],
    fila: 0,
    col: pref.length + 1,
    grupo: 'rem',
  });

  const pasos = [
    { clave: 'div9.nueve.inicio', datos: { dividendo }, fichas: fichas0, hueco: null },
    {
      clave: 'div9.nueve.sumas',
      pregunta: 'div9.nueve.sumas.pregunta',
      datos: { d0: digs[0], d1: digs[1], rProv },
      fichas: fichas1,
      hueco: k === 2 ? 'rp1' : 's1',
    },
  ];

  let deQ = pref.map((_, i) => `s${i}`);
  let deR = ['rp1'];
  let prevSep = 'sep1';
  let curPref = pref.slice();
  let curRem = rProv;

  // 1) Si el resto provisional alcanza 9, divide rProv entre 9 y súmalo a la última columna del cociente
  if (curRem >= 9) {
    const extra = Math.floor(curRem / 9);
    curRem = curRem % 9;
    curPref[curPref.length - 1] += extra;

    const fichasAj = [];
    const nextQ = [];
    for (let i = 0; i < curPref.length; i++) {
      const fid = `aj_${i}`;
      fichasAj.push({
        id: fid,
        txt: String(curPref[i]),
        rol: i === curPref.length - 1 ? 'resultado' : 'apoyo',
        neg: false,
        de: i === curPref.length - 1 ? [deQ[i], deR[0]] : [deQ[i]],
        fila: 0,
        col: i,
        grupo: `s${i}`,
      });
      nextQ.push(fid);
    }
    fichasAj.push({ id: 'sep_aj', txt: '|', rol: 'op', neg: false, de: [prevSep], fila: 0, col: curPref.length, grupo: 'op' });
    fichasAj.push({ id: 'ra_aj', txt: String(curRem), rol: 'resultado', neg: false, de: deR, fila: 0, col: curPref.length + 1, grupo: 'rem' });

    pasos.push({
      clave: 'div9.nueve.ajusteResto',
      datos: { rProv, extra, r: curRem },
      fichas: fichasAj,
      hueco: null,
    });
    deQ = nextQ;
    deR = ['ra_aj'];
    prevSep = 'sep_aj';
  }

  // 2) Propagación visible de acarreos de derecha a izquierda en las columnas del cociente
  let pasoAc = 0;
  for (let j = curPref.length - 1; j >= 1; j--) {
    if (curPref[j] >= 10) {
      const orig = curPref[j];
      const sube = Math.floor(orig / 10);
      const queda = orig % 10;
      curPref[j] = queda;
      curPref[j - 1] += sube;

      const tag = `ac${pasoAc++}`;
      const fichasAc = [];
      const nextQ = [];
      for (let i = 0; i < curPref.length; i++) {
        const fid = `${tag}_${i}`;
        fichasAc.push({
          id: fid,
          txt: String(curPref[i]),
          rol: i === j - 1 || i === j ? 'resultado' : 'apoyo',
          neg: false,
          de: i === j - 1 ? [deQ[j - 1], deQ[j]] : [deQ[i]],
          fila: 0,
          col: i,
          grupo: `s${i}`,
        });
        nextQ.push(fid);
      }
      const sepId = `${tag}_sep`;
      const remId = `${tag}_rem`;
      fichasAc.push({ id: sepId, txt: '|', rol: 'op', neg: false, de: [prevSep], fila: 0, col: curPref.length, grupo: 'op' });
      fichasAc.push({ id: remId, txt: String(curRem), rol: 'apoyo', neg: false, de: deR, fila: 0, col: curPref.length + 1, grupo: 'rem' });

      pasos.push({
        clave: 'div9.nueve.acarreoPaso',
        datos: { orig, queda, sube },
        fichas: fichasAc,
        hueco: null,
      });
      deQ = nextQ;
      deR = [remId];
      prevSep = sepId;
    }
  }

  pasos.push(pasoFinalCociente(q, r, deQ, deR));
  return pasos;
}

// ---------------------------------------------------------------------------
// Técnica 2: division-nueves.noventa (divisores cerca de 100 o 1000 con complemento)
// Nivel 1: 3 cifras ÷ 99, 98, 97 (complemento 1..3)
// Nivel 2: 3 cifras ÷ 96, 95, 89, 88 (complemento 4..12, más ajustes de resto)
// Nivel 3: 4 cifras ÷ 99, 98, 97, 89 (base 100, 2 cifras a la izquierda)
// Nivel 4: 4 cifras ÷ 999, 998, 997, 989 (base 1000, 1 cifra a la izquierda)
// ---------------------------------------------------------------------------

function generarNoventa(rng, nivel, escalon = 1) {
  if (nivel === 0) {
    const esc = Math.max(1, Math.min(3, escalon));
    const base = 100;
    const ceros = 2;
    let divisor = 99;
    let dividendo;
    if (esc === 1) {
      // 3 cifras exactas entre 99 (r === 0): 198, 297, ..., 891
      dividendo = rng.entero(2, 9) * 99;
    } else if (esc === 2) {
      // 3 cifras entre 99 con resto fácil sin acarreo: 105 ÷ 99, 210 ÷ 99
      const validos = [];
      for (let c = 1; c <= 5; c++) {
        for (let r0 = 1; r0 <= 30; r0++) {
          if ((r0 % 10) + c <= 9) validos.push(c * 100 + r0);
        }
      }
      dividendo = rng.elegir(validos);
    } else {
      // 3 cifras entre 99 o 98 con resto sin ajuste: 210 ÷ 98
      divisor = rng.elegir([99, 98]);
      const comp0 = 100 - divisor;
      const c = rng.entero(1, 4);
      const r0 = rng.entero(1, 40);
      dividendo = c * 100 + r0;
      if (r0 + c * comp0 >= divisor) dividendo = c * 100 + 10;
    }
    const comp = base - divisor;
    return {
      datos: { dividendo, divisor, base, ceros, comp },
      texto: `${dividendo} ÷ ${divisor}`,
      respuesta: { q: Math.floor(dividendo / divisor), r: dividendo % divisor },
      escalon: esc,
    };
  }

  const lv = Math.max(1, Math.min(4, nivel));
  let divisor, base, ceros, dividendo;

  if (lv === 1) {
    divisor = rng.elegir([99, 98, 97]);
    base = 100;
    ceros = 2;
    dividendo = rng.entero(112, 895);
  } else if (lv === 2) {
    divisor = rng.elegir([96, 95, 89, 88]);
    base = 100;
    ceros = 2;
    dividendo = rng.entero(125, 895);
  } else if (lv === 3) {
    divisor = rng.elegir([99, 98, 97, 89]);
    base = 100;
    ceros = 2;
    dividendo = rng.entero(1015, 4985);
  } else {
    divisor = rng.elegir([999, 998, 997, 989]);
    base = 1000;
    ceros = 3;
    dividendo = rng.entero(1105, 8995);
  }

  const comp = base - divisor;
  return {
    datos: { dividendo, divisor, base, ceros, comp },
    texto: `${dividendo} ÷ ${divisor}`,
    respuesta: { q: Math.floor(dividendo / divisor), r: dividendo % divisor },
  };
}

function pasosNoventa(cuenta) {
  const { dividendo, divisor, base, ceros, comp } = cuenta.datos;
  const { q, r } = cuenta.respuesta;

  const sDiv = String(dividendo);
  const izqStr = sDiv.slice(0, sDiv.length - ceros);
  const derStr = sDiv.slice(sDiv.length - ceros);
  const izq = Number(izqStr);
  const der = Number(derStr);

  // Método Nikhilam: dividendo = izq * base + der = izq * divisor + (izq * comp + der)
  const qProv = izq;
  const sumaComp = izq * comp;
  const rProv = der + sumaComp;

  const fichas0 = [
    { id: 'a0', txt: izqStr, rol: 'dato', neg: false, fila: 0, col: 0, grupo: 'a' },
    { id: 'b0', txt: derStr, rol: 'dato', neg: false, fila: 0, col: 1, grupo: 'b' },
    { id: 'op0', txt: '÷', rol: 'op', neg: false, fila: 0, col: 2, grupo: 'op' },
    { id: 'div0', txt: String(divisor), rol: 'dato', neg: false, fila: 0, col: 3, grupo: 'd' },
  ];

  // Paso 1: hallar el complemento a la base (hueco en comp)
  const fichas1 = [
    { id: 'c1', txt: String(comp), rol: 'resultado', neg: false, de: ['div0'], fila: 0, col: 0, grupo: 'c' },
    { id: 'sep1', txt: '|', rol: 'op', neg: false, de: ['op0'], fila: 0, col: 1, grupo: 'op' },
    { id: 'iz1', txt: izqStr, rol: 'apoyo', neg: false, de: ['a0'], fila: 0, col: 2, grupo: 'q' },
    { id: 'de1', txt: derStr, rol: 'apoyo', neg: false, de: ['b0'], fila: 0, col: 3, grupo: 'rem' },
  ];

  // Paso 2: multiplicar parte izquierda por complemento y sumar a la derecha
  const fichas2 = [
    { id: 'qp2', txt: String(qProv), rol: 'apoyo', neg: false, de: ['iz1'], fila: 0, col: 0, grupo: 'q' },
    { id: 'sep2', txt: '|', rol: 'op', neg: false, de: ['sep1'], fila: 0, col: 1, grupo: 'op' },
    { id: 'rp2', txt: String(rProv), rol: 'apoyo', neg: false, de: ['c1', 'iz1', 'de1'], fila: 0, col: 2, grupo: 'rem' },
  ];

  const pasos = [
    { clave: 'div9.nov.inicio', datos: { dividendo, divisor, base, ceros }, fichas: fichas0, hueco: null },
    {
      clave: 'div9.nov.comp',
      pregunta: 'div9.nov.comp.pregunta',
      datos: { base, divisor, comp },
      fichas: fichas1,
      hueco: 'c1',
    },
    {
      clave: 'div9.nov.sumar',
      datos: { qProv, comp, sumaComp, der, rProv },
      fichas: fichas2,
      hueco: null,
    },
  ];

  let deQ = ['qp2'];
  let deR = ['rp2'];

  if (rProv >= divisor) {
    const extra = Math.floor(rProv / divisor);
    const fichas3 = [
      { id: 'qa3', txt: String(q), rol: 'resultado', neg: false, de: ['qp2', 'rp2'], fila: 0, col: 0, grupo: 'q' },
      { id: 'sep3', txt: '|', rol: 'op', neg: false, de: ['sep2'], fila: 0, col: 1, grupo: 'op' },
      { id: 'ra3', txt: String(r), rol: 'resultado', neg: false, de: ['rp2'], fila: 0, col: 2, grupo: 'rem' },
    ];
    pasos.push({
      clave: 'div9.nov.ajuste',
      datos: { rProv, divisor, extra, q, r },
      fichas: fichas3,
      hueco: null,
    });
    deQ = ['qa3'];
    deR = ['ra3'];
  }

  pasos.push(pasoFinalCociente(q, r, deQ, deR));
  return pasos;
}

const puertaDivisionNueves = {
  id: 'division-nueves',
  orden: 4,
  estado: 'abierta',
  factorTiempo: 1.6,
  entrada: {
    tipo: 'cociente',
    leer: leerCociente,
    formato: formatoCociente,
    igual: igualCociente,
    teclas: ['7', '8', '9', '4', '5', '6', '1', '2', '3', 'r', '0', '⌫', '↵'],
  },
  textos: {
    es: {
      nombre: 'División: todos de 9',
      subtitulo: 'Entre 9 y cerca de 100 o 1000',
      trazo: 'horizontal',
      tecnicas: {
        nueve: {
          nombre: 'Entre 9',
          regla: 'Acumula las cifras de izquierda a derecha; la última suma es el resto y se ajusta si llega a 9.',
        },
        noventa: {
          nombre: 'Cerca de 100 o 1000',
          regla: 'Usa el complemento a la base, suma a la derecha y ajusta si el resto alcanza al divisor.',
        },
      },
      pasos: {
        'div9.nueve.inicio': "Separa la última cifra de {dividendo}.",
        'div9.nueve.sumas': "Suma las cifras de izquierda a derecha hasta llegar a {rProv}.",
        'div9.nueve.sumas.pregunta': "{d0} + {d1} = ?",
        'div9.nueve.ajusteResto': "Suma {extra} al resultado porque {rProv} = {extra} × 9 + {r}.",
        'div9.nueve.acarreoPaso': "De {orig}, deja {queda} y pasa {sube} a la izquierda.",
        'div9.nov.inicio': "Separa las últimas {ceros} cifras de {dividendo}.",
        'div9.nov.comp': "Calcula cuánto falta para llegar a {base} con {base} − {divisor} = {comp}.",
        'div9.nov.comp.pregunta': "{base} − {divisor} = ?",
        'div9.nov.sumar': "Calcula {der} + {qProv} × {comp} = {rProv} para ver qué queda.",
        'div9.nov.ajuste': "Suma {extra} al resultado porque {rProv} = {extra} × {divisor} + {r}.",
        'div9.final': "Resultado: {q}, con resto {r}.",
      },
    },
    en: {
      nombre: 'Division by Nines',
      subtitulo: 'By 9 and near 100 or 1000',
      trazo: 'horizontal',
      tecnicas: {
        nueve: {
          nombre: 'By 9',
          regla: 'Accumulate digits from left to right; the final sum is the remainder and adjusts if it reaches 9.',
        },
        noventa: {
          nombre: 'Near 100 or 1000',
          regla: 'Use the base complement, add to the right side, and adjust if the remainder reaches the divisor.',
        },
      },
      pasos: {
        'div9.nueve.inicio': "Separate the last digit of {dividendo}.",
        'div9.nueve.sumas': "Keep adding digits from left to right until you get {rProv}.",
        'div9.nueve.sumas.pregunta': "{d0} + {d1} = ?",
        'div9.nueve.ajusteResto': "Add {extra} to the answer because {rProv} = {extra} × 9 + {r}.",
        'div9.nueve.acarreoPaso': "From {orig}, keep {queda} and carry {sube} to the left.",
        'div9.nov.inicio': "Separate the last {ceros} digits of {dividendo}.",
        'div9.nov.comp': "Find the gap using {base} − {divisor} = {comp}.",
        'div9.nov.comp.pregunta': "{base} − {divisor} = ?",
        'div9.nov.sumar': "Work out {der} + {qProv} × {comp} = {rProv} to see what’s left.",
        'div9.nov.ajuste': "Add {extra} to the answer because {rProv} = {extra} × {divisor} + {r}.",
        'div9.final': "Result: {q}, remainder {r}.",
      },
    },
  },
  tecnicas: [
    { id: 'nueve', generar: generarNueve, pasos: pasosNueve },
    { id: 'noventa', generar: generarNoventa, pasos: pasosNoventa },
  ],
  escaleras: [
    // Ronda 1 (nivel 0): abre exacta, 2 -> 3 cifras
    [
      { tecnica: 'nueve', nivel: 0, escalon: 1 },
      { tecnica: 'nueve', nivel: 0, escalon: 2 },
      { tecnica: 'nueve', nivel: 0, escalon: 2 },
      { tecnica: 'nueve', nivel: 0, escalon: 3 },
      { tecnica: 'noventa', nivel: 0, escalon: 1 },
      { tecnica: 'noventa', nivel: 0, escalon: 2 },
      { tecnica: 'noventa', nivel: 0, escalon: 2 },
      { tecnica: 'noventa', nivel: 0, escalon: 3 },
    ],
    // Ronda 2: 3 -> 4 cifras
    [
      { tecnica: 'nueve', nivel: 1, escalon: 1 },
      { tecnica: 'nueve', nivel: 2, escalon: 1 },
      { tecnica: 'noventa', nivel: 1, escalon: 1 },
      { tecnica: 'noventa', nivel: 1, escalon: 1 },
      { tecnica: 'noventa', nivel: 2, escalon: 1 },
      { tecnica: 'noventa', nivel: 2, escalon: 1 },
      { tecnica: 'nueve', nivel: 3, escalon: 1 },
      { tecnica: 'noventa', nivel: 3, escalon: 1 },
    ],
    // Ronda 3: 3 -> 4 -> 5 cifras
    [
      { tecnica: 'nueve', nivel: 2, escalon: 1 },
      { tecnica: 'noventa', nivel: 1, escalon: 1 },
      { tecnica: 'noventa', nivel: 2, escalon: 1 },
      { tecnica: 'nueve', nivel: 3, escalon: 1 },
      { tecnica: 'nueve', nivel: 3, escalon: 1 },
      { tecnica: 'noventa', nivel: 3, escalon: 1 },
      { tecnica: 'noventa', nivel: 4, escalon: 1 },
      { tecnica: 'nueve', nivel: 4, escalon: 1 },
    ],
    // Ronda 4: 4 -> 5 cifras
    [
      { tecnica: 'nueve', nivel: 3, escalon: 1 },
      { tecnica: 'nueve', nivel: 3, escalon: 1 },
      { tecnica: 'noventa', nivel: 3, escalon: 1 },
      { tecnica: 'noventa', nivel: 3, escalon: 1 },
      { tecnica: 'noventa', nivel: 4, escalon: 1 },
      { tecnica: 'noventa', nivel: 4, escalon: 1 },
      { tecnica: 'nueve', nivel: 4, escalon: 1 },
      { tecnica: 'nueve', nivel: 4, escalon: 1 },
    ],
    // Ronda 5: 4 -> 5 cifras sostenidas
    [
      { tecnica: 'noventa', nivel: 3, escalon: 1 },
      { tecnica: 'noventa', nivel: 4, escalon: 1 },
      { tecnica: 'noventa', nivel: 4, escalon: 1 },
      { tecnica: 'noventa', nivel: 4, escalon: 1 },
      { tecnica: 'nueve', nivel: 4, escalon: 1 },
      { tecnica: 'nueve', nivel: 4, escalon: 1 },
      { tecnica: 'nueve', nivel: 4, escalon: 1 },
      { tecnica: 'nueve', nivel: 4, escalon: 1 },
    ],
  ],
};

export default puertaDivisionNueves;
