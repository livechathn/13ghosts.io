/**
 * Puertas selladas (siguen las secciones del curso de K; se abrirán en fases futuras).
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
  crearSellada('division-nueves', 4, 'División: todos de 9', 'Division by Nines'),
  crearSellada('division-directa', 5, 'División directa', 'Straight Division'),
  crearSellada('division-transponer', 6, 'Transponer y ajustar', 'Transpose & Adjust'),
  crearSellada('cuadrados', 7, 'Cuadrados', 'Squares'),
  crearSellada('dia-semana', 8, 'Día de la semana', 'Day of the Week'),
];

export default PUERTAS_SELLADAS;
