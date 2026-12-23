/**
 * Fantasmas de glifos en Three.js (un solo Points + ShaderMaterial, cero objetos por glifo).
 * Reutiliza el patrón de buildGlyphAtlas de docs/board/ouija-pill.js.
 * Soporta presencia respiratoria, modo Guardián y separación en dos mitades al ser cortado.
 */

const GLIFOS = [...'0123456789+−×÷=ΣΔΦΨΩλπ∞◊◈▪▫'];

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

export function crearFantasma(THREE, { mobile = false } = {}) {
  const atlas = buildGlyphAtlas(THREE);
  const count = mobile ? 520 : 960;

  const positions = new Float32Array(count * 3);
  const glyphAttr = new Float32Array(count);
  const seedAttr = new Float32Array(count);
  const partAttr = new Float32Array(count); // 0=manto, 1=núcleo/ojos, 2=corona

  for (let i = 0; i < count; i++) {
    const u = (i + 0.5) / count;
    const ang = i * 2.39996323;

    let x, y, z, part = 0;
    if (i < count * 0.14) {
      // Corona / halo superior de glifos
      part = 2;
      const r = 1.25 + (i % 7) * 0.08;
      x = Math.cos(ang) * r;
      y = 1.65 + Math.sin(ang * 2) * 0.14;
      z = Math.sin(ang) * r * 0.65;
    } else if (i < count * 0.24) {
      // Ojos y núcleo rojo intenso
      part = 1;
      const lado = i % 2 === 0 ? -1 : 1;
      const r = 0.18 * Math.sqrt(((i * 17) % 100) / 100);
      x = lado * 0.42 + Math.cos(ang) * r;
      y = 0.68 + Math.sin(ang) * r * 0.7;
      z = 0.62 + Math.sin(i) * 0.08;
    } else {
      // Silueta espectral: capucha arriba, hombros anchos, cola que se afila abajo
      const v = (u - 0.24) / 0.76; // 0..1 de arriba a abajo
      y = 1.45 - v * 3.35;
      const perfil = v < 0.28
        ? 0.45 + Math.sin((v / 0.28) * Math.PI * 0.65) * 0.78 // cabeza/capucha
        : 1.22 * (1 - (v - 0.28) * 0.62) + Math.sin(v * 9.0) * 0.12; // manto
      const rad = perfil * (0.65 + 0.35 * ((i * 31) % 100) / 100);
      x = Math.cos(ang) * rad;
      z = Math.sin(ang) * rad * 0.62;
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
    uSplit: { value: 0 }, // 0 = entero, 0..1 = partido en dos mitades
    uCutAngle: { value: 0 }, // dirección del corte en radianes
    uGuardian: { value: 0 }, // 0 = normal, 1 = Guardián
    uHeat: { value: 0 }, // intensidad por racha
    uHit: { value: 0 }, // destello de impacto
    uAlpha: { value: 1 },
    uRatio: { value: Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 1.75) },
    uColorBase: { value: new THREE.Color('#c8425c') },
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
      uniform float uTime, uSplit, uCutAngle, uGuardian, uHeat, uHit, uRatio;
      varying float vGlyph, vSeed, vPart, vDepth;

      void main() {
        vec3 p = position;

        // Respiración y flotación con presencia
        float breathe = 1.0 + 0.045 * sin(uTime * 1.9 + aSeed * 6.283);
        p *= mix(1.0, 1.28, uGuardian) * breathe;
        p.y += 0.11 * sin(uTime * 1.4 + aSeed * 4.0);

        // Corona gira lentamente alrededor del Guardián
        if (aPart > 1.5) {
          float ang = uTime * (0.45 + uGuardian * 0.75);
          float c = cos(ang), s = sin(ang);
          p.xz = mat2(c, -s, s, c) * p.xz;
          p.y += uGuardian * 0.25;
        } else {
          // Ligera torsión del manto
          float sway = 0.08 * sin(uTime * 1.2 + p.y * 1.4);
          p.x += sway;
        }

        // Separación real en dos mitades según el plano de corte
        if (uSplit > 0.001) {
          vec2 normal = vec2(-sin(uCutAngle), cos(uCutAngle));
          float side = dot(p.xy, normal) >= 0.0 ? 1.0 : -1.0;
          float ease = uSplit * (2.0 - uSplit);
          p.xy += normal * side * ease * (1.85 + aSeed * 0.9);
          p.z -= ease * (0.5 + aSeed * 0.7);
          p.y -= ease * ease * 0.35;
        }

        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vDepth = clamp((p.z + 1.5) * 0.38, 0.0, 1.0);
        vGlyph = aGlyph;
        vSeed = aSeed;
        vPart = aPart;
        gl_Position = projectionMatrix * mv;
        float baseSize = aPart > 0.5 && aPart < 1.5 ? 105.0 : 84.0;
        gl_PointSize = clamp(uRatio * (baseSize + aSeed * 34.0 + uHit * 24.0) / max(-mv.z, 0.5), 7.0, 42.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uAtlas;
      uniform float uCols, uRows, uSplit, uGuardian, uHeat, uHit, uAlpha;
      uniform vec3 uColorBase, uColorCore, uColorHot;
      varying float vGlyph, vSeed, vPart, vDepth;

      void main() {
        vec2 origin = vec2(mod(vGlyph, uCols), floor(vGlyph / uCols));
        vec2 uv = (origin + gl_PointCoord) / vec2(uCols, uRows);
        float mask = texture2D(uAtlas, uv).a;
        if (mask < 0.04) discard;

        vec3 col = mix(uColorBase, uColorCore, 0.35 + vDepth * 0.45 + uGuardian * 0.25);
        if (vPart > 0.5 && vPart < 1.5) {
          col = mix(vec3(1.0, 0.32, 0.38), vec3(1.0, 0.88, 0.76), 0.45 + uGuardian * 0.35);
        } else if (vPart > 1.5) {
          col = mix(uColorCore, uColorHot, 0.55 + uHeat * 0.45);
        }
        col = mix(col, uColorHot, clamp(uHeat * 0.35 + uHit * 0.7, 0.0, 1.0));

        float fade = (1.0 - smoothstep(0.55, 1.0, uSplit)) * uAlpha;
        float alpha = mask * (0.28 + 0.62 * vDepth) * fade;
        if (vPart > 0.5 && vPart < 1.5) alpha *= 1.35;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.95));
      }
    `,
  });

  const mesh = new THREE.Points(geometry, material);
  mesh.position.set(0, 0.15, -3.4);

  let splitT = 0;
  let cortando = false;
  let hitFlash = 0;

  function cortar(trazo = 'derecha') {
    cortando = true;
    splitT = 0.001;
    hitFlash = 1.0;
    uniforms.uCutAngle.value = trazo === 'diagonal' ? -0.58 : 0.06;
  }

  function reiniciar({ guardian = false } = {}) {
    cortando = false;
    splitT = 0;
    hitFlash = 0;
    uniforms.uSplit.value = 0;
    uniforms.uHit.value = 0;
    uniforms.uGuardian.value = guardian ? 1 : 0;
  }

  function actualizar(dt, tiempo, { heat = 0, reduced = false } = {}) {
    uniforms.uTime.value = reduced ? 0 : tiempo;
    uniforms.uHeat.value = heat;
    if (hitFlash > 0) {
      hitFlash = Math.max(0, hitFlash - dt * 3.8);
      uniforms.uHit.value = hitFlash;
    }
    if (cortando) {
      splitT = Math.min(1, splitT + dt * (reduced ? 3.5 : 1.75));
      uniforms.uSplit.value = splitT;
      if (splitT >= 1) cortando = false;
    }
  }

  function dispose() {
    geometry.dispose();
    material.dispose();
    atlas.texture.dispose();
  }

  return {
    mesh,
    cortar,
    reiniciar,
    actualizar,
    setVisible(v) { mesh.visible = v; },
    setRatio(r) { uniforms.uRatio.value = r; },
    dispose,
  };
}
