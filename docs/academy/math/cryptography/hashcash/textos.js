/**
 * Textos de la lección «El sello que cuesta» en español e inglés.
 * Ambas ramas (es y en) mantienen exactamente las mismas claves.
 */

export const ESCENAS_META = [
  { id: 1, lista: true },
  { id: 2, lista: true },
  { id: 3, lista: true },
  { id: 4, lista: false },
  { id: 5, lista: false },
  { id: 6, lista: false },
  { id: 7, lista: false },
];

export const TEXTOS = {
  es: {
    tituloPagina: 'El sello que cuesta · Cryptography · 13ghosts Academy',
    volverAcademy: '← Cryptography',
    navEscenasAria: 'Escenas de la lección',
    escenaDe: 'Escena {n} de 7',
    idiomaEtiqueta: 'ES',
    idiomaAria: 'Switch to English',
    anterior: '← Anterior',
    siguiente: 'Siguiente →',
    privacidad: 'Todo se calcula en tu navegador; nada sale de tu equipo.',
    escenaPendienteAviso: 'Esta escena llega en la siguiente entrega. Mientras tanto, prueba la escena central:',
    irEscena3: 'Ir a la escena 3: Acuña tu sello',
    escenasTitulos: {
      1: 'La huella',
      2: 'Tres herramientas',
      3: 'Acuña tu sello',
      4: 'Es una lotería',
      5: 'El correo de hoy',
      6: 'El puente a Bitcoin',
      7: 'Tu mapa',
    },
    e1: {
      kicker: 'FUNCIÓN HASH · SHA-1 (160 BITS)',
      titulo: 'La huella',
      frase: 'Un hash resume cualquier texto en 160 bits fijos. Cambia una sola letra y mira cuántos bits saltan.',
      inputLabel: 'Texto a resumir',
      placeholder: 'Escribe una palabra…',
      btnMutar: 'Cambiar 1 letra',
      metricaCambio: 'Avalancha',
      cierreBase: 'No se puede volver atrás: del resumen no se recupera la palabra.',
      cierreAvalancha: '{cambiados} de 160 bits cambiaron ({pct}%). No se puede volver atrás.',
      respaldoNota: 'Vista plana (sin WebGL): 160 bits reales de SHA-1.',
    },
    e2: {
      kicker: 'HASH · CIFRAR · FIRMAR',
      titulo: 'Tres herramientas',
      puertas: { hash: 'Hash', cifrar: 'Cifrar', firmar: 'Firmar' },
      preguntas: {
        revertir: '¿Cuál de las tres se puede revertir con una clave?',
        esconder: '¿Cuál esconde el mensaje para que nadie más lo lea?',
        quien: '¿Cuál dice quién lo envió sin esconder el texto?',
      },
      explicaciones: {
        revertir: 'Cifrar (AES-GCM) transforma y revierte con clave. El hash es de un solo sentido.',
        esconder: 'Cifrar protege la confidencialidad. Firmar deja el texto legible.',
        quien: 'Firmar (ECDSA) prueba autoría e integridad con clave privada y pública.',
      },
      bien: 'Correcto.',
      mal: 'Casi.',
      avisoWebCrypto: 'Las tres salidas se calcularon en tu navegador (SHA-1, AES-GCM y ECDSA reales).',
      avisoInicial: 'Elige una puerta para responder.',
      siguientePregunta: 'Siguiente pregunta →',
      reiniciar: 'Volver a probar ({ok}/3)',
    },
    e3: {
      kicker: 'HASHCASH v1 · SHA-1 REAL',
      titulo: 'Acuña tu sello',
      frase: 'Busca un contador (nonce) cuyo SHA-1 empiece con {bits} ceros. Crear cuesta trabajo; verificar, un solo hash.',
      dificultad: 'Ceros al inicio',
      bitsUnidad: '{bits} bits',
      promedio: '≈ 2^{bits} = {esperado} intentos',
      btnCambiarRecurso: 'Cambiar destinatario',
      recursoLabel: 'Para',
      recursoPlaceholder: 'k@ejemplo.test',
      btnPaso: 'Un intento',
      btnBuscar: 'Que busque sola',
      btnCancelar: 'Cancelar',
      btnVerificar: 'Verificar (1 hash)',
      btnVerificando: 'Midiendo verificación…',
      btnOtro: 'Probar otro',
      estadoListo: 'Toca «Un intento» para probar un hash real a mano, o «Que busque sola» para lanzar el trabajador.',
      estadoPaso: 'Intento #{intentos} (nonce {contador}): cayeron {ceros} de {bits} ceros. Récord: {mejor}/{bits}.',
      estadoMinando: 'Buscando con SHA-1 real… récord en la fila: {mejor}/{bits} ceros.',
      estadoCancelado: 'Detenido tras {intentos} intentos reales (récord: {mejor}/{bits} ceros).',
      estadoAcunado: '¡Sello acuñado en {intentos} intentos! {ceros} ceros al inicio. Toca cada campo para leerlo.',
      estadoVerificadoOk: 'Válido en un solo hash SHA-1 ({ceros} ceros). Esto demuestra cómputo, no identidad ni honestidad.',
      estadoVerificadoMal: 'El sello no verifica.',
      metricaIntentos: 'Intentos',
      metricaRecord: 'Récord',
      metricaVel: 'Ritmo',
      metricaAcunar: 'Crear ({intentos} hashes)',
      metricaVerificar: 'Verificar (1 hash)',
      metricaPromRep: 'promedio de {reps} repeticiones',
      metricaRazon: '{veces}× más rápido verificar',
      campos: {
        ver: { nombre: 'Versión', desc: '1 = formato Hashcash v1 (extensible, sobre SHA-1).' },
        bits: { nombre: 'Bits', desc: 'Ceros iniciales exigidos en el hash SHA-1.' },
        fecha: { nombre: 'Fecha', desc: 'Fecha UTC (AAMMDD) para caducar sellos viejos.' },
        recurso: { nombre: 'Recurso', desc: 'Destinatario: impide reutilizar este sello en otro buzón.' },
        ext: { nombre: 'Extensión', desc: 'Campo opcional reservado (vacío aquí).' },
        azar: { nombre: 'Azar', desc: 'Cadena aleatoria en Base64 para evitar choques entre remitentes.' },
        contador: { nombre: 'Contador', desc: 'El nonce en Base64 que se probó hasta lograr los ceros.' },
      },
      respaldoNota: 'Vista plana (sin WebGL): los 160 bits siguen siendo reales.',
    },
  },
  en: {
    tituloPagina: 'The Stamp That Costs · Cryptography · 13ghosts Academy',
    volverAcademy: '← Cryptography',
    navEscenasAria: 'Lesson scenes',
    escenaDe: 'Scene {n} of 7',
    idiomaEtiqueta: 'EN',
    idiomaAria: 'Cambiar a español',
    anterior: '← Previous',
    siguiente: 'Next →',
    privacidad: 'Everything runs in your browser; nothing leaves your device.',
    escenaPendienteAviso: 'This scene arrives in the next milestone. Meanwhile, try the core scene:',
    irEscena3: 'Go to scene 3: Mint your stamp',
    escenasTitulos: {
      1: 'The fingerprint',
      2: 'Three tools',
      3: 'Mint your stamp',
      4: 'It is a lottery',
      5: 'Today’s email',
      6: 'The bridge to Bitcoin',
      7: 'Your map',
    },
    e1: {
      kicker: 'HASH FUNCTION · SHA-1 (160 BITS)',
      titulo: 'The fingerprint',
      frase: 'A hash condenses any text into 160 fixed bits. Change one letter and watch how many bits flip.',
      inputLabel: 'Text to hash',
      placeholder: 'Type a word…',
      btnMutar: 'Change 1 letter',
      metricaCambio: 'Avalanche',
      cierreBase: 'You cannot go back: the original word cannot be recovered from the digest.',
      cierreAvalancha: '{cambiados} of 160 bits flipped ({pct}%). You cannot go back.',
      respaldoNota: 'Flat view (no WebGL): 160 real SHA-1 bits.',
    },
    e2: {
      kicker: 'HASH · ENCRYPT · SIGN',
      titulo: 'Three tools',
      puertas: { hash: 'Hash', cifrar: 'Encrypt', firmar: 'Sign' },
      preguntas: {
        revertir: 'Which of the three can be reversed with a key?',
        esconder: 'Which hides the message so nobody else can read it?',
        quien: 'Which proves who sent it without hiding the text?',
      },
      explicaciones: {
        revertir: 'Encryption (AES-GCM) reverses with a key. A hash is strictly one-way.',
        esconder: 'Encryption provides confidentiality. Signing leaves the message readable.',
        quien: 'Signing (ECDSA) proves authorship and integrity using private/public keys.',
      },
      bien: 'Right.',
      mal: 'Not quite.',
      avisoWebCrypto: 'All three outputs ran live in your browser (real SHA-1, AES-GCM, and ECDSA).',
      avisoInicial: 'Pick a door to answer.',
      siguientePregunta: 'Next question →',
      reiniciar: 'Try again ({ok}/3)',
    },
    e3: {
      kicker: 'HASHCASH v1 · REAL SHA-1',
      titulo: 'Mint your stamp',
      frase: 'Find a counter (nonce) whose SHA-1 starts with {bits} zeros. Minting costs work; verifying takes one hash.',
      dificultad: 'Leading zeros',
      bitsUnidad: '{bits} bits',
      promedio: '≈ 2^{bits} = {esperado} tries',
      btnCambiarRecurso: 'Change recipient',
      recursoLabel: 'For',
      recursoPlaceholder: 'k@ejemplo.test',
      btnPaso: 'One try',
      btnBuscar: 'Run automatically',
      btnCancelar: 'Cancel',
      btnVerificar: 'Verify (1 hash)',
      btnVerificando: 'Measuring verification…',
      btnOtro: 'Try another',
      estadoListo: 'Tap “One try” to test a single real hash by hand, or “Run automatically” to launch the worker.',
      estadoPaso: 'Try #{intentos} (nonce {contador}): landed {ceros} of {bits} zeros. Best: {mejor}/{bits}.',
      estadoMinando: 'Searching with real SHA-1… best in row: {mejor}/{bits} zeros.',
      estadoCancelado: 'Stopped after {intentos} real tries (best: {mejor}/{bits} zeros).',
      estadoAcunado: 'Stamp minted in {intentos} tries! {ceros} leading zeros. Tap any field to inspect it.',
      estadoVerificadoOk: 'Valid in one SHA-1 hash ({ceros} zeros). Work proves computation, not identity or honesty.',
      estadoVerificadoMal: 'The stamp failed verification.',
      metricaIntentos: 'Tries',
      metricaRecord: 'Best',
      metricaVel: 'Rate',
      metricaAcunar: 'Mint ({intentos} hashes)',
      metricaVerificar: 'Verify (1 hash)',
      metricaPromRep: 'average of {reps} runs',
      metricaRazon: '{veces}× faster to verify',
      campos: {
        ver: { nombre: 'Version', desc: '1 = Hashcash v1 format (extensible, using SHA-1).' },
        bits: { nombre: 'Bits', desc: 'Leading zero bits required in the SHA-1 hash.' },
        fecha: { nombre: 'Date', desc: 'UTC date (YYMMDD) so receivers can expire old stamps.' },
        recurso: { nombre: 'Resource', desc: 'Recipient: prevents reusing this stamp for another inbox.' },
        ext: { nombre: 'Extension', desc: 'Optional reserved field (empty here).' },
        azar: { nombre: 'Random', desc: 'Random Base64 salt to avoid collisions across senders.' },
        contador: { nombre: 'Counter', desc: 'The Base64 nonce incremented until the zeros appeared.' },
      },
      respaldoNota: 'Flat view (no WebGL): all 160 bits are still real.',
    },
  },
};

export function plantilla(texto, vars = {}) {
  return String(texto).replace(/\{(\w+)\}/g, (_, k) => (k in vars ? String(vars[k]) : `{${k}}`));
}

export function formatearNumero(n, idioma) {
  return Math.round(n).toLocaleString(idioma === 'en' ? 'en-US' : 'es-MX');
}

export function formatearMs(ms, idioma) {
  const loc = idioma === 'en' ? 'en-US' : 'es-MX';
  if (ms < 1) return `${(ms * 1000).toLocaleString(loc, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} µs`;
  if (ms < 100) return `${ms.toLocaleString(loc, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} ms`;
  if (ms < 1000) return `${Math.round(ms).toLocaleString(loc)} ms`;
  return `${(ms / 1000).toLocaleString(loc, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} s`;
}

export function formatearUs(us, idioma) {
  const loc = idioma === 'en' ? 'en-US' : 'es-MX';
  if (us < 10) return `${us.toLocaleString(loc, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} µs`;
  if (us < 1000) return `${us.toLocaleString(loc, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} µs`;
  return formatearMs(us / 1000, idioma);
}
