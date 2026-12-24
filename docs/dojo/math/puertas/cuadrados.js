/**
 * Puerta 7: Cuadrados (terminan en 5, cerca de base 100/1000, método dúplex).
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
    clave: 'cuad.final',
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
// Técnica 1: cuadrados.cinco (números que terminan en 5)
// Nivel 1: 15..55
// Nivel 2: 65..95
// Nivel 3: 105..195
// Nivel 4: 205..395 (manejable de cabeza)
// ---------------------------------------------------------------------------

function generarCinco(rng, nivel, escalon = 1) {
  if (nivel === 0) {
    const esc = Math.max(1, Math.min(3, escalon));
    let k;
    if (esc === 1) k = rng.entero(1, 3);
    else if (esc === 2) k = rng.entero(4, 6);
    else k = rng.entero(7, 9);
    const n = k * 10 + 5;
    return {
      datos: { n, k, izq: k * (k + 1) },
      texto: `${n}²`,
      respuesta: n * n,
      escalon: esc,
    };
  }

  const lv = Math.max(1, Math.min(4, nivel));
  let k;
  if (lv === 1) k = rng.entero(1, 5);
  else if (lv === 2) k = rng.entero(6, 9);
  else if (lv === 3) k = rng.entero(10, 19);
  else k = rng.entero(20, 39);

  const n = k * 10 + 5;
  return {
    datos: { n, k, izq: k * (k + 1) },
    texto: `${n}²`,
    respuesta: n * n,
  };
}

function pasosCinco(cuenta) {
  const { n, k, izq } = cuenta.datos;

  const fichas0 = [
    { id: 'n0', txt: `${n}²`, rol: 'dato', neg: false, fila: 0, col: 0, grupo: 'n' },
  ];
  const fichas1 = [
    { id: 'k1', txt: `${k}×${k + 1}`, rol: 'apoyo', neg: false, de: ['n0'], fila: 0, col: 0, grupo: 'izq' },
    { id: 'sep1', txt: '|', rol: 'op', neg: false, de: ['n0'], fila: 0, col: 1, grupo: 'op' },
    { id: 'c1', txt: '25', rol: 'apoyo', neg: false, de: ['n0'], fila: 0, col: 2, grupo: 'der' },
  ];
  const fichas2 = [
    { id: 'izq2', txt: String(izq), rol: 'resultado', neg: false, de: ['k1'], fila: 0, col: 0, grupo: 'izq' },
    { id: 'sep2', txt: '|', rol: 'op', neg: false, de: ['sep1'], fila: 0, col: 1, grupo: 'op' },
    { id: 'c2', txt: '25', rol: 'resultado', neg: false, de: ['c1'], fila: 0, col: 2, grupo: 'der' },
  ];

  return [
    { clave: 'cuad.cinco.inicio', datos: { n }, fichas: fichas0, hueco: null },
    { clave: 'cuad.cinco.regla', datos: { k, sig: k + 1 }, fichas: fichas1, hueco: null },
    {
      clave: 'cuad.cinco.partes',
      pregunta: 'cuad.cinco.partes.pregunta',
      datos: { k, sig: k + 1 },
      fichas: fichas2,
      hueco: 'izq2',
    },
    pasoFinal(cuenta.respuesta, ['izq2', 'c2']),
  ];
}

// ---------------------------------------------------------------------------
// Técnica 2: cuadrados.base (cerca de 100 o 1000)
// Nivel 1: 91..99 (debajo de 100, sin acarreo)
// Nivel 2: 101..109 (encima de 100, sin acarreo)
// Nivel 3: 82..89 y 111..119 (con acarreo a la izquierda)
// Nivel 4: 985..999 y 1001..1015 (base 1000, 3 cifras a la derecha)
// ---------------------------------------------------------------------------

function generarBase(rng, nivel, escalon = 1) {
  if (nivel === 0) {
    const esc = Math.max(1, Math.min(3, escalon));
    const base = 100;
    const ceros = 2;
    let n;
    if (esc === 1) n = rng.entero(97, 99);
    else if (esc === 2) n = rng.entero(95, 99);
    else n = rng.entero(101, 105);
    return {
      datos: { n, base, ceros, d: n - base },
      texto: `${n}²`,
      respuesta: n * n,
      escalon: esc,
    };
  }

  const lv = Math.max(1, Math.min(4, nivel));
  let base, ceros, n;

  if (lv === 1) {
    base = 100;
    ceros = 2;
    n = rng.entero(91, 99);
  } else if (lv === 2) {
    base = 100;
    ceros = 2;
    n = rng.entero(101, 109);
  } else if (lv === 3) {
    base = 100;
    ceros = 2;
    n = rng.siguiente() < 0.5 ? rng.entero(82, 89) : rng.entero(111, 119);
  } else {
    base = 1000;
    ceros = 3;
    n = rng.siguiente() < 0.5 ? rng.entero(985, 999) : rng.entero(1001, 1015);
  }

  return {
    datos: { n, base, ceros, d: n - base },
    texto: `${n}²`,
    respuesta: n * n,
  };
}

function pasosBase(cuenta) {
  const { n, base, ceros, d } = cuenta.datos;
  const izq = n + d;
  const der = d * d;
  const dTxt = d < 0 ? `−${Math.abs(d)}` : `+${d}`;

  const fichas0 = [
    { id: 'n0', txt: `${n}²`, rol: 'dato', neg: false, fila: 0, col: 0, grupo: 'n' },
  ];
  const fichas1 = [
    { id: 'd1', txt: String(Math.abs(d)), rol: 'apoyo', neg: d < 0, de: ['n0'], fila: 0, col: 0, grupo: 'd' },
  ];
  const derTxt = der >= base ? String(der) : String(der).padStart(ceros, '0');
  const fichas2 = [
    { id: 'izq2', txt: String(izq), rol: 'resultado', neg: false, de: ['d1'], fila: 0, col: 0, grupo: 'izq' },
    { id: 'sep2', txt: '|', rol: 'op', neg: false, de: ['d1'], fila: 0, col: 1, grupo: 'op' },
    { id: 'der2', txt: derTxt, rol: 'apoyo', neg: false, de: ['d1'], fila: 0, col: 2, grupo: 'der' },
  ];

  const pasos = [
    { clave: 'cuad.base.inicio', datos: { n, base }, fichas: fichas0, hueco: null },
    { clave: 'cuad.base.desvio', datos: { base, dTxt }, fichas: fichas1, hueco: null },
    {
      clave: 'cuad.base.partes',
      pregunta: d < 0 ? 'cuad.base.partes.preguntaResta' : 'cuad.base.partes.preguntaSuma',
      datos: { n, absD: Math.abs(d), ceros },
      fichas: fichas2,
      hueco: 'izq2',
    },
  ];

  let ultimosIds = ['izq2', 'der2'];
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
      clave: 'cuad.base.acarreo',
      datos: { acarreo, ceros, izqAj, derAj },
      fichas: fichas3,
      hueco: null,
    });
    ultimosIds = ['izq3', 'der3'];
  }

  pasos.push(pasoFinal(cuenta.respuesta, ultimosIds));
  return pasos;
}

// ---------------------------------------------------------------------------
// Técnica 3: cuadrados.duplex (dúplex de 2 y 3 cifras)
// Nivel 1: 2 cifras pequeñas (12..39, sin terminar en 0 ni 5)
// Nivel 2: 2 cifras generales (41..98, sin terminar en 0 ni 5)
// Nivel 3: 3 cifras pequeñas (102..249)
// Nivel 4: 3 cifras medianas (251..499, manejable de cabeza)
// ---------------------------------------------------------------------------

function generarDuplex(rng, nivel, escalon = 1) {
  if (nivel === 0) {
    const esc = Math.max(1, Math.min(3, escalon));
    let n;
    if (esc === 1) n = rng.elegir([11, 12, 13]);
    else if (esc === 2) n = rng.elegir([21, 22, 31]);
    else n = rng.elegir([14, 23, 32, 41, 42]);
    return {
      datos: { n, digitos: String(n).split('').map(Number) },
      texto: `${n}²`,
      respuesta: n * n,
      escalon: esc,
    };
  }

  const lv = Math.max(1, Math.min(4, nivel));
  let n;
  if (lv === 1) {
    n = rng.entero(12, 39);
    while (n % 5 === 0) n = rng.entero(12, 39);
  } else if (lv === 2) {
    n = rng.entero(41, 98);
    while (n % 5 === 0) n = rng.entero(41, 98);
  } else if (lv === 3) {
    n = rng.entero(102, 249);
    while (n % 10 === 0) n = rng.entero(102, 249);
  } else {
    n = rng.entero(251, 499);
    while (n % 10 === 0) n = rng.entero(251, 499);
  }

  return {
    datos: { n, digitos: String(n).split('').map(Number) },
    texto: `${n}²`,
    respuesta: n * n,
  };
}

function pasosDuplex(cuenta) {
  const { n, digitos } = cuenta.datos;

  const fichas0 = digitos.map((d, i) => ({
    id: `d${i}`,
    txt: String(d),
    rol: 'dato',
    neg: false,
    fila: 0,
    col: i,
    grupo: 'n',
  }));

  let dups;
  let pregClave;
  let pregDatos;
  let huecoIdx;

  if (digitos.length === 2) {
    const [a, b] = digitos;
    dups = [
      { val: a * a, de: ['d0'] },
      { val: 2 * a * b, de: ['d0', 'd1'] },
      { val: b * b, de: ['d1'] },
    ];
    huecoIdx = 1;
    pregClave = 'cuad.duplex.vals.pregunta2';
    pregDatos = { a, b };
  } else {
    const [a, b, c] = digitos;
    dups = [
      { val: a * a, de: ['d0'] },
      { val: 2 * a * b, de: ['d0', 'd1'] },
      { val: 2 * a * c + b * b, de: ['d0', 'd1', 'd2'] },
      { val: 2 * b * c, de: ['d1', 'd2'] },
      { val: c * c, de: ['d2'] },
    ];
    huecoIdx = 2;
    pregClave = 'cuad.duplex.vals.pregunta3';
    pregDatos = { a, b, c };
  }

  const fichas1 = [];
  dups.forEach((dp, i) => {
    if (i > 0) {
      fichas1.push({ id: `s${i}`, txt: '|', rol: 'op', neg: false, de: ['d0'], fila: 0, col: i * 2 - 1, grupo: 'op' });
    }
    fichas1.push({
      id: `u${i}`,
      txt: String(dp.val),
      rol: i === huecoIdx ? 'resultado' : 'apoyo',
      neg: false,
      de: dp.de,
      fila: 0,
      col: i * 2,
      grupo: `u${i}`,
    });
  });

  const pasos = [
    { clave: 'cuad.duplex.inicio', datos: { n }, fichas: fichas0, hueco: null },
    { clave: 'cuad.duplex.vals', pregunta: pregClave, datos: pregDatos, fichas: fichas1, hueco: `u${huecoIdx}` },
  ];

  // Propagación paso a paso de derecha a izquierda para mostrar qué sube a quién
  const arr = dups.map((dp) => dp.val);
  let prevIds = dups.map((_, i) => `u${i}`);
  let prevOp = 's1';
  let etapa = 0;

  for (let j = arr.length - 1; j >= 1; j--) {
    if (arr[j] >= 10) {
      const orig = arr[j];
      const sube = Math.floor(orig / 10);
      const queda = orig % 10;
      arr[j] = queda;
      arr[j - 1] += sube;

      const tag = `ac${etapa++}`;
      const fichas = [];
      const nextIds = [];
      for (let i = 0; i < arr.length; i++) {
        if (i > 0) {
          fichas.push({
            id: `${tag}_op${i}`,
            txt: '|',
            rol: 'op',
            neg: false,
            de: [prevOp],
            fila: 0,
            col: i * 2 - 1,
            grupo: 'op',
          });
        }
        const fid = `${tag}_${i}`;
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
      pasos.push({
        clave: 'cuad.duplex.acarreoPaso',
        datos: { sube, orig, queda },
        fichas,
        hueco: null,
      });
      prevIds = nextIds;
      prevOp = `${tag}_op1`;
    }
  }

  pasos.push(pasoFinal(cuenta.respuesta, prevIds));
  return pasos;
}

const puertaCuadrados = {
  id: 'cuadrados',
  orden: 7,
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
      nombre: 'Cuadrados',
      subtitulo: 'Terminan en 5, cerca de base y dúplex',
      trazo: 'diagonal',
      tecnicas: {
        cinco: {
          nombre: 'Terminan en 5',
          regla: 'Multiplica el prefijo por el siguiente y termina en 25.',
        },
        base: {
          nombre: 'Cerca de la base',
          regla: 'Suma el desvío al número y eleva el desvío al cuadrado a la derecha.',
        },
        duplex: {
          nombre: 'Método dúplex',
          regla: 'Calcula cada dúplex de izquierda a derecha y pasa los acarreos.',
        },
      },
      pasos: {
        'cuad.cinco.inicio': "Separa el 5 de las cifras que vienen antes.",
        'cuad.cinco.regla': "Haz {k} × {sig} y pon 25 al final.",
        'cuad.cinco.partes': "Completa la parte de la izquierda antes del 25.",
        'cuad.cinco.partes.pregunta': "{k} × {sig} = ?",
        'cuad.base.inicio': "Compara {n} con {base}.",
        'cuad.base.desvio': "El cambio desde {base} es {dTxt}.",
        'cuad.base.partes': "Sigue el signo y reserva {ceros} cifras para el cambio al cuadrado.",
        'cuad.base.partes.preguntaSuma': "{n} + {absD} = ?",
        'cuad.base.partes.preguntaResta': "{n} − {absD} = ?",
        'cuad.base.acarreo': "Pasa {acarreo} a la izquierda y deja {ceros} cifras a la derecha.",
        'cuad.duplex.inicio': "Separa las cifras de {n} para multiplicarlas por partes.",
        'cuad.duplex.vals': "Eleva cada cifra al cuadrado y duplica los productos entre parejas.",
        'cuad.duplex.vals.pregunta2': "2×{a}×{b} = ?",
        'cuad.duplex.vals.pregunta3': "2×{a}×{c} + {b}² = ?",
        'cuad.duplex.acarreoPaso': "De {orig}, deja {queda} y pasa {sube} a la izquierda.",
        'cuad.final': "Resultado: {resultado}.",
      },
    },
    en: {
      nombre: 'Squares',
      subtitulo: 'Ending in 5, near base and duplex',
      trazo: 'diagonal',
      tecnicas: {
        cinco: {
          nombre: 'Ending in 5',
          regla: 'Multiply the prefix by the next integer and end with 25.',
        },
        base: {
          nombre: 'Near the base',
          regla: 'Add the deviation to the number and square the deviation on the right.',
        },
        duplex: {
          nombre: 'Duplex method',
          regla: 'Compute each duplex from left to right and propagate carries.',
        },
      },
      pasos: {
        'cuad.cinco.inicio': "Set the final 5 aside.",
        'cuad.cinco.regla': "Multiply {k} × {sig} and put 25 at the end.",
        'cuad.cinco.partes': "Fill in the part before 25.",
        'cuad.cinco.partes.pregunta': "{k} × {sig} = ?",
        'cuad.base.inicio': "Compare {n} with {base}.",
        'cuad.base.desvio': "The change from {base} is {dTxt}.",
        'cuad.base.partes': "Follow the sign and save {ceros} places for the squared difference.",
        'cuad.base.partes.preguntaSuma': "{n} + {absD} = ?",
        'cuad.base.partes.preguntaResta': "{n} − {absD} = ?",
        'cuad.base.acarreo': "Carry {acarreo} left and keep {ceros} digits on the right.",
        'cuad.duplex.inicio': "Split {n} into digits so you can multiply in parts.",
        'cuad.duplex.vals': "Square each digit and double the product of each pair.",
        'cuad.duplex.vals.pregunta2': "2×{a}×{b} = ?",
        'cuad.duplex.vals.pregunta3': "2×{a}×{c} + {b}² = ?",
        'cuad.duplex.acarreoPaso': "From {orig}, keep {queda} and carry {sube} to the left.",
        'cuad.final': "Result: {resultado}.",
      },
    },
  },
  tecnicas: [
    { id: 'cinco', generar: generarCinco, pasos: pasosCinco },
    { id: 'base', generar: generarBase, pasos: pasosBase },
    { id: 'duplex', generar: generarDuplex, pasos: pasosDuplex },
  ],
  escaleras: [
    // Ronda 1 (nivel 0): 2 -> 3 cifras
    [
      { tecnica: 'cinco', nivel: 0, escalon: 1 },
      { tecnica: 'cinco', nivel: 0, escalon: 2 },
      { tecnica: 'duplex', nivel: 0, escalon: 1 },
      { tecnica: 'duplex', nivel: 0, escalon: 2 },
      { tecnica: 'base', nivel: 0, escalon: 1 },
      { tecnica: 'base', nivel: 0, escalon: 2 },
      { tecnica: 'base', nivel: 0, escalon: 3 },
      { tecnica: 'base', nivel: 0, escalon: 3 },
    ],
    // Ronda 2: 2 -> 3 cifras con acarreos
    [
      { tecnica: 'cinco', nivel: 1, escalon: 1 },
      { tecnica: 'base', nivel: 1, escalon: 1 },
      { tecnica: 'duplex', nivel: 1, escalon: 1 },
      { tecnica: 'cinco', nivel: 2, escalon: 1 },
      { tecnica: 'duplex', nivel: 2, escalon: 1 },
      { tecnica: 'base', nivel: 2, escalon: 1 },
      { tecnica: 'cinco', nivel: 3, escalon: 1 },
      { tecnica: 'duplex', nivel: 3, escalon: 1 },
    ],
    // Ronda 3: 2 cifras altas -> 3 cifras
    [
      { tecnica: 'cinco', nivel: 2, escalon: 1 },
      { tecnica: 'duplex', nivel: 2, escalon: 1 },
      { tecnica: 'base', nivel: 3, escalon: 1 },
      { tecnica: 'base', nivel: 2, escalon: 1 },
      { tecnica: 'cinco', nivel: 3, escalon: 1 },
      { tecnica: 'duplex', nivel: 3, escalon: 1 },
      { tecnica: 'duplex', nivel: 3, escalon: 1 },
      { tecnica: 'cinco', nivel: 4, escalon: 1 },
    ],
    // Ronda 4: 3 -> 4 cifras (cerca de 1000)
    [
      { tecnica: 'base', nivel: 2, escalon: 1 },
      { tecnica: 'cinco', nivel: 3, escalon: 1 },
      { tecnica: 'duplex', nivel: 3, escalon: 1 },
      { tecnica: 'cinco', nivel: 4, escalon: 1 },
      { tecnica: 'duplex', nivel: 4, escalon: 1 },
      { tecnica: 'duplex', nivel: 4, escalon: 1 },
      { tecnica: 'base', nivel: 4, escalon: 1 },
      { tecnica: 'base', nivel: 4, escalon: 1 },
    ],
    // Ronda 5: 3 -> 4 cifras sostenidas
    [
      { tecnica: 'cinco', nivel: 4, escalon: 1 },
      { tecnica: 'cinco', nivel: 4, escalon: 1 },
      { tecnica: 'duplex', nivel: 4, escalon: 1 },
      { tecnica: 'duplex', nivel: 4, escalon: 1 },
      { tecnica: 'base', nivel: 4, escalon: 1 },
      { tecnica: 'base', nivel: 4, escalon: 1 },
      { tecnica: 'base', nivel: 4, escalon: 1 },
      { tecnica: 'base', nivel: 4, escalon: 1 },
    ],
  ],
};

export default puertaCuadrados;
