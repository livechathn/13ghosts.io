/**
 * Registro central de puertas del Dojo.
 * Para añadir una puerta nueva: crear su archivo en puertas/ y agregar una línea aquí.
 */

import puertaSuma from '../puertas/suma.js';
import puertaResta from '../puertas/resta.js';
import PUERTAS_SELLADAS from '../puertas/selladas.js';

export const PUERTAS = [
  puertaSuma,
  puertaResta,
  ...PUERTAS_SELLADAS,
].sort((a, b) => a.orden - b.orden);

const MAPA_PUERTAS = new Map(PUERTAS.map((p) => [p.id, p]));

export function puertaPorId(id) {
  return MAPA_PUERTAS.get(id) || null;
}

export function puertasAbiertas() {
  return PUERTAS.filter((p) => p.estado === 'abierta');
}

export function puertasSelladas() {
  return PUERTAS.filter((p) => p.estado === 'sellada');
}
