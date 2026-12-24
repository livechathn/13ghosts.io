import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { crearHistorialDojo } from '../docs/dojo/comun/historial.js';
import { puestoParaReanudar } from '../docs/dojo/code/motor/avance.js';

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

  // Math y Code usan crearHistorialDojo (un solo camino con history.back())
  for (const jsPath of ['docs/dojo/math/principal.js', 'docs/dojo/code/principal.js']) {
    const src = fs.readFileSync(path.resolve(jsPath), 'utf8');
    assert.match(src, /crearHistorialDojo/, `${jsPath} debe usar crearHistorialDojo`);
  }

  // Zona de toque >= 44px en los botones de vuelta (incluido /medusa/)
  for (const [file, sel] of [
    ['docs/dojo/math/dojo.css', '.hud-back'],
    ['docs/dojo/code/code.css', '.hud-back'],
    ['docs/dojo/index.html', '.hub-link'],
    ['docs/capsulas/index.html', '.back'],
    ['docs/medusa/index.html', '.brand a'],
  ]) {
    const txt = fs.readFileSync(path.resolve(file), 'utf8');
    const idx = txt.indexOf(sel);
    assert.ok(idx >= 0, `Falta ${sel} en ${file}`);
    const bloque = txt.slice(idx, txt.indexOf('}', idx));
    assert.match(bloque, /min-height:\s*44px/, `${sel} en ${file} debe tener min-height: 44px`);
  }

  // /capsulas/ declara playing antes de go(0)
  const capHtml = fs.readFileSync(path.resolve('docs/capsulas/index.html'), 'utf8');
  assert.ok(capHtml.indexOf('playing = false') > 0 && capHtml.indexOf('playing = false') < capHtml.indexOf('function go('),
    '/capsulas/ debe inicializar playing antes de go()');

  // Math usa salirAPuertas() también en Escape de pantalla final
  const mathPrincipal = fs.readFileSync(path.resolve('docs/dojo/math/principal.js'), 'utf8');
  assert.match(mathPrincipal, /if \(st\.fase === 'fin'\)\s*\{\s*salirAPuertas\(\);/);

  // Las 9 redirecciones legadas de /academy/math/dojo/ conservan etiquetas OG con la URL nueva
  for (const [oldSub, newSub] of [
    ['', ''],
    ['suma', 'addition'],
    ['resta', 'subtraction'],
    ['multiplicacion', 'multiplication'],
    ['division-nueves', 'divide-by-9'],
    ['division-directa', 'direct-division'],
    ['division-transponer', 'adjust-groups'],
    ['cuadrados', 'squares'],
    ['dia-semana', 'day-of-week'],
  ]) {
    const p = oldSub
      ? path.resolve('docs/academy/math/dojo', oldSub, 'index.html')
      : path.resolve('docs/academy/math/dojo/index.html');
    const h = fs.readFileSync(p, 'utf8');
    const urlEsperada = newSub ? `https://13ghosts.io/dojo/math/${newSub}/` : 'https://13ghosts.io/dojo/math/';
    assert.match(h, new RegExp(`property="og:url"\\s+content="${urlEsperada}"`), `Falta og:url nueva en ${p}`);
    assert.match(h, /property="og:image"\s+content="https:\/\/13ghosts\.io\/assets\/og\//, `Falta og:image en ${p}`);
  }

  // /dojo/ enlaza a Math, sus ocho puertas y Code (02 · CODE -> ./code/)
  const hub = fs.readFileSync(path.resolve('docs/dojo/index.html'), 'utf8');
  assert.match(hub, /href="\.\/math\/"/, '/dojo/ debe enlazar a ./math/');
  assert.match(hub, /href="\.\/code\/"/, '/dojo/ debe enlazar a ./code/');
  for (const slug of ['addition', 'subtraction', 'multiplication', 'direct-division', 'divide-by-9', 'adjust-groups', 'squares', 'day-of-week']) {
    assert.match(hub, new RegExp(`href="\\.\\/math\\/${slug}\\/"`), `/dojo/ debe enlazar a la puerta ${slug}`);
  }
  assert.match(hub, /Tu primer LLM/, '/dojo/ debe incluir el título ES de Code');
  assert.match(hub, /Your first LLM/, '/dojo/ debe incluir el título EN de Code');
  assert.equal(/próximamente|coming soon/i.test(hub), false, '/dojo/ no debe anunciar dojos que aún no existen');
});

test('historial simulado (Math y Code): entrar y salir 5 veces deja Atrás a 1 paso de /dojo/, y Adelante nunca desincroniza', () => {
  function crearSimulador(rutaPadre, rutaJuego) {
    const pila = [{ url: rutaPadre, state: null }, { url: rutaJuego, state: null }];
    let idx = 1;
    const listeners = [];
    const win = {
      addEventListener(ev, fn) { if (ev === 'popstate') listeners.push(fn); },
      removeEventListener(ev, fn) {
        const i = listeners.indexOf(fn);
        if (i >= 0) listeners.splice(i, 1);
      },
    };
    const hist = {
      get state() { return pila[idx].state; },
      replaceState(st) { pila[idx] = { url: pila[idx].url, state: st }; },
      pushState(st) {
        pila.splice(idx + 1);
        pila.push({ url: pila[idx].url, state: st });
        idx += 1;
      },
      back() {
        if (idx > 0) {
          idx -= 1;
          for (const fn of listeners) fn({ state: pila[idx].state });
        }
      },
      forward() {
        if (idx + 1 < pila.length) {
          idx += 1;
          for (const fn of listeners) fn({ state: pila[idx].state });
        }
      },
    };
    return { hist, win, urlActual: () => pila[idx].url, indice: () => idx };
  }

  // Caso 1: Math (salir vuelve a selección; Adelante corrige estado a base sin desincronizar)
  {
    const sim = crearSimulador('/dojo/', '/dojo/math/');
    let pantalla = 'portada';
    const h = crearHistorialDojo({
      hist: sim.hist,
      win: sim.win,
      clave: 'dojoVista',
      onSalir: () => { pantalla = 'seleccion'; },
      onRetomar: () => false,
    });
    h.iniciarBase('portada');
    for (let i = 0; i < 5; i++) {
      pantalla = 'partida';
      h.entrarPartida();
      // Seguir / Jugar otra vez no suma entradas
      h.entrarPartida();
      h.salirDesdeUI();
      assert.equal(pantalla, 'seleccion');
    }
    // Probar Adelante tras salir: se queda en selección y vuelve al estado base ('portada'), siempre a 1 Atrás de /dojo/
    sim.hist.forward();
    assert.equal(pantalla, 'seleccion');
    assert.equal(h.estadoActual(), 'portada');
    sim.hist.back();
    assert.equal(sim.urlActual(), '/dojo/');
    h.dispose();
  }

  // Caso 2: Code (entrar y salir 5 veces; 1 solo Atrás lleva a /dojo/; Adelante retoma si hay avance)
  {
    const sim = crearSimulador('/dojo/', '/dojo/code/');
    let pantalla = 'portada';
    const h = crearHistorialDojo({
      hist: sim.hist,
      win: sim.win,
      clave: 'codeVista',
      onSalir: () => { pantalla = 'portada'; },
      onRetomar: () => { pantalla = 'partida'; return true; },
    });
    h.iniciarBase('portada');
    for (let i = 0; i < 5; i++) {
      pantalla = 'partida';
      h.entrarPartida();
      h.entrarPartida();
      h.salirDesdeUI();
      assert.equal(pantalla, 'portada');
    }
    // 1 solo Atrás desde portada lleva a /dojo/
    sim.hist.back();
    assert.equal(sim.urlActual(), '/dojo/');
    h.dispose();
  }

  // Reanudar avance en Code
  assert.equal(puestoParaReanudar({ bananaCompletada: false, mejorPuesto: 1, puestoActual: 2 }), 2);
  assert.equal(puestoParaReanudar({ bananaCompletada: true, mejorPuesto: 8, puestoActual: 1 }), 1);
  assert.equal(puestoParaReanudar({ bananaCompletada: false, mejorPuesto: 0, puestoActual: 1 }), 1);
});
