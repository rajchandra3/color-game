import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  BATSMAN_PHASE_WINDOWS,
  BATSMAN_SHOT_PROFILES,
  BOWLER_PHASE_WINDOWS,
  BOWLER_RUNNING_CELEBRATION_STYLES,
  BOWLER_STYLE_PROFILES,
  KEEPER_SLIP_PHASES,
  TEAM_FIELDER_CELEBRATION_MOVES,
  blendPoseFrames,
  computeBatsman7PhasePose,
  computeBatsmanWalkInPose,
  computeBatsmanWalkOffPose,
  computeBowler8PhasePose,
  computeBowlerCelebrationArc,
  computeBowlerRunningCelebrationPose,
  computeSlipFielder5PhasePose,
  computeSmoothPhaseWeight,
  computeTeamFielderCelebrationPose,
  computeWicketkeeper5PhasePose,
  createBattingGloveGeometry,
  createProCricketShoeGeometry,
  createSculptedBattingHelmetGeometry,
  createSculptedBattingPadGeometry,
  createSculptedHeadGeometry,
  createSculptedKeeperGauntletGeometry,
  createSculptedWillowBatGeometry,
  createSeamlessSkinnedLimbGeometry,
  createSeamlessSkinnedTorsoGeometry,
  createSeatedFanGeometry,
  createUmpireCoatSkirtGeometry,
  createWavingFlagGeometry,
  disposeSkinnedRigGeometries,
  orientSkinnedArmToIK,
  resolveBatsmanShotProfile,
  resolveBowlerStyleProfile,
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

  it('creates sculpted pro batsman willow bat, split-finger batting gloves, and vented batting helmet geometries', () => {
    const batGeo = createSculptedWillowBatGeometry();
    const topGlove = createBattingGloveGeometry({ isTopHand: true });
    const bottomGlove = createBattingGloveGeometry({ isTopHand: false });
    const helmetGeo = createSculptedBattingHelmetGeometry();

    for (const geo of [batGeo, topGlove, bottomGlove, helmetGeo]) {
      const pos = geo.getAttribute('position');
      const norm = geo.getAttribute('normal');
      const uv = geo.getAttribute('uv');
      expect(pos.count).toBeGreaterThan(120);
      expect(norm.count).toBe(pos.count);
      expect(uv.count).toBe(pos.count);
      expect(geo.getIndex().count).toBeGreaterThan(180);
      for (let i = 0; i < pos.count; i += 1) {
        expect(Number.isFinite(pos.getX(i))).toBe(true);
        expect(Number.isFinite(pos.getY(i))).toBe(true);
        expect(Number.isFinite(pos.getZ(i))).toBe(true);
      }
    }

    // Verify pronounced sweet-spot spine swell on willow blade (sweet-spot Z thickness > shoulder Z thickness)
    const batPos = batGeo.getAttribute('position');
    let maxSweetSpotZ = 0;
    let maxShoulderZ = 0;
    for (let i = 0; i < batPos.count; i += 1) {
      const y = batPos.getY(i);
      const z = batPos.getZ(i);
      if (y >= 0.2 && y <= 0.32) {
        maxSweetSpotZ = Math.max(maxSweetSpotZ, z);
      } else if (y >= 0.66 && y <= 0.72) {
        maxShoulderZ = Math.max(maxShoulderZ, z);
      }
    }
    expect(maxSweetSpotZ).toBeGreaterThan(maxShoulderZ * 1.25);

    // Verify athletic V-taper on batter torso (upper chest/shoulder width > oblique waist width)
    const batterTorso = createSeamlessSkinnedTorsoGeometry({ isBatter: true });
    const tPos = batterTorso.getAttribute('position');
    let maxWaistSpanZ = 0;
    let maxShoulderSpanZ = 0;
    for (let i = 0; i < tPos.count; i += 1) {
      const y = tPos.getY(i);
      const az = Math.abs(tPos.getZ(i));
      if (y >= 0.08 && y <= 0.16) maxWaistSpanZ = Math.max(maxWaistSpanZ, az);
      if (y >= 0.42 && y <= 0.5) maxShoulderSpanZ = Math.max(maxShoulderSpanZ, az);
    }
    expect(maxShoulderSpanZ).toBeGreaterThan(maxWaistSpanZ * 1.35);

    batGeo.dispose();
    topGlove.dispose();
    bottomGlove.dispose();
    helmetGeo.dispose();
    batterTorso.dispose();
  });

  it('enforces <= 120 triangles per fan in createSeatedFanGeometry and validates keeper/umpire/flag geometries', () => {
    for (const cheering of [false, true]) {
      const fanGeo = createSeatedFanGeometry({ cheering });
      const triCount = fanGeo.getIndex().count / 3;
      expect(triCount).toBeGreaterThan(20);
      expect(triCount).toBeLessThanOrEqual(120);
      fanGeo.dispose();
    }

    const leftMitt = createSculptedKeeperGauntletGeometry({ isLeft: true });
    const rightMitt = createSculptedKeeperGauntletGeometry({ isLeft: false });
    const skirt = createUmpireCoatSkirtGeometry();
    const flag = createWavingFlagGeometry({ swallowtail: true });
    for (const geo of [leftMitt, rightMitt, skirt, flag]) {
      expect(geo.getAttribute('position').count).toBeGreaterThan(40);
      expect(geo.getIndex().count).toBeGreaterThan(60);
      geo.dispose();
    }
  });

  it('smoothly blends pose frames and phase weights without NaN or abrupt snapping', () => {
    expect(computeSmoothPhaseWeight(0.5, 0, 1)).toBeCloseTo(0.5, 5);
    expect(computeSmoothPhaseWeight(NaN, 0, 1)).toBe(0);
    expect(blendPoseFrames(null, null, 0.5)).toEqual({});
    expect(blendPoseFrames({ pelvisY: 0.8 }, null, 0.5)).toEqual({ pelvisY: 0.8 });
    expect(blendPoseFrames(null, { pelvisY: 0.9 }, 0.5)).toEqual({ pelvisY: 0.9 });

    const blended = blendPoseFrames(
      { pelvisY: 0.6, spineRot: [0, 0, 0], label: 'a' },
      { pelvisY: 1.0, spineRot: [1, 2, 3], label: 'b' },
      0.5,
      { smooth: false }
    );
    expect(blended.pelvisY).toBeCloseTo(0.8, 5);
    expect(blended.spineRot).toEqual([0.5, 1, 1.5]);
    expect(blended.label).toBe('b');
  });

  it('computes continuous 7-phase batting kinematics with distinct biomechanical profiles for all major shots', () => {
    expect(BATSMAN_PHASE_WINDOWS).toHaveLength(7);
    expect(BATSMAN_PHASE_WINDOWS[0].start).toBe(0);
    expect(BATSMAN_PHASE_WINDOWS[6].end).toBe(1);

    const shotIds = Object.keys(BATSMAN_SHOT_PROFILES);
    expect(shotIds.length).toBeGreaterThanOrEqual(12);
    expect(resolveBatsmanShotProfile('drive').id).toBe('cover_drive');
    expect(resolveBatsmanShotProfile('square_cut').id).toBe('back_foot_cut');
    expect(resolveBatsmanShotProfile('slog').id).toBe('big_hit');
    expect(resolveBatsmanShotProfile('defend').id).toBe('forward_defense');

    // Kohli-style cover drive benchmark: front-foot stride, high head stability, high follow-through
    const coverContact = computeBatsman7PhasePose('cover_drive', 0.52, { elapsedTime: 0.5 });
    const coverFollow = computeBatsman7PhasePose('cover_drive', 0.72, { elapsedTime: 0.5 });
    const pullContact = computeBatsman7PhasePose('pull', 0.52, { elapsedTime: 0.5 });
    const cutContact = computeBatsman7PhasePose('back_foot_cut', 0.52, { elapsedTime: 0.5 });
    const sweepContact = computeBatsman7PhasePose('sweep', 0.52, { elapsedTime: 0.5 });
    const revSweepContact = computeBatsman7PhasePose('reverse_sweep', 0.52, { elapsedTime: 0.5 });
    const defenseContact = computeBatsman7PhasePose('forward_defense', 0.52, { elapsedTime: 0.5 });

    expect(coverContact.phase).toBe('contact');
    expect(coverContact.headStability).toBeGreaterThanOrEqual(0.95);
    expect(coverContact.groupPos[2]).toBeLessThan(8.6); // Front-foot stride toward bowler (-Z)
    expect(pullContact.groupPos[2]).toBeGreaterThan(8.9); // Back-foot weight shift (+Z)
    expect(cutContact.pelvisRot[1]).toBeLessThan(0); // Opens off-side for cut
    expect(pullContact.pelvisRot[1]).toBeGreaterThan(0.4); // Rotates leg-side for pull
    expect(sweepContact.pelvisY).toBeLessThan(0.72); // Low kneeling sweep posture
    expect(revSweepContact.pelvisRot[1]).toBeLessThan(-0.2); // Opposite rotation to orthodox sweep
    expect(coverFollow.batPos[1]).toBeGreaterThan(defenseContact.batPos[1] + 0.3);

    // Continuous 7-phase sweep across every shot produces strictly finite coordinates & no jumps
    for (const id of shotIds) {
      let prev = null;
      for (let i = 0; i <= 20; i += 1) {
        const pose = computeBatsman7PhasePose(id, i / 20, { elapsedTime: i * 0.08, loft: id === 'lofted_drive' });
        expect(Number.isFinite(pose.pelvisY)).toBe(true);
        expect(pose.batPos.every(Number.isFinite)).toBe(true);
        expect(pose.batRot.every(Number.isFinite)).toBe(true);
        if (prev) {
          expect(Math.abs(pose.pelvisY - prev.pelvisY)).toBeLessThan(0.18);
        }
        prev = pose;
      }
    }

    // Idle breathing + bat tap varies subtly over time during ready_stance
    const idleA = computeBatsman7PhasePose('cover_drive', 0.02, { elapsedTime: 0.2 });
    const idleB = computeBatsman7PhasePose('cover_drive', 0.02, { elapsedTime: 0.7 });
    expect(idleA.phase).toBe('ready_stance');
    expect(idleA.batPos[1]).not.toBeCloseTo(idleB.batPos[1], 4);
  });

  it('computes 8-phase bowler delivery poses with distinct Fast, Medium, and Spin variations', () => {
    expect(BOWLER_PHASE_WINDOWS).toHaveLength(8);
    expect(Object.keys(BOWLER_STYLE_PROFILES)).toEqual(['fast', 'medium', 'spin']);
    expect(resolveBowlerStyleProfile('off_spin').id).toBe('spin');
    expect(resolveBowlerStyleProfile('medium').id).toBe('medium');
    expect(resolveBowlerStyleProfile('fast').id).toBe('fast');

    const fastJump = computeBowler8PhasePose(0.56, { style: 'fast' });
    const medJump = computeBowler8PhasePose(0.56, { style: 'medium' });
    const spinJump = computeBowler8PhasePose(0.56, { style: 'spin' });
    expect(fastJump.phase).toBe('jump_load');
    expect(fastJump.pelvisY).toBeGreaterThan(medJump.pelvisY);
    expect(medJump.pelvisY).toBeGreaterThan(spinJump.pelvisY);

    const fastRelease = computeBowler8PhasePose(0.76, { style: 'fast', hand: 'right' });
    const spinRelease = computeBowler8PhasePose(0.76, { style: 'spin', hand: 'left' });
    expect(fastRelease.phase).toBe('release');
    expect(fastRelease.releaseBlend).toBeGreaterThan(0.8);
    expect(fastRelease.armElevationRad).toBeGreaterThan(2.5);
    expect(spinRelease.wristSnap).toBeGreaterThan(0.8);

    // Traverse all 8 phases continuously
    const seenPhases = new Set();
    for (let i = 0; i <= 25; i += 1) {
      const pose = computeBowler8PhasePose(i / 25, { style: 'fast', stridePhase: i * 0.7 });
      seenPhases.add(pose.phase);
      expect(Number.isFinite(pose.pelvisY)).toBe(true);
      expect(pose.rightShoulder.every(Number.isFinite)).toBe(true);
    }
    expect(seenPhases.size).toBe(8);
  });

  it('computes 5-phase wicketkeeper and slip fielder poses cleanly across all phases', () => {
    expect(KEEPER_SLIP_PHASES).toEqual(['ready', 'react', 'catch', 'secure', 'celebrate']);

    for (const phase of KEEPER_SLIP_PHASES) {
      const wkLeft = computeWicketkeeper5PhasePose(phase, { progress: 0.75, lateralDir: -1, ballHeight: 0.9, elapsedTime: 1.2 });
      const wkRight = computeWicketkeeper5PhasePose(phase, { progress: 0.75, lateralDir: 1, ballHeight: 0.9, elapsedTime: 1.2 });
      expect(wkLeft.phase).toBe(phase);
      expect(Number.isFinite(wkLeft.pelvisY)).toBe(true);
      if (phase === 'react' || phase === 'catch') {
        expect(wkLeft.lateralOffsetX).toBeLessThan(0);
        expect(wkRight.lateralOffsetX).toBeGreaterThan(0);
      }

      const slip1 = computeSlipFielder5PhasePose(phase, { progress: 0.75, lateralDir: 1, slipPosition: 1, elapsedTime: 1.0 });
      const slip3 = computeSlipFielder5PhasePose(phase, { progress: 0.75, lateralDir: 1, slipPosition: 3, elapsedTime: 1.0 });
      expect(slip1.phase).toBe(phase);
      expect(Number.isFinite(slip1.pelvisY)).toBe(true);
      if (phase === 'ready') {
        expect(slip3.pelvisY).toBeGreaterThan(slip1.pelvisY);
      }
    }

    // Fallback to 'ready' on unknown phase name
    expect(computeWicketkeeper5PhasePose('unknown').phase).toBe('ready');
    expect(computeSlipFielder5PhasePose('unknown').phase).toBe('ready');
  });

  it('computes dynamic running bowler celebration arcs and sprinting leg-stride choreography across all 14 celebration styles', () => {
    expect(BOWLER_RUNNING_CELEBRATION_STYLES).toEqual([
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
    expect(BOWLER_RUNNING_CELEBRATION_STYLES).toHaveLength(14);

    for (const style of BOWLER_RUNNING_CELEBRATION_STYLES) {
      const arcStart = computeBowlerCelebrationArc(style, 0, { startX: 0.34, startZ: -7.6 });
      const arcMid = computeBowlerCelebrationArc(style, 0.45, { startX: 0.34, startZ: -7.6 });
      const arcEnd = computeBowlerCelebrationArc(style, 1.0, { startX: 0.34, startZ: -7.6 });

      expect(arcStart.x).toBeCloseTo(0.34, 3);
      expect(arcStart.z).toBeCloseTo(-7.6, 3);
      expect(Math.abs(arcEnd.x - arcStart.x)).toBeGreaterThan(4.0);
      expect(arcEnd.z).toBeGreaterThan(arcStart.z + 1.0);
      expect(arcEnd.z).toBeLessThan(-4.5); // stays cleanly inside ±16m x ±21m directional shadow frustum
      expect(arcMid.speedMps).toBeGreaterThan(3.5);
      expect(arcMid.isRunning).toBe(true);
      expect(Number.isFinite(arcMid.facingRad)).toBe(true);
      expect(Number.isFinite(arcMid.bankAngleRad)).toBe(true);

      // Verify real sprinting leg-stride alternation between opposite stride phases
      const strideA = computeBowlerRunningCelebrationPose(style, {
        stridePhase: 0.9,
        speedMps: 5.8,
        bankAngleRad: arcMid.bankAngleRad,
        progress: 0.35,
        elapsedTime: 0.5,
      });
      const strideB = computeBowlerRunningCelebrationPose(style, {
        stridePhase: 0.9 + Math.PI,
        speedMps: 5.8,
        bankAngleRad: arcMid.bankAngleRad,
        progress: 0.35,
        elapsedTime: 0.85,
      });

      expect(strideA.style).toBe(style);
      expect(strideA.isRunning).toBe(true);
      expect(strideA.pelvisY).toBeGreaterThan(0.8);
      // Alternating sprinting legs swing out-of-phase (never frozen!)
      expect(strideA.leftHip[0]).toBeLessThan(strideA.rightHip[0]);
      expect(strideB.leftHip[0]).toBeGreaterThan(strideB.rightHip[0]);
      expect(Math.abs(strideA.leftHip[0] - strideB.leftHip[0])).toBeGreaterThan(0.6);
      expect(strideA.leftKnee[0]).toBeGreaterThan(0.12);
      expect(strideA.rightKnee[0]).toBeGreaterThan(0.12);
    }

    // Distinct upper/lower-body signatures across iconic celebrations
    const airplane = computeBowlerRunningCelebrationPose('airplane', { stridePhase: 1.0, speedMps: 6.0, elapsedTime: 0.4 });
    expect(airplane.leftShoulder[2]).toBeGreaterThan(1.2);
    expect(airplane.rightShoulder[2]).toBeLessThan(-1.2);

    const point = computeBowlerRunningCelebrationPose('finger_point', { stridePhase: 1.0, speedMps: 5.8, elapsedTime: 0.4 });
    expect(point.leftShoulder[0]).toBeLessThan(-2.7);
    expect(Math.abs(point.leftElbow[0])).toBeLessThan(0.2);

    const salutePlanted = computeBowlerRunningCelebrationPose('salute', { progress: 0.92, speedMps: 0, elapsedTime: 1.5 });
    expect(salutePlanted.isRunning).toBe(false);
    expect(salutePlanted.rightShoulder[0]).toBeCloseTo(-1.96, 2);
    expect(salutePlanted.rightElbow[0]).toBeCloseTo(-1.64, 2);

    const kneeSlideClimax = computeBowlerRunningCelebrationPose('knee_slide', { progress: 0.92, speedMps: 0.4, elapsedTime: 2.0 });
    expect(kneeSlideClimax.isRunning).toBe(false);
    expect(kneeSlideClimax.pelvisY).toBeLessThan(0.55);
    expect(kneeSlideClimax.leftKnee[0]).toBeGreaterThan(1.8);

    const bowCrowdClimax = computeBowlerRunningCelebrationPose('bow_crowd', { progress: 0.92, speedMps: 0, elapsedTime: 2.0 });
    expect(bowCrowdClimax.isRunning).toBe(false);
    expect(bowCrowdClimax.spineRot[0]).toBeGreaterThan(0.5);

    const starJumpApex = computeBowlerRunningCelebrationPose('star_jump', { progress: 0.72, speedMps: 5.4, elapsedTime: 1.4 });
    expect(starJumpApex.pelvisY).toBeGreaterThan(1.08);
    expect(starJumpApex.leftShoulder[2]).toBeGreaterThan(0.8);
    expect(starJumpApex.rightShoulder[2]).toBeLessThan(-0.8);

    // Unknown style falls back safely to fist_pump
    const fallback = computeBowlerRunningCelebrationPose('unknown_style', { elapsedTime: 0.3 });
    expect(fallback.style).toBe('fist_pump');
  });

  it('computes varied team fielder and wicketkeeper celebration poses for converging sprints and huddle cheers', () => {
    expect(TEAM_FIELDER_CELEBRATION_MOVES.length).toBeGreaterThanOrEqual(6);

    const seenMoves = new Set();
    for (let roleIndex = 0; roleIndex < 9; roleIndex += 1) {
      const sprintInA = computeTeamFielderCelebrationPose('huddle_sky', 0.35, {
        isRunningIn: true,
        roleIndex,
        stridePhase: 0.8,
        speedMps: 5.4,
        elapsedTime: 0.6,
      });
      const sprintInB = computeTeamFielderCelebrationPose('huddle_sky', 0.35, {
        isRunningIn: true,
        roleIndex,
        stridePhase: 0.8 + Math.PI,
        speedMps: 5.4,
        elapsedTime: 0.9,
      });
      const huddlePose = computeTeamFielderCelebrationPose('huddle_sky', 0.82, {
        isRunningIn: false,
        roleIndex,
        elapsedTime: 2.1,
      });

      seenMoves.add(huddlePose.moveVariant);
      expect(sprintInA.isRunning).toBe(true);
      expect(huddlePose.isRunning).toBe(false);
      expect(sprintInA.leftHip[0]).toBeLessThan(sprintInA.rightHip[0]);
      expect(sprintInB.leftHip[0]).toBeGreaterThan(sprintInB.rightHip[0]);
      expect(Number.isFinite(huddlePose.pelvisY)).toBe(true);
      expect(huddlePose.leftShoulder.every(Number.isFinite)).toBe(true);
      expect(huddlePose.rightShoulder.every(Number.isFinite)).toBe(true);
    }

    // Teammates execute multiple distinct celebration variants rather than identical cloned poses
    expect(seenMoves.size).toBe(TEAM_FIELDER_CELEBRATION_MOVES.length);

    const keeperPose = computeTeamFielderCelebrationPose('chainsaw', 0.75, {
      isRunningIn: false,
      isKeeper: true,
      roleIndex: 0,
      elapsedTime: 1.8,
    });
    expect(keeperPose.style).toBe('chainsaw');
    expect(Number.isFinite(keeperPose.pelvisY)).toBe(true);
  });

  it('computes continuous 2-stage incoming batsman walk-in gait and double bat-tap guard settling', () => {
    const startPose = computeBatsmanWalkInPose(0, { elapsedTime: 0.1 });
    const midWalkA = computeBatsmanWalkInPose(0.25, { elapsedTime: 0.45, stridePhase: 1.1 });
    const midWalkB = computeBatsmanWalkInPose(0.35, { elapsedTime: 0.65, stridePhase: 1.1 + Math.PI });
    const tapPose1 = computeBatsmanWalkInPose(0.79, { elapsedTime: 1.4 });
    const tapValley = computeBatsmanWalkInPose(0.85, { elapsedTime: 1.55 });
    const tapPose2 = computeBatsmanWalkInPose(0.91, { elapsedTime: 1.7 });
    const settledGuard = computeBatsmanWalkInPose(1.0, { elapsedTime: 1.9 });

    expect(startPose.phase).toBe('walking');
    expect(startPose.isWalking).toBe(true);
    expect(startPose.groupPos[0]).toBeLessThan(-3.5); // starts off-pitch
    expect(startPose.groupPos[2]).toBeGreaterThan(9.8);

    // Walking leg strides alternate forward/backward smoothly while carrying bat elevated
    expect(midWalkA.frontHipRot[2]).toBeGreaterThan(midWalkA.backHipRot[2]);
    expect(midWalkB.frontHipRot[2]).toBeLessThan(midWalkB.backHipRot[2]);
    expect(midWalkA.batPos[1]).toBeGreaterThan(0.98);

    // Stepping onto crease pivots side-on & double-taps bat on turf before settling into exact ready guard
    expect(tapPose1.phase).toBe('taking_guard');
    expect(tapPose1.tapPulse).toBeGreaterThan(0.9);
    expect(tapValley.tapPulse).toBeLessThan(0.2);
    expect(tapPose2.tapPulse).toBeGreaterThan(0.9);
    expect(tapPose1.batPos[1]).toBeLessThan(settledGuard.batPos[1]);
    expect(tapPose2.batPos[1]).toBeLessThan(settledGuard.batPos[1]);
    expect(settledGuard.phase).toBe('taking_guard');
    expect(settledGuard.isWalking).toBe(false);
    expect(settledGuard.groupPos[0]).toBeCloseTo(-0.46, 2);
    expect(settledGuard.groupPos[2]).toBeCloseTo(8.88, 2);
    expect(settledGuard.pelvisRot[1]).toBeCloseTo(0.05, 2);

    // Engine-supplied world walk coordinates interpolate smoothly without jumps
    let prevX = null;
    for (let i = 0; i <= 20; i += 1) {
      const p = i / 20;
      const pose = computeBatsmanWalkInPose(p, {
        startX: -4.4,
        startZ: 10.5,
        currentX: THREE.MathUtils.lerp(-4.4, -0.46, Math.min(1, p / 0.68)),
        currentZ: THREE.MathUtils.lerp(10.5, 8.88, Math.min(1, p / 0.68)),
        elapsedTime: p * 1.9,
      });
      expect(pose.groupPos.every(Number.isFinite)).toBe(true);
      expect(pose.batPos.every(Number.isFinite)).toBe(true);
      if (prevX !== null) {
        expect(Math.abs(pose.groupPos[0] - prevX)).toBeLessThan(0.45);
      }
      prevX = pose.groupPos[0];
    }
  });

  it('computes dejected outgoing batsman walk-off pose toward the pavilion with lowered bat and bowed head', () => {
    const walkInMid = computeBatsmanWalkInPose(0.35, { elapsedTime: 0.65 });
    const pauseStart = computeBatsmanWalkOffPose(0.05, { elapsedTime: 0.2 });
    const trudgeA = computeBatsmanWalkOffPose(0.45, { elapsedTime: 1.4, stridePhase: 1.0 });
    const trudgeB = computeBatsmanWalkOffPose(0.65, { elapsedTime: 2.0, stridePhase: 1.0 + Math.PI });
    const endWalk = computeBatsmanWalkOffPose(1.0, { elapsedTime: 3.4 });

    expect(pauseStart.phase).toBe('dejected_pause');
    expect(pauseStart.isWalking).toBe(false);
    expect(pauseStart.groupPos[0]).toBeCloseTo(-0.46, 2);

    expect(trudgeA.phase).toBe('walking_off');
    expect(trudgeA.isWalking).toBe(true);
    expect(trudgeA.headRot[0]).toBeGreaterThan(0.15); // slight downward head bow
    expect(trudgeA.headBowRad).toBeGreaterThan(0.2);

    // Bat is carried noticeably lower at the side than incoming walk-in, while toe stays safely above ground (y > 0)
    expect(trudgeA.batPos[1]).toBeLessThan(walkInMid.batPos[1] - 0.08);
    expect(trudgeA.batRot[0]).toBeLessThan(walkInMid.batRot[0] - 0.45);
    const estBatToeY = trudgeA.batPos[1] - 1.054 * Math.cos(trudgeA.batRot[0]) * Math.cos(trudgeA.batRot[2]);
    expect(estBatToeY).toBeGreaterThan(0.03);

    // Alternating padded-leg walking strides
    expect(trudgeA.frontHipRot[2]).toBeGreaterThan(trudgeA.backHipRot[2]);
    expect(trudgeB.frontHipRot[2]).toBeLessThan(trudgeB.backHipRot[2]);
    expect(endWalk.groupPos[0]).toBeLessThan(-4.5);
    expect(endWalk.groupPos[2]).toBeGreaterThan(10.5);

    // Engine-supplied dismissedBatterWalkOff coordinates are respected smoothly
    const engineDriven = computeBatsmanWalkOffPose(0.5, {
      currentX: -2.4,
      currentZ: 9.8,
      facingRad: -1.15,
      elapsedTime: 1.8,
    });
    expect(engineDriven.groupPos[0]).toBeCloseTo(-2.4, 3);
    expect(engineDriven.groupPos[2]).toBeCloseTo(9.8, 3);
    expect(engineDriven.facingRad).toBeCloseTo(-1.15, 3);
  });
});
