/**
 * Textos bilingües ES/EN para Dojo Code («banana»).
 * Frases breves de una línea; claves alineadas con claves.md de Turing.
 * Los nombres de variables (de, sig, tabla, letras) se mantienen iguales en ambos idiomas.
 */

export const TEXTOS = {
  es: {
    tituloDoc: 'Dojo Code · banana · 13ghosts',
    kicker: 'DOJO CODE · BANANA',
    portadaTitulo: 'Enséñale una palabra a una máquina.',
    jugar: 'Empezar',
    seguirEnReto: 'Seguir en el reto {n}',
    empezarNuevo: 'Empezar de nuevo',
    puestoDe: 'Reto {n} de {total}',
    puestoCorto: '{n} / {total}',
    guiado: 'Guiado',
    calma: 'Con calma',
    comprobar: 'Comprobar',
    siguientePaso: 'Siguiente paso',
    probarParecida: 'Probar una parecida',
    dejarEscribir: 'Dejar escribir',
    sortearTodo: 'Sortear de la bolsa',
    verProgramaCompleto: 'Ver programa completo',
    verSoloBucle: 'Ver solo el bucle',
    nada: 'nada',
    finEtiqueta: 'FIN',
    sonidoOn: 'Silenciar sonido',
    sonidoOff: 'Activar sonido',
    cambiarIdioma: 'Switch to English',
    idiomaBtn: 'ES',
    borrarAvance: 'Borrar avance',
    confirmarBorrar: 'Sí, borrar',
    cancelar: 'Cancelar',
    avanceGuardado: 'Avance guardado: reto {n} de 8.',
    avanceCompleto: 'Partida «banana» completada.',
    volverDojos: '← Dojos',
    volverDojosAria: 'Volver a la portada de Dojos',
    volverPortada: '← banana',
    volverPortadaAria: 'Volver a la portada de banana',
    bolsaVacia: 'Toca o arrastra fichas aquí',
    quitarFicha: 'Quitar ficha {simbolo}',
    agregarFicha: 'Meter ficha {simbolo} en la bolsa de {letra}',
    bolsaDe: 'Bolsa de «{letra}»',

    // Enunciados de una línea (reto 2 sin regalar la respuesta; reto 6 y códigos por hueco)
    enunciado: {
      1: 'Toca cada «{objetivo}» en el aire.',
      2: '¿Qué letra sigue a cada «{objetivo}»?',
      3: 'Deja escribir al modelo sin FIN. ¿Por qué no para?',
      4: 'Con FIN al final, mete en la bolsa lo que sigue a «{letra}».',
      5: 'Sortea fichas de la bolsa. ¿Qué ficha lo detiene?',
      6: 'Pon en cada bolsa lo que sigue a esa letra. Solo la última letra añade FIN.',
      indice: 'Completa el índice en {lang} comparando con Python.',
      linea: 'Completa la línea en {lang} para contar «{palabra}».',
      orden: 'Elige el bucle correcto en {lang} para «{palabra}».',
    },

    // Premios de 1 segundo al acertar
    premio: {
      1: 'Viste cada «{objetivo}» y su hilo.',
      2: 'La última no tiene letra siguiente.',
      3: 'Exacto: sin marca de fin repite sin parar.',
      4: 'Bolsa de «{letra}» lista: {resumen}.',
      5: '¡Paró con FIN! Predecir es sortear lo contado.',
      '5_tope': '¡Correcto! FIN detiene el modelo. Esta vez llegamos al límite de 24 pasos.',
      '5_sinTirada': '¡Correcto! Cuando sale FIN, el modelo se detiene.',
      6: 'Tabla completa de «{palabra}» lista.',
      indice: 'Índice correcto en {lang}.',
      linea: 'Tu programa en {lang} cuenta «{palabra}» bien.',
      orden: 'Bucle correcto en {lang} para «{palabra}».',
    },

    opciones: {
      sin_fin: 'Nunca vio un final; solo repite los pares que contó.',
      muy_larga: 'La palabra original tiene demasiadas letras.',
      sin_memoria: 'El modelo olvidó la palabra original.',
    },

    faltaEjecutar: 'Pulsa primero para ver qué escribe el modelo.',
    faltaElegir: 'Elige una opción antes de comprobar.',
    errorGenerico: 'Casi. Mira la escena paso a paso.',
    errorFaltaUno: 'Falta 1 ficha {simbolo} en la bolsa de «{de}».',
    errorFaltaVarios: 'Faltan {n} fichas {simbolo} en la bolsa de «{de}».',
    errorSobraUno: 'Sobra 1 ficha {simbolo} en la bolsa de «{de}».',
    errorSobraVarios: 'Sobran {n} fichas {simbolo} en la bolsa de «{de}».',
    errorIndiceFalta: 'Falta tocar una «{objetivo}» arriba.',
    errorIndiceSobra: 'Tocaste una letra que no es «{objetivo}».',
    errorPosicion: 'Mira el hilo marcado desde «{objetivo}».',

    // Claves de pasos de motor/retos.js (claves.md)
    pasos: {
      'reto.1.leer': 'Mira cada letra de «{palabra}» y busca la «{objetivo}».',
      'reto.1.contar': 'La «{objetivo}» aparece {veces} veces.',
      'reto.2.mirar': 'Después de cada «{objetivo}» en «{palabra}», mira qué letra viene.',
      'reto.2.ultima': 'La última «{objetivo}» está al final: no tiene letra siguiente.',
      'reto.3.bucle': 'Sin marca de fin, repite lo contado: «{muestra}…».',
      'reto.3.razon': 'En banana, sin FIN, la a lleva a n y la n vuelve a a.',
      'reto.3.razonOtra': 'En «{palabra}», sin FIN, los pares repiten el ciclo sin ver un final.',
      'reto.4.agregarFin': 'Pon FIN al cierre de «{palabra}» para contar cuándo termina.',
      'reto.4.contarFila': 'Cuenta las {total} salidas de «{letra}», incluyendo FIN.',
      'reto.5.sorteo': 'Cada paso saca una ficha al azar de la bolsa de esa letra.',
      'reto.5.parada': 'Salió FIN y se detuvo: «{muestra}».',
      'reto.5.tope': 'Cortamos tras 24 pasos sin que saliera FIN: «{muestra}…».',
      'reto.5.sinTirada': 'Cuando sale FIN en el sorteo, el modelo se detiene.',
      'reto.6.pares': 'Recorre «{palabra}» par por par y llena cada bolsa.',
      'reto.6.ultimoFin': 'La última letra («{ultima}») siempre lleva una ficha FIN.',
      'reto.7.comparar': 'Compara la línea resaltada en Python con su pareja en {lenguaje}.',
      'reto.7.verificar': 'Comprueba cómo cuenta los pares de «{palabra}».',
      'reto.8.comparar': 'Mira cómo suma Python y completa la línea en {lenguaje}.',
      'reto.8.verificar': 'Comprueba la tabla que produce con «{palabra}».',
    },

    notas: {
      'trad.nota.go.slices': 'Go: orden recuerda las letras y subOrden lo que sigue a cada una, en orden de aparición.',
      'trad.nota.rust.propiedad': 'Rust: &letras[i] presta sin copiar; .clone() copia al guardar.',
      'trad.nota.cpp.vector': 'C++: vector declara su tipo y .at() revisa límites.',
    },
    notaVarsCorta: '',

    errCodigo: {
      'trad.err.indice.mismo': 'El índice i lee la misma letra actual, no la siguiente.',
      'trad.err.indice.anterior': 'El índice i - 1 mira atrás y se sale en la primera letra.',
      'trad.err.indice.salto': 'El índice i + 2 se salta una letra y desborda al final.',
      'trad.err.linea.sobrescribe': 'Poner = 1 borra el conteo en vez de sumar 1.',
      'trad.err.linea.doble': 'Sumar 2 cuenta el doble cada vez que el par se repite.',
      'trad.err.linea.invertido': 'Intercambiar de y sig cuenta el par al revés.',
      'trad.err.linea.baseUno': 'Empezar en 1 antes de sumar 1 cuenta 2 la primera vez.',
      'trad.err.linea.rustDesref': 'En Rust, n es referencia (&mut usize): usa *n += 1.',
      'trad.err.linea.cppTipo': 'first es la letra (string); el conteo está en second.',
      'trad.err.orden.desborde': 'Sin - 1, el bucle se sale al pedir i + 1.',
      'trad.err.orden.saltaInicio': 'Empezar en 1 se salta el primer par.',
      'trad.err.orden.sinFin': 'Restar 2 pierde el par hacia FIN.',
      'trad.err.generico': 'Esa opción falla al compilar o cambia la tabla.',
    },

    simErrorCompilar: 'Error al compilar en línea {linea}.',
    simErrorIndice: 'Índice fuera de rango en línea {linea}.',
    tablaSalida: '«{palabra}» →',
    finTitulo: 'Construiste tu primer modelo.',
    finSub: 'Contaste pares, añadiste FIN y leíste el mismo código en otro lenguaje.',
    finSeguir: 'Seguir con otro lenguaje',
    finOtraVez: 'Jugar otra vez',
  },

  en: {
    tituloDoc: 'Dojo Code · banana · 13ghosts',
    kicker: 'DOJO CODE · BANANA',
    portadaTitulo: 'Teach a word to a machine.',
    jugar: 'Start',
    seguirEnReto: 'Continue at step {n}',
    empezarNuevo: 'Start over',
    puestoDe: 'Challenge {n} of {total}',
    puestoCorto: '{n} / {total}',
    guiado: 'Guided',
    calma: 'At your pace',
    comprobar: 'Check',
    siguientePaso: 'Next step',
    probarParecida: 'Try a similar one',
    dejarEscribir: 'Let it write',
    sortearTodo: 'Draw from bag',
    verProgramaCompleto: 'Show full program',
    verSoloBucle: 'Focus on loop',
    nada: 'nothing',
    finEtiqueta: 'END',
    sonidoOn: 'Mute sound',
    sonidoOff: 'Enable sound',
    cambiarIdioma: 'Cambiar a español',
    idiomaBtn: 'EN',
    borrarAvance: 'Reset progress',
    confirmarBorrar: 'Yes, reset',
    cancelar: 'Cancel',
    avanceGuardado: 'Progress saved: challenge {n} of 8.',
    avanceCompleto: '"banana" run completed.',
    volverDojos: '← Dojos',
    volverDojosAria: 'Back to Dojos home',
    volverPortada: '← banana',
    volverPortadaAria: 'Back to banana home',
    bolsaVacia: 'Tap or drag tokens here',
    quitarFicha: 'Remove {simbolo} token',
    agregarFicha: 'Drop {simbolo} into {letra} bag',
    bolsaDe: 'Bag for "{letra}"',

    enunciado: {
      1: 'Tap every "{objetivo}" in the air.',
      2: 'What letter follows each "{objetivo}"?',
      3: 'Let the model write without END. Why won’t it stop?',
      4: 'With END at the end, drop what follows "{letra}" into the bag.',
      5: 'Draw tokens from the bag. Which token stops it?',
      6: 'Put what follows each letter in its bag. Only the last letter adds END.',
      indice: 'Complete the index in {lang} by comparing with Python.',
      linea: 'Complete the line in {lang} to count "{palabra}".',
      orden: 'Pick the right loop in {lang} for "{palabra}".',
    },

    premio: {
      1: 'Spotted every "{objetivo}" and its thread.',
      2: 'The last one has no next letter.',
      3: 'Right: without an end mark it loops forever.',
      4: 'Bag for "{letra}" ready: {resumen}.',
      5: 'Stopped with END! Predicting is drawing from counts.',
      '5_tope': 'Correct! END stops the model. This time we reached the 24-step limit.',
      '5_sinTirada': 'Correct! When END is drawn, the model stops.',
      6: 'Full table for "{palabra}" ready.',
      indice: 'Correct index in {lang}.',
      linea: 'Your {lang} code counts "{palabra}" right.',
      orden: 'Correct loop in {lang} for "{palabra}".',
    },

    opciones: {
      sin_fin: 'It never saw an end; it only repeats the pairs it counted.',
      muy_larga: 'The original word has too many letters.',
      sin_memoria: 'The model forgot the original word.',
    },

    faltaEjecutar: 'Tap first to watch what the model writes.',
    faltaElegir: 'Pick an option before checking.',
    errorGenerico: 'Almost. Let’s check the scene step by step.',
    errorFaltaUno: 'Missing 1 {simbolo} token in the "{de}" bag.',
    errorFaltaVarios: 'Missing {n} {simbolo} tokens in the "{de}" bag.',
    errorSobraUno: '1 extra {simbolo} token in the "{de}" bag.',
    errorSobraVarios: '{n} extra {simbolo} tokens in the "{de}" bag.',
    errorIndiceFalta: 'You missed an "{objetivo}" above.',
    errorIndiceSobra: 'You tapped a letter that is not "{objetivo}".',
    errorPosicion: 'Look at the highlighted thread from "{objetivo}".',

    pasos: {
      'reto.1.leer': 'Look through "{palabra}" and spot every "{objetivo}".',
      'reto.1.contar': '"{objetivo}" appears {veces} times.',
      'reto.2.mirar': 'After each "{objetivo}" in "{palabra}", look at the next letter.',
      'reto.2.ultima': 'The last "{objetivo}" is at the end: there is no next letter.',
      'reto.3.bucle': 'Without an end marker, it repeats what it counted: "{muestra}…".',
      'reto.3.razon': 'In banana, without END, a leads to n and n leads back to a.',
      'reto.3.razonOtra': 'In "{palabra}", without END, the pairs loop without seeing a stop marker.',
      'reto.4.agregarFin': 'Put END after "{palabra}" so the table counts when to stop.',
      'reto.4.contarFila': 'Count all {total} transitions from "{letra}", including END.',
      'reto.5.sorteo': 'Each step draws a random token from that letter’s bag.',
      'reto.5.parada': 'END came up and it stopped: "{muestra}".',
      'reto.5.tope': 'Cut off after 24 steps without drawing END: "{muestra}…".',
      'reto.5.sinTirada': 'When END is drawn, the model stops.',
      'reto.6.pares': 'Walk "{palabra}" pair by pair and fill each bag.',
      'reto.6.ultimoFin': 'The last letter ("{ultima}") always adds an END token.',
      'reto.7.comparar': 'Compare the highlighted Python line with its match in {lenguaje}.',
      'reto.7.verificar': 'Check how it counts the pairs of "{palabra}".',
      'reto.8.comparar': 'See how Python adds to tabla and complete the line in {lenguaje}.',
      'reto.8.verificar': 'Check the table it outputs for "{palabra}".',
    },

    notas: {
      'trad.nota.go.slices': 'Go: orden tracks letters and subOrden what follows each, in order of appearance. (de = current, sig = next, tabla = counts)',
      'trad.nota.rust.propiedad': 'Rust: &letras[i] borrows without copying; .clone() stores a copy. (de = current, sig = next, tabla = counts)',
      'trad.nota.cpp.vector': 'C++: vector declares exact types and .at() checks bounds. (de = current, sig = next, tabla = counts)',
    },
    notaVarsCorta: 'de = current, sig = next, tabla = counts',

    errCodigo: {
      'trad.err.indice.mismo': 'Index i reads the current letter again, not the next one.',
      'trad.err.indice.anterior': 'Index i - 1 looks backward and goes out of bounds at start.',
      'trad.err.indice.salto': 'Index i + 2 skips a letter and overflows at the end.',
      'trad.err.linea.sobrescribe': 'Setting = 1 overwrites the count instead of adding 1.',
      'trad.err.linea.doble': 'Adding 2 double-counts every repeated pair.',
      'trad.err.linea.invertido': 'Swapping de and sig counts the pair backward.',
      'trad.err.linea.baseUno': 'Starting from 1 before adding 1 counts 2 the first time.',
      'trad.err.linea.rustDesref': 'In Rust, n is a reference (&mut usize): use *n += 1.',
      'trad.err.linea.cppTipo': 'first is the letter (string); the count is in second.',
      'trad.err.orden.desborde': 'Without - 1, the loop overflows on i + 1.',
      'trad.err.orden.saltaInicio': 'Starting at 1 skips the first pair.',
      'trad.err.orden.sinFin': 'Subtracting 2 drops the pair into END.',
      'trad.err.generico': 'That option fails to compile or changes the table.',
    },

    simErrorCompilar: 'Compile error on line {linea}.',
    simErrorIndice: 'Index out of bounds on line {linea}.',
    tablaSalida: '"{palabra}" →',
    finTitulo: 'You built your first model.',
    finSub: 'You counted pairs, added END, and read the same algorithm in another language.',
    finSeguir: 'Continue with another language',
    finOtraVez: 'Play again',
  },
};

export function interpolar(tpl, datos = {}) {
  return String(tpl || '').replace(/\{([a-zA-Z0-9_]+)\}/g, (_, k) =>
    Object.prototype.hasOwnProperty.call(datos, k) ? String(datos[k]) : `{${k}}`,
  );
}

export function formatearPremioReto4(letra, fila, lang = 'es', finChar = '\u0003') {
  const t = TEXTOS[lang] || TEXTOS.es;
  const entradas = Object.entries(fila || {});
  const partes = entradas.map(([sim, n]) => {
    const etiq = sim === finChar ? t.finEtiqueta : (lang === 'en' ? `"${sim}"` : `«${sim}»`);
    return lang === 'en' ? `${n} of ${etiq}` : `${n} de ${etiq}`;
  });
  const conj = lang === 'en' ? ' and ' : ' y ';
  const resumen = partes.length > 1
    ? `${partes.slice(0, -1).join(', ')}${conj}${partes[partes.length - 1]}`
    : (partes[0] || '');
  return interpolar(t.premio[4], { letra, resumen });
}

export function textoPasoReto5(genResultado, lang = 'es') {
  const t = TEXTOS[lang] || TEXTOS.es;
  if (!genResultado) return t.pasos['reto.5.sinTirada'];
  if (genResultado.paro === 'fin') {
    return interpolar(t.pasos['reto.5.parada'], { muestra: genResultado.texto });
  }
  return interpolar(t.pasos['reto.5.tope'], { muestra: genResultado.texto });
}

export function textoPremioReto5(genResultado, lang = 'es') {
  const t = TEXTOS[lang] || TEXTOS.es;
  if (!genResultado) return t.premio['5_sinTirada'];
  if (genResultado.paro === 'fin') return t.premio[5];
  return t.premio['5_tope'];
}

export function notaLenguajeCodigo(comentarioClave, { lang = 'es', esMovil = false, programaCompleto = false } = {}) {
  const t = TEXTOS[lang] || TEXTOS.es;
  if (!comentarioClave || !t.notas[comentarioClave]) return '';
  if (!esMovil || programaCompleto) return t.notas[comentarioClave];
  return t.notaVarsCorta || '';
}
