import * as THREE from 'three';
import { isWebGLAvailable } from './ColorStudioScene.js';
import {
  COBRA_MAX_SPINE_RINGS,
  COBRA_RING_SEGMENTS,
  buildCobra3DSpineFrames,
  createCobraHeadRig,
  createCobraSkinTextures,
  shortestAngleDelta,
} from './snakeCobraCharacter.js';
import { BONUS_FRUIT_TTL_TICKS, SNAKE_GRID_SIZE } from '../services/games/snakeZenEngine.js';

export { isWebGLAvailable };

const CAMERA_TILT_RAD = (38 * Math.PI) / 180; // 52-degree arcade 3/4 angle showcasing tall upright cobra neck + full grid

/**
 * Computes full-screen 3D camera distance and target so any cols x rows board fills
 * ~95-98% of mobile portrait, mobile landscape, tablet, and desktop screens without
 * clipping the upright cobra head on the top row.
 */
export function computeSnake3DCameraFraming(cols = 16, rows = 16, viewportAspect = 1) {
  const safeCols = Math.max(4, Number(cols) || 16);
  const safeRows = Math.max(4, Number(rows) || 16);
  const safeAspect = Math.max(0.35, Math.min(3.2, Number(viewportAspect) || 1));

  const fovDeg = 28;
  const tanHalfV = Math.tan((fovDeg * Math.PI) / 360);
  const tanHalfH = tanHalfV * safeAspect;

  // Tightly frame the 3D board so it fills the full viewport edge-to-edge across portrait, landscape & desktop
  const halfW = safeCols * 0.5 + 0.08;
  const apparentDepth = safeRows * Math.cos(CAMERA_TILT_RAD) + 1.55;
  const halfH = apparentDepth * 0.5 + 0.06;

  const nearPerspectivePad = 1 + (safeRows * 0.42 * Math.sin(CAMERA_TILT_RAD)) / Math.max(18, safeCols + safeRows * 1.25);
  const distW = (halfW * nearPerspectivePad) / Math.max(0.08, tanHalfH);
  const distH = halfH / tanHalfV;
  const dist = Math.max(distW, distH);

  const lookY = 0.34;
  const lookZ = -0.22;
  const camY = lookY + dist * Math.cos(CAMERA_TILT_RAD);
  const camZ = lookZ + dist * Math.sin(CAMERA_TILT_RAD);

  return {
    fov: fovDeg,
    position: [0, camY, camZ],
    lookAt: [0, lookY, lookZ],
    dist,
  };
}

function createCheckerboardTexture(cols, rows, isDark) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  // crisp 2x2 repeating tile pair mapped via RepeatWrapping (cols/2 x rows/2)
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const even = isDark ? '#0B1020' : '#EBF2EE';
  const odd = isDark ? '#121B33' : '#DCE7E0';
  const bevel = isDark ? 'rgba(139, 110, 255, 0.08)' : 'rgba(15, 23, 42, 0.04)';

  ctx.fillStyle = even;
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = odd;
  ctx.fillRect(64, 0, 64, 64);
  ctx.fillRect(0, 64, 64, 64);

  ctx.strokeStyle = bevel;
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, 62, 62);
  ctx.strokeRect(65, 1, 62, 62);
  ctx.strokeRect(1, 65, 62, 62);
  ctx.strokeRect(65, 65, 62, 62);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(cols / 2, rows / 2);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSoftGlowTexture(isGolden) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
  grad.addColorStop(0, isGolden ? 'rgba(255, 204, 40, 0.42)' : 'rgba(255, 36, 66, 0.34)');
  grad.addColorStop(0.55, isGolden ? 'rgba(255, 180, 24, 0.14)' : 'rgba(255, 24, 52, 0.11)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSculpted3DAppleMesh({ isGolden = false }) {
  const group = new THREE.Group();

  // True apple lathe silhouette with indented stem crown & tapered base
  const profile = [];
  const steps = 18;
  for (let i = 0; i <= steps; i += 1) {
    const t = (i / steps) * Math.PI; // 0 = bottom -> PI = top
    const sinT = Math.sin(t);
    const cosT = Math.cos(t);
    const shoulder = 1 + 0.14 * Math.sin(t * 1.15 - 0.35);
    const r = Math.max(0.015, 0.34 * Math.pow(sinT, 0.82) * shoulder);
    const dimple = i > steps - 4 ? -0.045 * Math.pow((i - (steps - 4)) / 4, 2) : 0;
    const baseIndent = i < 3 ? 0.025 * Math.pow((3 - i) / 3, 2) : 0;
    const y = -cosT * 0.32 + 0.32 + dimple + baseIndent;
    profile.push(new THREE.Vector2(r, y));
  }

  const bodyGeo = new THREE.LatheGeometry(profile, 24);
  const bodyMat = new THREE.MeshPhysicalMaterial(
    isGolden
      ? {
          color: 0xffbe18,
          emissive: 0x3b2000,
          emissiveIntensity: 0.2,
          roughness: 0.2,
          metalness: 0.28,
          clearcoat: 0.95,
          clearcoatRoughness: 0.1,
          envMapIntensity: 0.22,
        }
      : {
          color: 0xe81028,
          emissive: 0x260206,
          emissiveIntensity: 0.12,
          roughness: 0.2,
          metalness: 0.02,
          clearcoat: 0.95,
          clearcoatRoughness: 0.09,
          envMapIntensity: 0.2,
        }
  );
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  group.add(bodyMesh);

  // Curved wooden stem
  const stemGeo = new THREE.CylinderGeometry(0.022, 0.032, 0.16, 10);
  const stemMat = new THREE.MeshStandardMaterial({
    color: isGolden ? 0x92400e : 0x6b3e1b,
    roughness: 0.72,
  });
  const stemMesh = new THREE.Mesh(stemGeo, stemMat);
  stemMesh.position.set(0.015, 0.66, 0);
  stemMesh.rotation.z = -0.22;
  group.add(stemMesh);

  // Sculpted bright green leaf
  const leafGeo = new THREE.SphereGeometry(0.12, 14, 10);
  const leafMat = new THREE.MeshPhysicalMaterial({
    color: isGolden ? 0x34d359 : 0x3ec924,
    roughness: 0.28,
    clearcoat: 0.45,
    envMapIntensity: 0.18,
  });
  const leafMesh = new THREE.Mesh(leafGeo, leafMat);
  leafMesh.scale.set(1.35, 0.24, 0.68);
  leafMesh.position.set(0.14, 0.68, 0.02);
  leafMesh.rotation.z = 0.38;
  leafMesh.rotation.y = -0.25;
  leafMesh.castShadow = true;
  group.add(leafMesh);

  // Soft radial floor bounce glow directly under the apple (matches reference sheet red tile reflection!)
  const glowTex = createSoftGlowTexture(isGolden);
  const glowGeo = new THREE.PlaneGeometry(1.35, 1.35);
  const glowMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    map: glowTex,
    transparent: true,
    opacity: glowTex ? 1 : 0,
    depthWrite: false,
  });
  const glowDisc = new THREE.Mesh(glowGeo, glowMat);
  glowDisc.rotation.x = -Math.PI / 2;
  glowDisc.position.y = 0.006;
  group.add(glowDisc);

  return {
    group,
    dispose: () => {
      bodyGeo.dispose();
      bodyMat.dispose();
      stemGeo.dispose();
      stemMat.dispose();
      leafGeo.dispose();
      leafMat.dispose();
      glowGeo.dispose();
      glowMat.dispose();
      glowTex?.dispose();
    },
  };
}

function createDeformableTubeGeometry() {
  const ringVerts = COBRA_RING_SEGMENTS + 1; // +1 seam vertex for clean 0..1 UVs
  const maxVerts = COBRA_MAX_SPINE_RINGS * ringVerts;
  const maxIndices = (COBRA_MAX_SPINE_RINGS - 1) * COBRA_RING_SEGMENTS * 6;

  const positions = new Float32Array(maxVerts * 3);
  const normals = new Float32Array(maxVerts * 3);
  const uvs = new Float32Array(maxVerts * 2);
  const indices = new Uint16Array(maxIndices);

  let ptr = 0;
  for (let r = 0; r < COBRA_MAX_SPINE_RINGS - 1; r += 1) {
    const rowA = r * ringVerts;
    const rowB = (r + 1) * ringVerts;
    for (let s = 0; s < COBRA_RING_SEGMENTS; s += 1) {
      const a = rowA + s;
      const b = rowA + s + 1;
      const c = rowB + s;
      const d = rowB + s + 1;
      indices[ptr++] = a;
      indices[ptr++] = b;
      indices[ptr++] = c;
      indices[ptr++] = b;
      indices[ptr++] = d;
      indices[ptr++] = c;
    }
  }

  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(positions, 3);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  const normAttr = new THREE.BufferAttribute(normals, 3);
  normAttr.setUsage(THREE.DynamicDrawUsage);
  const uvAttr = new THREE.BufferAttribute(uvs, 2);
  uvAttr.setUsage(THREE.DynamicDrawUsage);

  geo.setAttribute('position', posAttr);
  geo.setAttribute('normal', normAttr);
  geo.setAttribute('uv', uvAttr);
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  geo.setDrawRange(0, 0);

  return geo;
}

export class SnakeZen3DScene {
  constructor(container, { isDark = true, rendererFactory = null } = {}) {
    this.container = container;
    this.isDark = Boolean(isDark);
    this.disposed = false;
    this.cols = SNAKE_GRID_SIZE;
    this.rows = SNAKE_GRID_SIZE;
    this.mode = 'zen';

    this.smoothedHeadYaw = null;
    this.lastTurnRate = 0;
    this.eatPulse = 0;
    this.deathShake = 0;
    this.lastRenderTs = typeof performance !== 'undefined' ? performance.now() : 0;

    const width = Math.max(container?.clientWidth || 384, 200);
    const height = Math.max(container?.clientHeight || 384, 200);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(32, width / height, 0.1, 180);

    const rendererOpts = {
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    };
    this.renderer =
      typeof rendererFactory === 'function'
        ? rendererFactory(rendererOpts)
        : new THREE.WebGLRenderer(rendererOpts);

    const maxDpr = width < 768 ? 1.5 : 2;
    this.renderer.setPixelRatio?.(Math.min(window.devicePixelRatio || 1, maxDpr));
    this.renderer.setSize?.(width, height);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.96;
    if (this.renderer.shadowMap) {
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }

    const dom = this.renderer.domElement;
    if (dom) {
      dom.style.display = 'block';
      dom.style.width = '100%';
      dom.style.height = '100%';
      dom.setAttribute('data-testid', 'snake-webgl-canvas');
      container?.appendChild(dom);
    }

    // Direct 3-point arcade lighting without white RoomEnvironment IBL so emerald & butter-gold colors stay deep & vibrant
    this.envRT = null;

    this._setupLighting(width);
    this._setupMaterialsAndSnake();
    this._setupApplesAndParticles();
    this._rebuildBoard(this.cols, this.rows, this.mode);
    this.setTheme(this.isDark);
    this.resize(width, height);
  }

  _setupLighting(viewportWidth) {
    this.hemiLight = new THREE.HemisphereLight(0xb8f5d8, 0x090e24, 0.65);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff9ec, 1.95);
    this.keyLight.position.set(10, 22, 16);
    this.keyLight.castShadow = true;
    const shadowSize = viewportWidth < 768 ? 512 : 1024;
    this.keyLight.shadow.mapSize.width = shadowSize;
    this.keyLight.shadow.mapSize.height = shadowSize;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.radius = 2.4;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    // Front-low warm bounce fill so upright yellow-green belly plates, fangs & smiling mouth stay well-lit
    this.frontFillLight = new THREE.DirectionalLight(0xfff3c4, 0.62);
    this.frontFillLight.position.set(0, 6, 18);
    this.scene.add(this.frontFillLight);

    // Cool violet-indigo arcade rim light matching the ad reference backdrop glow
    this.rimLight = new THREE.DirectionalLight(0x9366ff, 1.05);
    this.rimLight.position.set(-12, 11, -15);
    this.scene.add(this.rimLight);
  }

  _setupMaterialsAndSnake() {
    this.skinTextures = createCobraSkinTextures();

    this.bodyMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: this.skinTextures.map,
      bumpMap: this.skinTextures.bumpMap,
      bumpScale: 0.042,
      roughness: 0.25,
      metalness: 0.01,
      clearcoat: 0.75,
      clearcoatRoughness: 0.14,
    });

    this.headEmeraldMat = new THREE.MeshPhysicalMaterial({
      color: 0x15b453,
      roughness: 0.23,
      metalness: 0.01,
      clearcoat: 0.8,
      clearcoatRoughness: 0.12,
    });

    this.headBellyMat = new THREE.MeshPhysicalMaterial({
      color: 0xf4ea8a,
      roughness: 0.28,
      metalness: 0.01,
      clearcoat: 0.45,
      clearcoatRoughness: 0.18,
    });

    this.tubeGeo = createDeformableTubeGeometry();
    this.ringCos = new Float32Array(COBRA_RING_SEGMENTS + 1);
    this.ringSin = new Float32Array(COBRA_RING_SEGMENTS + 1);
    for (let s = 0; s <= COBRA_RING_SEGMENTS; s += 1) {
      const theta = (s / COBRA_RING_SEGMENTS) * Math.PI * 2;
      this.ringCos[s] = Math.cos(theta);
      this.ringSin[s] = Math.sin(theta);
    }

    // Pool of 3 torus instances (1 primary + up to 2 edge-wrap clones sharing the exact same tube BufferGeometry!)
    this.snakeInstances = Array.from({ length: 3 }, () => {
      const group = new THREE.Group();
      const bodyMesh = new THREE.Mesh(this.tubeGeo, this.bodyMat);
      bodyMesh.castShadow = true;
      bodyMesh.receiveShadow = true;
      bodyMesh.frustumCulled = false;
      group.add(bodyMesh);

      const headRig = createCobraHeadRig({
        emeraldMat: this.headEmeraldMat,
        bellyMat: this.headBellyMat,
      });
      group.add(headRig.root);
      group.visible = false;
      this.scene.add(group);
      return { group, bodyMesh, headRig };
    });
  }

  _setupApplesAndParticles() {
    this.apple3D = createSculpted3DAppleMesh({ isGolden: false });
    this.apple3D.group.visible = false;
    this.scene.add(this.apple3D.group);

    this.bonusApple3D = createSculpted3DAppleMesh({ isGolden: true });
    this.bonusApple3D.group.visible = false;
    this.scene.add(this.bonusApple3D.group);

    // Functional 3D TTL countdown ring around golden bonus fruit
    this.bonusRingMat = new THREE.MeshBasicMaterial({
      color: 0xffe055,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
    });
    this.bonusRingGeo = new THREE.RingGeometry(0.46, 0.54, 32);
    this.bonusRingMesh = new THREE.Mesh(this.bonusRingGeo, this.bonusRingMat);
    this.bonusRingMesh.rotation.x = -Math.PI / 2;
    this.bonusRingMesh.position.y = 0.015;
    this.bonusRingMesh.visible = false;
    this.lastBonusTtlBuckets = -1;
    this.scene.add(this.bonusRingMesh);

    // Lightweight pooled 3D eat burst droplets
    this.particleGeo = new THREE.SphereGeometry(0.085, 8, 8);
    this.particlePool = Array.from({ length: 18 }, () => {
      const mat = new THREE.MeshBasicMaterial({ color: 0xff3b52, transparent: true, opacity: 0 });
      const mesh = new THREE.Mesh(this.particleGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      return { mesh, mat, vx: 0, vy: 0, vz: 0, life: 0 };
    });
  }

  _rebuildBoard(cols, rows, mode) {
    this.cols = cols;
    this.rows = rows;
    this.mode = mode;

    if (this.boardGroup) {
      this.scene.remove(this.boardGroup);
      this.boardDisposables?.forEach((d) => d.dispose?.());
    }
    this.boardGroup = new THREE.Group();
    this.boardDisposables = [];

    const checkerTex = createCheckerboardTexture(cols, rows, this.isDark);
    if (checkerTex) this.boardDisposables.push(checkerTex);

    // Deep midnight-navy studio floor skirt (unpolluted by white RoomEnvironment) matching the reference backdrop
    const skirtGeo = new THREE.PlaneGeometry(cols * 3.4, rows * 3.4);
    const skirtMat = new THREE.MeshBasicMaterial({
      color: this.isDark ? 0x060a17 : 0xe4ebe7,
    });
    const skirtMesh = new THREE.Mesh(skirtGeo, skirtMat);
    skirtMesh.rotation.x = -Math.PI / 2;
    skirtMesh.position.y = -0.015;
    this.boardDisposables.push(skirtGeo, skirtMat);
    this.boardGroup.add(skirtMesh);

    const floorGeo = new THREE.PlaneGeometry(cols, rows);
    const floorMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: checkerTex,
      roughness: 0.36,
      metalness: 0.04,
      clearcoat: 0.35,
      clearcoatRoughness: 0.24,
      envMapIntensity: 0.05,
    });
    this.boardDisposables.push(floorGeo, floorMat);

    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.receiveShadow = true;
    this.boardGroup.add(floorMesh);

    // Board clip / border frame: tactile 3D emerald bumper walls in Classic Walls, sleek flush rim in Zen Wrap
    const isClassic = mode === 'classic';
    const rimH = isClassic ? 0.32 : 0.06;
    const rimThick = isClassic ? 0.16 : 0.06;
    const rimMat = new THREE.MeshPhysicalMaterial({
      color: isClassic ? 0x1ed760 : this.isDark ? 0x263554 : 0xc5d4cc,
      emissive: isClassic ? 0x064e28 : 0x000000,
      emissiveIntensity: isClassic ? 0.35 : 0,
      roughness: 0.28,
      clearcoat: 0.5,
    });
    const hBarGeo = new THREE.BoxGeometry(cols + rimThick * 2, rimH, rimThick);
    const vBarGeo = new THREE.BoxGeometry(rimThick, rimH, rows);
    this.boardDisposables.push(rimMat, hBarGeo, vBarGeo);

    const northBar = new THREE.Mesh(hBarGeo, rimMat);
    northBar.position.set(0, rimH * 0.5 - 0.02, -(rows * 0.5 + rimThick * 0.5));
    const southBar = new THREE.Mesh(hBarGeo, rimMat);
    southBar.position.set(0, rimH * 0.5 - 0.02, rows * 0.5 + rimThick * 0.5);
    const westBar = new THREE.Mesh(vBarGeo, rimMat);
    westBar.position.set(-(cols * 0.5 + rimThick * 0.5), rimH * 0.5 - 0.02, 0);
    const eastBar = new THREE.Mesh(vBarGeo, rimMat);
    eastBar.position.set(cols * 0.5 + rimThick * 0.5, rimH * 0.5 - 0.02, 0);

    if (isClassic) {
      northBar.castShadow = true;
      southBar.castShadow = true;
      westBar.castShadow = true;
      eastBar.castShadow = true;
    }
    this.boardGroup.add(northBar, southBar, westBar, eastBar);
    this.scene.add(this.boardGroup);

    // Fit directional shadow frustum tightly to active board
    const halfSpan = Math.max(cols, rows) * 0.58 + 2;
    this.keyLight.shadow.camera.left = -halfSpan;
    this.keyLight.shadow.camera.right = halfSpan;
    this.keyLight.shadow.camera.top = halfSpan;
    this.keyLight.shadow.camera.bottom = -halfSpan;
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 65;
    this.keyLight.shadow.camera.updateProjectionMatrix();

    this._updateCameraFraming();
  }

  _updateCameraFraming() {
    const w = this.viewportW || 384;
    const h = this.viewportH || 384;
    const framing = computeSnake3DCameraFraming(this.cols, this.rows, w / h);
    this.camera.fov = framing.fov;
    this.camera.aspect = w / h;
    this.camera.position.set(framing.position[0], framing.position[1], framing.position[2]);
    this.camera.lookAt(framing.lookAt[0], framing.lookAt[1], framing.lookAt[2]);
    this.camera.updateProjectionMatrix();
  }

  setTheme(isDark) {
    const nextDark = Boolean(isDark);
    const changed = nextDark !== this.isDark;
    this.isDark = nextDark;
    this.scene.background = new THREE.Color(this.isDark ? 0x090e1c : 0xeef3f0);
    if (changed) {
      this._rebuildBoard(this.cols, this.rows, this.mode);
    }
  }

  resize(width, height) {
    if (this.disposed) return;
    const w = Math.max(1, Math.floor(Number(width) || 384));
    const h = Math.max(1, Math.floor(Number(height) || 384));
    this.viewportW = w;
    this.viewportH = h;
    this.renderer.setSize?.(w, h, false);
    this._updateCameraFraming();
  }

  triggerEatEffect(cell, isBonus = false) {
    if (!cell) return;
    this.eatPulse = 1.0;
    const wx = cell.x + 0.5 - this.cols * 0.5;
    const wz = cell.y + 0.5 - this.rows * 0.5;
    const palette = isBonus
      ? [0xffd43b, 0xffe066, 0xff9f1c, 0x34d399]
      : [0xff2e44, 0xff758f, 0x4ade80, 0xffd43b];

    for (let i = 0; i < this.particlePool.length; i += 1) {
      const p = this.particlePool[i];
      const ang = (Math.PI * 2 * i) / this.particlePool.length;
      const spd = (isBonus ? 3.2 : 2.5) + (i % 3) * 0.8;
      p.mesh.position.set(wx, 0.36, wz);
      p.vx = Math.cos(ang) * spd;
      p.vy = 2.6 + (i % 2) * 0.9;
      p.vz = Math.sin(ang) * spd;
      p.life = 1.0;
      p.mat.color.setHex(palette[i % palette.length]);
      p.mat.opacity = 1;
      p.mesh.visible = true;
    }
  }

  triggerCollisionEffect() {
    this.deathShake = 1.0;
  }

  _updateTubeBuffer(frames) {
    const ringCount = frames.length;
    if (ringCount < 2) {
      this.tubeGeo.setDrawRange(0, 0);
      return;
    }

    const ringVerts = COBRA_RING_SEGMENTS + 1;
    const posArr = this.tubeGeo.attributes.position.array;
    const normArr = this.tubeGeo.attributes.normal.array;
    const uvArr = this.tubeGeo.attributes.uv.array;

    const halfCols = this.cols * 0.5;
    const halfRows = this.rows * 0.5;

    for (let r = 0; r < ringCount; r += 1) {
      const f = frames[r];
      const cx = f.wx - halfCols;
      const cy = f.wy;
      const cz = f.wz - halfRows;
      const rowBase = r * ringVerts;

      for (let s = 0; s <= COBRA_RING_SEGMENTS; s += 1) {
        const c = this.ringCos[s];
        const sn = this.ringSin[s];
        const idx3 = (rowBase + s) * 3;
        const idx2 = (rowBase + s) * 2;

        // Plush flat-bottomed pear cross-section on ground body so pale belly trim peeks out along lower flank
        const gFlat = f.groundFlatten || 0;
        const pearWiden = 1 + 0.14 * gFlat * Math.max(0, sn);
        const bottomSquash = sn > 0 ? 1 - 0.24 * gFlat : 1;

        const nx = f.rightX * c + f.bellyX * sn;
        const ny = f.rightY * c + f.bellyY * sn;
        const nz = f.rightZ * c + f.bellyZ * sn;

        const radX = c * f.rx * pearWiden;
        const radY = sn * f.ry * bottomSquash;

        posArr[idx3] = cx + f.rightX * radX + f.bellyX * radY;
        posArr[idx3 + 1] = cy + f.rightY * radX + f.bellyY * radY;
        posArr[idx3 + 2] = cz + f.rightZ * radX + f.bellyZ * radY;

        normArr[idx3] = nx;
        normArr[idx3 + 1] = ny;
        normArr[idx3 + 2] = nz;

        uvArr[idx2] = s / COBRA_RING_SEGMENTS;
        uvArr[idx2 + 1] = f.vCoord;
      }
    }

    this.tubeGeo.attributes.position.needsUpdate = true;
    this.tubeGeo.attributes.normal.needsUpdate = true;
    this.tubeGeo.attributes.uv.needsUpdate = true;
    this.tubeGeo.setDrawRange(0, (ringCount - 1) * COBRA_RING_SEGMENTS * 6);
  }

  renderState({
    gameState,
    geometryData,
    nowTs = 0,
    isDark = true,
  }) {
    if (this.disposed || !gameState) return;

    const dt = Math.min(0.05, Math.max(0.001, (nowTs - this.lastRenderTs) * 0.001 || 0.016));
    this.lastRenderTs = nowTs;
    const timeSec = nowTs * 0.001;

    const cols = gameState.gridCols || gameState.gridSize || SNAKE_GRID_SIZE;
    const rows = gameState.gridRows || gameState.gridSize || SNAKE_GRID_SIZE;
    if (cols !== this.cols || rows !== this.rows || gameState.mode !== this.mode) {
      this._rebuildBoard(cols, rows, gameState.mode);
    }
    if (Boolean(isDark) !== this.isDark) {
      this.setTheme(isDark);
    }

    // Decay transient growth bolus & collision recoil smoothly
    if (this.eatPulse > 0) this.eatPulse = Math.max(0, this.eatPulse - dt * 2.8);
    if (this.deathShake > 0) this.deathShake = Math.max(0, this.deathShake - dt * 2.4);

    // Smooth head yaw rotation so upright neck & head pivot fluidly around 90-degree corners
    const targetYaw = geometryData?.headAngle ?? 0;
    if (this.smoothedHeadYaw === null || gameState.status === 'ready') {
      this.smoothedHeadYaw = targetYaw;
      this.lastTurnRate = 0;
    } else {
      const delta = shortestAngleDelta(this.smoothedHeadYaw, targetYaw);
      const step = delta * Math.min(1, dt * 22);
      this.smoothedHeadYaw += step;
      this.lastTurnRate = delta;
    }

    // Update 3D Glossy Red Apple
    const halfCols = cols * 0.5;
    const halfRows = rows * 0.5;
    if (gameState.food) {
      const fx = gameState.food.x + 0.5 - halfCols;
      const fz = gameState.food.y + 0.5 - halfRows;
      const pulse = 1 + Math.sin(timeSec * 4.2) * 0.04;
      this.apple3D.group.visible = true;
      this.apple3D.group.position.set(fx, 0, fz);
      this.apple3D.group.scale.setScalar(pulse);
      this.apple3D.group.rotation.y = Math.sin(timeSec * 1.4) * 0.25;
    } else {
      this.apple3D.group.visible = false;
    }

    // Update 3D Metallic Golden Bonus Apple + TTL Ring
    if (gameState.bonusFood) {
      const bx = gameState.bonusFood.x + 0.5 - halfCols;
      const bz = gameState.bonusFood.y + 0.5 - halfRows;
      const pulse = 1.05 + Math.sin(timeSec * 6.2) * 0.055;
      this.bonusApple3D.group.visible = true;
      this.bonusApple3D.group.position.set(bx, 0, bz);
      this.bonusApple3D.group.scale.setScalar(pulse);
      this.bonusApple3D.group.rotation.y = timeSec * 1.8;

      const ttlFrac = Math.max(
        0.04,
        Math.min(1, (Number(gameState.bonusFood.ttl) || BONUS_FRUIT_TTL_TICKS) / BONUS_FRUIT_TTL_TICKS)
      );
      const ttlBucket = Math.round(ttlFrac * 32);
      if (ttlBucket !== this.lastBonusTtlBuckets) {
        this.lastBonusTtlBuckets = ttlBucket;
        this.bonusRingGeo.dispose();
        this.bonusRingGeo = new THREE.RingGeometry(
          0.45,
          0.54,
          32,
          1,
          -Math.PI / 2,
          Math.PI * 2 * (ttlBucket / 32)
        );
        this.bonusRingMesh.geometry = this.bonusRingGeo;
      }
      this.bonusRingMesh.visible = true;
      this.bonusRingMesh.position.set(bx, 0.018, bz);
    } else {
      this.bonusApple3D.group.visible = false;
      this.bonusRingMesh.visible = false;
    }

    // Build 3D Cobra Spine & Head placement
    const samples = geometryData?.samples || [];
    const shifts = geometryData?.shifts || [{ sx: 0, sy: 0 }];
    const isMoving = gameState.status === 'playing';
    const isDead = gameState.status === 'gameover' && gameState.reason !== 'ended';
    const headCell = gameState.snake?.[0];
    const nearFood = [gameState.food, gameState.bonusFood].some(
      (f) => f && headCell && Math.hypot(f.x - headCell.x, f.y - headCell.y) <= 3.2
    );

    const { frames, headAnchor } = buildCobra3DSpineFrames(samples, {
      headAngle: this.smoothedHeadYaw,
      timeSec,
      isMoving,
      eatPulse: this.eatPulse,
      deathShake: this.deathShake,
    });

    this._updateTubeBuffer(frames);

    // Position primary instance + any active Zen edge-wrap clones
    // Note: in Three.js Y-up right-handed space, rotating +X by -yaw around Y aligns +X with (cos(yaw), 0, sin(yaw))!
    const threeHeadRotY = -this.smoothedHeadYaw;
    for (let i = 0; i < this.snakeInstances.length; i += 1) {
      const inst = this.snakeInstances[i];
      if (i < shifts.length && frames.length >= 2) {
        const { sx, sy } = shifts[i];
        inst.group.visible = true;
        inst.group.position.set(sx, 0, sy);
        inst.headRig.root.position.set(
          headAnchor.x - halfCols,
          headAnchor.y,
          headAnchor.z - halfRows
        );
        inst.headRig.root.rotation.set(0, threeHeadRotY, 0);
        inst.headRig.updateExpression({
          timeSec,
          nearFood,
          eatPulse: this.eatPulse,
          isDead,
          turnRate: this.lastTurnRate,
        });
      } else {
        inst.group.visible = false;
      }
    }

    // Step 3D eat burst particles
    for (const p of this.particlePool) {
      if (!p.mesh.visible) continue;
      p.life -= dt * 2.6;
      if (p.life <= 0) {
        p.mesh.visible = false;
        continue;
      }
      p.vy -= 9.5 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y = Math.max(0.05, p.mesh.position.y + p.vy * dt);
      p.mesh.position.z += p.vz * dt;
      p.mat.opacity = p.life;
      p.mesh.scale.setScalar(0.5 + p.life * 0.65);
    }

    this.renderer.render?.(this.scene, this.camera);
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;

    this.boardDisposables?.forEach((d) => d.dispose?.());
    this.tubeGeo?.dispose();
    this.bodyMat?.dispose();
    this.headEmeraldMat?.dispose();
    this.headBellyMat?.dispose();
    this.skinTextures?.map?.dispose();
    this.skinTextures?.bumpMap?.dispose();
    this.snakeInstances?.forEach((inst) => inst.headRig.dispose());

    this.apple3D?.dispose();
    this.bonusApple3D?.dispose();
    this.bonusRingGeo?.dispose();
    this.bonusRingMat?.dispose();
    this.particleGeo?.dispose();
    this.particlePool?.forEach((p) => p.mat.dispose());
    this.envRT?.dispose?.();

    const dom = this.renderer?.domElement;
    if (dom && dom.parentNode) {
      dom.parentNode.removeChild(dom);
    }
    this.renderer?.dispose?.();
  }
}
