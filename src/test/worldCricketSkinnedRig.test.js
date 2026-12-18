import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  createProCricketShoeGeometry,
  createSculptedBattingPadGeometry,
  createSculptedHeadGeometry,
  createSeamlessSkinnedLimbGeometry,
  createSeamlessSkinnedTorsoGeometry,
  disposeSkinnedRigGeometries,
  orientSkinnedArmToIK,
} from '../scene/worldCricketSkinnedRig.js';

describe('worldCricketSkinnedRig', () => {
  it('creates seamless skinned torso geometries with normalized bone weights across pelvis, spine, and chest', () => {
    for (const opts of [
      {},
      { isUmpire: true, isBatter: false },
      { isUmpire: false, isBatter: true },
    ]) {
      const geo = createSeamlessSkinnedTorsoGeometry(opts);
      const pos = geo.getAttribute('position');
      const uv = geo.getAttribute('uv');
      const skinIndex = geo.getAttribute('skinIndex');
      const skinWeight = geo.getAttribute('skinWeight');

      expect(pos.count).toBeGreaterThan(80);
      expect(uv.count).toBe(pos.count);
      expect(skinIndex.count).toBe(pos.count);
      expect(skinWeight.count).toBe(pos.count);

      for (let i = 0; i < pos.count; i += 1) {
        const weightSum =
          skinWeight.getX(i) +
          skinWeight.getY(i) +
          skinWeight.getZ(i) +
          skinWeight.getW(i);
        expect(weightSum).toBeCloseTo(1.0, 5);
        expect(skinIndex.getX(i)).toBe(0);
        expect(skinIndex.getY(i)).toBe(1);
        expect(skinIndex.getZ(i)).toBe(2);
      }

      geo.dispose();
    }
  });

  it('creates seamless 2-bone skinned limb geometries with optional sleeve/skin material split', () => {
    const plainLeg = createSeamlessSkinnedLimbGeometry({
      upperLen: 0.42,
      lowerLen: 0.4,
      sleeveSplitFrac: 0,
    });
    expect(plainLeg.groups).toHaveLength(0);

    const sleevedArm = createSeamlessSkinnedLimbGeometry({
      upperLen: 0.33,
      lowerLen: 0.3,
      sleeveSplitFrac: 0.36,
    });
    expect(sleevedArm.groups).toHaveLength(2);
    expect(sleevedArm.groups[0].materialIndex).toBe(0);
    expect(sleevedArm.groups[1].materialIndex).toBe(1);

    const sw = sleevedArm.getAttribute('skinWeight');
    for (let i = 0; i < sw.count; i += 1) {
      expect(sw.getX(i) + sw.getY(i)).toBeCloseTo(1.0, 5);
    }

    plainLeg.dispose();
    sleevedArm.dispose();
  });

  it('creates sculpted anatomical head geometries preserving valid UVs and normals', () => {
    const frontHead = createSculptedHeadGeometry(0.102, -Math.PI / 2);
    const batterHead = createSculptedHeadGeometry(0.104, Math.PI / 2);

    for (const geo of [frontHead, batterHead]) {
      const pos = geo.getAttribute('position');
      const uv = geo.getAttribute('uv');
      const normal = geo.getAttribute('normal');
      expect(pos.count).toBeGreaterThan(100);
      expect(uv.count).toBe(pos.count);
      expect(normal.count).toBe(pos.count);
      for (let i = 0; i < pos.count; i += 1) {
        expect(Number.isFinite(pos.getX(i))).toBe(true);
        expect(Number.isFinite(pos.getY(i))).toBe(true);
        expect(Number.isFinite(pos.getZ(i))).toBe(true);
      }
      geo.dispose();
    }
  });

  it('orients 2-bone skinned arms cleanly to IK elbow and target positions including LHB reflection', () => {
    const group = new THREE.Group();
    const torso = new THREE.Group();
    group.add(torso);
    const shoulder = new THREE.Bone();
    shoulder.position.set(0.03, 0.46, -0.19);
    torso.add(shoulder);
    const elbow = new THREE.Bone();
    elbow.position.set(0, -0.33, 0);
    shoulder.add(elbow);

    // Guard invalid inputs safely
    expect(() => orientSkinnedArmToIK(null, shoulder, elbow, new THREE.Vector3(), new THREE.Vector3())).not.toThrow();
    expect(() =>
      orientSkinnedArmToIK(torso, shoulder, elbow, new THREE.Vector3(NaN, 0, 0), new THREE.Vector3())
    ).not.toThrow();

    // Canonical RHB IK target
    group.updateMatrixWorld(true);
    const elbowWorld = new THREE.Vector3(0.28, 0.28, -0.36);
    const wristWorld = new THREE.Vector3(0.18, 0.04, -0.12);
    orientSkinnedArmToIK(torso, shoulder, elbow, elbowWorld, wristWorld, 0.33);
    group.updateMatrixWorld(true);

    const upperLocalDir = elbowWorld.clone().sub(shoulder.position).normalize();
    const boneAimedDir = new THREE.Vector3(0, -1, 0).applyQuaternion(shoulder.quaternion);
    expect(boneAimedDir.distanceTo(upperLocalDir)).toBeLessThan(0.01);

    // Mirrored LHB (scale.x = -1) still aims wrist cleanly onto target
    group.scale.x = -1;
    group.updateMatrixWorld(true);
    const lhbElbowWorld = new THREE.Vector3(-0.28, 0.28, -0.36);
    const lhbWristWorld = new THREE.Vector3(-0.18, 0.04, -0.12);
    orientSkinnedArmToIK(torso, shoulder, elbow, lhbElbowWorld, lhbWristWorld, 0.33);
    group.updateMatrixWorld(true);

    const wristTip = new THREE.Vector3(0, -0.3, 0).applyMatrix4(elbow.matrixWorld);
    expect(wristTip.x).toBeLessThan(0);

    // Zero-length degenerate vector leaves existing rotation finite
    orientSkinnedArmToIK(torso, shoulder, elbow, shoulder.position.clone(), shoulder.position.clone(), 0.33);
    expect(Number.isFinite(shoulder.quaternion.x)).toBe(true);
  });

  it('disposes cached skinned rig geometry collections safely', () => {
    const geoA = createSeamlessSkinnedTorsoGeometry();
    const geoB = createSeamlessSkinnedLimbGeometry();
    let disposedCount = 0;
    const origDisposeA = geoA.dispose.bind(geoA);
    const origDisposeB = geoB.dispose.bind(geoB);
    geoA.dispose = () => {
      disposedCount += 1;
      origDisposeA();
    };
    geoB.dispose = () => {
      disposedCount += 1;
      origDisposeB();
    };

    expect(() => disposeSkinnedRigGeometries(null)).not.toThrow();
    disposeSkinnedRigGeometries({ geoA, geoB, skip: null });
    expect(disposedCount).toBe(2);
  });

  it('creates anatomically contoured batting pads and athletic spiked cricket shoe geometries', () => {
    const padGeo = createSculptedBattingPadGeometry();
    const shoeGeo = createProCricketShoeGeometry();

    for (const geo of [padGeo, shoeGeo]) {
      const pos = geo.getAttribute('position');
      const norm = geo.getAttribute('normal');
      const uv = geo.getAttribute('uv');
      expect(pos.count).toBeGreaterThan(80);
      expect(norm.count).toBe(pos.count);
      expect(uv.count).toBe(pos.count);
      for (let i = 0; i < pos.count; i += 1) {
        expect(Number.isFinite(pos.getX(i))).toBe(true);
        expect(Number.isFinite(pos.getY(i))).toBe(true);
        expect(Number.isFinite(pos.getZ(i))).toBe(true);
      }
      geo.dispose();
    }
    expect(padGeo.getIndex().count).toBeGreaterThan(100);
  });
});
