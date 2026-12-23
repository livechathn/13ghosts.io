import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const DOCS_DIR = path.resolve('docs');
const OG_DIR = path.join(DOCS_DIR, 'assets', 'og');
const MAX_BYTES = 250 * 1024;

function listarHtml(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listarHtml(full));
    else if (entry.name.endsWith('.html')) out.push(full);
  }
  return out;
}

function dimensionesJpeg(buf) {
  assert.ok(buf.length > 4 && buf[0] === 0xff && buf[1] === 0xd8, 'No es un JPEG válido (SOI ausente)');
  let i = 2;
  while (i + 4 < buf.length) {
    if (buf[i] !== 0xff) {
      i++;
      continue;
    }
    while (i < buf.length && buf[i] === 0xff) i++;
    if (i >= buf.length) break;
    const marker = buf[i++];
    if (marker === 0xd8 || marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) {
      continue;
    }
    if (i + 2 > buf.length) break;
    const len = buf.readUInt16BE(i);
    if ((marker >= 0xc0 && marker <= 0xc3) || (marker >= 0xc5 && marker <= 0xc7) || (marker >= 0xc9 && marker <= 0xcb) || (marker >= 0xcd && marker <= 0xcf)) {
      const height = buf.readUInt16BE(i + 3);
      const width = buf.readUInt16BE(i + 5);
      return { width, height };
    }
    i += len;
  }
  throw new Error('No se encontró marcador SOF en el JPEG');
}

function leerMeta(html, attr, name) {
  const re = new RegExp(`<meta\\s+[^>]*${attr}="${name}"[^>]*content="([^"]*)"|<meta\\s+[^>]*content="([^"]*)"[^>]*${attr}="${name}"`, 'i');
  const m = html.match(re);
  return m ? (m[1] ?? m[2] ?? '') : null;
}

test('toda og:image en docs/ tiene URL absoluta, existe en docs/, y las de assets/og/ miden 1200×630, pesan <250 KB, llevan alt y sin huérfanas', () => {
  assert.ok(fs.existsSync(OG_DIR), 'Falta carpeta docs/assets/og/');
  const archivosOg = fs.readdirSync(OG_DIR).filter((f) => f.endsWith('.jpg')).sort();
  assert.ok(archivosOg.length >= 19, `Esperaba al menos 19 JPG en docs/assets/og/, encontré ${archivosOg.length}`);

  // Verificar tamaño y dimensiones de cada JPG en docs/assets/og/
  for (const nombre of archivosOg) {
    const full = path.join(OG_DIR, nombre);
    const stat = fs.statSync(full);
    assert.ok(stat.size > 0 && stat.size < MAX_BYTES, `${nombre} pesa ${stat.size} bytes (máx ${MAX_BYTES})`);
    const { width, height } = dimensionesJpeg(fs.readFileSync(full));
    assert.equal(width, 1200, `${nombre}: ancho ${width} != 1200`);
    assert.equal(height, 630, `${nombre}: alto ${height} != 630`);
  }

  const usadas = new Set();
  const paginasHtml = listarHtml(DOCS_DIR);

  for (const archivo of paginasHtml) {
    const html = fs.readFileSync(archivo, 'utf8');
    const rel = path.relative(DOCS_DIR, archivo);
    const ogImage = leerMeta(html, 'property', 'og:image');
    if (!ogImage) continue;

    assert.match(ogImage, /^https:\/\/13ghosts\.io\//, `og:image debe ser URL absoluta de 13ghosts.io en ${rel}: ${ogImage}`);
    const rutaRel = ogImage.replace(/^https:\/\/13ghosts\.io\//, '');
    const rutaLocal = path.join(DOCS_DIR, rutaRel);
    assert.ok(fs.existsSync(rutaLocal), `og:image no existe en docs/: ${rutaRel} (referenciada en ${rel})`);

    if (rutaRel.startsWith('assets/og/')) {
      usadas.add(path.basename(rutaRel));
      const alt = leerMeta(html, 'property', 'og:image:alt');
      assert.ok(alt && alt.trim().length > 0, `Falta og:image:alt no vacío en ${rel}`);
      assert.equal(leerMeta(html, 'property', 'og:image:width'), '1200', `Falta og:image:width=1200 en ${rel}`);
      assert.equal(leerMeta(html, 'property', 'og:image:height'), '630', `Falta og:image:height=630 en ${rel}`);
      assert.equal(leerMeta(html, 'name', 'twitter:card'), 'summary_large_image', `Falta twitter:card en ${rel}`);
      assert.ok(leerMeta(html, 'property', 'og:title'), `Falta og:title en ${rel}`);
      assert.ok(leerMeta(html, 'property', 'og:description'), `Falta og:description en ${rel}`);
      assert.ok(leerMeta(html, 'property', 'og:url')?.startsWith('https://13ghosts.io/'), `Falta og:url absoluta en ${rel}`);
      assert.ok(leerMeta(html, 'property', 'og:locale'), `Falta og:locale en ${rel}`);
    }
  }

  // Cada JPG en docs/assets/og/ debe estar referenciado por al menos una página
  for (const nombre of archivosOg) {
    assert.ok(usadas.has(nombre), `Imagen huérfana en docs/assets/og/: ${nombre} no se usa en ninguna página`);
  }
});
