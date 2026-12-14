import * as THREE from 'three';
import { isWebGLAvailable } from './ColorStudioScene.js';

export { isWebGLAvailable };

export const STACK_SCENE_PALETTE = Object.freeze({
  lightBg: 0xf3efe6,
  darkBg: 0x1e211e,
  pedestalLight: 0xe4ddd0,
  pedestalDark: 0x2d332d,
  rippleLight: 0x2d6a4f,
  rippleDark: 0x52b788,
});

export function getStackSceneThemeColors(isDark = false) {
  return {
    bgHex: isDark ? STACK_SCENE_PALETTE.darkBg : STACK_SCENE_PALETTE.lightBg,
    pedestalHex: isDark ? STACK_SCENE_PALETTE.pedestalDark : STACK_SCENE_PALETTE.pedestalLight,
    rippleHex: isDark ? STACK_SCENE_PALETTE.rippleDark : STACK_SCENE_PALETTE.rippleLight,
    floorOpacity: isDark ? 0.36 : 0.14,
  };
}

export function getShadowMapSize(viewportWidth = 1024) {
  return Number(viewportWidth) < 768 ? 512 : 1024;
}

export function computeTowerCameraFraming(aspect = 1, baseFov = 34) {
  const safeAspect = Math.max(0.38, Number(aspect) || 1);
  const safeBaseFov = Math.max(20, Number(baseFov) || 34);
  if (safeAspect >= 1.25) {
    const halfTan = safeAspect * Math.tan((safeBaseFov * Math.PI) / 360);
    return {
      fov: safeBaseFov,
      distanceScale: 1,
      halfWidthAtTarget: Number((9.87 * halfTan).toFixed(2)),
    };
  }

  const rawFov = (2 * Math.atan(0.32 / safeAspect) * 180) / Math.PI;
  const fov = Math.min(54, Math.max(safeBaseFov, rawFov));
  const halfTan = safeAspect * Math.tan((fov * Math.PI) / 360);
  const distanceScale = Math.min(2.1, Math.max(1, 0.46 / Math.max(halfTan, 0.12)));

  return {
    fov: Number(fov.toFixed(2)),
    distanceScale: Number(distanceScale.toFixed(3)),
    halfWidthAtTarget: Number((9.87 * halfTan * distanceScale).toFixed(2)),
  };
}

export function computeTowerCameraTarget(floor = 0, slabHeight = 0.42, distanceScale = 1) {
  const safeFloor = Math.max(0, Number(floor) || 0);
  const safeH = Math.max(0.1, Number(slabHeight) || 0.42);
  const safeScale = Math.max(1, Number(distanceScale) || 1);
  const targetY = Math.max(0.6, safeFloor * safeH + 0.45);
  return {
    targetY,
    cameraPos: {
      x: 6.1 * safeScale,
      y: targetY + 4.8 * safeScale,
      z: 6.1 * safeScale,
    },
  };
}

export class StackTower3DScene {
  constructor(container, { isDark = false, renderer = null } = {}) {
    this.container = container;
    this.isDark = Boolean(isDark);
    this.disposed = false;
    this._isOffscreen = false;
    this.rafId = null;
    this.lastTime = typeof performance !== 'undefined' ? performance.now() : Date.now();

    this.placedMeshes = [];
    this.fallingDebris = [];
    this.seenDebrisIds = new Set();
    this.ripples = [];
    this.activeMesh = null;
    this.targetCameraY = 0.6;
    this.currentCameraTargetY = 0.6;
    this.lastFloor = -1;

    const width = Math.max(container?.clientWidth || 560, 280);
    const height = Math.max(container?.clientHeight || 380, 240);
    const framing = computeTowerCameraFraming(width / height, 34);
    this.distanceScale = framing.distanceScale;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(framing.fov, width / height, 0.1, 140);
    const camInit = computeTowerCameraTarget(0, 0.42, this.distanceScale);
    this.camera.position.set(camInit.cameraPos.x, camInit.cameraPos.y, camInit.cameraPos.z);
    this.camera.lookAt(0, camInit.targetY, 0);

    this.renderer =
      renderer ||
      new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const dom = this.renderer.domElement;
    dom.style.display = 'block';
    dom.style.width = '100%';
    dom.style.height = '100%';
    dom.setAttribute('data-testid', 'stack-webgl-canvas');
    container.appendChild(dom);

    this._setupStage();
    this.setTheme(this.isDark);
    this._bindEvents();
    this._startLoop();
  }

  _setupStage() {
    this.ambientLight = new THREE.AmbientLight(0xffffff, 0.85);
    this.scene.add(this.ambientLight);

    this.keyLight = new THREE.DirectionalLight(0xfffaf0, 1.05);
    this.keyLight.position.set(6, 14, 8);
    this.keyLight.castShadow = true;
    const shadowSize = getShadowMapSize(typeof window !== 'undefined' ? window.innerWidth : 1024);
    this.keyLight.shadow.mapSize.width = shadowSize;
    this.keyLight.shadow.mapSize.height = shadowSize;
    this.keyLight.shadow.camera.near = 1;
    this.keyLight.shadow.camera.far = 45;
    this.keyLight.shadow.camera.left = -6;
    this.keyLight.shadow.camera.right = 6;
    this.keyLight.shadow.camera.top = 8;
    this.keyLight.shadow.camera.bottom = -6;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    this.rimLight = new THREE.DirectionalLight(0xf3efe6, 0.35);
    this.rimLight.position.set(-6, 5, -5);
    this.scene.add(this.rimLight);

    const floorGeo = new THREE.PlaneGeometry(40, 40);
    this.floorMat = new THREE.ShadowMaterial({ color: 0x000000, opacity: 0.14 });
    this.floorMesh = new THREE.Mesh(floorGeo, this.floorMat);
    this.floorMesh.rotation.x = -Math.PI / 2;
    this.floorMesh.position.y = -0.25;
    this.floorMesh.receiveShadow = true;
    this.scene.add(this.floorMesh);

    const pedGeo = new THREE.BoxGeometry(3.4, 0.45, 3.4);
    this.pedestalMat = new THREE.MeshStandardMaterial({
      color: STACK_SCENE_PALETTE.pedestalLight,
      roughness: 0.85,
      metalness: 0.04,
    });
    this.pedestalMesh = new THREE.Mesh(pedGeo, this.pedestalMat);
    this.pedestalMesh.position.set(0, -0.44, 0);
    this.pedestalMesh.receiveShadow = true;
    this.scene.add(this.pedestalMesh);

    this.towerGroup = new THREE.Group();
    this.scene.add(this.towerGroup);
  }

  setTheme(isDark) {
    this.isDark = Boolean(isDark);
    const colors = getStackSceneThemeColors(this.isDark);
    const fogScale = this.distanceScale || 1;
    if (this.scene) {
      this.scene.background = new THREE.Color(colors.bgHex);
      this.scene.fog = new THREE.Fog(colors.bgHex, 14 * fogScale, 36 * fogScale);
    }
    if (this.floorMat) {
      this.floorMat.opacity = colors.floorOpacity;
    }
    if (this.pedestalMat) {
      this.pedestalMat.color.setHex(colors.pedestalHex);
    }
  }

  _clearGroup(group) {
    if (!group) return;
    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
      if (child.geometry) child.geometry.dispose();
      if (child.material) {
        if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
        else child.material.dispose();
      }
    }
  }

  _spawnPerfectRipple(slab) {
    const colors = getStackSceneThemeColors(this.isDark);
    const radius = Math.max(slab.width, slab.depth) * 0.65;
    const geo = new THREE.RingGeometry(radius * 0.85, radius, 32);
    const mat = new THREE.MeshBasicMaterial({
      color: colors.rippleHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(slab.x, slab.floor * slab.height + slab.height * 0.52, slab.z);
    this.scene.add(mesh);
    this.ripples.push({ mesh, geo, mat, age: 0, maxAge: 0.55 });
  }

  _spawnFallingDebris(chunk) {
    if (!chunk || this.seenDebrisIds.has(chunk.id)) return;
    this.seenDebrisIds.add(chunk.id);
    const geo = new THREE.BoxGeometry(chunk.width, chunk.height, chunk.depth);
    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(chunk.colorHex),
      roughness: 0.72,
      metalness: 0.05,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(chunk.x, chunk.y, chunk.z);
    mesh.castShadow = true;
    this.scene.add(mesh);
    this.fallingDebris.push({
      mesh,
      geo,
      mat,
      vx: chunk.vx || 0,
      vy: 0.4,
      vz: chunk.vz || 0,
      rx: chunk.axis === 'z' ? (chunk.vz >= 0 ? 2.8 : -2.8) : 0.4,
      rz: chunk.axis === 'x' ? (chunk.vx >= 0 ? -2.8 : 2.8) : 0.4,
      age: 0,
    });
  }

  syncState(stackState) {
    if (this.disposed || !stackState) return;

    this._clearGroup(this.towerGroup);
    this.placedMeshes = [];

    for (const slab of stackState.stack || []) {
      const geo = new THREE.BoxGeometry(slab.width, slab.height, slab.depth);
      const mat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(slab.colorHex),
        roughness: 0.72,
        metalness: 0.05,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(slab.x, slab.floor * slab.height, slab.z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.towerGroup.add(mesh);
      this.placedMeshes.push(mesh);
    }

    if (this.activeMesh) {
      this.scene.remove(this.activeMesh);
      this.activeMesh.geometry?.dispose();
      this.activeMesh.material?.dispose();
      this.activeMesh = null;
    }

    if (stackState.current && !stackState.gameOver) {
      const c = stackState.current;
      const geo = new THREE.BoxGeometry(c.width, c.height, c.depth);
      const mat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(c.colorHex),
        roughness: 0.65,
        metalness: 0.06,
      });
      this.activeMesh = new THREE.Mesh(geo, mat);
      this.activeMesh.position.set(c.x, c.floor * c.height, c.z);
      this.activeMesh.castShadow = true;
      this.activeMesh.receiveShadow = true;
      this.scene.add(this.activeMesh);
    }

    for (const d of stackState.debris || []) {
      this._spawnFallingDebris(d);
    }

    if (stackState.floor !== this.lastFloor && stackState.lastDrop?.perfect) {
      const topSlab = stackState.stack[stackState.stack.length - 1];
      if (topSlab) this._spawnPerfectRipple(topSlab);
    }
    this.lastFloor = stackState.floor;

    if (stackState.floor === 0 && (stackState.debris || []).length === 0) {
      this.seenDebrisIds.clear();
    }

    const slabH = stackState.stack?.[0]?.height || 0.42;
    const camTarget = computeTowerCameraTarget(stackState.floor, slabH);
    this.targetCameraY = camTarget.targetY;
  }

  updateActiveSlab(x, z) {
    if (this.activeMesh && !this.disposed) {
      this.activeMesh.position.x = x;
      this.activeMesh.position.z = z;
    }
  }

  _bindEvents() {
    this._onResize = () => {
      if (this.disposed || !this.container) return;
      const w = Math.max(this.container.clientWidth || 560, 280);
      const h = Math.max(this.container.clientHeight || 380, 240);
      const framing = computeTowerCameraFraming(w / h, 34);
      this.distanceScale = framing.distanceScale;
      this.camera.fov = framing.fov;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      if (this.scene?.fog) {
        this.scene.fog.near = 14 * framing.distanceScale;
        this.scene.fog.far = 36 * framing.distanceScale;
      }
      this.renderer.setSize(w, h);
    };

    if (typeof ResizeObserver === 'function') {
      this._resizeObserver = new ResizeObserver(() => this._onResize());
      this._resizeObserver.observe(this.container);
    } else {
      window.addEventListener('resize', this._onResize);
    }

    if (typeof IntersectionObserver === 'function') {
      this._intersectionObserver = new IntersectionObserver(
        (entries) => {
          const visible = entries.some((e) => e.isIntersecting);
          this._isOffscreen = !visible;
          if (!this._isOffscreen && !this.disposed && this.rafId === null) {
            this.lastTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
            this._startLoop();
          }
        },
        { threshold: 0.05 }
      );
      this._intersectionObserver.observe(this.container);
    }

    this._onVisibilityChange = () => {
      if (!document.hidden && !this.disposed && !this._isOffscreen && this.rafId === null) {
        this.lastTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
        this._startLoop();
      }
    };
    document.addEventListener('visibilitychange', this._onVisibilityChange);
  }

  _startLoop() {
    if (this.disposed || this._isOffscreen) return;
    const tick = (now) => {
      if (this.disposed || this._isOffscreen || (typeof document !== 'undefined' && document.hidden)) {
        this.rafId = null;
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;
      this._stepEffects(dt);
      this.renderer.render(this.scene, this.camera);
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  _stepEffects(dt) {
    this.currentCameraTargetY += (this.targetCameraY - this.currentCameraTargetY) * Math.min(1, dt * 6);
    const scale = this.distanceScale || 1;
    this.camera.position.set(6.1 * scale, this.currentCameraTargetY + 4.8 * scale, 6.1 * scale);
    this.camera.lookAt(0, this.currentCameraTargetY, 0);
    if (this.keyLight) {
      this.keyLight.position.set(6, this.currentCameraTargetY + 14, 8);
      this.keyLight.target.position.set(0, this.currentCameraTargetY, 0);
      this.keyLight.target.updateMatrixWorld();
    }

    for (let i = this.fallingDebris.length - 1; i >= 0; i -= 1) {
      const d = this.fallingDebris[i];
      d.age += dt;
      d.vy -= 14.5 * dt;
      d.mesh.position.x += d.vx * dt;
      d.mesh.position.y += d.vy * dt;
      d.mesh.position.z += d.vz * dt;
      d.mesh.rotation.x += d.rx * dt;
      d.mesh.rotation.z += d.rz * dt;
      if (d.age > 2.4 || d.mesh.position.y < -12) {
        this.scene.remove(d.mesh);
        d.geo.dispose();
        d.mat.dispose();
        this.fallingDebris.splice(i, 1);
      }
    }

    for (let i = this.ripples.length - 1; i >= 0; i -= 1) {
      const r = this.ripples[i];
      r.age += dt;
      const t = Math.min(1, r.age / r.maxAge);
      const scale = 1 + t * 0.75;
      r.mesh.scale.set(scale, scale, 1);
      r.mat.opacity = 0.72 * (1 - t);
      if (t >= 1) {
        this.scene.remove(r.mesh);
        r.geo.dispose();
        r.mat.dispose();
        this.ripples.splice(i, 1);
      }
    }
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    document.removeEventListener('visibilitychange', this._onVisibilityChange);
    if (this._resizeObserver) this._resizeObserver.disconnect();
    else if (this._onResize) window.removeEventListener('resize', this._onResize);
    this._intersectionObserver?.disconnect();

    this._clearGroup(this.towerGroup);

    this.scene.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });

    this.renderer.dispose();
    const dom = this.renderer.domElement;
    if (dom?.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
