/**
 * Ocho puertas (portales) de 13ghosts en Three.js.
 * - 3 draw calls en total:
 *     1) Marcos de glifos + cadenas/sellos de las selladas (Points con atlas compartido)
 *     2) Energía giratoria interior de las puertas abiertas (InstancedMesh)
 *     3) Nombres flotantes sin caja encima de cada puerta (InstancedMesh + CanvasTexture)
 *   + hitboxes invisibles (material.visible = false -> 0 draw calls) para raycasting en `tocables`.
 * - Soporta cualquier número de puertas abiertas/selladas (hasta 16), cambio de idioma y aspecto vertical/horizontal.
 */

const MAX_PORTALS = 16;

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

function getNombrePuerta(puerta, idioma) {
  const t = puerta && puerta.textos;
  if (!t) return String(puerta?.id || '');
  const bloque = t[idioma] || t.es || t.en || Object.values(t)[0];
  return (bloque && bloque.nombre) ? String(bloque.nombre) : String(puerta.id || '');
}

function crearAtlasNombres(THREE, listaOrdenada, idioma) {
  const count = Math.max(1, listaOrdenada.length);
  const w = 512;
  const rowH = 96;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = rowH * count;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let i = 0; i < listaOrdenada.length; i++) {
    const p = listaOrdenada[i];
    const abierta = p.estado === 'abierta';
    const nombre = getNombrePuerta(p, idioma);
    const cy = (i + 0.5) * rowH;

    // Sin caja: solo texto nítido con halo sutil para legibilidad sobre fondo oscuro
    const fontSize = nombre.length > 14 ? 38 : 44;
    ctx.font = `700 ${fontSize}px ui-monospace, SFMono-Regular, Consolas, monospace`;

    // Sombra oscura suave detrás de las letras
    ctx.shadowColor = abierta ? 'rgba(255, 46, 76, 0.75)' : 'rgba(7, 5, 10, 0.9)';
    ctx.shadowBlur = abierta ? 16 : 8;
    ctx.fillStyle = abierta ? '#fff5f2' : '#9b8ca6';
    ctx.fillText(nombre, w * 0.5, cy);

    // Segunda pasada limpia sin blur para máxima nitidez
    ctx.shadowBlur = 0;
    ctx.fillStyle = abierta ? '#fff8f6' : '#8d7d99';
    ctx.fillText(nombre, w * 0.5, cy);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.flipY = false;
  tex.needsUpdate = true;
  return { texture: tex, rows: count };
}

export function crearPortales(THREE, { atlas, mobile = false, puertas = [], idioma = 'es' } = {}) {
  if (!atlas || !atlas.texture) {
    throw new Error('crearPortales requiere { atlas } de buildGlyphAtlas(THREE)');
  }

  const grupo = new THREE.Group();
  grupo.name = 'dojo-portales';
  const disposables = [];
  const rng = mulberry32(13088);

  // Ordenar por `orden` sin mutar el arreglo original
  const lista = [...puertas]
    .slice(0, MAX_PORTALS)
    .sort((a, b) => (a.orden ?? 99) - (b.orden ?? 99));
  const count = lista.length;

  const initialRatio = typeof window !== 'undefined'
    ? Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 1.75)
    : 1;

  // Estado por portal (posiciones, rotación, escala, apertura, resaltado)
  const portalPos = Array.from({ length: MAX_PORTALS }, () => new THREE.Vector3(0, 0, -10));
  const portalRotY = new Float32Array(MAX_PORTALS);
  const portalScale = new Float32Array(MAX_PORTALS).fill(1);
  const portalOpen = new Float32Array(MAX_PORTALS);
  const portalHighlight = new Float32Array(MAX_PORTALS);
  const portalHighlightTarget = new Float32Array(MAX_PORTALS);

  for (let i = 0; i < count; i++) {
    portalOpen[i] = lista[i].estado === 'abierta' ? 1 : 0;
  }

  // -------------------------------------------------------------------------
  // 1) Marcos de glifos + cadenas/sellos para selladas (1 DC, Points)
  // -------------------------------------------------------------------------
  const ptsOpen = mobile ? 210 : 420;
  const ptsSealed = mobile ? 160 : 320;
  let totalPts = 0;
  for (let i = 0; i < count; i++) {
    totalPts += lista[i].estado === 'abierta' ? ptsOpen : ptsSealed;
  }

  const gPos = new Float32Array(Math.max(1, totalPts) * 3);
  const gGlyph = new Float32Array(Math.max(1, totalPts));
  const gSeed = new Float32Array(Math.max(1, totalPts));
  const gPortalIdx = new Float32Array(Math.max(1, totalPts));
  const gKind = new Float32Array(Math.max(1, totalPts)); // 0=marco, 1=corona/runas, 2=cadenas/sello

  const halfW = 0.68;
  const halfH = 1.05;

  let pCursor = 0;
  for (let p = 0; p < count; p++) {
    const abierta = lista[p].estado === 'abierta';
    const nTotal = abierta ? ptsOpen : ptsSealed;
    const nPillar = Math.floor(nTotal * 0.24); // cada pilar
    const nArch = Math.floor(nTotal * 0.24);   // arco / dintel superior
    const nBase = Math.floor(nTotal * 0.08);   // umbral
    const nExtra = nTotal - nPillar * 2 - nArch - nBase;

    const push = (x, y, z, kind) => {
      gPos[pCursor * 3] = x;
      gPos[pCursor * 3 + 1] = y;
      gPos[pCursor * 3 + 2] = z;
      gGlyph[pCursor] = Math.floor(rng() * atlas.count);
      gSeed[pCursor] = rng();
      gPortalIdx[pCursor] = p;
      gKind[pCursor] = kind;
      pCursor++;
    };

    // Pilares izquierdo y derecho
    for (const side of [-1, 1]) {
      for (let i = 0; i < nPillar; i++) {
        const u = (i + rng() * 0.6) / nPillar;
        const y = -halfH + u * (halfH * 1.78);
        const x = side * halfW + (rng() - 0.5) * 0.09;
        const z = (rng() - 0.5) * 0.11;
        push(x, y, z, 0);
      }
    }

    // Arco apuntado / torii superior
    for (let i = 0; i < nArch; i++) {
      const s = (i / Math.max(1, nArch - 1)) * 2 - 1; // -1..1
      const x = s * (halfW + 0.14) + (rng() - 0.5) * 0.05;
      const archY = halfH * 0.78 + (1 - s * s) * 0.34 + Math.pow(Math.abs(s), 3) * 0.08;
      const z = (rng() - 0.5) * 0.10;
      push(x, archY + (rng() - 0.5) * 0.06, z, 0);
    }

    // Umbral inferior
    for (let i = 0; i < nBase; i++) {
      const s = (i / Math.max(1, nBase - 1)) * 2 - 1;
      push(s * (halfW + 0.06), -halfH + (rng() - 0.5) * 0.05, (rng() - 0.5) * 0.08, 0);
    }

    if (abierta) {
      // Halo interior de glifos girando suavemente en el borde del vórtice
      for (let i = 0; i < nExtra; i++) {
        const ang = (i / Math.max(1, nExtra)) * Math.PI * 2;
        const rx = halfW * (0.72 + rng() * 0.16);
        const ry = halfH * (0.74 + rng() * 0.16);
        push(
          Math.cos(ang) * rx,
          Math.sin(ang) * ry - 0.02,
          -0.06 - rng() * 0.18,
          1
        );
      }
    } else {
      // Cadenas diagonales en X + sello circular central de glifos
      const nDiag = Math.floor(nExtra * 0.64);
      const nSeal = nExtra - nDiag;
      for (let i = 0; i < nDiag; i++) {
        const diag = i % 2 === 0 ? 1 : -1;
        const t = (Math.floor(i / 2) / Math.max(1, Math.floor(nDiag / 2) - 1)) * 2 - 1;
        const x = t * (halfW * 0.94) + (rng() - 0.5) * 0.04;
        const y = diag * t * (halfH * 0.84) + (rng() - 0.5) * 0.04;
        push(x, y, 0.07 + (rng() - 0.5) * 0.03, 2);
      }
      for (let i = 0; i < nSeal; i++) {
        const ang = (i / Math.max(1, nSeal)) * Math.PI * 2;
        const r = 0.24 + (i % 3) * 0.035;
        push(Math.cos(ang) * r, Math.sin(ang) * r, 0.09, 2);
      }
    }
  }

  const frameGeo = new THREE.BufferGeometry();
  frameGeo.setAttribute('position', new THREE.BufferAttribute(gPos, 3));
  frameGeo.setAttribute('aGlyph', new THREE.BufferAttribute(gGlyph, 1));
  frameGeo.setAttribute('aSeed', new THREE.BufferAttribute(gSeed, 1));
  frameGeo.setAttribute('aPortalIdx', new THREE.BufferAttribute(gPortalIdx, 1));
  frameGeo.setAttribute('aKind', new THREE.BufferAttribute(gKind, 1));

  const frameUniforms = {
    uAtlas: { value: atlas.texture },
    uCols: { value: atlas.cols },
    uRows: { value: atlas.rows },
    uTime: { value: 0 },
    uRatio: { value: initialRatio },
    uPortalPos: { value: portalPos },
    uPortalRotY: { value: portalRotY },
    uPortalScale: { value: portalScale },
    uPortalOpen: { value: portalOpen },
    uPortalHighlight: { value: portalHighlight },
  };

  const frameMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: frameUniforms,
    vertexShader: `
      attribute float aGlyph, aSeed, aPortalIdx, aKind;
      uniform float uTime, uRatio;
      uniform vec3 uPortalPos[${MAX_PORTALS}];
      uniform float uPortalRotY[${MAX_PORTALS}];
      uniform float uPortalScale[${MAX_PORTALS}];
      uniform float uPortalOpen[${MAX_PORTALS}];
      uniform float uPortalHighlight[${MAX_PORTALS}];

      varying float vGlyph, vOpen, vHighlight, vKind, vFog, vPulse;

      void main() {
        int idx = int(aPortalIdx + 0.5);
        vec3 basePos = uPortalPos[idx];
        float rot = uPortalRotY[idx];
        float sc = uPortalScale[idx];
        float isOpen = uPortalOpen[idx];
        float hi = uPortalHighlight[idx];

        vec3 p = position;
        // Glifos interiores de puertas abiertas giran suavemente hacia el fondo
        if (aKind > 0.5 && aKind < 1.5) {
          float ang = uTime * (0.55 + hi * 0.45) + aSeed * 6.283;
          float c = cos(ang), s = sin(ang);
          vec2 swirled = mat2(c, -s, s, c) * vec2(p.x / 0.68, p.y / 1.05);
          p.x = swirled.x * 0.68;
          p.y = swirled.y * 1.05;
          p.z -= 0.08 * sin(uTime * 1.4 + aSeed * 6.283);
        } else if (isOpen > 0.5) {
          p.y += sin(uTime * 1.5 + aSeed * 6.283) * 0.018;
        }

        p *= sc * (1.0 + hi * 0.045);
        float cr = cos(rot), sr = sin(rot);
        p.xz = mat2(cr, -sr, sr, cr) * p.xz;
        vec3 worldP = p + basePos;

        vec4 mv = modelViewMatrix * vec4(worldP, 1.0);
        float dist = max(-mv.z, 0.5);
        vFog = exp(-0.0055 * dist * dist);
        vGlyph = aGlyph;
        vOpen = isOpen;
        vHighlight = hi;
        vKind = aKind;
        vPulse = 0.86 + 0.14 * sin(uTime * 2.1 + aSeed * 6.283);

        gl_Position = projectionMatrix * mv;
        float baseSize = isOpen > 0.5 ? (78.0 + hi * 16.0) : (aKind > 1.5 ? 76.0 : 68.0);
        gl_PointSize = clamp(uRatio * (baseSize + aSeed * 18.0) / dist, 5.5, 28.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uAtlas;
      uniform float uCols, uRows;
      varying float vGlyph, vOpen, vHighlight, vKind, vFog, vPulse;

      void main() {
        vec2 origin = vec2(mod(vGlyph, uCols), floor(vGlyph / uCols));
        vec2 uv = (origin + gl_PointCoord) / vec2(uCols, uRows);
        float mask = texture2D(uAtlas, uv).a;
        if (mask < 0.05) discard;

        vec3 red = vec3(1.0, 0.180, 0.298);   // #ff2e4c
        vec3 ember = vec3(1.0, 0.416, 0.169); // #ff6a2b
        vec3 sealedFrame = vec3(0.46, 0.34, 0.52);
        vec3 sealedChain = vec3(0.76, 0.24, 0.36);

        vec3 col;
        float alpha;
        if (vOpen > 0.5) {
          col = mix(red, ember, clamp(0.18 + vKind * 0.38 + vHighlight * 0.50, 0.0, 1.0));
          alpha = mask * (0.62 + vHighlight * 0.30) * vPulse;
        } else {
          col = vKind > 1.5 ? sealedChain : sealedFrame;
          col = mix(col, red, vHighlight * 0.35);
          alpha = mask * (vKind > 1.5 ? 0.62 : 0.44) * (1.0 + vHighlight * 0.35);
        }

        gl_FragColor = vec4(col, clamp(alpha * vFog, 0.0, 0.95));
      }
    `,
  });

  const framePoints = new THREE.Points(frameGeo, frameMat);
  framePoints.frustumCulled = false;
  grupo.add(framePoints);
  disposables.push(frameGeo, frameMat);

  // -------------------------------------------------------------------------
  // 2) Energía giratoria interior de las puertas abiertas (1 DC, InstancedMesh)
  // -------------------------------------------------------------------------
  const vortexGeo = new THREE.PlaneGeometry(1.26, 2.02, 1, 1);
  const vortexHighlightAttr = new Float32Array(Math.max(1, count));
  vortexGeo.setAttribute(
    'aHighlight',
    new THREE.InstancedBufferAttribute(vortexHighlightAttr, 1)
  );

  const vortexUniforms = {
    uTime: { value: 0 },
  };
  const vortexMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: vortexUniforms,
    vertexShader: `
      attribute float aHighlight;
      varying vec2 vUv;
      varying float vHighlight;
      void main() {
        vUv = uv;
        vHighlight = aHighlight;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      varying float vHighlight;

      void main() {
        vec2 p = (vUv - 0.5) * 2.0; // -1..1
        // Máscara de arco suave que encaja dentro del marco de glifos
        vec2 q = vec2(p.x * 1.05, p.y * 0.98);
        float archDist = length(vec2(q.x, max(0.0, q.y - 0.18) * 1.25));
        float boxMask = smoothstep(1.0, 0.72, abs(q.x)) * smoothstep(1.0, 0.75, -q.y);
        float topMask = smoothstep(0.98, 0.68, archDist);
        float mask = boxMask * topMask;
        if (mask < 0.01) discard;

        float r = length(p * vec2(1.05, 0.78));
        float ang = atan(p.y * 0.78, p.x * 1.05);

        // Espiral logarítmica nítida que gira y se hunde hacia el fondo oscuro
        float speed = 1.0 + vHighlight * 0.55;
        float logR = log(r + 0.075);
        float arm1 = 0.5 + 0.5 * sin(ang * 5.0 - logR * 11.5 - uTime * 2.2 * speed);
        float arm2 = 0.5 + 0.5 * sin(ang * 3.0 + logR * 8.5 + uTime * 1.45 * speed);
        float streaks = pow(arm1, 2.2) * 0.72 + pow(arm2, 2.4) * 0.28;
        float depthRings = pow(0.5 + 0.5 * sin(logR * 14.0 + uTime * 2.8 * speed), 3.0);

        // Centro abisal profundo (#07050a), energía espiral y halo de borde sutil
        float abyss = smoothstep(0.05, 0.46, r);
        float rim = exp(-pow((r - 0.78) * 6.5, 2.0));

        vec3 crimson = vec3(0.92, 0.11, 0.25);
        vec3 red = vec3(1.0, 0.180, 0.298);   // #ff2e4c
        vec3 ember = vec3(1.0, 0.416, 0.169); // #ff6a2b
        vec3 col = mix(crimson, red, clamp(streaks * 0.8 + rim * 0.5, 0.0, 1.0));
        col = mix(col, ember, clamp(depthRings * 0.45 + vHighlight * 0.42 * (rim + streaks * 0.5), 0.0, 1.0));

        float alpha = mask * (
          streaks * abyss * (0.48 + vHighlight * 0.22) +
          depthRings * abyss * 0.22 +
          rim * (0.28 + vHighlight * 0.28)
        );
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.86));
      }
    `,
  });

  const vortexMesh = new THREE.InstancedMesh(vortexGeo, vortexMat, Math.max(1, count));
  vortexMesh.frustumCulled = false;
  grupo.add(vortexMesh);
  disposables.push(vortexGeo, vortexMat);

  // -------------------------------------------------------------------------
  // 3) Nombres flotantes encima de cada puerta, sin caja (1 DC, InstancedMesh)
  // -------------------------------------------------------------------------
  let labelAtlas = crearAtlasNombres(THREE, lista, idioma);
  const labelGeo = new THREE.PlaneGeometry(1.75, 0.36, 1, 1);
  const labelRowAttr = new Float32Array(Math.max(1, count));
  const labelOpenAttr = new Float32Array(Math.max(1, count));
  const labelHiAttr = new Float32Array(Math.max(1, count));
  for (let i = 0; i < count; i++) {
    labelRowAttr[i] = i;
    labelOpenAttr[i] = lista[i].estado === 'abierta' ? 1 : 0;
  }
  labelGeo.setAttribute('aRow', new THREE.InstancedBufferAttribute(labelRowAttr, 1));
  labelGeo.setAttribute('aOpen', new THREE.InstancedBufferAttribute(labelOpenAttr, 1));
  labelGeo.setAttribute('aHighlight', new THREE.InstancedBufferAttribute(labelHiAttr, 1));

  const labelUniforms = {
    uMap: { value: labelAtlas.texture },
    uRows: { value: labelAtlas.rows },
  };
  const labelMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: labelUniforms,
    vertexShader: `
      attribute float aRow, aOpen, aHighlight;
      varying vec2 vUv;
      varying float vOpen, vHighlight;
      void main() {
        vUv = vec2(uv.x, (aRow + (1.0 - uv.y)) / ${Math.max(1, count)}.0);
        vOpen = aOpen;
        vHighlight = aHighlight;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      varying vec2 vUv;
      varying float vOpen, vHighlight;
      void main() {
        vec4 tex = texture2D(uMap, vUv);
        if (tex.a < 0.03) discard;
        vec3 tint = vOpen > 0.5
          ? mix(vec3(1.0), vec3(1.0, 0.78, 0.62), vHighlight * 0.65)
          : mix(vec3(0.82, 0.76, 0.88), vec3(1.0, 0.55, 0.62), vHighlight * 0.4);
        float alpha = tex.a * (vOpen > 0.5 ? 1.0 : 0.72 + vHighlight * 0.22);
        gl_FragColor = vec4(tex.rgb * tint, clamp(alpha, 0.0, 1.0));
      }
    `,
  });

  const labelMesh = new THREE.InstancedMesh(labelGeo, labelMat, Math.max(1, count));
  labelMesh.frustumCulled = false;
  grupo.add(labelMesh);
  disposables.push(labelGeo, labelMat);

  // -------------------------------------------------------------------------
  // 4) Hitboxes invisibles para raycasting (0 draw calls en WebGLRenderer)
  // -------------------------------------------------------------------------
  const hitGeo = new THREE.PlaneGeometry(1.65, 2.85, 1, 1);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide });
  disposables.push(hitGeo, hitMat);

  const tocables = [];
  for (let i = 0; i < count; i++) {
    const p = lista[i];
    const hit = new THREE.Mesh(hitGeo, hitMat);
    hit.userData = { puertaId: p.id, abierta: p.estado === 'abierta' };
    grupo.add(hit);
    tocables.push(hit);
  }

  // Matrices auxiliares para InstancedMesh
  const dummy = new THREE.Object3D();
  const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
  let labelScaleBoost = 1.06;

  function sincronizarInstancias() {
    for (let i = 0; i < count; i++) {
      const abierta = lista[i].estado === 'abierta';
      const pos = portalPos[i];
      const rotY = portalRotY[i];
      const sc = portalScale[i];
      const hi = portalHighlight[i];

      // Vórtice solo para puertas abiertas
      if (abierta) {
        dummy.position.copy(pos);
        dummy.rotation.set(0, rotY, 0);
        dummy.scale.setScalar(sc * (1 + hi * 0.045));
        dummy.updateMatrix();
        vortexMesh.setMatrixAt(i, dummy.matrix);
      } else {
        vortexMesh.setMatrixAt(i, zeroMat);
      }
      vortexHighlightAttr[i] = hi;

      // Nombre flotante encima del arco (sin caja, con aire limpio sobre la cúspide)
      const yOffset = abierta ? 1.46 : 1.40;
      dummy.position.set(pos.x, pos.y + yOffset * sc, pos.z + 0.05);
      dummy.rotation.set(0, rotY, 0);
      const labelSc = sc * (abierta ? labelScaleBoost + hi * 0.06 : 0.94);
      dummy.scale.setScalar(labelSc);
      dummy.updateMatrix();
      labelMesh.setMatrixAt(i, dummy.matrix);
      labelHiAttr[i] = hi;

      // Hitbox raycastable (cubre arco y etiqueta superior)
      const hit = tocables[i];
      hit.position.set(pos.x, pos.y + 0.22 * sc, pos.z + 0.02);
      hit.rotation.set(0, rotY, 0);
      hit.scale.setScalar(sc);
      hit.updateMatrixWorld();
    }

    vortexMesh.instanceMatrix.needsUpdate = true;
    vortexGeo.attributes.aHighlight.needsUpdate = true;
    labelMesh.instanceMatrix.needsUpdate = true;
    labelGeo.attributes.aHighlight.needsUpdate = true;
  }

  function ajustar(aspecto = 1.6) {
    const aspect = Math.max(0.35, Number(aspecto) || 1.6);
    const portrait = aspect < 0.78;
    const compact = aspect < 1.15;

    const abiertasIdx = [];
    const selladasIdx = [];
    for (let i = 0; i < count; i++) {
      if (lista[i].estado === 'abierta') abiertasIdx.push(i);
      else selladasIdx.push(i);
    }

    // Disposición de puertas abiertas: 2 filas×4 cols en escritorio y 4 filas×2 cols en celular vertical
    // respetando HUD superior y panel inferior (selector de modo + avance)
    const nOpen = abiertasIdx.length;
    labelScaleBoost = portrait && nOpen > 4 ? 1.48 : nOpen > 4 ? 1.22 : 1.06;

    for (let k = 0; k < nOpen; k++) {
      const i = abiertasIdx[k];
      if (portrait) {
        if (nOpen <= 2) {
          const spacing = nOpen === 1 ? 0 : 1.72;
          const x = (k - (nOpen - 1) / 2) * spacing;
          portalPos[i].set(x, -0.35, -2.55);
          portalRotY[i] = -x * 0.14;
          portalScale[i] = 0.86;
        } else {
          // 8 puertas en celular vertical (360x640, 390x844; fov=60, cam.z=4.35): 2 cols × 4 filas
          const col = k % 2;
          const row = Math.floor(k / 2);
          const rows = Math.ceil(nOpen / 2);
          const x = (col - 0.5) * 2.48;
          const stepY = rows >= 4 ? 1.48 : 1.85;
          const topY = rows >= 4 ? 3.12 : 2.10;
          const y = topY - row * stepY;
          portalPos[i].set(x, y, -4.75);
          portalRotY[i] = -x * 0.05;
          portalScale[i] = rows >= 4 ? 0.46 : 0.58;
        }
      } else if (nOpen > 4) {
        // Escritorio / tablet con 5–8 puertas (fov=46, cam.z=3.1): rejilla 4 columnas × 2 filas
        const cols = 4;
        const col = k % cols;
        const row = Math.floor(k / cols);
        const stepX = compact ? 1.62 : 2.20;
        const x = (col - (cols - 1) / 2) * stepX;
        const y = row === 0 ? 1.70 : -0.15;
        const z = (compact ? -4.90 : -4.20) - Math.abs(x) * 0.04;
        portalPos[i].set(x, y, z);
        portalRotY[i] = -x * 0.04;
        portalScale[i] = compact ? 0.50 : 0.58;
      } else {
        // 1–4 puertas en horizontal: arco frontal
        const maxSpan = compact ? 3.2 : 4.8;
        const step = nOpen <= 1 ? 0 : Math.min(2.45, maxSpan / (nOpen - 1));
        const x = (k - (nOpen - 1) / 2) * step;
        const zArch = -2.55 - Math.abs(x) * 0.12;
        portalPos[i].set(x, -0.26, zArch);
        portalRotY[i] = -x * 0.11;
        portalScale[i] = nOpen <= 2 ? 0.96 : Math.max(0.74, 0.96 - (nOpen - 2) * 0.08);
      }
    }

    // Disposición de puertas selladas en galería elevada detrás (sin colisionar con los nombres frontales)
    const nSealed = selladasIdx.length;
    for (let k = 0; k < nSealed; k++) {
      const i = selladasIdx[k];
      const frac = nSealed <= 1 ? 0.5 : k / (nSealed - 1);
      const maxAngle = portrait ? 1.38 : 1.56;
      const ang = (frac - 0.5) * maxAngle;
      const rad = portrait ? 5.9 : 6.4;
      const x = Math.sin(ang) * rad;
      const z = -Math.cos(ang) * rad - 0.65;
      // Elevación mayor en el centro para que los nombres sellados asomen limpios sobre las abiertas
      const centerLift = Math.cos(ang) * (portrait ? 0.55 : 0.42);
      portalPos[i].set(x, (portrait ? 1.25 : 0.98) + centerLift, z);
      portalRotY[i] = -ang * 0.92;
      portalScale[i] = portrait ? 0.68 : 0.76;
    }

    sincronizarInstancias();
  }

  function setIdioma(nuevoIdioma) {
    const prevTex = labelAtlas.texture;
    labelAtlas = crearAtlasNombres(THREE, lista, nuevoIdioma || 'es');
    labelUniforms.uMap.value = labelAtlas.texture;
    if (prevTex) prevTex.dispose();
  }

  let highlightedId = null;
  function resaltar(puertaId) {
    highlightedId = puertaId ?? null;
    for (let i = 0; i < count; i++) {
      portalHighlightTarget[i] = lista[i].id === highlightedId ? 1 : 0;
    }
  }

  let tiempoInterno = 0;
  function actualizar(dt, tSeg, { reducido = false } = {}) {
    if (!reducido) {
      tiempoInterno = typeof tSeg === 'number' ? tSeg : tiempoInterno + (dt || 0);
    }
    const t = reducido ? 0 : tiempoInterno;
    frameUniforms.uTime.value = t;
    vortexUniforms.uTime.value = t;

    let changed = false;
    const step = reducido ? 1.0 : Math.min(1.0, (dt || 0.016) * 8.0);
    for (let i = 0; i < count; i++) {
      const diff = portalHighlightTarget[i] - portalHighlight[i];
      if (Math.abs(diff) > 0.001) {
        portalHighlight[i] += diff * step;
        changed = true;
      } else if (portalHighlight[i] !== portalHighlightTarget[i]) {
        portalHighlight[i] = portalHighlightTarget[i];
        changed = true;
      }
    }
    if (changed) {
      sincronizarInstancias();
    }
  }

  function dispose() {
    if (labelAtlas && labelAtlas.texture) {
      labelAtlas.texture.dispose();
      labelAtlas.texture = null;
    }
    for (const item of disposables) {
      if (item && typeof item.dispose === 'function') item.dispose();
    }
    disposables.length = 0;
  }

  ajustar(typeof window !== 'undefined' ? window.innerWidth / Math.max(1, window.innerHeight) : 1.6);

  return {
    grupo,
    tocables,
    ajustar,
    setIdioma,
    resaltar,
    actualizar,
    dispose,
  };
}

export default crearPortales;
