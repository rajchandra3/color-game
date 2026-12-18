import * as THREE from 'three';
import { isWebGLAvailable } from './ColorStudioScene.js';
import { LANE_WIDTH, LOW_HURDLE_HEIGHT, PILLAR_HEIGHT, PLAYER_HALF_SIZE } from '../services/games/cubeRunner3DEngine.js';

export { isWebGLAvailable };

export function getRunnerThemeSpec(isDark = false) {
  if (isDark) {
    return {
      fogHex: 0x1e211e,
      bgHex: 0x1e211e,
      trackHex: 0x2b312c,
      dividerHex: 0x556456,
      playerHex: 0x5ec997,
      pillarHex: 0xe5901d,
      hurdleHex: 0xf05d62,
      prismHex: 0xfbbf24,
      ambientIntensity: 1.05,
      hemiSkyHex: 0xd4ebe0,
      hemiGroundHex: 0x2a312c,
      hemiIntensity: 0.55,
      keyIntensity: 1.45,
      obstacleEmissiveIntensity: 0.16,
      prismEmissiveIntensity: 0.32,
      fogNear: 34,
      fogFar: 88,
      shadowOpacity: 0.36,
    };
  }
  return {
    fogHex: 0xf3efe6,
    bgHex: 0xf3efe6,
    trackHex: 0xfbf9f5,
    dividerHex: 0xd4cbb8,
    playerHex: 0x2d6a4f,
    pillarHex: 0xc28840,
    hurdleHex: 0xc85a32,
    prismHex: 0xd97706,
    ambientIntensity: 0.78,
    hemiSkyHex: 0xfffaf0,
    hemiGroundHex: 0xe4ddd0,
    hemiIntensity: 0.35,
    keyIntensity: 1.15,
    obstacleEmissiveIntensity: 0,
    prismEmissiveIntensity: 0.08,
    fogNear: 32,
    fogFar: 86,
    shadowOpacity: 0.16,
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
      cameraY: 4.4,
      cameraZ: 7.2,
      lookAtY: 0.9,
      lookAtZ: -12,
    };
  }
  const t = Math.min(1, Math.max(0, (0.75 - safeAspect) / 0.28));
  return {
    fov: Math.round((48 + t * 18) * 10) / 10,
    cameraY: Math.round((4.4 + t * 0.75) * 100) / 100,
    cameraZ: Math.round((7.2 + t * 1.75) * 100) / 100,
    lookAtY: Math.round((0.9 - t * 0.55) * 100) / 100,
    lookAtZ: Math.round((-12 - t * 2.2) * 10) / 10,
  };
}

export class CubeRunner3DScene {
  constructor(container, { isDark = false } = {}) {
    this.container = container;
    this.isDark = Boolean(isDark);
    this.disposed = false;
    this._isOffscreen = false;
    this.rafId = null;
    this.lastTime = performance.now();
    this.latestState = null;

    this.obstacleMeshes = new Map();
    this.prismMeshes = new Map();
    this.particles = [];
    this.dashMeshes = [];

    const width = Math.max(container.clientWidth || 640, 280);
    const height = Math.max(container.clientHeight || 380, 240);
    this._camSpec = computePortraitCameraSpec(width / height);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(this._camSpec.fov, width / height, 0.1, 110);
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
    this.ambientLight = new THREE.AmbientLight(0xffffff, spec.ambientIntensity);
    this.scene.add(this.ambientLight);

    this.hemiLight = new THREE.HemisphereLight(
      spec.hemiSkyHex,
      spec.hemiGroundHex,
      spec.hemiIntensity
    );
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xffffff, spec.keyIntensity);
    this.keyLight.position.set(6, 14, 10);
    this.keyLight.castShadow = true;
    const shadowSize = typeof window !== 'undefined' && window.innerWidth < 768 ? 512 : 1024;
    this.keyLight.shadow.mapSize.width = shadowSize;
    this.keyLight.shadow.mapSize.height = shadowSize;
    this.keyLight.shadow.camera.near = 1;
    this.keyLight.shadow.camera.far = 52;
    this.keyLight.shadow.camera.left = -10;
    this.keyLight.shadow.camera.right = 10;
    this.keyLight.shadow.camera.top = 14;
    this.keyLight.shadow.camera.bottom = -14;
    this.scene.add(this.keyLight);
  }

  _setupEnvironment() {
    const spec = getRunnerThemeSpec(this.isDark);
    const trackGeo = new THREE.PlaneGeometry(LANE_WIDTH * 3.5, 110);
    this.trackMat = new THREE.MeshStandardMaterial({
      color: spec.trackHex,
      roughness: 0.88,
      metalness: 0.02,
    });
    this.trackMesh = new THREE.Mesh(trackGeo, this.trackMat);
    this.trackMesh.rotation.x = -Math.PI / 2;
    this.trackMesh.position.set(0, 0, -38);
    this.trackMesh.receiveShadow = true;
    this.scene.add(this.trackMesh);

    const dashGeo = new THREE.BoxGeometry(0.08, 0.02, 2.2);
    this.dashMat = new THREE.MeshBasicMaterial({ color: spec.dividerHex });
    for (const dividerX of [-LANE_WIDTH * 0.5, LANE_WIDTH * 0.5]) {
      for (let i = 0; i < 14; i += 1) {
        const dash = new THREE.Mesh(dashGeo, this.dashMat);
        dash.position.set(dividerX, 0.015, 4 - i * 6);
        this.scene.add(dash);
        this.dashMeshes.push({ mesh: dash, baseZ: 4 - i * 6 });
      }
    }

    this.pillarGeo = new THREE.BoxGeometry(1.3, PILLAR_HEIGHT, 1.3);
    this.hurdleGeo = new THREE.BoxGeometry(1.65, LOW_HURDLE_HEIGHT, 0.65);
    this.prismGeo = new THREE.OctahedronGeometry(0.38, 0);
    this.particleGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);

    this.pillarMat = new THREE.MeshStandardMaterial({
      color: spec.pillarHex,
      emissive: new THREE.Color(spec.pillarHex),
      emissiveIntensity: spec.obstacleEmissiveIntensity,
      roughness: 0.62,
      metalness: 0.08,
    });
    this.hurdleMat = new THREE.MeshStandardMaterial({
      color: spec.hurdleHex,
      emissive: new THREE.Color(spec.hurdleHex),
      emissiveIntensity: spec.obstacleEmissiveIntensity,
      roughness: 0.56,
      metalness: 0.08,
    });
    this.prismMat = new THREE.MeshStandardMaterial({
      color: spec.prismHex,
      emissive: new THREE.Color(spec.prismHex),
      emissiveIntensity: spec.prismEmissiveIntensity,
      roughness: 0.25,
      metalness: 0.45,
    });
  }

  _setupPlayer() {
    const spec = getRunnerThemeSpec(this.isDark);
    const size = PLAYER_HALF_SIZE * 2;
    const playerGeo = new THREE.BoxGeometry(size, size, size);
    this.playerMat = new THREE.MeshStandardMaterial({
      color: spec.playerHex,
      emissive: new THREE.Color(spec.playerHex),
      emissiveIntensity: spec.obstacleEmissiveIntensity * 0.8,
      roughness: 0.36,
      metalness: 0.12,
    });
    this.playerMesh = new THREE.Mesh(playerGeo, this.playerMat);
    this.playerMesh.castShadow = true;
    this.playerMesh.position.set(0, PLAYER_HALF_SIZE, 0);
    this.playerScaleY = 1;
    this.playerScaleXZ = 1;
    this.scene.add(this.playerMesh);

    const shadowGeo = new THREE.CircleGeometry(0.48, 20);
    this.shadowDiscMat = new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: spec.shadowOpacity,
      depthWrite: false,
    });
    this.shadowDisc = new THREE.Mesh(shadowGeo, this.shadowDiscMat);
    this.shadowDisc.rotation.x = -Math.PI / 2;
    this.shadowDisc.position.set(0, 0.02, 0);
    this.scene.add(this.shadowDisc);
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
    this.dashMat?.color.setHex(spec.dividerHex);
    if (this.playerMat) {
      this.playerMat.color.setHex(spec.playerHex);
      this.playerMat.emissive.setHex(spec.playerHex);
      this.playerMat.emissiveIntensity = spec.obstacleEmissiveIntensity * 0.8;
    }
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
    if (this.prismMat) {
      this.prismMat.color.setHex(spec.prismHex);
      this.prismMat.emissive.setHex(spec.prismHex);
      this.prismMat.emissiveIntensity = spec.prismEmissiveIntensity;
    }
    if (this.shadowDiscMat) {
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
        color: spec.prismHex,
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

    this.playerMesh.position.set(
      state.playerX,
      state.playerY + PLAYER_HALF_SIZE,
      0
    );
    this.playerMesh.rotation.z = state.leanAngle || 0;
    this.playerMesh.rotation.x = state.isGrounded ? 0 : -0.18;

    const shadowScale = Math.max(0.45, 1 - state.playerY * 0.22);
    this.shadowDisc.position.set(state.playerX, 0.02, 0);
    this.shadowDisc.scale.setScalar(shadowScale);
    if (this.shadowDiscMat) {
      const baseOp = getRunnerThemeSpec(this.isDark).shadowOpacity;
      this.shadowDiscMat.opacity = Math.max(0.06, baseOp * shadowScale);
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

    // Scroll lane dividers
    const dashOffset = (state.distance || 0) % 6;
    for (const d of this.dashMeshes) {
      let z = d.baseZ + dashOffset;
      if (z > 6) z -= 84;
      d.mesh.position.z = z;
    }

    // Sync obstacle meshes
    const activeObsIds = new Set();
    for (const obs of state.obstacles || []) {
      activeObsIds.add(obs.id);
      let mesh = this.obstacleMeshes.get(obs.id);
      if (!mesh) {
        mesh = new THREE.Mesh(
          obs.kind === 'hurdle' ? this.hurdleGeo : this.pillarGeo,
          obs.kind === 'hurdle' ? this.hurdleMat : this.pillarMat
        );
        mesh.castShadow = true;
        mesh.receiveShadow = true;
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

    // Sync prism collectible meshes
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
        // Smooth elastic squash/stretch recovery on player cube
        if (this.playerMesh) {
          const lerp = Math.min(1, dt * 14);
          this.playerScaleY += (1 - this.playerScaleY) * lerp;
          this.playerScaleXZ += (1 - this.playerScaleXZ) * lerp;
          this.playerMesh.scale.set(this.playerScaleXZ, this.playerScaleY, this.playerScaleXZ);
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
