import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { K_TEXT, NODE_ORDER, mount, verifyVerbatimText } from './ouija-pill.js';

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

test('ouija-pill.js has zero external URLs, zero autoplay, zero wheel hijacking, and handles context lost', () => {
  const src = readFileSync(join(here, 'ouija-pill.js'), 'utf8');
  assert.equal(/https?:\/\//i.test(src), false, 'Must not contain external URLs');
  assert.equal(/autoplay/i.test(src), false, 'Must not use autoplay');
  assert.equal(/window\.\w+\s*=(?!=)/.test(src), false, 'Must not pollute window globals');
  assert.equal(/addEventListener\(\s*['"]wheel['"]/.test(src), false, 'Must not hijack wheel scroll');
  assert.equal(/webglcontextlost/.test(src), true, 'Must handle webglcontextlost');
});

test('mount(null, opts) returns clean API and preserves verbatim text', () => {
  const api = mount(null, { skin: '13ghosts', text: K_TEXT, reducedMotion: true });
  assert.equal(typeof api.setProgress, 'function');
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

test('setProgress(t) handles bounds, out-of-range, abrupt jumps, monotonic textProgress, readability dim, and reducedMotion -> t=1', () => {
  const live = mount(null, { skin: '13ghosts', text: K_TEXT, reducedMotion: false });

  // Lower bound & out-of-range
  const s0 = live.setProgress(0);
  assert.equal(s0.progress, 0);
  assert.equal(s0.phase, 'box');
  assert.equal(s0.textProgress, 0);
  assert.equal(s0.interactive, false);

  assert.equal(live.setProgress(-0.75).progress, 0);
  assert.equal(live.setProgress(Number.NaN).progress, 0);
  assert.equal(live.setProgress(-Infinity).progress, 0);

  // Mid-text band: readability dim active, phase unfold
  const sMid = live.setProgress(0.45);
  assert.equal(sMid.phase, 'unfold');
  assert.ok(sMid.textProgress > 0.4 && sMid.textProgress < 0.6);
  assert.ok(sMid.textDim > 0.3, 'Expected readability dim during text band');
  assert.equal(sMid.interactive, false);

  // Abrupt jump backward: progress & phase follow scroll, but textProgress stays monotonic (never untypes)
  const sBack = live.setProgress(0.1);
  assert.equal(sBack.progress, 0.1);
  assert.equal(sBack.phase, 'box');
  assert.equal(sBack.textProgress, sMid.textProgress);

  // Abrupt jump forward beyond upper bound -> clamped to 1, climax IO, interactive, full brightness
  const sMax = live.setProgress(2.5);
  assert.equal(sMax.progress, 1);
  assert.equal(sMax.phase, 'io');
  assert.equal(sMax.textProgress, 1);
  assert.equal(sMax.interactive, true);
  assert.equal(sMax.textDim, 0);

  // Pause locks to t=1
  live.setMotion(false);
  const sPaused = live.setProgress(0.05);
  assert.equal(sPaused.progress, 1);
  assert.equal(sPaused.phase, 'io');
  assert.equal(sPaused.textProgress, 1);
  assert.equal(sPaused.interactive, true);
  live.destroy();

  // reducedMotion -> always t=1 (box open & still)
  const reduced = mount(null, { skin: 'lempyra', text: K_TEXT, reducedMotion: true });
  const r0 = reduced.setProgress(0);
  assert.equal(r0.progress, 1);
  assert.equal(r0.phase, 'io');
  assert.equal(r0.textProgress, 1);
  assert.equal(r0.interactive, true);
  assert.equal(r0.textDim, 0);
  reduced.destroy();
});

test('node order puts 1-9 first and 0 (Channel IO) last in sigil awakening and path cascade', () => {
  assert.deepEqual(NODE_ORDER, [1, 2, 3, 4, 5, 6, 7, 8, 9, 0]);
  const src = readFileSync(join(here, 'ouija-pill.js'), 'utf8');
  const specsBlock = src.match(/const NODE_SPECS = \[([\s\S]*?)\];/);
  assert.ok(specsBlock, 'Expected NODE_SPECS');
  const specIds = [...specsBlock[1].matchAll(/id:\s*(\d)/g)].map(m => Number(m[1]));
  assert.deepEqual(specIds, [1, 2, 3, 4, 5, 6, 7, 8, 9, 0]);

  const edgesBlock = src.match(/const PATH_EDGES = \[([\s\S]*?)\];/);
  assert.ok(edgesBlock, 'Expected PATH_EDGES');
  const pairs = [...edgesBlock[1].matchAll(/\[(\d),\s*(\d)\]/g)].map(m => [Number(m[1]), Number(m[2])]);
  // First 16 paths connect 1-8 and crown 9 (none touch 0); final 6 paths converge into 0
  assert.equal(pairs.slice(0, 16).some(([a, b]) => a === 0 || b === 0), false);
  assert.equal(pairs.slice(16).every(([a, b]) => a === 0 || b === 0), true);
});

test('local Three.js vendor module exists and imports cleanly in ESM', async () => {
  const localA = join(here, 'vendor', 'three.module.min.js');
  const localB = join(here, '..', 'IO', 'vendor', 'three.module.min.js');
  const target = existsSync(localA) ? localA : localB;
  assert.ok(existsSync(target), 'Expected local three.module.min.js vendor');
  const THREE = await import(`file://${target}`);
  assert.ok(THREE.WebGLRenderer && THREE.Scene && THREE.PerspectiveCamera);
});
