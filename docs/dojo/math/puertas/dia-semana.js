/**
 * Puerta 8: Día de la semana (algoritmo de días ancla / Doomsday, calendario gregoriano 1900–2099).
 * Módulo puro ESM sin DOM ni three.js.
 */

const DIAS_ES = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const DIAS_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const MESES_ES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MESES_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function normalizarTexto(s) {
  return s
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

const MAPA_DIAS = new Map();
DIAS_ES.forEach((d, i) => MAPA_DIAS.set(normalizarTexto(d), i));
DIAS_EN.forEach((d, i) => MAPA_DIAS.set(normalizarTexto(d), i));

function leerOpcionDia(texto) {
  if (typeof texto !== 'string') return null;
  const limpio = texto.trim();
  if (/^[1-7]$/.test(limpio)) {
    return Number(limpio) - 1; // 1 = domingo (0) .. 7 = sábado (6)
  }
  const norm = normalizarTexto(limpio);
  return MAPA_DIAS.has(norm) ? MAPA_DIAS.get(norm) : null;
}

function formatoDia(valor, idioma = 'es') {
  const lista = idioma === 'en' ? DIAS_EN : DIAS_ES;
  return lista[valor] ?? '';
}

function igualDia(a, b) {
  return a === b;
}

function esBisiesto(anio) {
  return (anio % 4 === 0 && anio % 100 !== 0) || anio % 400 === 0;
}

function diasEnMes(anio, mes) {
  if (mes === 2) return esBisiesto(anio) ? 29 : 28;
  if ([4, 6, 9, 11].includes(mes)) return 30;
  return 31;
}

function diaAnclaMes(anio, mes) {
  const bis = esBisiesto(anio);
  const tabla = [0, bis ? 4 : 3, bis ? 29 : 28, 14, 4, 9, 6, 11, 8, 5, 10, 7, 12];
  return tabla[mes];
}

function calcularDoomsday(anio, mes, dia) {
  const siglo = Math.floor(anio / 100);
  const anclaSiglo = siglo === 19 ? 3 : 2; // 1900s: miércoles (3), 2000s: martes (2)
  const yy = anio % 100;
  const docenas = Math.floor(yy / 12);
  const resto = yy % 12;
  const cuartos = Math.floor(resto / 4);
  const sumaAncla = anclaSiglo + docenas + resto + cuartos;
  const anclaAnio = sumaAncla % 7;
  const anclaMes = diaAnclaMes(anio, mes);
  const diff = dia - anclaMes;
  const respuesta = (((anclaAnio + diff) % 7) + 7) % 7;
  return {
    anio,
    mes,
    dia,
    bisiesto: esBisiesto(anio),
    siglo,
    anclaSiglo,
    yy,
    docenas,
    resto,
    cuartos,
    sumaAncla,
    anclaAnio,
    anclaMes,
    diff,
    respuesta,
  };
}

function formatearFechaTexto(anio, mes, dia, idioma = 'es') {
  const meses = idioma === 'en' ? MESES_EN : MESES_ES;
  return `${dia}-${meses[mes - 1]}-${anio}`;
}

function claveReglaMes(mes, bisiesto) {
  if (mes === 1 || mes === 2) {
    return bisiesto ? 'dia.mes.enefeb.bisiesto' : 'dia.mes.enefeb.comun';
  }
  if (mes === 3) return 'dia.mes.marzo';
  if (mes % 2 === 0) return 'dia.mes.par';
  return 'dia.mes.nueveCinco';
}

function ordinalEn(n) {
  const abs = Math.abs(Math.trunc(Number(n)));
  const mod100 = abs % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${abs}th`;
  const mod10 = abs % 10;
  if (mod10 === 1) return `${abs}st`;
  if (mod10 === 2) return `${abs}nd`;
  if (mod10 === 3) return `${abs}rd`;
  return `${abs}th`;
}

function construirPasosSalto(cuenta) {
  const { d1, w1, d2, avance, semanas, saltoSem, dAncla, resto, respuesta } = cuenta.datos;
  const w1Es = DIAS_ES[w1];
  const w1En = DIAS_EN[w1];
  const respEs = DIAS_ES[respuesta];
  const respEn = DIAS_EN[respuesta];
  const diasAvEs = avance === 1 ? 'día' : 'días';
  const diasAvEn = avance === 1 ? 'day' : 'days';
  const diasRestoEs = resto === 1 ? 'día' : 'días';
  const diasRestoEn = resto === 1 ? 'day' : 'days';
  const d1Ord = ordinalEn(d1);
  const d2Ord = ordinalEn(d2);
  const dAnclaOrd = ordinalEn(dAncla);

  const fichas0 = [
    { id: 'd1_0', txt: `${d1} (${w1Es})`, txtEn: `${d1Ord} (${w1En})`, rol: 'dato', neg: false, fila: 0, col: 0, grupo: 'a' },
    { id: 'op0', txt: '→', rol: 'op', neg: false, fila: 0, col: 1, grupo: 'op' },
    { id: 'd2_0', txt: `${d2}`, txtEn: d2Ord, rol: 'dato', neg: false, fila: 0, col: 2, grupo: 'b' },
  ];

  const fichas1 = [
    { id: 'av1', txt: `+${avance}`, rol: 'apoyo', neg: false, de: ['d1_0', 'd2_0'], fila: 0, col: 0, grupo: 'av' },
  ];

  const pasos = [
    {
      clave: 'dia.salto.inicio',
      datos: { d1, d1Ord, w1Es, w1En, d2, d2Ord },
      fichas: fichas0,
      hueco: null,
    },
    {
      clave: 'dia.salto.avance',
      datos: { d1, d1Ord, d2, d2Ord, avance, diasAvEs, diasAvEn },
      fichas: fichas1,
      hueco: null,
    },
  ];

  let ultimosIds;
  if (semanas === 0) {
    const dMid = d1 + 1;
    const dMidOrd = ordinalEn(dMid);
    const wMid = (w1 + 1) % 7;
    const wMidEs = DIAS_ES[wMid];
    const wMidEn = DIAS_EN[wMid];
    const falta = d2 - dMid;
    const fichas2 = [
      { id: 'mid2', txt: wMidEs, txtEn: wMidEn, rol: 'resultado', neg: false, de: ['av1'], fila: 0, col: 0, grupo: 'mid' },
      { id: 'fal2', txt: `+${falta}`, rol: 'apoyo', neg: false, de: ['av1'], fila: 0, col: 1, grupo: 'rem' },
    ];
    pasos.push({
      clave: 'dia.salto.siguiente',
      pregunta: 'dia.salto.siguiente.pregunta',
      datos: { d1, d1Ord, dMid, dMidOrd, wMidEs, wMidEn, falta },
      fichas: fichas2,
      hueco: 'mid2',
    });
    ultimosIds = ['mid2', 'fal2'];
  } else {
    const semTxtEs = semanas === 1 ? '1 semana' : `${semanas} semanas`;
    const semTxtEn = semanas === 1 ? '1 week' : `${semanas} weeks`;
    const fichas2 = [
      { id: 'da2', txt: `${dAncla}`, txtEn: dAnclaOrd, rol: 'apoyo', neg: false, de: ['av1'], fila: 0, col: 0, grupo: 'da' },
      { id: 'sep2', txt: '=', rol: 'op', neg: false, de: ['av1'], fila: 0, col: 1, grupo: 'op' },
      { id: 'anc2', txt: w1Es, txtEn: w1En, rol: 'resultado', neg: false, de: ['av1'], fila: 0, col: 2, grupo: 'ancla' },
    ];
    pasos.push({
      clave: 'dia.salto.semana',
      pregunta: 'dia.salto.semana.pregunta',
      datos: { d1, d1Ord, saltoSem, semTxtEs, semTxtEn, dAncla, dAnclaOrd, w1Es, w1En },
      fichas: fichas2,
      hueco: 'anc2',
    });

    const fichas3 = [
      { id: 'anc3', txt: w1Es, txtEn: w1En, rol: 'apoyo', neg: false, de: ['anc2'], fila: 0, col: 0, grupo: 'ancla' },
      { id: 'rem3', txt: `+${resto}`, rol: 'apoyo', neg: false, de: ['da2'], fila: 0, col: 1, grupo: 'rem' },
    ];
    pasos.push({
      clave: 'dia.salto.resto',
      datos: { dAncla, dAnclaOrd, d2, d2Ord, resto, diasRestoEs, diasRestoEn, w1Es, w1En },
      fichas: fichas3,
      hueco: null,
    });
    ultimosIds = ['anc3', 'rem3'];
  }

  pasos.push({
    clave: 'dia.final',
    datos: { respEs, respEn },
    fichas: [
      {
        id: 'res',
        txt: respEs,
        txtEn: respEn,
        rol: 'resultado',
        neg: false,
        de: ultimosIds,
        fila: 0,
        col: 0,
        grupo: 'r',
      },
    ],
    hueco: null,
  });

  return pasos;
}

function construirPasosFecha(cuenta) {
  if (cuenta.datos && cuenta.datos.tipo === 'salto') {
    return construirPasosSalto(cuenta);
  }
  const d = cuenta.datos;
  const anclaSigloEs = DIAS_ES[d.anclaSiglo];
  const anclaSigloEn = DIAS_EN[d.anclaSiglo];
  const anclaAnioEs = DIAS_ES[d.anclaAnio];
  const anclaAnioEn = DIAS_EN[d.anclaAnio];
  const respEs = DIAS_ES[d.respuesta];
  const respEn = DIAS_EN[d.respuesta];
  const diffTxt = d.diff === 0 ? '+0' : (d.diff > 0 ? `+${d.diff}` : `−${Math.abs(d.diff)}`);
  const mesTxt = MESES_ES[d.mes - 1];
  const mesTxtEn = MESES_EN[d.mes - 1];
  const fechaEn = formatearFechaTexto(d.anio, d.mes, d.dia, 'en');
  const yyTxt = String(d.yy).padStart(2, '0');

  const vezEs = d.docenas === 1 ? 'vez' : 'veces';
  const vezEn = d.docenas === 1 ? 'time' : 'times';
  const sobraEs = d.resto === 1 ? 'sobra' : 'sobran';
  const bisEs = d.cuartos === 1 ? 'bisiesto' : 'bisiestos';
  const bisEn = d.cuartos === 1 ? 'leap year' : 'leap years';
  const diasPalEs = Math.abs(d.diff) === 1 ? 'día' : 'días';
  const diasPalEn = Math.abs(d.diff) === 1 ? 'day' : 'days';

  const fichas0 = [
    { id: 'f0', txt: cuenta.texto, txtEn: fechaEn, rol: 'dato', neg: false, fila: 0, col: 0, grupo: 'fecha' },
  ];

  // Paso 1: cuántas docenas caben en yy y cuánto sobra
  const fichas1 = [
    { id: 'doc1', txt: String(d.docenas), rol: 'apoyo', neg: false, de: ['f0'], fila: 0, col: 0, grupo: 'doc' },
    { id: 'sep1', txt: '|', rol: 'op', neg: false, de: ['f0'], fila: 0, col: 1, grupo: 'op' },
    { id: 'res1', txt: String(d.resto), rol: 'apoyo', neg: false, de: ['f0'], fila: 0, col: 2, grupo: 'res' },
  ];

  // Paso 2: cuántos bisiestos (múltiplos de 4) caben en el sobrante
  const fichas2 = [
    { id: 'doc2', txt: String(d.docenas), rol: 'apoyo', neg: false, de: ['doc1'], fila: 0, col: 0, grupo: 'doc' },
    { id: 'res2', txt: String(d.resto), rol: 'apoyo', neg: false, de: ['res1'], fila: 0, col: 1, grupo: 'res' },
    { id: 'cua2', txt: String(d.cuartos), rol: 'apoyo', neg: false, de: ['res1'], fila: 0, col: 2, grupo: 'cua' },
  ];

  // Paso 3: sumar con el ancla del siglo, quitar sietes y hallar el día ancla del año (hueco)
  const fichas3 = [
    { id: 'sum3', txt: String(d.sumaAncla), rol: 'apoyo', neg: false, de: ['doc2', 'res2', 'cua2'], fila: 0, col: 0, grupo: 'sum' },
    { id: 'sep3', txt: '→', rol: 'op', neg: false, de: ['doc2'], fila: 0, col: 1, grupo: 'op' },
    {
      id: 'anc3',
      txt: anclaAnioEs,
      txtEn: anclaAnioEn,
      rol: 'resultado',
      neg: false,
      de: ['doc2', 'res2', 'cua2'],
      fila: 0,
      col: 2,
      grupo: 'ancla',
    },
  ];

  // Paso 4: regla explícita del día ancla del mes y desplazamiento
  const fichas4 = [
    { id: 'am4', txt: `${d.anclaMes}-${mesTxt}`, txtEn: `${d.anclaMes}-${mesTxtEn}`, rol: 'apoyo', neg: false, de: ['anc3'], fila: 0, col: 0, grupo: 'mes' },
    { id: 'df4', txt: diffTxt, rol: 'apoyo', neg: d.diff < 0, de: ['anc3'], fila: 0, col: 1, grupo: 'diff' },
  ];

  return [
    {
      clave: 'dia.inicio',
      datos: { fecha: cuenta.texto, fechaEn, siglo: d.siglo * 100, anclaSigloEs, anclaSigloEn, yyTxt },
      fichas: fichas0,
      hueco: null,
    },
    {
      clave: 'dia.docenas',
      datos: { docenas: d.docenas, vezEs, vezEn, yy: d.yy, resto: d.resto, sobraEs },
      fichas: fichas1,
      hueco: null,
    },
    {
      clave: 'dia.bisiestos',
      datos: { resto: d.resto, cuartos: d.cuartos, bisEs, bisEn },
      fichas: fichas2,
      hueco: null,
    },
    {
      clave: 'dia.ancla',
      pregunta: 'dia.ancla.pregunta',
      datos: {
        anio: d.anio,
        anclaSiglo: d.anclaSiglo,
        docenas: d.docenas,
        resto: d.resto,
        cuartos: d.cuartos,
        sumaAncla: d.sumaAncla,
      },
      fichas: fichas3,
      hueco: 'anc3',
    },
    {
      clave: claveReglaMes(d.mes, d.bisiesto),
      datos: {
        anio: d.anio,
        mes: d.mes,
        mesTxt,
        mesTxtEn,
        anclaMes: d.anclaMes,
        diffTxt,
        diasPalEs,
        diasPalEn,
      },
      fichas: fichas4,
      hueco: null,
    },
    {
      clave: 'dia.final',
      datos: { respEs, respEn },
      fichas: [
        {
          id: 'res',
          txt: respEs,
          txtEn: respEn,
          rol: 'resultado',
          neg: false,
          de: ['am4', 'df4'],
          fila: 0,
          col: 0,
          grupo: 'r',
        },
      ],
      hueco: null,
    },
  ];
}

// ---------------------------------------------------------------------------
// Técnica 1: dia-semana.ancla (entrena ancla del año + desplazamiento corto)
// ---------------------------------------------------------------------------

function generarAncla(rng, nivel, escalon = 1) {
  if (nivel === 0) {
    const esc = Math.max(1, Math.min(3, escalon));
    let d1, avance;
    if (esc === 1) {
      // Misma semana, ambos días de 1 cifra (2..6 días de avance): si el 1 es lunes -> ¿día 4?
      d1 = rng.entero(1, 6);
      avance = rng.entero(2, Math.min(6, 9 - d1));
    } else if (esc === 2) {
      // 1 semana + 0..6 días (d2 de 2 cifras, 10..22): si el 1 es lunes -> ¿día 10? (9 días de avance)
      d1 = rng.entero(1, 9);
      const minAv = Math.max(7, 10 - d1);
      avance = rng.entero(minAv, 13);
    } else {
      // 2 semanas + 0..5 días (d2 de 2 cifras, 15..28): si el 5 es martes -> ¿día 21?
      d1 = rng.entero(1, 9);
      avance = rng.entero(14, 19);
    }
    const w1 = rng.entero(0, 6);
    const d2 = d1 + avance;
    const semanas = Math.floor(avance / 7);
    const saltoSem = semanas * 7;
    const dAncla = d1 + saltoSem;
    const resto = avance % 7;
    const respuesta = (w1 + avance) % 7;
    const w1Es = DIAS_ES[w1];
    const w1En = DIAS_EN[w1];
    return {
      datos: { tipo: 'salto', d1, w1, d2, avance, semanas, saltoSem, dAncla, resto, respuesta },
      texto: `Si el ${d1} es ${w1Es}, ¿qué día es el ${d2}?`,
      textoEn: `If the ${ordinalEn(d1)} is a ${w1En}, what day is the ${ordinalEn(d2)}?`,
      respuesta,
      escalon: esc,
    };
  }

  const lv = Math.max(1, Math.min(4, nivel));
  let anio, mes, dia;

  if (lv === 1) {
    anio = rng.entero(2000, 2029);
    mes = rng.elegir([4, 6, 8, 10, 12]);
    const anc = diaAnclaMes(anio, mes);
    const maxD = diasEnMes(anio, mes);
    dia = Math.max(1, Math.min(maxD, anc + rng.entero(-6, 6)));
  } else if (lv === 2) {
    anio = rng.entero(2000, 2039);
    mes = rng.entero(3, 12);
    const anc = diaAnclaMes(anio, mes);
    const maxD = diasEnMes(anio, mes);
    dia = Math.max(1, Math.min(maxD, anc + rng.entero(-10, 10)));
  } else if (lv === 3) {
    anio = rng.entero(1950, 2049);
    mes = rng.siguiente() < 0.35 ? rng.elegir([1, 2]) : rng.entero(3, 12);
    dia = rng.entero(1, diasEnMes(anio, mes));
  } else {
    anio = rng.entero(1900, 2099);
    mes = rng.siguiente() < 0.4 ? rng.elegir([1, 2]) : rng.entero(3, 12);
    dia = rng.entero(1, diasEnMes(anio, mes));
  }

  const info = calcularDoomsday(anio, mes, dia);
  return {
    datos: info,
    texto: formatearFechaTexto(anio, mes, dia, 'es'),
    textoEn: formatearFechaTexto(anio, mes, dia, 'en'),
    respuesta: info.respuesta,
  };
}

// ---------------------------------------------------------------------------
// Técnica 2: dia-semana.completa (cualquier fecha gregoriana 1900–2099)
// ---------------------------------------------------------------------------

function generarCompleta(rng, nivel) {
  const lv = Math.max(1, Math.min(4, nivel));
  let anio, mes, dia;

  if (lv === 1) {
    anio = rng.entero(2000, 2035);
    mes = rng.entero(3, 12);
  } else if (lv === 2) {
    anio = rng.entero(1970, 2050);
    mes = rng.entero(1, 12);
  } else if (lv === 3) {
    anio = rng.entero(1900, 2099);
    mes = rng.entero(1, 12);
  } else {
    if (rng.siguiente() < 0.35) {
      anio = rng.siguiente() < 0.15 ? rng.elegir([1900, 2000]) : 1904 + rng.entero(0, 48) * 4;
      mes = rng.elegir([1, 2]);
    } else {
      anio = rng.entero(1900, 2099);
      mes = rng.entero(1, 12);
    }
  }
  dia = rng.entero(1, diasEnMes(anio, mes));

  const info = calcularDoomsday(anio, mes, dia);
  return {
    datos: info,
    texto: formatearFechaTexto(anio, mes, dia, 'es'),
    textoEn: formatearFechaTexto(anio, mes, dia, 'en'),
    respuesta: info.respuesta,
  };
}

const puertaDiaSemana = {
  id: 'dia-semana',
  orden: 8,
  estado: 'abierta',
  factorTiempo: 1.8,
  entrada: {
    tipo: 'opcion',
    opciones: { es: DIAS_ES, en: DIAS_EN },
    leer: leerOpcionDia,
    formato: formatoDia,
    igual: igualDia,
    teclas: ['1', '2', '3', '4', '5', '6', '7'],
  },
  textos: {
    es: {
      nombre: 'Día de la semana',
      subtitulo: 'Días ancla (1900–2099)',
      trazo: 'horizontal',
      tecnicas: {
        ancla: {
          nombre: 'Ancla del año y mes',
          regla: 'Halla el día ancla del año y ajusta desde el ancla del mes.',
        },
        completa: {
          nombre: 'Fecha completa (1900–2099)',
          regla: 'Combina siglo, año, bisiestos y desplazamiento desde el ancla del mes.',
        },
      },
      pasos: {
        'dia.inicio': "Para {fecha}, empieza en {anclaSigloEs} y usa {yyTxt} del año.",
        'dia.docenas': "Divide {yy} entre 12 para obtener {docenas} con resto {resto}.",
        'dia.bisiestos': "Divide {resto} entre 4 y toma solo la parte entera ({cuartos}).",
        'dia.ancla': "Suma {anclaSiglo} + {docenas} + {resto} + {cuartos} = {sumaAncla} y cuenta desde domingo (0) en ciclos de 7.",
        'dia.ancla.pregunta': "¿Qué día de la semana es el 4 de abril de {anio}?",
        'dia.mes.par': "Desde el {anclaMes}-{mesTxt}, muévete {diffTxt} {diasPalEs}.",
        'dia.mes.nueveCinco': "Desde el {anclaMes}-{mesTxt}, muévete {diffTxt} {diasPalEs}.",
        'dia.mes.marzo': "Desde el 14 de marzo, muévete {diffTxt} {diasPalEs}.",
        'dia.mes.enefeb.bisiesto': "En este año bisiesto, muévete {diffTxt} {diasPalEs} desde el {anclaMes}-{mesTxt}.",
        'dia.mes.enefeb.comun': "Muévete {diffTxt} {diasPalEs} desde el {anclaMes}-{mesTxt}.",
        'dia.salto.inicio': "Empieza el {d1}, que es {w1Es}, y avanza hasta el {d2}.",
        'dia.salto.avance': "Del {d1} al {d2} avanzas {d2} − {d1} = {avance} {diasAvEs}.",
        'dia.salto.siguiente': "Avanza al {dMid} ({wMidEs}) y cuenta {falta} más.",
        'dia.salto.siguiente.pregunta': "Un día después del {d1}, ¿qué día de la semana es el {dMid}?",
        'dia.salto.semana': "Avanza {saltoSem} días y el {dAncla} también será {w1Es}.",
        'dia.salto.semana.pregunta': "Tras avanzar {saltoSem} días, ¿qué día de la semana es el {dAncla}?",
        'dia.salto.resto': "Del {dAncla} al {d2} hay {resto} {diasRestoEs}.",
        'dia.final': "Día: {respEs}.",
      },
    },
    en: {
      nombre: 'Day of the week',
      subtitulo: 'Anchor days (1900–2099)',
      trazo: 'horizontal',
      tecnicas: {
        ancla: {
          nombre: 'Year and month anchor',
          regla: 'Find the year anchor day and shift from the month anchor.',
        },
        completa: {
          nombre: 'Full date (1900–2099)',
          regla: 'Combine century, year, leap years and offset from the month anchor.',
        },
      },
      pasos: {
        'dia.inicio': "For {fechaEn}, start on {anclaSigloEn} and use {yyTxt} from the year.",
        'dia.docenas': "Divide {yy} by 12 to get {docenas} with remainder {resto}.",
        'dia.bisiestos': "Divide {resto} by 4 and keep the whole number ({cuartos}).",
        'dia.ancla': "Add {anclaSiglo} + {docenas} + {resto} + {cuartos} = {sumaAncla}, skip full weeks and count from Sunday (0).",
        'dia.ancla.pregunta': "What day of the week does April 4, {anio} fall on?",
        'dia.mes.par': "From {anclaMes} {mesTxtEn}, move {diffTxt} {diasPalEn}.",
        'dia.mes.nueveCinco': "From {anclaMes} {mesTxtEn}, move {diffTxt} {diasPalEn}.",
        'dia.mes.marzo': "From March 14, move {diffTxt} {diasPalEn}.",
        'dia.mes.enefeb.bisiesto': "In this leap year, move {diffTxt} {diasPalEn} from {anclaMes} {mesTxtEn}.",
        'dia.mes.enefeb.comun': "Move {diffTxt} {diasPalEn} from {anclaMes} {mesTxtEn}.",
        'dia.salto.inicio': "Start on the {d1Ord} ({w1En}) and count forward to the {d2Ord}.",
        'dia.salto.avance': "From the {d1Ord} to the {d2Ord} is {d2} − {d1} = {avance} {diasAvEn}.",
        'dia.salto.siguiente': "Move to the {dMidOrd} ({wMidEn}) and count {falta} more.",
        'dia.salto.siguiente.pregunta': "One day after the {d1Ord}, what day of the week is the {dMidOrd}?",
        'dia.salto.semana': "Go forward {saltoSem} days and the {dAnclaOrd} is also {w1En}.",
        'dia.salto.semana.pregunta': "After {saltoSem} days, what day of the week is the {dAnclaOrd}?",
        'dia.salto.resto': "From the {dAnclaOrd} to the {d2Ord} is {resto} {diasRestoEn}.",
        'dia.final': "Day: {respEn}.",
      },
    },
  },
  tecnicas: [
    { id: 'ancla', generar: generarAncla, pasos: construirPasosFecha },
    { id: 'completa', generar: generarCompleta, pasos: construirPasosFecha },
  ],
  escaleras: [
    // Ronda 1 (nivel 0): solo ancla (saltos de 7 en 7), 1 -> 2 cifras
    [
      { tecnica: 'ancla', nivel: 0, escalon: 1 },
      { tecnica: 'ancla', nivel: 0, escalon: 1 },
      { tecnica: 'ancla', nivel: 0, escalon: 2 },
      { tecnica: 'ancla', nivel: 0, escalon: 2 },
      { tecnica: 'ancla', nivel: 0, escalon: 2 },
      { tecnica: 'ancla', nivel: 0, escalon: 3 },
      { tecnica: 'ancla', nivel: 0, escalon: 3 },
      { tecnica: 'ancla', nivel: 0, escalon: 3 },
    ],
    // Ronda 2: entra completa (nivel 1) tras ancla (nivel 1)
    [
      { tecnica: 'ancla', nivel: 1, escalon: 1 },
      { tecnica: 'ancla', nivel: 1, escalon: 1 },
      { tecnica: 'ancla', nivel: 1, escalon: 1 },
      { tecnica: 'ancla', nivel: 1, escalon: 1 },
      { tecnica: 'completa', nivel: 1, escalon: 1 },
      { tecnica: 'completa', nivel: 1, escalon: 1 },
      { tecnica: 'completa', nivel: 1, escalon: 1 },
      { tecnica: 'completa', nivel: 1, escalon: 1 },
    ],
    // Ronda 3: ancla L2 -> completa L2
    [
      { tecnica: 'ancla', nivel: 2, escalon: 1 },
      { tecnica: 'ancla', nivel: 2, escalon: 1 },
      { tecnica: 'ancla', nivel: 2, escalon: 1 },
      { tecnica: 'ancla', nivel: 2, escalon: 1 },
      { tecnica: 'completa', nivel: 2, escalon: 1 },
      { tecnica: 'completa', nivel: 2, escalon: 1 },
      { tecnica: 'completa', nivel: 2, escalon: 1 },
      { tecnica: 'completa', nivel: 2, escalon: 1 },
    ],
    // Ronda 4: ancla L3 -> completa L3 (incluye siglo 1900 y ene/feb)
    [
      { tecnica: 'ancla', nivel: 3, escalon: 1 },
      { tecnica: 'ancla', nivel: 3, escalon: 1 },
      { tecnica: 'ancla', nivel: 3, escalon: 1 },
      { tecnica: 'ancla', nivel: 3, escalon: 1 },
      { tecnica: 'completa', nivel: 3, escalon: 1 },
      { tecnica: 'completa', nivel: 3, escalon: 1 },
      { tecnica: 'completa', nivel: 3, escalon: 1 },
      { tecnica: 'completa', nivel: 3, escalon: 1 },
    ],
    // Ronda 5: ancla L4 -> completa L4 (1900–2099 y bisiestos)
    [
      { tecnica: 'ancla', nivel: 4, escalon: 1 },
      { tecnica: 'ancla', nivel: 4, escalon: 1 },
      { tecnica: 'ancla', nivel: 4, escalon: 1 },
      { tecnica: 'completa', nivel: 4, escalon: 1 },
      { tecnica: 'completa', nivel: 4, escalon: 1 },
      { tecnica: 'completa', nivel: 4, escalon: 1 },
      { tecnica: 'completa', nivel: 4, escalon: 1 },
      { tecnica: 'completa', nivel: 4, escalon: 1 },
    ],
  ],
};

export default puertaDiaSemana;
