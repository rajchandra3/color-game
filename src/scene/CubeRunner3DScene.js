import * as THREE from 'three';
import { isWebGLAvailable } from './ColorStudioScene.js';
import {
  LANE_WIDTH,
  LOW_HURDLE_HEIGHT,
  PILLAR_HEIGHT,
  PLAYER_HALF_SIZE,
} from '../services/games/cubeRunner3DEngine.js';

export { isWebGLAvailable };

export const PRISM_RUSH_PALETTE = Object.freeze({
  bgNavy: '#080F27',
  bgSecondary: '#111B38',
  cyan: '#00E5FF',
  turquoise: '#00D6B0',
  yellow: '#FFC928',
  orange: '#FF8A24',
  purple: '#986BFF',
  pink: '#FF75B5',
  textPrimary: '#F7F9FF',
  textSecondary: '#A8B3CE',
});

export function getRunnerThemeSpec(isDark = true) {
  if (isDark) {
    return {
      fogHex: 0x1e1648,
      bgHex: 0x080f27,
      trackHex: 0x0c1636,
      railHex: 0x00e5ff,
      dividerHex: 0x00e5ff,
      playerHex: 0x00e5ff,
      playerEmissiveHex: 0x00d6b0,
      playerEdgeHex: 0x9efaff,
      pillarHex: 0xff8a24,
      hurdleHex: 0xff6b1a,
      obstacleEdgeHex: 0xffcf87,
      prismHex: 0xffc928,
      cliffHex: 0x232156,
      treeTrunkHex: 0x23173d,
      treeCanopyHex: 0xff73b3,
      ambientIntensity: 0.95,
      hemiSkyHex: 0x986bff,
      hemiGroundHex: 0x0b1535,
      hemiIntensity: 0.72,
      keyIntensity: 1.48,
      playerEmissiveIntensity: 0.42,
      obstacleEmissiveIntensity: 0.34,
      prismEmissiveIntensity: 0.56,
      fogNear: 36,
      fogFar: 94,
      shadowOpacity: 0.44,
    };
  }
  return {
    fogHex: 0x251a54,
    bgHex: 0x0b1330,
    trackHex: 0x101c42,
    railHex: 0x00e5ff,
    dividerHex: 0x00e5ff,
    playerHex: 0x00e5ff,
    playerEmissiveHex: 0x00d6b0,
    playerEdgeHex: 0xb0fbff,
    pillarHex: 0xff8a24,
    hurdleHex: 0xff6b1a,
    obstacleEdgeHex: 0xffd596,
    prismHex: 0xffc928,
    cliffHex: 0x2a2763,
    treeTrunkHex: 0x281b45,
    treeCanopyHex: 0xff7eba,
    ambientIntensity: 1.02,
    hemiSkyHex: 0xa982ff,
    hemiGroundHex: 0x111b38,
    hemiIntensity: 0.76,
    keyIntensity: 1.52,
    playerEmissiveIntensity: 0.42,
    obstacleEmissiveIntensity: 0.34,
    prismEmissiveIntensity: 0.56,
    fogNear: 36,
    fogFar: 94,
    shadowOpacity: 0.4,
  };
}

export function computeCameraTilt(playerX = 0, lane = 0) {
  const x = Number(playerX) || 0;
  const targetX = (Number(lane) || 0) * LANE_WIDTH;
  const delta = targetX - x;
  return {
    cameraX: x * 0.42,
    rollZ: Math.max(-0.07, Math.min(0.07, -delta * 0.025)),
  };
}

export function computePortraitCameraSpec(aspect = 1) {
  const safeAspect = Number(aspect) > 0 ? Number(aspect) : 1;
  if (safeAspect >= 0.75) {
    return {
      fov: 48,
      cameraY: 4.3,
      cameraZ: 7.1,
      lookAtY: 1.05,
      lookAtZ: -14,
    };
  }
  const t = Math.min(1, Math.max(0, (0.75 - safeAspect) / 0.28));
  return {
    fov: Math.round((48 + t * 18) * 10) / 10,
    cameraY: Math.round((4.3 + t * 0.72) * 100) / 100,
    cameraZ: Math.round((7.1 + t * 1.72) * 100) / 100,
    lookAtY: Math.round((1.05 - t * 0.42) * 100) / 100,
    lookAtZ: Math.round((-14 - t * 2.4) * 10) / 10,
  };
}

function createSunsetBackdropTexture() {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  let ctx = null;
  try {
    ctx = canvas.getContext('2d');
  } catch {
    ctx = null;
  }
  if (!ctx) return null;

  const skyGrad = ctx.createLinearGradient(0, 0, 0, canvas.height);
  skyGrad.addColorStop(0.0, '#060B1E');
  skyGrad.addColorStop(0.24, '#161447');
  skyGrad.addColorStop(0.46, '#482078');
  skyGrad.addColorStop(0.62, '#9E3B8E');
  skyGrad.addColorStop(0.73, '#F27368');
  skyGrad.addColorStop(0.79, '#FFC654');
  skyGrad.addColorStop(1.0, '#1B1442');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Horizon sun glow positioned directly above the track vanishing point (world y ~= +3.8)
  const sunX = canvas.width * 0.5;
  const sunY = canvas.height * 0.74;
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 128);
  sunGlow.addColorStop(0, 'rgba(255, 246, 178, 0.98)');
  sunGlow.addColorStop(0.24, 'rgba(255, 204, 68, 0.84)');
  sunGlow.addColorStop(0.56, 'rgba(255, 114, 126, 0.38)');
  sunGlow.addColorStop(1, 'rgba(152, 107, 255, 0)');
  ctx.fillStyle = sunGlow;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Crisp glowing horizon sun disc
  ctx.beginPath();
  ctx.arc(sunX, sunY, 28, 0, Math.PI * 2);
  ctx.fillStyle = '#FFE98A';
  ctx.fill();

  // Subtle stars in the upper midnight sky
  const stars = [
    [28, 34, 1.3],
    [74, 62, 1.0],
    [132, 26, 1.4],
    [194, 48, 1.2],
    [228, 86, 1.0],
    [48, 112, 1.1],
    [168, 96, 1.3],
    [108, 74, 0.9],
  ];
  ctx.fillStyle = 'rgba(247, 249, 255, 0.78)';
  for (const [sx, sy, sr] of stars) {
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export class CubeRunner3DScene {
  constructor(container, { isDark = true } = {}) {
    this.container = container;
    this.isDark = Boolean(isDark);
    this.disposed = false;
    this._isOffscreen = false;
    this._isPaused = false;
    this.rafId = null;
    this.lastTime = performance.now();
    this.elapsed = 0;
    this.latestState = null;

    this.obstacleMeshes = new Map();
    this.prismMeshes = new Map();
    this.particles = [];
    this.dashMeshes = [];
    this.sceneryProps = [];

    const width = Math.max(container.clientWidth || 640, 280);
    const height = Math.max(container.clientHeight || 380, 240);
    this._camSpec = computePortraitCameraSpec(width / height);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(this._camSpec.fov, width / height, 0.1, 130);
    this.camera.position.set(0, this._camSpec.cameraY, this._camSpec.cameraZ);
    this.camera.lookAt(0, this._camSpec.lookAtY, this._camSpec.lookAtZ);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.setAttribute('data-testid', 'cube-runner-webgl-canvas');
    container.appendChild(this.renderer.domElement);

    this._setupLighting();
    this._setupEnvironment();
    this._setupPlayer();
    this._applyTheme(this.isDark);
    this._bindObservers();
    this._startLoop();
  }

  _setupLighting() {
    const spec = getRunnerThemeSpec(this.isDark);
    this.ambientLight = new THREE.AmbientLight(0xd9e2ff, spec.ambientIntensity);
    this.scene.add(this.ambientLight);

    this.hemiLight = new THREE.HemisphereLight(
      spec.hemiSkyHex,
      spec.hemiGroundHex,
      spec.hemiIntensity
    );
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xffe5b8, spec.keyIntensity);
    this.keyLight.position.set(4, 14, -18);
    this.keyLight.castShadow = true;
    const shadowSize = typeof window !== 'undefined' && window.innerWidth < 768 ? 512 : 1024;
    this.keyLight.shadow.mapSize.width = shadowSize;
    this.keyLight.shadow.mapSize.height = shadowSize;
    this.keyLight.shadow.camera.near = 1;
    this.keyLight.shadow.camera.far = 56;
    this.keyLight.shadow.camera.left = -10;
    this.keyLight.shadow.camera.right = 10;
    this.keyLight.shadow.camera.top = 14;
    this.keyLight.shadow.camera.bottom = -14;
    this.scene.add(this.keyLight);

    // Subtle cool cyan fill from camera side so player cube faces stay readable
    this.rimLight = new THREE.DirectionalLight(0x00e5ff, 0.52);
    this.rimLight.position.set(-5, 6, 10);
    this.scene.add(this.rimLight);
  }

  _setupEnvironment() {
    const spec = getRunnerThemeSpec(this.isDark);

    // Horizon sunset sky backdrop plane (immune to fog so horizon glows richly)
    this.skyTexture = createSunsetBackdropTexture();
    const skyGeo = new THREE.PlaneGeometry(190, 96);
    const skyMat = new THREE.MeshBasicMaterial({
      color: this.skyTexture ? 0xffffff : 0x2b195c,
      map: this.skyTexture || null,
      fog: false,
      depthWrite: false,
    });
    this.skyMesh = new THREE.Mesh(skyGeo, skyMat);
    this.skyMesh.position.set(0, 26, -96);
    this.scene.add(this.skyMesh);

    // Outer ground valley floor flanking the raised neon track
    const valleyGeo = new THREE.PlaneGeometry(140, 130);
    this.valleyMat = new THREE.MeshStandardMaterial({
      color: 0x0a102a,
      roughness: 0.92,
      metalness: 0.05,
    });
    const valleyMesh = new THREE.Mesh(valleyGeo, this.valleyMat);
    valleyMesh.rotation.x = -Math.PI / 2;
    valleyMesh.position.set(0, -0.18, -44);
    this.scene.add(valleyMesh);

    // Sleek futuristic dark navy 3-lane track
    const trackWidth = LANE_WIDTH * 3.24;
    const trackGeo = new THREE.PlaneGeometry(trackWidth, 120);
    this.trackMat = new THREE.MeshStandardMaterial({
      color: spec.trackHex,
      roughness: 0.38,
      metalness: 0.32,
    });
    this.trackMesh = new THREE.Mesh(trackGeo, this.trackMat);
    this.trackMesh.rotation.x = -Math.PI / 2;
    this.trackMesh.position.set(0, 0, -42);
    this.trackMesh.receiveShadow = true;
    this.scene.add(this.trackMesh);

    // Continuous glowing cyan outer curb rails + soft under-glow strips
    const railX = trackWidth * 0.5 + 0.08;
    const railGeo = new THREE.BoxGeometry(0.14, 0.16, 120);
    this.railMat = new THREE.MeshBasicMaterial({ color: spec.railHex });
    const glowStripGeo = new THREE.PlaneGeometry(0.45, 120);
    this.railGlowMat = new THREE.MeshBasicMaterial({
      color: spec.railHex,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    });

    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(railGeo, this.railMat);
      rail.position.set(side * railX, 0.08, -42);
      this.scene.add(rail);

      const strip = new THREE.Mesh(glowStripGeo, this.railGlowMat);
      strip.rotation.x = -Math.PI / 2;
      strip.position.set(side * (railX - 0.2), 0.012, -42);
      this.scene.add(strip);
    }

    // Glowing cyan lane divider dashes
    const dashGeo = new THREE.BoxGeometry(0.09, 0.025, 2.35);
    this.dashMat = new THREE.MeshBasicMaterial({ color: spec.dividerHex });
    for (const dividerX of [-LANE_WIDTH * 0.5, LANE_WIDTH * 0.5]) {
      for (let i = 0; i < 15; i += 1) {
        const baseZ = 5 - i * 6;
        const dash = new THREE.Mesh(dashGeo, this.dashMat);
        dash.position.set(dividerX, 0.018, baseZ);
        this.scene.add(dash);
        this.dashMeshes.push({ mesh: dash, baseZ });
      }
    }

    // Pooled low-poly twilight cliffs & stylized sakura-pink trees along outer banks
    this.cliffMat = new THREE.MeshStandardMaterial({
      color: spec.cliffHex,
      roughness: 0.82,
      metalness: 0.08,
      flatShading: true,
    });
    this.treeTrunkMat = new THREE.MeshStandardMaterial({
      color: spec.treeTrunkHex,
      roughness: 0.85,
      flatShading: true,
    });
    this.treeCanopyMat = new THREE.MeshStandardMaterial({
      color: spec.treeCanopyHex,
      emissive: new THREE.Color(0xb82973),
      emissiveIntensity: 0.26,
      roughness: 0.55,
      flatShading: true,
    });

    const cliffTallGeo = new THREE.ConeGeometry(2.7, 6.4, 5);
    const cliffWideGeo = new THREE.BoxGeometry(3.4, 4.2, 3.8);
    const trunkGeo = new THREE.CylinderGeometry(0.14, 0.24, 1.8, 5);
    const canopyMainGeo = new THREE.DodecahedronGeometry(1.15, 0);
    const canopySideGeo = new THREE.DodecahedronGeometry(0.78, 0);

    const loopSpan = 84;
    for (let i = 0; i < 7; i += 1) {
      const baseZ = 2 - i * 12;
      for (const side of [-1, 1]) {
        const group = new THREE.Group();
        const isTall = (i + (side > 0 ? 1 : 0)) % 2 === 0;
        const cliff = new THREE.Mesh(isTall ? cliffTallGeo : cliffWideGeo, this.cliffMat);
        cliff.position.set(side * (8.4 + (i % 3) * 1.3), isTall ? 2.9 : 1.9, 0);
        cliff.rotation.y = (i * 0.9 + side * 0.5);
        group.add(cliff);

        // Place stylized pink crystal blossom trees on alternating banks
        if ((i + (side > 0 ? 0 : 1)) % 2 === 0) {
          const tree = new THREE.Group();
          const trunk = new THREE.Mesh(trunkGeo, this.treeTrunkMat);
          trunk.position.y = 0.85;
          tree.add(trunk);

          const crownCenter = new THREE.Mesh(canopyMainGeo, this.treeCanopyMat);
          crownCenter.position.set(0, 2.05, 0);
          tree.add(crownCenter);

          const crownLeft = new THREE.Mesh(canopySideGeo, this.treeCanopyMat);
          crownLeft.position.set(-0.72, 1.75, 0.24);
          tree.add(crownLeft);

          const crownRight = new THREE.Mesh(canopySideGeo, this.treeCanopyMat);
          crownRight.position.set(0.68, 1.82, -0.2);
          tree.add(crownRight);

          tree.position.set(side * 5.85, -0.1, 2.4);
          group.add(tree);
        }

        group.position.z = baseZ;
        this.scene.add(group);
        this.sceneryProps.push({ group, baseZ, loopSpan });
      }
    }

    // Obstacle & collectible shared geometries and neon edge materials
    this.pillarGeo = new THREE.BoxGeometry(1.3, PILLAR_HEIGHT, 1.3);
    this.pillarEdgesGeo = new THREE.EdgesGeometry(this.pillarGeo);
    this.hurdleGeo = new THREE.BoxGeometry(1.65, LOW_HURDLE_HEIGHT, 0.65);
    this.hurdleEdgesGeo = new THREE.EdgesGeometry(this.hurdleGeo);
    this.prismGeo = new THREE.OctahedronGeometry(0.42, 0);
    this.particleGeo = new THREE.OctahedronGeometry(0.12, 0);

    this.pillarMat = new THREE.MeshStandardMaterial({
      color: spec.pillarHex,
      emissive: new THREE.Color(spec.pillarHex),
      emissiveIntensity: spec.obstacleEmissiveIntensity,
      roughness: 0.35,
      metalness: 0.14,
    });
    this.hurdleMat = new THREE.MeshStandardMaterial({
      color: spec.hurdleHex,
      emissive: new THREE.Color(spec.hurdleHex),
      emissiveIntensity: spec.obstacleEmissiveIntensity,
      roughness: 0.34,
      metalness: 0.14,
    });
    this.obstacleEdgeMat = new THREE.LineBasicMaterial({
      color: spec.obstacleEdgeHex,
      transparent: true,
      opacity: 0.78,
    });
    this.prismMat = new THREE.MeshStandardMaterial({
      color: spec.prismHex,
      emissive: new THREE.Color(0xffb300),
      emissiveIntensity: spec.prismEmissiveIntensity,
      roughness: 0.18,
      metalness: 0.32,
    });
  }

  _setupPlayer() {
    const spec = getRunnerThemeSpec(this.isDark);
    const size = PLAYER_HALF_SIZE * 2;
    const playerGeo = new THREE.BoxGeometry(size, size, size);
    this.playerMat = new THREE.MeshStandardMaterial({
      color: spec.playerHex,
      emissive: new THREE.Color(spec.playerEmissiveHex),
      emissiveIntensity: spec.playerEmissiveIntensity,
      roughness: 0.22,
      metalness: 0.18,
    });
    this.playerMesh = new THREE.Mesh(playerGeo, this.playerMat);
    this.playerMesh.castShadow = false;
    this.playerMesh.position.set(0, PLAYER_HALF_SIZE, 0);

    const playerEdgesGeo = new THREE.EdgesGeometry(playerGeo);
    this.playerEdgeMat = new THREE.LineBasicMaterial({
      color: spec.playerEdgeHex,
      transparent: true,
      opacity: 0.95,
    });
    const playerEdgeLines = new THREE.LineSegments(playerEdgesGeo, this.playerEdgeMat);
    this.playerMesh.add(playerEdgeLines);

    this.playerScaleY = 1;
    this.playerScaleXZ = 1;
    this.scene.add(this.playerMesh);

    // Dual-layer glowing cyan neon ground halo beneath the player cube
    const shadowGeo = new THREE.CircleGeometry(0.76, 28);
    this.shadowDiscMat = new THREE.MeshBasicMaterial({
      color: spec.playerHex,
      transparent: true,
      opacity: spec.shadowOpacity,
      depthWrite: false,
    });
    this.shadowDisc = new THREE.Mesh(shadowGeo, this.shadowDiscMat);
    this.shadowDisc.rotation.x = -Math.PI / 2;
    this.shadowDisc.position.set(0, 0.022, 0);
    this.scene.add(this.shadowDisc);

    // Intro showcase props (visible only while status === 'INTRO' so Screen 1 frames a rich 3D scene)
    this.introShowcaseGroup = new THREE.Group();
    const introLeftObs = new THREE.Mesh(this.hurdleGeo, this.hurdleMat);
    introLeftObs.add(new THREE.LineSegments(this.hurdleEdgesGeo, this.obstacleEdgeMat));
    introLeftObs.position.set(-LANE_WIDTH, LOW_HURDLE_HEIGHT / 2, -9.5);
    this.introShowcaseGroup.add(introLeftObs);

    const introRightObs = new THREE.Mesh(this.hurdleGeo, this.hurdleMat);
    introRightObs.add(new THREE.LineSegments(this.hurdleEdgesGeo, this.obstacleEdgeMat));
    introRightObs.position.set(LANE_WIDTH, LOW_HURDLE_HEIGHT / 2, -11.5);
    this.introShowcaseGroup.add(introRightObs);

    const introPrismNear = new THREE.Mesh(this.prismGeo, this.prismMat);
    introPrismNear.position.set(-LANE_WIDTH * 0.48, 0.72, -6.2);
    this.introShowcaseGroup.add(introPrismNear);

    const introPrismMid = new THREE.Mesh(this.prismGeo, this.prismMat);
    introPrismMid.position.set(0, 0.74, -13.5);
    this.introShowcaseGroup.add(introPrismMid);

    this.introShowcaseGroup.visible = false;
    this.scene.add(this.introShowcaseGroup);
  }

  setPaused(paused) {
    this._isPaused = Boolean(paused);
  }

  setTheme(isDark) {
    this.isDark = Boolean(isDark);
    this._applyTheme(this.isDark);
  }

  _applyTheme(isDark) {
    const spec = getRunnerThemeSpec(isDark);
    this.scene.background = new THREE.Color(spec.bgHex);
    this.scene.fog = new THREE.Fog(spec.fogHex, spec.fogNear, spec.fogFar);
    if (this.ambientLight) {
      this.ambientLight.intensity = spec.ambientIntensity;
    }
    if (this.hemiLight) {
      this.hemiLight.color.setHex(spec.hemiSkyHex);
      this.hemiLight.groundColor.setHex(spec.hemiGroundHex);
      this.hemiLight.intensity = spec.hemiIntensity;
    }
    if (this.keyLight) {
      this.keyLight.intensity = spec.keyIntensity;
    }
    this.trackMat?.color.setHex(spec.trackHex);
    this.railMat?.color.setHex(spec.railHex);
    this.railGlowMat?.color.setHex(spec.railHex);
    this.dashMat?.color.setHex(spec.dividerHex);
    this.cliffMat?.color.setHex(spec.cliffHex);
    this.treeTrunkMat?.color.setHex(spec.treeTrunkHex);
    this.treeCanopyMat?.color.setHex(spec.treeCanopyHex);
    if (this.playerMat) {
      this.playerMat.color.setHex(spec.playerHex);
      this.playerMat.emissive.setHex(spec.playerEmissiveHex);
      this.playerMat.emissiveIntensity = spec.playerEmissiveIntensity;
    }
    this.playerEdgeMat?.color.setHex(spec.playerEdgeHex);
    if (this.pillarMat) {
      this.pillarMat.color.setHex(spec.pillarHex);
      this.pillarMat.emissive.setHex(spec.pillarHex);
      this.pillarMat.emissiveIntensity = spec.obstacleEmissiveIntensity;
    }
    if (this.hurdleMat) {
      this.hurdleMat.color.setHex(spec.hurdleHex);
      this.hurdleMat.emissive.setHex(spec.hurdleHex);
      this.hurdleMat.emissiveIntensity = spec.obstacleEmissiveIntensity;
    }
    this.obstacleEdgeMat?.color.setHex(spec.obstacleEdgeHex);
    if (this.prismMat) {
      this.prismMat.color.setHex(spec.prismHex);
      this.prismMat.emissiveIntensity = spec.prismEmissiveIntensity;
    }
    if (this.shadowDiscMat) {
      this.shadowDiscMat.color.setHex(spec.playerHex);
      this.shadowDiscMat.opacity = spec.shadowOpacity;
    }
  }

  triggerJumpStretch() {
    this.playerScaleY = 1.24;
    this.playerScaleXZ = 0.88;
  }

  triggerLandingSquash() {
    this.playerScaleY = 0.82;
    this.playerScaleXZ = 1.14;
  }

  triggerPickupBurst(x, y, z) {
    const spec = getRunnerThemeSpec(this.isDark);
    for (let i = 0; i < 10; i += 1) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? spec.prismHex : spec.playerHex,
        transparent: true,
        opacity: 1,
      });
      const mesh = new THREE.Mesh(this.particleGeo, mat);
      mesh.position.set(x, y, z);
      const angle = (Math.PI * 2 * i) / 10;
      const speed = 2.6 + (i % 3) * 0.9;
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        mat,
        vx: Math.cos(angle) * speed,
        vy: 2.2 + (i % 2) * 1.4,
        vz: Math.sin(angle) * speed,
        age: 0,
        maxAge: 0.45,
      });
    }
  }

  syncState(state) {
    if (!state || this.disposed) return;
    this.latestState = state;

    const isIntro = state.status === 'INTRO' || state.status === 'ready';
    const playerVisualZ = isIntro ? -3.4 : 0;
    if (this.introShowcaseGroup) {
      this.introShowcaseGroup.visible = isIntro;
    }

    this.playerMesh.position.set(
      state.playerX,
      state.playerY + PLAYER_HALF_SIZE,
      playerVisualZ
    );
    this.playerMesh.rotation.z = state.leanAngle || 0;
    this.playerMesh.rotation.x = state.isGrounded ? 0 : -0.18;

    const shadowScale = Math.max(0.45, 1 - state.playerY * 0.22);
    this.shadowDisc.position.set(state.playerX, 0.022, playerVisualZ);
    this.shadowDisc.scale.setScalar(shadowScale);
    if (this.shadowDiscMat) {
      const baseOp = getRunnerThemeSpec(this.isDark).shadowOpacity;
      this.shadowDiscMat.opacity = Math.max(0.08, baseOp * shadowScale);
    }

    const camTilt = computeCameraTilt(state.playerX, state.lane);
    const camSpec = this._camSpec || computePortraitCameraSpec(this.camera.aspect);
    const speedRatio = Math.min(1, Math.max(0, ((state.speed || 14) - 14) / 22));
    const targetFov = camSpec.fov + speedRatio * 5.5;
    if (Math.abs(targetFov - this.camera.fov) > 0.08) {
      this.camera.fov += (targetFov - this.camera.fov) * 0.14;
      this.camera.updateProjectionMatrix();
    }
    this.camera.position.set(camTilt.cameraX, camSpec.cameraY, camSpec.cameraZ);
    this.camera.lookAt(camTilt.cameraX * 0.5, camSpec.lookAtY, camSpec.lookAtZ);
    this.camera.rotation.z = camTilt.rollZ;

    // Scroll glowing cyan lane dividers
    const dist = state.distance || 0;
    const dashOffset = dist % 6;
    for (const d of this.dashMeshes) {
      let z = d.baseZ + dashOffset;
      if (z > 6) z -= 90;
      d.mesh.position.z = z;
    }

    // Scroll outer low-poly cliffs and pink crystal trees
    for (const prop of this.sceneryProps) {
      const offset = dist % prop.loopSpan;
      let z = prop.baseZ + offset;
      if (z > 10) z -= prop.loopSpan;
      prop.group.position.z = z;
    }

    // Sync glowing orange obstacle meshes with bright edge trim
    const activeObsIds = new Set();
    for (const obs of state.obstacles || []) {
      activeObsIds.add(obs.id);
      let mesh = this.obstacleMeshes.get(obs.id);
      if (!mesh) {
        const isHurdle = obs.kind === 'hurdle';
        mesh = new THREE.Mesh(
          isHurdle ? this.hurdleGeo : this.pillarGeo,
          isHurdle ? this.hurdleMat : this.pillarMat
        );
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        const edgeLines = new THREE.LineSegments(
          isHurdle ? this.hurdleEdgesGeo : this.pillarEdgesGeo,
          this.obstacleEdgeMat
        );
        mesh.add(edgeLines);
        this.scene.add(mesh);
        this.obstacleMeshes.set(obs.id, mesh);
      }
      mesh.position.set(obs.lane * LANE_WIDTH, obs.height / 2, obs.z);
    }
    for (const [id, mesh] of this.obstacleMeshes.entries()) {
      if (!activeObsIds.has(id)) {
        this.scene.remove(mesh);
        this.obstacleMeshes.delete(id);
      }
    }

    // Sync radiant golden prism collectibles
    const activePrismIds = new Set();
    for (const item of state.collectibles || []) {
      activePrismIds.add(item.id);
      let mesh = this.prismMeshes.get(item.id);
      if (!mesh) {
        mesh = new THREE.Mesh(this.prismGeo, this.prismMat);
        mesh.castShadow = true;
        this.scene.add(mesh);
        this.prismMeshes.set(item.id, mesh);
      }
      mesh.position.set(item.lane * LANE_WIDTH, item.y, item.z);
    }
    for (const [id, mesh] of this.prismMeshes.entries()) {
      if (!activePrismIds.has(id)) {
        this.scene.remove(mesh);
        this.prismMeshes.delete(id);
      }
    }
  }

  _bindObservers() {
    this._onResize = () => {
      if (!this.container || this.disposed) return;
      const w = Math.max(this.container.clientWidth || 640, 280);
      const h = Math.max(this.container.clientHeight || 380, 240);
      const aspect = w / h;
      this._camSpec = computePortraitCameraSpec(aspect);
      this.camera.fov = this._camSpec.fov;
      this.camera.aspect = aspect;
      this.camera.updateProjectionMatrix();
      if (!this.latestState) {
        this.camera.position.set(0, this._camSpec.cameraY, this._camSpec.cameraZ);
        this.camera.lookAt(0, this._camSpec.lookAtY, this._camSpec.lookAtZ);
      }
      this.renderer.setSize(w, h);
    };

    if (typeof ResizeObserver === 'function') {
      this._resizeObserver = new ResizeObserver(this._onResize);
      this._resizeObserver.observe(this.container);
    } else {
      window.addEventListener('resize', this._onResize);
    }

    if (typeof IntersectionObserver === 'function') {
      this._intersectionObserver = new IntersectionObserver((entries) => {
        const visible = entries.some((e) => e.isIntersecting);
        this._isOffscreen = !visible;
      });
      this._intersectionObserver.observe(this.container);
    }
  }

  _startLoop() {
    const tick = (now) => {
      if (this.disposed) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;

      if (!this._isOffscreen) {
        if (!this._isPaused) {
          this.elapsed += dt;
          if (this.playerMesh) {
            const lerp = Math.min(1, dt * 14);
            this.playerScaleY += (1 - this.playerScaleY) * lerp;
            this.playerScaleXZ += (1 - this.playerScaleXZ) * lerp;
            this.playerMesh.scale.set(
              this.playerScaleXZ,
              this.playerScaleY,
              this.playerScaleXZ
            );
          }
          for (const mesh of this.prismMeshes.values()) {
            mesh.rotation.y += dt * 2.8;
          }
          for (let i = this.particles.length - 1; i >= 0; i -= 1) {
            const p = this.particles[i];
            p.age += dt;
            p.vy -= 9.5 * dt;
            p.mesh.position.x += p.vx * dt;
            p.mesh.position.y += p.vy * dt;
            p.mesh.position.z += p.vz * dt;
            p.mat.opacity = Math.max(0, 1 - p.age / p.maxAge);
            if (p.age >= p.maxAge) {
              this.scene.remove(p.mesh);
              p.mat.dispose();
              this.particles.splice(i, 1);
            }
          }
        }
        this.renderer.render(this.scene, this.camera);
      }

      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    this._resizeObserver?.disconnect();
    if (!this._resizeObserver && this._onResize) {
      window.removeEventListener('resize', this._onResize);
    }
    this._intersectionObserver?.disconnect();

    this.skyTexture?.dispose();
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
    const dom = this.renderer.domElement;
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
