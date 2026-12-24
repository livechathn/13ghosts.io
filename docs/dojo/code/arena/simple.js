/**
 * Respaldo ligero sin WebGL para Dojo Code: mantiene la misma interfaz que escena.js
 * sin bloquear el juego ni lanzar errores cuando falta WebGL o se pierde el contexto.
 */

export function montarSimpleCode(contenedor) {
  contenedor.innerHTML = '<div class="code-simple-bg" aria-hidden="true"></div>';
  return {
    mostrarPalabra() {},
    soltarFicha() {},
    emitirLetraGenerada() {},
    pulsar() {},
    dispose() {
      contenedor.innerHTML = '';
    },
  };
}
