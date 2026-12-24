import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const DOCS = path.resolve('docs');

function listarHtml(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...listarHtml(p));
    else if (e.name.endsWith('.html')) out.push(p);
  }
  return out.sort();
}

function esPrivadaORedireccion(rel, html) {
  if (rel.startsWith('agents/') || rel.startsWith('portal/') || rel.startsWith('dashboard/') ||
      rel.startsWith('ouija/') || rel.startsWith('ouija-preview/') || rel.startsWith('observatory/') ||
      rel.startsWith('academy/dark_') || rel.startsWith('controller/')) {
    return true;
  }
  return /window\.location\.replace|http-equiv="refresh"/i.test(html);
}

test('ninguna página pública en docs/ tiene enlaces internos rotos ni enlaces a rutas legadas /academy/math/dojo/', () => {
  for (const archivo of listarHtml(DOCS)) {
    const rel = path.relative(DOCS, archivo);
    const html = fs.readFileSync(archivo, 'utf8');
    const dir = path.dirname(archivo);

    for (const m of html.matchAll(/<a\s+[^>]*href="([^"]+)"/gi)) {
      const href = m[1];
      if (/^(https?:|mailto:|tel:|#|javascript:)/i.test(href)) continue;
      const clean = href.split(/[?#]/)[0];
      let dest = path.resolve(dir, clean);
      if (fs.existsSync(dest) && fs.statSync(dest).isDirectory()) {
        dest = path.join(dest, 'index.html');
      }
      assert.ok(fs.existsSync(dest), `Enlace interno roto en ${rel}: ${href}`);

      if (!esPrivadaORedireccion(rel, html)) {
        const destRel = path.relative(DOCS, dest);
        assert.equal(destRel.startsWith('academy/math/dojo/'), false, `${rel} enlaza a ruta legada ${destRel}`);
      }
    }
  }
});

test('toda página pública (salvo la raíz) tiene camino visible de vuelta a su nivel superior', () => {
  const mapaPadre = {
    'dojo/math/index.html': 'dojo/index.html',
    'dojo/code/index.html': 'dojo/index.html',
    'dojo/index.html': 'academy/index.html',
    'academy/index.html': 'index.html',
    'capsulas/index.html': 'index.html',
    'board/index.html': 'index.html',
    'medusa/index.html': 'index.html',
    'install/index.html': 'index.html',
  };

  for (const archivo of listarHtml(DOCS)) {
    const rel = path.relative(DOCS, archivo);
    if (rel === 'index.html') continue;
    const html = fs.readFileSync(archivo, 'utf8');
    if (esPrivadaORedireccion(rel, html)) continue;

    const dir = path.dirname(archivo);
    const destinos = new Set();
    for (const m of html.matchAll(/<a\s+[^>]*href="([^"]+)"/gi)) {
      const href = m[1];
      if (/^(https?:|mailto:|tel:|#|javascript:)/i.test(href)) continue;
      const clean = href.split(/[?#]/)[0];
      let dest = path.resolve(dir, clean);
      if (fs.existsSync(dest) && fs.statSync(dest).isDirectory()) {
        dest = path.join(dest, 'index.html');
      }
      if (fs.existsSync(dest)) destinos.add(path.relative(DOCS, dest));
    }

    assert.ok(destinos.size > 0, `Callejón sin salida (sin enlaces de vuelta): ${rel}`);
    if (mapaPadre[rel]) {
      assert.ok(destinos.has(mapaPadre[rel]), `${rel} debe tener enlace visible a ${mapaPadre[rel]}`);
    }
  }
});

test('redirecciones del dojo usan location.replace (nunca assign) y Math/Code soportan botón Atrás (popstate) y toque 44px', () => {
  for (const archivo of listarHtml(DOCS)) {
    const rel = path.relative(DOCS, archivo);
    if (!rel.startsWith('academy/math/dojo/') && !rel.startsWith('dojo/math/')) continue;
    const html = fs.readFileSync(archivo, 'utf8');
    if (/location\./i.test(html)) {
      assert.match(html, /window\.location\.replace\(/, `${rel} debe usar location.replace`);
      assert.equal(/location\.assign|location\.href\s*=/i.test(html), false, `${rel} no debe atrapar con assign/href`);
    }
  }

  // Math y Code integran history.pushState + popstate y enlace ← Dojos
  for (const jsPath of ['docs/dojo/math/principal.js', 'docs/dojo/code/principal.js']) {
    const src = fs.readFileSync(path.resolve(jsPath), 'utf8');
    assert.match(src, /history\.pushState/, `${jsPath} debe registrar estado en history`);
    assert.match(src, /addEventListener\(['"]popstate['"]/, `${jsPath} debe manejar botón Atrás con popstate`);
  }

  // Zona de toque >= 44px en los botones de vuelta
  for (const [file, sel] of [
    ['docs/dojo/math/dojo.css', '.hud-back'],
    ['docs/dojo/code/code.css', '.hud-back'],
    ['docs/dojo/index.html', '.hub-link'],
    ['docs/capsulas/index.html', '.back'],
  ]) {
    const txt = fs.readFileSync(path.resolve(file), 'utf8');
    const idx = txt.indexOf(sel);
    assert.ok(idx >= 0, `Falta ${sel} en ${file}`);
    const bloque = txt.slice(idx, txt.indexOf('}', idx));
    assert.match(bloque, /min-height:\s*44px/, `${sel} en ${file} debe tener min-height: 44px`);
  }

  // /dojo/code/ sigue sin enlazar desde /dojo/ (única excepción)
  const hub = fs.readFileSync(path.resolve('docs/dojo/index.html'), 'utf8');
  assert.equal(/\.\/code\/|\/dojo\/code\//i.test(hub), false, '/dojo/ no debe enlazar a /dojo/code/ todavía');
});
