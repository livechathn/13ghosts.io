import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { TEXTOS } from '../../docs/academy/math/cryptography/hashcash/textos.js';
import { calcularEncuadreLibre, crearPlanificadorCuadros } from '../../docs/academy/math/cryptography/hashcash/motor.js';

const DIR = path.resolve('docs/academy/math/cryptography/hashcash');
const RAMA_DIR = path.resolve('docs/academy/math/cryptography');

function listar(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...listar(p));
    else out.push(p);
  }
  return out;
}

function clavesPlanas(obj, prefijo = '') {
  const res = [];
  for (const [k, v] of Object.entries(obj).sort(([a], [b]) => a.localeCompare(b))) {
    const ruta = prefijo ? `${prefijo}.${k}` : k;
    if (Array.isArray(v)) {
      v.forEach((item, idx) => {
        if (item && typeof item === 'object') res.push(...clavesPlanas(item, `${ruta}[${idx}]`));
        else res.push(`${ruta}[${idx}]`);
      });
    } else if (v && typeof v === 'object') {
      res.push(...clavesPlanas(v, ruta));
    } else {
      res.push(ruta);
    }
  }
  return res;
}

function leerRuta(obj, ruta) {
  return ruta.replace(/\[(\d+)\]/g, '.$1').split('.').reduce((acc, k) => acc[k], obj);
}

test('ES y EN en textos.js tienen exactamente las mismas claves y ningún valor vacío', () => {
  const esKeys = clavesPlanas(TEXTOS.es);
  const enKeys = clavesPlanas(TEXTOS.en);
  assert.deepEqual(esKeys, enKeys);
  assert.ok(esKeys.length > 20);

  for (const idioma of ['es', 'en']) {
    for (const ruta of esKeys) {
      const val = leerRuta(TEXTOS[idioma], ruta);
      assert.equal(typeof val, 'string', `${idioma}.${ruta} debe ser string`);
      assert.ok(val.trim().length > 0, `${idioma}.${ruta} no puede estar vacío`);
    }
  }
});

test('todos los módulos de hashcash pasan node --check, resuelven imports y no tienen URLs externas ni almacenamiento', () => {
  const archivos = listar(DIR);
  const importRe = /(?:from\s+['"](\.[^'"]+)['"]|new\s+URL\(\s*['"](\.[^'"]+)['"]\s*,\s*import\.meta\.url\s*\))/g;

  for (const archivo of archivos) {
    const txt = fs.readFileSync(archivo, 'utf8');
    const rel = path.relative(DIR, archivo);

    if (archivo.endsWith('.js')) {
      execFileSync(process.execPath, ['--check', archivo]);
      let m;
      while ((m = importRe.exec(txt)) !== null) {
        const ref = m[1] || m[2];
        const dest = path.resolve(path.dirname(archivo), ref);
        assert.ok(fs.existsSync(dest), `Referencia rota en ${rel}: ${ref}`);
      }
      for (const prohibido of ['localStorage', 'sessionStorage', 'indexedDB', 'document.cookie', 'fetch(']) {
        assert.equal(txt.includes(prohibido), false, `${rel} no debe usar ${prohibido}`);
      }
    }

    if (archivo.endsWith('.html') || archivo.endsWith('.js')) {
      assert.equal(/\sstyle\s*=\s*["']/i.test(txt), false, `${rel} no debe usar style inline`);
    }

    // Ninguna URL externa salvo canonical de 13ghosts.io y fuentes primarias verificadas en escena7.js
    const fuentesPermitidas = new Set([
      'https://bitcoin.org/bitcoin.pdf',
      'http://www.hashcash.org/',
      'https://www.rfc-editor.org/rfc/rfc7208',
      'https://www.rfc-editor.org/rfc/rfc6376',
      'https://www.rfc-editor.org/rfc/rfc9989',
      'https://www.rfc-editor.org/rfc/rfc7489',
    ]);
    for (const m of txt.matchAll(/https?:\/\/[^\s"'<>)]+/gi)) {
      const u = m[0];
      const permitida = u.startsWith('https://13ghosts.io/') || (rel === 'escenas/escena7.js' && fuentesPermitidas.has(u));
      assert.ok(permitida, `URL externa no permitida en ${rel}: ${u}`);
    }
  }
});

test('motor.js e index.html cumplen requisitos de WebGL perdido, reduced-motion, respaldo plano y navegación', () => {
  const html = fs.readFileSync(path.join(DIR, 'index.html'), 'utf8');
  const css = fs.readFileSync(path.join(DIR, 'leccion.css'), 'utf8');
  const motor = fs.readFileSync(path.join(DIR, 'motor.js'), 'utf8');
  const e3 = fs.readFileSync(path.join(DIR, 'escenas/escena3.js'), 'utf8');

  assert.match(html, /href="\.\.\/"/, 'Debe enlazar de vuelta a la rama Cryptography');
  assert.match(html, /href="\.\.\/\.\.\/\.\.\/\.\.\/"/, 'Logo debe enlazar al inicio');
  assert.match(html, /id="respaldo-plano"/, 'Debe incluir respaldo plano sin WebGL');
  assert.match(css, /\.hud-back[\s\S]*min-height:\s*44px/, 'Botón volver debe medir >= 44px');
  assert.match(motor, /webglcontextlost/, 'Debe manejar webglcontextlost');
  assert.match(motor, /webglcontextrestored/, 'Debe manejar webglcontextrestored');
  assert.match(motor, /prefers-reduced-motion/, 'Debe respetar prefers-reduced-motion');
  assert.match(e3, /trabajador\.js/, 'Escena 3 debe usar trabajador.js');
  assert.match(e3, /minarTanda/, 'Escena 3 debe tener respaldo por tandas si falla Worker');
  assert.match(e3, /verificarSello/, 'Escena 3 debe verificar el sello real');

  const ramaHtml = fs.readFileSync(path.join(RAMA_DIR, 'index.html'), 'utf8');
  assert.match(ramaHtml, /href="\.\.\/\.\.\/"/, 'Portada de Cryptography debe volver a Academy');
  assert.match(ramaHtml, /href="\.\/hashcash\/"/, 'Portada de Cryptography debe enlazar a Hashcash');
  assert.equal(/próximamente|coming soon/i.test(ramaHtml), false, 'Sin anunciar lecciones futuras');

  // Todas las 7 escenas existen en escenas/
  for (let i = 1; i <= 7; i++) {
    assert.equal(fs.existsSync(path.join(DIR, `escenas/escena${i}.js`)), true, `Falta escena${i}.js`);
  }

  // Academy y Dojo muestran las ramas Arithmetic Magick y Cryptography sin romper rutas existentes
  const academyHtml = fs.readFileSync(path.resolve('docs/academy/index.html'), 'utf8');
  assert.match(academyHtml, /Arithmetic Magick/);
  assert.match(academyHtml, /Cryptography/);
  assert.match(academyHtml, /href="math\/cryptography\/"/);
  assert.match(academyHtml, /href="math\/cryptography\/hashcash\/"/);

  const dojoHtml = fs.readFileSync(path.resolve('docs/dojo/index.html'), 'utf8');
  assert.match(dojoHtml, /Arithmetic Magick/);
  assert.match(dojoHtml, /Cryptography/);
  assert.match(dojoHtml, /href="\.\.\/academy\/math\/cryptography\/hashcash\/"/);
});

test('calcularEncuadreLibre mantiene la matriz 3D dentro del espacio libre en 1440x900, 1280x640 y 390x844', () => {
  const casos = [
    { nombre: '1440x900', anchoPx: 1440, altoPx: 900, topPx: 108, bottomPx: 620, anchoObj: 16.4, altoObj: 11.3 },
    { nombre: '1280x640', anchoPx: 1280, altoPx: 640, topPx: 104, bottomPx: 390, anchoObj: 16.4, altoObj: 11.3 },
    { nombre: '390x844', anchoPx: 390, altoPx: 844, topPx: 148, bottomPx: 540, anchoObj: 10.3, altoObj: 18.0 },
  ];
  for (const c of casos) {
    const enc = calcularEncuadreLibre({ ...c, fovGrados: 42 });
    const tanHalfV = Math.tan((42 * Math.PI) / 360);
    const halfWorldY = enc.dist * tanHalfV;
    const halfWorldX = halfWorldY * (c.anchoPx / c.altoPx);

    const yTopMundo = enc.yMundo + c.altoObj * 0.5;
    const yBotMundo = enc.yMundo - c.altoObj * 0.5;
    const pxTop = ((1 - yTopMundo / halfWorldY) * 0.5) * c.altoPx;
    const pxBot = ((1 - yBotMundo / halfWorldY) * 0.5) * c.altoPx;

    assert.ok(pxTop >= c.topPx - 0.5, `${c.nombre}: top ${pxTop.toFixed(1)} pisa zona superior ${c.topPx}`);
    assert.ok(pxBot <= c.bottomPx + 0.5, `${c.nombre}: bottom ${pxBot.toFixed(1)} pisa panel inferior ${c.bottomPx}`);
    assert.ok(c.anchoObj * 0.5 <= halfWorldX, `${c.nombre}: desborde horizontal en 3D`);
  }
});

test('planificador de cuadros nunca acumula más de 1 RAF pendiente aunque dibujar() pida cuadro', () => {
  const cola = new Map();
  let seq = 1;
  let maxPendientes = 0;
  let reloj = 0;
  let cuadrosDibujados = 0;

  let plan = null;
  plan = crearPlanificadorCuadros({
    requestFrame(fn) {
      const id = seq++;
      cola.set(id, fn);
      if (cola.size > maxPendientes) maxPendientes = cola.size;
      return id;
    },
    cancelFrame(id) {
      cola.delete(id);
    },
    ahora: () => reloj,
    alDibujar() {
      cuadrosDibujados += 1;
      // Simula el bug que congelaba Escena 1: pedir cuadro varias veces dentro de dibujar()
      plan.pedir();
      plan.pedir();
    },
    debeSeguir: () => true,
  });

  plan.pedir();
  plan.pedir();
  assert.equal(cola.size, 1);

  for (let i = 0; i < 60; i++) {
    reloj += 16;
    const [[id, fn]] = Array.from(cola.entries());
    cola.delete(id);
    fn(reloj);
    assert.equal(cola.size, 1, `Tras cuadro ${i + 1} debe haber exactamente 1 RAF pendiente, hubo ${cola.size}`);
  }

  assert.equal(cuadrosDibujados, 60);
  assert.equal(maxPendientes, 1, `Nunca debe haber más de 1 cuadro pendiente (máximo visto: ${maxPendientes})`);
  plan.cancelar();
  assert.equal(cola.size, 0);
  assert.equal(plan.tienePendiente(), false);
});

test('ninguna escena pide cuadro dentro de actualizar(), sin niebla global y sin flex 100% sobre .e3-frase suelta', () => {
  const motor = fs.readFileSync(path.join(DIR, 'motor.js'), 'utf8');
  const css = fs.readFileSync(path.join(DIR, 'leccion.css'), 'utf8');
  assert.equal(/scene\.fog\s*=/.test(motor), false, 'No usar scene.fog global que apague escenas al alejar la cámara');
  assert.match(css, /\.e3-cab \.e3-frase\s*\{[^}]*flex:\s*1 0 100%/, 'flex 1 0 100% solo dentro de .e3-cab');

  for (let i = 1; i <= 7; i++) {
    const src = fs.readFileSync(path.join(DIR, `escenas/escena${i}.js`), 'utf8');
    const m = src.match(/actualizar\([^)]*\)\s*\{([\s\S]*?)\n\s{4}\},/);
    assert.ok(m, `escena${i}.js debe definir actualizar()`);
    assert.equal(m[1].includes('pedirCuadro'), false, `escena${i}.js no debe llamar pedirCuadro() desde actualizar()`);
  }

  const e2 = fs.readFileSync(path.join(DIR, 'escenas/escena2.js'), 'utf8');
  assert.match(e2, /bytesABits/, 'Escena 2 debe usar bits reales de cada resultado');
  const e5 = fs.readFileSync(path.join(DIR, 'escenas/escena5.js'), 'utf8');
  assert.match(e5, /spf:\s*null,\s*dkim:\s*null,\s*dmarc:\s*null/, 'Escena 5 debe iniciar predicciones en null (?)');
});
