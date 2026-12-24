/**
 * Generador pseudoaleatorio determinista (Mulberry32) para el Dojo.
 * Sin dependencias externas ni acceso al DOM.
 */

export function crearRng(semilla = 13) {
  let estado = (Number(semilla) >>> 0) || 0x9e3779b9;
  const semillaInicial = estado;

  function siguiente() {
    estado = (estado + 0x6d2b79f5) >>> 0;
    let t = Math.imul(estado ^ (estado >>> 15), 1 | estado);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function entero(min, max) {
    if (max < min) throw new RangeError(`Rango inválido: ${min}..${max}`);
    return min + Math.floor(siguiente() * (max - min + 1));
  }

  function elegir(lista) {
    if (!lista || lista.length === 0) throw new RangeError('Lista vacía');
    return lista[Math.floor(siguiente() * lista.length)];
  }

  function mezclar(lista) {
    const copia = lista.slice();
    for (let i = copia.length - 1; i > 0; i--) {
      const j = Math.floor(siguiente() * (i + 1));
      [copia[i], copia[j]] = [copia[j], copia[i]];
    }
    return copia;
  }

  return {
    semilla: semillaInicial,
    siguiente,
    entero,
    elegir,
    mezclar,
  };
}
