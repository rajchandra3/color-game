import * as THREE from 'three';
import { getFriendlyColorName } from '../services/colorEngine.js';

export function isWebGLAvailable() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl') || canvas.getContext('experimental-webgl'))
    );
  } catch {
    return false;
  }
}

function createBackfaceTexture(rgb, isDark) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const friendlyName = getFriendlyColorName(rgb);

  ctx.fillStyle = isDark ? '#1a1a1a' : '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = isDark ? '#333333' : '#e0e0e0';
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, canvas.width - 28, canvas.height - 28);

  // Swatch preview bar
  ctx.fillStyle = `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`;
  ctx.fillRect(42, 42, canvas.width - 84, 72);

  // Friendly everyday color name (zero HEX/RGB jargon)
  ctx.fillStyle = isDark ? '#f5f5f5' : '#171717';
  ctx.font = '700 32px "Space Grotesk", "DM Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(friendlyName, canvas.width / 2, 168);

  // Three visual colored light strength bars
  const bars = [
    { label: 'Red', ratio: Math.max(0.08, (Number(rgb.r) || 0) / 255), color: '#E5484D', y: 208 },
    { label: 'Green', ratio: Math.max(0.08, (Number(rgb.g) || 0) / 255), color: '#2F9E66', y: 256 },
    { label: 'Blue', ratio: Math.max(0.08, (Number(rgb.b) || 0) / 255), color: '#2563EB', y: 304 },
  ];
  ctx.textAlign = 'left';
  ctx.font = '600 20px "DM Sans", sans-serif';
  for (const bar of bars) {
    ctx.fillStyle = isDark ? '#a3a3a3' : '#525252';
    ctx.fillText(bar.label, 48, bar.y + 18);

    ctx.fillStyle = isDark ? '#333333' : '#e0e0e0';
    ctx.fillRect(136, bar.y, 326, 20);

    ctx.fillStyle = bar.color;
    ctx.fillRect(136, bar.y, Math.round(326 * bar.ratio), 20);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function createRoundedTileGeometry(width, height, radius, depth) {
  const shape = new THREE.Shape();
  const x = -width / 2;
  const y = -height / 2;
  shape.moveTo(x + radius, y);
  shape.lineTo(x + width - radius, y);
  shape.quadraticCurveTo(x + width, y, x + width, y + radius);
  shape.lineTo(x + width, y + height - radius);
  shape.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  shape.lineTo(x + radius, y + height);
  shape.quadraticCurveTo(x, y + height, x, y + height - radius);
  shape.lineTo(x, y + radius);
  shape.quadraticCurveTo(x, y, x + radius, y);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: 0.05,
    bevelThickness: 0.05,
  });
  geo.center();
  return geo;
}

export function createRoundedPlaneGeometry(width, height, radius = 0.12) {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2));
  const shape = new THREE.Shape();
  const x = -width / 2;
  const y = -height / 2;
  shape.moveTo(x + r, y);
  shape.lineTo(x + width - r, y);
  shape.quadraticCurveTo(x + width, y, x + width, y + r);
  shape.lineTo(x + width, y + height - r);
  shape.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  shape.lineTo(x + r, y + height);
  shape.quadraticCurveTo(x, y + height, x, y + height - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);

  const geo = new THREE.ShapeGeometry(shape, 4);
  geo.center();
  return geo;
}

export const ORB_LAYOUT = Object.freeze({
  xSpacing: 2.35,
  y: 1.72,
  z: -2.45,
  crystalY: 1.12,
  crystalZ: -1.1,
  minScale: 0.22,
  maxScaleDelta: 0.26,
  haloMultiplier: 1.22,
  ringMultiplier: 1.48,
});

export const SKIN_PRESETS = Object.freeze({
  classic: {
    colorLight: 0xe6e6e6,
    colorDark: 0x2e2e2e,
    roughness: 0.42,
    metalness: 0.08,
    emissive: 0x000000,
    emissiveIntensity: 0,
  },
  brass: {
    colorLight: 0xc9a24b,
    colorDark: 0xb68d36,
    roughness: 0.28,
    metalness: 0.65,
    emissive: 0x000000,
    emissiveIntensity: 0,
  },
  obsidian: {
    colorLight: 0x16181f,
    colorDark: 0x101218,
    roughness: 0.22,
    metalness: 0.55,
    emissive: 0x334155,
    emissiveIntensity: 0.25,
  },
  prism: {
    colorLight: 0xe0f2fe,
    colorDark: 0x7dd3fc,
    roughness: 0.15,
    metalness: 0.18,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.14,
  },
});

export function getSkinMaterialSpec(skinId = 'classic', isDark = false) {
  const preset = SKIN_PRESETS[skinId] || SKIN_PRESETS.classic;
  return {
    skinId: SKIN_PRESETS[skinId] ? skinId : 'classic',
    color: isDark ? preset.colorDark : preset.colorLight,
    roughness: preset.roughness,
    metalness: preset.metalness,
    emissive: preset.emissive,
    emissiveIntensity: preset.emissiveIntensity,
  };
}

export function getChannelOrbColor(channel, pct) {
  const clamped = Math.max(0, Math.min(1, Number(pct) || 0));
  if (channel === 'red') {
    return { r: (175 + Math.round(clamped * 80)) / 255, g: 0, b: 0 };
  }
  if (channel === 'green') {
    return { r: 0, g: (155 + Math.round(clamped * 100)) / 255, b: 0 };
  }
  if (channel === 'blue') {
    return { r: 0, g: 0, b: (185 + Math.round(clamped * 70)) / 255 };
  }
  return { r: 0, g: 0, b: 0 };
}

export class ColorStudioScene {
  constructor(container, { isDark = false, skinId = 'classic', onSelectTile, onHoverTile } = {}) {
    this.container = container;
    this.isDark = isDark;
    this.skinId = SKIN_PRESETS[skinId] ? skinId : 'classic';
    this.onSelectTile = onSelectTile;
    this.onHoverTile = onHoverTile;

    this.scene = new THREE.Scene();
    this.tiles = [];
    this.hitTargets = [];
    this.tileCount = 2;
    this.vials = [];
    this.confetti = [];
    this.droplets = [];
    this.shockwave = null;
    this.hoveredTileId = null;
    this.pressedTileId = null;
    this.pointerDownPos = null;
    this.keyPressedTileId = null;
    this.keyPressTimer = 0;
    this.pointerNdc = new THREE.Vector2(-99, -99);
    this.raycaster = new THREE.Raycaster();
    this.outcome = 'idle';
    this.outcomeTime = 0;
    this.selectedTileId = null;
    this.streak = 0;
    this.winActive = false;
    this.winTime = 0;
    this.secondaryWavePending = false;
    this.shakeTime = 0;
    this.shakeDuration = 0;
    this.shakeAmplitude = 0;
    this.cameraBasePos = new THREE.Vector3(0, 6.2, 7.6);
    this.cameraPop = 0;
    this.disposed = false;
    this._isOffscreen = false;
    this.rafId = null;
    this.lastTime = performance.now();

    const width = Math.max(container.clientWidth || 640, 300);
    const height = Math.max(container.clientHeight || 400, 260);

    this.camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100);
    this._applyCameraForAspect(width / height);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height, false);
    // CRITICAL COLOR-ACCURACY INVARIANT
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.setAttribute('data-testid', 'studio-webgl-canvas');
    container.appendChild(this.renderer.domElement);

    this._setupLightingAndStage();
    this._setupOpticalMixer();
    this._applyTheme(isDark);
    this._bindEvents();
    this._startLoop();
  }

  _setupLightingAndStage() {
    this.ambientLight = new THREE.AmbientLight(0xffffff, 0.72);
    this.scene.add(this.ambientLight);

    this.keyLight = new THREE.DirectionalLight(0xffffff, 1.15);
    this.keyLight.position.set(4.5, 9.5, 6.0);
    this.keyLight.castShadow = true;
    const shadowSize = typeof window !== 'undefined' && window.innerWidth < 768 ? 512 : 1024;
    this.keyLight.shadow.mapSize.width = shadowSize;
    this.keyLight.shadow.mapSize.height = shadowSize;
    this.keyLight.shadow.camera.near = 1;
    this.keyLight.shadow.camera.far = 25;
    this.keyLight.shadow.camera.left = -6;
    this.keyLight.shadow.camera.right = 6;
    this.keyLight.shadow.camera.top = 6;
    this.keyLight.shadow.camera.bottom = -6;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0xffffff, 0.45);
    this.rimLight.position.set(-5, 4, -5);
    this.scene.add(this.rimLight);

    // Seamless neutral studio shadow catcher (no opaque horizon plane cut)
    const floorGeo = new THREE.PlaneGeometry(60, 60);
    this.floorMat = new THREE.ShadowMaterial({
      color: 0x000000,
      opacity: this.isDark ? 0.42 : 0.13,
    });
    this.floor = new THREE.Mesh(floorGeo, this.floorMat);
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.position.y = -0.35;
    this.floor.receiveShadow = true;
    this.scene.add(this.floor);
  }

  _prefersReducedMotion() {
    return (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  _applyCameraForAspect(aspect) {
    if (!this.camera) return;
    this.camera.aspect = aspect;
    if (aspect < 1.15) {
      // Portrait mobile framing: widen FOV and pull back for tall full-bleed screens so ±2.35 orbs + 2/4/6 tiles stay centered
      const tightness = Math.max(0.65, Math.min(1.15, aspect));
      const tallPortraitBoost = aspect < 0.65 ? Math.min(0.23, 0.65 - Math.max(0.42, aspect)) : 0;
      const countBoost = this.tileCount >= 6 ? 1.1 : this.tileCount >= 4 ? 0.45 : 0;
      this.camera.fov = 45 + (1.15 - tightness) * 10 + tallPortraitBoost * 22;
      this.cameraBasePos.set(
        0,
        6.9 + countBoost * 0.45 + tallPortraitBoost * 2.4,
        9.4 + (1.15 - tightness) * 1.8 + countBoost * 0.85 + tallPortraitBoost * 6.8
      );
      this.camera.position.copy(this.cameraBasePos);
      this.camera.lookAt(0, tallPortraitBoost > 0 ? 0.28 : 0.35, tallPortraitBoost > 0 ? 0.2 : 0.25);
    } else {
      const countBoost = this.tileCount >= 6 ? 0.55 : 0;
      this.camera.fov = 38;
      this.cameraBasePos.set(0, 6.3 + countBoost * 0.35, 7.9 + countBoost * 0.65);
      this.camera.position.copy(this.cameraBasePos);
      this.camera.lookAt(0, 0.4, 0.35);
    }
    this.camera.updateProjectionMatrix();
  }

  _setupOpticalMixer() {
    const channels = [
      { key: 'red', color: 0xff0000, x: -ORB_LAYOUT.xSpacing },
      { key: 'green', color: 0x00ff00, x: 0 },
      { key: 'blue', color: 0x0000ff, x: ORB_LAYOUT.xSpacing },
    ];

    const crystalPos = new THREE.Vector3(0, ORB_LAYOUT.crystalY, ORB_LAYOUT.crystalZ);
    const crystalShellGeo = new THREE.OctahedronGeometry(0.56, 0);
    const crystalCoreGeo = new THREE.OctahedronGeometry(0.38, 0);
    const crystalShellHex = this.isDark ? 0xe5e5e5 : 0xd8d8d8;
    const crystalCoreHex = this.isDark ? 0x666666 : 0xc8c8c8;
    const crystalShellMat = new THREE.MeshStandardMaterial({
      color: crystalShellHex,
      transparent: true,
      opacity: 0.56,
      roughness: 0.14,
      metalness: 0.25,
      depthWrite: false,
    });
    const crystalCoreMat = new THREE.MeshBasicMaterial({
      color: crystalCoreHex,
      transparent: true,
      opacity: 0.72,
    });
    const crystalGroup = new THREE.Group();
    crystalGroup.position.copy(crystalPos);
    const crystalShell = new THREE.Mesh(crystalShellGeo, crystalShellMat);
    const crystalCore = new THREE.Mesh(crystalCoreGeo, crystalCoreMat);
    crystalGroup.add(crystalCore, crystalShell);
    this.scene.add(crystalGroup);
    this.crystal = {
      group: crystalGroup,
      shell: crystalShell,
      shellMat: crystalShellMat,
      core: crystalCore,
      coreMat: crystalCoreMat,
      baseY: crystalPos.y,
      targetColor: new THREE.Color(crystalCoreHex),
      revealed: false,
    };

    const coreGeo = new THREE.SphereGeometry(1, 24, 24);
    const haloGeo = new THREE.SphereGeometry(ORB_LAYOUT.haloMultiplier, 24, 24);
    const orbitGeo = new THREE.TorusGeometry(1, 0.045, 10, 36);
    const upVec = new THREE.Vector3(0, 1, 0);
    const initialBlending = this.isDark ? THREE.AdditiveBlending : THREE.NormalBlending;

    this.orbs = [];
    this.beams = [];

    channels.forEach((ch, idx) => {
      const orbPos = new THREE.Vector3(ch.x, ORB_LAYOUT.y, ORB_LAYOUT.z);
      const group = new THREE.Group();
      group.position.copy(orbPos);

      const coreMat = new THREE.MeshStandardMaterial({
        color: ch.color,
        emissive: ch.color,
        emissiveIntensity: this.isDark ? 0.85 : 0.65,
        roughness: 0.25,
        metalness: 0.05,
      });
      const coreMesh = new THREE.Mesh(coreGeo, coreMat);
      coreMesh.scale.setScalar(0.36);
      group.add(coreMesh);

      const haloMat = new THREE.MeshBasicMaterial({
        color: ch.color,
        transparent: true,
        opacity: this.isDark ? 0.22 : 0.14,
        blending: initialBlending,
        depthWrite: false,
      });
      const haloMesh = new THREE.Mesh(haloGeo, haloMat);
      haloMesh.scale.setScalar(0.36);
      group.add(haloMesh);

      const ringMat = new THREE.MeshBasicMaterial({
        color: ch.color,
        transparent: true,
        opacity: 0.55,
      });
      const orbitRing = new THREE.Mesh(orbitGeo, ringMat);
      orbitRing.rotation.x = Math.PI / 3 + idx * 0.25;
      group.add(orbitRing);

      this.scene.add(group);

      // Converging volumetric light beam from orb -> central crystal
      const delta = new THREE.Vector3().subVectors(crystalPos, orbPos);
      const len = delta.length();
      const beamGeo = new THREE.CylinderGeometry(0.055, 0.13, len, 14, 1, true);
      const beamMat = new THREE.MeshBasicMaterial({
        color: ch.color,
        transparent: true,
        opacity: 0.32,
        blending: initialBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const beamMesh = new THREE.Mesh(beamGeo, beamMat);
      beamMesh.position.copy(orbPos).addScaledVector(delta, 0.5);
      beamMesh.quaternion.setFromUnitVectors(upVec, delta.clone().normalize());
      this.scene.add(beamMesh);

      const orbState = {
        key: ch.key,
        group,
        baseY: orbPos.y,
        coreMesh,
        coreMat,
        haloMesh,
        haloMat,
        orbitRing,
        ringMat,
        targetRingColor: new THREE.Color(ch.color),
        flashTime: 0,
        currentStrength: 0.45,
        velocity: 0,
        targetStrength: 0.5,
      };
      this.orbs.push(orbState);
      this.beams.push({
        key: ch.key,
        mesh: beamMesh,
        mat: beamMat,
        baseOpacity: 0.32,
        flareBoost: 0,
      });
    });
  }

  setTheme(isDark) {
    this.isDark = Boolean(isDark);
    this._applyTheme(this.isDark);
  }

  setSkin(skinId) {
    this.skinId = SKIN_PRESETS[skinId] ? skinId : 'classic';
    this._applyRimSkinToTiles();
  }

  pressTile(tileId) {
    this.keyPressedTileId = tileId || null;
    this.keyPressTimer = tileId ? 0.16 : 0;
  }

  _applyRimSkinToTiles() {
    const spec = getSkinMaterialSpec(this.skinId, this.isDark);
    this.tiles.forEach((t) => {
      t.rimBaseColor?.setHex(spec.color);
      if (t.rimMat) {
        t.rimMat.roughness = spec.roughness;
        t.rimMat.metalness = spec.metalness;
        t.rimMat.emissive?.setHex(spec.emissive);
        t.rimMat.emissiveIntensity = spec.emissiveIntensity;
        if (this.outcome === 'idle') {
          t.rimMat.color.setHex(spec.color);
          t.rimTargetColor?.setHex(spec.color);
        }
      }
    });
  }

  _applyTheme(isDark) {
    const bgHex = isDark ? 0x161616 : 0xf7f7f7;
    this.scene.background = new THREE.Color(bgHex);
    if (this.floorMat) {
      this.floorMat.opacity = isDark ? 0.42 : 0.13;
    }
    if (this.crystal && !this.crystal.revealed) {
      const neutralCoreHex = isDark ? 0x666666 : 0xc8c8c8;
      const neutralShellHex = isDark ? 0xe5e5e5 : 0xd8d8d8;
      this.crystal.coreMat?.color.setHex(neutralCoreHex);
      this.crystal.targetColor?.setHex(neutralCoreHex);
      this.crystal.shellMat?.color.setHex(neutralShellHex);
    }
    const blend = isDark ? THREE.AdditiveBlending : THREE.NormalBlending;
    this.orbs.forEach((orb) => {
      if (orb.coreMat) {
        orb.coreMat.emissiveIntensity = isDark ? 0.85 : 0.65;
      }
      if (orb.haloMat) {
        orb.haloMat.blending = blend;
        orb.haloMat.opacity = isDark ? 0.22 : 0.14;
        orb.haloMat.needsUpdate = true;
      }
    });
    this.beams.forEach((beam) => {
      if (beam.mat) {
        beam.mat.blending = blend;
        beam.mat.needsUpdate = true;
      }
    });
    this._applyRimSkinToTiles();
  }

  setRound({
    tiles = [],
    clue = null,
    eliminatedIds = [],
    revealedMissIds = [],
    winnerTileId = null,
    outcome = undefined,
    selectedTileId = null,
    streak = 0,
  } = {}) {
    this._clearTiles();
    this._clearEffects();
    const effectiveOutcome = outcome ?? (winnerTileId ? 'win' : 'idle');
    this.outcome = effectiveOutcome;
    this.outcomeTime = 0;
    this.selectedTileId = selectedTileId;
    this.keyPressedTileId = null;
    this.keyPressTimer = 0;
    this.streak = Number(streak) || 0;
    this.winActive = effectiveOutcome === 'win';
    this.winTime = 0;
    this.secondaryWavePending = false;
    this.shakeTime = 0;
    this.shakeDuration = 0;
    this.shakeAmplitude = 0;
    this.cameraPop = 0;

    if (clue?.channels) {
      clue.channels.forEach((ch) => {
        const orb = this.orbs.find((v) => v.key === ch.channel);
        const beam = this.beams.find((b) => b.key === ch.channel);
        if (orb) {
          const pct = Math.max(0.05, Math.min(1, (Number(ch.percentage) || 0) / 100));
          orb.targetStrength = pct;
          const { r, g, b } = getChannelOrbColor(ch.channel, pct);
          orb.coreMat?.color.setRGB(r, g, b, THREE.SRGBColorSpace);
          orb.coreMat?.emissive?.setRGB(r, g, b, THREE.SRGBColorSpace);
          orb.haloMat?.color.setRGB(r, g, b, THREE.SRGBColorSpace);
          orb.ringMat?.color.setRGB(r, g, b, THREE.SRGBColorSpace);
          orb.targetRingColor?.setRGB(r, g, b, THREE.SRGBColorSpace);
          orb.flashTime = 0;
          if (beam) {
            beam.mat.color.setRGB(r, g, b, THREE.SRGBColorSpace);
            beam.baseOpacity = 0.14 + pct * 0.54;
            beam.flareBoost = 0;
          }
        }
      });
    }
    if (this.crystal) {
      this.crystal.revealed = false;
      const neutralCoreHex = this.isDark ? 0x666666 : 0xc8c8c8;
      const neutralShellHex = this.isDark ? 0xe5e5e5 : 0xd8d8d8;
      this.crystal.targetColor.setHex(neutralCoreHex);
      this.crystal.coreMat.color.setHex(neutralCoreHex);
      this.crystal.coreMat.opacity = 0.65;
      this.crystal.shellMat?.color.setHex(neutralShellHex);
    }

    const count = tiles.length;
    this.tileCount = count;
    if (this.container) {
      const w = Math.max(this.container.clientWidth || 640, 280);
      const h = Math.max(this.container.clientHeight || 400, 220);
      this._applyCameraForAspect(w / h);
    }
    const cols = count <= 2 ? 2 : count <= 4 ? 2 : 3;
    const rows = Math.ceil(count / cols);
    const tileW = count === 2 ? 2.2 : count === 4 ? 1.85 : 1.55;
    const tileH = count === 2 ? 1.65 : count === 4 ? 1.38 : 1.2;
    const gapX = count === 2 ? 0.55 : 0.42;
    const gapZ = 0.45;

    const rimGeo = createRoundedTileGeometry(tileW, tileH, 0.16, 0.24);
    const faceGeo = createRoundedPlaneGeometry(tileW - 0.16, tileH - 0.16, 0.12);

    tiles.forEach((tile, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = (col - (cols - 1) / 2) * (tileW + gapX);
      const z = (row - (rows - 1) / 2) * (tileH + gapZ) + 0.85;

      const group = new THREE.Group();
      group.position.set(x, 0.02, z);
      group.scale.setScalar(0.01);

      // Beveled rim/pedestal uses MeshStandardMaterial for studio lighting + shadows
      const rimSpec = getSkinMaterialSpec(this.skinId, this.isDark);
      const rimMat = new THREE.MeshStandardMaterial({
        color: rimSpec.color,
        roughness: rimSpec.roughness,
        metalness: rimSpec.metalness,
        emissive: rimSpec.emissive,
        emissiveIntensity: rimSpec.emissiveIntensity,
      });
      const rimMesh = new THREE.Mesh(rimGeo, rimMat);
      rimMesh.rotation.x = -Math.PI / 2;
      rimMesh.castShadow = true;
      rimMesh.receiveShadow = true;
      rimMesh.userData = { tileId: tile.id, index: idx };
      group.add(rimMesh);

      // CRITICAL: Top swatch face uses MeshBasicMaterial with exact sRGB color!
      const exactColor = new THREE.Color().setRGB(
        tile.rgb.r / 255,
        tile.rgb.g / 255,
        tile.rgb.b / 255,
        THREE.SRGBColorSpace
      );
      const topMat = new THREE.MeshBasicMaterial({
        color: exactColor,
        toneMapped: false,
      });
      const topFace = new THREE.Mesh(faceGeo, topMat);
      topFace.rotation.x = -Math.PI / 2;
      topFace.position.y = 0.172;
      topFace.userData = {
        tileId: tile.id,
        index: idx,
        exactRgb: { ...tile.rgb },
      };
      group.add(topFace);

      // Back face for 180-deg flip reveal showing actual RGB% on miss
      const backTex = createBackfaceTexture(tile.rgb, this.isDark);
      const backMat = new THREE.MeshBasicMaterial({
        map: backTex,
        color: 0xffffff,
        toneMapped: false,
      });
      const backFace = new THREE.Mesh(faceGeo, backMat);
      backFace.rotation.x = Math.PI / 2;
      backFace.position.y = -0.172;
      group.add(backFace);

      const isEliminated = eliminatedIds.includes(tile.id);
      const isFlipped = revealedMissIds.includes(tile.id);
      const isWinner = effectiveOutcome === 'win' && winnerTileId === tile.id;
      const isAnswerReveal = effectiveOutcome === 'loss' && winnerTileId === tile.id;
      const baseRimColor = new THREE.Color(rimSpec.color);

      if (isFlipped) {
        group.rotation.x = Math.PI;
      }

      this.scene.add(group);
      this.tiles.push({
        id: tile.id,
        index: idx,
        rgb: tile.rgb,
        group,
        rimMesh,
        rimMat,
        rimBaseColor: baseRimColor,
        rimTargetColor: baseRimColor.clone(),
        topFace,
        topMat,
        backFace,
        backMat,
        backTex,
        baseX: x,
        baseZ: z,
        baseY: isEliminated ? -0.14 : 0.02,
        targetFlip: isFlipped ? Math.PI : 0,
        currentFlip: isFlipped ? Math.PI : 0,
        eliminated: isEliminated,
        isWinner,
        isAnswerReveal,
        entranceElapsed: -idx * 0.045,
        entranceScale: 0.01,
        entranceVel: 0,
        tiltX: 0,
        tiltZ: 0,
        winSpin: 0,
        targetWinSpin: 0,
        lossShake: 0,
        droopTilt: 0,
      });
    });

    this.hitTargets = this.tiles.flatMap((t) => [t.topFace, t.rimMesh]);

    if (effectiveOutcome !== 'idle') {
      this.updateRoundState({
        eliminatedIds,
        revealedMissIds,
        winnerTileId,
        outcome: effectiveOutcome,
        selectedTileId,
        streak,
        _forceTrigger: true,
      });
    }
  }

  updateRoundState({
    eliminatedIds = [],
    revealedMissIds = [],
    winnerTileId = null,
    outcome = undefined,
    selectedTileId = null,
    streak = 0,
    _forceTrigger = false,
  } = {}) {
    const prevOutcome = this.outcome;
    const effectiveOutcome = outcome ?? (winnerTileId ? 'win' : 'idle');
    const numericStreak = Number(streak) || 0;
    const reducedMotion = this._prefersReducedMotion();

    let newlyFlippedTile = null;
    this.tiles.forEach((t) => {
      t.eliminated = eliminatedIds.includes(t.id);
      const shouldFlip = revealedMissIds.includes(t.id);
      if (shouldFlip && t.targetFlip === 0) {
        newlyFlippedTile = t;
      }
      t.targetFlip = shouldFlip ? Math.PI : 0;
      t.isWinner = effectiveOutcome === 'win' && winnerTileId === t.id;
      t.isAnswerReveal = effectiveOutcome === 'loss' && winnerTileId === t.id;

      if (effectiveOutcome === 'win') {
        if (t.isWinner) {
          t.baseY = 0.42;
          t.droopTilt = 0;
          t.rimTargetColor.setHex(numericStreak >= 3 ? 0xf59e0b : 0x10b981);
          if (prevOutcome !== 'win' || _forceTrigger) {
            t.winSpin = 0;
            t.targetWinSpin = Math.PI * 2;
          }
        } else {
          t.baseY = t.eliminated ? -0.16 : -0.06;
          t.droopTilt = 0;
          t.rimTargetColor.copy(t.rimBaseColor);
        }
      } else if (effectiveOutcome === 'loss') {
        if (t.isAnswerReveal) {
          // Calm neutral highlight for the real answer — NEVER win celebration or confetti
          t.baseY = 0.10;
          t.droopTilt = 0;
          t.rimTargetColor.setHex(0xf8fafc);
        } else {
          t.baseY = -0.22;
          t.droopTilt = 0.08;
          const isClicked = selectedTileId ? t.id === selectedTileId : t === newlyFlippedTile;
          t.rimTargetColor.setHex(isClicked ? 0xe5484d : 0x475569);
          if ((prevOutcome !== 'loss' || _forceTrigger) && isClicked) {
            t.lossShake = 1;
          }
        }
      } else {
        t.baseY = t.eliminated ? -0.14 : 0.02;
        t.droopTilt = 0;
        t.targetWinSpin = 0;
        t.winSpin = 0;
        if (effectiveOutcome === 'miss' && (selectedTileId === t.id || t === newlyFlippedTile)) {
          t.rimTargetColor.setHex(0xe5484d);
          t.lossShake = 1;
        } else if (t.eliminated || t.targetFlip > 0) {
          t.rimTargetColor.setHex(0x64748b);
        } else {
          t.rimTargetColor.copy(t.rimBaseColor);
        }
      }
    });

    this.outcome = effectiveOutcome;
    this.selectedTileId = selectedTileId;
    this.keyPressedTileId = null;
    this.keyPressTimer = 0;
    this.streak = numericStreak;

    if (effectiveOutcome === 'win') {
      this.winActive = true;
      if (prevOutcome !== 'win' || _forceTrigger) {
        this.winTime = 0;
        this.outcomeTime = 0;
        this._clearDroplets();
        const winTile = this.tiles.find((t) => t.id === winnerTileId);
        if (!reducedMotion) {
          this._spawnConfetti(winTile?.rgb, numericStreak, false);
          this.secondaryWavePending = numericStreak >= 3;
          this.cameraPop = 0.28;
        } else {
          this.secondaryWavePending = false;
        }
        this._spawnShockwave(winTile, numericStreak >= 3 ? 0xf59e0b : 0x10b981);
        this.orbs.forEach((v) => {
          v.velocity += 2.2;
        });
        this.beams.forEach((b) => {
          b.flareBoost = 0.35;
        });
        if (this.crystal && winTile?.rgb) {
          this.crystal.revealed = true;
          this.crystal.targetColor.setRGB(
            winTile.rgb.r / 255,
            winTile.rgb.g / 255,
            winTile.rgb.b / 255,
            THREE.SRGBColorSpace
          );
          this.crystal.coreMat.opacity = 1.0;
        }
      }
    } else if (effectiveOutcome === 'loss') {
      this.winActive = false;
      this.secondaryWavePending = false;
      this._clearConfetti();
      if (prevOutcome !== 'loss' || _forceTrigger) {
        this.outcomeTime = 0;
        if (!reducedMotion) {
          this.shakeTime = 0;
          this.shakeDuration = 0.42;
          this.shakeAmplitude = 0.16;
        }
        const missedTile =
          this.tiles.find((t) => t.id === selectedTileId) ||
          newlyFlippedTile ||
          this.tiles.find((t) => t.targetFlip > 0);
        if (!reducedMotion) {
          this._spawnLossDroplets(missedTile);
        }
        this.orbs.forEach((v) => {
          v.velocity -= 1.6;
          v.flashTime = 0.45;
          v.ringMat?.color.setHex(0xe5484d);
        });
        this.beams.forEach((b) => {
          b.flareBoost = -0.22;
        });
        const answerTile = this.tiles.find((t) => t.isAnswerReveal || t.id === winnerTileId);
        if (this.crystal && answerTile?.rgb) {
          this.crystal.revealed = true;
          this.crystal.targetColor.setRGB(
            answerTile.rgb.r / 255,
            answerTile.rgb.g / 255,
            answerTile.rgb.b / 255,
            THREE.SRGBColorSpace
          );
          this.crystal.coreMat.opacity = 0.85;
        }
      }
    } else if (effectiveOutcome === 'miss') {
      this.winActive = false;
      this.secondaryWavePending = false;
      this._clearConfetti();
      if (newlyFlippedTile || prevOutcome !== 'miss') {
        this.outcomeTime = 0;
        if (!reducedMotion) {
          this.shakeTime = 0;
          this.shakeDuration = 0.22;
          this.shakeAmplitude = 0.09;
        }
        this.orbs.forEach((v) => {
          v.flashTime = 0.28;
          v.ringMat?.color.setHex(0xe5484d);
        });
      }
    } else {
      this.winActive = false;
      this.secondaryWavePending = false;
      this._clearEffects();
    }
  }

  _spawnConfetti(winRgb = { r: 47, g: 158, b: 102 }, streak = 0, append = false) {
    if (!append) {
      this._clearConfetti();
    }
    const prismGeo = new THREE.OctahedronGeometry(0.08, 0);
    const palette = [
      new THREE.Color().setRGB(winRgb.r / 255, winRgb.g / 255, winRgb.b / 255, THREE.SRGBColorSpace),
      new THREE.Color(0x10b981),
      new THREE.Color(0xf59e0b),
      new THREE.Color(0x2563eb),
      new THREE.Color(0xe5484d),
    ];
    if (streak >= 3) {
      palette.unshift(new THREE.Color(0xfbbf24), new THREE.Color(0x10b981));
    }

    const count = append ? 24 : 56;
    for (let i = 0; i < count; i += 1) {
      const mat = new THREE.MeshBasicMaterial({
        color: palette[i % palette.length],
      });
      const mesh = new THREE.Mesh(prismGeo, mat);
      mesh.position.set(
        (Math.random() - 0.5) * 3.4,
        0.5 + Math.random() * 0.9,
        (Math.random() - 0.5) * 2.2 + 0.5
      );
      this.scene.add(mesh);
      this.confetti.push({
        mesh,
        mat,
        geo: prismGeo,
        vx: (Math.random() - 0.5) * 3.8,
        vy: 3.4 + Math.random() * 3.0,
        vz: (Math.random() - 0.5) * 3.2,
        rx: (Math.random() - 0.5) * 9,
        ry: (Math.random() - 0.5) * 9,
      });
    }
  }

  _spawnShockwave(winTile, hexColor = 0x10b981) {
    this._clearShockwave();
    const ringGeo = new THREE.RingGeometry(0.45, 0.68, 40);
    const ringMat = new THREE.MeshBasicMaterial({
      color: hexColor,
      transparent: true,
      opacity: 0.75,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(ringGeo, ringMat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(winTile ? winTile.baseX : 0, -0.32, winTile ? winTile.baseZ : 0.7);
    this.scene.add(mesh);
    this.shockwave = {
      mesh,
      geo: ringGeo,
      mat: ringMat,
      elapsed: 0,
      duration: 0.65,
    };
  }

  _spawnLossDroplets(missedTile) {
    this._clearDroplets();
    const dropGeo = new THREE.OctahedronGeometry(0.055, 0);
    const palette = [new THREE.Color(0xe5484d), new THREE.Color(0x64748b), new THREE.Color(0x94a3b8)];
    const originX = missedTile ? missedTile.baseX : 0;
    const originZ = missedTile ? missedTile.baseZ : 0.7;

    for (let i = 0; i < 14; i += 1) {
      const mat = new THREE.MeshBasicMaterial({
        color: palette[i % palette.length],
        transparent: true,
        opacity: 0.9,
      });
      const mesh = new THREE.Mesh(dropGeo, mat);
      mesh.position.set(
        originX + (Math.random() - 0.5) * 1.4,
        0.55 + Math.random() * 0.45,
        originZ + (Math.random() - 0.5) * 1.1
      );
      this.scene.add(mesh);
      this.droplets.push({
        mesh,
        mat,
        geo: dropGeo,
        vx: (Math.random() - 0.5) * 0.5,
        vy: -0.6 - Math.random() * 1.2,
        vz: (Math.random() - 0.5) * 0.5,
        age: 0,
        maxAge: 0.85,
      });
    }
  }

  _clearShockwave() {
    if (!this.shockwave) return;
    this.scene.remove(this.shockwave.mesh);
    this.shockwave.mat.dispose();
    this.shockwave.geo.dispose();
    this.shockwave = null;
  }

  _clearDroplets() {
    const disposedGeos = new Set();
    this.droplets.forEach((d) => {
      this.scene.remove(d.mesh);
      d.mat.dispose();
      if (!disposedGeos.has(d.geo)) {
        d.geo.dispose();
        disposedGeos.add(d.geo);
      }
    });
    this.droplets = [];
  }

  _clearEffects() {
    this._clearConfetti();
    this._clearDroplets();
    this._clearShockwave();
  }

  _clearConfetti() {
    const disposedGeos = new Set();
    this.confetti.forEach((p) => {
      this.scene.remove(p.mesh);
      p.mat.dispose();
      if (!disposedGeos.has(p.geo)) {
        p.geo.dispose();
        disposedGeos.add(p.geo);
      }
    });
    this.confetti = [];
  }

  _clearTiles() {
    const disposedGeos = new Set();
    this.tiles.forEach((t) => {
      this.scene.remove(t.group);
      if (!disposedGeos.has(t.rimMesh.geometry)) {
        t.rimMesh.geometry.dispose();
        disposedGeos.add(t.rimMesh.geometry);
      }
      if (!disposedGeos.has(t.topFace.geometry)) {
        t.topFace.geometry.dispose();
        disposedGeos.add(t.topFace.geometry);
      }
      t.rimMat.dispose();
      t.topMat.dispose();
      t.backMat.dispose();
      t.backTex?.dispose?.();
    });
    this.tiles = [];
    this.hitTargets = [];
    this.hoveredTileId = null;
    this.pressedTileId = null;
    this.pointerDownPos = null;
    this.keyPressedTileId = null;
    this.keyPressTimer = 0;
  }

  _raycastTile(clientX, clientY) {
    const dom = this.renderer?.domElement;
    if (!dom || !this.camera || !this.hitTargets?.length) return null;
    const rect = dom.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const intersects = this.raycaster.intersectObjects(this.hitTargets, false);
    if (intersects.length === 0) return null;
    const hitObj = intersects[0].object;
    const tileId = hitObj.userData?.tileId;
    const tileObj = this.tiles.find((t) => t.id === tileId);
    if (!tileObj || tileObj.eliminated || tileObj.targetFlip !== 0 || this.winActive || this.outcome === 'loss') {
      return null;
    }
    return { tileId, tileObj, point: intersects[0].point };
  }

  _bindEvents() {
    const dom = this.renderer.domElement;

    this._onPointerMove = (e) => {
      const hit = this._raycastTile(e.clientX, e.clientY);
      let nextHover = null;
      if (hit) {
        nextHover = hit.tileId;
        hit.tileObj.tiltZ = Math.max(-0.1, Math.min(0.1, (hit.tileObj.baseX - hit.point.x) * 0.08));
        hit.tileObj.tiltX = Math.max(-0.1, Math.min(0.1, (hit.point.z - hit.tileObj.baseZ) * 0.08));
      }

      if (this.hoveredTileId !== nextHover) {
        this.hoveredTileId = nextHover;
        dom.style.cursor = nextHover ? 'pointer' : 'default';
        this.onHoverTile?.(nextHover);
      }
    };

    this._onPointerDown = (e) => {
      this.pointerDownPos = { x: e.clientX, y: e.clientY };
      const hit = this._raycastTile(e.clientX, e.clientY);
      if (hit) {
        this.hoveredTileId = hit.tileId;
        this.pressedTileId = hit.tileId;
      } else {
        this.pressedTileId = null;
      }
    };

    this._onPointerUp = (e) => {
      const pressedId = this.pressedTileId;
      const downPos = this.pointerDownPos;
      this.pressedTileId = null;
      this.pointerDownPos = null;

      const moved = downPos ? Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) : 0;
      if (moved <= 18) {
        const hit = this._raycastTile(e.clientX, e.clientY);
        const targetId = hit?.tileId;
        if (targetId && (!pressedId || pressedId === targetId)) {
          this.onSelectTile?.(targetId);
        }
      }
      if (e.pointerType === 'touch') {
        this.hoveredTileId = null;
      }
    };

    this._onPointerLeave = () => {
      this.hoveredTileId = null;
      this.pressedTileId = null;
      this.pointerDownPos = null;
      dom.style.cursor = 'default';
    };

    this._onResize = () => {
      if (this.disposed) return;
      const w = Math.max(this.container.clientWidth || 640, 280);
      const h = Math.max(this.container.clientHeight || 400, 220);
      this._applyCameraForAspect(w / h);
      this.renderer.setSize(w, h, false);
    };

    this._onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        this._stopLoop();
      } else if (!this._isOffscreen && !this.disposed) {
        this.lastTime = performance.now();
        this._startLoop();
      }
    };

    dom.addEventListener('pointermove', this._onPointerMove);
    dom.addEventListener('pointerdown', this._onPointerDown);
    dom.addEventListener('pointerup', this._onPointerUp);
    dom.addEventListener('pointerleave', this._onPointerLeave);
    document.addEventListener('visibilitychange', this._onVisibilityChange);

    if (typeof ResizeObserver === 'function') {
      this._resizeObserver = new ResizeObserver(this._onResize);
      this._resizeObserver.observe(this.container);
    } else {
      window.addEventListener('resize', this._onResize);
    }

    if (typeof IntersectionObserver === 'function') {
      this._intersectionObserver = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (!entry) return;
          if (!entry.isIntersecting) {
            this._isOffscreen = true;
            this._stopLoop();
          } else {
            this._isOffscreen = false;
            if (document.visibilityState !== 'hidden' && !this.disposed) {
              this.lastTime = performance.now();
              this._startLoop();
            }
          }
        },
        { threshold: 0.05 }
      );
      this._intersectionObserver.observe(this.container);
    }
  }

  _startLoop() {
    if (this.rafId !== null || this.disposed) return;
    const tick = (now) => {
      if (this.disposed) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;
      this._update(dt);
      this.renderer.render(this.scene, this.camera);
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  _stopLoop() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  _update(dt) {
    this.outcomeTime += dt;

    // Camera shake & subtle push-in pop
    let shakeX = 0;
    if (this.shakeDuration > 0 && this.shakeTime < this.shakeDuration) {
      this.shakeTime += dt;
      const progress = Math.min(1, this.shakeTime / this.shakeDuration);
      shakeX = Math.sin(this.shakeTime * 46) * Math.exp(-progress * 4.2) * this.shakeAmplitude;
      if (this.shakeTime >= this.shakeDuration) {
        this.shakeDuration = 0;
      }
    }
    if (this.cameraPop > 0.001) {
      this.cameraPop *= Math.max(0, 1 - dt * 5.5);
    } else {
      this.cameraPop = 0;
    }
    this.camera.position.set(
      this.cameraBasePos.x + shakeX,
      this.cameraBasePos.y,
      this.cameraBasePos.z - this.cameraPop
    );

    // Spring-animated Chromatic Orbs + Converging Beams + Mystery Crystal
    this.orbs.forEach((v, idx) => {
      const stiffness = 130;
      const damping = 16;
      const force = (v.targetStrength - v.currentStrength) * stiffness;
      v.velocity = (v.velocity + force * dt) * Math.max(0, 1 - damping * dt);
      v.currentStrength = Math.max(0.04, Math.min(1.15, v.currentStrength + v.velocity * dt));

      // Orb 3D radius scales cleanly from 0.22 to 0.48 while ring scales proportionally
      const orbScale = ORB_LAYOUT.minScale + Math.min(1, v.currentStrength) * ORB_LAYOUT.maxScaleDelta;
      v.coreMesh.scale.setScalar(orbScale);
      v.haloMesh.scale.setScalar(orbScale);
      v.orbitRing.scale.setScalar(orbScale * ORB_LAYOUT.ringMultiplier);
      v.orbitRing.rotation.z += dt * (0.9 + v.currentStrength * 1.1);
      v.orbitRing.rotation.y += dt * 0.5;
      v.group.position.y = v.baseY + Math.sin(this.outcomeTime * 1.8 + idx * 1.4) * 0.06;

      if (v.flashTime > 0) {
        v.flashTime = Math.max(0, v.flashTime - dt);
        if (v.flashTime === 0 && v.ringMat && v.targetRingColor) {
          v.ringMat.color.copy(v.targetRingColor);
        }
      }

      const beam = this.beams[idx];
      if (beam) {
        const beamWidth = 0.45 + v.currentStrength * 0.95;
        beam.mesh.scale.set(beamWidth, 1, beamWidth);
        beam.flareBoost *= Math.max(0, 1 - dt * 2.5);
        beam.mat.opacity = Math.max(0.08, Math.min(0.95, beam.baseOpacity + beam.flareBoost));
      }
    });

    if (this.crystal) {
      const targetCrystalY =
        this.winActive
          ? this.crystal.baseY + 0.18 + Math.sin(this.winTime * 3.5) * 0.05
          : this.outcome === 'loss'
            ? this.crystal.baseY - 0.12
            : this.crystal.baseY + Math.sin(this.outcomeTime * 1.6) * 0.05;
      this.crystal.group.position.y += (targetCrystalY - this.crystal.group.position.y) * Math.min(1, dt * 8);
      this.crystal.group.rotation.y += dt * (this.winActive ? 2.6 : 0.75);
      this.crystal.coreMat.color.lerp(this.crystal.targetColor, Math.min(1, dt * 8));
    }

    if (this.winActive) {
      this.winTime += dt;
      if (this.secondaryWavePending && this.winTime >= 0.18) {
        this.secondaryWavePending = false;
        const winTile = this.tiles.find((t) => t.isWinner);
        this._spawnConfetti(winTile?.rgb, this.streak, true);
      }
    }

    // Expanding floor shockwave
    if (this.shockwave) {
      this.shockwave.elapsed += dt;
      const t = Math.min(1, this.shockwave.elapsed / this.shockwave.duration);
      const scale = 1 + t * 5.2;
      this.shockwave.mesh.scale.setScalar(scale);
      this.shockwave.mat.opacity = 0.75 * (1 - t);
      if (t >= 1) {
        this._clearShockwave();
      }
    }

    const locked = this.winActive || this.outcome === 'loss';

    if (this.keyPressTimer > 0) {
      this.keyPressTimer = Math.max(0, this.keyPressTimer - dt);
      if (this.keyPressTimer === 0) {
        this.keyPressedTileId = null;
      }
    }

    this.tiles.forEach((t, idx) => {
      // Spring tile-entrance wave
      t.entranceElapsed += dt;
      if (t.entranceElapsed >= 0 && t.entranceScale < 0.999) {
        const force = (1 - t.entranceScale) * 210;
        t.entranceVel = (t.entranceVel + force * dt) * Math.max(0, 1 - 18 * dt);
        t.entranceScale = Math.max(0.01, Math.min(1.12, t.entranceScale + t.entranceVel * dt));
        t.group.scale.setScalar(t.entranceScale);
      } else if (t.entranceElapsed >= 0 && t.group.scale.x !== 1) {
        t.entranceScale = 1;
        t.group.scale.setScalar(1);
      }

      const isHovered = this.hoveredTileId === t.id && !t.eliminated && !locked;
      const isPressed =
        (this.pressedTileId === t.id || (this.keyPressTimer > 0 && this.keyPressedTileId === t.id)) &&
        !t.eliminated &&
        !locked;

      let targetY = t.baseY;
      if (isPressed) targetY = t.baseY - 0.16;
      else if (isHovered) targetY = t.baseY + 0.16;

      if (this.winActive && t.isWinner) {
        targetY = 0.42 + Math.sin(this.winTime * 4 + idx * 0.7) * 0.05;
      }

      t.group.position.y += (targetY - t.group.position.y) * Math.min(1, dt * (isPressed ? 28 : 14));

      // Horizontal shake on missed/loss tile before settling
      if (t.lossShake > 0.01) {
        t.lossShake = Math.max(0, t.lossShake - dt * 2.8);
        t.group.position.x = t.baseX + Math.sin(this.outcomeTime * 48) * t.lossShake * 0.14;
      } else if (t.group.position.x !== t.baseX) {
        t.group.position.x = t.baseX;
      }

      // 360-deg spin on winning tile
      if (t.targetWinSpin > t.winSpin) {
        t.winSpin += (t.targetWinSpin - t.winSpin) * Math.min(1, dt * 7);
        if (Math.abs(t.targetWinSpin - t.winSpin) < 0.01) {
          t.winSpin = t.targetWinSpin;
        }
      }
      t.group.rotation.y = t.winSpin;

      // 180-deg flip on miss
      t.currentFlip += (t.targetFlip - t.currentFlip) * Math.min(1, dt * 10);

      // Magnetic hover tilt, wave morph on win, or deflated droop on loss
      const goalTiltX = isHovered ? t.tiltX : t.droopTilt * 0.6;
      const goalTiltZ = isHovered
        ? t.tiltZ
        : this.winActive && !t.eliminated
          ? Math.sin(this.winTime * 3.5 + idx) * 0.05
          : t.droopTilt * (idx % 2 === 0 ? 1 : -1);

      t.group.rotation.x += (t.currentFlip + goalTiltX - t.group.rotation.x) * Math.min(1, dt * 12);
      t.group.rotation.z += (goalTiltZ - t.group.rotation.z) * Math.min(1, dt * 12);

      // Rim color highlight interpolation
      if (t.rimMat && t.rimTargetColor) {
        t.rimMat.color.lerp(t.rimTargetColor, Math.min(1, dt * 10));
      }
    });

    // Confetti physics (win only)
    this.confetti.forEach((p) => {
      p.vy -= 7.8 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += p.rx * dt;
      p.mesh.rotation.y += p.ry * dt;
      if (p.mesh.position.y < -0.3) {
        p.mesh.position.y = -0.3;
        p.vy *= -0.35;
        p.vx *= 0.7;
        p.vz *= 0.7;
      }
    });

    // Subtle downward ember droplets on loss
    for (let i = this.droplets.length - 1; i >= 0; i -= 1) {
      const d = this.droplets[i];
      d.age += dt;
      d.vy -= 3.6 * dt;
      d.mesh.position.x += d.vx * dt;
      d.mesh.position.y += d.vy * dt;
      d.mesh.position.z += d.vz * dt;
      d.mat.opacity = Math.max(0, 0.9 * (1 - d.age / d.maxAge));
      if (d.age >= d.maxAge || d.mesh.position.y < -0.35) {
        this.scene.remove(d.mesh);
        d.mat.dispose();
        const geo = d.geo;
        this.droplets.splice(i, 1);
        if (this.droplets.length === 0 && geo) {
          geo.dispose();
        }
      }
    }
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this._stopLoop();

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointermove', this._onPointerMove);
    dom.removeEventListener('pointerdown', this._onPointerDown);
    dom.removeEventListener('pointerup', this._onPointerUp);
    dom.removeEventListener('pointerleave', this._onPointerLeave);
    document.removeEventListener('visibilitychange', this._onVisibilityChange);

    if (this._resizeObserver) {
      this._resizeObserver.disconnect();
    } else if (this._onResize) {
      window.removeEventListener('resize', this._onResize);
    }
    this._intersectionObserver?.disconnect();

    this._clearTiles();
    this._clearEffects();

    this.scene.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });

    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
