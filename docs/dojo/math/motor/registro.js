/**
 * Registro central de puertas del Dojo.
 * Fusiona por id: si una puerta abierta coincide con una sellada, la abierta prevalece.
 */

import puertaSuma from '../puertas/suma.js';
import puertaResta from '../puertas/resta.js';
import puertaMultiplicacion from '../puertas/multiplicacion.js';
import puertaDivisionNueves from '../puertas/division-nueves.js';
import puertaDivisionDirecta from '../puertas/division-directa.js';
import puertaDivisionTransponer from '../puertas/division-transponer.js';
import puertaCuadrados from '../puertas/cuadrados.js';
import puertaDiaSemana from '../puertas/dia-semana.js';
import PUERTAS_SELLADAS from '../puertas/selladas.js';

export function fusionarPuertas(lista) {
  const mapa = new Map();
  for (const puerta of lista) {
    if (!puerta || !puerta.id) continue;
    const previa = mapa.get(puerta.id);
    if (!previa || (previa.estado !== 'abierta' && puerta.estado === 'abierta')) {
      mapa.set(puerta.id, puerta);
    }
  }
  return [...mapa.values()].sort((a, b) => a.orden - b.orden);
}

export const PUERTAS = fusionarPuertas([
  puertaSuma,
  puertaResta,
  puertaMultiplicacion,
  puertaDivisionNueves,
  puertaDivisionDirecta,
  puertaDivisionTransponer,
  puertaCuadrados,
  puertaDiaSemana,
  ...PUERTAS_SELLADAS,
]);

const MAPA_PUERTAS = new Map(PUERTAS.map((p) => [p.id, p]));

export const SLUGS_PUERTA = Object.freeze({
  suma: 'addition',
  resta: 'subtraction',
  multiplicacion: 'multiplication',
  'division-nueves': 'divide-by-9',
  'division-directa': 'direct-division',
  'division-transponer': 'adjust-groups',
  cuadrados: 'squares',
  'dia-semana': 'day-of-week',
});

const SLUG_A_ID = new Map(Object.entries(SLUGS_PUERTA).map(([id, slug]) => [slug, id]));

export function slugDePuerta(id) {
  return SLUGS_PUERTA[id] || null;
}

export function puertaPorId(id) {
  return MAPA_PUERTAS.get(id) || null;
}

export function puertasAbiertas() {
  return PUERTAS.filter((p) => p.estado === 'abierta');
}

export function puertasSelladas() {
  return PUERTAS.filter((p) => p.estado === 'sellada');
}

export function resolverPuertaParam(valor) {
  if (typeof valor !== 'string' || !valor) return null;
  const clave = valor.trim();
  const id = SLUG_A_ID.get(clave) || clave;
  const p = MAPA_PUERTAS.get(id);
  return p && p.estado === 'abierta' ? p.id : null;
}
