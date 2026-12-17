import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { K_TEXT, mount, verifyVerbatimText } from './ouija-pill.js';

const here = dirname(fileURLToPath(import.meta.url));
const planPath = '/Users/shell0/Public/DAEs/Lilith/planes/ouija-pill.md';

test('k-text.txt matches K_TEXT verbatim character-for-character', () => {
  const fileText = readFileSync(join(here, 'k-text.txt'), 'utf8').replace(/\r?\n$/, '');
  assert.equal(fileText, K_TEXT);
  assert.equal(verifyVerbatimText(fileText), true);
  assert.equal(verifyVerbatimText(fileText + ' '), false);
});

test('K_TEXT matches Lilith plan ouija-pill.md verbatim when present', () => {
  if (!existsSync(planPath)) return;
  const md = readFileSync(planPath, 'utf8');
  const quoteLine = md.split(/\r?\n/).find(l => l.startsWith('> Hey Sam Altman,'));
  assert.ok(quoteLine, 'Expected literal quote block in ouija-pill.md');
  const expected = quoteLine.replace(/^>\s*/, '');
  assert.equal(K_TEXT, expected);
});

test('ouija-pill.js has zero external URLs, zero autoplay, and zero window globals', () => {
  const src = readFileSync(join(here, 'ouija-pill.js'), 'utf8');
  assert.equal(/https?:\/\//i.test(src), false, 'Must not contain external URLs');
  assert.equal(/autoplay/i.test(src), false, 'Must not use autoplay');
  assert.equal(/window\.\w+\s*=(?!=)/.test(src), false, 'Must not pollute window globals');
  assert.equal(/webglcontextlost/.test(src), true, 'Must handle webglcontextlost');
});

test('mount(null, opts) returns clean API and preserves verbatim text', () => {
  const api = mount(null, { skin: '13ghosts', text: K_TEXT, reducedMotion: true });
  assert.equal(typeof api.select, 'function');
  assert.equal(typeof api.ignite, 'function');
  assert.equal(typeof api.setMotion, 'function');
  assert.equal(typeof api.destroy, 'function');
  assert.equal(api.getText(), K_TEXT);
  assert.equal(api.verbatimOk, true);
  api.select(0);
  api.select(9);
  api.setMotion(false);
  api.destroy();
});

test('ignite(stage) advances fire stages with motion and locks to full under reducedMotion/pause', () => {
  const live = mount(null, { skin: '13ghosts', text: K_TEXT, reducedMotion: false });
  assert.equal(live.getStage(), 'embers');
  assert.equal(live.ignite('ouija'), 'ouija');
  assert.equal(live.getStage(), 'ouija');
  assert.equal(live.ignite('full'), 'full');
  assert.equal(live.ignite(0), 'embers');
  assert.equal(live.ignite(1), 'ouija');
  assert.equal(live.ignite(2), 'full');
  live.setMotion(false);
  assert.equal(live.getStage(), 'full');
  assert.equal(live.ignite('embers'), 'full');
  live.destroy();

  const reduced = mount(null, { skin: 'lempyra', text: K_TEXT, reducedMotion: true });
  assert.equal(reduced.getStage(), 'full');
  assert.equal(reduced.ignite('ouija'), 'full');
  reduced.destroy();
});

test('local Three.js vendor module exists and imports cleanly in ESM', async () => {
  const localA = join(here, 'vendor', 'three.module.min.js');
  const localB = join(here, '..', 'IO', 'vendor', 'three.module.min.js');
  const target = existsSync(localA) ? localA : localB;
  assert.ok(existsSync(target), 'Expected local three.module.min.js vendor');
  const THREE = await import(`file://${target}`);
  assert.ok(THREE.WebGLRenderer && THREE.Scene && THREE.PerspectiveCamera);
});
