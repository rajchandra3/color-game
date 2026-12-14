import * as THREE from 'three';
import { BOARD_HALF_SIZE, MARBLE_RADIUS, getMarbleLevel } from '../services/games/marbleTilt3DEngine.js';

export function getBoardThemePalette(isDark = false) {
  if (isDark) {
    return {
      background: 0x1e211e,
      boardBase: 0x3b2f24,
      boardRim: 0x2a2119,
      wall: 0x8b6b4d,
      marble: 0xd9a74a,
      star: 0xf5b841,
      goal: 0x52b788,
      hole: 0x0b0c0b,
      holeRim: 0x241d17,
    };
  }
  return {
    background: 0xf3efe6,
    boardBase: 0xe6d3b3,
    boardRim: 0xb08968,
    wall: 0x9c6644,
    marble: 0xc9933b,
    star: 0xd97706,
    goal: 0x2d6a4f,
    hole: 0x1a1714,
    holeRim: 0x7f5539,
  };
}

export function computeShadowMapSize(viewportWidth = 1024) {
  return Number(viewportWidth) < 768 ? 512 : 1024;
}

const BASE_PORTRAIT_FOV_DEG = 44;
const BASE_LANDSCAPE_FOV_DEG = 38;
const MAX_PORTRAIT_FOV_DEG = 74;

export function computeMarbleCameraFraming(aspect = 1) {
  const safeAspect = Math.max(0.4, Math.min(2.5, Number(aspect) || 1));
  if (safeAspect < 1.0) {
    const halfFovRad = (BASE_PORTRAIT_FOV_DEG * Math.PI) / 360;
    const clampedAspect = Math.max(safeAspect, 0.52);
    const compensatedRad = 2 * Math.atan(Math.tan(halfFovRad) / clampedAspect);
    const fov = Math.min(MAX_PORTRAIT_FOV_DEG, (compensatedRad * 180) / Math.PI);
    return {
      fov,
      position: [0, 15.6, 10.4],
      lookAt: [0, 0, 0.25],
    };
  }
  return {
    fov: BASE_LANDSCAPE_FOV_DEG,
    position: [0, 11.8, 8.4],
    lookAt: [0, 0, 0.25],
  };
}

export function clampTiltAngle(tilt = 0, maxRad = 0.14) {
  const safe = Math.max(-1, Math.min(1, Number(tilt) || 0));
  return safe * maxRad;
}

export class MarbleTilt3DScene {
  constructor(container, { isDark = false, levelIndex = 0, rendererFactory = null } = {}) {
    this.container = container;
    this.isDark = Boolean(isDark);
    this.disposed = false;
    this._isOffscreen = false;
    this.rafId = null;
    this.lastTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
    this.spinTime = 0;

    this.scene = new THREE.Scene();
    this.boardGroup = new THREE.Group();
    this.scene.add(this.boardGroup);

    this.levelMeshes = [];
    this.starMeshes = new Map();
    this.marbleMesh = null;
    this.marbleState = {
      x: 0,
      z: 0,
      vx: 0,
      vz: 0,
      tiltX: 0,
      tiltZ: 0,
      collectedStarIds: [],
    };

    const width = Math.max(container?.clientWidth || 520, 260);
    const height = Math.max(container?.clientHeight || 420, 240);

    this.camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 80);
    this._applyCameraForAspect(width / height);

    const rendererOpts = {
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    };
    this.renderer =
      typeof rendererFactory === 'function'
        ? rendererFactory(rendererOpts)
        : new THREE.WebGLRenderer(rendererOpts);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.setAttribute('data-testid', 'marble-webgl-canvas');
    container.appendChild(this.renderer.domElement);

    this._setupLighting();
    this.setLevel(getMarbleLevel(levelIndex));
    this._applyTheme(this.isDark);
    this._bindObservers();
    this._startLoop();
  }

  _setupLighting() {
    this.ambientLight = new THREE.AmbientLight(0xffffff, 0.72);
    this.scene.add(this.ambientLight);

    this.keyLight = new THREE.DirectionalLight(0xfffaf0, 1.15);
    this.keyLight.position.set(5, 13, 6.5);
    this.keyLight.castShadow = true;
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1024;
    const shadowSize = computeShadowMapSize(vw);
    this.keyLight.shadow.mapSize.width = shadowSize;
    this.keyLight.shadow.mapSize.height = shadowSize;
    this.keyLight.shadow.camera.near = 1;
    this.keyLight.shadow.camera.far = 30;
    this.keyLight.shadow.camera.left = -7.5;
    this.keyLight.shadow.camera.right = 7.5;
    this.keyLight.shadow.camera.top = 7.5;
    this.keyLight.shadow.camera.bottom = -7.5;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0xdbeafe, 0.35);
    this.rimLight.position.set(-6, 5, -5);
    this.scene.add(this.rimLight);
  }

  _applyCameraForAspect(aspect) {
    if (!this.camera) return;
    const { fov, position, lookAt } = computeMarbleCameraFraming(aspect);
    this.camera.aspect = aspect;
    this.camera.fov = fov;
    this.camera.position.set(position[0], position[1], position[2]);
    this.camera.lookAt(lookAt[0], lookAt[1], lookAt[2]);
    this.camera.updateProjectionMatrix();
  }

  _clearBoard() {
    this.starMeshes.clear();
    for (const obj of this.levelMeshes) {
      this.boardGroup.remove(obj);
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    }
    this.levelMeshes = [];
    this.marbleMesh = null;
  }

  _registerMesh(mesh) {
    this.boardGroup.add(mesh);
    this.levelMeshes.push(mesh);
    return mesh;
  }

  setLevel(level) {
    this._clearBoard();
    const palette = getBoardThemePalette(this.isDark);
    const half = level?.halfSize || BOARD_HALF_SIZE;
    const span = half * 2;

    // Tabletop wood board surface
    const boardGeo = new THREE.BoxGeometry(span + 0.6, 0.44, span + 0.6);
    this.boardMat = new THREE.MeshStandardMaterial({
      color: palette.boardBase,
      roughness: 0.72,
      metalness: 0.05,
    });
    const boardMesh = new THREE.Mesh(boardGeo, this.boardMat);
    boardMesh.position.y = -0.22;
    boardMesh.receiveShadow = true;
    this._registerMesh(boardMesh);

    // Beveled outer frame rails
    this.rimMat = new THREE.MeshStandardMaterial({
      color: palette.boardRim,
      roughness: 0.65,
      metalness: 0.08,
    });
    const railDefs = [
      { x: 0, z: -(half + 0.22), w: span + 0.88, h: 0.44 },
      { x: 0, z: half + 0.22, w: span + 0.88, h: 0.44 },
      { x: -(half + 0.22), z: 0, w: 0.44, h: span },
      { x: half + 0.22, z: 0, w: 0.44, h: span },
    ];
    for (const rail of railDefs) {
      const geo = new THREE.BoxGeometry(rail.w, 0.62, rail.h);
      const mesh = new THREE.Mesh(geo, this.rimMat);
      mesh.position.set(rail.x, 0.24, rail.z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this._registerMesh(mesh);
    }

    // Interior maze walls
    this.wallMat = new THREE.MeshStandardMaterial({
      color: palette.wall,
      roughness: 0.58,
      metalness: 0.08,
    });
    for (const wall of level.walls || []) {
      const geo = new THREE.BoxGeometry(wall.w, 0.52, wall.h);
      const mesh = new THREE.Mesh(geo, this.wallMat);
      mesh.position.set(wall.x, 0.26, wall.z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this._registerMesh(mesh);
    }

    // Recessed dark hole pits with subtle rims
    this.holeMat = new THREE.MeshBasicMaterial({ color: palette.hole });
    this.holeRimMat = new THREE.MeshStandardMaterial({
      color: palette.holeRim,
      roughness: 0.7,
    });
    for (const hole of level.holes || []) {
      const r = hole.r || 0.44;
      const pitGeo = new THREE.CylinderGeometry(r * 0.92, r * 0.92, 0.04, 24);
      const pit = new THREE.Mesh(pitGeo, this.holeMat);
      pit.position.set(hole.x, 0.01, hole.z);
      this._registerMesh(pit);

      const rimGeo = new THREE.TorusGeometry(r, 0.055, 10, 24);
      const rim = new THREE.Mesh(rimGeo, this.holeRimMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.set(hole.x, 0.025, hole.z);
      this._registerMesh(rim);
    }

    // Moss goal pocket cup
    const goalR = level.goal?.r || 0.5;
    this.goalMat = new THREE.MeshStandardMaterial({
      color: palette.goal,
      roughness: 0.45,
      metalness: 0.1,
    });
    const goalCupGeo = new THREE.CylinderGeometry(goalR * 0.9, goalR * 0.9, 0.05, 28);
    const goalCup = new THREE.Mesh(goalCupGeo, this.goalMat);
    goalCup.position.set(level.goal.x, 0.015, level.goal.z);
    this._registerMesh(goalCup);

    const goalRingGeo = new THREE.TorusGeometry(goalR, 0.065, 10, 28);
    const goalRing = new THREE.Mesh(goalRingGeo, this.goalMat);
    goalRing.rotation.x = Math.PI / 2;
    goalRing.position.set(level.goal.x, 0.04, level.goal.z);
    this._registerMesh(goalRing);

    // Spinning golden star octahedrons
    this.starMat = new THREE.MeshStandardMaterial({
      color: palette.star,
      roughness: 0.25,
      metalness: 0.55,
    });
    for (const star of level.stars || []) {
      const geo = new THREE.OctahedronGeometry(0.28, 0);
      const mesh = new THREE.Mesh(geo, this.starMat);
      mesh.position.set(star.x, 0.34, star.z);
      mesh.castShadow = true;
      this.starMeshes.set(star.id, mesh);
      this._registerMesh(mesh);
    }

    // Metallic brass/ceramic marble sphere
    this.marbleMat = new THREE.MeshStandardMaterial({
      color: palette.marble,
      roughness: 0.22,
      metalness: 0.72,
    });
    const marbleGeo = new THREE.SphereGeometry(MARBLE_RADIUS, 28, 28);
    this.marbleMesh = new THREE.Mesh(marbleGeo, this.marbleMat);
    this.marbleMesh.castShadow = true;
    this.marbleMesh.receiveShadow = true;
    this.marbleMesh.position.set(level.start.x, MARBLE_RADIUS, level.start.z);
    this._registerMesh(this.marbleMesh);

    this.marbleState = {
      x: level.start.x,
      z: level.start.z,
      vx: 0,
      vz: 0,
      tiltX: 0,
      tiltZ: 0,
      collectedStarIds: [],
    };
  }

  syncState({ x, z, vx = 0, vz = 0, tiltX = 0, tiltZ = 0, collectedStarIds = [] } = {}) {
    this.marbleState = { x, z, vx, vz, tiltX, tiltZ, collectedStarIds };
  }

  setTheme(isDark) {
    this.isDark = Boolean(isDark);
    this._applyTheme(this.isDark);
  }

  _applyTheme(isDark) {
    const palette = getBoardThemePalette(isDark);
    this.scene.background = new THREE.Color(palette.background);
    this.boardMat?.color.setHex(palette.boardBase);
    this.rimMat?.color.setHex(palette.boardRim);
    this.wallMat?.color.setHex(palette.wall);
    this.marbleMat?.color.setHex(palette.marble);
    this.starMat?.color.setHex(palette.star);
    this.goalMat?.color.setHex(palette.goal);
    this.holeMat?.color.setHex(palette.hole);
    this.holeRimMat?.color.setHex(palette.holeRim);
  }

  _bindObservers() {
    const handleResize = () => {
      if (this.disposed || !this.container) return;
      const w = Math.max(this.container.clientWidth || 520, 260);
      const h = Math.max(this.container.clientHeight || 420, 240);
      this._applyCameraForAspect(w / h);
      this.renderer.setSize(w, h);
    };
    this._onResize = handleResize;

    if (typeof ResizeObserver === 'function') {
      this._resizeObserver = new ResizeObserver(handleResize);
      this._resizeObserver.observe(this.container);
    } else if (typeof window !== 'undefined') {
      window.addEventListener('resize', handleResize);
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
              this.lastTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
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
    this.spinTime += dt;
    const s = this.marbleState;

    // Smooth board tilt matching player tilt input
    const targetRotZ = -clampTiltAngle(s.tiltX);
    const targetRotX = clampTiltAngle(s.tiltZ);
    this.boardGroup.rotation.z += (targetRotZ - this.boardGroup.rotation.z) * Math.min(1, dt * 12);
    this.boardGroup.rotation.x += (targetRotX - this.boardGroup.rotation.x) * Math.min(1, dt * 12);

    if (this.marbleMesh) {
      this.marbleMesh.position.set(s.x, MARBLE_RADIUS, s.z);
      // Roll rotation proportionally to velocity
      this.marbleMesh.rotation.x += (s.vz * dt) / MARBLE_RADIUS;
      this.marbleMesh.rotation.z -= (s.vx * dt) / MARBLE_RADIUS;
    }

    const collected = new Set(s.collectedStarIds || []);
    for (const [starId, mesh] of this.starMeshes.entries()) {
      const isCollected = collected.has(starId);
      mesh.visible = !isCollected;
      if (!isCollected) {
        mesh.rotation.y = this.spinTime * 2.2;
        mesh.position.y = 0.34 + Math.sin(this.spinTime * 3.1) * 0.05;
      }
    }
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this._stopLoop();

    if (this._resizeObserver) {
      this._resizeObserver.disconnect();
    } else if (this._onResize && typeof window !== 'undefined') {
      window.removeEventListener('resize', this._onResize);
    }
    this._intersectionObserver?.disconnect();

    this._clearBoard();
    const dom = this.renderer.domElement;
    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
