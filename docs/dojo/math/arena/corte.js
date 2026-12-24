/**
 * Hoja de corte 3D con peso: arco luminoso que atraviesa al fantasma en la dirección del trazo
 * + ráfaga de chispas en un solo Points.
 */

export function crearCorte(THREE, { mobile = false } = {}) {
  const grupo = new THREE.Group();
  grupo.position.set(0, 0.25, -2.2);

  // Cinta de la hoja (curva fina que barre el plano)
  const bladeGeo = new THREE.PlaneGeometry(5.8, 0.24, 16, 1);
  const posAttr = bladeGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const arc = Math.cos((x / 2.9) * Math.PI * 0.5) * 0.28;
    const taper = Math.max(0.05, Math.cos((x / 2.9) * Math.PI * 0.5));
    posAttr.setY(i, y * taper + arc);
  }
  bladeGeo.computeVertexNormals();

  const bladeUniforms = {
    uProg: { value: 1 },
    uColor: { value: new THREE.Color('#ff3655') },
    uCore: { value: new THREE.Color('#fff5e6') },
  };

  const bladeMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: bladeUniforms,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uProg;
      uniform vec3 uColor, uCore;
      varying vec2 vUv;
      void main() {
        if (uProg >= 1.0) discard;
        // Frente del corte avanza rápido de izquierda a derecha
        float head = clamp(uProg * 2.2, 0.0, 1.3);
        float tail = max(0.0, uProg * 1.45 - 0.35);
        float along = smoothstep(tail, tail + 0.22, vUv.x) * (1.0 - smoothstep(head - 0.12, head, vUv.x));
        float across = 1.0 - abs(vUv.y * 2.0 - 1.0);
        float core = pow(across, 3.2);
        vec3 col = mix(uColor, uCore, core);
        float alpha = along * pow(across, 1.4) * (1.0 - smoothstep(0.65, 1.0, uProg));
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const bladeMesh = new THREE.Mesh(bladeGeo, bladeMat);
  bladeMesh.visible = false;
  bladeMesh.renderOrder = 6;
  grupo.add(bladeMesh);

  // Chispas del impacto (un solo Points)
  const sparkCount = mobile ? 48 : 96;
  const sparkPos = new Float32Array(sparkCount * 3);
  const sparkVel = new Float32Array(sparkCount * 3);
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  const sparkMat = new THREE.PointsMaterial({
    color: '#ffb470',
    size: mobile ? 0.09 : 0.11,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
  });
  const sparks = new THREE.Points(sparkGeo, sparkMat);
  sparks.visible = false;
  sparks.renderOrder = 6;
  grupo.add(sparks);

  let prog = 1;
  let activo = false;
  let shake = 0;

  function disparar(trazo = 'derecha', { reduced = false } = {}) {
    if (reduced) {
      activo = false;
      bladeMesh.visible = false;
      sparks.visible = false;
      shake = 0;
      return;
    }
    const ang = trazo === 'diagonal' ? -0.58 : 0.06;
    bladeMesh.rotation.z = ang;
    bladeMesh.visible = true;
    sparks.visible = true;
    prog = 0;
    activo = true;
    shake = 1.0;

    const c = Math.cos(ang);
    const s = Math.sin(ang);
    for (let i = 0; i < sparkCount; i++) {
      const along = (Math.random() - 0.5) * 3.2;
      sparkPos[i * 3] = along * c;
      sparkPos[i * 3 + 1] = along * s;
      sparkPos[i * 3 + 2] = (Math.random() - 0.5) * 0.3;

      const speed = 1.6 + Math.random() * 4.2;
      const spread = (Math.random() - 0.5) * 2.2;
      sparkVel[i * 3] = c * speed - s * spread;
      sparkVel[i * 3 + 1] = s * speed + c * spread;
      sparkVel[i * 3 + 2] = (Math.random() - 0.5) * 2.4;
    }
    sparkGeo.attributes.position.needsUpdate = true;
  }

  function actualizar(dt) {
    if (!activo) return 0;
    prog = Math.min(1, prog + dt * 2.35);
    bladeUniforms.uProg.value = prog;
    shake = Math.max(0, shake - dt * 5.5);

    const arr = sparkGeo.attributes.position.array;
    for (let i = 0; i < sparkCount; i++) {
      arr[i * 3] += sparkVel[i * 3] * dt;
      arr[i * 3 + 1] += sparkVel[i * 3 + 1] * dt;
      arr[i * 3 + 2] += sparkVel[i * 3 + 2] * dt;
      sparkVel[i * 3 + 1] -= 4.2 * dt; // gravedad suave
    }
    sparkGeo.attributes.position.needsUpdate = true;
    sparkMat.opacity = Math.max(0, 1 - prog * 1.15);

    if (prog >= 1) {
      activo = false;
      bladeMesh.visible = false;
      sparks.visible = false;
    }
    return shake;
  }

  function dispose() {
    bladeGeo.dispose();
    bladeMat.dispose();
    sparkGeo.dispose();
    sparkMat.dispose();
  }

  return {
    grupo,
    disparar,
    actualizar,
    estaActivo: () => activo,
    dispose,
  };
}
