import * as THREE from 'three';

const DOWN_AXIS = new THREE.Vector3(0, -1, 0);
const _tmpElbowLocal = new THREE.Vector3();
const _tmpTargetLocal = new THREE.Vector3();
const _tmpUpperDir = new THREE.Vector3();
const _tmpLowerDir = new THREE.Vector3();
const _tmpQuatInv = new THREE.Quaternion();
const _tmpMatInv = new THREE.Matrix4();

function smoothstep(edge0, edge1, x) {
  const span = Math.max(1e-5, edge1 - edge0);
  const t = Math.max(0, Math.min(1, (x - edge0) / span));
  return t * t * (3 - 2 * t);
}

/**
 * Generates a continuous ring-lofted anatomical torso BufferGeometry with smooth
 * 3-bone linear-blend skinning attributes (`skinIndex` / `skinWeight`) across
 * `[0: pelvis, 1: spine, 2: chest]`.
 *
 * UV alignment:
 * - Standard cricketer (`!isBatter`): u = 0.5 centered on +Z front chest, u = 0/1 on -Z back.
 * - Batter (`isBatter`): u = 0.69 facing +X off-side chest, u = 0.25 facing -X back.
 */
export function createSeamlessSkinnedTorsoGeometry({
  isUmpire = false,
  isBatter = false,
  radialSegments = 20,
  verticalSegments = 14,
} = {}) {
  const rSegs = Math.max(8, Math.floor(radialSegments));
  const vSegs = Math.max(4, Math.floor(verticalSegments));

  // Cross-section profile in pelvis bone local coordinates (y = 0 at pelvis center)
  // For batter (side-on facing +X), Z is broad shoulder-to-shoulder & X is chest-to-back.
  const yStart = isUmpire ? -0.04 : isBatter ? -0.055 : -0.04;
  const yEnd = isBatter ? 0.585 : 0.57;

  const sampleProfile = (t) => {
    // Broadened shoulder flare around t = 0.80, athletic tapered waist near t = 0.26
    let rx;
    let rz;
    if (isUmpire) {
      rx = t < 0.22
        ? THREE.MathUtils.lerp(0.188, 0.168, t / 0.22)
        : t < 0.78
          ? THREE.MathUtils.lerp(0.168, 0.188, (t - 0.22) / 0.56)
          : THREE.MathUtils.lerp(0.188, 0.068, smoothstep(0.78, 1.0, t));
      rz = rx * 0.78;
    } else if (isBatter) {
      // Pro batsman V-taper silhouette: subtle hip/jersey hem -> narrow oblique waist -> sculpted pec/chest -> broad deltoid bridge -> trapezius neck
      if (t < 0.14) {
        const u = t / 0.14;
        rx = THREE.MathUtils.lerp(0.152, 0.142, u);
        rz = THREE.MathUtils.lerp(0.126, 0.118, u);
      } else if (t < 0.34) {
        const u = (t - 0.14) / 0.20;
        rx = THREE.MathUtils.lerp(0.142, 0.136, smoothstep(0, 1, u));
        rz = THREE.MathUtils.lerp(0.118, 0.115, smoothstep(0, 1, u));
      } else if (t < 0.78) {
        const u = (t - 0.34) / 0.44;
        rx = THREE.MathUtils.lerp(0.136, 0.214, smoothstep(0, 1, u));
        rz = THREE.MathUtils.lerp(0.115, 0.150, smoothstep(0, 1, u));
      } else {
        const u = (t - 0.78) / 0.22;
        rx = THREE.MathUtils.lerp(0.214, 0.068, smoothstep(0, 1, u));
        rz = THREE.MathUtils.lerp(0.150, 0.065, smoothstep(0, 1, u));
      }
      return { rx: rz * 1.04, rz: rx * 1.02 };
    } else if (t < 0.24) {
      const u = t / 0.24;
      rx = THREE.MathUtils.lerp(0.148, 0.138, u);
      rz = THREE.MathUtils.lerp(0.122, 0.114, u);
    } else if (t < 0.76) {
      const u = (t - 0.24) / 0.52;
      rx = THREE.MathUtils.lerp(0.138, 0.204, smoothstep(0, 1, u));
      rz = THREE.MathUtils.lerp(0.114, 0.152, smoothstep(0, 1, u));
    } else {
      const u = (t - 0.76) / 0.24;
      rx = THREE.MathUtils.lerp(0.204, 0.068, smoothstep(0, 1, u));
      rz = THREE.MathUtils.lerp(0.152, 0.066, smoothstep(0, 1, u));
    }
    return { rx: rx * 1.06, rz: rz * 1.02 };
  };

  const cols = rSegs + 1;
  const rows = vSegs + 1;
  const vertCount = cols * rows;
  const positions = new Float32Array(vertCount * 3);
  const normals = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const skinIndices = new Uint16Array(vertCount * 4);
  const skinWeights = new Float32Array(vertCount * 4);

  const phiOffset = isBatter ? Math.PI * 1.06 : Math.PI;
  const tmpNorm = new THREE.Vector3();

  for (let r = 0; r < rows; r += 1) {
    const tv = r / vSegs;
    const y = THREE.MathUtils.lerp(yStart, yEnd, tv);
    const { rx, rz } = sampleProfile(tv);

    // Smooth 3-bone weights: 0 (pelvis), 1 (spine at y=0.05), 2 (chest at y=0.21)
    let w0 = 0;
    let w1 = 0;
    let w2 = 0;
    if (tv <= 0.18) {
      w1 = smoothstep(0.0, 0.18, tv) * 0.45;
      w0 = 1 - w1;
    } else if (tv <= 0.48) {
      const blendSpine = smoothstep(0.18, 0.34, tv);
      const blendChest = smoothstep(0.32, 0.48, tv) * 0.65;
      w0 = (1 - blendSpine) * 0.55;
      w2 = blendChest;
      w1 = Math.max(0, 1 - w0 - w2);
    } else {
      w1 = (1 - smoothstep(0.48, 0.66, tv)) * 0.35;
      w2 = 1 - w1;
    }
    const wSum = w0 + w1 + w2 || 1;
    w0 /= wSum;
    w1 /= wSum;
    w2 /= wSum;

    for (let c = 0; c < cols; c += 1) {
      const u = c / rSegs;
      const phi = phiOffset + u * Math.PI * 2;
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);
      const idx = r * cols + c;

      const px = rx * sinP + (isBatter && tv >= 0.44 && tv <= 0.78 && cosP > 0 ? 0.011 * Math.sin(((tv - 0.44) / 0.34) * Math.PI) * cosP : 0);
      const pz = rz * cosP;
      positions[idx * 3] = px;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = pz;

      tmpNorm.set(sinP / Math.max(0.01, rx), 0.14 * (tv - 0.35), cosP / Math.max(0.01, rz)).normalize();
      normals[idx * 3] = tmpNorm.x;
      normals[idx * 3 + 1] = tmpNorm.y;
      normals[idx * 3 + 2] = tmpNorm.z;

      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = tv;

      skinIndices[idx * 4] = 0;
      skinIndices[idx * 4 + 1] = 1;
      skinIndices[idx * 4 + 2] = 2;
      skinIndices[idx * 4 + 3] = 0;

      skinWeights[idx * 4] = w0;
      skinWeights[idx * 4 + 1] = w1;
      skinWeights[idx * 4 + 2] = w2;
      skinWeights[idx * 4 + 3] = 0;
    }
  }

  const indices = [];
  for (let r = 0; r < vSegs; r += 1) {
    for (let c = 0; c < rSegs; c += 1) {
      const a = r * cols + c;
      const b = r * cols + c + 1;
      const d = (r + 1) * cols + c;
      const e = (r + 1) * cols + c + 1;
      indices.push(a, b, d, b, e, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates one continuous organic 2-bone skinned limb (arm or leg) spanning
 * from y = 0 (shoulder/hip) through y = -upperLen (elbow/knee) to y = -(upperLen + lowerLen),
 * smoothly blending weights across `[0: upperBone, 1: lowerBone]`.
 * When `sleeveSplitFrac > 0`, emits two material groups:
 *   - Group 0: jersey sleeve upper portion (`0 <= t <= sleeveSplitFrac`)
 *   - Group 1: lower athletic skin portion (`sleeveSplitFrac < t <= 1`)
 */
export function createSeamlessSkinnedLimbGeometry({
  upperLen = 0.28,
  lowerLen = 0.25,
  upperRadiusTop = 0.056,
  upperRadiusMid = 0.052,
  jointRadius = 0.042,
  lowerRadiusMid = 0.041,
  lowerRadiusEnd = 0.030,
  radialSegments = 14,
  verticalSegments = 16,
  sleeveSplitFrac = 0,
} = {}) {
  const rSegs = Math.max(8, Math.floor(radialSegments));
  const vSegs = Math.max(6, Math.floor(verticalSegments));
  const totalLen = Math.max(0.1, upperLen + lowerLen);
  const jointT = upperLen / totalLen;

  const sampleRadius = (t) => {
    if (t <= jointT) {
      const u = t / Math.max(1e-4, jointT);
      if (u < 0.45) {
        return THREE.MathUtils.lerp(upperRadiusTop, upperRadiusMid, smoothstep(0, 0.45, u));
      }
      return THREE.MathUtils.lerp(upperRadiusMid, jointRadius, smoothstep(0.45, 1.0, u));
    }
    const u = (t - jointT) / Math.max(1e-4, 1 - jointT);
    if (u < 0.35) {
      return THREE.MathUtils.lerp(jointRadius, lowerRadiusMid, smoothstep(0, 0.35, u));
    }
    return THREE.MathUtils.lerp(lowerRadiusMid, lowerRadiusEnd, smoothstep(0.35, 1.0, u));
  };

  // Build exact row t-stops; if sleeveSplitFrac > 0, snap nearest interior ring to split fraction
  const rowTs = [];
  for (let r = 0; r <= vSegs; r += 1) {
    rowTs.push(r / vSegs);
  }
  const hasSleeveSplit = sleeveSplitFrac > 0.05 && sleeveSplitFrac < 0.95;
  let splitRow = -1;
  if (hasSleeveSplit) {
    let bestDiff = Infinity;
    for (let r = 1; r < vSegs; r += 1) {
      const diff = Math.abs(rowTs[r] - sleeveSplitFrac);
      if (diff < bestDiff) {
        bestDiff = diff;
        splitRow = r;
      }
    }
    if (splitRow > 0) {
      rowTs[splitRow] = sleeveSplitFrac;
    }
  }

  const cols = rSegs + 1;
  const rows = rowTs.length;
  const vertCount = cols * rows;
  const positions = new Float32Array(vertCount * 3);
  const normals = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const skinIndices = new Uint16Array(vertCount * 4);
  const skinWeights = new Float32Array(vertCount * 4);

  for (let r = 0; r < rows; r += 1) {
    const t = rowTs[r];
    const y = -t * totalLen;
    const rad = sampleRadius(t);
    // Smooth joint blend across ±16% around jointT
    const wLower = smoothstep(Math.max(0, jointT - 0.16), Math.min(1, jointT + 0.16), t);
    const wUpper = 1 - wLower;

    for (let c = 0; c < cols; c += 1) {
      const u = c / rSegs;
      const phi = u * Math.PI * 2;
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);
      const idx = r * cols + c;

      positions[idx * 3] = rad * sinP;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = rad * cosP;

      normals[idx * 3] = sinP;
      normals[idx * 3 + 1] = 0;
      normals[idx * 3 + 2] = cosP;

      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = 1 - t;

      skinIndices[idx * 4] = 0;
      skinIndices[idx * 4 + 1] = 1;
      skinIndices[idx * 4 + 2] = 0;
      skinIndices[idx * 4 + 3] = 0;

      skinWeights[idx * 4] = wUpper;
      skinWeights[idx * 4 + 1] = wLower;
      skinWeights[idx * 4 + 2] = 0;
      skinWeights[idx * 4 + 3] = 0;
    }
  }

  const indices = [];
  for (let r = 0; r < vSegs; r += 1) {
    for (let c = 0; c < rSegs; c += 1) {
      const a = r * cols + c;
      const b = r * cols + c + 1;
      const d = (r + 1) * cols + c;
      const e = (r + 1) * cols + c + 1;
      // Reverse tri winding because row 0 (top) goes down to row vSegs (bottom):
      // (P_b - P_a) x (P_d - P_a) = (+dphi) x (-dy) = inward, so wind (a, d, b) & (b, d, e) -> outward!
      indices.push(a, d, b, b, d, e);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  geo.setIndex(indices);

  if (splitRow > 0) {
    const indicesPerRow = rSegs * 6;
    const splitIndexOffset = splitRow * indicesPerRow;
    geo.clearGroups();
    geo.addGroup(0, splitIndexOffset, 0);
    geo.addGroup(splitIndexOffset, indices.length - splitIndexOffset, 1);
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpts a natural anatomical human head SphereGeometry (subtle jawline taper,
 * brow/cheek structure, temple narrowing) while keeping spherical UVs intact so
 * `createHumanFaceTexture` eyes, nose, beard, and mouth remain aligned.
 */
export function createSculptedHeadGeometry(radius = 0.102, phiStart = -Math.PI / 2) {
  const geo = new THREE.SphereGeometry(radius, 22, 18, phiStart);
  const pos = geo.attributes.position;
  if (!pos) return geo;

  // Forward hemisphere direction based on phiStart:
  // phiStart = -Math.PI / 2 -> u=0.5 faces +Z (+1); phiStart = Math.PI / 2 -> u=0.5 faces -Z (-1)
  const forwardZSign = Math.cos(phiStart + Math.PI) >= 0 ? 1 : -1;

  for (let i = 0; i < pos.count; i += 1) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const ny = y / Math.max(1e-4, radius);
    const nzForward = (z * forwardZSign) / Math.max(1e-4, radius);

    // Subtle temple narrowing & tall human cranium silhouette
    x *= 0.90;
    y *= 1.07;

    // Gentle chin & jawline taper on lower front hemisphere
    if (ny < -0.18) {
      const jawFactor = Math.min(1, (-ny - 0.18) / 0.82);
      x *= 1 - 0.24 * jawFactor;
      if (nzForward > 0.15) {
        z += forwardZSign * radius * 0.06 * jawFactor * (1 - jawFactor * 0.4);
      } else {
        z *= 1 - 0.12 * jawFactor;
      }
    }

    // Subtle brow & cheekbone definition on front face
    if (nzForward > 0.35 && ny > -0.1 && ny < 0.42) {
      z += forwardZSign * radius * 0.03 * (1 - Math.abs(ny - 0.15) * 2.2);
    }

    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Orients a 2-bone skinned arm (`shoulderBone` -> `elbowBone`) to match exact
 * world-space 2-bone IK joint positions. Safely handles `scale.x = -1` (LHB mirroring)
 * via `torsoObj.worldToLocal(...)` matrix inversion.
 */
export function orientSkinnedArmToIK(
  torsoObj,
  shoulderBone,
  elbowBone,
  elbowWorldPos,
  targetWorldPos,
  upperLen = 0.33
) {
  if (!torsoObj || !shoulderBone || !elbowBone || !elbowWorldPos || !targetWorldPos) {
    return;
  }
  if (!Number.isFinite(elbowWorldPos.x) || !Number.isFinite(targetWorldPos.x)) {
    return;
  }

  _tmpMatInv.copy(torsoObj.matrixWorld).invert();
  _tmpElbowLocal.copy(elbowWorldPos).applyMatrix4(_tmpMatInv);
  _tmpTargetLocal.copy(targetWorldPos).applyMatrix4(_tmpMatInv);

  _tmpUpperDir.subVectors(_tmpElbowLocal, shoulderBone.position);
  if (_tmpUpperDir.lengthSq() > 1e-6) {
    _tmpUpperDir.normalize();
    shoulderBone.quaternion.setFromUnitVectors(DOWN_AXIS, _tmpUpperDir);
  }

  // Transform forearm vector into shoulderBone local coordinates and align from elbow (0, -upperLen, 0)
  _tmpLowerDir.subVectors(_tmpTargetLocal, _tmpElbowLocal);
  if (_tmpLowerDir.lengthSq() > 1e-6) {
    _tmpQuatInv.copy(shoulderBone.quaternion).invert();
    _tmpLowerDir.applyQuaternion(_tmpQuatInv).normalize();
    elbowBone.position.set(0, -upperLen, 0);
    elbowBone.quaternion.setFromUnitVectors(DOWN_AXIS, _tmpLowerDir);
  }
}

/**
 * Generates an anatomically contoured pro cricket batting leg-pad BufferGeometry
 * centered around `padGroup` local origin (`y = -0.215` ankle instep up to `y = +0.31` top-hat wing),
 * with front-facing `+X` cane flutes and ~155 deg wrap shielding the shin & knee.
 */
export function createSculptedBattingPadGeometry({
  radialSegments = 18,
  verticalSegments = 14,
} = {}) {
  const rSegs = Math.max(10, Math.floor(radialSegments));
  const vSegs = Math.max(8, Math.floor(verticalSegments));
  const yMin = -0.215;
  const yMax = 0.31;
  const cols = rSegs + 1;
  const rows = vSegs + 1;
  const vertCount = cols * rows;
  const positions = new Float32Array(vertCount * 3);
  const normals = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);

  for (let r = 0; r < rows; r += 1) {
    const tv = r / vSegs;
    const baseY = THREE.MathUtils.lerp(yMin, yMax, tv);

    // Shin taper at ankle -> sculpted knee bolster -> raised top-hat thigh wing
    const frontR = tv < 0.2
      ? THREE.MathUtils.lerp(0.072, 0.082, tv / 0.2)
      : tv < 0.72
        ? THREE.MathUtils.lerp(0.082, 0.094, (tv - 0.2) / 0.52)
        : THREE.MathUtils.lerp(0.094, 0.074, smoothstep(0.72, 1.0, tv));
    const widthR = tv < 0.22
      ? THREE.MathUtils.lerp(0.070, 0.080, tv / 0.22)
      : tv < 0.76
        ? THREE.MathUtils.lerp(0.080, 0.092, (tv - 0.22) / 0.54)
        : THREE.MathUtils.lerp(0.092, 0.068, smoothstep(0.76, 1.0, tv));

    for (let c = 0; c < cols; c += 1) {
      const tu = c / rSegs;
      const idx = r * cols + c;
      // Closed cross-section ring: front 0..0.62 sweeps -82 deg .. +82 deg on +X exterior;
      // rear 0.62..1.0 wraps cleanly inward behind calf edge for a solid closed pad shell
      let x;
      let z;
      let nx;
      let nz;
      if (tu <= 0.62) {
        const s = tu / 0.62;
        const theta = THREE.MathUtils.lerp(-Math.PI * 0.46, Math.PI * 0.46, s);
        const caneFlute = 0.0055 * Math.cos(s * Math.PI * 3 * 2) * (1 - Math.abs(s - 0.5) * 0.65);
        const radBoost = Math.max(0, caneFlute);
        x = (frontR + radBoost) * Math.cos(theta) + 0.006;
        z = widthR * Math.sin(theta);
        nx = Math.cos(theta);
        nz = Math.sin(theta);
      } else {
        const s = (tu - 0.62) / 0.38;
        const theta = THREE.MathUtils.lerp(Math.PI * 0.46, -Math.PI * 0.46, s);
        x = frontR * 0.48 * Math.cos(theta) + 0.002;
        z = widthR * 0.88 * Math.sin(theta);
        nx = -Math.cos(theta);
        nz = -Math.sin(theta);
      }

      // Rounded top-hat arch above knee center & subtle ankle instep cutaway at bottom
      const frontWeight = Math.max(0, Math.min(1, x / Math.max(0.02, frontR)));
      const topArchLift = tv > 0.72 ? Math.sin(((tv - 0.72) / 0.28) * Math.PI * 0.5) * 0.018 * frontWeight : 0;
      const instepLift = tv < 0.14 ? (1 - tv / 0.14) * 0.014 * frontWeight : 0;
      const py = baseY + topArchLift + instepLift;

      positions[idx * 3] = x;
      positions[idx * 3 + 1] = py;
      positions[idx * 3 + 2] = z;

      normals[idx * 3] = nx;
      normals[idx * 3 + 1] = 0;
      normals[idx * 3 + 2] = nz;

      uvs[idx * 2] = tu;
      uvs[idx * 2 + 1] = tv;
    }
  }

  const indices = [];
  for (let r = 0; r < vSegs; r += 1) {
    for (let c = 0; c < rSegs; c += 1) {
      const a = r * cols + c;
      const b = r * cols + c + 1;
      const d = (r + 1) * cols + c;
      const e = (r + 1) * cols + c + 1;
      indices.push(a, d, b, b, d, e);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates an athletic cricket spike boot shell geometry pointing along +Z
 * with tapered toe box, arch instep, and sculpted heel counter.
 */
export function createProCricketShoeGeometry() {
  const geo = new THREE.CapsuleGeometry(0.044, 0.145, 5, 10);
  geo.rotateX(Math.PI / 2);
  const pos = geo.attributes.position;
  if (!pos) return geo;
  for (let i = 0; i < pos.count; i += 1) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    const z = pos.getZ(i);
    const zNorm = THREE.MathUtils.clamp((z + 0.115) / 0.23, 0, 1);
    // Narrow mid-arch slightly and taper sleek toe box at +Z
    const widthScale = zNorm > 0.72
      ? THREE.MathUtils.lerp(1.02, 0.76, (zNorm - 0.72) / 0.28)
      : zNorm < 0.25
        ? THREE.MathUtils.lerp(0.88, 0.98, zNorm / 0.25)
        : 1.0;
    x *= widthScale;
    if (zNorm > 0.58 && y > 0) {
      y *= THREE.MathUtils.lerp(1.0, 0.62, (zNorm - 0.58) / 0.42);
    }
    if (y < -0.025) {
      y = -0.025;
    }
    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Cleanly disposes shared skinned rig geometries cached on a scene instance.
 */
export function disposeSkinnedRigGeometries(geos) {
  if (!geos || typeof geos !== 'object') return;
  for (const geo of Object.values(geos)) {
    if (geo && typeof geo.dispose === 'function') {
      geo.dispose();
    }
  }
}
