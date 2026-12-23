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

function construirPasosFecha(cuenta) {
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

function generarAncla(rng, nivel) {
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
        'dia.inicio': 'Siglo {siglo} ({anclaSigloEs}) y terminación {yyTxt} en {fecha}.',
        'dia.docenas': '12 cabe {docenas} {vezEs} en {yy} y {sobraEs} {resto}.',
        'dia.bisiestos': 'En el sobrante ({resto}) hay {cuartos} {bisEs}.',
        'dia.ancla': 'Suma {anclaSiglo} + {docenas} + {resto} + {cuartos} = {sumaAncla} y quita sietes.',
        'dia.ancla.pregunta': '¿Qué día ancla corresponde al año {anio}? (residuo 0 = domingo, 1 = lunes…; el número del botón es solo atajo)',
        'dia.mes.par': 'Mes par ({mes}/{mes}): el ancla es {anclaMes}-{mesTxt}; ajusta {diffTxt} {diasPalEs}.',
        'dia.mes.nueveCinco': 'Regla «9 a 5 en 7-11»: el ancla es {anclaMes}-{mesTxt}; ajusta {diffTxt} {diasPalEs}.',
        'dia.mes.marzo': 'Marzo ancla en 14-mar; ajusta {diffTxt} {diasPalEs}.',
        'dia.mes.enefeb.bisiesto': '{anio} es bisiesto (enero 4, febrero 29): ancla {anclaMes}-{mesTxt}; ajusta {diffTxt} {diasPalEs}.',
        'dia.mes.enefeb.comun': '{anio} es común (enero 3, febrero 28): ancla {anclaMes}-{mesTxt}; ajusta {diffTxt} {diasPalEs}.',
        'dia.final': 'Día: {respEs}.',
      },
    },
    en: {
      nombre: 'Day of the Week',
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
        'dia.inicio': 'Century {siglo} ({anclaSigloEn}) and year ending {yyTxt} in {fechaEn}.',
        'dia.docenas': '12 fits {docenas} {vezEn} into {yy} with {resto} left over.',
        'dia.bisiestos': 'Inside the remainder ({resto}) there are {cuartos} {bisEn}.',
        'dia.ancla': 'Add {anclaSiglo} + {docenas} + {resto} + {cuartos} = {sumaAncla} and cast out sevens.',
        'dia.ancla.pregunta': 'Which anchor day corresponds to {anio}? (remainder 0 = Sunday, 1 = Monday…; button number is only a shortcut)',
        'dia.mes.par': 'Even month ({mes}/{mes}): anchor is {anclaMes}-{mesTxtEn}; shift {diffTxt} {diasPalEn}.',
        'dia.mes.nueveCinco': 'Rule "9-to-5 at 7-11": anchor is {anclaMes}-{mesTxtEn}; shift {diffTxt} {diasPalEn}.',
        'dia.mes.marzo': 'March anchors on 14-Mar; shift {diffTxt} {diasPalEn}.',
        'dia.mes.enefeb.bisiesto': '{anio} is a leap year (Jan 4, Feb 29): anchor {anclaMes}-{mesTxtEn}; shift {diffTxt} {diasPalEn}.',
        'dia.mes.enefeb.comun': '{anio} is a common year (Jan 3, Feb 28): anchor {anclaMes}-{mesTxtEn}; shift {diffTxt} {diasPalEn}.',
        'dia.final': 'Day: {respEn}.',
      },
    },
  },
  tecnicas: [
    { id: 'ancla', generar: generarAncla, pasos: construirPasosFecha },
    { id: 'completa', generar: generarCompleta, pasos: construirPasosFecha },
  ],
};

export default puertaDiaSemana;
