import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const DOJO_DIR = path.resolve('docs/academy/math/dojo');

function listarArchivos(dir) {
  const res = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) res.push(...listarArchivos(full));
    else res.push(full);
  }
  return res;
}

test('todos los JS del Dojo pasan node --check y sus imports relativos existen', () => {
  const archivos = listarArchivos(DOJO_DIR).filter((f) => f.endsWith('.js'));
  assert.ok(archivos.length >= 13, `Esperaba al menos 13 archivos JS, encontré ${archivos.length}`);

  const importRe = /(?:from\s+['"](\.[^'"]+)['"]|import\(\s*['"](\.[^'"]+)['"]\s*\)|new\s+URL\(\s*['"](\.[^'"]+)['"]\s*,\s*import\.meta\.url\s*\))/g;

  for (const archivo of archivos) {
    execFileSync(process.execPath, ['--check', archivo]);
    const src = fs.readFileSync(archivo, 'utf8');
    let m;
    while ((m = importRe.exec(src)) !== null) {
      const rel = m[1] || m[2] || m[3];
      const destino = path.resolve(path.dirname(archivo), rel);
      assert.ok(fs.existsSync(destino), `Import roto en ${path.relative(DOJO_DIR, archivo)}: ${rel} -> ${destino}`);
    }
  }
});

test('index.html tiene todos sus recursos locales y todos los IDs que usa principal.js', () => {
  const html = fs.readFileSync(path.join(DOJO_DIR, 'index.html'), 'utf8');
  const principal = fs.readFileSync(path.join(DOJO_DIR, 'principal.js'), 'utf8');

  // Enlaces locales en href/src
  for (const m of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    const ref = m[1];
    assert.ok(!/^https?:\/\//i.test(ref), `Petición externa prohibida en HTML: ${ref}`);
    const destino = path.resolve(DOJO_DIR, ref);
    assert.ok(fs.existsSync(destino), `Recurso local faltante en HTML: ${ref}`);
  }

  // Meta noindex,nofollow obligatoria antes de publicar
  assert.match(html, /<meta\s+name="robots"\s+content="noindex,nofollow"\s*>/i, 'Falta <meta name="robots" content="noindex,nofollow"> en index.html');

  // Todos los getElementById de principal.js existen en index.html
  for (const m of principal.matchAll(/getElementById\(['"]([^'"]+)['"]\)/g)) {
    const id = m[1];
    assert.ok(html.includes(`id="${id}"`), `Falta id="${id}" en index.html`);
  }

  // window.__dojo solo bajo modoPrueba, pausa antes que animSaltarCb, y reanudarUI restaura frase vacía y tiempo restante
  assert.ok(principal.includes('if (modoPrueba) {\n  window.__dojo'), 'window.__dojo debe condicionarse a ?prueba=1');
  const idxPausa = principal.indexOf("if (st.estadoReloj === 'pausa') {\n    reanudarUI();");
  const idxSaltar = principal.indexOf('if (animSaltarCb) {\n    animSaltarCb();');
  assert.ok(idxPausa > 0 && idxSaltar > idxPausa, 'En manejarConfirmar, la pausa debe comprobarse ANTES que animSaltarCb');
  assert.ok(principal.includes('fijarFrase(fraseFnAntesDePausa);'), 'reanudarUI debe restaurar la frase (función) aunque sea vacía');
  assert.ok(principal.includes('animRestanteMs = Math.max(40'), 'suspenderAnimacion debe conservar el tiempo restante del paso');
  assert.ok(principal.includes('Math.abs(deltaDec) < 0.05'), 'Cierre debe mostrar Sin cambio si ambos tiempos redondean igual a 1 décima');
});

test('CSS garantiza [hidden] !important y controles acotados para móvil 320px/390px', () => {
  const css = fs.readFileSync(path.join(DOJO_DIR, 'dojo.css'), 'utf8');
  const html = fs.readFileSync(path.join(DOJO_DIR, 'index.html'), 'utf8');
  assert.match(css, /\[hidden\]\s*\{[^}]*display:\s*none\s*!important/i, 'dojo.css debe imponer [hidden] { display: none !important }');
  assert.match(css, /grid-template-columns:\s*minmax\(0,\s*1fr\)/i, '.dojo-app debe acotar su columna con minmax(0, 1fr)');
  assert.ok(html.includes('size="1"'), 'El input de respuesta debe llevar size="1" para no desbordar 320px');
});

test('cero peticiones externas (CDN/HTTP), cero referencias prohibidas y cero comentarios internos', () => {
  const archivos = listarArchivos(DOJO_DIR);
  for (const archivo of archivos) {
    const txt = fs.readFileSync(archivo, 'utf8');
    // En HTML solo se permiten URLs absolutas propias de 13ghosts.io en metadatos OG/canonical
    const txtSinMetaPropia = archivo.endsWith('.html')
      ? txt.replace(/https:\/\/13ghosts\.io\/[^\s"'<>]+/g, '')
      : txt;
    assert.equal(/https?:\/\//i.test(txtSinMetaPropia), false, `URL externa prohibida en ${path.relative(DOJO_DIR, archivo)}`);
    assert.equal(/\b(jedi|star\s*wars|sith|lightsaber|padawan)\b/i.test(txt), false, `Referencia prohibida en ${path.relative(DOJO_DIR, archivo)}`);
    assert.equal(/(turing|docs\/medusa\/index\.html|curso de K)/i.test(txt), false, `Comentario interno en ${path.relative(DOJO_DIR, archivo)}`);
  }
});
