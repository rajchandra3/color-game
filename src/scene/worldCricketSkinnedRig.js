import * as THREE from 'three';

const DOWN_AXIS = new THREE.Vector3(0, -1, 0);
const UP_AXIS = new THREE.Vector3(0, 1, 0);
const _tmpElbowLocal = new THREE.Vector3();
const _tmpTargetLocal = new THREE.Vector3();
const _tmpUpperDir = new THREE.Vector3();
const _tmpLowerDir = new THREE.Vector3();
const _tmpQuatInv = new THREE.Quaternion();
const _tmpMatInv = new THREE.Matrix4();
const _tmpWristA = new THREE.Vector3();
const _tmpWristB = new THREE.Vector3();
const _tmpWristDir = new THREE.Vector3();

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
  radialSegments = 24,
  verticalSegments = 18,
} = {}) {
  const rSegs = Math.max(8, Math.floor(radialSegments));
  const vSegs = Math.max(4, Math.floor(verticalSegments));

  // Cross-section profile in pelvis bone local coordinates (y = 0 at pelvis center)
  // Extend hem deeply over pelvis (-0.088m) so dynamic dives/twists never expose a pinched waist gap,
  // and sustain broad athletic shoulder width right through y = 0.505m so deltoids merge seamlessly!
  const yStart = isUmpire ? -0.055 : isBatter ? -0.075 : -0.088;
  const yEnd = isBatter ? 0.585 : 0.582;

  const sampleProfile = (t) => {
    let rx;
    let rz;
    if (isUmpire) {
      rx = t < 0.22
        ? THREE.MathUtils.lerp(0.190, 0.174, t / 0.22)
        : t < 0.85
          ? THREE.MathUtils.lerp(0.174, 0.204, smoothstep(0.22, 0.85, t))
          : THREE.MathUtils.lerp(0.204, 0.068, smoothstep(0.85, 1.0, t));
      rz = rx * 0.76;
    } else if (isBatter) {
      // Pro batsman athletic V-taper silhouette: deep tucked hip hem -> lean obliques -> sculpted pec/lat V-flare -> deltoid bridge -> trapezius collar
      if (t < 0.16) {
        const u = t / 0.16;
        rx = THREE.MathUtils.lerp(0.156, 0.141, u);
        rz = THREE.MathUtils.lerp(0.132, 0.123, u);
      } else if (t < 0.34) {
        const u = (t - 0.16) / 0.18;
        rx = THREE.MathUtils.lerp(0.141, 0.136, smoothstep(0, 1, u));
        rz = THREE.MathUtils.lerp(0.123, 0.120, smoothstep(0, 1, u));
      } else if (t < 0.84) {
        const u = (t - 0.34) / 0.50;
        rx = THREE.MathUtils.lerp(0.136, 0.226, smoothstep(0, 1, u));
        rz = THREE.MathUtils.lerp(0.120, 0.156, smoothstep(0, 1, u));
      } else {
        const u = (t - 0.84) / 0.16;
        rx = THREE.MathUtils.lerp(0.226, 0.065, smoothstep(0, 1, u));
        rz = THREE.MathUtils.lerp(0.156, 0.062, smoothstep(0, 1, u));
      }
      return { rx: rz * 1.045, rz: rx * 1.025 };
    } else if (t < 0.18) {
      // Deep tucked jersey hem hugging pelvis cleanly (eliminates keeper/bowler pinched waist gap!)
      const u = t / 0.18;
      rx = THREE.MathUtils.lerp(0.164, 0.148, smoothstep(0, 1, u));
      rz = THREE.MathUtils.lerp(0.128, 0.116, smoothstep(0, 1, u));
    } else if (t < 0.34) {
      const u = (t - 0.18) / 0.16;
      rx = THREE.MathUtils.lerp(0.148, 0.146, smoothstep(0, 1, u));
      rz = THREE.MathUtils.lerp(0.116, 0.114, smoothstep(0, 1, u));
    } else if (t < 0.86) {
      // Broad athletic lat/chest sweep reaching full shoulder width right at shoulder socket y = 0.49..0.51m!
      const u = (t - 0.34) / 0.52;
      rx = THREE.MathUtils.lerp(0.146, 0.214, smoothstep(0, 1, u));
      rz = THREE.MathUtils.lerp(0.114, 0.142, smoothstep(0, 1, u));
    } else {
      // Clean trapezius slope from acromion shoulder shelf into neck collar
      const u = (t - 0.86) / 0.14;
      rx = THREE.MathUtils.lerp(0.214, 0.064, smoothstep(0, 1, u));
      rz = THREE.MathUtils.lerp(0.142, 0.061, smoothstep(0, 1, u));
    }
    return { rx: rx * 1.03, rz: rz * 1.0 };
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

    // Subtle human sagittal S-curve (lumbar arch forward near waist, athletic chest proud, gentle cervical alignment)
    const spineSCurve = isUmpire
      ? Math.sin(tv * Math.PI * 1.6) * 0.006
      : Math.sin((tv - 0.18) * Math.PI * 1.45) * 0.011;

    // Smooth 3-bone weights: lock lower hem (tv <= 0.11) 100% to pelvis bone (0) so twists never expose waist gaps!
    let w0 = 0;
    let w1 = 0;
    let w2 = 0;
    if (tv <= 0.11) {
      w0 = 1;
    } else if (tv <= 0.24) {
      w1 = smoothstep(0.11, 0.24, tv) * 0.48;
      w0 = 1 - w1;
    } else if (tv <= 0.52) {
      const blendSpine = smoothstep(0.24, 0.38, tv);
      const blendChest = smoothstep(0.36, 0.52, tv) * 0.65;
      w0 = (1 - blendSpine) * 0.52;
      w2 = blendChest;
      w1 = Math.max(0, 1 - w0 - w2);
    } else {
      w1 = (1 - smoothstep(0.52, 0.68, tv)) * 0.35;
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

      // Natural subtle tucked jersey fabric pleats near waist hem (t = 0.04..0.24)
      const waistFoldEnv = !isUmpire && tv > 0.04 && tv < 0.25 ? Math.sin(((tv - 0.04) / 0.21) * Math.PI) : 0;
      const waistFold = waistFoldEnv * 0.0028 * Math.cos(phi * 6.0);

      let px = rx * sinP;
      let pz = rz * cosP;

      if (isBatter) {
        // Batter local frame: +X is chest front (sinP > 0), -X is back (sinP < 0), ±Z are shoulders (cosP)
        const chestBand = tv >= 0.44 && tv <= 0.82 ? Math.sin(((tv - 0.44) / 0.38) * Math.PI) : 0;
        const pecFullness = sinP > 0 ? 0.014 * chestBand * Math.pow(sinP, 0.85) * (0.72 + 0.28 * Math.abs(cosP)) : 0;
        const sternumValley = sinP > 0.72 && Math.abs(cosP) < 0.35 ? -0.004 * chestBand * (1 - Math.abs(cosP) / 0.35) : 0;
        const backBand = tv >= 0.46 && tv <= 0.86 ? Math.sin(((tv - 0.46) / 0.40) * Math.PI) : 0;
        const scapulaContour = sinP < 0 ? -0.012 * backBand * (-sinP) * (0.65 + 0.35 * Math.sin(Math.abs(cosP) * Math.PI)) : 0;
        const lumbarHollow = sinP < -0.35 && tv >= 0.14 && tv <= 0.42 ? 0.004 * Math.sin(((tv - 0.14) / 0.28) * Math.PI) * (-sinP) : 0;
        const deltoidBridge = tv >= 0.60 && tv <= 0.86 ? 0.010 * Math.sin(((tv - 0.60) / 0.26) * Math.PI) * Math.pow(Math.abs(cosP), 2.2) : 0;
        px = (rx + waistFold) * sinP + spineSCurve * 0.45 + pecFullness + sternumValley + scapulaContour + lumbarHollow;
        pz = (rz + waistFold + deltoidBridge) * cosP;
      } else if (!isUmpire) {
        // Standard human cricketer frame (Bowler, Keeper, Fielders): +Z is chest front (cosP > 0), -Z is back (cosP < 0), ±X are shoulders (sinP)
        const chestBand = tv >= 0.45 && tv <= 0.82 ? Math.sin(((tv - 0.45) / 0.37) * Math.PI) : 0;
        const pecFullness = cosP > 0 ? 0.014 * chestBand * Math.pow(cosP, 0.85) * (0.72 + 0.28 * Math.abs(sinP)) : 0;
        const sternumValley = cosP > 0.72 && Math.abs(sinP) < 0.35 ? -0.0045 * chestBand * (1 - Math.abs(sinP) / 0.35) : 0;
        const backBand = tv >= 0.48 && tv <= 0.85 ? Math.sin(((tv - 0.48) / 0.37) * Math.PI) : 0;
        const scapulaContour = cosP < 0 ? -0.0095 * backBand * (-cosP) * (0.55 + 0.45 * Math.sin(Math.abs(sinP) * Math.PI)) : 0;
        const lumbarHollow = cosP < -0.35 && tv >= 0.14 && tv <= 0.45 ? 0.0085 * Math.sin(((tv - 0.14) / 0.31) * Math.PI) * (-cosP) : 0;
        const deltoidBridge = tv >= 0.60 && tv <= 0.86 ? 0.010 * Math.sin(((tv - 0.60) / 0.26) * Math.PI) * Math.pow(Math.abs(sinP), 2.2) : 0;
        px = (rx + waistFold + deltoidBridge) * sinP;
        pz = (rz + waistFold) * cosP + spineSCurve + pecFullness + sternumValley + scapulaContour + lumbarHollow;
      } else {
        // Tailored umpire blazer coat
        const shoulderPad = tv >= 0.68 && tv <= 0.86 ? 0.007 * Math.sin(((tv - 0.68) / 0.18) * Math.PI) * Math.pow(Math.abs(sinP), 2) : 0;
        px = (rx + shoulderPad) * sinP;
        pz = rz * cosP + spineSCurve;
      }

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
  radialSegments = 16,
  verticalSegments = 18,
  sleeveSplitFrac = 0,
} = {}) {
  const rSegs = Math.max(8, Math.floor(radialSegments));
  const vSegs = Math.max(6, Math.floor(verticalSegments));
  const totalLen = Math.max(0.1, upperLen + lowerLen);
  const jointT = upperLen / totalLen;

  const hasSleeveSplit = sleeveSplitFrac > 0.05 && sleeveSplitFrac < 0.95;

  const sampleRadius = (t) => {
    if (t <= jointT) {
      const u = t / Math.max(1e-4, jointT);
      if (u < 0.22) {
        // Rounded deltoid shoulder cap fullness bridging seamlessly into torso socket
        return THREE.MathUtils.lerp(upperRadiusTop * 1.08, upperRadiusTop * 1.02, smoothstep(0, 0.22, u));
      }
      if (u < 0.56) {
        // Natural biceps/triceps belly fullness
        const belly = 0.0022 * Math.sin(((u - 0.22) / 0.34) * Math.PI);
        return THREE.MathUtils.lerp(upperRadiusTop * 1.02, upperRadiusMid, smoothstep(0.22, 0.56, u)) + belly;
      }
      return THREE.MathUtils.lerp(upperRadiusMid, jointRadius, smoothstep(0.56, 1.0, u));
    }
    const u = (t - jointT) / Math.max(1e-4, 1 - jointT);
    let baseLower;
    if (u < 0.34) {
      // Defined brachioradialis / calf belly fullness just below joint
      const swell = (hasSleeveSplit ? 0.0032 : 0.0022) * Math.sin((u / 0.34) * Math.PI);
      baseLower = THREE.MathUtils.lerp(jointRadius, lowerRadiusMid, smoothstep(0, 0.34, u)) + swell;
    } else {
      baseLower = THREE.MathUtils.lerp(lowerRadiusMid, lowerRadiusEnd, smoothstep(0.34, 1.0, u));
    }
    // Defined terry-cloth wrist sweatband profile near lower forearm cuff on sleeved arms
    if (hasSleeveSplit && u >= 0.74 && u <= 0.95) {
      const bandBell = Math.sin(((u - 0.74) / 0.21) * Math.PI);
      baseLower += 0.003 * bandBell;
    }
    return baseLower;
  };

  // Build exact row t-stops; if sleeveSplitFrac > 0, insert a crisp physical sleeve cuff hem + inward tuck ring
  const rowTs = [];
  for (let r = 0; r <= vSegs; r += 1) {
    rowTs.push(r / vSegs);
  }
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
      const nextT = rowTs[splitRow + 1];
      const cuffTuckT = Math.min(nextT - 1e-4, sleeveSplitFrac + 0.008);
      if (cuffTuckT > sleeveSplitFrac + 1e-4) {
        rowTs.splice(splitRow + 1, 0, cuffTuckT);
      }
    }
  }

  const cols = rSegs + 1;
  const rows = rowTs.length;
  const effectiveVSegs = rows - 1;
  const vertCount = cols * rows;
  const positions = new Float32Array(vertCount * 3);
  const normals = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const skinIndices = new Uint16Array(vertCount * 4);
  const skinWeights = new Float32Array(vertCount * 4);

  for (let r = 0; r < rows; r += 1) {
    const t = rowTs[r];
    const y = -t * totalLen;
    let rad = sampleRadius(t);
    if (splitRow > 0) {
      if (r <= splitRow) {
        // Subtle outward tailored sleeve fabric drape right into the cuff hem
        const cuffFlare = smoothstep(Math.max(0, sleeveSplitFrac - 0.12), sleeveSplitFrac, t);
        rad += 0.0044 * cuffFlare;
      } else if (r === splitRow + 1) {
        // Bare bicep emerges snugly from underneath the sleeve cuff opening
        rad = Math.max(0.012, rad - 0.0016);
      }
    }

    // Anatomical non-cylindrical cross-section ratios (deltoid oval -> biceps/triceps -> elliptical wrist)
    const wristFactor = smoothstep(jointT + (1 - jointT) * 0.55, 1.0, t);
    const upperMidFactor = t < jointT ? Math.sin((t / Math.max(1e-4, jointT)) * Math.PI) : 0;
    const elbowFactor = Math.exp(-Math.pow((t - jointT) / 0.08, 2));
    const scaleX = 1.0 + 0.14 * wristFactor - 0.04 * upperMidFactor;
    const scaleZ = 1.0 - 0.16 * wristFactor + 0.06 * upperMidFactor;

    // Smooth joint blend across ±18% around jointT (eliminates robotic elbow pinching!)
    const wLower = smoothstep(Math.max(0, jointT - 0.18), Math.min(1, jointT + 0.18), t);
    const wUpper = 1 - wLower;

    for (let c = 0; c < cols; c += 1) {
      const u = c / rSegs;
      const phi = u * Math.PI * 2;
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);
      const idx = r * cols + c;

      // Subtle biceps anterior peak & olecranon elbow contour
      const muscleContour = upperMidFactor * 0.0032 * Math.max(0, cosP) - elbowFactor * 0.0022 * Math.max(0, cosP) + elbowFactor * 0.0028 * Math.max(0, -cosP);
      const px = rad * scaleX * sinP;
      const pz = (rad * scaleZ + muscleContour) * cosP;

      positions[idx * 3] = px;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = pz;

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
  for (let r = 0; r < effectiveVSegs; r += 1) {
    for (let c = 0; c < rSegs; c += 1) {
      const a = r * cols + c;
      const b = r * cols + c + 1;
      const d = (r + 1) * cols + c;
      const e = (r + 1) * cols + c + 1;
      // Reverse tri winding because row 0 (top) goes down to row effectiveVSegs (bottom):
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
    // Include the cuff-hem underside step ring inside Group 0 (jersey cuff) so the hem lip shows fabric thickness
    const sleeveEndRow = Math.min(effectiveVSegs - 1, splitRow + 1);
    const splitIndexOffset = sleeveEndRow * indicesPerRow;
    geo.clearGroups();
    geo.addGroup(0, splitIndexOffset, 0);
    geo.addGroup(splitIndexOffset, indices.length - splitIndexOffset, 1);
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpts an anatomical athletic human head SphereGeometry (recessed orbital eye sockets,
 * integrated brow ridge, sculpted nasal bridge & tip, zygomatic cheekbones, crisp jawline
 * & chin projection, narrow temples, occipital cranium curve) while preserving exact
 * spherical UVs so `createHumanFaceTexture` aligns seamlessly on `u = 0.5`.
 */
export function createSculptedHeadGeometry(radius = 0.102, phiStart = -Math.PI / 2) {
  const geo = new THREE.SphereGeometry(radius, 28, 22, phiStart);
  const pos = geo.attributes.position;
  if (!pos) return geo;

  // Forward hemisphere direction based on phiStart:
  // phiStart = -Math.PI / 2 -> u=0.5 faces +Z (+1); phiStart = Math.PI / 2 -> u=0.5 faces -Z (-1)
  const forwardZSign = Math.cos(phiStart + Math.PI) >= 0 ? 1 : -1;

  for (let i = 0; i < pos.count; i += 1) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const safeR = Math.max(1e-4, radius);
    const nx = x / safeR;
    const ny = y / safeR;
    const nzForward = (z * forwardZSign) / safeR;
    const ax = Math.abs(nx);

    // Anatomical cranium silhouette: slim temples, athletic cranial height, natural front-to-back depth
    const templePinch = ny > 0.05 && ny < 0.55 && ax > 0.55 ? 0.045 * Math.sin(((ny - 0.05) / 0.5) * Math.PI) : 0;
    x *= 0.875 - templePinch;
    y *= 1.085;

    // Defined masculine/athletic jawline, gonial angle & forward chin eminence on lower face
    if (ny < -0.16) {
      const jawFactor = Math.min(1, (-ny - 0.16) / 0.84);
      const jawTaper = 0.28 * Math.pow(jawFactor, 1.15);
      x *= 1 - jawTaper;
      if (nzForward > 0.12) {
        const chinFocus = Math.exp(-Math.pow(nx / 0.34, 2));
        z += forwardZSign * radius * (0.048 + 0.044 * chinFocus) * jawFactor * (1 - jawFactor * 0.42);
      } else {
        // Clean sub-mental underside tuck curving smoothly into top of neck
        z *= 1 - 0.16 * jawFactor;
      }
    }

    if (nzForward > 0.22) {
      const frontMask = smoothstep(0.22, 0.62, nzForward);

      // Integrated sculpted brow ridge (eliminates blocky box brow bars!)
      const browBand = Math.exp(-Math.pow((ny - 0.15) / 0.095, 2)) * Math.exp(-Math.pow(ax / 0.56, 2.4));
      z += forwardZSign * radius * 0.042 * browBand * frontMask;

      // Subtle recessed orbital eye sockets centered around ±20 deg (ax ~ 0.31, ny ~ 0.02)
      const eyeDist = Math.hypot((ax - 0.31) / 0.19, (ny - 0.02) / 0.13);
      if (eyeDist < 1.0) {
        const socketDepth = Math.cos(eyeDist * Math.PI * 0.5);
        z -= forwardZSign * radius * 0.044 * socketDepth * socketDepth * frontMask;
      }

      // Integrated sculpted nasal bridge & tip emerging cleanly from face mesh
      if (ax < 0.19 && ny > -0.28 && ny < 0.1) {
        const noseSide = Math.cos((ax / 0.19) * Math.PI * 0.5);
        const noseVert = smoothstep(-0.28, -0.17, ny) * (1 - smoothstep(-0.14, 0.1, ny) * 0.55);
        z += forwardZSign * radius * 0.11 * noseSide * noseSide * noseVert * frontMask;
      }

      // Zygomatic cheekbone fullness & athletic lower-cheek plane
      const cheekBone = Math.exp(-Math.pow((ax - 0.46) / 0.22, 2)) * Math.exp(-Math.pow((ny + 0.12) / 0.14, 2));
      z += forwardZSign * radius * 0.032 * cheekBone * frontMask;
      x += Math.sign(nx) * radius * 0.018 * cheekBone * frontMask;

      // Subtle lip / dental cylinder projection around mouth (ny ~ -0.37)
      const lipMound = Math.exp(-Math.pow(ax / 0.28, 2)) * Math.exp(-Math.pow((ny + 0.37) / 0.11, 2));
      z += forwardZSign * radius * 0.034 * lipMound * frontMask;
    } else if (nzForward < -0.32 && ny > -0.16 && ny < 0.6) {
      // Natural occipital skull fullness at back of head
      const occ = Math.sin(((ny + 0.16) / 0.76) * Math.PI);
      z -= forwardZSign * radius * 0.036 * occ;
    }

    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Aligns a standalone wrist cuff/joint mesh seamlessly along the active forearm bone axis
 * directly into the glove cuff anchor (eliminates vertical cylinder kinks at the batter's wrists!).
 * Strictly zero per-frame heap allocations.
 */
export function orientWristToForearm(elbowBone, wristMesh, lowerLen = 0.3, wristWorldPos = null) {
  if (!elbowBone || !wristMesh) return;
  elbowBone.getWorldPosition(_tmpWristA);
  if (wristWorldPos && Number.isFinite(wristWorldPos.x)) {
    _tmpWristB.copy(wristWorldPos);
  } else {
    _tmpWristB.set(0, -lowerLen, 0).applyMatrix4(elbowBone.matrixWorld);
  }
  _tmpWristDir.subVectors(_tmpWristB, _tmpWristA);
  if (_tmpWristDir.lengthSq() > 1e-6) {
    _tmpWristDir.normalize();
    wristMesh.position.copy(_tmpWristB);
    wristMesh.quaternion.setFromUnitVectors(UP_AXIS, _tmpWristDir);
  }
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
 * centered around `padGroup` local origin (`y = -0.215` ankle instep up to `y = +0.315` top-hat wing),
 * with 7 vertical cane flutes on the lower shin, 3 sculpted horizontal knee-roll bolsters,
 * contoured top-hat knee arch, and snug wrap wings hugging the calf cleanly.
 */
export function createSculptedBattingPadGeometry({
  radialSegments = 20,
  verticalSegments = 24,
} = {}) {
  const rSegs = Math.max(10, Math.floor(radialSegments));
  const vSegs = Math.max(8, Math.floor(verticalSegments));
  const yMin = -0.215;
  const yMax = 0.315;
  const cols = rSegs + 1;
  const rows = vSegs + 1;
  const vertCount = cols * rows;
  const positions = new Float32Array(vertCount * 3);
  const normals = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);

  for (let r = 0; r < rows; r += 1) {
    const tv = r / vSegs;
    const baseY = THREE.MathUtils.lerp(yMin, yMax, tv);

    // Tightly contoured shin -> 3 sculpted knee rolls (0.54..0.77) -> raised top-hat thigh arch
    // Calibrated flush to r = 0.084 calf straps so straps hug with zero floating gaps or clipping
    const frontR = tv < 0.2
      ? THREE.MathUtils.lerp(0.072, 0.080, tv / 0.2)
      : tv < 0.75
        ? THREE.MathUtils.lerp(0.080, 0.0835, (tv - 0.2) / 0.55)
        : THREE.MathUtils.lerp(0.0835, 0.067, smoothstep(0.75, 1.0, tv));
    const widthR = tv < 0.22
      ? THREE.MathUtils.lerp(0.073, 0.081, tv / 0.22)
      : tv < 0.77
        ? THREE.MathUtils.lerp(0.081, 0.084, (tv - 0.22) / 0.55)
        : THREE.MathUtils.lerp(0.084, 0.065, smoothstep(0.77, 1.0, tv));

    // 3 horizontal knee-roll bolster cushions across tv = 0.54..0.77
    const inKneeRollBand = tv >= 0.53 && tv <= 0.77;
    const kneeBandU = inKneeRollBand ? (tv - 0.53) / 0.24 : 0;
    const kneeRollBolster = inKneeRollBand
      ? 0.0052 * Math.abs(Math.sin(kneeBandU * Math.PI * 3)) - 0.0014
      : 0;
    const caneBandWeight = 1 - smoothstep(0.49, 0.56, tv);

    for (let c = 0; c < cols; c += 1) {
      const tu = c / rSegs;
      const idx = r * cols + c;
      // Closed cross-section ring: front 0..0.64 sweeps -99 deg .. +99 deg with contoured side wrap wings
      // hugging past calf sides; rear 0.64..1.0 closes cleanly along the calf contour
      let x;
      let z;
      let nx;
      let nz;
      if (tu <= 0.64) {
        const s = tu / 0.64;
        const theta = THREE.MathUtils.lerp(-Math.PI * 0.55, Math.PI * 0.55, s);
        const centerFocus = 1 - Math.abs(s - 0.5) * 0.72;
        const caneFlute = 0.0048 * Math.cos(s * Math.PI * 3 * 2) * centerFocus * caneBandWeight;
        const rollBoost = kneeRollBolster * Math.max(0, Math.cos(theta * 0.85));
        // Side wrap wings curve snugly around outer & inner shin borders
        const wingWrap = Math.pow(Math.abs(s - 0.5) * 2, 2.2) * 0.0035 * (1 - smoothstep(0.78, 1.0, tv));
        const radBoost = Math.max(0, caneFlute) + rollBoost;
        x = (frontR + radBoost) * Math.cos(theta) + 0.002 - wingWrap * 0.45;
        z = (widthR + wingWrap) * Math.sin(theta);
        nx = Math.cos(theta);
        nz = Math.sin(theta);
      } else {
        const s = (tu - 0.64) / 0.36;
        const theta = THREE.MathUtils.lerp(Math.PI * 0.55, -Math.PI * 0.55, s);
        const backWrap = Math.cos(s * Math.PI - Math.PI * 0.5);
        x = frontR * 0.25 * Math.cos(theta) - 0.016 * backWrap;
        z = widthR * 0.94 * Math.sin(theta);
        nx = -Math.cos(theta);
        nz = -Math.sin(theta);
      }

      // Rounded top-hat arch above knee center & sculpted boot-cut ankle instep cutaway at bottom
      const frontWeight = Math.max(0, Math.min(1, x / Math.max(0.02, frontR)));
      const topArchLift = tv > 0.74 ? Math.sin(((tv - 0.74) / 0.26) * Math.PI * 0.5) * 0.021 * frontWeight : 0;
      const instepLift = tv < 0.15 ? (1 - tv / 0.15) * 0.016 * frontWeight : 0;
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
 * Internal helper: merges an array of BufferGeometries (position, normal, uv, index)
 * into one single indexed BufferGeometry and disposes the temporary parts.
 */
function mergeSimpleGeometries(parts) {
  let totalVerts = 0;
  let totalIndices = 0;
  const normalized = parts.map((raw) => {
    const g = raw.index ? raw : raw.clone();
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    const pos = g.getAttribute('position');
    const count = pos ? pos.count : 0;
    const idxAttr = g.getIndex();
    const idxCount = idxAttr ? idxAttr.count : count;
    totalVerts += count;
    totalIndices += idxCount;
    return { g, count, idxAttr, idxCount };
  });

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const indices = new Uint32Array(totalIndices);

  let vOffset = 0;
  let iOffset = 0;
  for (const item of normalized) {
    const { g, count, idxAttr } = item;
    const pos = g.getAttribute('position');
    const norm = g.getAttribute('normal');
    const uv = g.getAttribute('uv');
    for (let i = 0; i < count; i += 1) {
      const dst3 = (vOffset + i) * 3;
      const dst2 = (vOffset + i) * 2;
      positions[dst3] = pos.getX(i);
      positions[dst3 + 1] = pos.getY(i);
      positions[dst3 + 2] = pos.getZ(i);
      normals[dst3] = norm ? norm.getX(i) : 0;
      normals[dst3 + 1] = norm ? norm.getY(i) : 1;
      normals[dst3 + 2] = norm ? norm.getZ(i) : 0;
      uvs[dst2] = uv ? uv.getX(i) : 0;
      uvs[dst2 + 1] = uv ? uv.getY(i) : 0;
    }
    if (idxAttr) {
      for (let i = 0; i < idxAttr.count; i += 1) {
        indices[iOffset + i] = idxAttr.getX(i) + vOffset;
      }
      iOffset += idxAttr.count;
    } else {
      for (let i = 0; i < count; i += 1) {
        indices[iOffset + i] = vOffset + i;
      }
      iOffset += count;
    }
    vOffset += count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  merged.setIndex(new THREE.BufferAttribute(indices, 1));
  merged.computeVertexNormals();
  return merged;
}

/**
 * Generates a curved, cupped leather wicketkeeping gauntlet with flared wrist cuff,
 * contoured finger bolsters, opposable thumb, and recessed catching webbing
 * (replaces flat box paddles). Local origin is at the wrist; palm faces +Z, fingers extend -Y.
 */
export function createSculptedKeeperGauntletGeometry({ isLeft = false } = {}) {
  const thumbSign = isLeft ? -1 : 1;
  const parts = [];

  // 1. Curved cupped palm + finger shell (concave catching pocket on +Z, ribbed backhand on -Z)
  const palmGeo = new THREE.SphereGeometry(0.068, 16, 12);
  palmGeo.scale(0.92, 1.24, 0.48);
  const pPos = palmGeo.attributes.position;
  for (let i = 0; i < pPos.count; i += 1) {
    let x = pPos.getX(i);
    let y = pPos.getY(i);
    let z = pPos.getZ(i);
    const yn = THREE.MathUtils.clamp((y + 0.084) / 0.168, 0, 1); // 0 = fingertip, 1 = wrist
    const xn = THREE.MathUtils.clamp(x / 0.062, -1, 1);
    // Widen across the knuckles/catching pocket and curve fingertips forward (+Z) into a natural cup
    const widthCurve = 0.84 + 0.24 * Math.sin(yn * Math.PI);
    x *= widthCurve;
    const cupCurl = (1 - yn) * (1 - yn) * 0.028 + (xn * xn) * 0.014;
    if (z > 0) {
      // Concave inner palm pocket
      z = z * 0.72 + cupCurl - (1 - xn * xn) * Math.sin(yn * Math.PI) * 0.012;
    } else {
      // Sculpted padded backhand with subtle 4-finger leather flutes
      const fingerRib = 0.004 * Math.cos(xn * Math.PI * 3.5) * (1 - yn * 0.55);
      z = z + cupCurl * 0.82 - Math.max(0, fingerRib);
    }
    pPos.setXYZ(i, x, y - 0.056, z + 0.016);
  }
  pPos.needsUpdate = true;
  palmGeo.computeVertexNormals();
  parts.push(palmGeo);

  // 2. Flared protective leather wrist gauntlet cuff
  const cuffGeo = new THREE.CylinderGeometry(0.056, 0.048, 0.095, 14, 4);
  cuffGeo.scale(1.04, 1.0, 0.84);
  cuffGeo.translate(0, 0.044, 0.004);
  parts.push(cuffGeo);

  // 3. Curved opposable padded thumb bolster
  const thumbGeo = new THREE.CapsuleGeometry(0.021, 0.062, 5, 10);
  thumbGeo.rotateZ(thumbSign * 0.42);
  thumbGeo.rotateX(0.32);
  thumbGeo.translate(thumbSign * 0.064, -0.044, 0.032);
  parts.push(thumbGeo);

  // 4. Recessed curved leather catching webbing connecting thumb to index finger edge
  const webGeo = new THREE.PlaneGeometry(0.046, 0.068, 4, 4);
  const wPos = webGeo.attributes.position;
  for (let i = 0; i < wPos.count; i += 1) {
    const wx = wPos.getX(i);
    const wy = wPos.getY(i);
    const bowl = -0.010 * (1 - (wx / 0.024) * (wx / 0.024)) * (1 - (wy / 0.035) * (wy / 0.035));
    wPos.setZ(i, bowl);
  }
  wPos.needsUpdate = true;
  webGeo.rotateY(thumbSign * -0.35);
  webGeo.translate(thumbSign * 0.046, -0.048, 0.028);
  // Duplicate back face of webbing so it is solid from both front and behind
  const webBack = webGeo.clone();
  const wbIdx = webBack.getIndex();
  for (let i = 0; i < wbIdx.count; i += 3) {
    const b = wbIdx.getX(i + 1);
    const c = wbIdx.getX(i + 2);
    wbIdx.setX(i + 1, c);
    wbIdx.setX(i + 2, b);
  }
  webBack.translate(0, 0, -0.004);
  parts.push(webGeo, webBack);

  return mergeSimpleGeometries(parts);
}

/**
 * Generates a single merged international split-finger cricket batting glove BufferGeometry
 * with contoured Pittards palm wrap, 4 segmented sausage-roll finger bolsters (2 knuckle breaks),
 * side lead-finger impact bar, 2-piece articulated thumb guard, and angled terry-cloth wrist cuff.
 */
export function createBattingGloveGeometry({ isTopHand = true } = {}) {
  const parts = [];
  const handSign = isTopHand ? 1 : -1;

  // 1. Contoured grip palm shell wrapped around the willow handle
  const palmGeo = new THREE.CapsuleGeometry(0.041, 0.058, 6, 12);
  palmGeo.rotateZ(Math.PI / 2);
  palmGeo.scale(1.02, 0.96, 0.88);
  parts.push(palmGeo);

  // 2. Sculpted rounded two-tier dorsal backhand impact cushions (replaces boxy slabs!)
  const dorsalLower = new THREE.SphereGeometry(0.034, 12, 8);
  dorsalLower.scale(0.95, 0.72, 0.46);
  dorsalLower.translate(0.008, -0.02, -0.029);
  parts.push(dorsalLower);

  const dorsalUpper = new THREE.SphereGeometry(0.035, 12, 8);
  dorsalUpper.scale(0.98, 0.74, 0.48);
  dorsalUpper.rotateX(-0.08);
  dorsalUpper.translate(0.009, 0.023, -0.03);
  parts.push(dorsalUpper);

  // 3. Four crisp split-finger sausage-roll bolsters (proximal + distal knuckle segments)
  for (let f = 0; f < 4; f += 1) {
    const fy = -0.034 + f * 0.0225;
    const proxRoll = new THREE.CapsuleGeometry(0.0135, 0.028, 4, 8);
    proxRoll.rotateZ(Math.PI / 2);
    proxRoll.translate(0.006, fy, -0.038);
    parts.push(proxRoll);

    const distRoll = new THREE.CapsuleGeometry(0.0125, 0.024, 4, 8);
    distRoll.rotateZ(Math.PI / 2);
    distRoll.rotateY(-0.24);
    distRoll.translate(0.028, fy, -0.033);
    parts.push(distRoll);
  }

  // 4. Lead index-finger side protection sausage bar
  const sideBar = new THREE.CapsuleGeometry(0.011, 0.052, 4, 8);
  sideBar.rotateZ(Math.PI / 2);
  sideBar.translate(0.012, handSign * 0.044, -0.02);
  parts.push(sideBar);

  // 5. Two-piece articulated opposable thumb bolster
  const thumbBase = new THREE.CapsuleGeometry(0.0145, 0.026, 4, 8);
  thumbBase.rotateX(handSign * -0.52);
  thumbBase.translate(0.014, -handSign * 0.024, 0.028);
  parts.push(thumbBase);

  const thumbTip = new THREE.CapsuleGeometry(0.013, 0.022, 4, 8);
  thumbTip.rotateX(handSign * -0.68);
  thumbTip.translate(0.022, -handSign * 0.04, 0.038);
  parts.push(thumbTip);

  // 6. Angled elasticated wrist sweatband cuff
  const cuffZ = isTopHand ? -0.016 : 0.018;
  const cuffGeo = new THREE.CylinderGeometry(0.047, 0.043, 0.054, 14, 1);
  cuffGeo.rotateZ(Math.PI / 2);
  cuffGeo.rotateY(isTopHand ? -0.25 : 0.25);
  cuffGeo.translate(-0.046, 0, cuffZ);
  parts.push(cuffGeo);

  return mergeSimpleGeometries(parts);
}

/**
 * Generates a sculpted modern international cricket batting helmet shell BufferGeometry
 * (aerodynamic twin-ridge vented crown, contoured temple & ear guards with acoustic port recess,
 * stiff curved front visor peak, and ICC rear honeycomb neck stem-guard).
 * Local forward is `-Z` (matching `batterHead`).
 */
export function createSculptedBattingHelmetGeometry() {
  const parts = [];

  // 1. Contoured Masuri/Shrey aerodynamic dome crown with twin vent channels & brow contour
  const shellGeo = new THREE.SphereGeometry(0.128, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.63);
  const sPos = shellGeo.attributes.position;
  for (let i = 0; i < sPos.count; i += 1) {
    let x = sPos.getX(i);
    let y = sPos.getY(i);
    let z = sPos.getZ(i);
    const yn = THREE.MathUtils.clamp(y / 0.128, 0, 1);
    x *= 0.94;
    z *= 1.05;
    if (yn > 0.52) {
      const ridge = Math.cos((x / 0.064) * Math.PI * 2) * 0.0034 * ((yn - 0.52) / 0.48);
      y += Math.max(-0.0022, ridge);
    }
    sPos.setXYZ(i, x, y + 0.018, z);
  }
  sPos.needsUpdate = true;
  shellGeo.computeVertexNormals();
  parts.push(shellGeo);

  // 2. Swept curved protective sun visor peak over `-Z` brow
  const peakGeo = new THREE.CylinderGeometry(0.134, 0.148, 0.015, 18, 1, false, Math.PI - 0.8, 1.6);
  peakGeo.rotateX(0.05);
  peakGeo.translate(0, 0.044, -0.05);
  parts.push(peakGeo);

  // 3. Organically curved left & right temple/ear guards hugging the jawline (zero sharp box edges!)
  for (const side of [-1, 1]) {
    const earGuard = new THREE.SphereGeometry(0.052, 12, 10);
    earGuard.scale(0.36, 1.06, 0.92);
    const ePos = earGuard.attributes.position;
    for (let i = 0; i < ePos.count; i += 1) {
      const ex = ePos.getX(i);
      const ey = ePos.getY(i);
      const ez = ePos.getZ(i);
      const jawTaper = ey < 0 ? (-ey / 0.055) : 0;
      ePos.setX(i, ex - side * jawTaper * 0.014);
      ePos.setZ(i, ez - jawTaper * 0.016);
    }
    ePos.needsUpdate = true;
    earGuard.computeVertexNormals();
    earGuard.rotateZ(side * -0.12);
    earGuard.translate(side * 0.11, -0.026, 0.006);
    parts.push(earGuard);
  }

  // 4. Rear ICC neck stem-guard shield
  const stemGeo = new THREE.CylinderGeometry(0.086, 0.096, 0.068, 14, 1, false, -0.68, 1.36);
  stemGeo.translate(0, -0.054, 0.042);
  parts.push(stemGeo);

  return mergeSimpleGeometries(parts);
}

/**
 * Generates a refined pressed Grade-1 English willow cricket bat blade BufferGeometry
 * (`0` at toe up to `0.73m` at shoulder + integrated rubber grip cone transition to `0.755m`),
 * featuring a crisp flat pressed face, pronounced sweet-spot spine swell (`normY ~ 0.34`),
 * scalloped concaved edges, duck-bill toe taper, and smooth V-splice shoulder transition.
 */
export function createSculptedWillowBatGeometry() {
  const halfW = 0.059;
  const shape = new THREE.Shape();
  // Flat pressed hitting face at y = +0.016 (after -PI/2 X-rotation -> local -Z/+Z face)
  shape.moveTo(-halfW, 0.016);
  shape.lineTo(halfW, 0.016);
  shape.quadraticCurveTo(halfW + 0.0032, 0.016, halfW + 0.0032, 0.007);
  // Crisp substantive modern edge profile (~38mm edge -> ~63mm pronounced spine peak)
  shape.lineTo(halfW, -0.013);
  shape.quadraticCurveTo(0.028, -0.030, 0.007, -0.045);
  shape.quadraticCurveTo(0, -0.048, -0.007, -0.045);
  shape.quadraticCurveTo(-0.028, -0.030, -halfW, -0.013);
  shape.lineTo(-(halfW + 0.0032), 0.007);
  shape.quadraticCurveTo(-(halfW + 0.0032), 0.016, -halfW, 0.016);

  const bladeHeight = 0.73;
  const bladeGeo = new THREE.ExtrudeGeometry(shape, {
    depth: bladeHeight,
    bevelEnabled: true,
    bevelThickness: 0.0035,
    bevelSize: 0.0025,
    bevelSegments: 1,
    steps: 10,
  });
  bladeGeo.rotateX(-Math.PI / 2);

  const pos = bladeGeo.attributes.position;
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i += 1) {
    let x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i);
    const normY = Math.max(0, Math.min(1, y / bladeHeight));

    // Rounded toe corner taper at normY < 0.06
    if (normY < 0.06) {
      const toeT = 1 - normY / 0.06;
      x *= 1 - toeT * toeT * 0.14;
      if (z > 0) z *= 1 - toeT * 0.24;
    }

    // Clean shoulder taper into cane handle splice above normY > 0.76
    if (normY > 0.76) {
      const shoulderT = (normY - 0.76) / 0.24;
      const smoothS = shoulderT * shoulderT * (3 - 2 * shoulderT);
      x *= 1 - smoothS * 0.62;
      if (z > 0) z *= 1 - smoothS * 0.44;
    }

    // Pronounced sweet-spot spine swell peaking in the driving zone (normY ~ 0.34)
    if (z > 0) {
      const sweetSpotSwell = Math.exp(-Math.pow((normY - 0.34) / 0.27, 2));
      z *= 0.80 + sweetSpotSwell * 0.38;
    }

    pos.setXYZ(i, x, y, z);
    uvs[i * 2] = THREE.MathUtils.clamp((x + halfW + 0.006) / ((halfW + 0.006) * 2), 0, 1);
    uvs[i * 2 + 1] = normY;
  }
  pos.needsUpdate = true;
  bladeGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  bladeGeo.computeVertexNormals();

  // Molded rubber grip cone bridging blade shoulder splice seamlessly into cane handle
  const gripCone = new THREE.CylinderGeometry(0.021, 0.026, 0.036, 14, 1);
  gripCone.translate(0, bladeHeight + 0.016, 0.001);

  return mergeSimpleGeometries([bladeGeo, gripCone]);
}

/**
 * Generates a tailored lower umpire coat skirt geometry covering hips & upper thighs
 * (`y = +0.035` waist overlap down to `y = -0.32` mid-thigh hem) with a natural flare
 * and subtle front center walking vent. Aligns with `createSeamlessSkinnedTorsoGeometry` UVs.
 */
export function createUmpireCoatSkirtGeometry({
  radialSegments = 20,
  verticalSegments = 8,
} = {}) {
  const rSegs = Math.max(10, Math.floor(radialSegments));
  const vSegs = Math.max(4, Math.floor(verticalSegments));
  const yTop = 0.035;
  const yBottom = -0.32;
  const cols = rSegs + 1;
  const rows = vSegs + 1;
  const vertCount = cols * rows;
  const positions = new Float32Array(vertCount * 3);
  const normals = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);

  for (let r = 0; r < rows; r += 1) {
    const tv = r / vSegs; // 0 = bottom hem, 1 = waist overlap
    const y = THREE.MathUtils.lerp(yBottom, yTop, tv);
    const flare = 1 - smoothstep(0.0, 1.0, tv);
    const rx = THREE.MathUtils.lerp(0.194, 0.232, flare);
    const rz = THREE.MathUtils.lerp(0.150, 0.184, flare);

    for (let c = 0; c < cols; c += 1) {
      const u = c / rSegs;
      const phi = Math.PI + u * Math.PI * 2; // u = 0.5 -> +Z front
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);
      const idx = r * cols + c;

      // Subtle tailored front center vent lift & drape pleat near +Z (cosP > 0.85)
      const frontProximity = Math.max(0, (cosP - 0.82) / 0.18);
      const ventLift = frontProximity * (1 - tv) * 0.022;
      const drapeWave = 0.004 * Math.cos(phi * 4) * flare;

      positions[idx * 3] = (rx + drapeWave) * sinP;
      positions[idx * 3 + 1] = y + ventLift;
      positions[idx * 3 + 2] = (rz + drapeWave) * cosP;

      normals[idx * 3] = sinP;
      normals[idx * 3 + 1] = 0.08;
      normals[idx * 3 + 2] = cosP;

      uvs[idx * 2] = u;
      // Sample strictly from the spotless lower tailored hem band (v = 0.02..0.24) of umpire coat texture
      // so upper-chest lapels, tie, and pockets NEVER repeat onto the lower coat skirt!
      uvs[idx * 2 + 1] = THREE.MathUtils.lerp(0.02, 0.24, tv);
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
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a single merged low-poly seated human spectator silhouette (seated thighs/lap,
 * broad-shouldered torso, sculpted head, and distinct left/right arms — either cheering
 * overhead or resting/clapping forward) so instanced stadium crowds read as real humans,
 * never bowling pins. Anchored at y = 0 (seat base), facing +Z.
 */
export function createSeatedFanGeometry({ cheering = false } = {}) {
  const parts = [];

  // 1. Seated hips & forward-extending lap/thighs (12 tris)
  const lapGeo = new THREE.BoxGeometry(0.32, 0.14, 0.24, 1, 1, 1);
  lapGeo.translate(0, 0.09, 0.08);
  parts.push(lapGeo);

  // 2. Broad-shouldered human torso (tapered waist -> wide chest, open-ended 6-seg = 12 tris)
  const torsoGeo = new THREE.CylinderGeometry(0.19, 0.135, 0.42, 6, 1, true);
  torsoGeo.scale(1.06, 1.0, 0.58);
  torsoGeo.translate(0, 0.36, 0.0);
  parts.push(torsoGeo);

  // Broad shoulder cap silhouette (12 tris)
  const shoulderGeo = new THREE.BoxGeometry(0.39, 0.11, 0.14, 1, 1, 1);
  shoulderGeo.translate(0, 0.54, 0.0);
  parts.push(shoulderGeo);

  // 3. Low-poly sculpted human head (6x4 sphere = 36 tris)
  const headGeo = new THREE.SphereGeometry(0.096, 6, 4);
  headGeo.scale(0.92, 1.08, 0.96);
  headGeo.translate(0, 0.72, 0.01);
  parts.push(headGeo);

  // 4. Distinct left & right arms (4x12 = 48 tris; raised cheering V-arms vs active clapping/resting arms)
  for (const side of [-1, 1]) {
    if (cheering) {
      const upperArm = new THREE.BoxGeometry(0.078, 0.22, 0.078, 1, 1, 1);
      upperArm.rotateZ(side * -0.52);
      upperArm.rotateX(-0.22);
      upperArm.translate(side * 0.25, 0.64, 0.04);
      parts.push(upperArm);

      const forearm = new THREE.BoxGeometry(0.066, 0.21, 0.066, 1, 1, 1);
      forearm.rotateZ(side * -0.26);
      forearm.rotateX(-0.18);
      forearm.translate(side * 0.32, 0.84, 0.09);
      parts.push(forearm);
    } else {
      const upperArm = new THREE.BoxGeometry(0.078, 0.21, 0.078, 1, 1, 1);
      upperArm.rotateZ(side * 0.18);
      upperArm.rotateX(-0.26);
      upperArm.translate(side * 0.22, 0.43, 0.03);
      parts.push(upperArm);

      const forearm = new THREE.BoxGeometry(0.066, 0.19, 0.066, 1, 1, 1);
      forearm.rotateX(1.18);
      forearm.rotateZ(side * -0.35);
      forearm.translate(side * 0.17, 0.30, 0.15);
      parts.push(forearm);
    }
  }

  return mergeSimpleGeometries(parts);
}

/**
 * Generates a single merged stadium flagpole + brass finial orb + curved, wind-rippled
 * double-sided pennant cloth geometry (replaces flat floating rectangles).
 * Anchored cleanly at y = 0 (pole base); pennant flies along +X with S-wave Z ripple.
 */
export function createWavingFlagGeometry({
  poleHeight = 2.6,
  flagWidth = 1.15,
  flagHeight = 0.68,
  rippleAmp = 0.085,
  swallowtail = false,
} = {}) {
  const hPole = Math.max(0.6, Number(poleHeight) || 2.6);
  const fW = Math.max(0.25, Number(flagWidth) || 1.15);
  const fH = Math.max(0.18, Number(flagHeight) || 0.68);
  const amp = Number.isFinite(Number(rippleAmp)) ? Number(rippleAmp) : 0.085;
  const parts = [];

  // 1. Tapered flagpole mast
  const poleGeo = new THREE.CylinderGeometry(0.013, 0.025, hPole, 8, 1);
  poleGeo.translate(0, hPole * 0.5, 0);
  parts.push(poleGeo);

  // 2. Decorative finial orb atop pole
  const finialGeo = new THREE.SphereGeometry(0.034, 8, 6);
  finialGeo.translate(0, hPole + 0.026, 0);
  parts.push(finialGeo);

  // 3. Curved, wind-rippled double-sided pennant cloth
  const segX = 10;
  const segY = 4;
  const cols = segX + 1;
  const rows = segY + 1;
  const flagTopY = hPole - 0.06;

  const buildClothFace = (zOffset, flipWinding) => {
    const vertCount = cols * rows;
    const positions = new Float32Array(vertCount * 3);
    const normals = new Float32Array(vertCount * 3);
    const uvs = new Float32Array(vertCount * 2);

    for (let r = 0; r < rows; r += 1) {
      const v = r / segY; // 0 = bottom edge, 1 = top edge
      for (let c = 0; c < cols; c += 1) {
        const u = c / segX; // 0 = mast hoist, 1 = flying tip
        const idx = r * cols + c;

        // Taper pennant height toward the fly end + optional swallowtail V-notch
        const taper = 1 - u * 0.28;
        const notchShift = swallowtail && u > 0.72
          ? (1 - Math.abs(v - 0.5) * 2) * ((u - 0.72) / 0.28) * fW * 0.22
          : 0;
        const x = 0.016 + u * fW - notchShift;
        const droop = 0.09 * u * u * fH;
        const centerY = flagTopY - fH * 0.5 - droop;
        const y = centerY + (v - 0.5) * fH * taper;
        // Organic S-wave wind billow anchored at u = 0
        const wave = Math.sin(u * Math.PI * 2.15 + v * 0.45) * amp * Math.pow(u, 1.15);
        const z = wave + zOffset;

        positions[idx * 3] = x;
        positions[idx * 3 + 1] = y;
        positions[idx * 3 + 2] = z;

        normals[idx * 3] = 0;
        normals[idx * 3 + 1] = 0;
        normals[idx * 3 + 2] = flipWinding ? -1 : 1;

        uvs[idx * 2] = u;
        uvs[idx * 2 + 1] = v;
      }
    }

    const indices = [];
    for (let r = 0; r < segY; r += 1) {
      for (let c = 0; c < segX; c += 1) {
        const a = r * cols + c;
        const b = r * cols + c + 1;
        const d = (r + 1) * cols + c;
        const e = (r + 1) * cols + c + 1;
        if (flipWinding) {
          indices.push(a, d, b, b, d, e);
        } else {
          indices.push(a, b, d, b, e, d);
        }
      }
    }

    const clothGeo = new THREE.BufferGeometry();
    clothGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    clothGeo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    clothGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    clothGeo.setIndex(indices);
    clothGeo.computeVertexNormals();
    return clothGeo;
  };

  parts.push(buildClothFace(0.002, false));
  parts.push(buildClothFace(-0.002, true));

  return mergeSimpleGeometries(parts);
}

/* ============================================================================
 * SCULPTED NON-SKINNED ORGANIC HUMAN ANATOMY GEOMETRY DROP-INS
 * Zero extra GPU SkinnedMesh overhead (preserves strictly <= 5 SkinnedMesh cap):
 * replaces boxy/spherical/cylindrical robot primitives across Bowler, Keeper,
 * Fielders, Umpires, and Batter limbs/hands/hair/shades!
 * ============================================================================ */

/**
 * Generates an anatomically contoured athletic pelvis / hip trouser block bridging
 * waist hem smoothly into both hip sockets (glute seat curve, hip crest taper, zero sphere seam).
 */
export function createSculptedPelvisGeometry({ isBatter = false } = {}) {
  const geo = new THREE.SphereGeometry(0.145, 20, 14);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const yn = THREE.MathUtils.clamp(y / 0.145, -1, 1);
    if (isBatter) {
      // Side-on batter frame: width along Z, front-to-back along X (+X front, -X glutes)
      x *= 0.80;
      y *= 0.74;
      z *= 1.18;
      if (x < 0 && yn < 0.35 && yn > -0.65) {
        const glute = Math.sin(((yn + 0.65) / 1.0) * Math.PI) * (0.5 + 0.5 * Math.sin(Math.min(1, Math.abs(z) / 0.14) * Math.PI));
        x -= 0.018 * glute;
      }
      if (yn > 0.3) {
        const waistTaper = (yn - 0.3) / 0.7;
        z *= 1 - 0.14 * waistTaper;
        x *= 1 - 0.08 * waistTaper;
      }
    } else {
      // Standard cricketer frame: fuller athletic hip & waist overlap bridging torso hem into both thigh sockets cleanly
      x *= 1.18;
      y *= 0.86;
      z *= 0.86;
      if (z < 0 && yn < 0.35 && yn > -0.65) {
        const glute = Math.sin(((yn + 0.65) / 1.0) * Math.PI) * (0.5 + 0.5 * Math.sin(Math.min(1, Math.abs(x) / 0.14) * Math.PI));
        z -= 0.016 * glute;
      }
      if (yn > 0.35) {
        const waistTaper = (yn - 0.35) / 0.65;
        x *= 1 - 0.07 * waistTaper;
        z *= 1 - 0.05 * waistTaper;
      }
    }
    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates an asymmetric anatomically sculpted human thigh (quadriceps front curve,
 * hamstring posterior contour, smooth hip socket top & knee taper) spanning y = 0 down to y = -length.
 */
export function createSculptedHumanThighGeometry({
  length = 0.42,
  isBatter = false,
  radialSegments = 16,
  verticalSegments = 12,
} = {}) {
  const len = Math.max(0.2, Number(length) || 0.42);
  const rSegs = Math.max(8, Math.floor(radialSegments));
  const vSegs = Math.max(6, Math.floor(verticalSegments));
  const cols = rSegs + 1;
  const rows = vSegs + 1;
  const vertCount = cols * rows;
  const positions = new Float32Array(vertCount * 3);
  const normals = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);

  for (let r = 0; r < rows; r += 1) {
    const t = r / vSegs; // 0 = hip top, 1 = knee bottom
    const y = -t * len;
    // Athletic thigh taper: wide upper thigh -> fuller quad/hamstring mid -> sculpted knee
    const baseR = t < 0.28
      ? THREE.MathUtils.lerp(0.078, 0.084, smoothstep(0, 0.28, t))
      : THREE.MathUtils.lerp(0.084, 0.056, smoothstep(0.28, 1.0, t));
    const quadCurve = Math.sin(t * Math.PI) * 0.011;
    const hamCurve = Math.sin(Math.min(1, t * 1.15) * Math.PI) * 0.008;

    for (let c = 0; c < cols; c += 1) {
      const u = c / rSegs;
      const phi = u * Math.PI * 2;
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);
      const idx = r * cols + c;

      // Forward axis: +X when isBatter, +Z for standard rigs
      const fwd = isBatter ? sinP : cosP;
      const lat = isBatter ? cosP : sinP;
      const rFwd = baseR * 1.06 + (fwd > 0 ? quadCurve * fwd : hamCurve * (-fwd));
      const rLat = baseR * 0.94;

      const px = isBatter ? rFwd * sinP : rLat * sinP;
      const pz = isBatter ? rLat * cosP : rFwd * cosP;

      positions[idx * 3] = px;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = pz;
      normals[idx * 3] = sinP;
      normals[idx * 3 + 1] = 0;
      normals[idx * 3 + 2] = cosP;
      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = 1 - t;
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
 * Generates an asymmetric anatomically sculpted human lower leg (defined gastrocnemius calf
 * muscle belly posteriorly along -Z, crisp tibial shin crest along +Z, and sleek Achilles taper
 * down to ankle) spanning y = 0 (knee) down to y = -length (ankle).
 */
export function createSculptedHumanCalfGeometry({
  length = 0.40,
  radialSegments = 16,
  verticalSegments = 12,
} = {}) {
  const len = Math.max(0.2, Number(length) || 0.40);
  const rSegs = Math.max(8, Math.floor(radialSegments));
  const vSegs = Math.max(6, Math.floor(verticalSegments));
  const cols = rSegs + 1;
  const rows = vSegs + 1;
  const vertCount = cols * rows;
  const positions = new Float32Array(vertCount * 3);
  const normals = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);

  for (let r = 0; r < rows; r += 1) {
    const t = r / vSegs; // 0 = knee, 1 = ankle
    const y = -t * len;
    const baseR = t < 0.30
      ? THREE.MathUtils.lerp(0.055, 0.062, smoothstep(0, 0.30, t))
      : THREE.MathUtils.lerp(0.062, 0.034, smoothstep(0.30, 1.0, t));
    // Pronounced athletic gastrocnemius belly peaking near t = 0.32 posteriorly (-Z)
    const calfBelly = Math.exp(-Math.pow((t - 0.32) / 0.22, 2)) * 0.015;
    const patellaFront = Math.exp(-Math.pow(t / 0.14, 2)) * 0.006;

    for (let c = 0; c < cols; c += 1) {
      const u = c / rSegs;
      const phi = u * Math.PI * 2;
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);
      const idx = r * cols + c;

      const px = baseR * 0.94 * sinP;
      const pz = (baseR * 1.02 + (cosP < 0 ? calfBelly * (-cosP) : patellaFront * cosP)) * cosP;

      positions[idx * 3] = px;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = pz;
      normals[idx * 3] = sinP;
      normals[idx * 3 + 1] = 0;
      normals[idx * 3 + 2] = cosP;
      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = 1 - t;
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
 * Generates an anatomically contoured non-skinned upper arm (rounded deltoid shoulder cap,
 * biceps/triceps contour, smooth elbow taper) spanning y = 0 (shoulder) to y = -length (elbow).
 * When `sleeveFrac > 0`, emits 2 material groups: Group 0 (jersey sleeve), Group 1 (bare arm).
 */
export function createSculptedHumanUpperArmGeometry({
  length = 0.275,
  sleeveFrac = 0.52,
  radialSegments = 14,
  verticalSegments = 12,
} = {}) {
  const len = Math.max(0.14, Number(length) || 0.275);
  const rSegs = Math.max(8, Math.floor(radialSegments));
  const vSegs = Math.max(6, Math.floor(verticalSegments));
  const hasSleeve = sleeveFrac > 0.08 && sleeveFrac < 0.92;

  const rowTs = [];
  for (let r = 0; r <= vSegs; r += 1) rowTs.push(r / vSegs);
  let splitRow = -1;
  if (hasSleeve) {
    let best = Infinity;
    for (let r = 1; r < vSegs; r += 1) {
      const d = Math.abs(rowTs[r] - sleeveFrac);
      if (d < best) {
        best = d;
        splitRow = r;
      }
    }
    if (splitRow > 0) {
      rowTs[splitRow] = sleeveFrac;
      const tuck = Math.min(rowTs[splitRow + 1] - 1e-4, sleeveFrac + 0.014);
      if (tuck > sleeveFrac + 1e-4) rowTs.splice(splitRow + 1, 0, tuck);
    }
  }

  const cols = rSegs + 1;
  const rows = rowTs.length;
  const effV = rows - 1;
  const vertCount = cols * rows;
  const positions = new Float32Array(vertCount * 3);
  const normals = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);

  for (let r = 0; r < rows; r += 1) {
    const t = rowTs[r];
    const y = -t * len;
    let rad = t < 0.24
      ? THREE.MathUtils.lerp(0.048, 0.052, smoothstep(0, 0.24, t))
      : THREE.MathUtils.lerp(0.052, 0.038, smoothstep(0.24, 1.0, t));
    if (splitRow > 0) {
      if (r <= splitRow) {
        rad += 0.004 * smoothstep(Math.max(0, sleeveFrac - 0.18), sleeveFrac, t);
      } else if (r === splitRow + 1) {
        rad = Math.max(0.016, rad - 0.0018);
      }
    }
    const bicep = Math.sin(t * Math.PI) * 0.0045;
    for (let c = 0; c < cols; c += 1) {
      const u = c / rSegs;
      const phi = u * Math.PI * 2;
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);
      const idx = r * cols + c;
      positions[idx * 3] = rad * 0.96 * sinP;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = (rad * 1.05 + (cosP > 0 ? bicep * cosP : 0)) * cosP;
      normals[idx * 3] = sinP;
      normals[idx * 3 + 1] = 0;
      normals[idx * 3 + 2] = cosP;
      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = 1 - t;
    }
  }

  const indices = [];
  for (let r = 0; r < effV; r += 1) {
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
  if (splitRow > 0) {
    const idxPerRow = rSegs * 6;
    const endRow = Math.min(effV - 1, splitRow + 1);
    const splitOffset = endRow * idxPerRow;
    geo.clearGroups();
    geo.addGroup(0, splitOffset, 0);
    geo.addGroup(splitOffset, indices.length - splitOffset, 1);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates an asymmetric sculpted human forearm (brachioradialis fullness near elbow tapering
 * smoothly into an elliptical human wrist) spanning y = 0 (elbow) down to y = -length (wrist).
 */
export function createSculptedHumanForearmGeometry({
  length = 0.245,
  radialSegments = 14,
  verticalSegments = 10,
} = {}) {
  const len = Math.max(0.14, Number(length) || 0.245);
  const rSegs = Math.max(8, Math.floor(radialSegments));
  const vSegs = Math.max(5, Math.floor(verticalSegments));
  const cols = rSegs + 1;
  const rows = vSegs + 1;
  const vertCount = cols * rows;
  const positions = new Float32Array(vertCount * 3);
  const normals = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);

  for (let r = 0; r < rows; r += 1) {
    const t = r / vSegs;
    const y = -t * len;
    const rad = t < 0.26
      ? THREE.MathUtils.lerp(0.039, 0.044, smoothstep(0, 0.26, t))
      : THREE.MathUtils.lerp(0.044, 0.027, smoothstep(0.26, 1.0, t));
    const wristOval = smoothstep(0.55, 1.0, t);
    const rx = rad * (1 + 0.16 * wristOval);
    const rz = rad * (1 - 0.18 * wristOval);
    for (let c = 0; c < cols; c += 1) {
      const u = c / rSegs;
      const phi = u * Math.PI * 2;
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);
      const idx = r * cols + c;
      positions[idx * 3] = rx * sinP;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = rz * cosP;
      normals[idx * 3] = sinP;
      normals[idx * 3 + 1] = 0;
      normals[idx * 3 + 2] = cosP;
      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = 1 - t;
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
 * Generates a single merged sculpted human hand (arched metacarpal palm, 4 naturally stepped
 * slightly curled fingers, and opposable thumb — replaces flat robotic BoxGeometry palms!).
 * Local origin at wrist (y = 0); fingers extend -Y, palm faces +Z / slightly inward.
 */
export function createSculptedHumanHandGeometry({ isLeft = false } = {}) {
  const thumbSign = isLeft ? -1 : 1;
  const parts = [];

  // 1. Arched rounded metacarpal palm (ellipsoid tapered toward wrist, zero boxy corners!)
  const palmGeo = new THREE.SphereGeometry(0.036, 12, 10);
  palmGeo.scale(0.92, 1.18, 0.44);
  const pPos = palmGeo.attributes.position;
  for (let i = 0; i < pPos.count; i += 1) {
    const px = pPos.getX(i);
    const py = pPos.getY(i);
    const pz = pPos.getZ(i);
    const yn = THREE.MathUtils.clamp((py + 0.042) / 0.084, 0, 1); // 0 = knuckles, 1 = wrist
    const wristNarrow = 1 - yn * 0.24;
    const cup = (px * px) * 3.8;
    pPos.setXYZ(i, px * wristNarrow, py - 0.036, pz + cup * 0.45);
  }
  pPos.needsUpdate = true;
  palmGeo.computeVertexNormals();
  parts.push(palmGeo);

  // 2. Four naturally stepped, relaxed curled fingers (index, middle, ring, pinky)
  const fingerSpecs = [
    { x: thumbSign * 0.022, len: 0.046, r: 0.0076, curl: 0.26 },
    { x: thumbSign * 0.007, len: 0.052, r: 0.0078, curl: 0.30 },
    { x: thumbSign * -0.008, len: 0.048, r: 0.0074, curl: 0.34 },
    { x: thumbSign * -0.022, len: 0.038, r: 0.0066, curl: 0.38 },
  ];
  for (const f of fingerSpecs) {
    const fGeo = new THREE.CapsuleGeometry(f.r, f.len, 4, 7);
    fGeo.rotateX(-f.curl);
    fGeo.translate(f.x, -0.072 - f.len * 0.34, 0.008 + f.curl * 0.026);
    parts.push(fGeo);
  }

  // 3. Opposable anatomical thumb emerging from thenar eminence
  const thumbGeo = new THREE.CapsuleGeometry(0.0092, 0.034, 4, 7);
  thumbGeo.rotateZ(thumbSign * 0.54);
  thumbGeo.rotateX(-0.34);
  thumbGeo.translate(thumbSign * 0.034, -0.036, 0.016);
  parts.push(thumbGeo);

  return mergeSimpleGeometries(parts);
}

/**
 * Generates an anatomically sculpted human neck (trapezius collar base flare tapering into
 * sternocleidomastoid V-column up to the skull base) spanning y = 0 to y = length.
 */
export function createSculptedNeckGeometry({ length = 0.115 } = {}) {
  const len = Math.max(0.06, Number(length) || 0.115);
  const rSegs = 14;
  const vSegs = 8;
  const cols = rSegs + 1;
  const rows = vSegs + 1;
  const vertCount = cols * rows;
  const positions = new Float32Array(vertCount * 3);
  const normals = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);

  for (let r = 0; r < rows; r += 1) {
    const t = r / vSegs;
    const y = t * len;
    const baseR = t < 0.35
      ? THREE.MathUtils.lerp(0.066, 0.051, smoothstep(0, 0.35, t))
      : THREE.MathUtils.lerp(0.051, 0.054, smoothstep(0.35, 1.0, t));
    // Natural slight forward cervical tilt of human neck
    const forwardTilt = t * 0.008;
    for (let c = 0; c < cols; c += 1) {
      const u = c / rSegs;
      const phi = u * Math.PI * 2;
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);
      const idx = r * cols + c;
      // Trapezius side flare at base (t < 0.35)
      const trapFlare = (1 - smoothstep(0, 0.45, t)) * 0.012 * Math.abs(sinP);
      positions[idx * 3] = (baseR + trapFlare) * sinP;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = baseR * 0.98 * cosP + forwardTilt;
      normals[idx * 3] = sinP;
      normals[idx * 3 + 1] = 0;
      normals[idx * 3 + 2] = cosP;
      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = t;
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
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a single merged contoured athletic cricketer hairstyle shell (tapered temples/fade,
 * sculpted textured crown volume, and clean nape taper — replaces stacked overlapping spheres!).
 */
export function createSculptedHairGeometry({ style = 'athletic' } = {}) {
  const s = String(style || 'athletic').toLowerCase();
  const crownLift = s === 'wavy' || s === 'curly' ? 0.013 : s === 'fade' ? 0.011 : s === 'cropped' || s === 'buzz' ? 0.004 : 0.008;
  const sideSlim = s === 'fade' ? 0.875 : s === 'cropped' || s === 'buzz' ? 0.895 : 0.915;

  const geo = new THREE.SphereGeometry(0.104, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.64);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const nx = x / 0.104;
    const ny = y / 0.104;
    const nz = z / 0.104;

    // Fit snug & tailored around sculpted head (eliminates bulky matte-black swim-cap silhouette!)
    x *= sideSlim;
    y *= 1.06;
    z *= 0.995;

    // Pull hairline neatly back above the forehead (+Z) while hugging the back occiput (-Z)
    if (nz > 0.25 && ny < 0.56) {
      const foreheadPull = smoothstep(0.25, 0.85, nz) * (1 - smoothstep(0.12, 0.56, ny));
      z -= foreheadPull * 0.024;
      y += foreheadPull * 0.018;
    }
    // Natural styled crown volume + subtle textured hair wave ridge on top
    if (ny > 0.35) {
      const topEnv = smoothstep(0.35, 0.92, ny);
      const wave = Math.sin(nx * 5.2 + nz * 4.1) * 0.0032 * topEnv;
      y += crownLift * topEnv + wave;
      if (nz > 0 && (s === 'athletic' || s === 'fade' || s === 'wavy')) {
        // Subtle front quiff lift
        y += 0.006 * topEnv * nz;
        z += 0.005 * topEnv * nz;
      }
    }
    // Taper nape smoothly at lower back
    if (nz < -0.25 && ny < 0.0) {
      const nape = Math.min(1, -ny / 0.55);
      x *= 1 - nape * 0.14;
      z += nape * 0.012;
    }
    pos.setXYZ(i, x, y + 0.012, z - 0.004);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates curved wrap-around athletic cricket sunglasses (Oakley-style swept lens shield +
 * contoured nose bridge + slim curved temple arms — replaces 3 flat BoxGeometry bars!).
 */
export function createSculptedSportSunglassesGeometry() {
  const parts = [];
  // Swept curved wrap-around athletic visor lens band centered along +Z
  const visorGeo = new THREE.CylinderGeometry(0.104, 0.102, 0.032, 16, 1, true, -0.78, 1.56);
  visorGeo.translate(0, 0.011, 0.004);
  // Duplicate inner surface so curved shield is solid from every camera angle
  const visorInner = visorGeo.clone();
  const viIdx = visorInner.getIndex();
  for (let i = 0; i < viIdx.count; i += 3) {
    const b = viIdx.getX(i + 1);
    const c = viIdx.getX(i + 2);
    viIdx.setX(i + 1, c);
    viIdx.setX(i + 2, b);
  }
  visorInner.scale(0.97, 0.98, 0.97);
  parts.push(visorGeo, visorInner);

  // Curved top brow rim bar
  const browRim = new THREE.TorusGeometry(0.103, 0.0042, 6, 16, 1.56);
  browRim.rotateX(Math.PI / 2);
  browRim.rotateZ(Math.PI * 0.5 - 0.78);
  browRim.translate(0, 0.026, 0.004);
  parts.push(browRim);

  // Slim swept temple arms curving neatly back to ears
  for (const side of [-1, 1]) {
    const arm = new THREE.CapsuleGeometry(0.0038, 0.088, 3, 6);
    arm.rotateX(Math.PI / 2);
    arm.rotateY(side * -0.14);
    arm.translate(side * 0.083, 0.018, 0.024);
    parts.push(arm);
  }

  return mergeSimpleGeometries(parts);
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

/* ============================================================================
 * CRICKET KINEMATICS & PROCEDURAL ANIMATION SOLVERS
 * Smooth, non-robotic multi-phase pose generators for:
 *  - Batsman 7-phase batting kinematics & 12+ shot profiles (Ref 1 & Ref 6)
 *  - Bowler 8-phase delivery action with Fast / Medium / Spin styles (Ref 2)
 *  - Wicketkeeper & Slip Fielder 5-phase catch/appeal sequences (Ref 3)
 * ============================================================================ */

export function computeSmoothPhaseWeight(progress, start, end) {
  const p = Number(progress);
  if (!Number.isFinite(p)) return 0;
  return smoothstep(start, end, p);
}

function lerp3(a, b, t) {
  return [
    THREE.MathUtils.lerp(a[0], b[0], t),
    THREE.MathUtils.lerp(a[1], b[1], t),
    THREE.MathUtils.lerp(a[2], b[2], t),
  ];
}

/**
 * Smoothly blends two pose objects (scalar fields and 3-tuple Euler/position arrays).
 * Prevents abrupt robotic snapping across idle, batting, bowling, and fielding transitions.
 */
export function blendPoseFrames(poseA, poseB, alpha = 0.5, { smooth = true } = {}) {
  if (!poseA && !poseB) return {};
  if (!poseA) return { ...poseB };
  if (!poseB) return { ...poseA };

  const rawT = Math.max(0, Math.min(1, Number(alpha) || 0));
  const t = smooth ? rawT * rawT * (3 - 2 * rawT) : rawT;
  const out = {};
  const keys = new Set([...Object.keys(poseA), ...Object.keys(poseB)]);

  for (const key of keys) {
    const va = poseA[key];
    const vb = poseB[key];
    if (Array.isArray(va) && Array.isArray(vb) && va.length === vb.length) {
      out[key] = va.map((n, idx) => THREE.MathUtils.lerp(Number(n) || 0, Number(vb[idx]) || 0, t));
    } else if (typeof va === 'number' && typeof vb === 'number' && Number.isFinite(va) && Number.isFinite(vb)) {
      out[key] = THREE.MathUtils.lerp(va, vb, t);
    } else {
      out[key] = t < 0.5 ? (va !== undefined ? va : vb) : (vb !== undefined ? vb : va);
    }
  }
  return out;
}

/**
 * Canonical 7-phase batting timeline windows (normalized 0..1):
 * 1. Ready Stance -> 2. Trigger Movement -> 3. Front-foot Stride ->
 * 4. Backswing -> 5. Contact -> 6. Follow-through -> 7. Recovery
 */
export const BATSMAN_PHASE_WINDOWS = Object.freeze([
  Object.freeze({ id: 'ready_stance', start: 0.0, end: 0.1 }),
  Object.freeze({ id: 'trigger_movement', start: 0.1, end: 0.2 }),
  Object.freeze({ id: 'front_foot_stride', start: 0.2, end: 0.32 }),
  Object.freeze({ id: 'backswing', start: 0.32, end: 0.44 }),
  Object.freeze({ id: 'contact', start: 0.44, end: 0.56 }),
  Object.freeze({ id: 'follow_through', start: 0.56, end: 0.82 }),
  Object.freeze({ id: 'recovery', start: 0.82, end: 1.0 }),
]);

/**
 * Distinct biomechanical profiles for all major cricket shots (Ref 1 & Ref 6).
 * Side-on RHB batsman frame: chest faces +X (off-side), front foot strides -Z (bowler),
 * back foot braces +Z (keeper). LHB mirroring is handled cleanly by rig scale.x = -1.
 */
export const BATSMAN_SHOT_PROFILES = Object.freeze({
  cover_drive: Object.freeze({
    id: 'cover_drive',
    label: 'Cover Drive',
    footwork: 'front',
    strideZ: -0.44,
    strideX: 0.16,
    pelvisDip: -0.095,
    pelvisYawContact: 0.28,
    pelvisYawFollow: 0.42,
    backliftPos: [-0.24, 1.38, 0.34],
    backliftRot: [1.18, -0.22, 0.18],
    contactBatPos: [0.12, 0.92, -0.44],
    contactBatRot: [-0.14, -0.34, 0.08],
    followBatPos: [-0.08, 1.56, -0.34],
    followBatRot: [-2.05, -0.44, 0.22],
    contactFrontHip: [0.46, -0.06, 0.56],
    contactFrontKnee: [0, 0, -0.88],
    contactBackHip: [-0.42, 0.1, 0.22],
    contactBackKnee: [0, 0, -0.36],
    contactTorso: [-0.16, 0.22, -0.34],
    followTorso: [-0.08, 0.34, -0.22],
    headStability: 0.96,
  }),
  straight_drive: Object.freeze({
    id: 'straight_drive',
    label: 'Straight Drive',
    footwork: 'front',
    strideZ: -0.46,
    strideX: 0.04,
    pelvisDip: -0.09,
    pelvisYawContact: 0.18,
    pelvisYawFollow: 0.26,
    backliftPos: [-0.22, 1.36, 0.32],
    backliftRot: [1.14, -0.08, 0.1],
    contactBatPos: [0.02, 0.94, -0.48],
    contactBatRot: [-0.12, -0.06, 0.04],
    followBatPos: [-0.04, 1.62, -0.38],
    followBatRot: [-2.12, -0.1, 0.1],
    contactFrontHip: [0.48, -0.02, 0.54],
    contactFrontKnee: [0, 0, -0.86],
    contactBackHip: [-0.44, 0.06, 0.2],
    contactBackKnee: [0, 0, -0.34],
    contactTorso: [-0.14, 0.14, -0.32],
    followTorso: [-0.06, 0.22, -0.2],
    headStability: 0.98,
  }),
  on_drive: Object.freeze({
    id: 'on_drive',
    label: 'On Drive',
    footwork: 'front',
    strideZ: -0.42,
    strideX: -0.08,
    pelvisDip: -0.088,
    pelvisYawContact: 0.34,
    pelvisYawFollow: 0.48,
    backliftPos: [-0.24, 1.34, 0.32],
    backliftRot: [1.1, 0.12, 0.12],
    contactBatPos: [-0.08, 0.95, -0.44],
    contactBatRot: [-0.16, 0.24, -0.06],
    followBatPos: [-0.24, 1.54, -0.26],
    followBatRot: [-1.98, 0.42, -0.18],
    contactFrontHip: [0.44, 0.06, 0.52],
    contactFrontKnee: [0, 0, -0.84],
    contactBackHip: [-0.4, 0.12, 0.22],
    contactBackKnee: [0, 0, -0.38],
    contactTorso: [-0.12, 0.28, -0.3],
    followTorso: [-0.06, 0.4, -0.18],
    headStability: 0.94,
  }),
  back_foot_cut: Object.freeze({
    id: 'back_foot_cut',
    label: 'Back-foot Cut',
    footwork: 'back',
    strideZ: 0.24,
    strideX: -0.1,
    pelvisDip: -0.052,
    pelvisYawContact: -0.22,
    pelvisYawFollow: -0.36,
    backliftPos: [-0.26, 1.44, 0.26],
    backliftRot: [1.26, -0.58, 0.56],
    contactBatPos: [0.28, 1.18, 0.06],
    contactBatRot: [0.08, -1.08, 0.88],
    followBatPos: [0.12, 1.06, -0.28],
    followBatRot: [-0.42, -1.48, 0.96],
    contactFrontHip: [0.22, 0.12, 0.24],
    contactFrontKnee: [0, 0, -0.38],
    contactBackHip: [-0.3, -0.14, 0.44],
    contactBackKnee: [0, 0, -0.68],
    contactTorso: [0.06, -0.26, -0.24],
    followTorso: [0.04, -0.38, -0.18],
    headStability: 0.88,
  }),
  pull: Object.freeze({
    id: 'pull',
    label: 'Pull Shot',
    footwork: 'back',
    strideZ: 0.2,
    strideX: -0.12,
    pelvisDip: -0.042,
    pelvisYawContact: 0.62,
    pelvisYawFollow: 0.96,
    backliftPos: [-0.2, 1.46, 0.3],
    backliftRot: [1.34, 0.36, -0.44],
    contactBatPos: [-0.06, 1.24, -0.14],
    contactBatRot: [-0.28, 0.94, -0.92],
    followBatPos: [-0.36, 1.38, 0.24],
    followBatRot: [-0.62, 1.62, -1.08],
    contactFrontHip: [0.28, 0.14, 0.32],
    contactFrontKnee: [0, 0, -0.46],
    contactBackHip: [-0.26, -0.16, 0.4],
    contactBackKnee: [0, 0, -0.62],
    contactTorso: [0.08, 0.52, -0.2],
    followTorso: [0.1, 0.84, -0.12],
    headStability: 0.84,
  }),
  hook: Object.freeze({
    id: 'hook',
    label: 'Hook Shot',
    footwork: 'back',
    strideZ: 0.26,
    strideX: -0.16,
    pelvisDip: -0.025,
    pelvisYawContact: 0.72,
    pelvisYawFollow: 1.08,
    backliftPos: [-0.22, 1.54, 0.28],
    backliftRot: [1.48, 0.42, -0.58],
    contactBatPos: [-0.14, 1.44, -0.08],
    contactBatRot: [-0.42, 1.08, -1.16],
    followBatPos: [-0.42, 1.52, 0.28],
    followBatRot: [-0.88, 1.78, -1.24],
    contactFrontHip: [0.34, 0.18, 0.26],
    contactFrontKnee: [0, 0, -0.34],
    contactBackHip: [-0.24, -0.18, 0.42],
    contactBackKnee: [0, 0, -0.66],
    contactTorso: [0.16, 0.62, -0.14],
    followTorso: [0.18, 0.92, -0.06],
    headStability: 0.78,
  }),
  lofted_drive: Object.freeze({
    id: 'lofted_drive',
    label: 'Lofted Drive',
    footwork: 'front',
    strideZ: -0.42,
    strideX: 0.1,
    pelvisDip: -0.102,
    pelvisYawContact: 0.32,
    pelvisYawFollow: 0.54,
    backliftPos: [-0.24, 1.46, 0.38],
    backliftRot: [1.36, -0.18, 0.16],
    contactBatPos: [0.08, 0.96, -0.44],
    contactBatRot: [-0.36, -0.22, 0.08],
    followBatPos: [-0.12, 1.72, -0.28],
    followBatRot: [-2.32, -0.28, 0.18],
    contactFrontHip: [0.44, -0.04, 0.58],
    contactFrontKnee: [0, 0, -0.92],
    contactBackHip: [-0.4, 0.1, 0.24],
    contactBackKnee: [0, 0, -0.42],
    contactTorso: [-0.08, 0.26, -0.26],
    followTorso: [0.06, 0.44, -0.12],
    headStability: 0.88,
  }),
  inside_out: Object.freeze({
    id: 'inside_out',
    label: 'Inside-out Loft',
    footwork: 'front',
    strideZ: -0.38,
    strideX: -0.16,
    pelvisDip: -0.084,
    pelvisYawContact: -0.12,
    pelvisYawFollow: 0.16,
    backliftPos: [-0.28, 1.44, 0.34],
    backliftRot: [1.3, -0.32, 0.26],
    contactBatPos: [0.18, 1.0, -0.38],
    contactBatRot: [-0.34, -0.48, 0.24],
    followBatPos: [-0.06, 1.66, -0.24],
    followBatRot: [-2.22, -0.58, 0.32],
    contactFrontHip: [0.4, -0.1, 0.5],
    contactFrontKnee: [0, 0, -0.8],
    contactBackHip: [-0.36, 0.08, 0.26],
    contactBackKnee: [0, 0, -0.44],
    contactTorso: [-0.1, -0.08, -0.26],
    followTorso: [0.04, 0.12, -0.14],
    headStability: 0.9,
  }),
  sweep: Object.freeze({
    id: 'sweep',
    label: 'Sweep / Paddle',
    footwork: 'front',
    strideZ: -0.34,
    strideX: 0.12,
    pelvisDip: -0.24,
    pelvisYawContact: 0.56,
    pelvisYawFollow: 0.88,
    backliftPos: [-0.24, 1.18, 0.28],
    backliftRot: [0.96, 0.34, -0.52],
    contactBatPos: [0.02, 0.68, -0.34],
    contactBatRot: [-0.22, 0.92, -1.04],
    followBatPos: [-0.34, 0.94, 0.12],
    followBatRot: [-0.58, 1.56, -1.16],
    contactFrontHip: [0.56, 0.08, 0.96],
    contactFrontKnee: [0, 0, -1.52],
    contactBackHip: [-0.36, 0.12, 0.88],
    contactBackKnee: [0, 0, -1.68],
    contactTorso: [-0.14, 0.44, -0.48],
    followTorso: [-0.08, 0.72, -0.34],
    headStability: 0.86,
  }),
  reverse_sweep: Object.freeze({
    id: 'reverse_sweep',
    label: 'Reverse Sweep',
    footwork: 'front',
    strideZ: -0.3,
    strideX: -0.08,
    pelvisDip: -0.22,
    pelvisYawContact: -0.48,
    pelvisYawFollow: -0.78,
    backliftPos: [-0.22, 1.18, 0.26],
    backliftRot: [0.92, -0.46, 0.58],
    contactBatPos: [0.16, 0.72, -0.28],
    contactBatRot: [-0.18, -0.98, 1.06],
    followBatPos: [0.34, 1.04, 0.1],
    followBatRot: [-0.52, -1.58, 1.14],
    contactFrontHip: [0.52, -0.08, 0.92],
    contactFrontKnee: [0, 0, -1.46],
    contactBackHip: [-0.34, -0.1, 0.84],
    contactBackKnee: [0, 0, -1.62],
    contactTorso: [-0.12, -0.42, -0.44],
    followTorso: [-0.06, -0.68, -0.3],
    headStability: 0.82,
  }),
  big_hit: Object.freeze({
    id: 'big_hit',
    label: 'Big Hit',
    footwork: 'front',
    strideZ: -0.38,
    strideX: -0.06,
    pelvisDip: -0.11,
    pelvisYawContact: 0.52,
    pelvisYawFollow: 0.94,
    backliftPos: [-0.28, 1.52, 0.4],
    backliftRot: [1.54, 0.24, -0.24],
    contactBatPos: [0.02, 1.02, -0.36],
    contactBatRot: [-0.46, 0.52, -0.36],
    followBatPos: [-0.38, 1.66, 0.16],
    followBatRot: [-2.36, 1.18, -0.58],
    contactFrontHip: [0.46, 0.04, 0.62],
    contactFrontKnee: [0, 0, -0.96],
    contactBackHip: [-0.38, 0.14, 0.3],
    contactBackKnee: [0, 0, -0.52],
    contactTorso: [0.02, 0.48, -0.22],
    followTorso: [0.14, 0.86, -0.08],
    headStability: 0.8,
  }),
  forward_defense: Object.freeze({
    id: 'forward_defense',
    label: 'Defensive Forward Block',
    footwork: 'front',
    strideZ: -0.26,
    strideX: 0.04,
    pelvisDip: -0.068,
    pelvisYawContact: 0.12,
    pelvisYawFollow: 0.14,
    backliftPos: [-0.18, 1.2, 0.2],
    backliftRot: [0.72, -0.08, 0.06],
    contactBatPos: [-0.04, 0.98, -0.26],
    contactBatRot: [-0.14, -0.12, 0.04],
    followBatPos: [-0.06, 1.02, -0.2],
    followBatRot: [-0.18, -0.14, 0.04],
    contactFrontHip: [0.34, -0.04, 0.44],
    contactFrontKnee: [0, 0, -0.7],
    contactBackHip: [-0.28, 0.06, 0.24],
    contactBackKnee: [0, 0, -0.44],
    contactTorso: [-0.12, 0.12, -0.38],
    followTorso: [-0.1, 0.14, -0.34],
    headStability: 0.99,
  }),
  backward_defense: Object.freeze({
    id: 'backward_defense',
    label: 'Defensive Back-foot Block',
    footwork: 'back',
    strideZ: 0.16,
    strideX: -0.04,
    pelvisDip: -0.046,
    pelvisYawContact: 0.08,
    pelvisYawFollow: 0.1,
    backliftPos: [-0.18, 1.24, 0.22],
    backliftRot: [0.78, -0.06, 0.06],
    contactBatPos: [-0.06, 1.08, 0.04],
    contactBatRot: [-0.08, -0.1, 0.04],
    followBatPos: [-0.08, 1.12, 0.08],
    followBatRot: [-0.12, -0.12, 0.04],
    contactFrontHip: [0.16, 0.12, 0.26],
    contactFrontKnee: [0, 0, -0.44],
    contactBackHip: [-0.24, -0.12, 0.36],
    contactBackKnee: [0, 0, -0.6],
    contactTorso: [-0.06, 0.08, -0.26],
    followTorso: [-0.04, 0.1, -0.22],
    headStability: 0.97,
  }),
});

const BATSMAN_SHOT_ALIASES = Object.freeze({
  cover_drive: 'cover_drive',
  drive: 'cover_drive',
  front_foot_drive: 'cover_drive',
  straight_drive: 'straight_drive',
  on_drive: 'on_drive',
  cut: 'back_foot_cut',
  square_cut: 'back_foot_cut',
  late_cut: 'back_foot_cut',
  back_foot_cut: 'back_foot_cut',
  pull: 'pull',
  pull_shot: 'pull',
  hook: 'hook',
  hook_shot: 'hook',
  loft: 'lofted_drive',
  lofted_drive: 'lofted_drive',
  lofted_shot: 'lofted_drive',
  inside_out: 'inside_out',
  sweep: 'sweep',
  paddle: 'sweep',
  paddle_sweep: 'sweep',
  slog_sweep: 'sweep',
  reverse_sweep: 'reverse_sweep',
  big_hit: 'big_hit',
  slog: 'big_hit',
  six_attempt: 'big_hit',
  helicopter: 'big_hit',
  defend: 'forward_defense',
  block: 'forward_defense',
  defensive_block: 'forward_defense',
  forward_defense: 'forward_defense',
  backward_defense: 'backward_defense',
  back_foot_defense: 'backward_defense',
});

export function resolveBatsmanShotProfile(shotId = 'cover_drive') {
  const key = String(shotId || 'cover_drive')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');
  const canonical = BATSMAN_SHOT_ALIASES[key] || 'cover_drive';
  return BATSMAN_SHOT_PROFILES[canonical];
}

function resolvePhaseFromWindows(windows, progress) {
  const p = Math.max(0, Math.min(1, Number(progress) || 0));
  for (let i = 0; i < windows.length; i += 1) {
    const w = windows[i];
    if (p <= w.end || i === windows.length - 1) {
      const span = Math.max(1e-5, w.end - w.start);
      return {
        phase: w.id,
        phaseIndex: i,
        phaseProgress: Math.max(0, Math.min(1, (p - w.start) / span)),
      };
    }
  }
  return { phase: windows[0].id, phaseIndex: 0, phaseProgress: 0 };
}

/**
 * Computes a smooth, continuous 7-phase batting pose across:
 * ready_stance -> trigger_movement -> front_foot_stride -> backswing -> contact -> follow_through -> recovery.
 * Designed for direct integration into WorldCricketLeague3DScene.js with subtle breathing and bat-tap idle.
 */
export function computeBatsman7PhasePose(
  shotId = 'cover_drive',
  progress = 0,
  {
    elapsedTime = 0,
    directionDeg = 0,
    creaseOffsetX = 0,
    loft = false,
    baseBatterX = -0.46,
    poppingCreaseZ = 8.84,
  } = {}
) {
  const p = Math.max(0, Math.min(1, Number(progress) || 0));
  const tSec = Number(elapsedTime) || 0;
  const dirRad = THREE.MathUtils.degToRad(Math.max(-75, Math.min(75, Number(directionDeg) || 0)));
  const cx = Math.max(-0.55, Math.min(0.55, Number(creaseOffsetX) || 0));
  const profile = resolveBatsmanShotProfile(shotId);
  const { phase, phaseProgress } = resolvePhaseFromWindows(BATSMAN_PHASE_WINDOWS, p);

  // Subtle idle breathing & rhythmic double bat-tap in ready stance (fades out cleanly during trigger)
  const idleFade = 1 - smoothstep(0.06, 0.18, p);
  const breath = Math.sin(tSec * 2.8) * 0.011 * idleFade;
  const tapClock = (tSec * 1.9) % 2.4;
  const tap1 = tapClock >= 0.15 && tapClock <= 0.5 ? Math.sin(((tapClock - 0.15) / 0.35) * Math.PI) : 0;
  const tap2 = tapClock >= 0.68 && tapClock <= 1.03 ? Math.sin(((tapClock - 0.68) / 0.35) * Math.PI) : 0;
  const batTap = Math.max(tap1, tap2) * 0.045 * idleFade;

  // Authentic international cricketer stance: side-on balance (~0.50m shoulder-width base), soft ~20 deg knee flex,
  // hands held comfortably in front of hip/thigh (80-83% bent athletic elbows -> high cocked lead elbow!),
  // bat poised cleanly behind back-foot toe (~32 deg toward 1st slip) then lifting smoothly on bowler approach!
  const readyPose = {
    groupPos: [baseBatterX + cx, 0, poppingCreaseZ + 0.04],
    pelvisY: 0.862 + breath * 0.45,
    pelvisRot: [0, 0.03, -0.02],
    torsoRot: [-0.02, 0.02, -0.24 - breath * 1.1],
    headRot: [0.015, -0.04, 0.255],
    batPos: [baseBatterX + cx + 0.275, 1.0 + batTap, poppingCreaseZ + 0.1],
    batRot: [0.56 + batTap * 1.8, -0.16, 0.14],
    frontHipRot: [0.175, 0.03, 0.21],
    frontKneeRot: [0, 0, -0.39],
    frontFootRot: [-0.175, 0, 0.18],
    backHipRot: [-0.175, -0.03, 0.19],
    backKneeRot: [0, 0, -0.36],
    backFootRot: [0.175, 0, 0.17],
  };

  const triggerPose = {
    groupPos: [baseBatterX + cx + (profile.footwork === 'back' ? -0.03 : 0.025), 0, poppingCreaseZ + 0.04 + (profile.footwork === 'back' ? 0.05 : -0.04)],
    pelvisY: 0.84,
    pelvisRot: [0, -0.04, -0.03],
    torsoRot: [-0.04, -0.1, -0.27],
    headRot: [0.02, 0.11, 0.28],
    batPos: [baseBatterX + cx + 0.23, 1.18, poppingCreaseZ + 0.16],
    batRot: [0.98, -0.24, 0.24],
    frontHipRot: [0.19, 0.02, 0.255],
    frontKneeRot: [0, 0, -0.45],
    frontFootRot: [-0.19, 0, 0.195],
    backHipRot: [-0.19, -0.04, 0.235],
    backKneeRot: [0, 0, -0.42],
    backFootRot: [0.19, 0, 0.185],
  };

  const stridePose = {
    groupPos: [baseBatterX + cx + profile.strideX * 0.72, 0, poppingCreaseZ + profile.strideZ * 0.72],
    pelvisY: 0.885 + profile.pelvisDip * 0.65,
    pelvisRot: [0, profile.pelvisYawContact * 0.35, -0.04],
    torsoRot: lerp3(triggerPose.torsoRot, profile.contactTorso, 0.55),
    headRot: [-0.04, -profile.pelvisYawContact * 0.25, 0.26 * profile.headStability],
    batPos: [
      baseBatterX + cx + profile.backliftPos[0] * 0.65 + 0.08,
      profile.backliftPos[1] * 0.94,
      poppingCreaseZ + profile.backliftPos[2] * 0.75,
    ],
    batRot: lerp3(triggerPose.batRot, profile.backliftRot, 0.65),
    frontHipRot: lerp3(triggerPose.frontHipRot, profile.contactFrontHip, 0.72),
    frontKneeRot: lerp3(triggerPose.frontKneeRot, profile.contactFrontKnee, 0.72),
    frontFootRot: [-profile.contactFrontHip[0] * 0.72, 0, -(profile.contactFrontHip[2] + profile.contactFrontKnee[2]) * 0.72],
    backHipRot: lerp3(triggerPose.backHipRot, profile.contactBackHip, 0.72),
    backKneeRot: lerp3(triggerPose.backKneeRot, profile.contactBackKnee, 0.72),
    backFootRot: [-profile.contactBackHip[0] * 0.72, 0, -(profile.contactBackHip[2] + profile.contactBackKnee[2]) * 0.72],
  };

  const backswingPose = {
    groupPos: [baseBatterX + cx + profile.strideX * 0.92, 0, poppingCreaseZ + profile.strideZ * 0.92],
    pelvisY: 0.885 + profile.pelvisDip * 0.88,
    pelvisRot: [0, profile.pelvisYawContact * 0.52, -0.05],
    torsoRot: lerp3(triggerPose.torsoRot, profile.contactTorso, 0.78),
    headRot: [-0.03, -profile.pelvisYawContact * 0.42, 0.28 * profile.headStability],
    batPos: [
      baseBatterX + cx + profile.backliftPos[0] + 0.22,
      profile.backliftPos[1] + (loft ? 0.06 : 0),
      poppingCreaseZ + profile.backliftPos[2],
    ],
    batRot: [profile.backliftRot[0] + (loft ? 0.14 : 0), profile.backliftRot[1] - dirRad * 0.14, profile.backliftRot[2]],
    frontHipRot: lerp3(triggerPose.frontHipRot, profile.contactFrontHip, 0.92),
    frontKneeRot: lerp3(triggerPose.frontKneeRot, profile.contactFrontKnee, 0.92),
    frontFootRot: [-profile.contactFrontHip[0] * 0.92, 0, -(profile.contactFrontHip[2] + profile.contactFrontKnee[2]) * 0.92],
    backHipRot: lerp3(triggerPose.backHipRot, profile.contactBackHip, 0.92),
    backKneeRot: lerp3(triggerPose.backKneeRot, profile.contactBackKnee, 0.92),
    backFootRot: [-profile.contactBackHip[0] * 0.92, 0, -(profile.contactBackHip[2] + profile.contactBackKnee[2]) * 0.92],
  };

  const contactPose = {
    groupPos: [baseBatterX + cx + profile.strideX, 0, poppingCreaseZ + profile.strideZ],
    pelvisY: 0.885 + profile.pelvisDip,
    pelvisRot: [0, profile.pelvisYawContact + dirRad * 0.16, -0.05],
    torsoRot: [profile.contactTorso[0], profile.contactTorso[1] + dirRad * 0.18, profile.contactTorso[2]],
    headRot: [-0.04, -(profile.pelvisYawContact + profile.contactTorso[1]) * 0.65 * profile.headStability, -profile.contactTorso[2] * 0.85 * profile.headStability],
    batPos: [
      baseBatterX + cx + profile.contactBatPos[0] + 0.46,
      profile.contactBatPos[1] + (loft ? 0.04 : 0),
      poppingCreaseZ + profile.contactBatPos[2],
    ],
    batRot: [profile.contactBatRot[0] - (loft ? 0.18 : 0), profile.contactBatRot[1] - dirRad * 0.22, profile.contactBatRot[2]],
    frontHipRot: [...profile.contactFrontHip],
    frontKneeRot: [...profile.contactFrontKnee],
    frontFootRot: [-profile.contactFrontHip[0], 0, -(profile.contactFrontHip[2] + profile.contactFrontKnee[2])],
    backHipRot: [...profile.contactBackHip],
    backKneeRot: [...profile.contactBackKnee],
    backFootRot: [-profile.contactBackHip[0], 0, -(profile.contactBackHip[2] + profile.contactBackKnee[2])],
  };

  const followPose = {
    groupPos: [baseBatterX + cx + profile.strideX * 1.04, 0, poppingCreaseZ + profile.strideZ * 1.04],
    pelvisY: 0.885 + profile.pelvisDip * 0.72,
    pelvisRot: [0, profile.pelvisYawFollow + dirRad * 0.2, -0.03],
    torsoRot: [profile.followTorso[0], profile.followTorso[1] + dirRad * 0.22, profile.followTorso[2]],
    headRot: [-0.08, -(profile.pelvisYawFollow + profile.followTorso[1]) * 0.55 * profile.headStability, -profile.followTorso[2] * 0.78 * profile.headStability],
    batPos: [
      baseBatterX + cx + profile.followBatPos[0] + 0.46,
      profile.followBatPos[1] + (loft ? 0.1 : 0),
      poppingCreaseZ + profile.followBatPos[2],
    ],
    batRot: [profile.followBatRot[0] - (loft ? 0.18 : 0), profile.followBatRot[1] - dirRad * 0.24, profile.followBatRot[2]],
    frontHipRot: lerp3(profile.contactFrontHip, readyPose.frontHipRot, 0.14),
    frontKneeRot: lerp3(profile.contactFrontKnee, readyPose.frontKneeRot, 0.14),
    frontFootRot: lerp3(contactPose.frontFootRot, readyPose.frontFootRot, 0.14),
    backHipRot: lerp3(profile.contactBackHip, readyPose.backHipRot, 0.18),
    backKneeRot: lerp3(profile.contactBackKnee, readyPose.backKneeRot, 0.18),
    backFootRot: lerp3(contactPose.backFootRot, readyPose.backFootRot, 0.18),
  };

  let blended;
  if (phase === 'ready_stance') {
    blended = readyPose;
  } else if (phase === 'trigger_movement') {
    blended = blendPoseFrames(readyPose, triggerPose, phaseProgress);
  } else if (phase === 'front_foot_stride') {
    blended = blendPoseFrames(triggerPose, stridePose, phaseProgress);
  } else if (phase === 'backswing') {
    blended = blendPoseFrames(stridePose, backswingPose, phaseProgress);
  } else if (phase === 'contact') {
    blended = blendPoseFrames(backswingPose, contactPose, phaseProgress);
  } else if (phase === 'follow_through') {
    blended = blendPoseFrames(contactPose, followPose, phaseProgress);
  } else {
    blended = blendPoseFrames(followPose, readyPose, phaseProgress);
  }

  const weightTransfer = profile.footwork === 'back'
    ? -smoothstep(0.18, 0.52, p) * (1 - smoothstep(0.82, 1.0, p))
    : smoothstep(0.18, 0.52, p) * (1 - smoothstep(0.82, 1.0, p));

  return {
    ...blended,
    phase,
    phaseProgress,
    shotId: profile.id,
    footwork: profile.footwork,
    headStability: profile.headStability,
    weightTransfer,
  };
}

/**
 * Canonical 8-phase bowler delivery timeline (Ref 2):
 * 1. Run-up Start -> 2. Mid Run-up -> 3. Gather -> 4. Jump/Load ->
 * 5. Delivery Stride -> 6. Release -> 7. Follow-through -> 8. Recovery
 */
export const BOWLER_PHASE_WINDOWS = Object.freeze([
  Object.freeze({ id: 'runup_start', start: 0.0, end: 0.16 }),
  Object.freeze({ id: 'mid_runup', start: 0.16, end: 0.36 }),
  Object.freeze({ id: 'gather', start: 0.36, end: 0.48 }),
  Object.freeze({ id: 'jump_load', start: 0.48, end: 0.6 }),
  Object.freeze({ id: 'delivery_stride', start: 0.6, end: 0.72 }),
  Object.freeze({ id: 'release', start: 0.72, end: 0.8 }),
  Object.freeze({ id: 'follow_through', start: 0.8, end: 0.92 }),
  Object.freeze({ id: 'recovery', start: 0.92, end: 1.0 }),
]);

export const BOWLER_STYLE_PROFILES = Object.freeze({
  fast: Object.freeze({
    id: 'fast',
    label: 'Fast Bowler (High Arm)',
    runupStrideAmp: 0.96,
    jumpHeight: 0.24,
    kneeDrive: 1.24,
    coilYaw: 0.88,
    releaseArmPitch: -3.06,
    releaseArmSplay: 0.12,
    releaseLean: 0.42,
    wristSnapBoost: 1.0,
    followLean: 0.56,
  }),
  medium: Object.freeze({
    id: 'medium',
    label: 'Medium Pacer (Smooth Action)',
    runupStrideAmp: 0.76,
    jumpHeight: 0.15,
    kneeDrive: 0.92,
    coilYaw: 0.68,
    releaseArmPitch: -2.86,
    releaseArmSplay: 0.24,
    releaseLean: 0.3,
    wristSnapBoost: 0.72,
    followLean: 0.4,
  }),
  spin: Object.freeze({
    id: 'spin',
    label: 'Spin Bowler (Off/Leg Spin Loop)',
    runupStrideAmp: 0.5,
    jumpHeight: 0.08,
    kneeDrive: 0.64,
    coilYaw: 0.96,
    releaseArmPitch: -2.62,
    releaseArmSplay: 0.52,
    releaseLean: 0.22,
    wristSnapBoost: 1.18,
    followLean: 0.3,
  }),
});

export function resolveBowlerStyleProfile(style = 'fast') {
  const key = String(style || 'fast').trim().toLowerCase();
  if (key.includes('spin') || key === 'off_spin' || key === 'leg_spin' || key === 'offspin' || key === 'legspin') {
    return BOWLER_STYLE_PROFILES.spin;
  }
  if (key.includes('med') || key === 'seam') {
    return BOWLER_STYLE_PROFILES.medium;
  }
  return BOWLER_STYLE_PROFILES.fast;
}

/**
 * Computes a smooth, athletic 8-phase bowler delivery pose supporting Fast, Medium, and Spin styles.
 * Local +Z faces down the pitch toward the batter; local +X arm is the right bowling arm (mirrors for 'left').
 */
export function computeBowler8PhasePose(
  progress = 0,
  { style = 'fast', stridePhase = 0, elapsedTime = 0, hand = 'right' } = {}
) {
  const p = Math.max(0, Math.min(1, Number(progress) || 0));
  const profile = resolveBowlerStyleProfile(style);
  const { phase, phaseProgress } = resolvePhaseFromWindows(BOWLER_PHASE_WINDOWS, p);
  const isLeftArm = String(hand || 'right').toLowerCase() === 'left';
  const armSign = isLeftArm ? -1 : 1;
  const sp = Number(stridePhase) || p * 18;
  const s = Math.sin(sp);
  const c = Math.cos(sp);
  const breathe = Math.sin((Number(elapsedTime) || 0) * 2.4) * 0.008;

  const makeRunupPose = (intensity) => {
    const amp = profile.runupStrideAmp * intensity;
    // Organic athletic run-up: bowling hand cradles ball smoothly near chest/chin while non-bowling arm pumps rhythmically,
    // pelvis exhibits natural stride drop/counter-twist, head stays level locked on the target!
    const bowlArmPump = -0.36 + (isLeftArm ? s : -s) * 0.34 * amp;
    const freeArmPump = (isLeftArm ? -s : s) * 0.78 * amp - 0.12;
    return {
      pelvisY: 0.87 + Math.abs(c) * 0.068 * amp + breathe,
      pelvisRot: [0.04 * amp, s * 0.15 * amp, -s * 0.045 * amp],
      spineRot: [0.15 + 0.16 * amp, -s * 0.19 * amp, s * 0.025 * amp],
      chestRot: [0.04, -s * 0.09 * amp, 0],
      headRot: [-0.14 - 0.1 * amp, s * 0.09 * amp, -s * 0.02 * amp],
      leftHip: [-0.13 - s * 0.74 * amp, 0, 0.04],
      leftKnee: [Math.max(0.14, (0.48 - c * 0.52 + Math.max(0, -s) * 0.38) * amp), 0, 0],
      leftFoot: [s * 0.24 * amp, 0, 0],
      rightHip: [-0.13 + s * 0.74 * amp, 0, -0.04],
      rightKnee: [Math.max(0.14, (0.48 + c * 0.52 + Math.max(0, s) * 0.38) * amp), 0, 0],
      rightFoot: [-s * 0.24 * amp, 0, 0],
      leftShoulder: isLeftArm ? [bowlArmPump, 0, 0.12] : [freeArmPump, 0, 0.11],
      leftElbow: isLeftArm ? [-1.32 - Math.max(0, -s) * 0.14, 0, 0] : [-1.38 - Math.max(0, -s) * 0.24, 0, 0],
      rightShoulder: isLeftArm ? [freeArmPump, 0, -0.11] : [bowlArmPump, 0, -0.12],
      rightElbow: isLeftArm ? [-1.38 - Math.max(0, s) * 0.24, 0, 0] : [-1.32 - Math.max(0, s) * 0.14, 0, 0],
    };
  };

  const gatherPose = {
    pelvisY: 0.855,
    pelvisRot: [0.02, armSign * profile.coilYaw * 0.5, -armSign * 0.06],
    spineRot: [0.2, armSign * profile.coilYaw * 0.38, -armSign * 0.09],
    chestRot: [0.05, armSign * profile.coilYaw * 0.24, 0],
    headRot: [-0.16, -armSign * profile.coilYaw * 0.64, armSign * 0.07],
    leftHip: isLeftArm ? [0.22, 0, 0.08] : [-0.48, 0, 0.08],
    leftKnee: isLeftArm ? [0.34, 0, 0] : [0.78, 0, 0],
    leftFoot: [0.16, 0, 0],
    rightHip: isLeftArm ? [-0.48, 0, -0.08] : [0.22, 0, -0.08],
    rightKnee: isLeftArm ? [0.78, 0, 0] : [0.34, 0, 0],
    rightFoot: [-0.12, 0, 0],
    // Both hands gather cleanly near chest/chin before separating into the bound!
    leftShoulder: isLeftArm ? [-1.06, 0, 0.22] : [-1.26, 0, -0.24],
    leftElbow: [-1.54, 0, 0],
    rightShoulder: isLeftArm ? [-1.26, 0, 0.24] : [-1.06, 0, -0.22],
    rightElbow: [-1.54, 0, 0],
  };

  const jumpLoadPose = {
    pelvisY: 0.88 + profile.jumpHeight,
    pelvisRot: [-0.06, armSign * profile.coilYaw * 0.8, -armSign * 0.14],
    spineRot: [0.09, armSign * profile.coilYaw * 0.58, -armSign * 0.17],
    chestRot: [-0.04, armSign * profile.coilYaw * 0.34, 0],
    headRot: [-0.08, -armSign * profile.coilYaw * 0.86, armSign * 0.14],
    leftHip: isLeftArm ? [0.3, 0, 0.1] : [-profile.kneeDrive, 0, 0.12],
    leftKnee: isLeftArm ? [0.38, 0, 0] : [1.46, 0, 0],
    leftFoot: [0.24, 0, 0],
    rightHip: isLeftArm ? [-profile.kneeDrive, 0, -0.12] : [0.3, 0, -0.1],
    rightKnee: isLeftArm ? [1.46, 0, 0] : [0.38, 0, 0],
    rightFoot: [0.24, 0, 0],
    // High sighting front non-bowling arm pointing down pitch; bowling arm drops back behind hip for long lever whip!
    leftShoulder: isLeftArm ? [0.38, 0, 0.34] : [-2.12, 0, 0.16],
    leftElbow: isLeftArm ? [-0.52, 0, 0] : [-0.34, 0, 0],
    rightShoulder: isLeftArm ? [-2.12, 0, -0.16] : [0.38, 0, -0.34],
    rightElbow: isLeftArm ? [-0.34, 0, 0] : [-0.52, 0, 0],
  };

  const deliveryStridePose = {
    pelvisY: 0.79,
    pelvisRot: [0.06, armSign * profile.coilYaw * 0.32, -armSign * 0.1],
    spineRot: [profile.releaseLean * 0.74, armSign * profile.coilYaw * 0.16, -armSign * 0.2],
    chestRot: [0.08, 0, -armSign * 0.12],
    headRot: [-profile.releaseLean * 0.66, -armSign * profile.coilYaw * 0.34, armSign * 0.16],
    leftHip: isLeftArm ? [0.44, 0, 0.12] : [-0.74, 0, 0.1],
    leftKnee: isLeftArm ? [0.48, 0, 0] : [0.2, 0, 0],
    leftFoot: [0.16, 0, 0],
    rightHip: isLeftArm ? [-0.74, 0, -0.1] : [0.44, 0, -0.12],
    rightKnee: isLeftArm ? [0.2, 0, 0] : [0.48, 0, 0],
    rightFoot: [-0.22, 0, 0],
    leftShoulder: isLeftArm ? [profile.releaseArmPitch * 0.86, 0, profile.releaseArmSplay] : [-1.14, 0, 0.32],
    leftElbow: isLeftArm ? [-0.12, 0, 0] : [-1.36, 0, 0],
    rightShoulder: isLeftArm ? [-1.14, 0, -0.32] : [profile.releaseArmPitch * 0.86, 0, -profile.releaseArmSplay],
    rightElbow: isLeftArm ? [-1.36, 0, 0] : [-0.12, 0, 0],
  };

  const releasePose = {
    pelvisY: 0.815,
    pelvisRot: [0.08, -armSign * 0.16, -armSign * 0.08],
    spineRot: [profile.releaseLean, -armSign * 0.26, -armSign * 0.24],
    chestRot: [0.1, -armSign * 0.16, -armSign * 0.14],
    headRot: [-profile.releaseLean * 0.78, armSign * 0.26, armSign * 0.2],
    leftHip: isLeftArm ? [0.48, 0, 0.1] : [-0.66, 0, 0.09],
    leftKnee: isLeftArm ? [0.6, 0, 0] : [0.15, 0, 0],
    leftFoot: [0.14, 0, 0],
    rightHip: isLeftArm ? [-0.66, 0, -0.09] : [0.48, 0, -0.1],
    rightKnee: isLeftArm ? [0.15, 0, 0] : [0.6, 0, 0],
    rightFoot: [-0.28, 0, 0],
    // High legal over-arm brush past ear; front non-bowling arm tucked explosively into ribs!
    leftShoulder: isLeftArm ? [profile.releaseArmPitch, 0, profile.releaseArmSplay] : [-0.36, 0, 0.34],
    leftElbow: isLeftArm ? [-0.07, 0, 0] : [-1.62, 0, 0],
    rightShoulder: isLeftArm ? [-0.36, 0, -0.34] : [profile.releaseArmPitch, 0, -profile.releaseArmSplay],
    rightElbow: isLeftArm ? [-1.62, 0, 0] : [-0.07, 0, 0],
  };

  const followThroughPose = {
    pelvisY: 0.835,
    pelvisRot: [0.11, -armSign * 0.38, armSign * 0.08],
    spineRot: [profile.followLean, -armSign * 0.44, -armSign * 0.14],
    chestRot: [0.11, -armSign * 0.24, 0],
    headRot: [-profile.followLean * 0.64, armSign * 0.4, armSign * 0.1],
    leftHip: isLeftArm ? [-0.54, 0, 0.08] : [0.36, 0, 0.08],
    leftKnee: isLeftArm ? [0.66, 0, 0] : [0.84, 0, 0],
    leftFoot: [0.18, 0, 0],
    rightHip: isLeftArm ? [0.36, 0, -0.08] : [-0.54, 0, -0.08],
    rightKnee: isLeftArm ? [0.84, 0, 0] : [0.66, 0, 0],
    rightFoot: [0.18, 0, 0],
    // Bowling arm sweeps naturally across body past opposite thigh
    leftShoulder: isLeftArm ? [0.68, 0, -0.38] : [0.46, 0, 0.26],
    leftElbow: isLeftArm ? [-0.72, 0, 0] : [-0.96, 0, 0],
    rightShoulder: isLeftArm ? [0.46, 0, -0.26] : [0.68, 0, 0.38],
    rightElbow: isLeftArm ? [-0.96, 0, 0] : [-0.72, 0, 0],
  };

  // Recovery transitions directly into an alert athletic ready-to-field crouch (never a rigid statue!)
  const recoveryPose = {
    pelvisY: 0.815 + breathe,
    pelvisRot: [0.04, 0, 0],
    spineRot: [0.24 + breathe * 1.1, 0, 0],
    chestRot: [0.06, 0, 0],
    headRot: [-0.22, 0, 0],
    leftHip: [-0.34, 0, 0.14],
    leftKnee: [0.56, 0, 0],
    leftFoot: [-0.18, 0, 0],
    rightHip: [-0.34, 0, -0.14],
    rightKnee: [0.56, 0, 0],
    rightFoot: [-0.18, 0, 0],
    leftShoulder: [-0.46 + breathe, 0, 0.18],
    leftElbow: [-0.82, 0, 0],
    rightShoulder: [-0.46 + breathe, 0, -0.18],
    rightElbow: [-0.82, 0, 0],
  };

  let blended;
  if (phase === 'runup_start') {
    blended = makeRunupPose(THREE.MathUtils.lerp(0.45, 0.8, phaseProgress));
  } else if (phase === 'mid_runup') {
    blended = makeRunupPose(THREE.MathUtils.lerp(0.8, 1.0, phaseProgress));
  } else if (phase === 'gather') {
    blended = blendPoseFrames(makeRunupPose(0.95), gatherPose, phaseProgress);
  } else if (phase === 'jump_load') {
    blended = blendPoseFrames(gatherPose, jumpLoadPose, phaseProgress);
  } else if (phase === 'delivery_stride') {
    blended = blendPoseFrames(jumpLoadPose, deliveryStridePose, phaseProgress);
  } else if (phase === 'release') {
    blended = blendPoseFrames(deliveryStridePose, releasePose, phaseProgress);
  } else if (phase === 'follow_through') {
    blended = blendPoseFrames(releasePose, followThroughPose, phaseProgress);
  } else {
    blended = blendPoseFrames(followThroughPose, recoveryPose, phaseProgress);
  }

  const releaseBlend = smoothstep(0.68, 0.76, p) * (1 - smoothstep(0.79, 0.85, p));
  const wristSnap = releaseBlend * profile.wristSnapBoost;
  const bowlingShoulder = isLeftArm ? blended.leftShoulder : blended.rightShoulder;

  return {
    ...blended,
    phase,
    phaseProgress,
    style: profile.id,
    releaseBlend,
    wristSnap,
    armElevationRad: Math.abs(bowlingShoulder[0]),
  };
}

/**
 * Canonical 5-phase sequence for Wicketkeeper & Slip Fielders (Ref 3):
 * 1. ready -> 2. react -> 3. catch -> 4. secure -> 5. celebrate
 */
export const KEEPER_SLIP_PHASES = Object.freeze([
  'ready',
  'react',
  'catch',
  'secure',
  'celebrate',
]);

/**
 * Computes a smooth 5-phase Wicketkeeper pose (crouched ready stance -> lateral react/move ->
 * soft-hands catch -> secure into chest -> appeal/celebrate).
 * Compatible with WorldCricketLeague3DScene.js keeperRig bone layout.
 */
export function computeWicketkeeper5PhasePose(
  phase = 'ready',
  { progress = 0, lateralDir = 0, ballHeight = 0.85, elapsedTime = 0 } = {}
) {
  const safePhase = KEEPER_SLIP_PHASES.includes(phase) ? phase : 'ready';
  const p = Math.max(0, Math.min(1, Number(progress) || 0));
  const dir = Math.max(-1, Math.min(1, Number(lateralDir) || 0));
  const hNorm = Math.max(0, Math.min(1, ((Number(ballHeight) || 0.85) - 0.45) / 1.1));
  const tSec = Number(elapsedTime) || 0;
  const breathe = Math.sin(tSec * 2.8) * 0.01;
  const sway = Math.sin(tSec * 1.9) * 0.022;

  const readyPose = {
    pelvisY: 0.56 + breathe,
    pelvisRot: [0, sway * 0.22, sway * 0.32],
    spineRot: [0.58 + breathe * 1.1, 0, -sway * 0.2],
    chestRot: [0.12, 0, 0],
    headRot: [-0.54, -sway * 0.28, 0],
    leftHip: [-0.92, 0, 0.18],
    leftKnee: [1.32, 0, 0],
    leftFoot: [-0.36, 0, 0],
    rightHip: [-0.92, 0, -0.18],
    rightKnee: [1.32, 0, 0],
    rightFoot: [-0.36, 0, 0],
    leftShoulder: [-0.82 + breathe * 1.2, 0, -0.16],
    leftElbow: [-0.96, 0, 0],
    rightShoulder: [-0.82 + breathe * 1.2, 0, 0.16],
    rightElbow: [-0.96, 0, 0],
  };

  if (safePhase === 'ready') {
    return { ...readyPose, phase: 'ready', phaseProgress: p, lateralOffsetX: 0 };
  }

  const reactPose = {
    pelvisY: THREE.MathUtils.lerp(0.58, 0.72, hNorm) - Math.abs(dir) * 0.06,
    pelvisRot: [0, -dir * 0.16, -dir * 0.18],
    spineRot: [THREE.MathUtils.lerp(0.52, 0.34, hNorm), -dir * 0.12, -dir * 0.14],
    chestRot: [0.1, 0, 0],
    headRot: [THREE.MathUtils.lerp(-0.46, -0.28, hNorm), dir * 0.22, dir * 0.16],
    leftHip: [-0.82 - (dir > 0 ? 0.18 : 0), 0, 0.3 + Math.abs(dir) * 0.08],
    leftKnee: [1.14, 0, 0],
    leftFoot: [-0.3, 0, 0],
    rightHip: [-0.82 - (dir < 0 ? 0.18 : 0), 0, -0.3 - Math.abs(dir) * 0.08],
    rightKnee: [1.14, 0, 0],
    rightFoot: [-0.3, 0, 0],
    leftShoulder: [THREE.MathUtils.lerp(-0.98, -1.52, hNorm), 0, -0.16 + dir * 0.24],
    leftElbow: [-0.76, 0, 0],
    rightShoulder: [THREE.MathUtils.lerp(-0.98, -1.52, hNorm), 0, 0.16 + dir * 0.24],
    rightElbow: [-0.76, 0, 0],
  };

  const catchPose = {
    pelvisY: THREE.MathUtils.lerp(0.62, 0.84, hNorm) - Math.abs(dir) * 0.08,
    pelvisRot: [0, -dir * 0.22, -dir * 0.28],
    spineRot: [THREE.MathUtils.lerp(0.38, 0.18, hNorm), -dir * 0.16, -dir * 0.18],
    chestRot: [0.08, 0, 0],
    headRot: [THREE.MathUtils.lerp(-0.34, -0.16, hNorm), dir * 0.26, dir * 0.22],
    leftHip: [THREE.MathUtils.lerp(-0.74, -0.44, hNorm), 0, 0.26 + Math.abs(dir) * 0.1],
    leftKnee: [THREE.MathUtils.lerp(1.06, 0.62, hNorm), 0, 0],
    leftFoot: [-0.26, 0, 0],
    rightHip: [THREE.MathUtils.lerp(-0.74, -0.44, hNorm), 0, -0.26 - Math.abs(dir) * 0.1],
    rightKnee: [THREE.MathUtils.lerp(1.06, 0.62, hNorm), 0, 0],
    rightFoot: [-0.26, 0, 0],
    // Soft-hands cupped gloves reaching smoothly into ball line
    leftShoulder: [THREE.MathUtils.lerp(-1.08, -1.82, hNorm), 0, -0.22 + dir * 0.34],
    leftElbow: [-0.54, 0, 0],
    rightShoulder: [THREE.MathUtils.lerp(-1.08, -1.82, hNorm), 0, 0.22 + dir * 0.34],
    rightElbow: [-0.54, 0, 0],
  };

  const securePose = {
    pelvisY: THREE.MathUtils.lerp(0.6, 0.78, hNorm),
    pelvisRot: [0, -dir * 0.1, -dir * 0.08],
    spineRot: [0.28, -dir * 0.06, 0],
    chestRot: [0.08, 0, 0],
    headRot: [-0.2, dir * 0.08, 0],
    leftHip: [-0.62, 0, 0.22],
    leftKnee: [0.88, 0, 0],
    leftFoot: [-0.24, 0, 0],
    rightHip: [-0.62, 0, -0.22],
    rightKnee: [0.88, 0, 0],
    rightFoot: [-0.24, 0, 0],
    // Cushion ball cleanly into chest
    leftShoulder: [-0.78, 0, -0.28],
    leftElbow: [-1.54, 0, 0],
    rightShoulder: [-0.78, 0, 0.28],
    rightElbow: [-1.54, 0, 0],
  };

  const hop = Math.abs(Math.sin(p * Math.PI * 2)) * 0.14;
  const celebratePose = {
    pelvisY: 0.88 + hop,
    pelvisRot: [0, 0.08 * Math.sin(p * Math.PI * 2), 0],
    spineRot: [-0.08, 0, 0],
    chestRot: [-0.06, 0, 0],
    headRot: [-0.24, 0, 0],
    leftHip: [-0.14 - hop * 0.65, 0, 0.12],
    leftKnee: [0.24 + hop * 1.05, 0, 0],
    leftFoot: [0.06, 0, 0],
    rightHip: [-0.14 - hop * 0.65, 0, -0.12],
    rightKnee: [0.24 + hop * 1.05, 0, 0],
    rightFoot: [0.06, 0, 0],
    // Iconic keeper appeal/celebrate: high raised glove arm
    leftShoulder: [-0.92, 0, 0.24],
    leftElbow: [-1.18, 0, 0],
    rightShoulder: [-2.76, 0, -0.32],
    rightElbow: [-0.26, 0, 0],
  };

  let blended;
  if (safePhase === 'react') {
    blended = blendPoseFrames(readyPose, reactPose, p);
  } else if (safePhase === 'catch') {
    blended = blendPoseFrames(reactPose, catchPose, p);
  } else if (safePhase === 'secure') {
    blended = blendPoseFrames(catchPose, securePose, p);
  } else {
    blended = blendPoseFrames(securePose, celebratePose, p);
  }

  return {
    ...blended,
    phase: safePhase,
    phaseProgress: p,
    lateralOffsetX: dir * (safePhase === 'react' ? 0.32 * p : safePhase === 'catch' ? 0.32 + 0.26 * p : 0.48),
  };
}

/**
 * Computes a smooth 5-phase Slip Fielder pose (low athletic slip stance -> react to edge ->
 * two-handed catch -> secure catch -> team celebration).
 * Compatible with WorldCricketLeague3DScene.js fielderRig bone layout.
 */
export function computeSlipFielder5PhasePose(
  phase = 'ready',
  { progress = 0, lateralDir = 0, catchHeight = 0.88, slipPosition = 1, elapsedTime = 0 } = {}
) {
  const safePhase = KEEPER_SLIP_PHASES.includes(phase) ? phase : 'ready';
  const p = Math.max(0, Math.min(1, Number(progress) || 0));
  const dir = Math.max(-1, Math.min(1, Number(lateralDir) || 0));
  const hNorm = Math.max(0, Math.min(1, ((Number(catchHeight) || 0.88) - 0.35) / 1.15));
  const slot = Math.max(1, Math.min(3, Math.floor(Number(slipPosition) || 1)));
  const tSec = Number(elapsedTime) || 0;
  const breathe = Math.sin(tSec * 2.5 + slot * 0.9) * 0.01;

  // Slip cordon crouches naturally (athletic hip alignment without bow-legged crab squat, subtle per-slot individuality!)
  const stanceRise = (slot - 1) * 0.028;
  const slotSkew = (slot - 2) * 0.045;
  const readyPose = {
    pelvisY: 0.68 + stanceRise + breathe,
    pelvisRot: [0.02, slotSkew, Math.sin(tSec * 1.6 + slot) * 0.015],
    spineRot: [0.46 - stanceRise * 1.2 + breathe, -slotSkew * 0.6, 0],
    chestRot: [0.09, 0, 0],
    headRot: [-0.4 + stanceRise, slotSkew * 0.5, 0],
    leftHip: [-0.66 + stanceRise * 1.1, 0, 0.11],
    leftKnee: [0.92 - stanceRise * 1.4, 0, 0],
    leftFoot: [-0.24, 0, 0],
    rightHip: [-0.64 + stanceRise * 1.1, 0, -0.11],
    rightKnee: [0.9 - stanceRise * 1.4, 0, 0],
    rightFoot: [-0.24, 0, 0],
    leftShoulder: [-0.7 + breathe, 0, -0.16],
    leftElbow: [-0.94, 0, 0],
    rightShoulder: [-0.68 + breathe, 0, 0.16],
    rightElbow: [-0.92, 0, 0],
  };

  if (safePhase === 'ready') {
    return { ...readyPose, phase: 'ready', phaseProgress: p, slipPosition: slot };
  }

  const reactPose = {
    pelvisY: THREE.MathUtils.lerp(0.62, 0.78, hNorm) - Math.abs(dir) * 0.08,
    pelvisRot: [0, -dir * 0.2, -dir * 0.24],
    spineRot: [THREE.MathUtils.lerp(0.56, 0.32, hNorm), -dir * 0.16, -dir * 0.16],
    chestRot: [0.08, 0, 0],
    headRot: [THREE.MathUtils.lerp(-0.46, -0.24, hNorm), dir * 0.24, dir * 0.18],
    leftHip: [-0.74 - (dir > 0 ? 0.2 : 0), 0, 0.26 + Math.abs(dir) * 0.1],
    leftKnee: [1.04, 0, 0],
    leftFoot: [-0.26, 0, 0],
    rightHip: [-0.74 - (dir < 0 ? 0.2 : 0), 0, -0.26 - Math.abs(dir) * 0.1],
    rightKnee: [1.04, 0, 0],
    rightFoot: [-0.26, 0, 0],
    leftShoulder: [THREE.MathUtils.lerp(-0.96, -1.62, hNorm), 0, -0.14 + dir * 0.28],
    leftElbow: [-0.64, 0, 0],
    rightShoulder: [THREE.MathUtils.lerp(-0.96, -1.62, hNorm), 0, 0.14 + dir * 0.28],
    rightElbow: [-0.64, 0, 0],
  };

  const catchPose = {
    pelvisY: THREE.MathUtils.lerp(0.58, 0.84, hNorm) - Math.abs(dir) * 0.12,
    pelvisRot: [0, -dir * 0.26, -dir * 0.38],
    spineRot: [THREE.MathUtils.lerp(0.46, 0.2, hNorm), -dir * 0.2, -dir * 0.22],
    chestRot: [0.08, 0, 0],
    headRot: [THREE.MathUtils.lerp(-0.36, -0.16, hNorm), dir * 0.28, dir * 0.26],
    leftHip: [THREE.MathUtils.lerp(-0.76, -0.44, hNorm), 0, 0.28 + Math.abs(dir) * 0.12],
    leftKnee: [THREE.MathUtils.lerp(1.08, 0.64, hNorm), 0, 0],
    leftFoot: [-0.24, 0, 0],
    rightHip: [THREE.MathUtils.lerp(-0.76, -0.44, hNorm), 0, -0.28 - Math.abs(dir) * 0.12],
    rightKnee: [THREE.MathUtils.lerp(1.08, 0.64, hNorm), 0, 0],
    rightFoot: [-0.24, 0, 0],
    leftShoulder: [THREE.MathUtils.lerp(-1.12, -1.88, hNorm), 0, -0.2 + dir * 0.38],
    leftElbow: [-0.48, 0, 0],
    rightShoulder: [THREE.MathUtils.lerp(-1.12, -1.88, hNorm), 0, 0.2 + dir * 0.38],
    rightElbow: [-0.48, 0, 0],
  };

  const securePose = {
    pelvisY: 0.72,
    pelvisRot: [0, -dir * 0.1, -dir * 0.08],
    spineRot: [0.26, 0, 0],
    chestRot: [0.06, 0, 0],
    headRot: [-0.2, 0, 0],
    leftHip: [-0.54, 0, 0.2],
    leftKnee: [0.78, 0, 0],
    leftFoot: [-0.22, 0, 0],
    rightHip: [-0.54, 0, -0.2],
    rightKnee: [0.78, 0, 0],
    rightFoot: [-0.22, 0, 0],
    leftShoulder: [-0.74, 0, -0.26],
    leftElbow: [-1.5, 0, 0],
    rightShoulder: [-0.74, 0, 0.26],
    rightElbow: [-1.5, 0, 0],
  };

  const pump = Math.sin(p * Math.PI * 3);
  const celebratePose = {
    pelvisY: 0.88 + Math.abs(pump) * 0.12,
    pelvisRot: [0, 0.14 * pump, 0],
    spineRot: [-0.06, -0.14 * pump, 0],
    chestRot: [-0.06, 0, 0],
    headRot: [-0.18, 0.08 * pump, 0],
    leftHip: [-0.18, 0, 0.12],
    leftKnee: [0.3, 0, 0],
    leftFoot: [0.06, 0, 0],
    rightHip: [-0.18, 0, -0.12],
    rightKnee: [0.3, 0, 0],
    rightFoot: [0.06, 0, 0],
    leftShoulder: [-1.12 - pump * 0.42, 0, 0.26],
    leftElbow: [-1.42, 0, 0],
    rightShoulder: [-2.42 + pump * 0.28, 0, -0.3],
    rightElbow: [-0.42, 0, 0],
  };

  let blended;
  if (safePhase === 'react') {
    blended = blendPoseFrames(readyPose, reactPose, p);
  } else if (safePhase === 'catch') {
    blended = blendPoseFrames(reactPose, catchPose, p);
  } else if (safePhase === 'secure') {
    blended = blendPoseFrames(catchPose, securePose, p);
  } else {
    blended = blendPoseFrames(securePose, celebratePose, p);
  }

  return {
    ...blended,
    phase: safePhase,
    phaseProgress: p,
    slipPosition: slot,
  };
}

export const BOWLER_RUNNING_CELEBRATION_STYLES = Object.freeze([
  'fist_pump',
  'airplane',
  'roar',
  'shush',
  'salute',
  'finger_point',
  'chainsaw',
  'knee_slide',
  'sky_arms',
  'thigh_slap',
  'heart_hands',
  'bow_crowd',
  'star_jump',
  'huddle_sky',
]);

const BOWLER_RUNNING_CELEBRATION_SET = new Set(BOWLER_RUNNING_CELEBRATION_STYLES);

const BOWLER_CELEBRATION_ARC_CONFIG = Object.freeze({
  fist_pump: Object.freeze({ defaultSign: 1, activeRunEnd: 1.0, lateralSpan: 6.4, midZOffset: 2.2, endZOffset: 1.75, peakSpeed: 5.7, strideRate: 17.5 }),
  airplane: Object.freeze({ defaultSign: 1, activeRunEnd: 1.0, lateralSpan: 7.2, midZOffset: 2.5, endZOffset: 1.35, peakSpeed: 6.2, strideRate: 18.2 }),
  roar: Object.freeze({ defaultSign: 1, activeRunEnd: 1.0, lateralSpan: 6.1, midZOffset: 2.2, endZOffset: 1.9, peakSpeed: 5.7, strideRate: 17.2 }),
  shush: Object.freeze({ defaultSign: -1, activeRunEnd: 1.0, lateralSpan: 5.4, midZOffset: 2.1, endZOffset: 1.7, peakSpeed: 4.8, strideRate: 14.5 }),
  salute: Object.freeze({ defaultSign: 1, activeRunEnd: 0.68, lateralSpan: 4.6, midZOffset: 2.1, endZOffset: 1.7, peakSpeed: 5.6, strideRate: 16.5 }),
  finger_point: Object.freeze({ defaultSign: -1, activeRunEnd: 1.0, lateralSpan: 6.5, midZOffset: 2.25, endZOffset: 1.75, peakSpeed: 5.8, strideRate: 17.6 }),
  chainsaw: Object.freeze({ defaultSign: 1, activeRunEnd: 0.76, lateralSpan: 5.8, midZOffset: 2.3, endZOffset: 1.85, peakSpeed: 5.9, strideRate: 17.8 }),
  knee_slide: Object.freeze({ defaultSign: -1, activeRunEnd: 0.88, lateralSpan: 6.3, midZOffset: 2.35, endZOffset: 1.8, peakSpeed: 6.1, strideRate: 17.4 }),
  sky_arms: Object.freeze({ defaultSign: 1, activeRunEnd: 1.0, lateralSpan: 6.8, midZOffset: 2.4, endZOffset: 1.65, peakSpeed: 5.9, strideRate: 17.6 }),
  thigh_slap: Object.freeze({ defaultSign: -1, activeRunEnd: 0.72, lateralSpan: 5.1, midZOffset: 2.15, endZOffset: 1.75, peakSpeed: 5.6, strideRate: 16.8 }),
  heart_hands: Object.freeze({ defaultSign: 1, activeRunEnd: 0.82, lateralSpan: 5.5, midZOffset: 2.1, endZOffset: 1.65, peakSpeed: 5.1, strideRate: 15.4 }),
  bow_crowd: Object.freeze({ defaultSign: -1, activeRunEnd: 0.68, lateralSpan: 4.8, midZOffset: 2.05, endZOffset: 1.6, peakSpeed: 5.4, strideRate: 16.2 }),
  star_jump: Object.freeze({ defaultSign: 1, activeRunEnd: 1.0, lateralSpan: 6.2, midZOffset: 2.3, endZOffset: 1.8, peakSpeed: 5.9, strideRate: 17.5 }),
  huddle_sky: Object.freeze({ defaultSign: -1, activeRunEnd: 0.78, lateralSpan: 5.3, midZOffset: 2.15, endZOffset: 1.85, peakSpeed: 5.4, strideRate: 16.4 }),
});

/**
 * Computes a smooth athletic curved celebration run trajectory across the lush outfield/square
 * turf off the pitch danger area across all 14 celebration styles, returning velocity-aligned
 * `facingRad`, `speedMps`, cumulative `stridePhase`, and curve `bankAngleRad` (zero backwards running).
 */
export function computeBowlerCelebrationArc(
  style = 'airplane',
  progress = 0,
  { startX = 0.34, startZ = -7.6, sideSign = 0 } = {}
) {
  const normStyle = BOWLER_RUNNING_CELEBRATION_SET.has(String(style || '').toLowerCase())
    ? String(style).toLowerCase()
    : 'fist_pump';
  const cfg = BOWLER_CELEBRATION_ARC_CONFIG[normStyle] || BOWLER_CELEBRATION_ARC_CONFIG.fist_pump;
  const p = Math.max(0, Math.min(1, Number(progress) || 0));
  const sx = Number.isFinite(Number(startX)) ? Number(startX) : 0.34;
  const sz = Number.isFinite(Number(startZ)) ? Number(startZ) : -7.6;

  // Sweep wide onto the green turf square (staying z < -4.8 inside the ±16m x ±21m directional shadow frustum)
  const arcSign = Number(sideSign) !== 0 ? Math.sign(Number(sideSign)) : cfg.defaultSign;

  // Styles with planted climax (salute, bow_crowd, thigh_slap, etc.) sprint off the pitch first then plant cleanly
  const activeRunEnd = cfg.activeRunEnd;
  const rawU = activeRunEnd > 0 ? Math.min(1, p / activeRunEnd) : 1;
  // Smooth ease-in-out sprinting curve with brisk initial acceleration
  const u = rawU < 0.15
    ? smoothstep(0, 0.15, rawU) * 0.15
    : 0.15 + (1 - Math.pow(1 - (rawU - 0.15) / 0.85, 1.35)) * 0.85;

  const { lateralSpan, midZOffset, endZOffset } = cfg;

  const p0x = sx;
  const p0z = sz;
  const p1x = sx + arcSign * (lateralSpan * 0.56);
  const p1z = sz + midZOffset;
  const p2x = sx + arcSign * lateralSpan;
  const p2z = sz + endZOffset;

  const inv = 1 - u;
  const x = inv * inv * p0x + 2 * inv * u * p1x + u * u * p2x;
  const z = inv * inv * p0z + 2 * inv * u * p1z + u * u * p2z;

  // Analytical tangent B'(u) for exact forward-facing velocity alignment
  const dxdU = 2 * inv * (p1x - p0x) + 2 * u * (p2x - p1x);
  const dzdU = 2 * inv * (p1z - p0z) + 2 * u * (p2z - p1z);
  const pathArcSpeed = Math.hypot(dxdU, dzdU);
  const facingRad = pathArcSpeed > 1e-4 ? Math.atan2(dxdU, dzdU) : arcSign * 1.25;

  const isPlantedClimax = activeRunEnd < 0.99 && p >= activeRunEnd;
  const speedEnvelope = isPlantedClimax
    ? 0
    : Math.sin(Math.min(1, (p / activeRunEnd) * 1.02) * Math.PI * 0.88 + 0.12);
  const speedMps = Math.max(0, cfg.peakSpeed * speedEnvelope);

  // Second derivative B''(u) for natural athletic curve-lean banking
  const ddxdU = 2 * (p2x - 2 * p1x + p0x);
  const ddzdU = 2 * (p2z - 2 * p1z + p0z);
  const crossCurvature = (dxdU * ddzdU - dzdU * ddxdU) / Math.max(1, Math.pow(pathArcSpeed, 3));
  const bankAngleRad = isPlantedClimax
    ? 0
    : THREE.MathUtils.clamp(crossCurvature * speedMps * 0.32, -0.26, 0.26);

  const stridePhase = u * cfg.strideRate;

  return {
    style: normStyle,
    progress: p,
    x,
    y: 0,
    z,
    facingRad,
    speedMps,
    stridePhase,
    bankAngleRad,
    isRunning: !isPlantedClimax && speedMps > 0.35,
  };
}

/**
 * Computes an energetic sprinting/striding bowler wicket celebration pose with real
 * alternating leg drive, flight bounce, curve banking, head turn, and distinct upper-body
 * choreography across all 14 celebration styles:
 * `fist_pump`, `airplane`, `roar`, `shush`, `salute`, `finger_point`, `chainsaw`,
 * `knee_slide`, `sky_arms`, `thigh_slap`, `heart_hands`, `bow_crowd`, `star_jump`, `huddle_sky`.
 */
export function computeBowlerRunningCelebrationPose(
  style = 'fist_pump',
  {
    stridePhase = null,
    speedMps = null,
    bankAngleRad = null,
    progress = null,
    elapsedTime = 0,
  } = {}
) {
  const normStyle = BOWLER_RUNNING_CELEBRATION_SET.has(String(style || '').toLowerCase())
    ? String(style).toLowerCase()
    : 'fist_pump';
  const tSec = Number(elapsedTime) || 0;
  const hasExplicitProgress = progress !== null && progress !== undefined && Number.isFinite(Number(progress));
  const p = hasExplicitProgress ? Math.max(0, Math.min(1, Number(progress))) : 0.35;
  const hasExplicitSpeed = speedMps !== null && speedMps !== undefined && Number.isFinite(Number(speedMps));
  const resolvedSpeed = hasExplicitSpeed ? Math.max(0, Number(speedMps)) : normStyle === 'shush' ? 4.7 : 5.7;

  const runPhase =
    stridePhase !== null && stridePhase !== undefined && Number.isFinite(Number(stridePhase))
      ? Number(stridePhase)
      : tSec * (normStyle === 'shush' || normStyle === 'heart_hands' ? 7.8 : 9.2);
  const s = Math.sin(runPhase);
  const c = Math.cos(runPhase);

  // Climax settle blend for styles that sprint off the pitch first (0..0.58) then plant/slide/bow
  const isPlantedStyle =
    normStyle === 'salute' ||
    normStyle === 'bow_crowd' ||
    normStyle === 'thigh_slap' ||
    normStyle === 'knee_slide';
  const climaxSettle = isPlantedStyle
    ? hasExplicitProgress
      ? smoothstep(0.58, 0.78, p)
      : hasExplicitSpeed && resolvedSpeed < 1.0
        ? 1
        : 0
    : 0;
  const strideWeight = 1 - climaxSettle;
  const sf =
    THREE.MathUtils.clamp(resolvedSpeed > 0.05 ? resolvedSpeed / 5.6 : 0.92, 0.52, 1.24) *
    (normStyle === 'shush' ? 0.82 : 1.0) *
    strideWeight;

  const bank =
    bankAngleRad !== null && bankAngleRad !== undefined && Number.isFinite(Number(bankAngleRad))
      ? THREE.MathUtils.clamp(Number(bankAngleRad), -0.28, 0.28) * strideWeight
      : Math.sin(tSec * 2.6) * 0.16 * strideWeight;

  const bounce = Math.abs(c) * 0.095 * sf;
  const baseLegs = {
    leftHip: [-0.15 - s * 0.78 * sf, 0, 0.06 + Math.max(0, bank) * 0.08],
    leftKnee: [Math.max(0.12, 0.14 + (0.46 - c * 0.54 + Math.max(0, -s) * 0.42) * sf), 0, 0],
    leftFoot: [s * 0.26 * sf, 0, 0],
    rightHip: [-0.15 + s * 0.78 * sf, 0, -0.06 + Math.min(0, bank) * 0.08],
    rightKnee: [Math.max(0.12, 0.14 + (0.46 + c * 0.54 + Math.max(0, s) * 0.42) * sf), 0, 0],
    rightFoot: [-s * 0.26 * sf, 0, 0],
  };

  if (normStyle === 'airplane') {
    const wingBank = bank + Math.sin(tSec * 3.4) * 0.16;
    return {
      style: 'airplane',
      isRunning: sf > 0.15,
      pelvisY: 0.885 + bounce,
      pelvisRot: [0.08 * Math.max(0.5, sf), -s * 0.12 * sf, wingBank],
      spineRot: [0.34 * Math.max(0.6, sf), s * 0.08 * sf, -wingBank * 0.52],
      chestRot: [0.08, 0, -wingBank * 0.36],
      headRot: [-0.34, Math.sin(tSec * 2.2) * 0.22, -wingBank * 0.24],
      ...baseLegs,
      leftShoulder: [-0.22, 0, 1.48 + wingBank * 0.16],
      leftElbow: [-0.12, 0, 0],
      rightShoulder: [-0.22, 0, -1.48 + wingBank * 0.16],
      rightElbow: [-0.12, 0, 0],
    };
  }

  if (normStyle === 'fist_pump') {
    const pump = Math.sin(tSec * 8.6 + runPhase * 0.35);
    const leap = Math.max(0, Math.sin(tSec * 4.4)) * 0.11;
    return {
      style: 'fist_pump',
      isRunning: sf > 0.15,
      pelvisY: 0.88 + bounce + leap,
      pelvisRot: [0.04, s * 0.14 * sf + 0.14 * pump, bank - 0.05 * pump],
      spineRot: [0.22 * Math.max(0.5, sf) - 0.1 * Math.max(0, pump), -0.26 * pump, -bank * 0.4 + 0.06 * pump],
      chestRot: [-0.04, -0.16 * pump, 0],
      headRot: [-0.24, 0.18 + 0.14 * pump, -bank * 0.28],
      ...baseLegs,
      leftShoulder: [-1.42 - pump * 0.84, 0, 0.28],
      leftElbow: [-1.52 + Math.max(0, pump) * 0.48, 0, 0],
      rightShoulder: [-0.68 + pump * 0.66, 0, -0.24],
      rightElbow: [-1.44 - Math.max(0, pump) * 0.25, 0, 0],
    };
  }

  if (normStyle === 'roar') {
    const leapWave = Math.max(0, Math.sin(tSec * 4.6));
    const shake = Math.sin(tSec * 16) * 0.065;
    return {
      style: 'roar',
      isRunning: sf > 0.15,
      pelvisY: 0.86 + bounce + leapWave * 0.15,
      pelvisRot: [THREE.MathUtils.lerp(0.04, -0.08, leapWave), s * 0.12 * sf, bank],
      spineRot: [
        THREE.MathUtils.lerp(0.24 * Math.max(0.55, sf), -0.24, leapWave) + shake * 0.35,
        -s * 0.14 * sf,
        -bank * 0.36,
      ],
      chestRot: [THREE.MathUtils.lerp(0.02, -0.16, leapWave), 0, 0],
      headRot: [-0.38 + shake * 0.45, Math.sin(tSec * 2.1) * 0.22, -bank * 0.22],
      leftHip: [baseLegs.leftHip[0] - leapWave * 0.22, 0, 0.14],
      leftKnee: [baseLegs.leftKnee[0] + leapWave * 0.32, 0, 0],
      leftFoot: baseLegs.leftFoot,
      rightHip: [baseLegs.rightHip[0] - leapWave * 0.22, 0, -0.14],
      rightKnee: [baseLegs.rightKnee[0] + leapWave * 0.32, 0, 0],
      rightFoot: baseLegs.rightFoot,
      leftShoulder: [-0.74 + shake, 0, 0.88],
      leftElbow: [-1.42, 0, 0],
      rightShoulder: [-0.74 - shake, 0, -0.88],
      rightElbow: [-1.42, 0, 0],
    };
  }

  if (normStyle === 'finger_point') {
    const pulse = Math.sin(tSec * 9.8) * 0.075;
    return {
      style: 'finger_point',
      isRunning: sf > 0.15,
      pelvisY: 0.885 + bounce,
      pelvisRot: [0.04, -0.12 + s * 0.12 * sf, bank],
      spineRot: [0.22 * Math.max(0.55, sf), 0.14 - s * 0.14 * sf, -bank * 0.42],
      chestRot: [-0.04, 0.06, -bank * 0.2],
      headRot: [-0.32, 0.16, -bank * 0.26],
      ...baseLegs,
      leftShoulder: [-2.96 + pulse, 0, 0.18],
      leftElbow: [-0.08, 0, 0],
      rightShoulder: [-0.16 - s * 0.72 * sf, 0, -0.24],
      rightElbow: [-1.32 - Math.max(0, s) * 0.2, 0, 0],
    };
  }

  if (normStyle === 'shush') {
    const sway = Math.sin(tSec * 2.8) * 0.04;
    return {
      style: 'shush',
      isRunning: sf > 0.15,
      pelvisY: 0.885 + bounce * 0.85,
      pelvisRot: [0.03, 0.16 + s * 0.08 * sf + sway, bank * 0.75],
      spineRot: [0.16 * Math.max(0.5, sf), -0.2 - s * 0.08 * sf, -bank * 0.32],
      chestRot: [-0.02, -0.06, 0],
      headRot: [-0.1, 0.26, -0.05],
      ...baseLegs,
      leftShoulder: [-0.24 + s * 0.42 * sf, 0, 0.42],
      leftElbow: [-0.98, 0, 0],
      rightShoulder: [-1.52 + sway * 0.35, -0.35, -0.22],
      rightElbow: [-1.85, 0, 0],
    };
  }

  if (normStyle === 'chainsaw') {
    // Brett Lee-style explosive chainsaw starter-cord rips across torso while charging
    const pull = Math.sin(tSec * 11.2 + runPhase * 0.3);
    const ripUp = Math.max(0, pull);
    return {
      style: 'chainsaw',
      isRunning: sf > 0.15,
      pelvisY: 0.865 + bounce + ripUp * 0.08,
      pelvisRot: [0.06, -0.24 + pull * 0.22, bank],
      spineRot: [0.28 - ripUp * 0.14, 0.32 - pull * 0.44, -bank * 0.35],
      chestRot: [0.06, -pull * 0.22, 0],
      headRot: [-0.22, 0.18 + pull * 0.16, -bank * 0.2],
      ...baseLegs,
      // Left hand braces invisible chainsaw handle across hip while right arm rips starter cord back-and-up!
      leftShoulder: [-0.96, 0.32, 0.24],
      leftElbow: [-0.72, 0, 0],
      rightShoulder: [-1.18 + pull * 1.12, -0.28, -0.42],
      rightElbow: [-0.62 - ripUp * 1.04, 0, 0],
    };
  }

  if (normStyle === 'knee_slide') {
    // Explosive turf sprint (0..0.58) dropping into an iconic stadium turf knee-slide with arms thrown skyward!
    const runPose = {
      pelvisY: 0.885 + bounce,
      pelvisRot: [0.06, s * 0.14 * sf, bank],
      spineRot: [0.28, -s * 0.16 * sf, -bank * 0.38],
      chestRot: [0.06, 0, 0],
      headRot: [-0.24, 0, -bank * 0.2],
      ...baseLegs,
      leftShoulder: [-0.82 + s * 0.56 * sf, 0, 0.32],
      leftElbow: [-1.24, 0, 0],
      rightShoulder: [-0.82 - s * 0.56 * sf, 0, -0.32],
      rightElbow: [-1.24, 0, 0],
    };
    const slideSway = Math.sin(tSec * 6.0) * 0.05;
    const slidePose = {
      pelvisY: 0.46,
      pelvisRot: [-0.14, 0.08, slideSway],
      spineRot: [-0.26, -0.06, -slideSway * 0.6],
      chestRot: [-0.16, 0, 0],
      headRot: [-0.34, slideSway * 1.8, 0],
      leftHip: [0.32, 0, 0.12],
      leftKnee: [2.08, 0, 0],
      leftFoot: [0.46, 0, 0],
      rightHip: [0.56, 0, -0.12],
      rightKnee: [1.72, 0, 0],
      rightFoot: [0.38, 0, 0],
      leftShoulder: [-2.36 + slideSway, 0, 0.68],
      leftElbow: [-0.38, 0, 0],
      rightShoulder: [-2.36 - slideSway, 0, -0.68],
      rightElbow: [-0.38, 0, 0],
    };
    const blendedSlide = climaxSettle <= 0.001
      ? runPose
      : climaxSettle >= 0.999
        ? slidePose
        : blendPoseFrames(runPose, slidePose, climaxSettle, { smooth: false });
    return {
      ...blendedSlide,
      style: 'knee_slide',
      isRunning: climaxSettle < 0.7 && sf > 0.15,
    };
  }

  if (normStyle === 'sky_arms') {
    // Wide triumphant double V-arms raised toward the stadium lights while sprinting across the square
    const wave = Math.sin(tSec * 5.2) * 0.08;
    return {
      style: 'sky_arms',
      isRunning: sf > 0.15,
      pelvisY: 0.89 + bounce,
      pelvisRot: [0.02, s * 0.12 * sf, bank],
      spineRot: [-0.08 + 0.12 * sf, -s * 0.12 * sf, -bank * 0.36],
      chestRot: [-0.12, 0, 0],
      headRot: [-0.42, Math.sin(tSec * 2.4) * 0.18, -bank * 0.2],
      ...baseLegs,
      leftShoulder: [-2.78 + wave, 0, 0.56],
      leftElbow: [-0.16, 0, 0],
      rightShoulder: [-2.78 - wave, 0, -0.56],
      rightElbow: [-0.16, 0, 0],
    };
  }

  if (normStyle === 'thigh_slap') {
    // Shikhar Dhawan "Gabbar" thigh-slap: brisk sprint planting into wide stance, right palm slapping raised right thigh while left arm points high!
    const runPose = {
      pelvisY: 0.885 + bounce,
      pelvisRot: [0.05, s * 0.14 * sf, bank],
      spineRot: [0.24, -s * 0.14 * sf, -bank * 0.34],
      chestRot: [0.04, 0, 0],
      headRot: [-0.2, 0.1, -bank * 0.2],
      ...baseLegs,
      leftShoulder: [-1.85, 0, 0.28],
      leftElbow: [-0.45, 0, 0],
      rightShoulder: [-0.48 - s * 0.55 * sf, 0, -0.22],
      rightElbow: [-1.22, 0, 0],
    };
    const slap = Math.max(0, Math.sin(tSec * 9.6));
    const plantedSlap = {
      pelvisY: 0.82 + slap * 0.04,
      pelvisRot: [0, -0.14, 0.05],
      spineRot: [-0.08, 0.16, -0.08],
      chestRot: [-0.08, 0.06, 0],
      headRot: [-0.24, -0.12, 0],
      leftHip: [-0.16, 0, 0.22],
      leftKnee: [0.34, 0, 0],
      leftFoot: [-0.12, 0, 0],
      rightHip: [-0.62 - slap * 0.28, 0, -0.26],
      rightKnee: [0.88 + slap * 0.32, 0, 0],
      rightFoot: [-0.14, 0, 0],
      leftShoulder: [-2.82, 0, 0.44],
      leftElbow: [-0.22, 0, 0],
      rightShoulder: [-0.94 + slap * 0.48, 0.18, -0.24],
      rightElbow: [-0.54 - slap * 0.42, 0, 0],
    };
    const blendedSlap = climaxSettle <= 0.001
      ? runPose
      : climaxSettle >= 0.999
        ? plantedSlap
        : blendPoseFrames(runPose, plantedSlap, climaxSettle, { smooth: false });
    return {
      ...blendedSlap,
      style: 'thigh_slap',
      isRunning: climaxSettle < 0.72 && sf > 0.15,
    };
  }

  if (normStyle === 'heart_hands') {
    // Both arms raised & elbows bent inward framing a heart salute to the pavilion stands
    const pulse = Math.sin(tSec * 6.4) * 0.05;
    return {
      style: 'heart_hands',
      isRunning: sf > 0.15,
      pelvisY: 0.885 + bounce * 0.9,
      pelvisRot: [0.03, s * 0.1 * sf, bank * 0.8],
      spineRot: [0.14 * Math.max(0.45, sf), -s * 0.1 * sf, -bank * 0.3],
      chestRot: [-0.04, 0, 0],
      headRot: [-0.18, Math.sin(tSec * 2.5) * 0.14, -bank * 0.18],
      ...baseLegs,
      leftShoulder: [-1.72 + pulse, 0.46, 0.48],
      leftElbow: [-1.76 - pulse, 0, 0],
      rightShoulder: [-1.72 + pulse, -0.46, -0.48],
      rightElbow: [-1.76 - pulse, 0, 0],
    };
  }

  if (normStyle === 'bow_crowd') {
    // Sprint onto the lush turf square (0..0.58), then plant into a theatrical gentleman's pavilion bow
    const runPose = {
      pelvisY: 0.885 + bounce,
      pelvisRot: [0.04, s * 0.12 * sf, bank],
      spineRot: [0.22, -s * 0.12 * sf, -bank * 0.34],
      chestRot: [0.04, 0, 0],
      headRot: [-0.18, 0.1, -bank * 0.2],
      ...baseLegs,
      leftShoulder: [s * 0.56 * sf, 0, 0.18],
      leftElbow: [-1.14, 0, 0],
      rightShoulder: [-s * 0.56 * sf, 0, -0.18],
      rightElbow: [-1.14, 0, 0],
    };
    const bowDepth = smoothstep(0.62, 0.88, p);
    const plantedBow = {
      pelvisY: 0.84,
      pelvisRot: [0.22 * bowDepth, 0.06, 0],
      spineRot: [0.64 * bowDepth, -0.08, 0],
      chestRot: [0.24 * bowDepth, 0, 0],
      headRot: [0.18 * bowDepth, 0, 0],
      leftHip: [-0.34, 0, 0.1],
      leftKnee: [0.38, 0, 0],
      leftFoot: [-0.06, 0, 0],
      rightHip: [0.18, 0, -0.1],
      rightKnee: [0.16, 0, 0],
      rightFoot: [-0.14, 0, 0],
      // Left arm swept gracefully behind back, right arm tucked across chest
      leftShoulder: [0.46, -0.28, 0.62],
      leftElbow: [-1.32, 0, 0],
      rightShoulder: [-0.82, -0.52, -0.28],
      rightElbow: [-1.62, 0, 0],
    };
    const blendedBow = climaxSettle <= 0.001
      ? runPose
      : climaxSettle >= 0.999
        ? plantedBow
        : blendPoseFrames(runPose, plantedBow, climaxSettle, { smooth: false });
    return {
      ...blendedBow,
      style: 'bow_crowd',
      isRunning: climaxSettle < 0.72 && sf > 0.15,
    };
  }

  if (normStyle === 'star_jump') {
    // Sprinting run-up launching into airborne star-jump leaps (wide splayed V-arms & straddled legs at apex!)
    const jumpWindow = hasExplicitProgress && p >= 0.52 && p <= 0.92
      ? Math.sin(((p - 0.52) / 0.4) * Math.PI)
      : Math.max(0, Math.sin(tSec * 4.8));
    return {
      style: 'star_jump',
      isRunning: sf > 0.15,
      pelvisY: 0.885 + bounce * (1 - jumpWindow * 0.5) + jumpWindow * 0.28,
      pelvisRot: [-0.06 * jumpWindow, s * 0.1 * sf * (1 - jumpWindow), bank * (1 - jumpWindow)],
      spineRot: [0.18 * (1 - jumpWindow) - 0.14 * jumpWindow, 0, -bank * 0.3],
      chestRot: [-0.1 * jumpWindow, 0, 0],
      headRot: [-0.28 - 0.14 * jumpWindow, 0, 0],
      leftHip: [THREE.MathUtils.lerp(baseLegs.leftHip[0], -0.18, jumpWindow), 0, THREE.MathUtils.lerp(0.06, 0.48, jumpWindow)],
      leftKnee: [THREE.MathUtils.lerp(baseLegs.leftKnee[0], 0.24, jumpWindow), 0, 0],
      leftFoot: [THREE.MathUtils.lerp(baseLegs.leftFoot[0], 0.18, jumpWindow), 0, 0],
      rightHip: [THREE.MathUtils.lerp(baseLegs.rightHip[0], -0.18, jumpWindow), 0, THREE.MathUtils.lerp(-0.06, -0.48, jumpWindow)],
      rightKnee: [THREE.MathUtils.lerp(baseLegs.rightKnee[0], 0.24, jumpWindow), 0, 0],
      rightFoot: [THREE.MathUtils.lerp(baseLegs.rightFoot[0], 0.18, jumpWindow), 0, 0],
      leftShoulder: [-2.48 - jumpWindow * 0.26, 0, 0.52 + jumpWindow * 0.42],
      leftElbow: [-0.22 * (1 - jumpWindow * 0.5), 0, 0],
      rightShoulder: [-2.48 - jumpWindow * 0.26, 0, -0.52 - jumpWindow * 0.42],
      rightElbow: [-0.22 * (1 - jumpWindow * 0.5), 0, 0],
    };
  }

  if (normStyle === 'huddle_sky') {
    // Rallying teammates inward while pointing both index fingers skyward in team huddle unison
    const rally = Math.sin(tSec * 7.4);
    const bounceHop = Math.max(0, rally) * 0.1;
    return {
      style: 'huddle_sky',
      isRunning: sf > 0.15,
      pelvisY: 0.88 + bounce * 0.85 + bounceHop,
      pelvisRot: [0.02, s * 0.1 * sf + rally * 0.08, bank * 0.7],
      spineRot: [0.12 * sf - 0.08, -rally * 0.12, -bank * 0.28],
      chestRot: [-0.08, 0, 0],
      headRot: [-0.36, rally * 0.18, 0],
      ...baseLegs,
      leftShoulder: [-2.68 - bounceHop * 1.4, 0, 0.34],
      leftElbow: [-0.28, 0, 0],
      rightShoulder: [-2.68 - bounceHop * 1.4, 0, -0.34],
      rightElbow: [-0.28, 0, 0],
    };
  }

  // 'salute': brisk run-off stride blending smoothly into crisp planted brow salute
  const breath = Math.sin(tSec * 2.4) * 0.012;
  const runPose = {
    pelvisY: 0.885 + bounce,
    pelvisRot: [0.04, s * 0.12 * sf, bank],
    spineRot: [0.22 * Math.max(0.5, sf), -s * 0.14 * sf, -bank * 0.35],
    chestRot: [0.02, 0, 0],
    headRot: [-0.18, 0.12, -bank * 0.2],
    ...baseLegs,
    leftShoulder: [s * 0.58 * sf, 0, 0.12],
    leftElbow: [-1.18, 0, 0],
    rightShoulder: [-1.62 - Math.abs(s) * 0.24, 0, -0.36],
    rightElbow: [-1.54, 0, 0],
  };
  const plantedSalute = {
    pelvisY: 0.9 + breath,
    pelvisRot: [0, 0.08, 0],
    spineRot: [-0.05, -0.04, 0],
    chestRot: [-0.05, 0, 0],
    headRot: [-0.08, 0.06, 0],
    leftHip: [-0.04, 0, 0.08],
    leftKnee: [0.08, 0, 0],
    leftFoot: [0, 0, 0],
    rightHip: [-0.04, 0, -0.08],
    rightKnee: [0.08, 0, 0],
    rightFoot: [0, 0, 0],
    leftShoulder: [0.08, 0, 0.08],
    leftElbow: [-0.12, 0, 0],
    rightShoulder: [-1.96, 0, -0.44],
    rightElbow: [-1.64, 0, 0],
  };
  const blendedSalute = climaxSettle <= 0.001
    ? runPose
    : climaxSettle >= 0.999
      ? plantedSalute
      : blendPoseFrames(runPose, plantedSalute, climaxSettle, { smooth: false });
  return {
    ...blendedSalute,
    style: 'salute',
    isRunning: climaxSettle < 0.75 && sf > 0.15,
  };
}

export const TEAM_FIELDER_CELEBRATION_MOVES = Object.freeze([
  'arms_up_sprint',
  'overhead_clap',
  'high_five_jump',
  'double_fist_pump',
  'knee_bend_cheer',
  'point_at_bowler',
]);

/**
 * Computes varied, non-cloned celebration kinematics for converging fielders & wicketkeeper
 * joining the bowler's/catcher's team celebration huddle (`isRunningIn` sprint-in vs stationary huddle cheer).
 * Compatible directly with `WorldCricketLeague3DScene._applyHumanPose`.
 */
export function computeTeamFielderCelebrationPose(
  style = 'fist_pump',
  progress = 0,
  {
    isRunningIn = false,
    roleIndex = 0,
    isKeeper = false,
    stridePhase = null,
    speedMps = null,
    turnBank = 0,
    elapsedTime = 0,
  } = {}
) {
  const normStyle = BOWLER_RUNNING_CELEBRATION_SET.has(String(style || '').toLowerCase())
    ? String(style).toLowerCase()
    : 'fist_pump';
  const p = Math.max(0, Math.min(1, Number(progress) || 0));
  const safeRole = Math.max(0, Math.floor(Math.abs(Number(roleIndex) || 0)));
  const tSec = Number(elapsedTime) || 0;
  const styleIdx = Math.max(0, BOWLER_RUNNING_CELEBRATION_STYLES.indexOf(normStyle));
  const moveIdx = isKeeper
    ? (styleIdx + 2) % TEAM_FIELDER_CELEBRATION_MOVES.length
    : (safeRole + styleIdx) % TEAM_FIELDER_CELEBRATION_MOVES.length;
  const moveVariant = TEAM_FIELDER_CELEBRATION_MOVES[moveIdx];
  const phaseOffset = safeRole * 0.73 + (isKeeper ? 0.45 : 0);

  if (isRunningIn) {
    const resolvedSpeed =
      speedMps !== null && speedMps !== undefined && Number.isFinite(Number(speedMps))
        ? Math.max(0.5, Number(speedMps))
        : 5.2;
    const sf = THREE.MathUtils.clamp(resolvedSpeed / 5.4, 0.55, 1.2);
    const sp =
      stridePhase !== null && stridePhase !== undefined && Number.isFinite(Number(stridePhase))
        ? Number(stridePhase)
        : tSec * 8.6 + phaseOffset;
    const s = Math.sin(sp);
    const c = Math.cos(sp);
    const bank = THREE.MathUtils.clamp(Number(turnBank) || 0, -0.24, 0.24);
    const bounce = Math.abs(c) * 0.082 * sf;

    const legs = {
      leftHip: [-0.14 - s * 0.74 * sf, 0, 0.06 + Math.max(0, bank) * 0.07],
      leftKnee: [Math.max(0.14, 0.16 + (0.44 - c * 0.5 + Math.max(0, -s) * 0.38) * sf), 0, 0],
      leftFoot: [s * 0.24 * sf, 0, 0],
      rightHip: [-0.14 + s * 0.74 * sf, 0, -0.06 + Math.min(0, bank) * 0.07],
      rightKnee: [Math.max(0.14, 0.16 + (0.44 + c * 0.5 + Math.max(0, s) * 0.38) * sf), 0, 0],
      rightFoot: [-s * 0.24 * sf, 0, 0],
    };

    let arms;
    if (moveVariant === 'arms_up_sprint') {
      const wave = Math.sin(tSec * 6.2 + phaseOffset) * 0.1;
      arms = {
        leftShoulder: [-2.52 + wave, 0, 0.48],
        leftElbow: [-0.24, 0, 0],
        rightShoulder: [-2.52 - wave, 0, -0.48],
        rightElbow: [-0.24, 0, 0],
      };
    } else if (moveVariant === 'overhead_clap') {
      const clap = Math.max(0, Math.sin(tSec * 7.8 + phaseOffset));
      arms = {
        leftShoulder: [-2.42, 0.18 * clap, 0.46 - clap * 0.42],
        leftElbow: [-0.36 - clap * 0.18, 0, 0],
        rightShoulder: [-2.42, -0.18 * clap, -0.46 + clap * 0.42],
        rightElbow: [-0.36 - clap * 0.18, 0, 0],
      };
    } else if (moveVariant === 'high_five_jump') {
      arms = {
        leftShoulder: [s * 0.55 * sf - 0.16, 0, 0.22],
        leftElbow: [-1.18, 0, 0],
        rightShoulder: [-2.72 + Math.sin(tSec * 6 + phaseOffset) * 0.12, 0, -0.26],
        rightElbow: [-0.18, 0, 0],
      };
    } else if (moveVariant === 'double_fist_pump') {
      const pump = Math.sin(tSec * 8.4 + phaseOffset);
      arms = {
        leftShoulder: [-1.36 - pump * 0.45, 0, 0.34],
        leftElbow: [-1.42, 0, 0],
        rightShoulder: [-1.36 + pump * 0.45, 0, -0.34],
        rightElbow: [-1.42, 0, 0],
      };
    } else if (moveVariant === 'point_at_bowler') {
      arms = {
        leftShoulder: [-1.62 + Math.sin(tSec * 7 + phaseOffset) * 0.08, 0, 0.18],
        leftElbow: [-0.14, 0, 0],
        rightShoulder: [-s * 0.62 * sf - 0.12, 0, -0.22],
        rightElbow: [-1.24, 0, 0],
      };
    } else {
      // 'knee_bend_cheer': wide open welcoming arms sprinting into the team huddle
      arms = {
        leftShoulder: [-1.44, 0, 0.86],
        leftElbow: [-0.48, 0, 0],
        rightShoulder: [-1.44, 0, -0.86],
        rightElbow: [-0.48, 0, 0],
      };
    }

    return {
      style: normStyle,
      moveVariant,
      isRunning: true,
      progress: p,
      roleIndex: safeRole,
      pelvisY: 0.875 + bounce,
      pelvisRot: [0.05, s * 0.12 * sf, bank],
      spineRot: [0.22 * sf, -s * 0.14 * sf, -bank * 0.35],
      chestRot: [0.04, 0, 0],
      headRot: [-0.22, Math.sin(tSec * 2.6 + phaseOffset) * 0.14, -bank * 0.2],
      ...legs,
      ...arms,
    };
  }

  // Arrived at team huddle / celebrating in-place with lively asynchronous hops, claps & high-fives
  const beat = tSec * 6.8 + phaseOffset + p * Math.PI * 2;
  const wave = Math.sin(beat);
  const hop = Math.max(0, Math.sin(beat * 0.85)) * (moveVariant === 'high_five_jump' ? 0.19 : 0.11);

  if (moveVariant === 'overhead_clap') {
    const clap = Math.max(0, wave);
    return {
      style: normStyle,
      moveVariant,
      isRunning: false,
      progress: p,
      roleIndex: safeRole,
      pelvisY: 0.88 + hop * 0.7,
      pelvisRot: [0, wave * 0.08, 0],
      spineRot: [-0.06, -wave * 0.08, 0],
      chestRot: [-0.06, 0, 0],
      headRot: [-0.28, wave * 0.1, 0],
      leftHip: [-0.14 - hop * 0.5, 0, 0.12],
      leftKnee: [0.26 + hop * 0.8, 0, 0],
      leftFoot: [0.04, 0, 0],
      rightHip: [-0.14 - hop * 0.5, 0, -0.12],
      rightKnee: [0.26 + hop * 0.8, 0, 0],
      rightFoot: [0.04, 0, 0],
      leftShoulder: [-2.54, 0.22 * clap, 0.52 - clap * 0.48],
      leftElbow: [-0.34 - clap * 0.22, 0, 0],
      rightShoulder: [-2.54, -0.22 * clap, -0.52 + clap * 0.48],
      rightElbow: [-0.34 - clap * 0.22, 0, 0],
    };
  }

  if (moveVariant === 'high_five_jump') {
    return {
      style: normStyle,
      moveVariant,
      isRunning: false,
      progress: p,
      roleIndex: safeRole,
      pelvisY: 0.88 + hop,
      pelvisRot: [-0.04 * (hop / 0.19), 0.1, 0],
      spineRot: [-0.12, -0.14, 0],
      chestRot: [-0.08, 0, 0],
      headRot: [-0.34, 0.08, 0],
      leftHip: [-0.22 - hop * 1.1, 0, 0.14],
      leftKnee: [0.36 + hop * 1.6, 0, 0],
      leftFoot: [0.12, 0, 0],
      rightHip: [-0.16 - hop * 0.8, 0, -0.14],
      rightKnee: [0.28 + hop * 1.2, 0, 0],
      rightFoot: [0.12, 0, 0],
      leftShoulder: [-0.96, 0, 0.34],
      leftElbow: [-1.24, 0, 0],
      rightShoulder: [-2.88 - hop * 0.4, 0, -0.22],
      rightElbow: [-0.14, 0, 0],
    };
  }

  if (moveVariant === 'double_fist_pump') {
    return {
      style: normStyle,
      moveVariant,
      isRunning: false,
      progress: p,
      roleIndex: safeRole,
      pelvisY: 0.86 + Math.abs(wave) * 0.08,
      pelvisRot: [0, wave * 0.14, 0],
      spineRot: [-0.08 - Math.max(0, wave) * 0.1, -wave * 0.16, 0],
      chestRot: [-0.08, 0, 0],
      headRot: [-0.22, wave * 0.12, 0],
      leftHip: [-0.2, 0, 0.15],
      leftKnee: [0.34, 0, 0],
      leftFoot: [-0.06, 0, 0],
      rightHip: [-0.2, 0, -0.15],
      rightKnee: [0.34, 0, 0],
      rightFoot: [-0.06, 0, 0],
      leftShoulder: [-1.42 - wave * 0.56, 0, 0.44],
      leftElbow: [-1.46 + Math.max(0, wave) * 0.35, 0, 0],
      rightShoulder: [-1.42 - wave * 0.56, 0, -0.44],
      rightElbow: [-1.46 + Math.max(0, wave) * 0.35, 0, 0],
    };
  }

  if (moveVariant === 'knee_bend_cheer') {
    const crouchPulse = Math.max(0, -wave) * 0.11;
    return {
      style: normStyle,
      moveVariant,
      isRunning: false,
      progress: p,
      roleIndex: safeRole,
      pelvisY: 0.84 - crouchPulse + hop * 0.5,
      pelvisRot: [0.06, 0, 0],
      spineRot: [0.16 - hop * 0.6, 0, 0],
      chestRot: [-0.04, 0, 0],
      headRot: [-0.26, wave * 0.14, 0],
      leftHip: [-0.42 - crouchPulse * 1.6, 0, 0.22],
      leftKnee: [0.68 + crouchPulse * 2.2, 0, 0],
      leftFoot: [-0.18, 0, 0],
      rightHip: [-0.42 - crouchPulse * 1.6, 0, -0.22],
      rightKnee: [0.68 + crouchPulse * 2.2, 0, 0],
      rightFoot: [-0.18, 0, 0],
      leftShoulder: [-1.18 - Math.max(0, wave) * 0.65, 0, 0.72],
      leftElbow: [-1.36, 0, 0],
      rightShoulder: [-1.18 - Math.max(0, wave) * 0.65, 0, -0.72],
      rightElbow: [-1.36, 0, 0],
    };
  }

  if (moveVariant === 'point_at_bowler') {
    return {
      style: normStyle,
      moveVariant,
      isRunning: false,
      progress: p,
      roleIndex: safeRole,
      pelvisY: 0.88 + hop * 0.75,
      pelvisRot: [0, -0.14 + wave * 0.08, 0],
      spineRot: [-0.04, 0.16, 0],
      chestRot: [-0.04, 0, 0],
      headRot: [-0.18, -0.08, 0],
      leftHip: [-0.16, 0, 0.12],
      leftKnee: [0.28, 0, 0],
      leftFoot: [-0.04, 0, 0],
      rightHip: [-0.16, 0, -0.12],
      rightKnee: [0.28, 0, 0],
      rightFoot: [-0.04, 0, 0],
      leftShoulder: [-1.68 + wave * 0.12, 0, 0.2],
      leftElbow: [-0.12, 0, 0],
      rightShoulder: [-2.42 - Math.max(0, wave) * 0.3, 0, -0.36],
      rightElbow: [-0.46, 0, 0],
    };
  }

  // 'arms_up_sprint' arrived in huddle -> wide double sky-reach celebration
  return {
    style: normStyle,
    moveVariant,
    isRunning: false,
    progress: p,
    roleIndex: safeRole,
    pelvisY: 0.89 + hop,
    pelvisRot: [0, wave * 0.08, 0],
    spineRot: [-0.1, -wave * 0.08, 0],
    chestRot: [-0.1, 0, 0],
    headRot: [-0.34, wave * 0.12, 0],
    leftHip: [-0.16 - hop * 0.6, 0, 0.14],
    leftKnee: [0.28 + hop * 0.9, 0, 0],
    leftFoot: [0.06, 0, 0],
    rightHip: [-0.16 - hop * 0.6, 0, -0.14],
    rightKnee: [0.28 + hop * 0.9, 0, 0],
    rightFoot: [0.06, 0, 0],
    leftShoulder: [-2.72 + wave * 0.14, 0, 0.56],
    leftElbow: [-0.2, 0, 0],
    rightShoulder: [-2.72 - wave * 0.14, 0, -0.56],
    rightElbow: [-0.2, 0, 0],
  };
}

/**
 * Computes a continuous 2-stage incoming batsman walk-in & guard-settling pose in canonical RHB coordinates:
 *  - Stage 1 (`0.00..0.68`, `'walking'`): natural padded-leg walking gait from off-pitch (`startX, startZ`)
 *    onto the popping crease while carrying the willow bat comfortably in front of the hip.
 *  - Stage 2 (`0.68..1.00`, `'taking_guard'`): pivots smoothly into side-on batting stance, taps bat toe
 *    twice on the popping crease turf, and settles cleanly into ready guard (`0` pop into next `runup`).
 */
export function computeBatsmanWalkInPose(
  progress = 0,
  {
    elapsedTime = 0,
    creaseOffsetX = 0,
    baseBatterX = -0.46,
    poppingCreaseZ = 8.84,
    startX = null,
    startZ = null,
    currentX = null,
    currentZ = null,
    stridePhase = null,
  } = {}
) {
  const p = Math.max(0, Math.min(1, Number(progress) || 0));
  const tSec = Number(elapsedTime) || 0;
  const cx = Math.max(-0.55, Math.min(0.55, Number(creaseOffsetX) || 0));
  const targetX = baseBatterX + cx;
  const targetZ = poppingCreaseZ + 0.04;

  const sX = startX !== null && startX !== undefined && Number.isFinite(Number(startX))
    ? Number(startX)
    : baseBatterX - 4.2;
  const sZ = startZ !== null && startZ !== undefined && Number.isFinite(Number(startZ))
    ? Number(startZ)
    : poppingCreaseZ + 1.85;

  const walkT = smoothstep(0.0, 0.68, p);
  const settleBlend = smoothstep(0.58, 0.74, p);
  const hasCurrent =
    currentX !== null &&
    currentX !== undefined &&
    Number.isFinite(Number(currentX)) &&
    currentZ !== null &&
    currentZ !== undefined &&
    Number.isFinite(Number(currentZ));

  const gx = hasCurrent
    ? THREE.MathUtils.lerp(Number(currentX), targetX, settleBlend)
    : THREE.MathUtils.lerp(sX, targetX, walkT);
  const gz = hasCurrent
    ? THREE.MathUtils.lerp(Number(currentZ), targetZ, settleBlend)
    : THREE.MathUtils.lerp(sZ, targetZ, walkT);

  // Chest local +X aims along canonical walking vector (dxc, dzc) via pelvisRot.y = atan2(-dzc, dxc)
  const dxc = targetX - sX;
  const dzc = targetZ - sZ;
  const walkYaw = Math.hypot(dxc, dzc) > 0.05 ? Math.atan2(-dzc, dxc) : 0.42;

  const sp =
    stridePhase !== null && stridePhase !== undefined && Number.isFinite(Number(stridePhase))
      ? Number(stridePhase)
      : p * Math.PI * 7.5;
  const strideEnv = 1 - smoothstep(0.54, 0.7, p);
  const sw = Math.sin(sp) * strideEnv;
  const cw = Math.cos(sp) * strideEnv;
  const walkBob = Math.abs(cw) * 0.036 * strideEnv;

  const fwdCarry = 0.23 + sw * 0.034;
  const sideCarry = 0.095;
  const cosW = Math.cos(walkYaw);
  const sinW = Math.sin(walkYaw);

  const walkFrontHipRz = 0.14 + sw * 0.42;
  const walkFrontKneeRz = -Math.max(0.14, 0.28 - cw * 0.22 + Math.max(0, -sw) * 0.24);
  const walkBackHipRz = 0.14 - sw * 0.42;
  const walkBackKneeRz = -Math.max(0.14, 0.28 + cw * 0.22 + Math.max(0, sw) * 0.24);

  const walkingPose = {
    groupPos: [gx, 0, gz],
    pelvisY: 0.895 + walkBob,
    pelvisRot: [0, walkYaw, -sw * 0.025],
    torsoRot: [-sw * 0.035, -sw * 0.075, -0.09],
    headRot: [-0.04, THREE.MathUtils.clamp(0.45 - walkYaw * 0.65, -0.75, 0.75), 0.08],
    batPos: [
      gx + fwdCarry * cosW + sideCarry * sinW,
      1.03 + walkBob * 0.85 + sw * 0.024,
      gz - fwdCarry * sinW + sideCarry * cosW,
    ],
    batRot: [1.22 + sw * 0.1, -walkYaw * 0.65 - 0.16, 0.22],
    frontHipRot: [0.07, 0.02, walkFrontHipRz],
    frontKneeRot: [0, 0, walkFrontKneeRz],
    frontFootRot: [-0.07, 0, -(walkFrontHipRz + walkFrontKneeRz) * 0.65],
    backHipRot: [-0.07, -0.02, walkBackHipRz],
    backKneeRot: [0, 0, walkBackKneeRz],
    backFootRot: [0.07, 0, -(walkBackHipRz + walkBackKneeRz) * 0.65],
  };

  // Rhythmic double crease-tap across 0.74..0.97 once planted at popping crease
  const breath = Math.sin(tSec * 3.0) * 0.012;
  const tapNorm = (p - 0.74) / 0.23;
  const tap1 = tapNorm >= 0 && tapNorm <= 0.44 ? Math.sin((tapNorm / 0.44) * Math.PI) : 0;
  const tap2 = tapNorm >= 0.52 && tapNorm <= 0.96 ? Math.sin(((tapNorm - 0.52) / 0.44) * Math.PI) : 0;
  const tapPulse = Math.max(tap1, tap2);

  const guardPose = {
    groupPos: [targetX, 0, targetZ],
    pelvisY: 0.862 + breath * 0.15 - tapPulse * 0.008,
    pelvisRot: [0, 0.05, -0.02],
    torsoRot: [-0.02, 0.03, -0.24 - breath * 0.2 - tapPulse * 0.02],
    headRot: [0.015, -0.06, 0.255],
    batPos: [
      targetX + 0.275,
      1.015 + breath * 0.14 - tapPulse * 0.048,
      poppingCreaseZ + 0.1,
    ],
    batRot: [
      Math.max(0.32, 0.56 + breath * 0.5 - tapPulse * 0.16),
      -0.16,
      0.14,
    ],
    frontHipRot: [0.175, 0.03, 0.21],
    frontKneeRot: [0, 0, -0.39],
    frontFootRot: [-0.175, 0, 0.18],
    backHipRot: [-0.175, -0.03, 0.19],
    backKneeRot: [0, 0, -0.36],
    backFootRot: [0.175, 0, 0.17],
  };

  const guardPivotT = smoothstep(0.64, 0.82, p);
  const blended =
    guardPivotT <= 0.001
      ? walkingPose
      : guardPivotT >= 0.999
        ? guardPose
        : blendPoseFrames(walkingPose, guardPose, guardPivotT, { smooth: false });

  return {
    ...blended,
    phase: p < 0.68 ? 'walking' : 'taking_guard',
    walkInProgress: p,
    tapPulse,
    isWalking: p < 0.68,
  };
}

/**
 * Computes a dejected outgoing batsman walk-off pose in canonical RHB coordinates
 * during `live_celebration` after a wicket falls:
 *  - Stage 1 (`0.00..0.18`, `'dejected_pause'`): brief stunned pause at the popping crease,
 *    shoulders slumping, head bowing toward the pitch/shattered stumps, bat lowering at side.
 *  - Stage 2 (`0.18..1.00`, `'walking_off'`): turns toward the pavilion boundary and trudges off
 *    with a slower, heavy-hearted padded-leg walking stride, slight downward head bow, and bat
 *    lowered comfortably at hip/thigh height (toe safely above turf, hands within 2-bone arm IK reach).
 */
export function computeBatsmanWalkOffPose(
  progress = 0,
  {
    elapsedTime = 0,
    creaseOffsetX = 0,
    baseBatterX = -0.46,
    poppingCreaseZ = 8.84,
    startX = null,
    startZ = null,
    targetX = null,
    targetZ = null,
    currentX = null,
    currentZ = null,
    facingRad = null,
    stridePhase = null,
  } = {}
) {
  const p = Math.max(0, Math.min(1, Number(progress) || 0));
  const tSec = Number(elapsedTime) || 0;
  const cx = Math.max(-0.55, Math.min(0.55, Number(creaseOffsetX) || 0));

  const sX = startX !== null && startX !== undefined && Number.isFinite(Number(startX))
    ? Number(startX)
    : baseBatterX + cx;
  const sZ = startZ !== null && startZ !== undefined && Number.isFinite(Number(startZ))
    ? Number(startZ)
    : poppingCreaseZ + 0.04;

  const endX = targetX !== null && targetX !== undefined && Number.isFinite(Number(targetX))
    ? Number(targetX)
    : baseBatterX - 4.8;
  const endZ = targetZ !== null && targetZ !== undefined && Number.isFinite(Number(targetZ))
    ? Number(targetZ)
    : poppingCreaseZ + 2.35;

  const walkT = smoothstep(0.16, 1.0, p);
  const turnBlend = smoothstep(0.08, 0.28, p);
  const hasCurrent =
    currentX !== null &&
    currentX !== undefined &&
    Number.isFinite(Number(currentX)) &&
    currentZ !== null &&
    currentZ !== undefined &&
    Number.isFinite(Number(currentZ));

  const gx = hasCurrent ? Number(currentX) : THREE.MathUtils.lerp(sX, endX, walkT);
  const gz = hasCurrent ? Number(currentZ) : THREE.MathUtils.lerp(sZ, endZ, walkT);

  const dxc = endX - sX;
  const dzc = endZ - sZ;
  // Convert optional world facingRad (where 0 = +Z, PI/2 = +X) to batter local +X pelvisRot.y = PI/2 - facingRad
  const resolvedFacingRad =
    facingRad !== null && facingRad !== undefined && Number.isFinite(Number(facingRad))
      ? Number(facingRad)
      : Math.hypot(dxc, dzc) > 0.05
        ? Math.atan2(dxc, dzc)
        : -1.18;
  const walkYaw = Math.PI * 0.5 - resolvedFacingRad;

  const sp =
    stridePhase !== null && stridePhase !== undefined && Number.isFinite(Number(stridePhase))
      ? Number(stridePhase)
      : Math.max(0, p - 0.14) * Math.PI * 6.2;
  const strideEnv = smoothstep(0.14, 0.28, p);
  const sw = Math.sin(sp) * strideEnv;
  const cw = Math.cos(sp) * strideEnv;
  const walkBob = Math.abs(cw) * 0.026 * strideEnv;
  const sigh = Math.sin(tSec * 1.8) * 0.008;

  // Initial stunned crease pose looking down dejectedly before turning away
  const dejectedPausePose = {
    groupPos: [sX, 0, sZ],
    pelvisY: 0.858 + sigh,
    pelvisRot: [0, 0.08, -0.03],
    torsoRot: [0.06, 0.06, -0.29],
    headRot: [0.24, 0.18, 0.34],
    batPos: [sX + 0.16, 0.9 + sigh, sZ + 0.08],
    batRot: [0.56, -0.18, 0.2],
    frontHipRot: [0.15, 0.03, 0.15],
    frontKneeRot: [0, 0, -0.28],
    frontFootRot: [-0.15, 0, 0.13],
    backHipRot: [-0.15, -0.03, 0.14],
    backKneeRot: [0, 0, -0.26],
    backFootRot: [0.15, 0, 0.13],
  };

  // Dejected walk-off gait: bat carried low at side/hip (toe safely > 0.07m above turf), shoulders slumped, head bowed
  const cosW = Math.cos(walkYaw);
  const sinW = Math.sin(walkYaw);
  const fwdCarry = 0.16 + sw * 0.025;
  const sideCarry = 0.135;

  const walkFrontHipRz = 0.12 + sw * 0.34;
  const walkFrontKneeRz = -Math.max(0.12, 0.25 - cw * 0.18 + Math.max(0, -sw) * 0.2);
  const walkBackHipRz = 0.12 - sw * 0.34;
  const walkBackKneeRz = -Math.max(0.12, 0.25 + cw * 0.18 + Math.max(0, sw) * 0.2);
  const headShake = Math.sin(p * Math.PI * 3.5) * 0.07 * strideEnv;

  const walkingOffPose = {
    groupPos: [gx, 0, gz],
    pelvisY: 0.862 + walkBob + sigh,
    pelvisRot: [0, walkYaw, -sw * 0.02],
    torsoRot: [-sw * 0.025, -sw * 0.055, -0.19],
    // Downward head bow (+X forward droop in local head frame + subtle disappointed head-shake)
    headRot: [0.22, headShake, 0.28],
    batPos: [
      gx + fwdCarry * cosW + sideCarry * sinW,
      0.91 + walkBob * 0.7 + sw * 0.016,
      gz - fwdCarry * sinW + sideCarry * cosW,
    ],
    batRot: [0.60 + sw * 0.06, -walkYaw * 0.6 - 0.14, 0.24],
    frontHipRot: [0.06, 0.02, walkFrontHipRz],
    frontKneeRot: [0, 0, walkFrontKneeRz],
    frontFootRot: [-0.06, 0, -(walkFrontHipRz + walkFrontKneeRz) * 0.65],
    backHipRot: [-0.06, -0.02, walkBackHipRz],
    backKneeRot: [0, 0, walkBackKneeRz],
    backFootRot: [0.06, 0, -(walkBackHipRz + walkBackKneeRz) * 0.65],
  };

  const blended =
    turnBlend <= 0.001
      ? dejectedPausePose
      : turnBlend >= 0.999
        ? walkingOffPose
        : blendPoseFrames(dejectedPausePose, walkingOffPose, turnBlend, { smooth: false });

  return {
    ...blended,
    phase: p < 0.18 ? 'dejected_pause' : 'walking_off',
    walkOffProgress: p,
    isWalking: p >= 0.18,
    facingRad: resolvedFacingRad,
    headBowRad: 0.26,
  };
}

/* ============================================================================
 * ZERO-GC POSE BUFFERS, PRO BATTING STANCE & BOWLER-AS-FIELDER POSE SOLVERS
 * ============================================================================ */

function setVec3(arr, x, y, z) {
  arr[0] = x;
  arr[1] = y;
  arr[2] = z;
  return arr;
}

function lerpVec3Into(dst, a, b, t) {
  dst[0] = a[0] + (b[0] - a[0]) * t;
  dst[1] = a[1] + (b[1] - a[1]) * t;
  dst[2] = a[2] + (b[2] - a[2]) * t;
  return dst;
}

/**
 * Creates a pre-allocated reusable human pose buffer compatible with `_applyHumanPose`.
 * Pass as `opts.out` to `computeBowlerFieldingPose` for strictly zero per-frame GC allocations.
 */
export function createReusableHumanPose() {
  return {
    action: 'ready_field',
    progress: 0,
    pelvisY: 0.88,
    pelvisRot: [0, 0, 0],
    spineRot: [0, 0, 0],
    chestRot: [0, 0, 0],
    headRot: [0, 0, 0],
    leftHip: [0, 0, 0],
    leftKnee: [0, 0, 0],
    leftFoot: [0, 0, 0],
    rightHip: [0, 0, 0],
    rightKnee: [0, 0, 0],
    rightFoot: [0, 0, 0],
    leftShoulder: [0, 0, 0],
    leftElbow: [0, 0, 0],
    rightShoulder: [0, 0, 0],
    rightElbow: [0, 0, 0],
  };
}

/**
 * Creates a pre-allocated reusable batter pose buffer compatible with `_updateHeroBat`.
 * Pass as `opts.out` to `computeProBattingStancePose` for strictly zero per-frame GC allocations.
 */
export function createReusableBatterPose() {
  return {
    mode: 'guard',
    groupPos: [-0.46, 0, 8.88],
    pelvisY: 0.86,
    pelvisRot: [0, 0, 0],
    torsoRot: [0, 0, 0],
    headRot: [0, 0, 0],
    batPos: [-0.185, 1.02, 8.915],
    batRot: [0.31, -0.14, 0.11],
    frontHipRot: [0, 0, 0],
    frontKneeRot: [0, 0, 0],
    frontFootRot: [0, 0, 0],
    backHipRot: [0, 0, 0],
    backKneeRot: [0, 0, 0],
    backFootRot: [0, 0, 0],
    breathingOffset: 0,
    tapPulse: 0,
  };
}

function blendHumanPoseInto(dst, a, b, alpha, smooth = true) {
  const rawT = Math.max(0, Math.min(1, Number(alpha) || 0));
  const t = smooth ? rawT * rawT * (3 - 2 * rawT) : rawT;
  dst.pelvisY = a.pelvisY + (b.pelvisY - a.pelvisY) * t;
  lerpVec3Into(dst.pelvisRot, a.pelvisRot, b.pelvisRot, t);
  lerpVec3Into(dst.spineRot, a.spineRot, b.spineRot, t);
  lerpVec3Into(dst.chestRot, a.chestRot, b.chestRot, t);
  lerpVec3Into(dst.headRot, a.headRot, b.headRot, t);
  lerpVec3Into(dst.leftHip, a.leftHip, b.leftHip, t);
  lerpVec3Into(dst.leftKnee, a.leftKnee, b.leftKnee, t);
  lerpVec3Into(dst.leftFoot, a.leftFoot, b.leftFoot, t);
  lerpVec3Into(dst.rightHip, a.rightHip, b.rightHip, t);
  lerpVec3Into(dst.rightKnee, a.rightKnee, b.rightKnee, t);
  lerpVec3Into(dst.rightFoot, a.rightFoot, b.rightFoot, t);
  lerpVec3Into(dst.leftShoulder, a.leftShoulder, b.leftShoulder, t);
  lerpVec3Into(dst.leftElbow, a.leftElbow, b.leftElbow, t);
  lerpVec3Into(dst.rightShoulder, a.rightShoulder, b.rightShoulder, t);
  lerpVec3Into(dst.rightElbow, a.rightElbow, b.rightElbow, t);
  return dst;
}

/**
 * Analytically computes grounded batter `pelvisY` so spike soles stay flush on the
 * pitch surface (`y = 0.020m`) across every knee/hip bend with zero floating or sinking.
 */
function computeGroundedBatterPelvisY(fHx, fHz, fKz, bHx, bHz, bKz) {
  const frontDrop = 0.39 * Math.cos(fHx) * Math.cos(fHz) + 0.395 * Math.cos(fHx) * Math.cos(fHz + fKz);
  const backDrop = 0.39 * Math.cos(bHx) * Math.cos(bHz) + 0.395 * Math.cos(bHx) * Math.cos(bHz + bKz);
  // Hip socket is -0.02 below pelvis; shoe sole is -0.060 below ankle; pitch surface is +0.020
  return 0.1 + Math.max(frontDrop, backDrop);
}

export const PRO_BATTING_STANCE_MODES = Object.freeze([
  'guard',
  'trigger',
  'forward_press',
  'back_foot_set',
  'leave',
  'yorker_dig',
  'bouncer_duck',
  'beaten_flinch',
  'edge_check',
  'bat_raise',
]);

/**
 * Authentic international cricketer batting stance, trigger press, and reflex pose solver
 * (Kohli / Rohit / Tendulkar athletic silhouette):
 * - Grounded feet (~shoulder-width apart parallel to crease, zero floating/sinking)
 * - Soft athletic knee flex (~18-22 deg) & balanced forward hip hinge over toes
 * - Rock-steady level head/eyes looking down pitch over the front shoulder
 * - Relaxed bent elbows (78-82% arm reach: high cocked lead elbow, tucked back elbow)
 * - Bat resting/tapping neatly beside back-foot toe in guard (`~18 deg`) and lifting smoothly
 *   toward 1st/2nd slip during bowler approach (`triggerProgress: 0 -> 1`).
 * Pass `opts.out = createReusableBatterPose()` for strictly zero per-frame heap allocations.
 */
export function computeProBattingStancePose(
  mode = 'guard',
  {
    triggerProgress = 0,
    backliftFactor = 0,
    weightTransfer = 0,
    footworkStrideM = 0,
    stanceTapPhase = 0,
    aimDirectionDeg = 0,
    loft = false,
    shotIntent = null,
    elapsedTime = 0,
    creaseOffsetX = 0,
    lastMoveDir = 0,
    shuffleTimerSec = 0,
    baseBatterX = -0.46,
    poppingCreaseZ = 8.84,
    out = null,
  } = {}
) {
  const dst = out || createReusableBatterPose();
  const safeMode = typeof mode === 'string' && mode.length > 0 ? mode : 'guard';
  const creaseX = Math.max(-0.55, Math.min(0.55, Number(creaseOffsetX) || 0));
  const resolvedIntent = typeof shotIntent === 'string' ? shotIntent : loft ? 'loft' : 'ground';
  const isLoftIntent = Boolean(loft || resolvedIntent === 'loft');
  const aimRad = THREE.MathUtils.degToRad(Math.max(-75, Math.min(75, Number(aimDirectionDeg) || 0)));
  const tSec = Number(elapsedTime) || 0;
  const trigger = Math.max(0, Math.min(1, Math.max(Number(triggerProgress) || 0, Number(backliftFactor) || 0)));
  const wt = Math.max(-1, Math.min(1, Number(weightTransfer) || 0));
  const strideM = Math.max(-0.3, Math.min(0.72, Number(footworkStrideM) || 0));
  const loftLift = isLoftIntent ? 0.045 : 0;

  // Natural rhythmic human breathing (slight chest rise/expansion, calm steady head)
  const breath = Math.sin(tSec * 2.55) * 0.0085 + Math.sin(tSec * 5.1) * 0.0018;
  dst.mode = safeMode;
  dst.breathingOffset = breath;
  dst.tapPulse = 0;

  // Lateral crease shuffle cadence
  const shuffleNorm = Math.max(0, Math.min(1, (Number(shuffleTimerSec) || 0) / 0.22));
  const shufflePulse = shuffleNorm > 0 ? Math.sin(shuffleNorm * Math.PI) : 0;
  const moveDir = Math.sign(Number(lastMoveDir) || 0);
  const shuffleKneeBend = shufflePulse * 0.14;
  const shuffleLeanZ = -moveDir * shufflePulse * 0.05;
  const shuffleHipSplay = moveDir * shufflePulse * 0.07;

  if (safeMode === 'leave') {
    const fHx = 0.22;
    const fHz = 0.34;
    const fKz = -0.58;
    const bHx = -0.2;
    const bHz = 0.22;
    const bKz = -0.38;
    setVec3(dst.groupPos, baseBatterX + 0.04 + creaseX, 0, poppingCreaseZ - 0.14);
    dst.pelvisY = computeGroundedBatterPelvisY(fHx, fHz, fKz, bHx, bHz, bKz);
    setVec3(dst.pelvisRot, 0, 0.08, -0.03);
    setVec3(dst.torsoRot, -0.06, 0.1, -0.25);
    setVec3(dst.headRot, -0.02, 0.16, 0.26);
    setVec3(dst.batPos, baseBatterX + 0.18 + creaseX, 1.42, poppingCreaseZ + 0.06);
    setVec3(dst.batRot, 1.54, -0.42, 0.48);
    setVec3(dst.frontHipRot, fHx, 0.04, fHz);
    setVec3(dst.frontKneeRot, 0, 0, fKz);
    setVec3(dst.frontFootRot, -fHx, 0, -(fHz + fKz));
    setVec3(dst.backHipRot, bHx, -0.04, bHz);
    setVec3(dst.backKneeRot, 0, 0, bKz);
    setVec3(dst.backFootRot, -bHx, 0, -(bHz + bKz));
    return dst;
  }

  if (safeMode === 'bat_raise') {
    const sway = Math.sin(tSec * 2.6) * 0.035;
    const hoist = Math.sin(tSec * 4.2) * 0.028;
    const fHx = 0.11;
    const fHz = 0.08;
    const fKz = -0.15;
    const bHx = -0.11;
    const bHz = 0.08;
    const bKz = -0.15;
    setVec3(dst.groupPos, baseBatterX + creaseX, 0, poppingCreaseZ + 0.04);
    dst.pelvisY = computeGroundedBatterPelvisY(fHx, fHz, fKz, bHx, bHz, bKz) + breath * 0.25;
    setVec3(dst.pelvisRot, 0, 0.18 + sway * 0.5, 0);
    setVec3(dst.torsoRot, -0.04, 0.22 + sway, -0.05);
    setVec3(dst.headRot, -0.14, -0.18 - sway * 0.5, 0.04);
    setVec3(dst.batPos, baseBatterX + creaseX + 0.24, 1.48 + hoist, poppingCreaseZ - 0.02);
    setVec3(dst.batRot, 2.9, -0.22, 0.16 + sway * 0.6);
    setVec3(dst.frontHipRot, fHx, 0.04, fHz);
    setVec3(dst.frontKneeRot, 0, 0, fKz);
    setVec3(dst.frontFootRot, -fHx, 0, -(fHz + fKz));
    setVec3(dst.backHipRot, bHx, -0.04, bHz);
    setVec3(dst.backKneeRot, 0, 0, bKz);
    setVec3(dst.backFootRot, -bHx, 0, -(bHz + bKz));
    return dst;
  }

  if (safeMode === 'bouncer_duck') {
    const fHx = 0.26;
    const fHz = 0.94;
    const fKz = -1.68;
    const bHx = -0.26;
    const bHz = 0.9;
    const bKz = -1.62;
    setVec3(dst.groupPos, baseBatterX - 0.08 + creaseX, 0, poppingCreaseZ + 0.12);
    dst.pelvisY = computeGroundedBatterPelvisY(fHx, fHz, fKz, bHx, bHz, bKz);
    setVec3(dst.pelvisRot, 0, 0.06, -0.14);
    setVec3(dst.torsoRot, 0.15, 0.12, -0.72);
    setVec3(dst.headRot, -0.2, -0.16, 0.54);
    setVec3(dst.batPos, baseBatterX + 0.18 + creaseX, 0.82, poppingCreaseZ + 0.14);
    setVec3(dst.batRot, 0.4, -0.24, 0.52);
    setVec3(dst.frontHipRot, fHx, 0.08, fHz);
    setVec3(dst.frontKneeRot, 0, 0, fKz);
    setVec3(dst.frontFootRot, -fHx, 0, -(fHz + fKz));
    setVec3(dst.backHipRot, bHx, -0.08, bHz);
    setVec3(dst.backKneeRot, 0, 0, bKz);
    setVec3(dst.backFootRot, -bHx, 0, -(bHz + bKz));
    return dst;
  }

  if (safeMode === 'yorker_dig') {
    const fHx = 0.28;
    const fHz = 0.54;
    const fKz = -0.98;
    const bHx = -0.24;
    const bHz = 0.48;
    const bKz = -0.88;
    setVec3(dst.groupPos, baseBatterX + 0.04 + creaseX, 0, poppingCreaseZ - 0.1);
    dst.pelvisY = computeGroundedBatterPelvisY(fHx, fHz, fKz, bHx, bHz, bKz);
    setVec3(dst.pelvisRot, 0, 0.12, -0.06);
    setVec3(dst.torsoRot, -0.1, 0.14 - aimRad * 0.12, -0.44);
    setVec3(dst.headRot, 0.1, -0.14, 0.44);
    setVec3(dst.batPos, baseBatterX + 0.34 + creaseX + aimRad * 0.05, 1.0, poppingCreaseZ - 0.12);
    setVec3(dst.batRot, -0.08, -0.16 - aimRad * 0.16, 0.04);
    setVec3(dst.frontHipRot, fHx, 0.04, fHz);
    setVec3(dst.frontKneeRot, 0, 0, fKz);
    setVec3(dst.frontFootRot, -fHx, 0, -(fHz + fKz));
    setVec3(dst.backHipRot, bHx, -0.04, bHz);
    setVec3(dst.backKneeRot, 0, 0, bKz);
    setVec3(dst.backFootRot, -bHx, 0, -(bHz + bKz));
    return dst;
  }

  if (safeMode === 'back_foot_set') {
    const backShift = Math.max(0.11, -strideM * 0.48 + 0.12);
    const torsoCrouch = -0.25 + shuffleLeanZ;
    const fHx = 0.15 + shuffleHipSplay;
    const fHz = 0.25 + shuffleKneeBend * 0.5;
    const fKz = -0.46 - shuffleKneeBend;
    const bHx = -0.22 - shuffleHipSplay;
    const bHz = 0.36 + shuffleKneeBend * 0.5;
    const bKz = -0.64 - shuffleKneeBend;
    setVec3(dst.groupPos, baseBatterX - 0.02 + creaseX, 0, poppingCreaseZ + backShift);
    dst.pelvisY = computeGroundedBatterPelvisY(fHx, fHz, fKz, bHx, bHz, bKz);
    setVec3(dst.pelvisRot, 0, -0.11, -0.03);
    setVec3(dst.torsoRot, 0.05, -0.2 - aimRad * 0.16, torsoCrouch);
    setVec3(dst.headRot, -0.05, 0.24, -(torsoCrouch - 0.03) * 0.94);
    setVec3(dst.batPos, baseBatterX + 0.22 + creaseX + aimRad * 0.05, 1.24 + loftLift, poppingCreaseZ + backShift + 0.12);
    setVec3(dst.batRot, 1.02 + (isLoftIntent ? 0.12 : 0), -0.3 - aimRad * 0.18, 0.26);
    setVec3(dst.frontHipRot, fHx, 0.11, fHz);
    setVec3(dst.frontKneeRot, 0, 0, fKz);
    setVec3(dst.frontFootRot, -fHx, 0, -(fHz + fKz));
    setVec3(dst.backHipRot, bHx, -0.13, bHz);
    setVec3(dst.backKneeRot, 0, 0, bKz);
    setVec3(dst.backFootRot, -bHx, 0, -(bHz + bKz));
    return dst;
  }

  if (safeMode === 'forward_press') {
    const fwd = Math.max(0.11, Math.max(strideM, wt * 0.35) * 0.44);
    const torsoCrouch = -0.29 + shuffleLeanZ;
    const fHx = 0.27 + shuffleHipSplay;
    const fHz = 0.35 + shuffleKneeBend * 0.5;
    const fKz = -0.62 - shuffleKneeBend;
    const bHx = -0.25 - shuffleHipSplay;
    const bHz = 0.22 + shuffleKneeBend * 0.5;
    const bKz = -0.42 - shuffleKneeBend;
    setVec3(dst.groupPos, baseBatterX + 0.04 + creaseX + aimRad * 0.05, 0, poppingCreaseZ - fwd);
    dst.pelvisY = computeGroundedBatterPelvisY(fHx, fHz, fKz, bHx, bHz, bKz);
    setVec3(dst.pelvisRot, 0, 0.09 - aimRad * 0.08, -0.04);
    setVec3(dst.torsoRot, -0.08, 0.05 - aimRad * 0.15, torsoCrouch);
    setVec3(dst.headRot, 0.06, -0.08, -(torsoCrouch - 0.04) * 0.94);
    setVec3(dst.batPos, baseBatterX + 0.24 + creaseX + aimRad * 0.07, 1.15 + loftLift, poppingCreaseZ - fwd + 0.12);
    setVec3(dst.batRot, 0.94 + (isLoftIntent ? 0.1 : 0), -0.24 - aimRad * 0.18, 0.23 - aimRad * 0.08);
    setVec3(dst.frontHipRot, fHx, -aimRad * 0.08, fHz);
    setVec3(dst.frontKneeRot, 0, 0, fKz);
    setVec3(dst.frontFootRot, -fHx, 0, -(fHz + fKz));
    setVec3(dst.backHipRot, bHx, 0.06, bHz);
    setVec3(dst.backKneeRot, 0, 0, bKz);
    setVec3(dst.backFootRot, -bHx, 0, -(bHz + bKz));
    return dst;
  }

  if (safeMode === 'beaten_flinch') {
    const fHx = 0.22;
    const fHz = 0.3;
    const fKz = -0.52;
    const bHx = -0.21;
    const bHz = 0.26;
    const bKz = -0.46;
    setVec3(dst.groupPos, baseBatterX + 0.02 + creaseX, 0, poppingCreaseZ - 0.04);
    dst.pelvisY = computeGroundedBatterPelvisY(fHx, fHz, fKz, bHx, bHz, bKz);
    setVec3(dst.pelvisRot, 0, -0.18, -0.03);
    setVec3(dst.torsoRot, -0.05, -0.32, -0.27);
    setVec3(dst.headRot, 0.05, 0.54, 0.29);
    setVec3(dst.batPos, baseBatterX + 0.35 + creaseX, 1.03, poppingCreaseZ - 0.08);
    setVec3(dst.batRot, -0.2, -0.5, -0.1);
    setVec3(dst.frontHipRot, fHx, -0.08, fHz);
    setVec3(dst.frontKneeRot, 0, 0, fKz);
    setVec3(dst.frontFootRot, -fHx, 0, -(fHz + fKz));
    setVec3(dst.backHipRot, bHx, 0.04, bHz);
    setVec3(dst.backKneeRot, 0, 0, bKz);
    setVec3(dst.backFootRot, -bHx, 0, -(bHz + bKz));
    return dst;
  }

  if (safeMode === 'edge_check') {
    const fHx = 0.21;
    const fHz = 0.28;
    const fKz = -0.48;
    const bHx = -0.19;
    const bHz = 0.24;
    const bKz = -0.44;
    setVec3(dst.groupPos, baseBatterX + 0.01 + creaseX, 0, poppingCreaseZ + 0.02);
    dst.pelvisY = computeGroundedBatterPelvisY(fHx, fHz, fKz, bHx, bHz, bKz);
    setVec3(dst.pelvisRot, 0, 0.06, -0.03);
    setVec3(dst.torsoRot, -0.07, 0.07, -0.27);
    setVec3(dst.headRot, 0.06, -0.08, 0.29);
    setVec3(dst.batPos, baseBatterX + 0.29 + creaseX, 1.05, poppingCreaseZ - 0.03);
    setVec3(dst.batRot, 0.16, -0.2, 0.14);
    setVec3(dst.frontHipRot, fHx, 0.04, fHz);
    setVec3(dst.frontKneeRot, 0, 0, fKz);
    setVec3(dst.frontFootRot, -fHx, 0, -(fHz + fKz));
    setVec3(dst.backHipRot, bHx, -0.04, bHz);
    setVec3(dst.backKneeRot, 0, 0, bKz);
    setVec3(dst.backFootRot, -bHx, 0, -(bHz + bKz));
    return dst;
  }

  // Canonical 'guard' & 'trigger' international batting stance:
  // Balanced side-on posture, grounded spike soles, natural forward hip hinge, dead-level eyes over front shoulder,
  // relaxed bent elbows (78-82% reach), bat resting/tapping neatly beside back toe then lifting cleanly toward 1st/2nd slip!
  const effectiveTrigger = safeMode === 'trigger' ? Math.max(0.35, trigger) : trigger;
  const intentHipSplay = isLoftIntent ? 0.025 : resolvedIntent === 'unorthodox' ? 0.035 : 0;
  const intentKneeExtra = resolvedIntent === 'defend' ? 0.06 : resolvedIntent === 'unorthodox' ? 0.08 : 0;
  const intentBackliftDelta = resolvedIntent === 'defend' ? -0.2 : isLoftIntent ? 0.12 : resolvedIntent === 'unorthodox' ? 0.08 : 0;

  // Gentle organic double crease-tap in relaxed guard (lifts bat lightly +0.038m then settles flush onto turf — never clips underground!)
  const tapClock = ((Number(stanceTapPhase) > 0 ? Number(stanceTapPhase) : tSec * 1.95) % 2.6);
  const tapBeat1 = tapClock >= 0.18 && tapClock <= 0.56 ? Math.sin(((tapClock - 0.18) / 0.38) * Math.PI) : 0;
  const tapBeat2 = tapClock >= 0.72 && tapClock <= 1.10 ? Math.sin(((tapClock - 0.72) / 0.38) * Math.PI) : 0;
  const tapPulse = Math.max(tapBeat1, tapBeat2) * (1 - smoothstep(0.05, 0.35, effectiveTrigger));
  dst.tapPulse = tapPulse;

  const pressX = baseBatterX + creaseX + effectiveTrigger * 0.02;
  const pressZ = poppingCreaseZ + 0.04 + effectiveTrigger * 0.015 - strideM * 0.32;

  const frontHipRx = THREE.MathUtils.lerp(0.175, 0.19, effectiveTrigger) + intentHipSplay + shuffleHipSplay;
  const frontHipRz = THREE.MathUtils.lerp(0.21, 0.25, effectiveTrigger) + intentKneeExtra * 0.5 + shuffleKneeBend * 0.5;
  const frontKneeRz = THREE.MathUtils.lerp(-0.39, -0.45, effectiveTrigger) - intentKneeExtra - shuffleKneeBend;
  const backHipRx = THREE.MathUtils.lerp(-0.175, -0.19, effectiveTrigger) - intentHipSplay - shuffleHipSplay;
  const backHipRz = THREE.MathUtils.lerp(0.19, 0.23, effectiveTrigger) + intentKneeExtra * 0.5 + shuffleKneeBend * 0.5;
  const backKneeRz = THREE.MathUtils.lerp(-0.36, -0.42, effectiveTrigger) - intentKneeExtra - shuffleKneeBend;

  const pelvisYaw = THREE.MathUtils.lerp(0.03, -0.05, effectiveTrigger);
  const pelvisTiltZ = THREE.MathUtils.lerp(-0.02, -0.03, effectiveTrigger);
  const torsoLeanX = THREE.MathUtils.lerp(-0.015, -0.03, effectiveTrigger);
  const torsoYaw = THREE.MathUtils.lerp(0.02, -0.11, effectiveTrigger) - aimRad * 0.13;
  const torsoCrouchZ =
    THREE.MathUtils.lerp(-0.24 - breath * 0.4, -0.27, effectiveTrigger) +
    shuffleLeanZ -
    (resolvedIntent === 'defend' ? 0.035 : 0);

  const guardBatY = resolvedIntent === 'defend' ? 0.99 : resolvedIntent === 'unorthodox' ? 1.03 : 1.0;
  const triggerBatY = resolvedIntent === 'defend' ? 1.08 : resolvedIntent === 'unorthodox' ? 1.24 : 1.18 + loftLift;
  const groundedPelvisY = computeGroundedBatterPelvisY(
    frontHipRx,
    frontHipRz,
    frontKneeRz,
    backHipRx,
    backHipRz,
    backKneeRz
  );

  setVec3(dst.groupPos, pressX, 0, pressZ);
  dst.pelvisY = groundedPelvisY + breath * 0.35 * (1 - effectiveTrigger * 0.6);
  setVec3(dst.pelvisRot, 0, pelvisYaw, pelvisTiltZ);
  setVec3(dst.torsoRot, torsoLeanX, torsoYaw, torsoCrouchZ);
  // Head stays rock-steady and level horizontally, looking straight down the pitch over front shoulder
  setVec3(
    dst.headRot,
    -torsoLeanX * 0.5,
    -(torsoYaw + pelvisYaw) * 0.78,
    -(torsoCrouchZ + pelvisTiltZ) * 0.98
  );
  setVec3(
    dst.batPos,
    pressX + THREE.MathUtils.lerp(0.275, 0.23, effectiveTrigger) + aimRad * 0.045 - (resolvedIntent === 'defend' ? 0.015 : 0),
    THREE.MathUtils.lerp(guardBatY + breath * 0.35 + tapPulse * 0.034, triggerBatY, effectiveTrigger),
    THREE.MathUtils.lerp(poppingCreaseZ + 0.1, poppingCreaseZ + 0.16, effectiveTrigger)
  );
  setVec3(
    dst.batRot,
    Math.max(
      0.28,
      THREE.MathUtils.lerp(0.56 + breath * 0.5 + tapPulse * 0.075, 0.98 + (isLoftIntent ? 0.12 : 0), effectiveTrigger) +
        intentBackliftDelta * effectiveTrigger
    ),
    THREE.MathUtils.lerp(-0.16, -0.24, effectiveTrigger) - aimRad * 0.17,
    THREE.MathUtils.lerp(0.14, 0.24, effectiveTrigger) - aimRad * 0.08
  );
  setVec3(dst.frontHipRot, frontHipRx, 0.03, frontHipRz);
  setVec3(dst.frontKneeRot, 0, 0, frontKneeRz);
  setVec3(dst.frontFootRot, -frontHipRx, 0, -(frontHipRz + frontKneeRz));
  setVec3(dst.backHipRot, backHipRx, -0.03, backHipRz);
  setVec3(dst.backKneeRot, 0, 0, backKneeRz);
  setVec3(dst.backFootRot, -backHipRx, 0, -(backHipRz + backKneeRz));
  return dst;
}

export const BOWLER_FIELDING_ACTIONS = Object.freeze([
  'ready_field',
  'sprint_chase',
  'dive_stop',
  'pickup',
  'c_and_b',
  'throw_return',
  'backup_stumps',
  'jog_back',
]);

const BOWLER_FIELDING_ACTION_ALIASES = Object.freeze({
  ready_field: 'ready_field',
  field_ready: 'ready_field',
  follow_ready: 'ready_field',
  ready: 'ready_field',
  sprint_chase: 'sprint_chase',
  field_chase: 'sprint_chase',
  chase: 'sprint_chase',
  sprint: 'sprint_chase',
  dive_stop: 'dive_stop',
  field_dive_stop: 'dive_stop',
  dive: 'dive_stop',
  pickup: 'pickup',
  field_pickup: 'pickup',
  c_and_b: 'c_and_b',
  caught_and_bowled: 'c_and_b',
  throw_return: 'throw_return',
  field_throw: 'throw_return',
  shy_stumps: 'throw_return',
  throw: 'throw_return',
  backup_stumps: 'backup_stumps',
  backing_up: 'backup_stumps',
  jog_back: 'jog_back',
  jog_to_mark: 'jog_back',
  walk_back: 'jog_back',
});

const _bfScratchA = createReusableHumanPose();
const _bfScratchB = createReusableHumanPose();

/**
 * Authentic bowler-as-fielder pose solver (zero per-frame GC when `opts.out` is passed!).
 * Covers every post-delivery fielding action:
 * - `'ready_field'` (post-follow-through athletic crouch watching the batter)
 * - `'sprint_chase'` (explosive athletic sprint after straight drives with counter-rotation & bank lean)
 * - `'dive_stop'` (low lateral diving/sliding turf stop + recovery)
 * - `'pickup'` (athletic low scoop pickup on the move rising into throw balance)
 * - `'c_and_b'` (reflex caught-and-bowled reach/lunge/leap adapted to `diveDir` & `ballHeight` + secure)
 * - `'throw_return'` (explosive `'overarm'` snap throw OR quick `'underarm'` shy at stumps)
 * - `'backup_stumps'` (alert crouched backing-up stance behind non-striker stumps)
 * - `'jog_back'` (relaxed organic athletic jog back to bowling mark)
 *
 * Compatible directly with `WorldCricketLeague3DScene._applyHumanPose`.
 */
export function computeBowlerFieldingPose(
  action = 'ready_field',
  {
    progress = 0,
    stridePhase = null,
    speedMps = 0,
    diveDir = 0,
    ballHeight = 0.85,
    throwStyle = 'overarm',
    bankAngleRad = 0,
    elapsedTime = 0,
    bowlingStyle = 'fast',
    throwHand = 'left',
    out = null,
  } = {}
) {
  const dst = out || createReusableHumanPose();
  const rawKey = String(action || 'ready_field').trim().toLowerCase();
  const normAction = BOWLER_FIELDING_ACTION_ALIASES[rawKey] || 'ready_field';
  const p = Math.max(0, Math.min(1, Number(progress) || 0));
  const tSec = Number(elapsedTime) || 0;
  const spd = Math.max(0, Number(speedMps) || 0);
  const dir = Math.max(-1, Math.min(1, Number(diveDir) || 0));
  const hNorm = Math.max(0, Math.min(1, ((Number(ballHeight) || 0.85) - 0.25) / 1.55));
  const isLeftThrow = String(throwHand || 'left').toLowerCase() !== 'right';
  const isSpin = String(bowlingStyle || 'fast').toLowerCase().includes('spin');
  const breathe = Math.sin(tSec * 2.7) * 0.009;
  const sway = Math.sin(tSec * 1.85) * 0.018;

  dst.action = normAction;
  dst.progress = p;

  if (normAction === 'ready_field') {
    // Athletic post-follow-through ready-to-field crouch: knees sprung, weight on balls of feet, hands cupped low & ready
    const splitStep = Math.max(0, Math.sin(tSec * 4.4)) * 0.016;
    const crouchDepth = isSpin ? 0.03 : 0;
    dst.pelvisY = 0.785 - crouchDepth + breathe + splitStep;
    setVec3(dst.pelvisRot, 0.04, sway * 0.35, sway * 0.45);
    setVec3(dst.spineRot, 0.32 + crouchDepth * 1.4 + breathe * 1.2, 0, -sway * 0.25);
    setVec3(dst.chestRot, 0.08, 0, 0);
    setVec3(dst.headRot, -0.32, -sway * 0.4, 0);
    setVec3(dst.leftHip, -0.44 - splitStep * 1.4, 0, 0.18);
    setVec3(dst.leftKnee, 0.72 + splitStep * 2.2, 0, 0);
    setVec3(dst.leftFoot, -0.24, 0, 0);
    setVec3(dst.rightHip, -0.44 - splitStep * 1.4, 0, -0.18);
    setVec3(dst.rightKnee, 0.72 + splitStep * 2.2, 0, 0);
    setVec3(dst.rightFoot, -0.24, 0, 0);
    setVec3(dst.leftShoulder, -0.58 + breathe * 1.2, 0, -0.14);
    setVec3(dst.leftElbow, -0.84, 0, 0);
    setVec3(dst.rightShoulder, -0.58 + breathe * 1.2, 0, 0.14);
    setVec3(dst.rightElbow, -0.84, 0, 0);
    return dst;
  }

  if (normAction === 'sprint_chase') {
    const effSpeed = spd > 0.2 ? spd : 5.8;
    const sf = THREE.MathUtils.clamp(effSpeed / 5.5, 0.45, 1.24);
    const sp = stridePhase !== null && stridePhase !== undefined && Number.isFinite(Number(stridePhase))
      ? Number(stridePhase)
      : tSec * 9.8;
    const s = Math.sin(sp);
    const c = Math.cos(sp);
    const bank = THREE.MathUtils.clamp(Number(bankAngleRad) || 0, -0.28, 0.28);
    const bounce = Math.abs(c) * 0.088 * sf;

    dst.pelvisY = 0.865 + bounce;
    setVec3(dst.pelvisRot, 0.07 * sf, s * 0.15 * sf, bank - s * 0.04 * sf);
    setVec3(dst.spineRot, 0.28 * sf, -s * 0.2 * sf, -bank * 0.36);
    setVec3(dst.chestRot, 0.06, -s * 0.09 * sf, 0);
    setVec3(dst.headRot, -0.24 * sf, s * 0.09 * sf, -bank * 0.24);
    setVec3(dst.leftHip, -0.16 - s * 0.82 * sf, 0, 0.05 + Math.max(0, bank) * 0.06);
    setVec3(dst.leftKnee, Math.max(0.14, 0.16 + (0.48 - c * 0.56 + Math.max(0, -s) * 0.42) * sf), 0, 0);
    setVec3(dst.leftFoot, s * 0.26 * sf, 0, 0);
    setVec3(dst.rightHip, -0.16 + s * 0.82 * sf, 0, -0.05 + Math.min(0, bank) * 0.06);
    setVec3(dst.rightKnee, Math.max(0.14, 0.16 + (0.48 + c * 0.56 + Math.max(0, s) * 0.42) * sf), 0, 0);
    setVec3(dst.rightFoot, -s * 0.26 * sf, 0, 0);
    // Athletic sprint arm counter-swing
    setVec3(dst.leftShoulder, s * 0.84 * sf - 0.14, 0, 0.12);
    setVec3(dst.leftElbow, -1.42 - Math.max(0, -s) * 0.26, 0, 0);
    setVec3(dst.rightShoulder, -s * 0.84 * sf - 0.14, 0, -0.12);
    setVec3(dst.rightElbow, -1.42 - Math.max(0, s) * 0.26, 0, 0);
    return dst;
  }

  if (normAction === 'dive_stop') {
    const side = dir !== 0 ? Math.sign(dir) : 1;
    // Stage 1 (0..0.3): explosive lateral launch; Stage 2 (0.3..0.7): full stretched horizontal turf stop; Stage 3 (0.7..1): push-up recovery
    _bfScratchA.pelvisY = 0.72;
    setVec3(_bfScratchA.pelvisRot, 0.08, -side * 0.22, -side * 0.46);
    setVec3(_bfScratchA.spineRot, 0.34, -side * 0.18, -side * 0.34);
    setVec3(_bfScratchA.chestRot, 0.08, 0, 0);
    setVec3(_bfScratchA.headRot, -0.26, side * 0.28, side * 0.34);
    setVec3(_bfScratchA.leftHip, side > 0 ? -0.68 : 0.22, 0, 0.26);
    setVec3(_bfScratchA.leftKnee, side > 0 ? 0.88 : 0.32, 0, 0);
    setVec3(_bfScratchA.leftFoot, -0.14, 0, 0);
    setVec3(_bfScratchA.rightHip, side < 0 ? -0.68 : 0.22, 0, -0.26);
    setVec3(_bfScratchA.rightKnee, side < 0 ? 0.88 : 0.32, 0, 0);
    setVec3(_bfScratchA.rightFoot, -0.14, 0, 0);
    setVec3(_bfScratchA.leftShoulder, -1.55, 0, side > 0 ? 0.56 : -0.14);
    setVec3(_bfScratchA.leftElbow, -0.34, 0, 0);
    setVec3(_bfScratchA.rightShoulder, -1.55, 0, side < 0 ? -0.56 : 0.14);
    setVec3(_bfScratchA.rightElbow, -0.34, 0, 0);

    _bfScratchB.pelvisY = 0.36;
    setVec3(_bfScratchB.pelvisRot, 0.14, -side * 0.26, -side * 1.12);
    setVec3(_bfScratchB.spineRot, 0.26, -side * 0.16, -side * 0.3);
    setVec3(_bfScratchB.chestRot, 0.06, 0, 0);
    setVec3(_bfScratchB.headRot, -0.28, side * 0.36, side * 0.72);
    setVec3(_bfScratchB.leftHip, side > 0 ? -0.26 : 0.18, 0, 0.18);
    setVec3(_bfScratchB.leftKnee, side > 0 ? 0.34 : 0.52, 0, 0);
    setVec3(_bfScratchB.leftFoot, 0.16, 0, 0);
    setVec3(_bfScratchB.rightHip, side < 0 ? -0.26 : 0.18, 0, -0.18);
    setVec3(_bfScratchB.rightKnee, side < 0 ? 0.34 : 0.52, 0, 0);
    setVec3(_bfScratchB.rightFoot, 0.16, 0, 0);
    // Outstretched diving reach arm skimming the grass to parry/stop the straight drive
    setVec3(_bfScratchB.leftShoulder, side > 0 ? -2.42 : -1.24, 0, side > 0 ? 0.42 : -0.26);
    setVec3(_bfScratchB.leftElbow, side > 0 ? -0.12 : -0.58, 0, 0);
    setVec3(_bfScratchB.rightShoulder, side < 0 ? -2.42 : -1.24, 0, side < 0 ? -0.42 : 0.26);
    setVec3(_bfScratchB.rightElbow, side < 0 ? -0.12 : -0.58, 0, 0);

    if (p < 0.32) {
      blendHumanPoseInto(dst, _bfScratchA, _bfScratchB, p / 0.32, true);
    } else if (p < 0.72) {
      blendHumanPoseInto(dst, _bfScratchB, _bfScratchB, 1, false);
    } else {
      blendHumanPoseInto(dst, _bfScratchB, _bfScratchA, (p - 0.72) / 0.28, true);
    }
    return dst;
  }

  if (normAction === 'pickup') {
    // Low dynamic front-lunge ground scoop (0..0.55) rising smoothly into throwing balance (0.55..1.0)
    _bfScratchA.pelvisY = 0.61;
    setVec3(_bfScratchA.pelvisRot, 0.14, isLeftThrow ? -0.16 : 0.16, isLeftThrow ? -0.08 : 0.08);
    setVec3(_bfScratchA.spineRot, 0.78, isLeftThrow ? -0.14 : 0.14, 0);
    setVec3(_bfScratchA.chestRot, 0.18, 0, 0);
    setVec3(_bfScratchA.headRot, -0.58, isLeftThrow ? 0.12 : -0.12, 0);
    setVec3(_bfScratchA.leftHip, isLeftThrow ? -0.96 : 0.28, 0, 0.16);
    setVec3(_bfScratchA.leftKnee, isLeftThrow ? 1.32 : 0.58, 0, 0);
    setVec3(_bfScratchA.leftFoot, -0.26, 0, 0);
    setVec3(_bfScratchA.rightHip, isLeftThrow ? 0.28 : -0.96, 0, -0.16);
    setVec3(_bfScratchA.rightKnee, isLeftThrow ? 0.58 : 1.32, 0, 0);
    setVec3(_bfScratchA.rightFoot, -0.26, 0, 0);
    // Scooping hand reaches straight down to turf; off-hand balances low beside knee
    setVec3(_bfScratchA.leftShoulder, isLeftThrow ? -0.94 : -0.44, 0, isLeftThrow ? -0.1 : 0.28);
    setVec3(_bfScratchA.leftElbow, isLeftThrow ? -0.18 : -0.84, 0, 0);
    setVec3(_bfScratchA.rightShoulder, isLeftThrow ? -0.44 : -0.94, 0, isLeftThrow ? -0.28 : 0.1);
    setVec3(_bfScratchA.rightElbow, isLeftThrow ? -0.84 : -0.18, 0, 0);

    // Rising balanced transition ready to throw or return
    _bfScratchB.pelvisY = 0.84;
    setVec3(_bfScratchB.pelvisRot, 0.04, isLeftThrow ? 0.22 : -0.22, 0);
    setVec3(_bfScratchB.spineRot, 0.18, isLeftThrow ? 0.18 : -0.18, 0);
    setVec3(_bfScratchB.chestRot, 0.05, 0, 0);
    setVec3(_bfScratchB.headRot, -0.16, isLeftThrow ? -0.24 : 0.24, 0);
    setVec3(_bfScratchB.leftHip, -0.28, 0, 0.14);
    setVec3(_bfScratchB.leftKnee, 0.44, 0, 0);
    setVec3(_bfScratchB.leftFoot, -0.14, 0, 0);
    setVec3(_bfScratchB.rightHip, 0.14, 0, -0.14);
    setVec3(_bfScratchB.rightKnee, 0.3, 0, 0);
    setVec3(_bfScratchB.rightFoot, -0.08, 0, 0);
    setVec3(_bfScratchB.leftShoulder, isLeftThrow ? -0.78 : -0.68, 0, 0.16);
    setVec3(_bfScratchB.leftElbow, -1.24, 0, 0);
    setVec3(_bfScratchB.rightShoulder, isLeftThrow ? -0.68 : -0.78, 0, -0.16);
    setVec3(_bfScratchB.rightElbow, -1.24, 0, 0);

    const riseT = p < 0.52 ? 0 : (p - 0.52) / 0.48;
    blendHumanPoseInto(dst, _bfScratchA, _bfScratchB, riseT, true);
    return dst;
  }

  if (normAction === 'c_and_b') {
    // Reflex Caught-and-Bowled snatch off his own bowling: adapts seamlessly to low shoelace grab, chest height, or leaping high grab!
    const jumpBoost = hNorm > 0.65 ? (hNorm - 0.65) * 0.46 : 0;
    const lowDip = hNorm < 0.3 ? (0.3 - hNorm) * 0.52 : 0;
    const reachAngle = THREE.MathUtils.lerp(-0.98, -2.28, hNorm);

    // Phase A: explosive reflex reach / catch contact (0..0.64)
    _bfScratchA.pelvisY = Math.max(0.46, 0.78 + jumpBoost - lowDip - Math.abs(dir) * 0.14);
    setVec3(_bfScratchA.pelvisRot, 0.06 - jumpBoost * 0.25, -dir * 0.28, -dir * 0.42);
    setVec3(_bfScratchA.spineRot, THREE.MathUtils.lerp(0.58, -0.06, hNorm), -dir * 0.22, -dir * 0.26);
    setVec3(_bfScratchA.chestRot, THREE.MathUtils.lerp(0.14, -0.08, hNorm), 0, 0);
    setVec3(_bfScratchA.headRot, THREE.MathUtils.lerp(-0.44, -0.22, hNorm), dir * 0.32, dir * 0.32);
    setVec3(_bfScratchA.leftHip, THREE.MathUtils.lerp(-0.88, -0.24, hNorm), 0, 0.24 + Math.abs(dir) * 0.12);
    setVec3(_bfScratchA.leftKnee, THREE.MathUtils.lerp(1.24, 0.36, hNorm), 0, 0);
    setVec3(_bfScratchA.leftFoot, -0.18, 0, 0);
    setVec3(_bfScratchA.rightHip, THREE.MathUtils.lerp(-0.88, -0.24, hNorm), 0, -0.24 - Math.abs(dir) * 0.12);
    setVec3(_bfScratchA.rightKnee, THREE.MathUtils.lerp(1.24, 0.36, hNorm), 0, 0);
    setVec3(_bfScratchA.rightFoot, -0.18, 0, 0);
    setVec3(_bfScratchA.leftShoulder, reachAngle, 0, -0.18 + dir * 0.42);
    setVec3(_bfScratchA.leftElbow, THREE.MathUtils.lerp(-0.44, -0.22, hNorm), 0, 0);
    setVec3(_bfScratchA.rightShoulder, reachAngle, 0, 0.18 + dir * 0.42);
    setVec3(_bfScratchA.rightElbow, THREE.MathUtils.lerp(-0.44, -0.22, hNorm), 0, 0);

    // Phase B: soft-hands secure into chest & balanced triumphant gather (0.64..1.0)
    _bfScratchB.pelvisY = 0.82;
    setVec3(_bfScratchB.pelvisRot, 0.02, -dir * 0.1, -dir * 0.08);
    setVec3(_bfScratchB.spineRot, 0.18, 0, 0);
    setVec3(_bfScratchB.chestRot, 0.04, 0, 0);
    setVec3(_bfScratchB.headRot, -0.16, 0, 0);
    setVec3(_bfScratchB.leftHip, -0.34, 0, 0.16);
    setVec3(_bfScratchB.leftKnee, 0.56, 0, 0);
    setVec3(_bfScratchB.leftFoot, -0.16, 0, 0);
    setVec3(_bfScratchB.rightHip, -0.34, 0, -0.16);
    setVec3(_bfScratchB.rightKnee, 0.56, 0, 0);
    setVec3(_bfScratchB.rightFoot, -0.16, 0, 0);
    setVec3(_bfScratchB.leftShoulder, -0.82, 0, -0.28);
    setVec3(_bfScratchB.leftElbow, -1.56, 0, 0);
    setVec3(_bfScratchB.rightShoulder, -0.82, 0, 0.28);
    setVec3(_bfScratchB.rightElbow, -1.56, 0, 0);

    const secureT = p < 0.58 ? 0 : (p - 0.58) / 0.42;
    blendHumanPoseInto(dst, _bfScratchA, _bfScratchB, secureT, true);
    return dst;
  }

  if (normAction === 'throw_return') {
    const isUnderarm = String(throwStyle || 'overarm').toLowerCase() === 'underarm';
    const tSign = isLeftThrow ? 1 : -1;

    // Windup pose
    _bfScratchA.pelvisY = isUnderarm ? 0.72 : 0.84;
    setVec3(_bfScratchA.pelvisRot, isUnderarm ? 0.12 : 0.02, tSign * 0.42, 0);
    setVec3(_bfScratchA.spineRot, isUnderarm ? 0.44 : 0.14, tSign * 0.36, -tSign * 0.12);
    setVec3(_bfScratchA.chestRot, 0.04, tSign * 0.16, 0);
    setVec3(_bfScratchA.headRot, isUnderarm ? -0.34 : -0.14, -tSign * 0.58, tSign * 0.08);
    setVec3(_bfScratchA.leftHip, isLeftThrow ? 0.28 : -0.48, 0, 0.12);
    setVec3(_bfScratchA.leftKnee, isLeftThrow ? 0.42 : 0.64, 0, 0);
    setVec3(_bfScratchA.leftFoot, -0.12, 0, 0);
    setVec3(_bfScratchA.rightHip, isLeftThrow ? -0.48 : 0.28, 0, -0.12);
    setVec3(_bfScratchA.rightKnee, isLeftThrow ? 0.64 : 0.42, 0, 0);
    setVec3(_bfScratchA.rightFoot, -0.12, 0, 0);
    if (isUnderarm) {
      setVec3(_bfScratchA.leftShoulder, isLeftThrow ? 0.72 : -0.64, 0, 0.22);
      setVec3(_bfScratchA.leftElbow, isLeftThrow ? -0.24 : -0.92, 0, 0);
      setVec3(_bfScratchA.rightShoulder, isLeftThrow ? -0.64 : 0.72, 0, -0.22);
      setVec3(_bfScratchA.rightElbow, isLeftThrow ? -0.92 : -0.24, 0, 0);
    } else {
      setVec3(_bfScratchA.leftShoulder, isLeftThrow ? -1.85 : -1.16, 0, isLeftThrow ? 0.86 : 0.14);
      setVec3(_bfScratchA.leftElbow, isLeftThrow ? -1.32 : -0.58, 0, 0);
      setVec3(_bfScratchA.rightShoulder, isLeftThrow ? -1.16 : -1.85, 0, isLeftThrow ? -0.14 : -0.86);
      setVec3(_bfScratchA.rightElbow, isLeftThrow ? -0.58 : -1.32, 0, 0);
    }

    // Release / follow-through pose
    _bfScratchB.pelvisY = isUnderarm ? 0.77 : 0.83;
    setVec3(_bfScratchB.pelvisRot, 0.08, -tSign * 0.34, tSign * 0.06);
    setVec3(_bfScratchB.spineRot, isUnderarm ? 0.32 : 0.36, -tSign * 0.38, -tSign * 0.14);
    setVec3(_bfScratchB.chestRot, 0.08, -tSign * 0.18, 0);
    setVec3(_bfScratchB.headRot, -0.26, tSign * 0.42, 0);
    setVec3(_bfScratchB.leftHip, isLeftThrow ? -0.46 : 0.3, 0, 0.1);
    setVec3(_bfScratchB.leftKnee, isLeftThrow ? 0.52 : 0.56, 0, 0);
    setVec3(_bfScratchB.leftFoot, 0.08, 0, 0);
    setVec3(_bfScratchB.rightHip, isLeftThrow ? 0.3 : -0.46, 0, -0.1);
    setVec3(_bfScratchB.rightKnee, isLeftThrow ? 0.56 : 0.52, 0, 0);
    setVec3(_bfScratchB.rightFoot, 0.08, 0, 0);
    if (isUnderarm) {
      setVec3(_bfScratchB.leftShoulder, isLeftThrow ? -1.12 : 0.32, 0, isLeftThrow ? -0.12 : 0.24);
      setVec3(_bfScratchB.leftElbow, isLeftThrow ? -0.18 : -0.88, 0, 0);
      setVec3(_bfScratchB.rightShoulder, isLeftThrow ? 0.32 : -1.12, 0, isLeftThrow ? -0.24 : 0.12);
      setVec3(_bfScratchB.rightElbow, isLeftThrow ? -0.88 : -0.18, 0, 0);
    } else {
      setVec3(_bfScratchB.leftShoulder, isLeftThrow ? 0.54 : 0.36, 0, isLeftThrow ? -0.42 : 0.32);
      setVec3(_bfScratchB.leftElbow, isLeftThrow ? -0.58 : -1.12, 0, 0);
      setVec3(_bfScratchB.rightShoulder, isLeftThrow ? 0.36 : 0.54, 0, isLeftThrow ? -0.32 : 0.42);
      setVec3(_bfScratchB.rightElbow, isLeftThrow ? -1.12 : -0.58, 0, 0);
    }

    const throwT = smoothstep(0.24, 0.72, p);
    blendHumanPoseInto(dst, _bfScratchA, _bfScratchB, throwT, false);
    return dst;
  }

  if (normAction === 'backup_stumps') {
    // Alert backing-up stance behind non-striker stumps waiting for outfield throw to gather & break bails
    const readyBob = Math.sin(tSec * 3.2) * 0.012;
    dst.pelvisY = 0.815 + readyBob;
    setVec3(dst.pelvisRot, 0.03, sway * 0.4, sway * 0.25);
    setVec3(dst.spineRot, 0.24 + readyBob * 0.9, 0, -sway * 0.2);
    setVec3(dst.chestRot, 0.06, 0, 0);
    setVec3(dst.headRot, -0.22, -sway * 0.35, 0);
    setVec3(dst.leftHip, -0.36, 0, 0.16);
    setVec3(dst.leftKnee, 0.58, 0, 0);
    setVec3(dst.leftFoot, -0.2, 0, 0);
    setVec3(dst.rightHip, -0.36, 0, -0.16);
    setVec3(dst.rightKnee, 0.58, 0, 0);
    setVec3(dst.rightFoot, -0.2, 0, 0);
    // Hands raised alert at chest/waist height ready to receive throw over stumps
    setVec3(dst.leftShoulder, -0.84 + readyBob * 1.4, 0, -0.18);
    setVec3(dst.leftElbow, -1.06, 0, 0);
    setVec3(dst.rightShoulder, -0.84 + readyBob * 1.4, 0, 0.18);
    setVec3(dst.rightElbow, -1.06, 0, 0);
    return dst;
  }

  // 'jog_back': Relaxed athletic recovery jog back to bowling mark (fluid cadence, soft bounce, natural arm swing)
  const jogSpeed = spd > 0.2 ? spd : 3.2;
  const jf = THREE.MathUtils.clamp(jogSpeed / 3.8, 0.42, 0.96);
  const sp = stridePhase !== null && stridePhase !== undefined && Number.isFinite(Number(stridePhase))
    ? Number(stridePhase)
    : tSec * 6.8;
  const s = Math.sin(sp);
  const c = Math.cos(sp);
  const jogBounce = Math.abs(c) * 0.044 * jf;

  dst.pelvisY = 0.875 + jogBounce + breathe * 0.5;
  setVec3(dst.pelvisRot, 0.02, s * 0.09 * jf, -s * 0.028 * jf);
  setVec3(dst.spineRot, 0.1 + 0.06 * jf, -s * 0.11 * jf, s * 0.018 * jf);
  setVec3(dst.chestRot, 0.03, -s * 0.05 * jf, 0);
  setVec3(dst.headRot, -0.09, s * 0.05 * jf, 0);
  setVec3(dst.leftHip, -0.08 - s * 0.46 * jf, 0, 0.04);
  setVec3(dst.leftKnee, Math.max(0.14, 0.22 + (0.28 - c * 0.3 + Math.max(0, -s) * 0.22) * jf), 0, 0);
  setVec3(dst.leftFoot, s * 0.16 * jf, 0, 0);
  setVec3(dst.rightHip, -0.08 + s * 0.46 * jf, 0, -0.04);
  setVec3(dst.rightKnee, Math.max(0.14, 0.22 + (0.28 + c * 0.3 + Math.max(0, s) * 0.22) * jf), 0, 0);
  setVec3(dst.rightFoot, -s * 0.16 * jf, 0, 0);
  setVec3(dst.leftShoulder, s * 0.42 * jf - 0.08, 0, 0.1);
  setVec3(dst.leftElbow, -0.92 - Math.max(0, -s) * 0.16, 0, 0);
  setVec3(dst.rightShoulder, -s * 0.42 * jf - 0.08, 0, -0.1);
  setVec3(dst.rightElbow, -0.92 - Math.max(0, s) * 0.16, 0, 0);
  return dst;
}
