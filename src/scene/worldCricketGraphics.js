import * as THREE from 'three';

/**
 * World Cricket League — Advanced 3D Graphics, Procedural Noise, PBR Map Synthesis,
 * Physical HDRI Sky & IBL, Planar Reflections, Subsurface Scattering, Volumetric Light,
 * Object/Screen-Space Motion Blur, and Broadcast Filmic Color Grading.
 */

// ---------------------------------------------------------------------------
// 1. Coherent Tileable 2D Procedural Noise Engine (Value, fBm, Ridged, Worley, Domain Warp)
// ---------------------------------------------------------------------------

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function quinticFade(t) {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function positiveMod(n, period) {
  const m = n % period;
  return m < 0 ? m + period : m;
}

/**
 * Fast deterministic 2D integer hash returning [0, 1).
 */
export function hash2D(ix, iy, seed = 1337) {
  let h = (Math.imul(ix | 0, 374761393) + Math.imul(iy | 0, 668265263) + Math.imul(seed | 0, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/**
 * Smooth C2-continuous 2D value noise with optional integer periodicity for seamless tiling.
 */
export function valueNoise2D(x, y, seed = 1337, periodX = 0, periodY = 0) {
  const fx = Math.floor(x);
  const fy = Math.floor(y);
  const tx = quinticFade(x - fx);
  const ty = quinticFade(y - fy);

  const px = periodX > 0 ? Math.floor(periodX) : 0;
  const py = periodY > 0 ? Math.floor(periodY) : 0;

  const x0 = px > 0 ? positiveMod(fx, px) : fx;
  const x1 = px > 0 ? positiveMod(fx + 1, px) : fx + 1;
  const y0 = py > 0 ? positiveMod(fy, py) : fy;
  const y1 = py > 0 ? positiveMod(fy + 1, py) : fy + 1;

  const c00 = hash2D(x0, y0, seed);
  const c10 = hash2D(x1, y0, seed);
  const c01 = hash2D(x0, y1, seed);
  const c11 = hash2D(x1, y1, seed);

  const nx0 = c00 + (c10 - c00) * tx;
  const nx1 = c01 + (c11 - c01) * tx;
  return nx0 + (nx1 - nx0) * ty;
}

/**
 * Multi-octave fractional Brownian motion (fBm) in [0, 1].
 */
export function fbm2D(
  x,
  y,
  {
    octaves = 4,
    lacunarity = 2,
    gain = 0.5,
    seed = 1337,
    periodX = 0,
    periodY = 0,
  } = {}
) {
  let sum = 0;
  let amp = 1;
  let freq = 1;
  let norm = 0;
  const safeOctaves = Math.max(1, Math.min(8, Math.floor(octaves)));

  for (let o = 0; o < safeOctaves; o += 1) {
    const px = periodX > 0 ? Math.max(1, Math.round(periodX * freq)) : 0;
    const py = periodY > 0 ? Math.max(1, Math.round(periodY * freq)) : 0;
    sum += valueNoise2D(x * freq, y * freq, seed + o * 1013, px, py) * amp;
    norm += amp;
    amp *= gain;
    freq *= lacunarity;
  }
  return norm > 0 ? sum / norm : 0.5;
}

/**
 * Ridged multifractal noise in [0, 1] for crisp cracks, wood fibers, and cloud wisps.
 */
export function ridgedNoise2D(
  x,
  y,
  {
    octaves = 4,
    lacunarity = 2,
    gain = 0.5,
    seed = 2027,
    periodX = 0,
    periodY = 0,
  } = {}
) {
  let sum = 0;
  let amp = 1;
  let freq = 1;
  let norm = 0;
  const safeOctaves = Math.max(1, Math.min(8, Math.floor(octaves)));

  for (let o = 0; o < safeOctaves; o += 1) {
    const px = periodX > 0 ? Math.max(1, Math.round(periodX * freq)) : 0;
    const py = periodY > 0 ? Math.max(1, Math.round(periodY * freq)) : 0;
    const n = valueNoise2D(x * freq, y * freq, seed + o * 1597, px, py);
    const ridge = 1 - Math.abs(n * 2 - 1);
    sum += ridge * ridge * amp;
    norm += amp;
    amp *= gain;
    freq *= lacunarity;
  }
  return norm > 0 ? sum / norm : 0.5;
}

/**
 * Cellular Worley noise returning `{ f1, f2, edge }` where `edge = f2 - f1` approaches 0 along polygonal cracks.
 */
export function worleyNoise2D(x, y, seed = 4099, periodX = 0, periodY = 0) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const px = periodX > 0 ? Math.floor(periodX) : 0;
  const py = periodY > 0 ? Math.floor(periodY) : 0;

  let f1 = 10;
  let f2 = 10;

  for (let dy = -1; dy <= 1; dy += 1) {
    for (let dx = -1; dx <= 1; dx += 1) {
      const cx = ix + dx;
      const cy = iy + dy;
      const hx = px > 0 ? positiveMod(cx, px) : cx;
      const hy = py > 0 ? positiveMod(cy, py) : cy;
      const jx = 0.14 + hash2D(hx, hy, seed) * 0.72;
      const jy = 0.14 + hash2D(hx, hy, seed + 7919) * 0.72;
      const distX = cx + jx - x;
      const distY = cy + jy - y;
      const dist = Math.hypot(distX, distY);
      if (dist < f1) {
        f2 = f1;
        f1 = dist;
      } else if (dist < f2) {
        f2 = dist;
      }
    }
  }
  return { f1, f2, edge: Math.max(0, f2 - f1) };
}

/**
 * Domain-warped fBm in [0, 1] for organic soil, turf clumping, wood grain, and cloud decks.
 */
export function domainWarpFbm2D(
  x,
  y,
  {
    octaves = 3,
    warpStrength = 0.45,
    seed = 5113,
    periodX = 0,
    periodY = 0,
  } = {}
) {
  const wx = (fbm2D(x + 1.7, y + 9.2, { octaves: 2, seed: seed + 17, periodX, periodY }) - 0.5) * 2 * warpStrength;
  const wy = (fbm2D(x + 8.3, y + 2.8, { octaves: 2, seed: seed + 53, periodX, periodY }) - 0.5) * 2 * warpStrength;
  return fbm2D(x + wx, y + wy, { octaves, seed, periodX, periodY });
}

// ---------------------------------------------------------------------------
// 2. PBR Tangent-Space Normal Map & Linear Scalar DataTexture Synthesis
// ---------------------------------------------------------------------------

/**
 * Converts a scalar heightfield Float32Array `[width * height]` (values in [0, 1]) into a
 * mipmapped tangent-space RGB normal map `THREE.DataTexture` using a 3x3 Sobel operator.
 */
export function heightFieldToNormalMap(
  heights,
  width,
  height,
  {
    strength = 2.0,
    wrapS = THREE.ClampToEdgeWrapping,
    wrapT = THREE.ClampToEdgeWrapping,
    repeatX = 1,
    repeatY = 1,
    anisotropy = 16,
    tileX = false,
    tileY = false,
  } = {}
) {
  const w = Math.max(2, Math.floor(width));
  const h = Math.max(2, Math.floor(height));
  const rgba = new Uint8Array(w * h * 4);
  const str = Number.isFinite(Number(strength)) ? Number(strength) : 2.0;

  const sample = (sx, sy) => {
    const cx = tileX ? positiveMod(sx, w) : Math.max(0, Math.min(w - 1, sx));
    const cy = tileY ? positiveMod(sy, h) : Math.max(0, Math.min(h - 1, sy));
    return heights[cy * w + cx] || 0;
  };

  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dX = (tr + 2 * r + br - (tl + 2 * l + bl)) * str;
      const dY = (bl + 2 * b + br - (tl + 2 * t + tr)) * str;

      let nx = -dX;
      let ny = -dY;
      let nz = 1.0;
      const invLen = 1 / Math.hypot(nx, ny, nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

      const idx = (y * w + x) * 4;
      rgba[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      rgba[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      rgba[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      rgba[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(rgba, w, h, THREE.RGBAFormat);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = wrapS;
  tex.wrapT = wrapT;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.repeat.set(repeatX, repeatY);
  }
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = anisotropy;
  tex.flipY = true;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Converts a scalar [0, 1] Float32Array `[width * height]` into a linear grayscale `THREE.DataTexture`
 * suitable for `roughnessMap` or `aoMap` (channel = 0 in Three.js r174).
 */
export function scalarFieldToDataTexture(
  values,
  width,
  height,
  {
    wrapS = THREE.ClampToEdgeWrapping,
    wrapT = THREE.ClampToEdgeWrapping,
    repeatX = 1,
    repeatY = 1,
    anisotropy = 16,
    channel = 0,
  } = {}
) {
  const w = Math.max(2, Math.floor(width));
  const h = Math.max(2, Math.floor(height));
  const rgba = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i += 1) {
    const byte = Math.round(clamp01(values[i] ?? 1) * 255);
    const o = i * 4;
    rgba[o] = byte;
    rgba[o + 1] = byte;
    rgba[o + 2] = byte;
    rgba[o + 3] = 255;
  }

  const tex = new THREE.DataTexture(rgba, w, h, THREE.RGBAFormat);
  tex.colorSpace = THREE.NoColorSpace;
  tex.channel = channel;
  tex.wrapS = wrapS;
  tex.wrapT = wrapT;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.repeat.set(repeatX, repeatY);
  }
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = anisotropy;
  tex.flipY = true;
  tex.needsUpdate = true;
  return tex;
}

// ---------------------------------------------------------------------------
// 3. Procedural Physical HDRI Sky Dome & Sky-Driven Stadium IBL Environment
// ---------------------------------------------------------------------------

const PHYSICAL_SKY_VERTEX = /* glsl */ `
  varying vec3 vWorldDir;
  varying vec2 vSkyUv;
  void main() {
    vSkyUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(wp.xyz - cameraPosition);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const PHYSICAL_SKY_FRAGMENT = /* glsl */ `
  uniform vec3 uSunDir;
  uniform float uIsDark;
  uniform float uTime;
  uniform float uHdrBoost;
  varying vec3 vWorldDir;
  varying vec2 vSkyUv;

  float skyHash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float skyNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = skyHash(i);
    float b = skyHash(i + vec2(1.0, 0.0));
    float c = skyHash(i + vec2(0.0, 1.0));
    float d = skyHash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float skyFbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
    for (int i = 0; i < 4; i++) {
      v += a * skyNoise(p);
      p = rot * p * 2.03 + vec2(7.1, 3.4);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    vec3 sunDir = normalize(uSunDir);
    float elev = clamp(dir.y, -1.0, 1.0);
    float up = max(elev, 0.0);
    float sunDot = max(dot(dir, sunDir), 0.0);

    vec3 col;
    if (uIsDark > 0.5) {
      // Authentic deep floodlit Night T20 sky (rich midnight navy zenith -> subtle stadium light-dome horizon)
      vec3 zenith = vec3(0.0025, 0.0055, 0.016);
      vec3 midSky = vec3(0.0065, 0.014, 0.038);
      vec3 horizon = vec3(0.016, 0.033, 0.072);
      vec3 groundBounce = vec3(0.008, 0.022, 0.014);

      float hBand = pow(1.0 - up, 3.6);
      col = mix(zenith, midSky, smoothstep(0.0, 0.58, 1.0 - up));
      col = mix(col, horizon, hBand);

      // Subtle stadium floodlight atmospheric dome scatter tightly along low horizon
      float stadiumHalo = exp(-abs(elev - 0.07) * 10.5) * 0.075;
      col += vec3(0.24, 0.42, 0.74) * stadiumHalo;

      // Subtle moonlit high-altitude cirrus wisps
      if (up > 0.03) {
        vec2 cUv = dir.xz / (up + 0.22) * 1.45 + vec2(uTime * 0.004, -uTime * 0.002);
        float c = smoothstep(0.58, 0.84, skyFbm(cUv));
        col += vec3(0.04, 0.07, 0.14) * c * smoothstep(0.03, 0.22, up) * (1.0 - smoothstep(0.65, 0.95, up));
      }

      // Soft lunar glow
      float moonGlow = pow(sunDot, 28.0) * 0.22 + pow(sunDot, 320.0) * 1.1 * uHdrBoost;
      col += vec3(0.75, 0.86, 1.0) * moonGlow;

      if (elev < -0.12) {
        col = mix(horizon * 0.4, groundBounce, smoothstep(-0.12, -0.35, elev));
      }
    } else {
      // Physical Broadcast Test-Match Daylight Rayleigh + Mie atmospheric scattering sky
      vec3 zenith = vec3(0.055, 0.225, 0.615);
      vec3 midSky = vec3(0.205, 0.515, 0.885);
      vec3 horizonMist = vec3(0.54, 0.76, 0.95);
      vec3 horizonWarm = vec3(1.0, 0.83, 0.58);
      vec3 turfBounce = vec3(0.14, 0.28, 0.13);

      float rayleighT = pow(1.0 - up, 1.7);
      col = mix(zenith, midSky, smoothstep(0.0, 0.68, rayleighT));

      // Keep opposite sky clean cerulean blue; concentrate warm golden Mie horizon scatter tightly around sun azimuth
      float horizonWeight = pow(1.0 - up, 3.8);
      float sunAzimuth = max(dot(normalize(vec3(dir.x, 0.0, dir.z)), normalize(vec3(sunDir.x, 0.0, sunDir.z))), 0.0);
      float sunAzimuthGlow = pow(sunAzimuth, 3.5) * 0.68;
      vec3 horizCol = mix(horizonMist, horizonWarm, sunAzimuthGlow);
      col = mix(col, horizCol, horizonWeight * 0.84);

      // Mie forward scattering solar aureole & crisp HDR sun disc
      float mieWide = pow(sunDot, 6.0) * 0.34;
      float mieTight = pow(sunDot, 64.0) * 0.65;
      float sunDisc = smoothstep(0.9986, 0.9996, sunDot) * 5.2 * uHdrBoost;
      col += vec3(1.0, 0.80, 0.48) * mieWide + vec3(1.0, 0.90, 0.70) * mieTight + vec3(1.0, 0.96, 0.86) * sunDisc;

      // Drifting multi-octave domain-warped fBm clouds lit warmly by the golden sun
      if (up > 0.025) {
        vec2 p = dir.xz / (up + 0.18) * 1.15 + vec2(uTime * 0.0055, uTime * 0.0018);
        vec2 warp = vec2(skyFbm(p + vec2(2.3, 1.7)), skyFbm(p + vec2(6.1, 4.9))) * 0.55;
        float cloudDensity = skyFbm(p + warp);
        float cloudMask = smoothstep(0.49, 0.78, cloudDensity);
        float horizonFade = smoothstep(0.025, 0.16, up) * (1.0 - smoothstep(0.74, 0.98, up));
        vec3 cloudLit = mix(vec3(0.96, 0.94, 0.90), vec3(1.0, 0.86, 0.66), 0.42 + 0.58 * pow(sunDot, 2.0));
        vec3 cloudShadow = vec3(0.44, 0.54, 0.68);
        float lightEdge = smoothstep(0.50, 0.72, cloudDensity + sunDot * 0.12);
        vec3 cloudCol = mix(cloudShadow, cloudLit, lightEdge);
        col = mix(col, cloudCol, cloudMask * horizonFade * 0.68);
      }

      if (elev < -0.12) {
        col = mix(horizCol * 0.78, turfBounce, smoothstep(-0.12, -0.35, elev));
      }
    }

    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createPhysicalSkyShaderMaterial(isDark = false) {
  const sunVec = isDark
    ? new THREE.Vector3(-24, 28, -22).normalize()
    : new THREE.Vector3(38, 18.5, 13).normalize();
  const mat = new THREE.ShaderMaterial({
    name: 'WclPhysicalHdriSky',
    uniforms: {
      uSunDir: { value: sunVec },
      uIsDark: { value: isDark ? 1.0 : 0.0 },
      uTime: { value: 0.0 },
      uHdrBoost: { value: 1.0 },
    },
    vertexShader: PHYSICAL_SKY_VERTEX,
    fragmentShader: PHYSICAL_SKY_FRAGMENT,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    toneMapped: true,
  });
  // Preserve backward-compatible `.color` and `.map` properties if inspected by callers/tests
  mat.color = new THREE.Color(0xffffff);
  mat.map = null;
  return mat;
}

export function updatePhysicalSkyUniforms(material, { isDark, sunPos, elapsedTime } = {}) {
  if (!material?.uniforms) return;
  if (typeof isDark === 'boolean' && material.uniforms.uIsDark) {
    material.uniforms.uIsDark.value = isDark ? 1.0 : 0.0;
  }
  if (Array.isArray(sunPos) && sunPos.length >= 3 && material.uniforms.uSunDir) {
    material.uniforms.uSunDir.value.set(sunPos[0], sunPos[1], sunPos[2]).normalize();
  }
  if (Number.isFinite(Number(elapsedTime)) && material.uniforms.uTime) {
    material.uniforms.uTime.value = Number(elapsedTime);
  }
}

/**
 * Constructs a true HDR Physical Stadium Sky + Floodlights + Turf Bounce environment scene
 * for `THREE.PMREMGenerator.fromScene(envScene, 0.02)` so IBL reflections on leather ball,
 * titanium grille, glass, brass & dewy turf reflect the actual cricket stadium sky!
 */
export function buildProceduralHdriSkyScene(isDark = false) {
  const envScene = new THREE.Scene();

  // 1. Physical Rayleigh/Mie HDR sky dome
  const skyGeo = new THREE.SphereGeometry(50, 24, 16);
  const skyMat = createPhysicalSkyShaderMaterial(isDark);
  skyMat.uniforms.uHdrBoost.value = isDark ? 1.8 : 2.6;
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  envScene.add(skyMesh);

  // 2. Emerald stadium turf ground-bounce hemisphere disc (grounds lower IBL speculars!)
  const turfBounceGeo = new THREE.CircleGeometry(46, 24);
  const turfBounceMat = new THREE.MeshBasicMaterial({
    color: isDark ? new THREE.Color(0.06, 0.16, 0.09) : new THREE.Color(0.24, 0.42, 0.18),
    toneMapped: false,
  });
  const turfBounce = new THREE.Mesh(turfBounceGeo, turfBounceMat);
  turfBounce.rotation.x = -Math.PI / 2;
  turfBounce.position.y = -4;
  envScene.add(turfBounce);

  // 3. High-dynamic-range specular highlight emitters
  if (isDark) {
    // 4 blazing HDR stadium floodlight arrays positioned at authentic stadium tower bearings
    const lampGeo = new THREE.PlaneGeometry(7.5, 3.8);
    const lampMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(11.5, 13.0, 15.5),
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const bearings = [
      [-12, 16, -34],
      [12, 16, -34],
      [-9, 14, 34],
      [9, 14, 34],
    ];
    for (const [lx, ly, lz] of bearings) {
      const panel = new THREE.Mesh(lampGeo, lampMat);
      panel.position.set(lx, ly, lz);
      panel.lookAt(0, 0, 0);
      envScene.add(panel);
    }

    // Subtle glowing stadium LED fascia horizon bounce ring
    const ledRingGeo = new THREE.CylinderGeometry(36, 36, 1.8, 32, 1, true);
    const ledRingMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.22, 0.65, 0.52),
      side: THREE.BackSide,
      toneMapped: false,
    });
    const ledRing = new THREE.Mesh(ledRingGeo, ledRingMat);
    ledRing.position.y = 3.5;
    envScene.add(ledRing);
  } else {
    // Blazing HDR Golden-Hour sun orb aligned cleanly with keyLightPos [38, 18.5, 13]
    const sunOrbGeo = new THREE.SphereGeometry(4.2, 16, 12);
    const sunOrbMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(16.0, 12.2, 7.2),
      toneMapped: false,
    });
    const sunOrb = new THREE.Mesh(sunOrbGeo, sunOrbMat);
    sunOrb.position.set(32, 15.5, 11);
    envScene.add(sunOrb);

    // Warm sunlit sky fill bounce opposite sun
    const fillCardGeo = new THREE.PlaneGeometry(24, 14);
    const fillCardMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.75, 1.05, 1.45),
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const fillCard = new THREE.Mesh(fillCardGeo, fillCardMat);
    fillCard.position.set(-24, 14, -22);
    fillCard.lookAt(0, 0, 0);
    envScene.add(fillCard);
  }

  return envScene;
}

export function disposeHdriSkyScene(envScene) {
  if (!envScene || typeof envScene.traverse !== 'function') return;
  const geos = new Set();
  const mats = new Set();
  envScene.traverse((obj) => {
    if (obj.geometry) geos.add(obj.geometry);
    if (obj.material) {
      if (Array.isArray(obj.material)) obj.material.forEach((m) => mats.add(m));
      else mats.add(obj.material);
    }
  });
  for (const g of geos) g.dispose?.();
  for (const m of mats) m.dispose?.();
}

// ---------------------------------------------------------------------------
// 4. Subsurface Scattering (SSS) Shader Injection for Skin, Turf, Flags & Pads
// ---------------------------------------------------------------------------

export const SSS_PRESETS = Object.freeze({
  skin: Object.freeze({
    color: 0xc96b4b,
    intensity: 0.14,
    power: 4.5,
    distortion: 0.25,
    wrap: 0.22,
    cacheKey: 'wcl-sss-skin-v2',
  }),
  turf: Object.freeze({
    color: 0x6ab834,
    intensity: 0.1,
    power: 4.8,
    distortion: 0.35,
    wrap: 0.14,
    cacheKey: 'wcl-sss-turf-v2',
  }),
  flag: Object.freeze({
    color: 0xffeed2,
    intensity: 0.56,
    power: 2.6,
    distortion: 0.4,
    wrap: 0.38,
    cacheKey: 'wcl-sss-flag-v1',
  }),
  leatherPad: Object.freeze({
    color: 0xfff3de,
    intensity: 0.22,
    power: 3.5,
    distortion: 0.32,
    wrap: 0.26,
    cacheKey: 'wcl-sss-pad-v1',
  }),
  fabric: Object.freeze({
    color: 0xf0e8dc,
    intensity: 0.2,
    power: 3.8,
    distortion: 0.34,
    wrap: 0.25,
    cacheKey: 'wcl-sss-fabric-v1',
  }),
  awning: Object.freeze({
    color: 0x4ca662,
    intensity: 0.36,
    power: 3.0,
    distortion: 0.42,
    wrap: 0.3,
    cacheKey: 'wcl-sss-awning-v1',
  }),
});

/**
 * Injects physically-inspired wrap-diffuse & view-dependent backlit Subsurface Scattering (SSS)
 * into any Three.js MeshStandardMaterial or MeshPhysicalMaterial via `onBeforeCompile`.
 * Uses shared `customProgramCacheKey` per preset so GPU shader programs stay deduplicated.
 */
export function applySubsurfaceScattering(material, presetOrOptions = 'skin') {
  if (!material) return material;
  const preset =
    typeof presetOrOptions === 'string'
      ? SSS_PRESETS[presetOrOptions] || SSS_PRESETS.skin
      : { ...SSS_PRESETS.skin, ...(presetOrOptions || {}) };

  const sssColor = new THREE.Color(preset.color ?? 0xe85a30);
  const sssUniforms = {
    uSssColor: { value: sssColor },
    uSssIntensity: { value: Number(preset.intensity) || 0.35 },
    uSssPower: { value: Number(preset.power) || 3.2 },
    uSssDistortion: { value: Number(preset.distortion) || 0.35 },
    uSssWrap: { value: Number(preset.wrap) || 0.35 },
  };

  material.userData = material.userData || {};
  material.userData.subsurfaceScattering = {
    enabled: true,
    preset: typeof presetOrOptions === 'string' ? presetOrOptions : 'custom',
    uniforms: sssUniforms,
  };

  const cacheKey = preset.cacheKey || 'wcl-sss-custom-v1';
  material.customProgramCacheKey = () => cacheKey;

  const prevCompile = typeof material.onBeforeCompile === 'function' ? material.onBeforeCompile : null;
  material.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile(shader, renderer);
    shader.uniforms.uSssColor = sssUniforms.uSssColor;
    shader.uniforms.uSssIntensity = sssUniforms.uSssIntensity;
    shader.uniforms.uSssPower = sssUniforms.uSssPower;
    shader.uniforms.uSssDistortion = sssUniforms.uSssDistortion;
    shader.uniforms.uSssWrap = sssUniforms.uSssWrap;

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <common>',
      /* glsl */ `
      #include <common>
      uniform vec3 uSssColor;
      uniform float uSssIntensity;
      uniform float uSssPower;
      uniform float uSssDistortion;
      uniform float uSssWrap;
      `
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <lights_fragment_end>',
      /* glsl */ `
      #include <lights_fragment_end>
      #if ( NUM_DIR_LIGHTS > 0 )
      {
        vec3 sssAccum = vec3(0.0);
        for ( int sssIdx = 0; sssIdx < NUM_DIR_LIGHTS; sssIdx ++ ) {
          vec3 sssLightDir = directionalLights[ sssIdx ].direction;
          vec3 sssLightCol = directionalLights[ sssIdx ].color;
          float ndl = dot( geometryNormal, sssLightDir );
          float wrapTerm = clamp( ( ndl + uSssWrap ) / ( ( 1.0 + uSssWrap ) * ( 1.0 + uSssWrap ) ), 0.0, 1.0 );
          float terminatorBand = clamp( 1.0 - abs( ndl ), 0.0, 1.0 );
          vec3 backHalf = normalize( sssLightDir + geometryNormal * uSssDistortion );
          float backScatter = pow( clamp( dot( geometryViewDir, -backHalf ), 0.0, 1.0 ), uSssPower );
          float rimGrazing = pow( 1.0 - clamp( dot( geometryNormal, geometryViewDir ), 0.0, 1.0 ), 2.2 );
          sssAccum += sssLightCol * ( backScatter * 0.85 + wrapTerm * terminatorBand * 0.45 + rimGrazing * backScatter * 0.35 );
        }
        reflectedLight.directDiffuse += sssAccum * uSssColor * diffuseColor.rgb * uSssIntensity;
      }
      #endif
      `
    );
  };
  material.needsUpdate = true;
  return material;
}

// ---------------------------------------------------------------------------
// 5. Planar Reflection Rig (Concourse Mirror Sheen + Dewy Outfield Grazing Reflection)
// ---------------------------------------------------------------------------

const PLANAR_REFLECTION_VERTEX = /* glsl */ `
  uniform mat4 uTextureMatrix;
  varying vec4 vReflectUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    vReflectUv = uTextureMatrix * wp;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const PLANAR_REFLECTION_FRAGMENT = /* glsl */ `
  uniform sampler2D uReflectMap;
  uniform vec2 uTexelSize;
  uniform vec3 uTint;
  uniform float uOpacity;
  uniform float uFresnelPower;
  uniform float uBlurRadius;
  uniform float uMaskPitch;
  uniform float uSpecThreshold;
  varying vec4 vReflectUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  void main() {
    vec2 projUv = vReflectUv.xy / max(0.0001, vReflectUv.w);
    if (projUv.x < 0.0 || projUv.x > 1.0 || projUv.y < 0.0 || projUv.y > 1.0) {
      discard;
    }

    // Keep the dry rolled clay cricket pitch strip strictly matte (zero wet mirror over clay!)
    float pitchMask = 1.0;
    if (uMaskPitch > 0.5) {
      float dx = smoothstep(2.1, 3.8, abs(vWorldPos.x));
      float dz = smoothstep(12.2, 14.5, abs(vWorldPos.z));
      pitchMask = clamp(max(dx, dz), 0.0, 1.0);
      if (pitchMask < 0.01) discard;
    }

    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    float ndv = clamp(dot(normalize(vWorldNormal), viewDir), 0.0, 1.0);
    float fresnel = pow(1.0 - ndv, uFresnelPower);

    // Crisp 5-tap reflection sample (tight blur radius keeps stadium reflections clean, never smeary)
    vec2 off = uTexelSize * uBlurRadius;
    vec3 refl = texture2D(uReflectMap, projUv).rgb * 0.44;
    refl += texture2D(uReflectMap, clamp(projUv + vec2(off.x, off.y), 0.002, 0.998)).rgb * 0.14;
    refl += texture2D(uReflectMap, clamp(projUv + vec2(-off.x, off.y), 0.002, 0.998)).rgb * 0.14;
    refl += texture2D(uReflectMap, clamp(projUv + vec2(off.x, -off.y), 0.002, 0.998)).rgb * 0.14;
    refl += texture2D(uReflectMap, clamp(projUv + vec2(-off.x, -off.y), 0.002, 0.998)).rgb * 0.14;

    // When uSpecThreshold > 0 (outfield grass dew), extract ONLY bright HDR specular highlights
    // (floodlights / glowing LEDs) with zero opaque veil so mowed grass stays 100% tack-sharp!
    float specMask = 1.0;
    float baseFloor = 0.18;
    if (uSpecThreshold > 0.01) {
      float lum = dot(refl, vec3(0.2126, 0.7152, 0.0722));
      specMask = smoothstep(uSpecThreshold, uSpecThreshold + 0.55, lum);
      baseFloor = 0.0;
      if (specMask < 0.01) discard;
    }

    float alpha = clamp(uOpacity * (baseFloor + (1.0 - baseFloor) * fresnel) * pitchMask * specMask, 0.0, 0.55);
    if (alpha < 0.003) discard;
    gl_FragColor = vec4(refl * uTint, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export class CricketPlanarReflectionRig {
  constructor(scene, { isDark = false, textureSize = 512, clipBias = 0.003, useHalfFloat = false } = {}) {
    this.scene = scene;
    this.isDark = Boolean(isDark);
    this.textureSize = Math.max(128, Math.min(1024, Math.floor(textureSize)));
    this.clipBias = clipBias;
    this.enabled = true;
    this.disposed = false;
    this._frameCounter = 0;
    this._checkedRenderer = null;
    this._isSoftwareGpu = false;

    this.virtualCamera = new THREE.PerspectiveCamera();
    this.textureMatrix = new THREE.Matrix4();
    this._planeNormal = new THREE.Vector3(0, 1, 0);
    this._planePos = new THREE.Vector3(0, 0.03, 0);
    this._camWorldPos = new THREE.Vector3();
    this._rotMat = new THREE.Matrix4();
    this._lookAtPos = new THREE.Vector3();
    this._viewVec = new THREE.Vector3();
    this._targetVec = new THREE.Vector3();
    this._reflectorPlane = new THREE.Plane();
    this._clipPlane = new THREE.Vector4();
    this._q = new THREE.Vector4();

    this.renderTarget = new THREE.WebGLRenderTarget(this.textureSize, this.textureSize, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: useHalfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType,
      depthBuffer: true,
      stencilBuffer: false,
    });

    const texelSize = new THREE.Vector2(1 / this.textureSize, 1 / this.textureSize);

    // 1. Polished Stadium Concourse Planar Reflection Ring (75.4m..83.2m — reflects FOUR/SIX/OUT LEDs, stands & floodlights!)
    const concourseGeo = new THREE.RingGeometry(75.4, 83.2, 72);
    this.concourseMat = new THREE.ShaderMaterial({
      name: 'WclPlanarConcourseReflection',
      uniforms: {
        uReflectMap: { value: this.renderTarget.texture },
        uTextureMatrix: { value: this.textureMatrix },
        uTexelSize: { value: texelSize },
        uTint: { value: new THREE.Color(isDark ? 0xaec8e8 : 0xeee8dc) },
        uOpacity: { value: isDark ? 0.34 : 0.16 },
        uFresnelPower: { value: 2.8 },
        uBlurRadius: { value: 0.85 },
        uMaskPitch: { value: 0.0 },
        uSpecThreshold: { value: 0.0 },
      },
      vertexShader: PLANAR_REFLECTION_VERTEX,
      fragmentShader: PLANAR_REFLECTION_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });
    this.concourseMesh = new THREE.Mesh(concourseGeo, this.concourseMat);
    this.concourseMesh.rotation.x = -Math.PI / 2;
    this.concourseMesh.position.y = 0.038;
    this.concourseMesh.renderOrder = 2;
    this.scene.add(this.concourseMesh);

    // 2. Specular-Only Grazing Dew Glisten on Outfield Turf (0..75.4m — AdditiveBlending + tight Fresnel + high HDR threshold
    // so ONLY blazing floodlights/LEDs cast a faint night shimmer — ZERO cyan sky puddle or turf washout!)
    const dewGeo = new THREE.CircleGeometry(75.4, 72);
    this.dewMat = new THREE.ShaderMaterial({
      name: 'WclPlanarDewReflection',
      uniforms: {
        uReflectMap: { value: this.renderTarget.texture },
        uTextureMatrix: { value: this.textureMatrix },
        uTexelSize: { value: texelSize },
        uTint: { value: new THREE.Color(isDark ? 0xa8d6c4 : 0xd0e6c4) },
        uOpacity: { value: isDark ? 0.08 : 0.005 },
        uFresnelPower: { value: 7.2 },
        uBlurRadius: { value: 0.85 },
        uMaskPitch: { value: 1.0 },
        uSpecThreshold: { value: 1.05 },
      },
      vertexShader: PLANAR_REFLECTION_VERTEX,
      fragmentShader: PLANAR_REFLECTION_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.dewMesh = new THREE.Mesh(dewGeo, this.dewMat);
    this.dewMesh.rotation.x = -Math.PI / 2;
    this.dewMesh.position.y = 0.012;
    this.dewMesh.renderOrder = 1;
    this.scene.add(this.dewMesh);
  }

  setTheme(isDark) {
    this.isDark = Boolean(isDark);
    this.concourseMat.uniforms.uTint.value.setHex(this.isDark ? 0xaec8e8 : 0xeee8dc);
    this.concourseMat.uniforms.uOpacity.value = this.isDark ? 0.34 : 0.16;
    this.dewMat.uniforms.uTint.value.setHex(this.isDark ? 0xa8d6c4 : 0xd0e6c4);
    this.dewMat.uniforms.uOpacity.value = this.isDark ? 0.08 : 0.005;
  }

  canRender(renderer) {
    return Boolean(
      !this.disposed &&
        this.enabled &&
        renderer &&
        renderer.capabilities &&
        typeof renderer.setRenderTarget === 'function' &&
        typeof renderer.getRenderTarget === 'function'
    );
  }

  update(renderer, scene, camera, { force = false } = {}) {
    if (!this.canRender(renderer) || !scene || !camera) return false;
    if (this._checkedRenderer !== renderer) {
      this._checkedRenderer = renderer;
      this._isSoftwareGpu = false;
      try {
        const gl = typeof renderer.getContext === 'function' ? renderer.getContext() : null;
        const glStr = gl && typeof gl.getParameter === 'function' ? String(gl.getParameter(gl.RENDERER) || '') : '';
        this._isSoftwareGpu = /swiftshader|llvmpipe|software/i.test(glStr);
      } catch {
        this._isSoftwareGpu = false;
      }
    }
    if (this._isSoftwareGpu && !force) {
      // Avoid redundant full-scene re-render on software WebGL GPUs (doubles frame rate with zero visual loss)
      return false;
    }
    this._frameCounter += 1;
    if (!force && this._frameCounter > 2 && this._frameCounter % 2 === 1) {
      return false;
    }

    camera.updateMatrixWorld();
    this._camWorldPos.setFromMatrixPosition(camera.matrixWorld);
    if (this._camWorldPos.y <= this._planePos.y + 0.05) return false;

    const normal = this._planeNormal.set(0, 1, 0);
    const view = this._viewVec.subVectors(this._planePos, this._camWorldPos);
    if (view.dot(normal) > 0) return false;

    view.reflect(normal).negate().add(this._planePos);

    this._rotMat.extractRotation(camera.matrixWorld);
    this._lookAtPos.set(0, 0, -1).applyMatrix4(this._rotMat).add(this._camWorldPos);
    this._targetVec.subVectors(this._planePos, this._lookAtPos).reflect(normal).negate().add(this._planePos);

    const vc = this.virtualCamera;
    vc.position.copy(view);
    vc.up.set(0, 1, 0).applyMatrix4(this._rotMat).reflect(normal);
    vc.lookAt(this._targetVec);
    vc.far = camera.far;
    vc.near = camera.near;
    vc.updateMatrixWorld();
    vc.projectionMatrix.copy(camera.projectionMatrix);

    // Project world-space positions directly into reflection render-target UV space
    this.textureMatrix.set(
      0.5, 0.0, 0.0, 0.5,
      0.0, 0.5, 0.0, 0.5,
      0.0, 0.0, 0.5, 0.5,
      0.0, 0.0, 0.0, 1.0
    );
    this.textureMatrix.multiply(vc.projectionMatrix);
    this.textureMatrix.multiply(vc.matrixWorldInverse);

    // Oblique near-plane clipping (Lengyel) so geometry below y = 0.03 never bleeds into reflections
    this._reflectorPlane.setFromNormalAndCoplanarPoint(normal, this._planePos);
    this._reflectorPlane.applyMatrix4(vc.matrixWorldInverse);
    this._clipPlane.set(
      this._reflectorPlane.normal.x,
      this._reflectorPlane.normal.y,
      this._reflectorPlane.normal.z,
      this._reflectorPlane.constant
    );
    const pm = vc.projectionMatrix;
    const e = pm.elements;
    this._q.x = (Math.sign(this._clipPlane.x) + e[8]) / e[0];
    this._q.y = (Math.sign(this._clipPlane.y) + e[9]) / e[5];
    this._q.z = -1.0;
    this._q.w = (1.0 + e[10]) / e[14];
    const dotQ = this._clipPlane.dot(this._q);
    if (Math.abs(dotQ) > 1e-5) {
      this._clipPlane.multiplyScalar(2.0 / dotQ);
      e[2] = this._clipPlane.x;
      e[6] = this._clipPlane.y;
      e[10] = this._clipPlane.z + 1.0 - this.clipBias;
      e[14] = this._clipPlane.w;
    }

    const prevConcourseVis = this.concourseMesh.visible;
    const prevDewVis = this.dewMesh.visible;
    this.concourseMesh.visible = false;
    this.dewMesh.visible = false;

    const prevRt = renderer.getRenderTarget();
    const prevShadowAuto = renderer.shadowMap ? renderer.shadowMap.autoUpdate : true;
    const prevXr = renderer.xr ? renderer.xr.enabled : false;
    try {
      if (renderer.xr) renderer.xr.enabled = false;
      if (renderer.shadowMap) renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(this.renderTarget);
      if (renderer.state?.buffers?.depth?.setMask) {
        renderer.state.buffers.depth.setMask(true);
      }
      renderer.render(scene, vc);
    } finally {
      if (renderer.xr) renderer.xr.enabled = prevXr;
      if (renderer.shadowMap) renderer.shadowMap.autoUpdate = prevShadowAuto;
      renderer.setRenderTarget(prevRt);
      this.concourseMesh.visible = prevConcourseVis;
      this.dewMesh.visible = prevDewVis;
    }
    return true;
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.scene?.remove(this.concourseMesh);
    this.scene?.remove(this.dewMesh);
    this.concourseMesh?.geometry?.dispose();
    this.dewMesh?.geometry?.dispose();
    this.concourseMat?.dispose();
    this.dewMat?.dispose();
    this.renderTarget?.dispose();
  }
}

// ---------------------------------------------------------------------------
// 6. Volumetric Light Shaders & Stadium Floodlight / Daylight God-Ray Rigs
// ---------------------------------------------------------------------------

const VOLUMETRIC_BEAM_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewDir;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vec4 mvPos = viewMatrix * wp;
    vNormalView = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const VOLUMETRIC_BEAM_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uSoftPower;
  uniform float uTime;
  uniform float uNoiseScale;
  uniform float uPulse;
  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewDir;
  varying vec3 vWorldPos;

  float beamHash(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  float beamNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(beamHash(i), beamHash(i + vec2(1.0, 0.0)), u.x),
      mix(beamHash(i + vec2(0.0, 1.0)), beamHash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  void main() {
    // ConeGeometry vUv.y = 1.0 at apex (lamp/sky), 0.0 at wide base near pitch
    float apexFade = smoothstep(1.0, 0.88, vUv.y);
    float baseFade = smoothstep(0.18, 0.62, vUv.y);
    float axialAtten = pow(clamp(vUv.y, 0.0, 1.0), 1.45) * apexFade * baseFade;

    // Fresnel edge softness eliminates all polygon cone silhouettes from every camera angle
    float edgeSoft = pow(abs(dot(normalize(vNormalView), normalize(vViewDir))), uSoftPower);

    // Subtle animated atmospheric humidity / stadium dust wisps inside the light shaft
    vec2 dustUv = vec2(vWorldPos.x * 0.045 + vWorldPos.z * 0.03, vWorldPos.y * 0.06) * uNoiseScale;
    float dustA = beamNoise(dustUv + vec2(uTime * 0.08, -uTime * 0.04));
    float dustB = beamNoise(dustUv * 2.1 - vec2(uTime * 0.05, uTime * 0.03));
    float mist = 0.72 + 0.28 * (dustA * 0.65 + dustB * 0.35);

    float alpha = uOpacity * uPulse * axialAtten * edgeSoft * mist;
    if (alpha < 0.002) discard;
    gl_FragColor = vec4(uColor, alpha);
  }
`;

export function createVolumetricBeamMaterial({
  color = 0xbfdfff,
  opacity = 0.16,
  softPower = 2.2,
  noiseScale = 1.0,
} = {}) {
  return new THREE.ShaderMaterial({
    name: 'WclVolumetricBeam',
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: Number(opacity) || 0.16 },
      uSoftPower: { value: Number(softPower) || 2.2 },
      uTime: { value: 0.0 },
      uNoiseScale: { value: Number(noiseScale) || 1.0 },
      uPulse: { value: 1.0 },
    },
    vertexShader: VOLUMETRIC_BEAM_VERTEX,
    fragmentShader: VOLUMETRIC_BEAM_FRAGMENT,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.FrontSide,
    toneMapped: false,
  });
}

/**
 * Attaches twin-layer soft Fresnel volumetric floodlight shafts (outer atmospheric haze cone +
 * focused inner light core) onto each of the 4 stadium floodlight towers aiming toward pitch center.
 */
export function buildFloodlightVolumetricBeams(floodlightTowers, isDark = false) {
  const outerMat = createVolumetricBeamMaterial({
    color: 0xa8d4ff,
    opacity: 0.055,
    softPower: 3.0,
    noiseScale: 1.0,
  });
  const innerMat = createVolumetricBeamMaterial({
    color: 0xe6f3ff,
    opacity: 0.085,
    softPower: 3.4,
    noiseScale: 1.4,
  });

  // Open-ended cones oriented along +Z (apex at z = 0, expanding toward +Z target along head.lookAt!)
  const outerConeGeo = new THREE.CylinderGeometry(2.8, 22.0, 96, 20, 1, true);
  outerConeGeo.translate(0, -48, 0);
  outerConeGeo.rotateX(-Math.PI / 2);

  const innerConeGeo = new THREE.CylinderGeometry(1.8, 12.0, 88, 16, 1, true);
  innerConeGeo.translate(0, -44, 0);
  innerConeGeo.rotateX(-Math.PI / 2);

  const beams = [];
  for (const t of floodlightTowers || []) {
    if (!t?.head) continue;
    const outerMesh = new THREE.Mesh(outerConeGeo, outerMat);
    outerMesh.position.z = 0.6;
    outerMesh.visible = Boolean(isDark);
    outerMesh.renderOrder = 4;
    t.head.add(outerMesh);

    const innerMesh = new THREE.Mesh(innerConeGeo, innerMat);
    innerMesh.position.z = 0.6;
    innerMesh.visible = Boolean(isDark);
    innerMesh.renderOrder = 5;
    t.head.add(innerMesh);

    t.volumetricOuter = outerMesh;
    t.volumetricInner = innerMesh;
    beams.push(outerMesh, innerMesh);
  }

  return { beams, outerMat, innerMat, geometries: [outerConeGeo, innerConeGeo] };
}

/**
 * Builds gentle Golden-Hour volumetric sunlight god-rays slanting diagonally from the sun direction
 * over the eastern stadium canopy rim onto the outfield (visible strictly in Daylight mode).
 */
export function buildDaylightSunShafts(scene, keyLightPos = [38, 18.5, 13], isDark = false) {
  const group = new THREE.Group();
  const shaftMat = createVolumetricBeamMaterial({
    color: 0xffe4ad,
    opacity: 0.026,
    softPower: 3.4,
    noiseScale: 0.85,
  });

  const shaftGeo = new THREE.CylinderGeometry(3.5, 14.0, 74, 16, 1, true);
  const sunDir = new THREE.Vector3(keyLightPos[0], keyLightPos[1], keyLightPos[2]).normalize();
  const upAxis = new THREE.Vector3(0, 1, 0);
  const alignQuat = new THREE.Quaternion().setFromUnitVectors(upAxis, sunDir);

  const shaftAnchors = [
    [42, 16, -26],
    [46, 17, -6],
    [44, 16, 14],
    [36, 15, 34],
    [34, 16, -44],
  ];

  const meshes = [];
  for (let i = 0; i < shaftAnchors.length; i += 1) {
    const [ax, ay, az] = shaftAnchors[i];
    const mesh = new THREE.Mesh(shaftGeo, shaftMat);
    mesh.position.set(ax, ay, az);
    mesh.quaternion.copy(alignQuat);
    mesh.scale.set(0.85 + (i % 3) * 0.2, 1.0, 0.85 + ((i + 1) % 3) * 0.2);
    mesh.renderOrder = 3;
    group.add(mesh);
    meshes.push(mesh);
  }
  group.visible = !isDark;
  scene.add(group);
  return { group, meshes, material: shaftMat, geometry: shaftGeo };
}

// ---------------------------------------------------------------------------
// 7. Ambient Atmospheric Stadium Motes (Day Sun Dust / Night Floodlight Mist)
// ---------------------------------------------------------------------------

const MOTES_VERTEX = /* glsl */ `
  attribute float aPhase;
  attribute float aSize;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uDriftScale;
  varying float vAlpha;
  void main() {
    vec3 pos = position;
    pos.x += sin(uTime * 0.35 + aPhase) * 1.4 * uDriftScale;
    pos.y += cos(uTime * 0.28 + aPhase * 1.37) * 0.65 * uDriftScale;
    pos.z += sin(uTime * 0.24 + aPhase * 0.73) * 1.2 * uDriftScale;
    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    float twinkle = 0.55 + 0.45 * sin(uTime * 1.9 + aPhase * 3.1);
    float distFade = clamp(1.0 - (-mvPos.z) / 140.0, 0.12, 1.0);
    vAlpha = twinkle * distFade;
    gl_PointSize = clamp(aSize * uPixelRatio * (46.0 / max(4.0, -mvPos.z)), 1.5, 9.0);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const MOTES_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying float vAlpha;
  void main() {
    vec2 c = gl_PointCoord - vec2(0.5);
    float r = length(c);
    if (r > 0.5) discard;
    float soft = pow(1.0 - r * 2.0, 2.0);
    gl_FragColor = vec4(uColor, soft * vAlpha * uOpacity);
  }
`;

export function createAmbientMotesMaterial(isDark = false) {
  return new THREE.ShaderMaterial({
    name: 'WclAmbientMotes',
    uniforms: {
      uTime: { value: 0.0 },
      uPixelRatio: { value: 1.0 },
      uDriftScale: { value: 1.0 },
      uColor: { value: new THREE.Color(isDark ? 0xd0e8ff : 0xfff0c8) },
      uOpacity: { value: isDark ? 0.42 : 0.32 },
    },
    vertexShader: MOTES_VERTEX,
    fragmentShader: MOTES_FRAGMENT,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
}

// ---------------------------------------------------------------------------
// 8. Object-Space Motion Blur (Velocity-Stretched Ball Streak & Willow Bat Fan)
// ---------------------------------------------------------------------------

const BALL_BLUR_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewDir;
  void main() {
    vUv = uv;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vNormalView = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const BALL_BLUR_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewDir;
  void main() {
    // CylinderGeometry vUv.y = 1.0 at ball head -> 0.0 at trailing motion-blur tail
    float headSoft = smoothstep(1.0, 0.84, vUv.y);
    float tailFade = pow(clamp(vUv.y, 0.0, 1.0), 1.75);
    float core = pow(abs(dot(normalize(vNormalView), normalize(vViewDir))), 1.35);
    float alpha = uOpacity * headSoft * tailFade * core;
    if (alpha < 0.005) discard;
    gl_FragColor = vec4(uColor, alpha);
  }
`;

export function createBallMotionBlurMaterial(isDark = false) {
  return new THREE.ShaderMaterial({
    name: 'WclBallMotionBlur',
    uniforms: {
      uColor: { value: new THREE.Color(isDark ? 0xf8fafc : 0xb91c1c) },
      uOpacity: { value: 0.0 },
    },
    vertexShader: BALL_BLUR_VERTEX,
    fragmentShader: BALL_BLUR_FRAGMENT,
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
  });
}

const BAT_BLUR_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const BAT_BLUR_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vUv;
  void main() {
    // vUv.x = 0 at oldest trailing slice -> 1 at live willow blade edge
    float trailAlpha = pow(clamp(vUv.x, 0.0, 1.0), 2.1) * smoothstep(1.0, 0.90, vUv.x);
    // Soft feather along toe/shoulder edges of bat blade
    float bladeEdge = smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.86, vUv.y);
    float alpha = uOpacity * trailAlpha * bladeEdge;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(uColor, alpha);
  }
`;

export function createBatBlurRibbonGeometry(slices = 7) {
  const count = Math.max(2, Math.floor(slices));
  const positions = new Float32Array(count * 2 * 3);
  const uvs = new Float32Array(count * 2 * 2);
  const indices = [];

  for (let i = 0; i < count; i += 1) {
    const u = i / (count - 1);
    uvs[i * 4] = u;
    uvs[i * 4 + 1] = 0;
    uvs[i * 4 + 2] = u;
    uvs[i * 4 + 3] = 1;
    if (i < count - 1) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

export function createBatBlurRibbonMaterial() {
  return new THREE.ShaderMaterial({
    name: 'WclBatMotionBlurFan',
    uniforms: {
      uColor: { value: new THREE.Color(0xf6e6c4) },
      uOpacity: { value: 0.0 },
    },
    vertexShader: BAT_BLUR_VERTEX,
    fragmentShader: BAT_BLUR_FRAGMENT,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

export function updateBatBlurRibbonGeometry(geometry, slices) {
  if (!geometry?.attributes?.position || !Array.isArray(slices) || slices.length < 2) return;
  const pos = geometry.attributes.position;
  const maxSlices = Math.min(slices.length, Math.floor(pos.count / 2));
  for (let i = 0; i < maxSlices; i += 1) {
    const s = slices[i];
    const baseIdx = i * 2;
    pos.setXYZ(baseIdx, s.toe.x, s.toe.y, s.toe.z);
    pos.setXYZ(baseIdx + 1, s.shoulder.x, s.shoulder.y, s.shoulder.z);
  }
  pos.needsUpdate = true;
}

// ---------------------------------------------------------------------------
// 9. Unified Broadcast Post-Processing (Camera/Impact Motion Blur + Selective Bloom + Filmic Color Grade)
// ---------------------------------------------------------------------------

export const COLOR_GRADE_PRESETS = Object.freeze({
  day: Object.freeze({
    lift: Object.freeze([-0.004, -0.002, 0.005]),
    gamma: Object.freeze([1.005, 1.0, 0.99]),
    gain: Object.freeze([1.045, 1.015, 0.955]),
    contrast: 1.075,
    saturation: 1.1,
    vignette: 0.12,
    bloomStrength: 0.1,
    bloomThreshold: 1.38,
    exposure: 0.96,
    sharpness: 0.44,
  }),
  night: Object.freeze({
    lift: Object.freeze([-0.006, -0.003, 0.01]),
    gamma: Object.freeze([0.992, 1.004, 1.016]),
    gain: Object.freeze([0.98, 1.015, 1.06]),
    contrast: 1.095,
    saturation: 1.12,
    vignette: 0.18,
    bloomStrength: 0.22,
    bloomThreshold: 1.15,
    exposure: 1.02,
    sharpness: 0.42,
  }),
  replay: Object.freeze({
    lift: Object.freeze([-0.005, -0.002, 0.008]),
    gamma: Object.freeze([0.995, 1.0, 1.012]),
    gain: Object.freeze([1.0, 1.015, 1.045]),
    contrast: 1.105,
    saturation: 1.03,
    vignette: 0.16,
    bloomStrength: 0.12,
    bloomThreshold: 1.25,
    exposure: 1.0,
    sharpness: 0.5,
  }),
  boundary: Object.freeze({
    lift: Object.freeze([0.001, 0.0, -0.003]),
    gamma: Object.freeze([1.015, 1.005, 0.985]),
    gain: Object.freeze([1.075, 1.03, 0.95]),
    contrast: 1.095,
    saturation: 1.16,
    vignette: 0.16,
    bloomStrength: 0.24,
    bloomThreshold: 1.12,
    exposure: 1.02,
    sharpness: 0.45,
  }),
  wicket: Object.freeze({
    lift: Object.freeze([0.004, -0.005, -0.002]),
    gamma: Object.freeze([1.008, 0.99, 0.995]),
    gain: Object.freeze([1.065, 0.98, 0.99]),
    contrast: 1.125,
    saturation: 1.07,
    vignette: 0.2,
    bloomStrength: 0.26,
    bloomThreshold: 1.1,
    exposure: 1.0,
    sharpness: 0.48,
  }),
});

export function resolveColorGradeParams({
  isDark = false,
  isReplay = false,
  flashType = null,
  flashEnv = 0,
} = {}) {
  const base = isDark ? COLOR_GRADE_PRESETS.night : COLOR_GRADE_PRESETS.day;
  let target = base;
  let blend = 0;

  if (isReplay) {
    target = COLOR_GRADE_PRESETS.replay;
    blend = 0.72;
  } else if (flashEnv > 0.02 && (flashType === 'six' || flashType === 'four' || flashType === 'milestone')) {
    target = COLOR_GRADE_PRESETS.boundary;
    blend = Math.min(0.65, flashEnv * 0.65);
  } else if (flashEnv > 0.02 && flashType === 'wicket') {
    target = COLOR_GRADE_PRESETS.wicket;
    blend = Math.min(0.7, flashEnv * 0.7);
  }

  const lerp = (a, b, t) => a + (b - a) * t;
  return {
    lift: [
      lerp(base.lift[0], target.lift[0], blend),
      lerp(base.lift[1], target.lift[1], blend),
      lerp(base.lift[2], target.lift[2], blend),
    ],
    gamma: [
      lerp(base.gamma[0], target.gamma[0], blend),
      lerp(base.gamma[1], target.gamma[1], blend),
      lerp(base.gamma[2], target.gamma[2], blend),
    ],
    gain: [
      lerp(base.gain[0], target.gain[0], blend),
      lerp(base.gain[1], target.gain[1], blend),
      lerp(base.gain[2], target.gain[2], blend),
    ],
    contrast: lerp(base.contrast, target.contrast, blend),
    saturation: lerp(base.saturation, target.saturation, blend),
    vignette: lerp(base.vignette, target.vignette, blend),
    bloomStrength: lerp(base.bloomStrength, target.bloomStrength, blend),
    bloomThreshold: lerp(base.bloomThreshold, target.bloomThreshold, blend),
    exposure: lerp(base.exposure, target.exposure, blend),
    sharpness: lerp(base.sharpness, target.sharpness, blend),
  };
}

const POST_COMPOSITE_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const POST_COMPOSITE_FRAGMENT = /* glsl */ `
  uniform sampler2D tDiffuse;
  uniform vec2 uTexelSize;
  uniform vec2 uMotionVelocity;
  uniform float uRadialBlur;
  uniform float uBloomStrength;
  uniform float uBloomThreshold;
  uniform float uExposure;
  uniform float uSharpness;
  uniform vec3 uLift;
  uniform vec3 uGamma;
  uniform vec3 uGain;
  uniform float uContrast;
  uniform float uSaturation;
  uniform float uVignette;
  varying vec2 vUv;

  vec3 acesFilm(vec3 x) {
    const mat3 ACESInput = mat3(
      vec3(0.59719, 0.07600, 0.02840),
      vec3(0.35458, 0.90834, 0.13383),
      vec3(0.04823, 0.01566, 0.83777)
    );
    const mat3 ACESOutput = mat3(
      vec3( 1.60475, -0.10208, -0.00327),
      vec3(-0.53108,  1.10813, -0.07276),
      vec3(-0.07367, -0.00605,  1.07602)
    );
    x = ACESInput * (x * (uExposure / 0.6));
    vec3 a = x * (x + 0.0245786) - 0.000090537;
    vec3 b = x * (0.983729 * x + 0.4329510) + 0.238081;
    return clamp(ACESOutput * (a / b), 0.0, 1.0);
  }

  vec3 linearToSrgbExact(vec3 c) {
    vec3 lo = c * 12.92;
    vec3 hi = 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055;
    return mix(lo, hi, step(vec3(0.0031308), c));
  }

  vec3 extractBloom(vec3 c, float threshold) {
    float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
    float soft = smoothstep(threshold, threshold + 0.55, lum);
    return c * soft;
  }

  void main() {
    vec2 centerOffset = vUv - vec2(0.5);
    float radialDist = length(centerOffset);
    // Keep the central 90% of the broadcast viewport 100% immune to camera/radial motion blur (zero double-vision ghosting!)
    float edgeMask = smoothstep(0.45, 0.92, radialDist);

    // 1. Subtle far-periphery-only Camera Velocity & Impact-Radial Motion Blur (never smears players, stumps, or LEDs)
    vec2 blurVec = (uMotionVelocity * 0.65 + centerOffset * uRadialBlur * 0.5) * edgeMask;
    float blurMag = length(blurVec);
    vec3 centerHdr = texture2D(tDiffuse, vUv).rgb;
    vec3 hdrCol = centerHdr;
    if (blurMag > 0.0008) {
      vec2 stepUv = blurVec * (1.0 / 4.0);
      hdrCol = centerHdr * 0.44;
      hdrCol += texture2D(tDiffuse, clamp(vUv - stepUv, 0.001, 0.999)).rgb * 0.20;
      hdrCol += texture2D(tDiffuse, clamp(vUv + stepUv, 0.001, 0.999)).rgb * 0.20;
      hdrCol += texture2D(tDiffuse, clamp(vUv - stepUv * 2.0, 0.001, 0.999)).rgb * 0.08;
      hdrCol += texture2D(tDiffuse, clamp(vUv + stepUv * 2.0, 0.001, 0.999)).rgb * 0.08;
    }

    // 2. Tight Selective HDR Broadcast Bloom (strictly true HDR emitters: floodlights, LEDs, Zing stumps, sun)
    vec3 bloomAdd = vec3(0.0);
    if (uBloomStrength > 0.005) {
      vec2 r1 = uTexelSize * 1.8;
      vec2 r2 = uTexelSize * 4.0;
      vec3 bloom = vec3(0.0);
      bloom += extractBloom(texture2D(tDiffuse, clamp(vUv + vec2(r1.x, 0.0), 0.001, 0.999)).rgb, uBloomThreshold);
      bloom += extractBloom(texture2D(tDiffuse, clamp(vUv - vec2(r1.x, 0.0), 0.001, 0.999)).rgb, uBloomThreshold);
      bloom += extractBloom(texture2D(tDiffuse, clamp(vUv + vec2(0.0, r1.y), 0.001, 0.999)).rgb, uBloomThreshold);
      bloom += extractBloom(texture2D(tDiffuse, clamp(vUv - vec2(0.0, r1.y), 0.001, 0.999)).rgb, uBloomThreshold);
      bloom += extractBloom(texture2D(tDiffuse, clamp(vUv + vec2(r2.x, r2.y), 0.001, 0.999)).rgb, uBloomThreshold) * 0.55;
      bloom += extractBloom(texture2D(tDiffuse, clamp(vUv + vec2(-r2.x, r2.y), 0.001, 0.999)).rgb, uBloomThreshold) * 0.55;
      bloom += extractBloom(texture2D(tDiffuse, clamp(vUv + vec2(r2.x, -r2.y), 0.001, 0.999)).rgb, uBloomThreshold) * 0.55;
      bloom += extractBloom(texture2D(tDiffuse, clamp(vUv + vec2(-r2.x, -r2.y), 0.001, 0.999)).rgb, uBloomThreshold) * 0.55;
      bloomAdd = (bloom / 6.2) * uBloomStrength;
    }

    // 3. ACES Filmic Tone Mapping
    vec3 col = acesFilm(max(hdrCol + bloomAdd, vec3(0.0)));

    // 4. Single-Pass Contrast-Adaptive Sharpening (CAS) post-ACES — razor-sharp 4K detail with ZERO dark LED ringing!
    if (uSharpness > 0.005 && blurMag <= 0.0008) {
      vec3 nCol = acesFilm(max(texture2D(tDiffuse, clamp(vUv + vec2(0.0, uTexelSize.y), 0.001, 0.999)).rgb, vec3(0.0)));
      vec3 sCol = acesFilm(max(texture2D(tDiffuse, clamp(vUv - vec2(0.0, uTexelSize.y), 0.001, 0.999)).rgb, vec3(0.0)));
      vec3 eCol = acesFilm(max(texture2D(tDiffuse, clamp(vUv + vec2(uTexelSize.x, 0.0), 0.001, 0.999)).rgb, vec3(0.0)));
      vec3 wCol = acesFilm(max(texture2D(tDiffuse, clamp(vUv - vec2(uTexelSize.x, 0.0), 0.001, 0.999)).rgb, vec3(0.0)));
      vec3 minRgb = min(col, min(min(nCol, sCol), min(eCol, wCol)));
      vec3 maxRgb = max(col, max(max(nCol, sCol), max(eCol, wCol)));
      vec3 amp = sqrt(clamp(min(minRgb, 1.0 - maxRgb) / max(maxRgb, vec3(0.0001)), 0.0, 1.0));
      vec3 weight = -amp * mix(0.0, 0.19, clamp(uSharpness, 0.0, 1.0));
      col = clamp((col + (nCol + sCol + eCol + wCol) * weight) / max(vec3(0.25), 1.0 + 4.0 * weight), 0.0, 1.0);
    }

    // 5. Broadcast Split-Tone Color Grade (Lift / Gamma / Gain + S-Curve Contrast + Vibrance/Saturation)
    col = clamp(col * uGain + uLift * (1.0 - col), 0.0, 1.0);
    col = pow(max(col, vec3(0.0001)), 1.0 / max(uGamma, vec3(0.25)));
    col = clamp((col - 0.5) * uContrast + 0.5, 0.0, 1.0);
    float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
    col = clamp(mix(vec3(luma), col, uSaturation), 0.0, 1.0);

    // 6. Subtle Broadcast Telephoto Lens Vignette + Anti-Banding Dither
    float vig = 1.0 - smoothstep(0.52, 1.12, radialDist * 1.35) * uVignette;
    col *= vig;

    float dither = (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
    col = clamp(linearToSrgbExact(col) + dither, 0.0, 1.0);

    gl_FragColor = vec4(col, 1.0);
  }
`;

export class CricketBroadcastPostProcess {
  constructor(renderer, width, height, { isDark = false, pixelRatio = null, sharpness = null } = {}) {
    this.renderer = renderer;
    this.disposed = false;
    this.enabled = false;
    this._drawBufSize = new THREE.Vector2();
    const explicitPr = Number.isFinite(Number(pixelRatio)) && Number(pixelRatio) > 0 ? Number(pixelRatio) : null;
    let initW = Math.max(1, Math.floor((Number(width) || 640) * (explicitPr ?? 1)));
    let initH = Math.max(1, Math.floor((Number(height) || 420) * (explicitPr ?? 1)));
    if (explicitPr === null && renderer && typeof renderer.getDrawingBufferSize === 'function') {
      renderer.getDrawingBufferSize(this._drawBufSize);
      const dbW = Math.floor(this._drawBufSize.x);
      const dbH = Math.floor(this._drawBufSize.y);
      if (dbW > initW || dbH > initH) {
        initW = Math.max(initW, dbW);
        initH = Math.max(initH, dbH);
      }
    }
    this.width = initW;
    this.height = initH;
    this._sharpnessOverride =
      sharpness !== null && Number.isFinite(Number(sharpness))
        ? Math.max(0, Math.min(1, Number(sharpness)))
        : null;
    this._prevCamPos = new THREE.Vector3();
    this._prevCamDir = new THREE.Vector3(0, 0, -1);
    this._currCamDir = new THREE.Vector3();
    this._camRight = new THREE.Vector3();
    this._camUp = new THREE.Vector3();
    this._deltaVec = new THREE.Vector3();
    this._hasPrevCam = false;
    this._smoothedVel = new THREE.Vector2(0, 0);
    this._reducedMotion =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? Boolean(window.matchMedia('(prefers-reduced-motion: reduce)').matches)
        : false;

    const canUsePost = Boolean(
      renderer &&
        renderer.capabilities &&
        typeof renderer.setRenderTarget === 'function' &&
        typeof renderer.getRenderTarget === 'function'
    );

    const initGrade = resolveColorGradeParams({ isDark });
    this.material = new THREE.ShaderMaterial({
      name: 'WclBroadcastPostComposite',
      uniforms: {
        tDiffuse: { value: null },
        uTexelSize: { value: new THREE.Vector2(1 / this.width, 1 / this.height) },
        uMotionVelocity: { value: new THREE.Vector2(0, 0) },
        uRadialBlur: { value: 0.0 },
        uBloomStrength: { value: initGrade.bloomStrength },
        uBloomThreshold: { value: initGrade.bloomThreshold },
        uExposure: { value: initGrade.exposure },
        uSharpness: { value: this._sharpnessOverride ?? initGrade.sharpness },
        uLift: { value: new THREE.Vector3(...initGrade.lift) },
        uGamma: { value: new THREE.Vector3(...initGrade.gamma) },
        uGain: { value: new THREE.Vector3(...initGrade.gain) },
        uContrast: { value: initGrade.contrast },
        uSaturation: { value: initGrade.saturation },
        uVignette: { value: initGrade.vignette },
      },
      vertexShader: POST_COMPOSITE_VERTEX,
      fragmentShader: POST_COMPOSITE_FRAGMENT,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });

    this.quadGeo = new THREE.PlaneGeometry(2, 2);
    this.quadMesh = new THREE.Mesh(this.quadGeo, this.material);
    this.quadMesh.frustumCulled = false;
    this.quadScene = new THREE.Scene();
    this.quadScene.add(this.quadMesh);
    this.quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    this.renderTarget = null;
    if (canUsePost) {
      try {
        const isWebGL2 = Boolean(renderer.capabilities?.isWebGL2);
        const hasFloatBuffer =
          !renderer.extensions || typeof renderer.extensions.has !== 'function'
            ? isWebGL2
            : Boolean(
                renderer.extensions.has('EXT_color_buffer_float') ||
                  renderer.extensions.has('EXT_color_buffer_half_float')
              );
        let isSoftwareGpu = false;
        try {
          const gl = typeof renderer.getContext === 'function' ? renderer.getContext() : null;
          const glRendererStr = gl && typeof gl.getParameter === 'function' ? String(gl.getParameter(gl.RENDERER) || '') : '';
          isSoftwareGpu = /swiftshader|llvmpipe|software/i.test(glRendererStr);
        } catch {
          isSoftwareGpu = false;
        }
        const rtSamples = isWebGL2 && !isSoftwareGpu ? Math.min(4, Number(renderer.capabilities?.maxSamples) || 4) : 0;
        const rtType = isWebGL2 && hasFloatBuffer ? THREE.HalfFloatType : THREE.UnsignedByteType;
        this.renderTarget = new THREE.WebGLRenderTarget(this.width, this.height, {
          minFilter: THREE.LinearFilter,
          magFilter: THREE.LinearFilter,
          format: THREE.RGBAFormat,
          type: rtType,
          samples: rtSamples,
          depthBuffer: true,
          stencilBuffer: false,
        });
        this.renderTarget.texture.colorSpace = THREE.NoColorSpace;
        this.material.uniforms.tDiffuse.value = this.renderTarget.texture;
        this.enabled = true;
      } catch {
        this.renderTarget = null;
        this.enabled = false;
      }
    }
  }

  isEnabled() {
    return Boolean(!this.disposed && this.enabled && this.renderTarget);
  }

  resize(width, height, pixelRatio = 1) {
    const pr = Math.max(1, Number(pixelRatio) || 1);
    const rw = Math.max(1, Math.floor((Number(width) || 640) * pr));
    const rh = Math.max(1, Math.floor((Number(height) || 420) * pr));
    this.width = rw;
    this.height = rh;
    this.material.uniforms.uTexelSize.value.set(1 / rw, 1 / rh);
    if (this.renderTarget) {
      this.renderTarget.setSize(rw, rh);
    }
  }

  resetCameraHistory() {
    this._hasPrevCam = false;
    this._smoothedVel.set(0, 0);
    this.material.uniforms.uMotionVelocity.value.set(0, 0);
    this.material.uniforms.uRadialBlur.value = 0;
  }

  updateFrameUniforms({
    camera = null,
    dt = 1 / 60,
    isDark = false,
    isReplay = false,
    flashType = null,
    flashEnv = 0,
    impactRadialBoost = 0,
    exposureOverride = null,
    sharpness = null,
  } = {}) {
    const grade = resolveColorGradeParams({ isDark, isReplay, flashType, flashEnv });
    const u = this.material.uniforms;
    u.uLift.value.set(grade.lift[0], grade.lift[1], grade.lift[2]);
    u.uGamma.value.set(grade.gamma[0], grade.gamma[1], grade.gamma[2]);
    u.uGain.value.set(grade.gain[0], grade.gain[1], grade.gain[2]);
    u.uContrast.value = grade.contrast;
    u.uSaturation.value = grade.saturation;
    u.uVignette.value = grade.vignette;
    u.uBloomStrength.value = grade.bloomStrength;
    u.uBloomThreshold.value = grade.bloomThreshold;
    u.uExposure.value = Number.isFinite(Number(exposureOverride))
      ? Number(exposureOverride)
      : grade.exposure;
    u.uSharpness.value =
      sharpness !== null && Number.isFinite(Number(sharpness))
        ? Math.max(0, Math.min(1, Number(sharpness)))
        : (this._sharpnessOverride ?? grade.sharpness);

    const motionScale = this._reducedMotion ? 0.15 : 1.0;

    if (isReplay) {
      // Keep slow-mo & broadcast replays 100% razor-sharp with zero artificial smear
      this._smoothedVel.set(0, 0);
      u.uMotionVelocity.value.set(0, 0);
      u.uRadialBlur.value = 0;
      if (camera) {
        camera.getWorldDirection(this._prevCamDir);
        this._prevCamPos.copy(camera.position);
        this._hasPrevCam = true;
      }
      return;
    }

    if (camera) {
      camera.getWorldDirection(this._currCamDir);
      if (this._hasPrevCam) {
        const safeDt = Math.max(0.004, Math.min(0.05, Number(dt) || 1 / 60));
        this._camRight.set(1, 0, 0).applyQuaternion(camera.quaternion);
        this._camUp.set(0, 1, 0).applyQuaternion(camera.quaternion);

        // Angular whip velocity + positional dolly velocity projected into screen XY
        this._deltaVec.subVectors(this._currCamDir, this._prevCamDir);
        const rotX = this._deltaVec.dot(this._camRight) / safeDt;
        const rotY = this._deltaVec.dot(this._camUp) / safeDt;

        this._deltaVec.subVectors(camera.position, this._prevCamPos);
        const posX = (this._deltaVec.dot(this._camRight) / safeDt) * 0.008;
        const posY = (this._deltaVec.dot(this._camUp) / safeDt) * 0.008;

        // High deadzone + tight clamp eliminates double-vision smear during delivery, camera pans & celebrations!
        let targetVx = (rotX * 0.0022 + posX * 0.45) * motionScale;
        let targetVy = (rotY * 0.0022 + posY * 0.45) * motionScale;
        const mag = Math.hypot(targetVx, targetVy);
        if (mag < 0.0028) {
          targetVx = 0;
          targetVy = 0;
        } else if (mag > 0.004) {
          const clampScale = 0.004 / mag;
          targetVx *= clampScale;
          targetVy *= clampScale;
        }
        const smooth = Math.min(1, safeDt * 20);
        this._smoothedVel.x += (targetVx - this._smoothedVel.x) * smooth;
        this._smoothedVel.y += (targetVy - this._smoothedVel.y) * smooth;
        if (this._smoothedVel.length() < 0.0004) {
          this._smoothedVel.set(0, 0);
        }
      }
      this._prevCamPos.copy(camera.position);
      this._prevCamDir.copy(this._currCamDir);
      this._hasPrevCam = true;
    }

    u.uMotionVelocity.value.copy(this._smoothedVel);
    u.uRadialBlur.value = Math.max(0, Math.min(0.006, (Number(impactRadialBoost) || 0) * 0.25 * motionScale));
  }

  render(scene, camera) {
    if (!this.isEnabled() || !this.renderer || !scene || !camera) return false;
    // Enforce exact 1:1 physical pixel lock with the WebGL drawing buffer (zero HiDPI upscaling blur!)
    if (typeof this.renderer.getDrawingBufferSize === 'function') {
      this.renderer.getDrawingBufferSize(this._drawBufSize);
      const dbW = Math.floor(this._drawBufSize.x);
      const dbH = Math.floor(this._drawBufSize.y);
      if (dbW > 0 && dbH > 0 && (dbW !== this.width || dbH !== this.height)) {
        this.width = dbW;
        this.height = dbH;
        this.material.uniforms.uTexelSize.value.set(1 / dbW, 1 / dbH);
        this.renderTarget.setSize(dbW, dbH);
      }
    }
    const prevRt = this.renderer.getRenderTarget();
    this.renderer.setRenderTarget(this.renderTarget);
    this.renderer.render(scene, camera);
    this.renderer.setRenderTarget(prevRt);
    this.renderer.render(this.quadScene, this.quadCamera);
    return true;
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.enabled = false;
    this.quadGeo?.dispose();
    this.material?.dispose();
    this.renderTarget?.dispose();
    this.renderTarget = null;
  }
}

// ---------------------------------------------------------------------------
// 10. Broadcast Stadium SMD LED Matrix Shader (Pixel-Pitch Diodes + Zoom-In/Out Pulse)
// ---------------------------------------------------------------------------

export const LED_EVENT_MODES = Object.freeze({
  idle: 0,
  live: 0,
  four: 1,
  event_four: 1,
  six: 2,
  event_six: 2,
  out: 3,
  wicket: 3,
  decision_out: 3,
  decision_pending: 4,
  decision_not_out: 5,
  not_out: 5,
});

const LED_MODE_DEFAULT_ACCENTS = Object.freeze({
  0: 0x34d399,
  1: 0x10b981,
  2: 0xf59e0b,
  3: 0xff1e42,
  4: 0xfbbf24,
  5: 0x10b981,
});

export function normalizeBroadcastLedMode(eventMode = null) {
  if (typeof eventMode === 'number' && Number.isFinite(eventMode)) {
    return Math.max(0, Math.min(5, Math.round(eventMode)));
  }
  if (!eventMode) return 0;
  const key = String(eventMode).trim().toLowerCase();
  if (Object.prototype.hasOwnProperty.call(LED_EVENT_MODES, key)) {
    return LED_EVENT_MODES[key];
  }
  return 0;
}

const BROADCAST_LED_COMMON_GLSL = /* glsl */ `
  uniform float uLedTime;
  uniform float uLedZoomScale;
  uniform float uLedZoomPulse;
  uniform float uLedZoomFreq;
  uniform float uLedEventMode;
  uniform float uLedGlowBoost;
  uniform float uLedScrollOffset;
  uniform vec2 uLedPitch;
  uniform float uLedIsJumbotron;
  uniform float uLedScanlineStrength;
  uniform float uLedChromaticPop;
  uniform float uLedIsDark;
  uniform vec3 uLedAccentColor;

  vec4 wclSampleBroadcastLed(sampler2D ledTex, vec2 rawUv, bool isEmissivePass) {
    vec2 tileUv = uLedIsJumbotron > 0.5
      ? clamp(rawUv, vec2(0.0), vec2(1.0))
      : fract(vec2(rawUv.x + uLedScrollOffset, rawUv.y));

    // Anchor header, sub-label pill & score ticker on Big LED Jumbotron (zoom ONLY hero center box!)
    // and anchor top/bottom neon rails on 360° ribbons so text NEVER clips or wraps across tile edges!
    float zoneMinY = uLedIsJumbotron > 0.5 ? 0.375 : 0.105;
    float zoneMaxY = uLedIsJumbotron > 0.5 ? 0.734 : 0.895;
    float zoneMinX = uLedIsJumbotron > 0.5 ? 0.115 : 0.0;
    float zoneMaxX = uLedIsJumbotron > 0.5 ? 0.885 : 1.0;
    float zoneCenterY = 0.5 * (zoneMinY + zoneMaxY);
    bool inZoomZone =
      tileUv.y >= zoneMinY &&
      tileUv.y <= zoneMaxY &&
      tileUv.x >= zoneMinX &&
      tileUv.x <= zoneMaxX;

    float wave = 0.5 + 0.5 * sin(uLedTime * uLedZoomFreq);
    float punchWave = smoothstep(0.06, 0.94, wave);
    float pulseAmt = clamp(uLedZoomPulse, 0.0, 1.5);
    float dynZoom;
    if (uLedIsJumbotron > 0.5) {
      float jumboZoom = mix(1.0 - 0.10 * pulseAmt, 1.0 + 0.16 * pulseAmt, punchWave) * clamp(uLedZoomScale, 0.86, 1.14);
      dynZoom = clamp(jumboZoom, 0.82, 1.18);
    } else {
      float ribbonZoom = mix(1.0 - 0.16 * pulseAmt, 1.0 + 0.28 * pulseAmt, punchWave) * clamp(uLedZoomScale, 0.78, 1.25);
      dynZoom = clamp(ribbonZoom, 0.75, 1.30);
    }

    vec2 sampleUv = tileUv;
    float inContent = 1.0;
    if (inZoomZone && abs(dynZoom - 1.0) > 0.002) {
      vec2 rel = vec2(tileUv.x - 0.5, tileUv.y - zoneCenterY) / dynZoom;
      vec2 zoomed = vec2(rel.x + 0.5, rel.y + zoneCenterY);
      float contentMinX = uLedIsJumbotron > 0.5 ? zoneMinX : 0.12;
      float contentMaxX = uLedIsJumbotron > 0.5 ? zoneMaxX : 0.88;
      inContent =
        step(contentMinX, zoomed.x) *
        step(zoomed.x, contentMaxX) *
        step(zoneMinY, zoomed.y) *
        step(zoomed.y, zoneMaxY);
      sampleUv = clamp(zoomed, vec2(contentMinX + 0.002, zoneMinY + 0.002), vec2(contentMaxX - 0.002, zoneMaxY - 0.002));
    }

    vec4 baseTex = texture2D(ledTex, sampleUv);
    vec3 col = baseTex.rgb;

    // Subtle RGB chromatic edge pop on active stadium LED events
    if (uLedEventMode > 0.5 && uLedChromaticPop > 0.01 && inZoomZone && inContent > 0.5) {
      float caShift = 0.0018 * uLedChromaticPop * (0.45 + 0.55 * punchWave);
      float rTap = texture2D(ledTex, clamp(sampleUv + vec2(caShift, 0.0), vec2(0.002), vec2(0.998))).r;
      float bTap = texture2D(ledTex, clamp(sampleUv - vec2(caShift, 0.0), vec2(0.002), vec2(0.998))).b;
      col = vec3(max(col.r, rTap * 0.92), col.g, max(col.b, bTap * 0.92));
    }

    // Deep obsidian matte-black SMD cabinet + animated outward energy chevrons outside zoomed-out headline box
    if (inContent < 0.5) {
      vec3 cabinetBg = vec3(0.008, 0.012, 0.022);
      float distCenter = abs(tileUv.x - 0.5) * 2.0;
      float chevWave = smoothstep(0.62, 0.98, sin(distCenter * 18.0 - uLedTime * 9.0));
      cabinetBg += uLedAccentColor * chevWave * (0.28 + 0.35 * punchWave) * step(0.5, uLedEventMode);
      col = cabinetBg;
    }

    // Broadcast radar scan sweep on DECISION PENDING (mode 4) & chasing LED borders on ribbons
    if (uLedEventMode > 3.5 && uLedEventMode < 4.5 && inZoomZone) {
      float sweepPos = fract(uLedTime * 0.65);
      float sweepBand = exp(-pow((tileUv.x - sweepPos) * 9.5, 2.0));
      col += uLedAccentColor * sweepBand * 0.34;
    } else if (uLedEventMode > 0.5 && !inZoomZone) {
      float railChase = 0.72 + 0.45 * sin(tileUv.x * 25.1327 - uLedTime * 11.0);
      col *= railChase;
    }

    // Authentic discrete RGB SMD LED pixel-pitch matrix dots + matte-black louver grid (anti-moiré via fwidth)
    vec2 pitch = max(uLedPitch, vec2(8.0));
    vec2 diodeCoord = tileUv * pitch;
    vec2 diodeCell = fract(diodeCoord) - 0.5;
    float diodeDist = length(diodeCell);
    float diodeDot = 1.0 - smoothstep(0.24, 0.47, diodeDist);

    float subX = fract(diodeCoord.x) * 3.0;
    vec3 subRgb = vec3(
      smoothstep(0.0, 0.5, 1.0 - abs(subX - 0.5)),
      smoothstep(0.0, 0.5, 1.0 - abs(subX - 1.5)),
      smoothstep(0.0, 0.5, 1.0 - abs(subX - 2.5))
    );
    vec3 subMod = mix(vec3(1.0), 0.78 + 0.42 * subRgb, 0.38);

    #if defined(GL_OES_standard_derivatives) || __VERSION__ >= 300
      vec2 fw = fwidth(diodeCoord);
      float pxRate = max(fw.x, fw.y);
      float diodeVis = 1.0 - smoothstep(0.32, 0.92, pxRate);
    #else
      float diodeVis = 0.65;
    #endif

    float louverMask = mix(1.0, 0.22 + 1.06 * diodeDot, diodeVis * 0.88);
    float scanline = 1.0 - uLedScanlineStrength * (0.5 + 0.5 * sin(tileUv.y * pitch.y * 6.2831853)) * diodeVis;

    // Subtle modular LED cabinet panel seams
    float panelCols = uLedIsJumbotron > 0.5 ? 6.0 : 2.0;
    float seamDist = abs(fract(tileUv.x * panelCols) - 0.5);
    float cabinetSeam = 1.0 - smoothstep(0.486, 0.498, seamDist) * 0.35 * diodeVis;

    col *= mix(vec3(1.0), subMod, diodeVis) * louverMask * scanline * cabinetSeam;

    // HDR luminous diode lift on bright pixels while dark SMD louvers absorb daylight glare
    float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
    float activeLift = uLedEventMode > 0.5 ? (1.0 + 0.36 * punchWave * pulseAmt) : 1.0;
    if (isEmissivePass) {
      float hdrLift = mix(0.95, max(1.0, uLedGlowBoost) * activeLift, smoothstep(0.08, 0.52, lum));
      col *= hdrLift;
    } else {
      col *= mix(0.28, 0.42, 1.0 - uLedIsDark);
    }

    return vec4(col, baseTex.a);
  }
`;

/**
 * Injects authentic broadcast stadium SMD LED pixel-pitch matrix dots, matte-black cabinet louvers,
 * HDR self-luminous glow, and GPU tile-centered animated zoom-in / zoom-out pulse into any
 * `MeshStandardMaterial` (preserving `.map`, `.emissiveMap`, `.emissive`, `.emissiveIntensity`, `.side`).
 */
export function applyBroadcastLedShader(
  material,
  {
    isJumbotron = false,
    pitchX = isJumbotron ? 220 : 128,
    pitchY = isJumbotron ? 84 : 24,
    zoomFreq = 5.4,
    scanlineStrength = 0.24,
    chromaticPop = 0.36,
    glowBoost = 1.35,
    isDark = false,
    cacheKey = null,
  } = {}
) {
  if (!material) return material;
  const safePitchX = Math.max(8, Number(pitchX) || (isJumbotron ? 220 : 128));
  const safePitchY = Math.max(8, Number(pitchY) || (isJumbotron ? 84 : 24));
  const ledUniforms = {
    uLedTime: { value: 0.0 },
    uLedZoomScale: { value: 1.0 },
    uLedZoomPulse: { value: 0.0 },
    uLedZoomFreq: { value: Number.isFinite(Number(zoomFreq)) ? Number(zoomFreq) : 5.4 },
    uLedEventMode: { value: 0.0 },
    uLedGlowBoost: { value: Number.isFinite(Number(glowBoost)) ? Number(glowBoost) : 1.35 },
    uLedScrollOffset: { value: 0.0 },
    uLedPitch: { value: new THREE.Vector2(safePitchX, safePitchY) },
    uLedIsJumbotron: { value: isJumbotron ? 1.0 : 0.0 },
    uLedScanlineStrength: { value: Number.isFinite(Number(scanlineStrength)) ? Number(scanlineStrength) : 0.24 },
    uLedChromaticPop: { value: Number.isFinite(Number(chromaticPop)) ? Number(chromaticPop) : 0.36 },
    uLedIsDark: { value: isDark ? 1.0 : 0.0 },
    uLedAccentColor: { value: new THREE.Color(LED_MODE_DEFAULT_ACCENTS[0]) },
  };

  material.userData = material.userData || {};
  material.userData.ledUniforms = ledUniforms;
  material.userData.broadcastLed = {
    enabled: true,
    isJumbotron: Boolean(isJumbotron),
    uniforms: ledUniforms,
  };

  const resolvedKey =
    cacheKey || (isJumbotron ? 'wcl-broadcast-led-jumbo-v1' : 'wcl-broadcast-led-ribbon-v1');
  material.customProgramCacheKey = () => resolvedKey;

  const prevCompile = typeof material.onBeforeCompile === 'function' ? material.onBeforeCompile : null;
  material.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile(shader, renderer);
    Object.assign(shader.uniforms, ledUniforms);

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <common>',
      `#include <common>\n${BROADCAST_LED_COMMON_GLSL}`
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      /* glsl */ `
      #ifdef USE_MAP
        vec4 sampledDiffuseColor = wclSampleBroadcastLed( map, vMapUv, false );
        diffuseColor *= sampledDiffuseColor;
      #endif
      `
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      /* glsl */ `
      #ifdef USE_EMISSIVEMAP
        vec4 emissiveColor = wclSampleBroadcastLed( emissiveMap, vEmissiveMapUv, true );
        totalEmissiveRadiance *= emissiveColor.rgb;
      #endif
      `
    );
  };
  material.needsUpdate = true;
  return material;
}

/**
 * Zero-GC per-frame updater for `applyBroadcastLedShader` / `createBroadcastLedShaderMaterial` uniforms.
 */
export function updateBroadcastLedUniforms(
  material,
  {
    time,
    zoomScale,
    zoomPulse,
    zoomFreq,
    eventMode,
    glowBoost,
    scrollOffset,
    pitchX,
    pitchY,
    isDark,
    accentHex,
  } = {}
) {
  const u = material?.userData?.ledUniforms || material?.userData?.broadcastLed?.uniforms;
  if (!u) return false;
  if (Number.isFinite(Number(time))) u.uLedTime.value = Number(time);
  if (Number.isFinite(Number(zoomScale))) u.uLedZoomScale.value = Math.max(0.4, Math.min(2.2, Number(zoomScale)));
  if (Number.isFinite(Number(zoomPulse))) u.uLedZoomPulse.value = Math.max(0, Math.min(1.5, Number(zoomPulse)));
  if (Number.isFinite(Number(zoomFreq))) u.uLedZoomFreq.value = Math.max(0.5, Number(zoomFreq));
  if (eventMode !== undefined) {
    const modeNum = normalizeBroadcastLedMode(eventMode);
    u.uLedEventMode.value = modeNum;
    if (accentHex === undefined) {
      u.uLedAccentColor.value.setHex(LED_MODE_DEFAULT_ACCENTS[modeNum] ?? LED_MODE_DEFAULT_ACCENTS[0]);
    }
  }
  if (Number.isFinite(Number(glowBoost))) u.uLedGlowBoost.value = Math.max(0.5, Math.min(4.0, Number(glowBoost)));
  if (Number.isFinite(Number(scrollOffset))) u.uLedScrollOffset.value = Number(scrollOffset);
  if (Number.isFinite(Number(pitchX)) && Number(pitchX) >= 8) u.uLedPitch.value.x = Number(pitchX);
  if (Number.isFinite(Number(pitchY)) && Number(pitchY) >= 8) u.uLedPitch.value.y = Number(pitchY);
  if (typeof isDark === 'boolean') u.uLedIsDark.value = isDark ? 1.0 : 0.0;
  if (Number.isFinite(Number(accentHex))) u.uLedAccentColor.value.setHex(Number(accentHex) & 0xffffff);
  return true;
}

/**
 * Convenience factory creating a broadcast-ready stadium LED `MeshStandardMaterial` already wired
 * with `applyBroadcastLedShader` (discrete RGB SMD LED diodes + tile-centered zoom pulse + HDR emissive lift).
 */
export function createBroadcastLedShaderMaterial({
  map = null,
  emissiveIntensity = 1.0,
  side = THREE.FrontSide,
  roughness = 0.24,
  metalness = 0.14,
  ...ledOptions
} = {}) {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map,
    emissive: 0xffffff,
    emissiveMap: map,
    emissiveIntensity,
    roughness,
    metalness,
    side,
  });
  return applyBroadcastLedShader(mat, ledOptions);
}
