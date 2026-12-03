import * as THREE from 'three';

export interface WaterMaterialHandle {
  material: THREE.MeshStandardMaterial;
  uniforms: {
    uTime: { value: number };
    uDeepColor: { value: THREE.Color };
    uStormFactor: { value: number };
  };
}

export function createWaterCausticTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0ea5e9';
  ctx.fillRect(0, 0, size, size);

  // Subtle stylized Voronoi/ripple highlights
  for (let i = 0; i < 42; i++) {
    const x = ((i * 73) % size);
    const y = ((i * 137) % size);
    const r = 18 + (i % 5) * 8;
    const grad = ctx.createRadialGradient(x, y, 2, x, y, r);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.28)');
    grad.addColorStop(0.55, 'rgba(186, 230, 253, 0.12)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 22);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createWoodPlankTexture(maxAnisotropy: number, baseHex = '#a86532'): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 8; i++) {
    const y = i * 32;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.06)';
    ctx.fillRect(0, y, size, 30);
    ctx.fillStyle = 'rgba(40, 20, 5, 0.35)';
    ctx.fillRect(0, y + 30, size, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createNetGridTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 7;

  const step = 32;
  for (let x = 0; x <= size; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, size);
    ctx.stroke();
  }
  for (let y = 0; y <= size; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(3, 15, 35, 0.52)');
  grad.addColorStop(0.6, 'rgba(3, 15, 35, 0.2)');
  grad.addColorStop(1, 'rgba(3, 15, 35, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createStylizedWaterMaterial(
  causticTex: THREE.CanvasTexture,
  waterHex: number,
  deepHex: number,
): WaterMaterialHandle {
  const uniforms = {
    uTime: { value: 0 },
    uDeepColor: { value: new THREE.Color(deepHex) },
    uStormFactor: { value: 0 },
  };

  const material = new THREE.MeshStandardMaterial({
    color: waterHex,
    map: causticTex,
    roughness: 0.18,
    metalness: 0.12,
    transparent: true,
    opacity: 0.84,
    flatShading: false,
  });

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uDeepColor = uniforms.uDeepColor;
    shader.uniforms.uStormFactor = uniforms.uStormFactor;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform float uStormFactor;
        varying float vWaveHeight;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float speedScale = 1.0 + uStormFactor * 0.65;
        float w1 = sin(transformed.x * 0.18 + uTime * 1.65 * speedScale) * cos(transformed.z * 0.16 + uTime * 1.25 * speedScale);
        float w2 = sin((transformed.x + transformed.z) * 0.32 - uTime * 2.1 * speedScale) * 0.45;
        float wave = (w1 + w2) * (0.28 + uStormFactor * 0.34);
        transformed.y += wave;
        vWaveHeight = wave;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uDeepColor;
        uniform float uStormFactor;
        varying float vWaveHeight;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float crest = clamp((vWaveHeight + 0.35) * 1.3, 0.0, 1.0);
        diffuseColor.rgb = mix(uDeepColor, diffuseColor.rgb, 0.48 + crest * 0.52);
        float foamThresh = 0.22 - uStormFactor * 0.05;
        if (vWaveHeight > foamThresh) {
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.98, 1.0), clamp((vWaveHeight - foamThresh) * 2.2, 0.0, 0.85));
        }`,
      );
  };

  return { material, uniforms };
}
