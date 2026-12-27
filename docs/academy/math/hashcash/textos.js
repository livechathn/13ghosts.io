/**
 * Textos de la lección «El sello que cuesta» en español e inglés.
 * Ambas ramas (es y en) mantienen exactamente las mismas claves.
 */

export const ESCENAS_META = [
  { id: 1, lista: false },
  { id: 2, lista: false },
  { id: 3, lista: true },
  { id: 4, lista: false },
  { id: 5, lista: false },
  { id: 6, lista: false },
  { id: 7, lista: false },
];

export const TEXTOS = {
  es: {
    tituloPagina: 'El sello que cuesta · Hashcash y Bitcoin · 13ghosts Academy',
    volverAcademy: '← Academy',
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
    e3: {
      kicker: 'HASHCASH v1 · SHA-1 REAL',
      titulo: 'Acuña tu sello',
      frase: 'Busca un contador (nonce) cuyo hash SHA-1 empiece con {bits} bits en cero. Crear cuesta trabajo; comprobar, un solo hash.',
      dificultad: 'Ceros al inicio',
      bitsUnidad: '{bits} bits',
      promedio: 'Promedio: 2^{bits} = {esperado} intentos',
      recursoLabel: 'Para',
      recursoPlaceholder: 'k@ejemplo.test',
      btnAcunar: 'Acuñar sello',
      btnCancelar: 'Cancelar',
      btnVerificar: 'Verificar (1 hash)',
      btnOtro: 'Acuñar otro',
      estadoListo: 'Vista previa del intento 0. El marco marca los {bits} bits que deben caer en 0.',
      estadoMinando: 'Probando hashes reales… récord actual: {mejor}/{bits} ceros.',
      estadoCancelado: 'Cancelado tras {intentos} intentos reales.',
      estadoAcunado: '¡Sello acuñado! {ceros} bits en cero al inicio. Toca cada campo para ver qué guarda.',
      estadoVerificadoOk: 'Válido en un solo hash SHA-1 ({ceros} ceros). Crear demostró cómputo, no identidad.',
      estadoVerificadoMal: 'El sello no verifica.',
      metricaIntentos: 'Intentos',
      metricaVelocidad: 'Velocidad',
      metricaAcunar: 'Crear',
      metricaVerificar: 'Verificar (1 hash)',
      metricaRazon: '{veces}× más rápido verificar',
      metricaRazonMayor: '> {veces}× más rápido verificar',
      menorQueResolucion: '< 0,1 ms',
      selloTitulo: 'Sello Hashcash v1 (toca un campo):',
      campos: {
        ver: { nombre: 'Versión', desc: '1 = formato Hashcash v1 (extensible, con SHA-1).' },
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
    tituloPagina: 'The Stamp That Costs · Hashcash & Bitcoin · 13ghosts Academy',
    volverAcademy: '← Academy',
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
    e3: {
      kicker: 'HASHCASH v1 · REAL SHA-1',
      titulo: 'Mint your stamp',
      frase: 'Find a counter (nonce) whose SHA-1 hash starts with {bits} zero bits. Minting costs work; checking takes one hash.',
      dificultad: 'Leading zeros',
      bitsUnidad: '{bits} bits',
      promedio: 'Average: 2^{bits} = {esperado} tries',
      recursoLabel: 'For',
      recursoPlaceholder: 'k@ejemplo.test',
      btnAcunar: 'Mint stamp',
      btnCancelar: 'Cancel',
      btnVerificar: 'Verify (1 hash)',
      btnOtro: 'Mint another',
      estadoListo: 'Preview of try 0. The frame marks the {bits} bits that must land on 0.',
      estadoMinando: 'Testing real hashes… best so far: {mejor}/{bits} zeros.',
      estadoCancelado: 'Cancelled after {intentos} real tries.',
      estadoAcunado: 'Stamp minted! {ceros} leading zero bits. Tap any field to see what it stores.',
      estadoVerificadoOk: 'Valid in a single SHA-1 hash ({ceros} zeros). Work proves computation, not identity.',
      estadoVerificadoMal: 'The stamp failed verification.',
      metricaIntentos: 'Tries',
      metricaVelocidad: 'Speed',
      metricaAcunar: 'Mint',
      metricaVerificar: 'Verify (1 hash)',
      metricaRazon: '{veces}× faster to verify',
      metricaRazonMayor: '> {veces}× faster to verify',
      menorQueResolucion: '< 0.1 ms',
      selloTitulo: 'Hashcash v1 stamp (tap a field):',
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
  if (ms < 1) return `${ms.toLocaleString(loc, { minimumFractionDigits: 3, maximumFractionDigits: 3 })} ms`;
  if (ms < 100) return `${ms.toLocaleString(loc, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} ms`;
  if (ms < 1000) return `${Math.round(ms).toLocaleString(loc)} ms`;
  return `${(ms / 1000).toLocaleString(loc, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} s`;
}
