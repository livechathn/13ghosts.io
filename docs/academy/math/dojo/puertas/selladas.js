/**
 * Puertas selladas (en segundo plano en la escena del Dojo; se abrirán en fases futuras).
 * Módulo puro ESM sin DOM ni three.js.
 */

const ENTRADA_VACIA = {
  tipo: 'entero',
  leer: () => null,
  formato: (v) => String(v),
  igual: (x, y) => x === y,
  teclas: [],
};

function crearSellada(id, orden, esNombre, enNombre) {
  return {
    id,
    orden,
    estado: 'sellada',
    entrada: ENTRADA_VACIA,
    textos: {
      es: { nombre: esNombre, subtitulo: 'Puerta sellada', trazo: 'horizontal', tecnicas: {}, pasos: {} },
      en: { nombre: enNombre, subtitulo: 'Sealed gate', trazo: 'horizontal', tecnicas: {}, pasos: {} },
    },
    tecnicas: [],
  };
}

export const PUERTAS_SELLADAS = [
  crearSellada('multiplicacion', 3, 'Multiplicación', 'Multiplication'),
  crearSellada('cuadrados', 4, 'Cuadrados', 'Squares'),
  crearSellada('division', 5, 'División', 'Division'),
  crearSellada('prueba9', 6, 'Prueba del 9', 'Casting Out Nines'),
  crearSellada('fracciones', 7, 'Fracciones', 'Fractions'),
  crearSellada('calendario', 8, 'Calendario', 'Calendar'),
];

export default PUERTAS_SELLADAS;
