/**
 * Generador de retos para la partida «banana» (8 puestos «Con calma»).
 * JS puro, sin DOM, determinista con crearRng.
 */

import { FIN, pares, contar } from './pares.js';
import { nivelPorPuesto, huecoPrincipal } from './traducciones.js';

export const PALABRAS = {
  es: [
    'banana', 'casa', 'mama', 'papa', 'salsa', 'palma', 'mapa', 'taza',
    'luna', 'nube', 'dado', 'gato', 'pato', 'mano', 'vaso', 'mesa',
    'sala', 'rama', 'faro', 'lago', 'pino', 'cama', 'pera', 'lima',
    'torre', 'barco', 'plaza', 'fruta', 'arena', 'trigo', 'canto', 'viento',
    'camino', 'paloma', 'madera', 'cadena', 'ventana', 'campana', 'manzana', 'estrella',
  ],
  en: [
    'banana', 'mama', 'papa', 'salsa', 'radar', 'level', 'apple', 'mango',
    'moon', 'star', 'tree', 'bird', 'fish', 'hand', 'book', 'lamp',
    'sand', 'wind', 'rain', 'lake', 'pine', 'pear', 'lime', 'cake',
    'river', 'stone', 'cloud', 'music', 'plant', 'trail', 'spark', 'frame',
    'garden', 'window', 'bridge', 'candle', 'planet', 'silver', 'lantern', 'morning',
  ],
};

function elegirPalabra(rng, idioma, { minLen = 4, maxLen = 7, excluir = '', letraRepetida = false } = {}) {
  const lista = (PALABRAS[idioma] || PALABRAS.es).filter((w) => {
    if (w === excluir) return false;
    if (w.length < minLen || w.length > maxLen) return false;
    if (letraRepetida) {
      const counts = {};
      for (const ch of w) counts[ch] = (counts[ch] || 0) + 1;
      return Object.values(counts).some((c) => c >= 2);
    }
    return true;
  });
  return lista.length > 0 ? rng.elegir(lista) : 'casa';
}

function letraMasRepetida(palabra) {
  const counts = {};
  for (const ch of palabra) counts[ch] = (counts[ch] || 0) + 1;
  let mejor = palabra[0];
  let max = 0;
  for (const ch of palabra) {
    if (counts[ch] > max) {
      max = counts[ch];
      mejor = ch;
    }
  }
  return mejor;
}

function indicesDeLetra(palabra, letra) {
  const res = [];
  for (let i = 0; i < palabra.length; i++) {
    if (palabra[i] === letra) res.push(i);
  }
  return res;
}

export function reto(puesto, rng, idioma = 'es', lenguaje = 'go', { palabraForzada = null } = {}) {
  const lang = idioma === 'en' ? 'en' : 'es';
  const targetLang = ['go', 'rust', 'cpp'].includes(lenguaje) ? lenguaje : 'go';

  if (puesto === 1) {
    const palabra = palabraForzada || 'banana';
    const letra = palabra === 'banana' ? 'a' : letraMasRepetida(palabra);
    const idxs = indicesDeLetra(palabra, letra);
    return {
      puesto: 1,
      tipo: 'tocar-letra',
      guiado: true,
      palabra,
      letra,
      respuesta: idxs,
      pasos: [
        { clave: 'paso.tocar.1', datos: { palabra, letra, total: idxs.length } },
        { clave: 'paso.tocar.2', datos: { letra, posiciones: idxs.map((i) => i + 1).join(', ') } },
      ],
    };
  }

  if (puesto === 2) {
    const palabra = palabraForzada || 'banana';
    const letra = palabra === 'banana' ? 'a' : letraMasRepetida(palabra);
    const idxs = indicesDeLetra(palabra, letra);
    const siguientes = idxs.map((i) => (i + 1 < palabra.length ? palabra[i + 1] : null));
    return {
      puesto: 2,
      tipo: 'que-sigue',
      guiado: true,
      palabra,
      letra,
      indices: idxs,
      respuesta: siguientes,
      pasos: [
        { clave: 'paso.sigue.1', datos: { palabra, letra } },
        { clave: 'paso.sigue.2', datos: { letra, ultima: palabra[palabra.length - 1] } },
      ],
    };
  }

  if (puesto === 3) {
    const palabra = palabraForzada || 'banana';
    const tabla = contar(palabra, { fin: false });
    return {
      puesto: 3,
      tipo: 'sin-fin',
      guiado: false,
      palabra,
      tabla,
      inicio: palabra[0],
      tope: 24,
      opciones: ['sin-fin-falta-marca', 'sin-fin-muy-larga', 'sin-fin-azar'],
      respuesta: 'sin-fin-falta-marca',
      pasos: [
        { clave: 'paso.sinfin.1', datos: { palabra } },
        { clave: 'paso.sinfin.2', datos: { tope: 24 } },
      ],
    };
  }

  if (puesto === 4) {
    const palabra = palabraForzada || 'banana';
    const letra = palabra === 'banana' ? 'a' : letraMasRepetida(palabra);
    const tabla = contar(palabra, { fin: true });
    const fila = tabla[letra];
    return {
      puesto: 4,
      tipo: 'fichas-letra',
      guiado: false,
      palabra,
      letra,
      tabla,
      respuesta: fila,
      pasos: [
        { clave: 'paso.fichas.1', datos: { palabra, letra } },
        { clave: 'paso.fichas.2', datos: { letra } },
      ],
    };
  }

  if (puesto === 5) {
    const palabra = palabraForzada || 'banana';
    const tabla = contar(palabra, { fin: true });
    return {
      puesto: 5,
      tipo: 'sortear-con-fin',
      guiado: false,
      palabra,
      tabla,
      inicio: palabra[0],
      tope: 24,
      opciones: ['con-fin-ficha', 'con-fin-limite', 'con-fin-memoria'],
      respuesta: 'con-fin-ficha',
      pasos: [
        { clave: 'paso.sortear.1', datos: { palabra } },
        { clave: 'paso.sortear.2', datos: { palabra } },
      ],
    };
  }

  if (puesto === 6) {
    const palabra = palabraForzada || elegirPalabra(rng, lang, { minLen: 4, maxLen: 5, excluir: 'banana', letraRepetida: true });
    const tabla = contar(palabra, { fin: true });
    return {
      puesto: 6,
      tipo: 'tabla-completa',
      guiado: false,
      palabra,
      tabla,
      respuesta: tabla,
      pasos: [
        { clave: 'paso.tabla.1', datos: { palabra, nPares: pares(palabra, { fin: true }).length } },
        { clave: 'paso.tabla.2', datos: { ultima: palabra[palabra.length - 1] } },
      ],
    };
  }

  // Puestos 7 y 8 (y repeticiones de «Seguir»)
  const nivel = nivelPorPuesto(puesto);
  const hueco = huecoPrincipal(targetLang, nivel);
  const palabra = palabraForzada || elegirPalabra(rng, lang, { minLen: 5, maxLen: 8, excluir: 'banana', letraRepetida: true });
  return {
    puesto,
    tipo: puesto === 7 ? 'codigo-indice' : 'codigo-linea',
    guiado: false,
    palabra,
    lenguaje: targetLang,
    nivel,
    huecoId: hueco.id,
    tabla: contar(palabra, { fin: true }),
    respuesta: hueco.correcta,
    pasos: [
      { clave: 'paso.codigo.1', datos: { lenguaje: targetLang.toUpperCase() } },
      { clave: 'paso.codigo.2', datos: { palabra } },
    ],
  };
}

export function parecido(retoActual, rng, idioma = 'es') {
  const lang = idioma === 'en' ? 'en' : 'es';
  const excl = retoActual.palabra || 'banana';
  const minLen = retoActual.puesto <= 5 ? 4 : 5;
  const maxLen = retoActual.puesto <= 5 ? 6 : 8;
  const nuevaPalabra = elegirPalabra(rng, lang, { minLen, maxLen, excluir: excl, letraRepetida: true });
  return reto(retoActual.puesto, rng, lang, retoActual.lenguaje || 'go', { palabraForzada: nuevaPalabra });
}

export function comprobar(r, respuesta) {
  if (!r) return { ok: false, donde: null };

  if (r.tipo === 'tocar-letra') {
    const elegidos = Array.isArray(respuesta) ? [...new Set(respuesta)].sort((a, b) => a - b) : [];
    const esp = r.respuesta;
    for (const idx of esp) {
      if (!elegidos.includes(idx)) return { ok: false, donde: { tipo: 'falta-indice', indice: idx } };
    }
    for (const idx of elegidos) {
      if (!esp.includes(idx)) return { ok: false, donde: { tipo: 'sobra-indice', indice: idx } };
    }
    return { ok: true, donde: null };
  }

  if (r.tipo === 'que-sigue') {
    const arr = Array.isArray(respuesta) ? respuesta : [];
    for (let i = 0; i < r.respuesta.length; i++) {
      const esperado = r.respuesta[i];
      const dado = arr[i] === '' || arr[i] === undefined ? null : arr[i];
      if (dado !== esperado) {
        return { ok: false, donde: { tipo: 'posicion', slot: i, indice: r.indices[i], esperado } };
      }
    }
    return { ok: true, donde: null };
  }

  if (r.tipo === 'sin-fin' || r.tipo === 'sortear-con-fin') {
    const ok = respuesta === r.respuesta;
    return { ok, donde: ok ? null : { tipo: 'opcion', elegida: respuesta } };
  }

  if (r.tipo === 'fichas-letra') {
    const dado = respuesta && typeof respuesta === 'object' ? respuesta : {};
    const esp = r.respuesta;
    for (const [k, v] of Object.entries(esp)) {
      if (Number(dado[k] || 0) !== v) {
        return { ok: false, donde: { tipo: 'par', de: r.letra, a: k, esperado: v, dado: Number(dado[k] || 0) } };
      }
    }
    for (const [k, v] of Object.entries(dado)) {
      if (Number(v) > 0 && !Object.prototype.hasOwnProperty.call(esp, k)) {
        return { ok: false, donde: { tipo: 'par-extra', de: r.letra, a: k } };
      }
    }
    return { ok: true, donde: null };
  }

  if (r.tipo === 'tabla-completa') {
    const dado = respuesta && typeof respuesta === 'object' ? respuesta : {};
    for (const [de, filaEsp] of Object.entries(r.respuesta)) {
      const filaDada = dado[de] || {};
      for (const [a, n] of Object.entries(filaEsp)) {
        if (Number(filaDada[a] || 0) !== n) {
          return { ok: false, donde: { tipo: 'par', de, a, esperado: n, dado: Number(filaDada[a] || 0) } };
        }
      }
      for (const [a, n] of Object.entries(filaDada)) {
        if (Number(n) > 0 && !Object.prototype.hasOwnProperty.call(filaEsp, a)) {
          return { ok: false, donde: { tipo: 'par-extra', de, a } };
        }
      }
    }
    return { ok: true, donde: null };
  }

  if (r.tipo === 'codigo-indice' || r.tipo === 'codigo-linea') {
    const ok = respuesta === r.respuesta;
    return { ok, donde: ok ? null : { tipo: 'hueco', huecoId: r.huecoId, elegida: respuesta } };
  }

  return { ok: false, donde: null };
}

export { FIN };
