/**
 * Santuario nocturno 13ghosts para el Dojo de cálculo mental.
 * - 4 draw calls: suelo reflectante, avenida de torii de glifos, brasas ascendentes, luna/grieta roja.
 * - <= 3,400 vértices en escritorio, <= 1,700 en móvil. Sin luces, sombras ni texturas externas.
 * - Zona central (x en [-1.6, 1.6], z hasta -4) despejada y oscura para lectura de cifras.
 */

function mulberry32(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function crearLugar(THREE, { atlas, mobile = false } = {}) {
  if (!atlas || !atlas.texture) {
    throw new Error('crearLugar requiere { atlas } de buildGlyphAtlas(THREE)');
  }

  const grupo = new THREE.Group();
  grupo.name = 'dojo-lugar';
  const disposables = [];
  const rng = mulberry32(13007);

  const initialRatio = typeof window !== 'undefined'
    ? Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 1.75)
    : 1;

  // -------------------------------------------------------------------------
  // 1) Suelo nocturno oscuro con reflejos suaves de la luna y los torii (1 DC, 4 verts)
  // -------------------------------------------------------------------------
  const floorGeo = new THREE.PlaneGeometry(42, 42, 1, 1);
  const floorUniforms = {
    uTime: { value: 0 },
    uCalor: { value: 0 },
    uAmenaza: { value: 0 },
  };
  const floorMat = new THREE.ShaderMaterial({
    transparent: false,
    depthWrite: true,
    uniforms: floorUniforms,
    vertexShader: `
      varying vec3 vWorld;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime, uCalor, uAmenaza;
      varying vec3 vWorld;

      float hash21(vec2 p) {
        p = fract(p * vec2(234.34, 435.345));
        p += dot(p, p + 34.23);
        return fract(p.x * p.y);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      void main() {
        vec2 xz = vWorld.xz;
        float z = xz.y;
        float dist = length(xz - vec2(0.0, 2.5));

        vec3 bg = vec3(0.0275, 0.0196, 0.0392); // #07050a
        vec3 red = vec3(1.0, 0.180, 0.298);     // #ff2e4c
        vec3 ember = vec3(1.0, 0.416, 0.169);   // #ff6a2b

        // Textura húmeda con ondas horizontales sutiles (piedra oscura reflejando la avenida)
        float n1 = noise(vec2(xz.x * 0.9, xz.y * 1.9 + uTime * 0.08));
        float n2 = noise(vec2(xz.x * 2.4 - uTime * 0.04, xz.y * 4.5));
        float ripple = 0.5 + 0.5 * sin(xz.y * 3.8 + n1 * 3.2 - uTime * 0.6);
        float sheen = 0.45 + 0.35 * (n1 * 0.6 + n2 * 0.4) + 0.20 * ripple;

        // Reflejo de la luna/grieta roja a lo largo de la avenida (oscuro en el centro de combate)
        float combatClear = smoothstep(-3.8, -7.2, z);
        float moonRefl = exp(-xz.x * xz.x * 0.36) * smoothstep(-2.4, -9.5, z) * smoothstep(-26.0, -13.0, z);
        moonRefl *= (0.28 + 0.62 * sheen) * (0.42 + uCalor * 0.58);

        // Reflejos laterales bajo las columnas de los torii (x ~ +-2.65)
        float colDist = abs(abs(xz.x) - 2.65);
        float colGlow = exp(-colDist * colDist * 2.4) * smoothstep(-3.6, -6.2, z) * smoothstep(-24.0, -10.5, z);
        colGlow *= (0.28 + 0.55 * sheen) * (0.48 + uCalor * 0.68);

        // Anillo ritual tenue alrededor del tatami (mantiene oscuro el centro interior)
        float rTatami = length(xz - vec2(0.0, -3.4));
        float ring1 = exp(-pow((rTatami - 2.18) * 10.5, 2.0)) * 0.24;
        float ring2 = exp(-pow((rTatami - 3.65) * 8.0, 2.0)) * 0.13;
        float tatami = (ring1 + ring2) * (0.42 + uCalor * 0.85);

        // Pulso de amenaza (latido contenido y cierre de luz periférica)
        float pulse = 1.0 + uAmenaza * 0.28 * sin(uTime * 6.5);
        float threatDim = 1.0 - uAmenaza * 0.45 * smoothstep(2.5, 11.0, dist);

        vec3 reflCol = mix(red, ember, clamp(uCalor * 0.62, 0.0, 1.0));
        vec3 col = bg;
        col += reflCol * moonRefl * 0.48 * pulse * (0.28 + 0.72 * combatClear);
        col += mix(red, ember, 0.25 + uCalor * 0.5) * colGlow * 0.48 * pulse;
        col += mix(red, ember, uCalor * 0.5) * tatami * pulse;

        // Niebla exponencial suave hacia #07050a (sin corte duro en el horizonte)
        float fog = exp(-0.0058 * dist * dist) * smoothstep(-28.0, -18.0, z);
        col = mix(bg, col * threatDim, clamp(fog, 0.0, 1.0));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.set(0, -1.78, -12.0);
  grupo.add(floorMesh);
  disposables.push(floorGeo, floorMat);

  // -------------------------------------------------------------------------
  // 2) Avenida de torii de glifos que se pierden en la niebla (1 DC, Points)
  // -------------------------------------------------------------------------
  const toriiZs = [-5.2, -8.5, -12.2, -16.4, -21.0];
  const ptsPerTorii = mobile ? 320 : 640;
  const toriiTotal = toriiZs.length * ptsPerTorii;

  const tPos = new Float32Array(toriiTotal * 3);
  const tGlyph = new Float32Array(toriiTotal);
  const tSeed = new Float32Array(toriiTotal);
  const tEdge = new Float32Array(toriiTotal); // 0 = cuerpo, 1 = borde/dintel encendido por calor

  let idx = 0;
  for (let g = 0; g < toriiZs.length; g++) {
    const zBase = toriiZs[g];
    const halfW = 2.55 + g * 0.14;
    const hTop = 2.85 + g * 0.08;
    const hBase = -1.76;
    const nCol = Math.floor(ptsPerTorii * 0.29); // cada columna
    const nKasagi = Math.floor(ptsPerTorii * 0.22); // dintel superior curvo
    const nNuki = Math.floor(ptsPerTorii * 0.14); // travesaño inferior
    const nAccent = ptsPerTorii - nCol * 2 - nKasagi - nNuki;

    const pushPt = (x, y, z, edge) => {
      tPos[idx * 3] = x;
      tPos[idx * 3 + 1] = y;
      tPos[idx * 3 + 2] = z;
      tGlyph[idx] = Math.floor(rng() * atlas.count);
      tSeed[idx] = rng();
      tEdge[idx] = edge;
      idx++;
    };

    // Dos columnas laterales (fuera de x in [-1.6, 1.6])
    for (const side of [-1, 1]) {
      for (let i = 0; i < nCol; i++) {
        const u = (i + rng() * 0.7) / nCol;
        const y = hBase + u * (hTop - hBase);
        const taper = 1.0 - u * 0.12;
        const ang = rng() * Math.PI * 2;
        const rad = (0.14 + rng() * 0.09) * taper;
        const x = side * (halfW - u * 0.12) + Math.cos(ang) * rad;
        const z = zBase + Math.sin(ang) * rad;
        const isInnerEdge = (side * Math.cos(ang) < -0.25) ? 0.85 : 0.15;
        pushPt(x, y, z, isInnerEdge);
      }
    }

    // Dintel superior (kasagi) con puntas ligeramente elevadas
    for (let i = 0; i < nKasagi; i++) {
      const s = (i / Math.max(1, nKasagi - 1)) * 2 - 1; // -1..1
      const span = halfW + 0.95;
      const x = s * span + (rng() - 0.5) * 0.08;
      const curve = Math.pow(Math.abs(s), 2.3) * 0.42;
      const y = hTop + 0.12 + curve + (rng() - 0.5) * 0.16;
      const z = zBase + (rng() - 0.5) * 0.18;
      pushPt(x, y, z, 0.95);
    }

    // Travesaño inferior (nuki)
    for (let i = 0; i < nNuki; i++) {
      const s = (i / Math.max(1, nNuki - 1)) * 2 - 1;
      const span = halfW + 0.52;
      const x = s * span + (rng() - 0.5) * 0.06;
      const y = hTop - 0.58 + (rng() - 0.5) * 0.12;
      const z = zBase + (rng() - 0.5) * 0.14;
      pushPt(x, y, z, 0.65);
    }

    // Puntal central superior (gakuzuka) + pedestal de base
    for (let i = 0; i < nAccent; i++) {
      if (i < nAccent * 0.4) {
        const u = rng();
        pushPt(
          (rng() - 0.5) * 0.18,
          hTop - 0.56 + u * 0.68,
          zBase + (rng() - 0.5) * 0.12,
          1.0
        );
      } else {
        const side = i % 2 === 0 ? -1 : 1;
        const ang = rng() * Math.PI * 2;
        const rad = 0.22 + rng() * 0.14;
        pushPt(
          side * halfW + Math.cos(ang) * rad,
          hBase + rng() * 0.22,
          zBase + Math.sin(ang) * rad,
          0.5
        );
      }
    }
  }

  const toriiGeo = new THREE.BufferGeometry();
  toriiGeo.setAttribute('position', new THREE.BufferAttribute(tPos, 3));
  toriiGeo.setAttribute('aGlyph', new THREE.BufferAttribute(tGlyph, 1));
  toriiGeo.setAttribute('aSeed', new THREE.BufferAttribute(tSeed, 1));
  toriiGeo.setAttribute('aEdge', new THREE.BufferAttribute(tEdge, 1));

  const toriiUniforms = {
    uAtlas: { value: atlas.texture },
    uCols: { value: atlas.cols },
    uRows: { value: atlas.rows },
    uTime: { value: 0 },
    uCalor: { value: 0 },
    uAmenaza: { value: 0 },
    uToriiDim: { value: 0.40 },
    uRatio: { value: initialRatio },
  };

  const toriiMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: toriiUniforms,
    vertexShader: `
      attribute float aGlyph, aSeed, aEdge;
      uniform float uTime, uCalor, uAmenaza, uRatio;
      varying float vGlyph, vEdge, vFog, vPulse, vCenterMask;

      void main() {
        vec3 p = position;
        // Sutil respiración vertical de los glifos arquitectónicos
        p.y += sin(uTime * 0.9 + aSeed * 6.283 + p.z * 0.3) * 0.025;

        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float dist = max(-mv.z, 0.5);
        vFog = exp(-0.0046 * dist * dist);
        vGlyph = aGlyph;
        vEdge = aEdge;
        vPulse = 0.85 + 0.15 * sin(uTime * (1.8 + uAmenaza * 5.0) + aSeed * 6.283);
        // Más oscuro detrás del cuerpo central del espectro para separación inmediata
        vCenterMask = 0.25 + 0.75 * smoothstep(0.95, 2.45, abs(p.x));

        gl_Position = projectionMatrix * mv;
        float sz = (74.0 + aSeed * 24.0 + aEdge * uCalor * 18.0);
        gl_PointSize = clamp(uRatio * sz / dist, 4.5, 24.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uAtlas;
      uniform float uCols, uRows, uCalor, uAmenaza, uToriiDim;
      varying float vGlyph, vEdge, vFog, vPulse, vCenterMask;

      void main() {
        if (uToriiDim <= 0.005) discard;
        vec2 origin = vec2(mod(vGlyph, uCols), floor(vGlyph / uCols));
        vec2 uv = (origin + gl_PointCoord) / vec2(uCols, uRows);
        float mask = texture2D(uAtlas, uv).a;
        if (mask < 0.05) discard;

        vec3 dimCrimson = vec3(0.46, 0.10, 0.19);
        vec3 red = vec3(0.92, 0.15, 0.26);
        vec3 ember = vec3(1.0, 0.416, 0.169);

        vec3 col = mix(dimCrimson, red, 0.32 + vEdge * 0.45 + uAmenaza * 0.18);
        col = mix(col, ember, clamp(vEdge * uCalor * 0.75, 0.0, 1.0));

        float threatScale = mix(1.0, 0.62 + 0.48 * vEdge, uAmenaza);
        float alpha = mask * (0.30 + 0.42 * vEdge + 0.22 * uCalor * vEdge) * vFog * vPulse * threatScale * vCenterMask * uToriiDim;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.75));
      }
    `,
  });

  const toriiPoints = new THREE.Points(toriiGeo, toriiMat);
  grupo.add(toriiPoints);
  disposables.push(toriiGeo, toriiMat);

  // -------------------------------------------------------------------------
  // 3) Brasas que suben por los flancos y el fondo (1 DC, Points)
  // -------------------------------------------------------------------------
  const emberCount = mobile ? 210 : 420;
  const ePos = new Float32Array(emberCount * 3);
  const eSpeed = new Float32Array(emberCount);
  const eSeed = new Float32Array(emberCount);

  for (let i = 0; i < emberCount; i++) {
    const z = -1.2 - rng() * 19.5;
    let x = (rng() - 0.5) * 11.0;
    // Mantiene despejado el centro de combate (x in [-1.6, 1.6], z > -4.5)
    if (z > -4.6 && Math.abs(x) < 1.9) {
      x = (x < 0 ? -1 : 1) * (1.95 + rng() * 3.4);
    }
    const y = -1.75 + rng() * 5.8;
    ePos[i * 3] = x;
    ePos[i * 3 + 1] = y;
    ePos[i * 3 + 2] = z;
    eSpeed[i] = 0.28 + rng() * 0.65;
    eSeed[i] = rng();
  }

  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute('position', new THREE.BufferAttribute(ePos, 3));
  emberGeo.setAttribute('aSpeed', new THREE.BufferAttribute(eSpeed, 1));
  emberGeo.setAttribute('aSeed', new THREE.BufferAttribute(eSeed, 1));

  const emberUniforms = {
    uTime: { value: 0 },
    uCalor: { value: 0 },
    uAmenaza: { value: 0 },
    uRatio: { value: initialRatio },
  };

  const emberMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: emberUniforms,
    vertexShader: `
      attribute float aSpeed, aSeed;
      uniform float uTime, uCalor, uAmenaza, uRatio;
      varying float vHeat, vAlpha;

      void main() {
        vec3 p = position;
        float span = 5.8;
        float speedMult = 1.0 + uCalor * 1.35;
        float yOff = mod(p.y + 1.75 + uTime * aSpeed * speedMult, span);
        p.y = -1.75 + yOff;
        p.x += sin(uTime * (0.7 + aSeed) + aSeed * 6.283) * 0.22;

        float life = yOff / span;
        float fade = smoothstep(0.0, 0.14, life) * (1.0 - smoothstep(0.72, 1.0, life));

        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float dist = max(-mv.z, 0.5);
        float fog = exp(-0.0038 * dist * dist);

        vHeat = clamp(0.32 + aSeed * 0.45 + uCalor * 0.55, 0.0, 1.0);
        float pulse = 0.82 + 0.18 * sin(uTime * (3.5 + uAmenaza * 5.0) + aSeed * 12.0);
        vAlpha = fade * fog * pulse * (0.52 + uCalor * 0.48);

        gl_Position = projectionMatrix * mv;
        float sz = (32.0 + aSeed * 30.0) * (1.0 + uCalor * 0.6);
        gl_PointSize = clamp(uRatio * sz / dist, 3.5, 20.0);
      }
    `,
    fragmentShader: `
      varying float vHeat, vAlpha;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c);
        if (d > 0.5) discard;
        float glow = exp(-d * d * 18.0);
        vec3 red = vec3(1.0, 0.180, 0.298);   // #ff2e4c
        vec3 ember = vec3(1.0, 0.416, 0.169); // #ff6a2b
        vec3 core = vec3(1.0, 0.82, 0.58);
        vec3 col = mix(red, ember, vHeat);
        col = mix(col, core, smoothstep(0.55, 1.0, glow) * 0.55);
        gl_FragColor = vec4(col, clamp(glow * vAlpha, 0.0, 0.95));
      }
    `,
  });

  const emberPoints = new THREE.Points(emberGeo, emberMat);
  grupo.add(emberPoints);
  disposables.push(emberGeo, emberMat);

  // -------------------------------------------------------------------------
  // 4) Eclipse rojo profundo muy al fondo, enmarcado en lo alto (1 DC, 4 verts)
  // -------------------------------------------------------------------------
  const moonGeo = new THREE.PlaneGeometry(10.5, 10.5, 1, 1);
  const moonUniforms = {
    uTime: { value: 0 },
    uCalor: { value: 0 },
    uAmenaza: { value: 0 },
    uEclipseDim: { value: 1.0 },
  };
  const moonMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    uniforms: moonUniforms,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime, uCalor, uAmenaza, uEclipseDim;
      varying vec2 vUv;

      void main() {
        // Se apaga conforme sube amenaza (el espectro lo tapa) o si uEclipseDim baja
        float vis = (1.0 - smoothstep(0.12, 0.65, uAmenaza)) * uEclipseDim;
        if (vis <= 0.01) discard;
        vec2 p = (vUv - 0.5) * 2.0; // -1..1
        float r = length(p);
        if (r > 1.0) discard;

        vec3 bg = vec3(0.0275, 0.0196, 0.0392); // #07050a
        vec3 deepRed = vec3(0.76, 0.08, 0.20);  // rojo profundo
        vec3 red = vec3(1.0, 0.180, 0.298);     // #ff2e4c
        vec3 ember = vec3(1.0, 0.416, 0.169);   // #ff6a2b

        // Eclipse: disco negro con anillo fino y parejo de rojo profundo, sin línea
        float eclipseR = 0.21 - uAmenaza * 0.015;
        float blackDisc = smoothstep(eclipseR + 0.012, eclipseR - 0.008, r);
        float ring = exp(-pow((r - eclipseR) / 0.024, 2.0));
        float corona = exp(-pow(max(0.0, r - eclipseR) * 5.2, 2.0)) * 0.34;
        float outerGlow = exp(-r * r * 6.0) * 0.10;

        float pulse = 1.0 + uAmenaza * 0.22 * sin(uTime * 6.5);
        float edgeFade = smoothstep(0.96, 0.48, r);

        vec3 ringCol = mix(deepRed, red, clamp(0.35 + uCalor * 0.45 + uAmenaza * 0.2, 0.0, 1.0));
        ringCol = mix(ringCol, ember, clamp(uCalor * 0.35 * ring, 0.0, 1.0));

        float glowAlpha = (ring * 0.92 + corona * (0.65 + uCalor * 0.35) + outerGlow) * pulse * edgeFade;
        vec3 col = mix(ringCol, bg, blackDisc * (1.0 - ring * 0.88));
        float alpha = max(blackDisc * 0.98, clamp(glowAlpha, 0.0, 0.92)) * vis;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const moonMesh = new THREE.Mesh(moonGeo, moonMat);
  moonMesh.position.set(0, 5.15, -26.5);
  moonMesh.renderOrder = -2;
  grupo.add(moonMesh);
  disposables.push(moonGeo, moonMat);

  let tiempoInterno = 0;

  function actualizar(dt, tSeg, { calor = 0, amenaza = 0, reducido = false } = {}) {
    const c = Math.max(0, Math.min(1, calor));
    const a = Math.max(0, Math.min(1, amenaza));
    if (!reducido) {
      tiempoInterno = typeof tSeg === 'number' ? tSeg : tiempoInterno + (dt || 0);
    }
    const t = reducido ? 0 : tiempoInterno;

    floorUniforms.uTime.value = t;
    floorUniforms.uCalor.value = c;
    floorUniforms.uAmenaza.value = a;

    toriiUniforms.uTime.value = t;
    toriiUniforms.uCalor.value = c;
    toriiUniforms.uAmenaza.value = a;

    emberUniforms.uTime.value = t;
    emberUniforms.uCalor.value = c;
    emberUniforms.uAmenaza.value = a;

    moonUniforms.uTime.value = t;
    moonUniforms.uCalor.value = c;
    moonUniforms.uAmenaza.value = a;
  }

  function setRatio(dpr) {
    const r = Math.max(0.5, Math.min(dpr || 1, mobile ? 1.5 : 1.75));
    toriiUniforms.uRatio.value = r;
    emberUniforms.uRatio.value = r;
  }

  function setVisibilidad({ torii = 0.40, eclipse = 1.0 } = {}) {
    toriiUniforms.uToriiDim.value = Math.max(0, Math.min(1, torii));
    moonUniforms.uEclipseDim.value = Math.max(0, Math.min(1, eclipse));
  }

  function dispose() {
    for (const item of disposables) {
      if (item && typeof item.dispose === 'function') item.dispose();
    }
    disposables.length = 0;
  }

  return {
    grupo,
    actualizar,
    setVisibilidad,
    setRatio,
    dispose,
  };
}

export default crearLugar;
