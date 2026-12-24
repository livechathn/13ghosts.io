/**
 * Los 13 espectros de glifos en Three.js (un solo Points + ShaderMaterial, cero objetos por glifo):
 * - Silueta real de espectro: cabeza/capucha afilada, hombros amplios, brazos/garras que se abren
 *   al acercarse y manto en jirones ondulantes.
 * - 13 variantes distintas por silueta, tamaño, movimiento y matiz (#0..#11 combate + #12 Guardián).
 * - Avanza desde lejos hacia la cámara conforme corre el tiempo (`setProgresoTiempo(0..1)`).
 * - Embiste al jugador cuando falla (`embestir()`), o se parte en dos mitades al cortar (`cortar()`).
 */

const GLIFOS = [...'0123456789+−×÷=ΣΔΦΨΩλπ∞◊◈▪▫'];

// 13 arquetipos distintos dentro de la familia 13ghosts (rojo, brasa, hueso, púrpura abisal)
const ARQUETIPOS = [
  { escala: 0.96, hombros: 1.15, jirones: 5, garras: 1.0, velocidad: 1.5, color: '#d83652', nucleo: '#ff2e4c' },
  { escala: 1.04, hombros: 1.35, jirones: 4, garras: 1.25, velocidad: 1.2, color: '#c42b48', nucleo: '#ff5238' },
  { escala: 0.92, hombros: 0.95, jirones: 7, garras: 0.9, velocidad: 2.2, color: '#e64564', nucleo: '#ff7050' },
  { escala: 1.08, hombros: 1.42, jirones: 3, garras: 1.35, velocidad: 1.1, color: '#a82644', nucleo: '#ff2442' },
  { escala: 0.98, hombros: 1.18, jirones: 6, garras: 1.15, velocidad: 1.8, color: '#d03a6a', nucleo: '#ff4468' },
  { escala: 1.02, hombros: 1.28, jirones: 5, garras: 1.1, velocidad: 1.4, color: '#df4238', nucleo: '#ff7a3c' },
  { escala: 0.94, hombros: 1.05, jirones: 8, garras: 1.3, velocidad: 2.0, color: '#b83258', nucleo: '#ff385c' },
  { escala: 1.10, hombros: 1.45, jirones: 4, garras: 1.2, velocidad: 1.05, color: '#c82040', nucleo: '#ff3048' },
  { escala: 0.95, hombros: 1.12, jirones: 6, garras: 1.4, velocidad: 1.9, color: '#e03c5a', nucleo: '#ff8a48' },
  { escala: 1.05, hombros: 1.32, jirones: 5, garras: 1.15, velocidad: 1.35, color: '#b42a52', nucleo: '#ff2e58' },
  { escala: 1.00, hombros: 1.22, jirones: 7, garras: 1.25, velocidad: 1.65, color: '#d83848', nucleo: '#ff5e40' },
  { escala: 1.12, hombros: 1.48, jirones: 6, garras: 1.45, velocidad: 1.25, color: '#e82848', nucleo: '#ff4238' },
  // #13: El Guardián (mucho más grande y ominoso)
  { escala: 1.46, hombros: 1.62, jirones: 9, garras: 1.65, velocidad: 1.4, color: '#ff2040', nucleo: '#ff9654' },
];

export function buildGlyphAtlas(THREE) {
  const tile = 48;
  const cols = 8;
  const rows = Math.ceil(GLIFOS.length / cols);
  const canvas = document.createElement('canvas');
  canvas.width = tile * cols;
  canvas.height = tile * rows;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 34px ui-monospace, SFMono-Regular, Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  GLIFOS.forEach((g, i) => {
    const x = (i % cols + 0.5) * tile;
    const y = (Math.floor(i / cols) + 0.52) * tile;
    ctx.fillText(g, x, y);
  });
  const tex = new THREE.CanvasTexture(canvas);
  tex.flipY = false;
  tex.needsUpdate = true;
  return { texture: tex, cols, rows, count: GLIFOS.length };
}

export function crearFantasma(THREE, { atlas: atlasCompartido = null, mobile = false } = {}) {
  const atlas = atlasCompartido || buildGlyphAtlas(THREE);
  const atlasPropio = !atlasCompartido;
  const count = mobile ? 640 : 1200;

  const positions = new Float32Array(count * 3);
  const glyphAttr = new Float32Array(count);
  const seedAttr = new Float32Array(count);
  const partAttr = new Float32Array(count); // 0=manto/jirones, 1=ojos/núcleo, 2=corona, 3=brazos/garras

  for (let i = 0; i < count; i++) {
    const u = (i + 0.5) / count;
    const ang = i * 2.39996323;
    let x, y, z, part = 0;

    if (i < count * 0.12) {
      // Corona espectral doble (gira alrededor de la cabeza)
      part = 2;
      const anillo = i % 2 === 0 ? 1.05 : 1.48;
      x = Math.cos(ang) * anillo;
      y = 1.62 + (i % 2 === 0 ? 0.12 : -0.05) + Math.sin(ang * 3) * 0.12;
      z = Math.sin(ang) * anillo * 0.6;
    } else if (i < count * 0.20) {
      // Ojos rasgados incandescentes (part=1, único blanco del espectro) + boca/núcleo coral (part=4)
      const k = (i - count * 0.12) / (count * 0.08);
      if (k < 0.72) {
        part = 1;
        const lado = i % 2 === 0 ? -1 : 1;
        const t = ((i * 23) % 100) / 100;
        x = lado * (0.28 + t * 0.24);
        y = 0.88 + (t - 0.5) * 0.12 * lado * -0.5 + ((i * 7) % 10 - 5) * 0.012;
        z = 0.62 + Math.sin(t * Math.PI) * 0.12;
      } else {
        part = 4;
        const r = 0.22 * Math.sqrt(((i * 19) % 100) / 100);
        x = Math.cos(ang) * r;
        y = 0.18 + Math.sin(ang) * r;
        z = 0.55;
      }
    } else if (i < count * 0.42) {
      // Brazos y garras espectrales que salen de los hombros y se extienden hacia adelante
      part = 3;
      const lado = i % 2 === 0 ? -1 : 1;
      const t = ((i * 37) % 1000) / 1000; // 0 en hombro -> 1 en punta de garra
      const curvaY = 0.48 - t * 0.75 + Math.sin(t * Math.PI) * 0.26;
      const ancho = 0.92 + t * 0.95;
      const spread = (1 - t * 0.65) * 0.22;
      x = lado * ancho + Math.cos(ang) * spread;
      y = curvaY + Math.sin(ang) * spread;
      z = 0.12 + t * 1.15 + Math.sin(ang) * spread * 0.5;
    } else {
      // Silueta espectral: capucha puntiaguda, hombros anchos, manto deshilachado en jirones
      const v = (u - 0.42) / 0.58; // 0 arriba -> 1 abajo
      if (v < 0.24) {
        // Cabeza / capucha afilada hacia arriba
        const h = v / 0.24; // 0 punta -> 1 cuello
        y = 1.62 - h * 0.92;
        const rad = Math.pow(h, 0.72) * 0.72;
        x = Math.cos(ang) * rad;
        z = Math.sin(ang) * rad * 0.68;
      } else {
        // Hombros amplios -> manto rasgado en tiras desiguales que se disuelven hacia abajo
        const m = (v - 0.24) / 0.76; // 0 hombros -> 1 puntas de jirones
        const tiras = 0.5 + 0.5 * Math.sin(ang * 6.0 + ((i * 13) % 7));
        const largoExtra = (tiras * 0.85 + (((i * 29) % 100) / 100) * 0.45) * m;
        y = 0.70 - m * 2.15 - largoExtra * 0.95;
        const hombro = Math.sin(Math.min(1, m * 3.5) * Math.PI * 0.5);
        const baseRad = (0.85 + hombro * 0.52) * (1.0 - m * 0.35);
        const jiron = Math.cos(ang * 6.0) * 0.28 * m;
        const rad = Math.max(0.14, baseRad + jiron);
        x = Math.cos(ang) * rad;
        z = Math.sin(ang) * rad * 0.52 - m * 0.25;
      }
    }

    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;
    glyphAttr[i] = i % atlas.count;
    seedAttr[i] = u;
    partAttr[i] = part;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aGlyph', new THREE.BufferAttribute(glyphAttr, 1));
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(seedAttr, 1));
  geometry.setAttribute('aPart', new THREE.BufferAttribute(partAttr, 1));

  const uniforms = {
    uAtlas: { value: atlas.texture },
    uCols: { value: atlas.cols },
    uRows: { value: atlas.rows },
    uTime: { value: 0 },
    uSplit: { value: 0 },
    uCutAngle: { value: 0 },
    uGuardian: { value: 0 },
    uHeat: { value: 0 },
    uHit: { value: 0 },
    uApproach: { value: 0 }, // 0 lejos -> 1 encima del jugador
    uLunge: { value: 0 }, // embestida al fallar
    uScale: { value: 1.0 },
    uShoulders: { value: 1.15 },
    uClaws: { value: 1.0 },
    uSpeed: { value: 1.5 },
    uShreds: { value: 5.0 },
    uAlpha: { value: 1 },
    uRatio: { value: Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 1.75) },
    uColorBase: { value: new THREE.Color('#d83652') },
    uColorCore: { value: new THREE.Color('#ff2e4c') },
    uColorHot: { value: new THREE.Color('#ff9d5c') },
  };

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms,
    vertexShader: `
      attribute float aGlyph, aSeed, aPart;
      uniform float uTime, uSplit, uCutAngle, uGuardian, uHeat, uHit, uApproach, uLunge;
      uniform float uScale, uShoulders, uClaws, uSpeed, uShreds, uRatio;
      varying float vGlyph, vSeed, vPart, vDepth, vTailFade;

      void main() {
        vec3 p = position;
        float tailFade = 1.0;

        // Forma propia de cada uno de los 13 fantasmas
        if (aPart < 0.5) {
          p.x *= uShoulders;
          // Manto ondeando y deshilachándose hasta desaparecer abajo (cero corte recto)
          float low = clamp((0.55 - p.y) * 0.42, 0.0, 1.0);
          p.x += sin(uTime * uSpeed * 1.4 + p.y * 2.6 + aSeed * uShreds * 3.0) * 0.2 * low;
          p.z += cos(uTime * uSpeed + aSeed * uShreds * 2.0) * 0.16 * low;
          p.y -= low * low * 0.22 * (0.5 + 0.5 * sin(aSeed * uShreds * 6.283 + uTime * 1.1));
          tailFade = 1.0 - smoothstep(-0.75, -2.35, p.y);
        } else if (aPart > 2.5 && aPart < 3.5) {
          // Brazos y garras se abren y estiran hacia el jugador conforme se acerca o embiste
          float reach = 1.0 + uApproach * 0.45 + uLunge * 0.85;
          p.x *= uClaws * (0.95 + uApproach * 0.25);
          p.z *= reach;
          p.y += sin(uTime * uSpeed * 1.8 + aSeed * 8.0) * 0.12;
        } else if (aPart > 1.5 && aPart < 2.5) {
          // Corona rotatoria
          float dir = mod(aGlyph, 2.0) < 1.0 ? 1.0 : -1.0;
          float ang = uTime * dir * (0.55 + uGuardian * 0.85 + uApproach * 0.6);
          float c = cos(ang), s = sin(ang);
          p.xz = mat2(c, -s, s, c) * p.xz;
          p.y += uGuardian * 0.22;
        }

        // Latido que se acelera cuando el tiempo se acaba
        float pulseFreq = 1.8 + uApproach * 4.5 + uGuardian * 1.2;
        float breathe = 1.0 + (0.045 + uApproach * 0.04) * sin(uTime * pulseFreq + aSeed * 5.0);
        p *= uScale * breathe;
        p.y += 0.11 * sin(uTime * uSpeed + aSeed * 4.0);

        // Separación real en dos mitades al ser cortado
        if (uSplit > 0.001) {
          vec2 normal = vec2(-sin(uCutAngle), cos(uCutAngle));
          float side = dot(p.xy, normal) >= 0.0 ? 1.0 : -1.0;
          float ease = uSplit * (2.0 - uSplit);
          p.xy += normal * side * ease * (2.0 + aSeed * 0.95);
          p.z -= ease * (0.55 + aSeed * 0.8);
          p.y -= ease * ease * 0.4;
        }

        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vDepth = clamp((p.z + 1.6) * 0.36, 0.0, 1.0);
        vGlyph = aGlyph;
        vSeed = aSeed;
        vPart = aPart;
        vTailFade = tailFade;
        gl_Position = projectionMatrix * mv;
        float baseSize = aPart > 0.5 && aPart < 1.5 ? 124.0 : aPart > 2.5 && aPart < 3.5 ? 102.0 : 94.0;
        gl_PointSize = clamp(uRatio * (baseSize + aSeed * 34.0 + uHit * 26.0 + uLunge * 22.0) / max(-mv.z, 0.45), 7.0, 50.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uAtlas;
      uniform float uCols, uRows, uSplit, uGuardian, uHeat, uHit, uApproach, uLunge, uAlpha;
      uniform vec3 uColorBase, uColorCore, uColorHot;
      varying float vGlyph, vSeed, vPart, vDepth, vTailFade;

      void main() {
        vec2 origin = vec2(mod(vGlyph, uCols), floor(vGlyph / uCols));
        vec2 uv = (origin + gl_PointCoord) / vec2(uCols, uRows);
        float mask = texture2D(uAtlas, uv).a;
        if (mask < 0.04) discard;

        vec3 col = mix(uColorBase, uColorCore, 0.45 + vDepth * 0.45 + uGuardian * 0.25 + uApproach * 0.28);
        if (vPart > 0.5 && vPart < 1.5) {
          // Ojos: único blanco del espectro
          col = mix(vec3(1.0, 0.55, 0.58), vec3(1.0, 0.96, 0.92), 0.65 + uGuardian * 0.25 + uLunge * 0.25);
        } else if (vPart > 1.5 && vPart < 2.5) {
          // Corona
          col = mix(uColorCore, uColorHot, 0.55 + uHeat * 0.4);
        } else if (vPart > 2.5) {
          // Garras (part=3) y boca/núcleo (part=4) en coral, nunca blanco
          col = mix(vec3(0.95, 0.28, 0.36), vec3(1.0, 0.48, 0.46), 0.35 + uApproach * 0.45 + uLunge * 0.35);
        } else {
          // Cabeza y hombros en rojo-coral vivo (sin llegar a blanco)
          col = mix(col, vec3(0.98, 0.42, 0.44), clamp(vTailFade * 0.35 + uApproach * 0.2, 0.0, 0.5));
        }
        col = mix(col, uColorHot, clamp(uHeat * 0.25 + uHit * 0.55 + uLunge * 0.3, 0.0, 0.85));

        float fade = (1.0 - smoothstep(0.52, 1.0, uSplit)) * uAlpha * vTailFade;
        float alpha = mask * (0.42 + 0.54 * vDepth + uApproach * 0.16) * fade;
        if (vPart > 0.5 && vPart < 1.5) alpha *= 1.45;
        if (vPart > 2.5 && vPart < 3.5) alpha *= 1.15;
        if (vPart > 3.5) alpha *= 0.85;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.96));
      }
    `,
  });

  const mesh = new THREE.Points(geometry, material);
  mesh.position.set(0, 0.18, -5.2);
  mesh.renderOrder = 2;

  let baseY = 0.18;
  let splitT = 0;
  let cortando = false;
  let hitFlash = 0;
  let approach = 0;
  let lungeT = 0;
  let embistiendo = false;
  let entradaT = 1;
  let esGuardian = false;

  function aplicarArquetipo(indice) {
    const arq = ARQUETIPOS[Math.max(0, Math.min(ARQUETIPOS.length - 1, indice))];
    uniforms.uScale.value = arq.escala;
    uniforms.uShoulders.value = arq.hombros;
    uniforms.uClaws.value = arq.garras;
    uniforms.uSpeed.value = arq.velocidad;
    uniforms.uShreds.value = arq.jirones;
    uniforms.uColorBase.value.set(arq.color);
    uniforms.uColorCore.value.set(arq.nucleo);
  }

  function cortar(trazo = 'derecha') {
    cortando = true;
    embistiendo = false;
    splitT = 0.001;
    hitFlash = 1.0;
    uniforms.uCutAngle.value = trazo === 'diagonal' ? -0.58 : 0.06;
  }

  function embestir() {
    embistiendo = true;
    lungeT = 0.001;
    hitFlash = 0.85;
  }

  function reiniciar({ guardian = false, indice = 0 } = {}) {
    esGuardian = guardian;
    aplicarArquetipo(guardian ? 12 : (indice % 12));
    cortando = false;
    embistiendo = false;
    splitT = 0;
    lungeT = 0;
    hitFlash = 0;
    approach = 0;
    entradaT = guardian ? 0 : 0.5;
    uniforms.uSplit.value = 0;
    uniforms.uHit.value = 0;
    uniforms.uLunge.value = 0;
    uniforms.uApproach.value = 0;
    uniforms.uGuardian.value = guardian ? 1 : 0;
    mesh.position.z = guardian ? -9.5 : -6.6;
  }

  function setProgresoTiempo(p) {
    approach = Math.max(0, Math.min(1, p));
    uniforms.uApproach.value = approach;
  }

  function actualizar(dt, tiempo, { heat = 0, reduced = false } = {}) {
    uniforms.uTime.value = reduced ? 0 : tiempo;
    uniforms.uHeat.value = heat;
    if (hitFlash > 0) {
      hitFlash = Math.max(0, hitFlash - dt * 3.4);
      uniforms.uHit.value = hitFlash;
    }
    if (entradaT < 1) {
      entradaT = Math.min(1, entradaT + dt * (esGuardian ? 1.1 : 2.5));
    }

    // Distancia real que cuenta el tiempo: lejos (-6.8) -> muy cerca (-1.95)
    const zLejos = esGuardian ? -7.2 : -6.6;
    const zCerca = esGuardian ? -2.35 : -2.05;
    const zObjetivo = zLejos + (zCerca - zLejos) * (reduced ? approach : Math.pow(approach, 0.88));
    let z = entradaT < 1 ? (-10.5 + (zObjetivo + 10.5) * entradaT) : zObjetivo;

    if (embistiendo) {
      lungeT = Math.min(1, lungeT + dt * 2.8);
      const pico = Math.sin(lungeT * Math.PI);
      uniforms.uLunge.value = pico;
      z += pico * 2.6;
      if (lungeT >= 1) {
        embistiendo = false;
        uniforms.uLunge.value = 0;
      }
    }

    mesh.position.z += (z - mesh.position.z) * Math.min(1, dt * 8.0);
    mesh.position.y = baseY + (esGuardian ? 0.16 : 0);

    if (cortando) {
      splitT = Math.min(1, splitT + dt * (reduced ? 3.5 : 1.8));
      uniforms.uSplit.value = splitT;
      if (splitT >= 1) cortando = false;
    }
  }

  function dispose() {
    geometry.dispose();
    material.dispose();
    if (atlasPropio) atlas.texture.dispose();
  }

  return {
    mesh,
    cortar,
    embestir,
    reiniciar,
    setProgresoTiempo,
    actualizar,
    setBaseY(y) { baseY = y; mesh.position.y = y; },
    setVisible(v) { mesh.visible = v; },
    setRatio(r) { uniforms.uRatio.value = r; },
    getZ: () => mesh.position.z,
    dispose,
  };
}
