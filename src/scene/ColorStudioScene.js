import * as THREE from 'three';
import { rgbToHex, rgbToPercentage } from '../services/colorEngine.js';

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

  const pct = rgbToPercentage(rgb);
  const hex = rgbToHex(rgb);

  ctx.fillStyle = isDark ? '#1F2229' : '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = isDark ? '#353A47' : '#D9D5C9';
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, canvas.width - 28, canvas.height - 28);

  // Small swatch bar
  ctx.fillStyle = `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`;
  ctx.fillRect(42, 42, canvas.width - 84, 72);

  ctx.fillStyle = isDark ? '#F3F2EE' : '#18191D';
  ctx.font = '600 32px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(hex, canvas.width / 2, 168);

  ctx.font = '600 30px "JetBrains Mono", monospace';
  ctx.fillStyle = '#E5484D';
  ctx.fillText(`R ${pct.r}%`, 115, 250);
  ctx.fillStyle = '#2F9E66';
  ctx.fillText(`G ${pct.g}%`, 256, 250);
  ctx.fillStyle = '#2563EB';
  ctx.fillText(`B ${pct.b}%`, 397, 250);

  ctx.fillStyle = isDark ? '#9CA1AE' : '#5D606B';
  ctx.font = '500 22px "DM Sans", sans-serif';
  ctx.fillText(`rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`, canvas.width / 2, 316);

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

export class ColorStudioScene {
  constructor(container, { isDark = false, onSelectTile, onHoverTile } = {}) {
    this.container = container;
    this.isDark = isDark;
    this.onSelectTile = onSelectTile;
    this.onHoverTile = onHoverTile;

    this.scene = new THREE.Scene();
    this.tiles = [];
    this.vials = [];
    this.confetti = [];
    this.hoveredTileId = null;
    this.pressedTileId = null;
    this.pointerNdc = new THREE.Vector2(-99, -99);
    this.raycaster = new THREE.Raycaster();
    this.winActive = false;
    this.winTime = 0;
    this.disposed = false;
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
    this.renderer.setSize(width, height);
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
    this._setupVials();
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
    this.keyLight.shadow.mapSize.width = 1024;
    this.keyLight.shadow.mapSize.height = 1024;
    this.keyLight.shadow.camera.near = 1;
    this.keyLight.shadow.camera.far = 25;
    this.keyLight.shadow.camera.left = -6;
    this.keyLight.shadow.camera.right = 6;
    this.keyLight.shadow.camera.top = 6;
    this.keyLight.shadow.camera.bottom = -6;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0xdbeafe, 0.45);
    this.rimLight.position.set(-5, 4, -5);
    this.scene.add(this.rimLight);

    // Pedestal floor receiving shadows from beveled tile rims & vials
    const floorGeo = new THREE.PlaneGeometry(24, 18);
    this.floorMat = new THREE.MeshStandardMaterial({
      color: 0xece9e0,
      roughness: 0.92,
      metalness: 0.02,
    });
    this.floor = new THREE.Mesh(floorGeo, this.floorMat);
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.position.y = -0.35;
    this.floor.receiveShadow = true;
    this.scene.add(this.floor);
  }

  _applyCameraForAspect(aspect) {
    if (!this.camera) return;
    this.camera.aspect = aspect;
    if (aspect < 1.15) {
      // Portrait mobile framing: widen FOV slightly and pull back so 2/4/6 tiles + vials stay centered
      const tightness = Math.max(0.7, Math.min(1.15, aspect));
      this.camera.fov = 44 + (1.15 - tightness) * 10;
      this.camera.position.set(0, 6.8, 9.1 + (1.15 - tightness) * 1.6);
      this.camera.lookAt(0, 0.35, 0.25);
    } else {
      this.camera.fov = 38;
      this.camera.position.set(0, 6.2, 7.6);
      this.camera.lookAt(0, 0.4, 0.35);
    }
    this.camera.updateProjectionMatrix();
  }

  _setupVials() {
    const channels = [
      { key: 'red', color: 0xe5484d, x: -1.65 },
      { key: 'green', color: 0x2f9e66, x: 0 },
      { key: 'blue', color: 0x2563eb, x: 1.65 },
    ];

    const glassGeo = new THREE.CylinderGeometry(0.32, 0.32, 1.6, 28, 1, false);
    const capGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.1, 28);
    const coreGeo = new THREE.CylinderGeometry(0.22, 0.22, 1.38, 24);
    const ringGeo = new THREE.TorusGeometry(0.37, 0.035, 12, 32);
    const highlightGeo = new THREE.PlaneGeometry(0.07, 1.32);

    channels.forEach((ch) => {
      const group = new THREE.Group();
      group.position.set(ch.x, 1.35, -2.35);

      const glassMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.22,
        roughness: 0.08,
        metalness: 0.1,
        depthWrite: false,
      });
      const glassMesh = new THREE.Mesh(glassGeo, glassMat);
      glassMesh.castShadow = true;
      group.add(glassMesh);

      const highlightMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      });
      const highlightMesh = new THREE.Mesh(highlightGeo, highlightMat);
      highlightMesh.position.set(-0.16, 0, 0.29);
      highlightMesh.rotation.y = -0.35;
      group.add(highlightMesh);

      const capMat = new THREE.MeshStandardMaterial({
        color: 0x3f434e,
        roughness: 0.45,
        metalness: 0.35,
      });
      const topCap = new THREE.Mesh(capGeo, capMat);
      topCap.position.y = 0.84;
      const botCap = new THREE.Mesh(capGeo, capMat);
      botCap.position.y = -0.84;
      group.add(topCap, botCap);

      const ringMat = new THREE.MeshBasicMaterial({
        color: ch.color,
        transparent: true,
        opacity: 0.85,
      });
      const baseRing = new THREE.Mesh(ringGeo, ringMat);
      baseRing.rotation.x = Math.PI / 2;
      baseRing.position.y = -0.78;
      group.add(baseRing);

      const coreMat = new THREE.MeshBasicMaterial({
        color: ch.color,
      });
      const coreMesh = new THREE.Mesh(coreGeo, coreMat);
      coreMesh.position.y = -0.69;
      coreMesh.scale.y = 0.05;
      group.add(coreMesh);

      this.scene.add(group);
      this.vials.push({
        key: ch.key,
        group,
        coreMesh,
        coreMat,
        ringMat,
        currentLevel: 0.05,
        velocity: 0,
        targetLevel: 0.5,
      });
    });
  }

  setTheme(isDark) {
    this.isDark = Boolean(isDark);
    this._applyTheme(this.isDark);
  }

  _applyTheme(isDark) {
    const bgHex = isDark ? 0x121316 : 0xf6f5f1;
    const floorHex = isDark ? 0x17191f : 0xedeae1;
    this.scene.background = new THREE.Color(bgHex);
    if (this.floorMat) {
      this.floorMat.color.setHex(floorHex);
    }
    this.tiles.forEach((t) => {
      if (t.rimMat) {
        t.rimMat.color.setHex(isDark ? 0x262933 : 0xe2dfd5);
      }
    });
  }

  setRound({ tiles = [], clue = null, eliminatedIds = [], revealedMissIds = [], winnerTileId = null } = {}) {
    this._clearTiles();
    this._clearConfetti();
    this.winActive = Boolean(winnerTileId);
    this.winTime = 0;

    if (clue?.channels) {
      clue.channels.forEach((ch) => {
        const vial = this.vials.find((v) => v.key === ch.channel);
        if (vial) {
          const pct = Math.max(0.06, Math.min(1, (Number(ch.percentage) || 0) / 100));
          vial.targetLevel = pct;
          // Glow with actual target channel intensity (floor 0.22 so 0% still shows channel hue)
          const rawByte = Math.max(56, Math.min(255, Number(ch.value) || Math.round(pct * 255)));
          const r = ch.channel === 'red' ? rawByte / 255 : 0.04;
          const g = ch.channel === 'green' ? rawByte / 255 : 0.04;
          const b = ch.channel === 'blue' ? rawByte / 255 : 0.04;
          vial.coreMat?.color.setRGB(r, g, b, THREE.SRGBColorSpace);
          vial.ringMat?.color.setRGB(r, g, b, THREE.SRGBColorSpace);
        }
      });
    }

    const count = tiles.length;
    const cols = count <= 2 ? 2 : count <= 4 ? 2 : 3;
    const rows = Math.ceil(count / cols);
    const tileW = count === 2 ? 2.2 : count === 4 ? 1.85 : 1.55;
    const tileH = count === 2 ? 1.65 : count === 4 ? 1.38 : 1.2;
    const gapX = count === 2 ? 0.55 : 0.42;
    const gapZ = 0.45;

    const rimGeo = createRoundedTileGeometry(tileW, tileH, 0.16, 0.24);
    const faceGeo = new THREE.PlaneGeometry(tileW - 0.14, tileH - 0.14);

    tiles.forEach((tile, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = (col - (cols - 1) / 2) * (tileW + gapX);
      const z = (row - (rows - 1) / 2) * (tileH + gapZ) + 0.85;

      const group = new THREE.Group();
      group.position.set(x, 0.02, z);
      group.scale.setScalar(0.01);

      // Beveled rim/pedestal uses MeshStandardMaterial for studio lighting + shadows
      const rimMat = new THREE.MeshStandardMaterial({
        color: this.isDark ? 0x262933 : 0xe2dfd5,
        roughness: 0.42,
        metalness: 0.08,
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
      });
      const topFace = new THREE.Mesh(faceGeo, topMat);
      topFace.rotation.x = -Math.PI / 2;
      topFace.position.y = 0.175;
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
      });
      const backFace = new THREE.Mesh(faceGeo, backMat);
      backFace.rotation.x = Math.PI / 2;
      backFace.position.y = -0.175;
      group.add(backFace);

      const isEliminated = eliminatedIds.includes(tile.id);
      const isFlipped = revealedMissIds.includes(tile.id);
      const isWinner = winnerTileId === tile.id;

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
        entranceElapsed: -idx * 0.045,
        entranceScale: 0.01,
        entranceVel: 0,
        tiltX: 0,
        tiltZ: 0,
      });
    });

    if (winnerTileId) {
      this._spawnConfetti(tiles.find((t) => t.id === winnerTileId)?.rgb);
    }
  }

  updateRoundState({ eliminatedIds = [], revealedMissIds = [], winnerTileId = null } = {}) {
    this.tiles.forEach((t) => {
      t.eliminated = eliminatedIds.includes(t.id);
      t.baseY = t.eliminated ? -0.14 : 0.02;
      if (revealedMissIds.includes(t.id)) {
        t.targetFlip = Math.PI;
      }
      if (winnerTileId === t.id) {
        t.isWinner = true;
        t.baseY = 0.22;
      }
    });

    if (winnerTileId && !this.winActive) {
      this.winActive = true;
      this.winTime = 0;
      const winTile = this.tiles.find((t) => t.id === winnerTileId);
      this._spawnConfetti(winTile?.rgb);
    }
  }

  _spawnConfetti(winRgb = { r: 47, g: 158, b: 102 }) {
    this._clearConfetti();
    const prismGeo = new THREE.OctahedronGeometry(0.08, 0);
    const palette = [
      new THREE.Color().setRGB(winRgb.r / 255, winRgb.g / 255, winRgb.b / 255, THREE.SRGBColorSpace),
      new THREE.Color(0xe5484d),
      new THREE.Color(0x2f9e66),
      new THREE.Color(0x2563eb),
      new THREE.Color(0xf59e0b),
    ];

    for (let i = 0; i < 36; i += 1) {
      const mat = new THREE.MeshBasicMaterial({
        color: palette[i % palette.length],
      });
      const mesh = new THREE.Mesh(prismGeo, mat);
      mesh.position.set(
        (Math.random() - 0.5) * 3.2,
        0.5 + Math.random() * 0.8,
        (Math.random() - 0.5) * 2.0 + 0.5
      );
      this.scene.add(mesh);
      this.confetti.push({
        mesh,
        mat,
        geo: prismGeo,
        vx: (Math.random() - 0.5) * 3.4,
        vy: 3.2 + Math.random() * 2.8,
        vz: (Math.random() - 0.5) * 3.0,
        rx: (Math.random() - 0.5) * 8,
        ry: (Math.random() - 0.5) * 8,
      });
    }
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
    this.hoveredTileId = null;
    this.pressedTileId = null;
  }

  _bindEvents() {
    const dom = this.renderer.domElement;

    this._onPointerMove = (e) => {
      const rect = dom.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      this.pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      this.raycaster.setFromCamera(this.pointerNdc, this.camera);
      const hitTargets = this.tiles.flatMap((t) => [t.topFace, t.rimMesh]);
      const intersects = this.raycaster.intersectObjects(hitTargets, false);

      let nextHover = null;
      if (intersects.length > 0) {
        const hitObj = intersects[0].object;
        const tileId = hitObj.userData?.tileId;
        const tileObj = this.tiles.find((t) => t.id === tileId);
        if (tileObj && !tileObj.eliminated && tileObj.targetFlip === 0 && !this.winActive) {
          nextHover = tileId;
          const localHit = intersects[0].point;
          tileObj.tiltZ = Math.max(-0.1, Math.min(0.1, (tileObj.baseX - localHit.x) * 0.08));
          tileObj.tiltX = Math.max(-0.1, Math.min(0.1, (localHit.z - tileObj.baseZ) * 0.08));
        }
      }

      if (this.hoveredTileId !== nextHover) {
        this.hoveredTileId = nextHover;
        dom.style.cursor = nextHover ? 'pointer' : 'default';
        this.onHoverTile?.(nextHover);
      }
    };

    this._onPointerDown = () => {
      if (this.hoveredTileId) {
        this.pressedTileId = this.hoveredTileId;
      }
    };

    this._onPointerUp = () => {
      const targetId = this.pressedTileId || this.hoveredTileId;
      this.pressedTileId = null;
      if (targetId && this.hoveredTileId === targetId) {
        const tileObj = this.tiles.find((t) => t.id === targetId);
        if (tileObj && !tileObj.eliminated && tileObj.targetFlip === 0 && !this.winActive) {
          this.onSelectTile?.(targetId);
        }
      }
    };

    this._onPointerLeave = () => {
      this.hoveredTileId = null;
      this.pressedTileId = null;
      dom.style.cursor = 'default';
    };

    this._onResize = () => {
      if (this.disposed) return;
      const w = Math.max(this.container.clientWidth || 640, 280);
      const h = Math.max(this.container.clientHeight || 400, 220);
      this._applyCameraForAspect(w / h);
      this.renderer.setSize(w, h);
    };

    this._onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        this._stopLoop();
      } else if (!this.disposed) {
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
    // Spring-animated RGB mixing vials
    this.vials.forEach((v) => {
      const stiffness = 130;
      const damping = 16;
      const force = (v.targetLevel - v.coreMesh.scale.y) * stiffness;
      v.velocity = (v.velocity + force * dt) * Math.max(0, 1 - damping * dt);
      v.currentLevel = Math.max(0.04, Math.min(1.04, v.coreMesh.scale.y + v.velocity * dt));
      v.coreMesh.scale.y = v.currentLevel;
      v.coreMesh.position.y = -0.69 + (v.currentLevel * 1.38) / 2;
    });

    if (this.winActive) {
      this.winTime += dt;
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

      const isHovered = this.hoveredTileId === t.id && !t.eliminated && !this.winActive;
      const isPressed = this.pressedTileId === t.id && !t.eliminated && !this.winActive;

      let targetY = t.baseY;
      if (isPressed) targetY = t.baseY - 0.06;
      else if (isHovered) targetY = t.baseY + 0.16;

      if (this.winActive && t.isWinner) {
        targetY = 0.24 + Math.sin(this.winTime * 4 + idx * 0.7) * 0.06;
      }

      t.group.position.y += (targetY - t.group.position.y) * Math.min(1, dt * 14);

      // 180-deg flip on miss
      t.currentFlip += (t.targetFlip - t.currentFlip) * Math.min(1, dt * 10);

      // Magnetic hover tilt or wave morph on win
      const goalTiltX = isHovered ? t.tiltX : 0;
      const goalTiltZ = isHovered ? t.tiltZ : this.winActive && !t.eliminated ? Math.sin(this.winTime * 3.5 + idx) * 0.05 : 0;

      t.group.rotation.x += (t.currentFlip + goalTiltX - t.group.rotation.x) * Math.min(1, dt * 12);
      t.group.rotation.z += (goalTiltZ - t.group.rotation.z) * Math.min(1, dt * 12);
    });

    // Confetti physics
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

    this._clearTiles();
    this._clearConfetti();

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
