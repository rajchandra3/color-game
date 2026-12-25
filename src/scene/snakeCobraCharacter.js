import * as THREE from 'three';

export const COBRA_RING_SEGMENTS = 18;
export const COBRA_MAX_SPINE_RINGS = 240;
export const COBRA_NECK_LIFT_CELLS = 0.85;
export const COBRA_NECK_TOP_Y = 1.88;
export const COBRA_BODY_RADIUS = 0.41;

export function shortestAngleDelta(fromRad, toRad) {
  let delta = (toRad - fromRad) % (Math.PI * 2);
  if (delta > Math.PI) delta -= Math.PI * 2;
  if (delta < -Math.PI) delta += Math.PI * 2;
  return delta;
}

/**
 * Generates repeatable 512x512 procedural albedo and bump textures for the 3D cobra body & neck:
 * - Ventral arc (u in [0.07 .. 0.43]): pale yellow-green (#EFE795) horizontal belly scutes/plates
 * - Dorsal & lateral arc (u in [0.43 .. 1.07]): glossy emerald-green (#18B862) rounded scale pillows
 */
export function createCobraSkinTextures() {
  if (typeof document === 'undefined') {
    return { map: null, bumpMap: null };
  }
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cctx = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d');

  if (!cctx || !bctx) {
    return { map: null, bumpMap: null };
  }

  // Base rich jewel-emerald dorsal fill (matches reference sheet deep vibrant emerald — no spotted frog dots!)
  cctx.fillStyle = '#12A84E';
  cctx.fillRect(0, 0, size, size);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  // Smooth 3D cylindrical emerald shading across dorsal circumference (u = 0.46 .. 1.0)
  const dorsalGrad = cctx.createLinearGradient(size * 0.46, 0, size, 0);
  dorsalGrad.addColorStop(0, '#0B7D39');
  dorsalGrad.addColorStop(0.16, '#12A64D');
  dorsalGrad.addColorStop(0.5, '#1EC760');
  dorsalGrad.addColorStop(0.84, '#12A64D');
  dorsalGrad.addColorStop(1, '#0B7D39');
  cctx.fillStyle = dorsalGrad;
  cctx.fillRect(size * 0.46, 0, size * 0.54, size);

  // Subtle quilted rounded-rectangle cobra dorsal plates (matches reference sheet Hero, Side & Back views!)
  const scaleRows = 6;
  const scaleCols = 3;
  const dorsalStart = size * 0.47;
  const dorsalWidth = size * 0.51;
  const colW = dorsalWidth / scaleCols;
  const rowH = size / scaleRows;

  // Soft horizontal segment creases across the back
  for (let row = 0; row < scaleRows; row += 1) {
    const ry0 = row * rowH;
    cctx.fillStyle = 'rgba(6, 78, 35, 0.28)';
    cctx.fillRect(dorsalStart, ry0, dorsalWidth, 4);
    bctx.fillStyle = '#545454';
    bctx.fillRect(dorsalStart, ry0, dorsalWidth, 5);
  }

  for (let row = 0; row < scaleRows; row += 1) {
    const stagger = (row & 1) * 0.5;
    for (let col = -1; col <= scaleCols; col += 1) {
      const x0 = dorsalStart + (col + stagger) * colW + 4;
      const y0 = row * rowH + 5;
      const w = colW - 8;
      const h = rowH - 9;
      if (x0 + w < dorsalStart + 4 || x0 > dorsalStart + dorsalWidth - 4) continue;

      const clipX = Math.max(dorsalStart + 2, x0);
      const clipW = Math.min(dorsalStart + dorsalWidth - 2, x0 + w) - clipX;
      if (clipW <= 6) continue;

      // Subtle rounded tile highlight & soft seam (unified emerald surface, never polka-dots)
      const tileGrad = cctx.createLinearGradient(0, y0, 0, y0 + h);
      tileGrad.addColorStop(0, 'rgba(64, 236, 132, 0.22)');
      tileGrad.addColorStop(0.5, 'rgba(30, 198, 96, 0.06)');
      tileGrad.addColorStop(1, 'rgba(6, 74, 32, 0.18)');
      cctx.fillStyle = tileGrad;
      cctx.beginPath();
      cctx.roundRect?.(clipX, y0, clipW, h, 10) ?? cctx.rect(clipX, y0, clipW, h);
      cctx.fill();

      const bTile = bctx.createLinearGradient(0, y0, 0, y0 + h);
      bTile.addColorStop(0, '#B8B8B8');
      bTile.addColorStop(0.5, '#969696');
      bTile.addColorStop(1, '#686868');
      bctx.fillStyle = bTile;
      bctx.beginPath();
      bctx.roundRect?.(clipX, y0, clipW, h, 10) ?? bctx.rect(clipX, y0, clipW, h);
      bctx.fill();
    }
  }

  // Ventral pale yellow-green belly band: u in [0.008 .. 0.492] (centered at u = 0.25 -> theta = +PI/2)
  // Wraps high enough on the lower flank & front throat so horizontal belly scutes are unmistakable!
  const bellyX0 = Math.round(size * 0.01);
  const bellyX1 = Math.round(size * 0.49);
  const bellyW = bellyX1 - bellyX0;

  // Clean chartreuse-green flank transition border
  const borderPad = Math.round(size * 0.016);
  cctx.fillStyle = '#5CC458';
  cctx.fillRect(Math.max(0, bellyX0 - borderPad), 0, bellyW + borderPad * 2, size);

  const bellyGrad = cctx.createLinearGradient(bellyX0, 0, bellyX1, 0);
  bellyGrad.addColorStop(0, '#C8C45E');
  bellyGrad.addColorStop(0.12, '#ECE27C');
  bellyGrad.addColorStop(0.5, '#FAF29C');
  bellyGrad.addColorStop(0.88, '#ECE27C');
  bellyGrad.addColorStop(1, '#C8C45E');
  cctx.fillStyle = bellyGrad;
  cctx.fillRect(bellyX0, 0, bellyW, size);

  // Bold, clearly defined horizontal belly plates (8 scutes per repeat = 4 crisp plates per grid cell)
  const plateCount = 8;
  const plateH = size / plateCount;
  for (let p = 0; p < plateCount; p += 1) {
    const py = p * plateH;

    // Crisp warm olive-amber scute groove so horizontal belly plates read unmistakably
    cctx.fillStyle = '#7D7028';
    cctx.fillRect(bellyX0, py, bellyW, 7);

    // Bright cream upper bevel highlight on each scute
    cctx.fillStyle = '#FFFCE0';
    cctx.fillRect(bellyX0 + 4, py + 7, bellyW - 8, 7);

    // Deep 3D bump ridge per belly plate
    const plateBump = bctx.createLinearGradient(0, py, 0, py + plateH);
    plateBump.addColorStop(0, '#222222');
    plateBump.addColorStop(0.18, '#F4F4F4');
    plateBump.addColorStop(0.58, '#D4D4D4');
    plateBump.addColorStop(0.9, '#848484');
    plateBump.addColorStop(1, '#222222');
    bctx.fillStyle = plateBump;
    bctx.fillRect(bellyX0, py, bellyW, plateH);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;

  return { map, bumpMap };
}

/**
 * Computes the 3D cobra spine (from tail tip -> horizontal undulating body -> curved throat -> upright neck)
 * with an analytically twist-free orthonormal Bishop frame (Right, BellyNormal) at every ring.
 */
export function buildCobra3DSpineFrames(samples, {
  headAngle = 0,
  timeSec = 0,
  isMoving = false,
  eatPulse = 0,
  deathShake = 0,
} = {}) {
  if (!Array.isArray(samples) || samples.length < 2) {
    return { frames: [], headAnchor: { x: 0, y: COBRA_NECK_TOP_Y, z: 0, pitch: 0 } };
  }

  // Samples arrive ordered Head (idx 0, arcCells = 0) -> Tail (idx N-1, arcCells = totalLen).
  // Reverse so ring 0 = Tail tip and ring K-1 = Neck top right beneath the Cobra Head.
  const totalLen = samples[samples.length - 1].arcCells || 1;
  const neckSpan = Math.min(COBRA_NECK_LIFT_CELLS, Math.max(0.45, totalLen * 0.42));

  // Add extra vertical subdivisions in the upright neck zone so the S-bend curves silkily
  const rawNodes = [];
  for (let i = samples.length - 1; i >= 1; i -= 1) {
    const a = samples[i];
    const b = samples[i - 1];
    rawNodes.push(a);
    if (b.arcCells < neckSpan) {
      const subSteps = 3;
      for (let s = 1; s < subSteps; s += 1) {
        const t = s / subSteps;
        rawNodes.push({
          x: a.x + (b.x - a.x) * t,
          y: a.y + (b.y - a.y) * t,
          u: a.u + (b.u - a.u) * t,
          arcCells: a.arcCells + (b.arcCells - a.arcCells) * t,
          distFromTail: a.distFromTail + (b.distFromTail - a.distFromTail) * t,
          angle: b.angle,
        });
      }
    }
  }
  rawNodes.push(samples[0]);

  // Add 10 tall S-curve cobra riser rings above samples[0]:
  // Lower chest sweeps forward (+0.34 cells) and upper throat arches gracefully back (+0.04 cells)
  // so the tall upright yellow-green belly plates stand out clearly in both Side View and Front View!
  const headBase = samples[0];
  const fwdX = Math.cos(headAngle);
  const fwdZ = Math.sin(headAngle);
  const verticalRiserSteps = 10;
  for (let r = 1; r <= verticalRiserSteps; r += 1) {
    const frac = r / verticalRiserSteps;
    const archFwd = 0.34 * Math.sin(frac * Math.PI * 0.96);
    rawNodes.push({
      x: headBase.x + fwdX * archFwd,
      y: headBase.y + fwdZ * archFwd,
      u: 0,
      arcCells: -frac * 1.18,
      distFromTail: totalLen + frac * 1.18,
      angle: headAngle + Math.PI,
      riserFrac: frac,
    });
  }

  // Cap ring count to COBRA_MAX_SPINE_RINGS via uniform resampling if snake grows huge (> 180 cells)
  let nodes = rawNodes;
  if (rawNodes.length > COBRA_MAX_SPINE_RINGS) {
    nodes = [];
    for (let k = 0; k < COBRA_MAX_SPINE_RINGS; k += 1) {
      const idx = Math.min(
        rawNodes.length - 1,
        Math.round((k / (COBRA_MAX_SPINE_RINGS - 1)) * (rawNodes.length - 1))
      );
      nodes.push(rawNodes[idx]);
    }
  }

  const bobY = isMoving ? Math.sin(timeSec * 7.5) * 0.024 : Math.sin(timeSec * 2.4) * 0.014;
  const frames = [];

  for (let k = 0; k < nodes.length; k += 1) {
    const n = nodes[k];
    const distFromGroundHead = n.arcCells; // <= 0 on vertical riser, > 0 along ground body

    // Horizontal travel unit vector (hx, hz) pointing TOWARD the head
    let travelAngle;
    if (distFromGroundHead <= 0.18) {
      travelAngle = headAngle;
    } else {
      // n.angle in 2D pointed Head -> Tail, so reverse by +PI to point Tail -> Head
      const bodyTravel = (n.angle ?? headAngle + Math.PI) + Math.PI;
      if (distFromGroundHead < neckSpan) {
        const blend = 1 - distFromGroundHead / neckSpan;
        travelAngle = bodyTravel + shortestAngleDelta(bodyTravel, headAngle) * blend;
      } else {
        travelAngle = bodyTravel;
      }
    }

    const hx = Math.cos(travelAngle);
    const hz = Math.sin(travelAngle);
    // Right vector in XZ plane: 90 deg clockwise from forward (hx, 0, hz) in Y-up right-handed coords
    // Wait: Forward = (hx, 0, hz), Up = (0, 1, 0) => Forward x Up = (-hz, 0, hx) or (hz, 0, -hx)?
    // Check: hx=1, hz=0 (+X) x (0,1,0) = (0, 0, 1) (+Z = screen down/right of +X looking from +Y).
    const rightX = -hz;
    const rightZ = hx;

    // Radius profile: proportionate tail taper (never swallows body on short 3-cell snake!) -> plump body -> upright cobra neck
    let rx = COBRA_BODY_RADIUS * 1.04;
    let ry = COBRA_BODY_RADIUS * 0.84;
    let groundFlatten = 1;
    const taperCells = Math.min(1.65, Math.max(0.75, totalLen * 0.36));
    if (k === 0) {
      rx = 0.005;
      ry = 0.005;
    } else if (n.distFromTail < taperCells && distFromGroundHead > neckSpan * 0.5) {
      const t = Math.max(0.08, n.distFromTail / taperCells);
      const ease = Math.pow(t, 0.68);
      rx *= ease;
      ry *= ease;
    } else if (distFromGroundHead < neckSpan) {
      // Transition from plush ground body into tall trim upright cobra neck
      const liftT = Math.min(1, (neckSpan - distFromGroundHead) / (neckSpan + 1.18));
      const throatPinch = 1 - Math.sin(liftT * Math.PI * 0.85) * 0.22;
      rx = COBRA_BODY_RADIUS * 0.9 * throatPinch * (1 + (liftT > 0.78 ? (liftT - 0.78) * 0.7 : 0));
      ry = COBRA_BODY_RADIUS * (0.82 + 0.1 * liftT) * throatPinch;
      groundFlatten = Math.max(0, 1 - liftT * 1.4);
    }

    // Apple-gulp growth bolus traveling smoothly down upper body
    if (eatPulse > 0.01) {
      const bolusCenter = (1 - eatPulse) * 2.2 - 0.25;
      const dBolus = Math.abs(distFromGroundHead - bolusCenter);
      if (dBolus < 0.85) {
        const swell = 1 + 0.2 * eatPulse * Math.cos((dBolus / 0.85) * (Math.PI * 0.5));
        rx *= swell;
        ry *= swell;
      }
    }

    // Subtle lateral slither undulation on ground body (attenuated to 0 at neck & tail tip)
    let undulateLat = 0;
    if (distFromGroundHead > neckSpan * 0.7) {
      const neckFade = Math.min(1, (distFromGroundHead - neckSpan * 0.7) / 0.9);
      const tailFade = Math.min(1, n.distFromTail / 1.1);
      const phase = distFromGroundHead * 2.35 - timeSec * (isMoving ? 6.2 : 1.4);
      const amp = isMoving ? 0.042 : 0.012;
      undulateLat = Math.sin(phase) * amp * neckFade * tailFade;
    }

    if (deathShake > 0.01) {
      undulateLat += Math.sin(timeSec * 42 + distFromGroundHead * 4) * 0.055 * deathShake;
    }

    // Elevation Y & 3D pitch angle:
    // On the S-curved upright throat, pitch exceeds 90 deg (~104 deg on upper chest/throat)
    // so the pale yellow-green belly plates face forward & slightly upward toward the elevated camera!
    let worldY;
    let pitchRad;
    const restCenterY = ry * 0.78;
    if (distFromGroundHead >= neckSpan) {
      worldY = restCenterY;
      pitchRad = 0;
    } else if (distFromGroundHead > 0) {
      const s = 1 - distFromGroundHead / neckSpan; // 0 at throat base -> 1 at samples[0]
      worldY = restCenterY + 0.48 * (1 - Math.cos(s * Math.PI * 0.5)) + bobY * s * 0.45;
      pitchRad = s * (Math.PI * 0.34);
    } else {
      const rf = n.riserFrac || 0;
      const baseLiftY = restCenterY + 0.48;
      worldY = baseLiftY + rf * (COBRA_NECK_TOP_Y - baseLiftY) + bobY * (0.45 + 0.55 * rf);
      // Sweeps past 90 deg (0.58 * PI = 104 deg) across mid/upper throat so front belly scutes face the viewer
      pitchRad = Math.PI * (0.34 + 0.24 * Math.sin(rf * Math.PI * 0.65));
    }

    // Orthonormal BellyNormal = (hx * sin(pitch), -cos(pitch), hz * sin(pitch))
    // Pitch = 0 -> Belly faces (0, -1, 0) floor; Pitch = PI/2 -> Belly faces (hx, 0, hz) forward!
    const sinP = Math.sin(pitchRad);
    const cosP = Math.cos(pitchRad);
    const bellyX = hx * sinP;
    const bellyY = -cosP;
    const bellyZ = hz * sinP;

    frames.push({
      wx: n.x + rightX * undulateLat,
      wy: worldY,
      wz: n.y + rightZ * undulateLat,
      rightX,
      rightY: 0,
      rightZ,
      bellyX,
      bellyY,
      bellyZ,
      rx,
      ry,
      groundFlatten,
      vCoord: (distFromGroundHead + 1.2) * 0.52, // ~4 crisp horizontal belly plates per grid cell
    });
  }

  const top = frames[frames.length - 1];
  return {
    frames,
    headAnchor: {
      x: top.wx,
      y: top.wy,
      z: top.wz,
    },
  };
}

/**
 * Builds the expressive 3D Cobra Head character rig matching the reference sheet:
 * - Broad rounded emerald cobra hood/cheeks & raised friendly brow arches
 * - Large glossy white eyes with dark pupils, dual white catchlights, and blinking emerald eyelids
 * - Slightly open mischievous smiling mouth, dark-crimson oral cavity, two small white fangs,
 *   pale yellow-green lower chin/jaw, and animated pink forked tongue
 * - Small subtle nostrils on the rounded snout
 */
export function createCobraHeadRig({ emeraldMat, bellyMat }) {
  const root = new THREE.Group();

  const scleraMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    roughness: 0.08,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });
  const irisMat = new THREE.MeshStandardMaterial({
    color: 0x09160e,
    roughness: 0.18,
  });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const mouthInteriorMat = new THREE.MeshStandardMaterial({
    color: 0x56111e,
    roughness: 0.65,
  });
  const fangMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.15,
    clearcoat: 0.6,
  });
  const tongueMat = new THREE.MeshStandardMaterial({
    color: 0xff5474,
    roughness: 0.34,
  });
  const nostrilMat = new THREE.MeshStandardMaterial({
    color: 0x064223,
    roughness: 0.5,
  });

  // Head coordinates: +X = forward snout, +Y = up crown, ±Z = left/right cheeks
  // Compact, broad friendly cobra head (1.14x) + +18 deg camera-friendly upward gaze (Rz(+0.31))
  // so tall upright S-neck, horizontal yellow belly plates, smiling mouth, white fangs & forked tongue all shine!
  root.scale.setScalar(1.14);

  const facePitchGroup = new THREE.Group();
  facePitchGroup.rotation.z = 0.31;
  root.add(facePitchGroup);

  const craniumGroup = new THREE.Group();
  facePitchGroup.add(craniumGroup);

  // 1. Broad rounded back cranium / cobra cheek hood (1.8x wider in Z than upright neck!)
  const skullGeo = new THREE.SphereGeometry(0.42, 24, 18);
  const skullMesh = new THREE.Mesh(skullGeo, emeraldMat);
  skullMesh.scale.set(0.98, 0.76, 1.3);
  skullMesh.position.set(0.0, 0.17, 0);
  skullMesh.castShadow = true;
  skullMesh.receiveShadow = true;
  craniumGroup.add(skullMesh);

  // Smooth neck-to-skull collar centered at (0,0,0) so upright neck tube merges with zero seam
  const neckBlendGeo = new THREE.CylinderGeometry(0.34, 0.27, 0.24, 18);
  const neckBlendMesh = new THREE.Mesh(neckBlendGeo, emeraldMat);
  neckBlendMesh.position.set(-0.03, 0.01, 0);
  craniumGroup.add(neckBlendMesh);

  // Pale yellow-green front throat bridge connecting upright neck scutes seamlessly into lower chin
  const throatBellyGeo = new THREE.CylinderGeometry(0.24, 0.26, 0.26, 14, 1, false, 0, Math.PI);
  const throatBellyMesh = new THREE.Mesh(throatBellyGeo, bellyMat);
  throatBellyMesh.position.set(0.06, -0.02, 0);
  craniumGroup.add(throatBellyMesh);

  // 2. Short, wide, friendly rounded baby-cobra snout (doesn't overhang or hide mouth/throat!)
  const snoutGeo = new THREE.SphereGeometry(0.31, 22, 16);
  const snoutMesh = new THREE.Mesh(snoutGeo, emeraldMat);
  snoutMesh.scale.set(1.08, 0.58, 1.22);
  snoutMesh.position.set(0.2, 0.12, 0);
  snoutMesh.castShadow = true;
  craniumGroup.add(snoutMesh);

  // Cheek smile bulges at mouth corners (gives wide friendly mischievous cobra grin)
  const cheekGeo = new THREE.SphereGeometry(0.19, 16, 12);
  for (const side of [-1, 1]) {
    const cheek = new THREE.Mesh(cheekGeo, emeraldMat);
    cheek.scale.set(1.12, 0.72, 0.98);
    cheek.position.set(0.07, 0.07, side * 0.39);
    craniumGroup.add(cheek);
  }

  // Dark-crimson oral cavity under upper palate
  const upperCavityGeo = new THREE.SphereGeometry(0.25, 16, 12);
  const upperCavity = new THREE.Mesh(upperCavityGeo, mouthInteriorMat);
  upperCavity.scale.set(1.08, 0.36, 1.04);
  upperCavity.position.set(0.19, 0.035, 0);
  craniumGroup.add(upperCavity);

  // 3. Two crisp friendly rounded white fangs clearly visible beneath smiling upper lip
  const fangGeo = new THREE.ConeGeometry(0.056, 0.185, 12);
  for (const side of [-1, 1]) {
    const fang = new THREE.Mesh(fangGeo, fangMat);
    fang.rotation.x = Math.PI;
    fang.rotation.z = 0.08;
    fang.position.set(0.34, -0.025, side * 0.21);
    craniumGroup.add(fang);
  }

  // 4. Small subtle nostrils near tip of snout
  const nostrilGeo = new THREE.SphereGeometry(0.032, 10, 8);
  for (const side of [-1, 1]) {
    const nostril = new THREE.Mesh(nostrilGeo, nostrilMat);
    nostril.scale.set(1.2, 0.75, 0.85);
    nostril.position.set(0.51, 0.145, side * 0.12);
    craniumGroup.add(nostril);
  }

  // 5. Large expressive glossy eyes + high friendly sculpted emerald brow arches + blinking eyelids
  const eyeScleraGeo = new THREE.SphereGeometry(0.185, 20, 16);
  const pupilGeo = new THREE.SphereGeometry(0.132, 16, 14);
  const glintBigGeo = new THREE.SphereGeometry(0.048, 10, 8);
  const glintSmallGeo = new THREE.SphereGeometry(0.022, 8, 8);
  const browGeo = new THREE.TorusGeometry(0.192, 0.052, 12, 20, Math.PI * 1.02);
  const eyelidGeo = new THREE.SphereGeometry(0.194, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55);

  const brows = [];
  const eyelids = [];

  for (const side of [-1, 1]) {
    const eyeSocket = new THREE.Group();
    eyeSocket.position.set(0.21, 0.28, side * 0.245);
    // Friendly forward gaze with gentle outward angle so eyes shine in both Front & Side views
    eyeSocket.rotation.y = -side * 0.18;
    eyeSocket.rotation.z = -0.04;
    craniumGroup.add(eyeSocket);

    const sclera = new THREE.Mesh(eyeScleraGeo, scleraMat);
    sclera.scale.set(0.95, 1.06, 0.98);
    eyeSocket.add(sclera);

    const pupilGroup = new THREE.Group();
    eyeSocket.add(pupilGroup);

    const pupil = new THREE.Mesh(pupilGeo, irisMat);
    pupil.scale.set(0.56, 0.94, 0.88);
    pupil.position.set(0.098, 0.01, -side * 0.01);
    pupilGroup.add(pupil);

    const glintBig = new THREE.Mesh(glintBigGeo, glintMat);
    glintBig.position.set(0.152, 0.072, -0.042);
    pupilGroup.add(glintBig);

    const glintSmall = new THREE.Mesh(glintSmallGeo, glintMat);
    glintSmall.position.set(0.148, -0.042, 0.042);
    pupilGroup.add(glintSmall);

    // Animated upper emerald eyelid cap: +1.22 tucks backward (-X) behind brow; -0.32 sweeps forward (+X) over pupil
    const eyelid = new THREE.Mesh(eyelidGeo, emeraldMat);
    eyelid.scale.set(0.97, 1.06, 1.02);
    eyelid.rotation.z = 1.22;
    eyeSocket.add(eyelid);
    eyelids.push(eyelid);

    // High, open, friendly curved brow arch (no V-frown!)
    const brow = new THREE.Mesh(browGeo, emeraldMat);
    brow.rotation.y = Math.PI * 0.5 - side * 0.34;
    brow.rotation.x = side * 0.08;
    brow.scale.set(1.1, 1.02, 1.15);
    brow.position.set(0.0, 0.082, -side * 0.018);
    brow.castShadow = true;
    eyeSocket.add(brow);
    brows.push({ mesh: brow, side });
  }

  // 6. Hinged Lower Jaw (pale yellow-green chin underside + dark mouth floor + vibrant pink forked tongue)
  const jawGroup = new THREE.Group();
  jawGroup.position.set(0.03, -0.01, 0);
  jawGroup.rotation.z = -0.48; // Open, happy mischievous smile revealing fangs & pink forked tongue
  facePitchGroup.add(jawGroup);

  const lowerJawEmeraldGeo = new THREE.SphereGeometry(0.24, 18, 14);
  const lowerJawEmerald = new THREE.Mesh(lowerJawEmeraldGeo, emeraldMat);
  lowerJawEmerald.scale.set(1.22, 0.42, 1.12);
  lowerJawEmerald.position.set(0.16, -0.015, 0);
  jawGroup.add(lowerJawEmerald);

  const lowerChinBellyGeo = new THREE.SphereGeometry(0.23, 18, 14);
  const lowerChinBelly = new THREE.Mesh(lowerChinBellyGeo, bellyMat);
  lowerChinBelly.scale.set(1.18, 0.44, 0.98);
  lowerChinBelly.position.set(0.15, -0.048, 0);
  jawGroup.add(lowerChinBelly);

  const lowerMouthFloor = new THREE.Mesh(upperCavityGeo, mouthInteriorMat);
  lowerMouthFloor.scale.set(1.08, 0.25, 0.82);
  lowerMouthFloor.position.set(0.2, 0.022, 0);
  jawGroup.add(lowerMouthFloor);

  // Vibrant Pink Forked Tongue extending out over lower lip and curving downward
  tongueMat.color.setHex(0xff3d68);
  tongueMat.emissive = new THREE.Color(0x450819);
  tongueMat.emissiveIntensity = 0.35;

  const tongueGroup = new THREE.Group();
  tongueGroup.position.set(0.28, 0.03, 0);
  jawGroup.add(tongueGroup);

  const tongueStemGeo = new THREE.BoxGeometry(0.36, 0.038, 0.115);
  const tongueStem = new THREE.Mesh(tongueStemGeo, tongueMat);
  tongueStem.position.set(0.17, -0.022, 0);
  tongueStem.rotation.z = -0.22;
  tongueGroup.add(tongueStem);

  const prongGeo = new THREE.ConeGeometry(0.038, 0.2, 10);
  for (const side of [-1, 1]) {
    const prong = new THREE.Mesh(prongGeo, tongueMat);
    prong.rotation.z = -Math.PI * 0.5 - 0.38;
    prong.rotation.y = side * 0.38;
    prong.position.set(0.41, -0.088, side * 0.062);
    tongueGroup.add(prong);
  }

  const materials = [
    scleraMat,
    irisMat,
    glintMat,
    mouthInteriorMat,
    fangMat,
    tongueMat,
    nostrilMat,
  ];
  const geometries = [
    skullGeo,
    neckBlendGeo,
    throatBellyGeo,
    snoutGeo,
    cheekGeo,
    upperCavityGeo,
    fangGeo,
    nostrilGeo,
    eyeScleraGeo,
    pupilGeo,
    glintBigGeo,
    glintSmallGeo,
    browGeo,
    eyelidGeo,
    lowerJawEmeraldGeo,
    lowerChinBellyGeo,
    tongueStemGeo,
    prongGeo,
  ];

  /**
   * Animates the 4 reference-sheet expressions (Happy, Focused, Blink, Surprised),
   * tongue flutter, chomp jaw motion, and subtle eye-tracking toward food.
   */
  const updateExpression = ({
    timeSec = 0,
    nearFood = false,
    eatPulse = 0,
    isDead = false,
    turnRate = 0,
  } = {}) => {
    // Periodic natural blink every ~3.4 seconds (150ms smooth close & open)
    const blinkCycle = timeSec % 3.4;
    const blinkAmount =
      !isDead && blinkCycle < 0.15 ? Math.sin((blinkCycle / 0.15) * Math.PI) : 0;

    for (const lid of eyelids) {
      // +1.22 = open tucked back behind brow; -0.32 = closed forward over eye
      lid.rotation.z = 1.22 - blinkAmount * 1.54;
    }

    // Brow expression: Surprised (high raised) on collision, Focused (slightly determined) near apple, Happy open arch default
    for (const { mesh, side } of brows) {
      if (isDead) {
        mesh.position.y = 0.115;
        mesh.rotation.x = side * 0.14;
      } else if (nearFood) {
        mesh.position.y = 0.068;
        mesh.rotation.x = -side * 0.08;
      } else {
        mesh.position.y = 0.084;
        mesh.rotation.x = side * 0.08;
      }
    }

    // Jaw opening: wide chomp during eatPulse / eager nearFood, surprised drop on collision, happy smile default
    if (isDead) {
      jawGroup.rotation.z = -0.58;
    } else if (eatPulse > 0.15) {
      jawGroup.rotation.z = -0.44 - Math.sin(eatPulse * Math.PI) * 0.26;
    } else if (nearFood) {
      jawGroup.rotation.z = -0.5 + Math.sin(timeSec * 9) * 0.04;
    } else {
      jawGroup.rotation.z = -0.43 + Math.sin(timeSec * 3.2) * 0.025;
    }

    // Lively pink forked tongue flutter
    const flutter = Math.sin(timeSec * (nearFood ? 16 : 8.5));
    const extend = nearFood ? 1.12 + flutter * 0.1 : 0.96 + Math.max(0, flutter) * 0.12;
    tongueGroup.scale.set(extend, 1, 1);
    tongueGroup.rotation.z = flutter * 0.09;
    tongueGroup.rotation.y = Math.cos(timeSec * 6.5) * 0.06;

    // Subtle cute head roll/bank into turns
    craniumGroup.rotation.x = Math.max(-0.18, Math.min(0.18, turnRate * 0.14));
    jawGroup.rotation.x = craniumGroup.rotation.x;
  };

  const dispose = () => {
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
  };

  return {
    root,
    updateExpression,
    dispose,
  };
}
