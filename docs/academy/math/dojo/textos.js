/**
 * Textos de interfaz del Dojo (ES / EN). Una frase corta a la vez.
 */

export const TEXTOS = {
  es: {
    titulo: 'Dojo · 13ghosts',
    jugar: 'Jugar',
    puertas: 'Puertas',
    saltarForma: 'Saltar Forma',
    confirmar: 'Cortar',
    pausa: 'Pausa',
    reanudar: 'Seguir',
    sonidoOn: 'Sonido',
    sonidoOff: 'Silencio',
    salirPuertas: 'Elegir puerta',
    otraVez: 'Jugar otra vez',
    siguiente: 'Seguir',
    faseForma: 'Forma',
    faseCombate: 'Combate',
    faseGuardian: 'Guardián',
    faseRepaso: 'Forma · repaso',
    puestoDe: '{n} / {total}',
    guardianRacha: '{n} / {obj}',
    racha: 'Racha {n}',
    velasAria: '{n} de {max} velas encendidas',
    portadaFrase: 'Resuelve la cuenta antes de que te alcance.',
    seleccionFrase: 'Elige una puerta abierta con clic o teclas 1–{n}.',
    seleccionFraseTactil: 'Toca una puerta abierta.',
    selladaFrase: 'Puerta sellada.',
    formaGuia: 'Completa el paso iluminado y pulsa Enter.',
    formaError: 'Prueba otra vez.',
    miraPlaceholder: 'Mira…',
    aciertoFrase: 'Corte limpio.',
    falloIncorrecta: 'Era {resp}. Mira el movimiento.',
    falloTiempo: 'Se cerró el tiempo. Era {resp}.',
    sinVelasFrase: 'Sin velas. Repasa esta técnica y vuelve con tres.',
    guardianEntrada: 'El Guardián. Cinco aciertos seguidos para derribarlo.',
    guardianReinicia: 'La racha vuelve a cero. Cinco seguidos.',
    finTitulo: 'Puerta superada',
    finAntes: 'Antes',
    finDespues: 'Guardián',
    finSinComp: 'Sin comparación (menos de 3 pares con acierto en ambos lados).',
    finMejoro: '{delta} s más rápido ({pares} pares)',
    finIgual: 'Sin cambio ({pares} pares)',
    finEmpeoro: '+{delta} s más lento ({pares} pares)',
    finGuardianStats: 'Guardián: {intentos} intentos · {fallos} fallos',
    pausaFrase: 'En pausa. El reloj está congelado.',
    inputPlaceholder: 'Respuesta',
    anuncioCuenta: 'Cuenta: {texto}',
    anuncioHueco: 'Forma: {texto}. Completa el paso.',
    fuentesNota: 'Métodos clásicos de cálculo mental (Trachtenberg, 1960; cálculo védico y de izquierda a derecha).',
  },
  en: {
    titulo: 'Dojo · 13ghosts',
    jugar: 'Play',
    puertas: 'Gates',
    saltarForma: 'Skip Form',
    confirmar: 'Strike',
    pausa: 'Pause',
    reanudar: 'Resume',
    sonidoOn: 'Sound',
    sonidoOff: 'Muted',
    salirPuertas: 'Choose gate',
    otraVez: 'Play again',
    siguiente: 'Next',
    faseForma: 'Form',
    faseCombate: 'Combat',
    faseGuardian: 'Guardian',
    faseRepaso: 'Form · review',
    puestoDe: '{n} / {total}',
    guardianRacha: '{n} / {obj}',
    racha: 'Streak {n}',
    velasAria: '{n} of {max} candles lit',
    portadaFrase: 'Solve the problem before it reaches you.',
    seleccionFrase: 'Pick an open gate by click or keys 1–{n}.',
    seleccionFraseTactil: 'Tap an open gate.',
    selladaFrase: 'Sealed gate.',
    formaGuia: 'Fill the highlighted step and press Enter.',
    formaError: 'Try again.',
    miraPlaceholder: 'Watch…',
    aciertoFrase: 'Clean strike.',
    falloIncorrecta: 'Answer: {resp}. Watch the move.',
    falloTiempo: 'Time ran out. Answer: {resp}.',
    sinVelasFrase: 'Out of candles. Review this technique and return with three.',
    guardianEntrada: 'The Guardian. Five hits in a row to bring it down.',
    guardianReinicia: 'Streak reset to zero. Five in a row.',
    finTitulo: 'Gate cleared',
    finAntes: 'Before',
    finDespues: 'Guardian',
    finSinComp: 'No comparison (fewer than 3 matched pairs with hits on both sides).',
    finMejoro: '{delta} s faster ({pares} pairs)',
    finIgual: 'No change ({pares} pairs)',
    finEmpeoro: '+{delta} s slower ({pares} pairs)',
    finGuardianStats: 'Guardian: {intentos} attempts · {fallos} misses',
    pausaFrase: 'Paused. Clock frozen.',
    inputPlaceholder: 'Answer',
    anuncioCuenta: 'Problem: {texto}',
    anuncioHueco: 'Form: {texto}. Complete the step.',
    fuentesNota: 'Classic mental math methods (Trachtenberg, 1960; Vedic and left-to-right arithmetic).',
  },
};

export function interpolar(plantilla, datos = {}) {
  if (!plantilla) return '';
  return plantilla.replace(/\{(\w+)\}/g, (_, k) => (datos[k] !== undefined && datos[k] !== null ? String(datos[k]) : ''));
}

export function textoPaso(puerta, idioma, paso) {
  if (!puerta || !paso) return '';
  const pack = puerta.textos[idioma] || puerta.textos.es;
  const tpl = pack?.pasos?.[paso.clave] || '';
  return interpolar(tpl, paso.datos || {});
}

export function textoPregunta(puerta, idioma, paso) {
  if (!puerta || !paso) return '';
  const pack = puerta.textos[idioma] || puerta.textos.es;
  const clave = paso.pregunta || paso.clave;
  const tpl = pack?.pasos?.[clave] || '';
  return interpolar(tpl, paso.datos || {});
}
