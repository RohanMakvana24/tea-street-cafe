import * as THREE from 'three';
import type { ResolvedSeatAnchor } from './seatingSystem';
import type { SeatedClipBank, SeatedClipKey } from './clipSanitizer';
import type {
  CharacterBehaviorIntent,
  CharacterBehaviorState,
} from './conversationDirector';

export type CharacterLodBand = 'near' | 'mid' | 'distant';

export interface CharacterAnimationTelemetry {
  animCpuMs: number;
  nearCount: number;
  midCount: number;
  distantCount: number;
  maxBoneDeltaDeg: number;
  heroFemaleState: CharacterBehaviorState;
  heroFemaleWeights: string;
  heroCupAttached: boolean;
}

/**
 * Shared dev-only animation telemetry snapshot updated from the single
 * CafeCharacters frame coordinator (zero overhead in production builds).
 */
export const animationTelemetry: CharacterAnimationTelemetry = {
  animCpuMs: 0,
  nearCount: 0,
  midCount: 0,
  distantCount: 0,
  maxBoneDeltaDeg: 0,
  heroFemaleState: 'relaxed_idle',
  heroFemaleWeights: '',
  heroCupAttached: false,
};

interface ResolvedCharacterBones {
  root: THREE.Bone | null;
  spine: THREE.Bone | null;
  spine1: THREE.Bone | null;
  spine2: THREE.Bone | null;
  neck: THREE.Bone | null;
  head: THREE.Bone | null;
  lClavicle: THREE.Bone | null;
  rClavicle: THREE.Bone | null;
  rUpperArm: THREE.Bone | null;
  rForearm: THREE.Bone | null;
  rHand: THREE.Bone | null;
}

interface MorphBinding {
  mesh: THREE.SkinnedMesh;
  influences: number[];
  idx: {
    blinkL: number;
    blinkR: number;
    smileL: number;
    smileR: number;
    cheekSquintL: number;
    cheekSquintR: number;
    eyeSquintL: number;
    eyeSquintR: number;
    jawOpen: number;
    mouthFunnel: number;
    mouthPucker: number;
    mouthDimpleL: number;
    mouthDimpleR: number;
    mouthStretchL: number;
    mouthStretchR: number;
    browInnerUp: number;
    browOuterUpL: number;
    browOuterUpR: number;
    eyeLookInL: number;
    eyeLookOutL: number;
    eyeLookInR: number;
    eyeLookOutR: number;
    eyeLookUpL: number;
    eyeLookUpR: number;
    eyeLookDownL: number;
    eyeLookDownR: number;
  };
}

interface FacialDampedState {
  blink: number;
  smile: number;
  cheekSquint: number;
  eyeSquint: number;
  jawOpen: number;
  mouthFunnel: number;
  mouthPucker: number;
  mouthDimple: number;
  mouthStretch: number;
  browInnerUp: number;
  browOuterUp: number;
  eyeYaw: number;
  eyePitch: number;
  blinkTimer: number;
  blinkPhase: number; // -1 = waiting, 0..1 = active blink
  blinkDuration: number;
  doubleBlinkQueued: boolean;
}

interface UniqueActionEntry {
  key: SeatedClipKey;
  action: THREE.AnimationAction;
  weight: number;
}

// Pre-allocated module-level math helpers — ZERO per-frame heap allocations!
const _axisX = new THREE.Vector3(1, 0, 0);
const _axisY = new THREE.Vector3(0, 1, 0);
const _axisZ = new THREE.Vector3(0, 0, 1);
const _qDelta1 = new THREE.Quaternion();
const _qDelta2 = new THREE.Quaternion();
const _qDelta3 = new THREE.Quaternion();
const _qPrevHead = new THREE.Quaternion();
const _dirWorld = new THREE.Vector3();
const _headWorld = new THREE.Vector3();
const _handWorldPos = new THREE.Vector3();
const _handWorldQuat = new THREE.Quaternion();
const _saucerWorldPos = new THREE.Vector3(4.09, 1.041, -13.7);
const _cupTargetPos = new THREE.Vector3();
const _cupHandOffset = new THREE.Vector3(0.055, -0.025, 0.04);
const _localForward = new THREE.Vector3();
const _localLeft = new THREE.Vector3();

function smoothstep01(x: number): number {
  const t = THREE.MathUtils.clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
}

/** Smooth asymmetrical human blink curve (fast eyelid close, slightly softer open) */
function evaluateHumanBlinkCurve(u: number): number {
  if (u <= 0 || u >= 1) return 0;
  if (u < 0.38) {
    const k = u / 0.38;
    return k * k * (3 - 2 * k);
  }
  const k = (u - 0.38) / 0.62;
  return 1 - k * k * (3 - 2 * k);
}

function findBone(root: THREE.Object3D, exactName: string): THREE.Bone | null {
  const altName = exactName.replace(/ /g, '_');
  let found: THREE.Bone | null = null;
  root.traverse((obj) => {
    if (found) return;
    if ((obj as THREE.Bone).isBone && (obj.name === exactName || obj.name === altName)) {
      found = obj as THREE.Bone;
    }
  });
  return found;
}

function resolveBones(root: THREE.Object3D): ResolvedCharacterBones {
  return {
    root: findBone(root, 'Bip01'),
    spine: findBone(root, 'Bip01 Spine'),
    spine1: findBone(root, 'Bip01 Spine1'),
    spine2: findBone(root, 'Bip01 Spine2'),
    neck: findBone(root, 'Bip01 Neck'),
    head: findBone(root, 'Bip01 Head'),
    lClavicle: findBone(root, 'Bip01 L Clavicle'),
    rClavicle: findBone(root, 'Bip01 R Clavicle'),
    rUpperArm: findBone(root, 'Bip01 R UpperArm'),
    rForearm: findBone(root, 'Bip01 R Forearm'),
    rHand: findBone(root, 'Bip01 R Hand'),
  };
}

function resolveMorphBindings(root: THREE.Object3D): MorphBinding[] {
  const bindings: MorphBinding[] = [];
  root.traverse((obj) => {
    const sm = obj as THREE.SkinnedMesh;
    if (!sm.isSkinnedMesh || !sm.morphTargetDictionary || !sm.morphTargetInfluences) {
      return;
    }
    const d = sm.morphTargetDictionary;
    const g = (k: string) => (d[k] !== undefined ? d[k] : -1);
    bindings.push({
      mesh: sm,
      influences: sm.morphTargetInfluences,
      idx: {
        blinkL: g('AK_09_EyeBlinkLeft'),
        blinkR: g('AK_10_EyeBlinkRight'),
        smileL: g('AK_44_MouthSmileLeft'),
        smileR: g('AK_45_MouthSmileRight'),
        cheekSquintL: g('AK_07_CheekSquintLeft'),
        cheekSquintR: g('AK_08_CheekSquintRight'),
        eyeSquintL: g('AK_19_EyeSquintLeft'),
        eyeSquintR: g('AK_20_EyeSquintRight'),
        jawOpen: g('AK_25_JawOpen'),
        mouthFunnel: g('AK_32_MouthFunnel'),
        mouthPucker: g('AK_38_MouthPucker'),
        mouthDimpleL: g('AK_28_MouthDimpleLeft'),
        mouthDimpleR: g('AK_29_MouthDimpleRight'),
        mouthStretchL: g('AK_46_MouthStretchLeft'),
        mouthStretchR: g('AK_47_MouthStretchRight'),
        browInnerUp: g('AK_03_BrowInnerUp'),
        browOuterUpL: g('AK_04_BrowOuterUpLeft'),
        browOuterUpR: g('AK_05_BrowOuterUpRight'),
        eyeLookInL: g('AK_13_EyeLookInLeft'),
        eyeLookOutL: g('AK_15_EyeLookOutLeft'),
        eyeLookInR: g('AK_14_EyeLookInRight'),
        eyeLookOutR: g('AK_16_EyeLookOutRight'),
        eyeLookUpL: g('AK_17_EyeLookUpLeft'),
        eyeLookUpR: g('AK_18_EyeLookUpRight'),
        eyeLookDownL: g('AK_11_EyeLookDownLeft'),
        eyeLookDownR: g('AK_12_EyeLookDownRight'),
      },
    });
  });
  return bindings;
}

/**
 * Per-character AAA layered animation controller.
 *
 * Clear bone ownership & evaluation order every frame:
 * 1. Base skeletal pose (`AnimationMixer` with smooth multi-action exponential weight blending)
 * 2. Pelvis contact stability guard (`Bip01.position.y` drift clamp — lower body untouched)
 * 3. Subtle additive micro-movements (`Spine`, `Spine1`, `Spine2`, `L/R Clavicle` — breathing & posture)
 * 4. Anatomical table-aware head & neck tracking (`Neck` 35% + `Head` 65% via clamped quaternions)
 * 5. Smooth 5-phase drinking arm kinematics & teleport-free cup handoff (Hero Female)
 * 6. Smooth damped ARKit 52-blendshape facial expression & irregular blinking controller
 */
export class SeatedCharacterController {
  public readonly seat: ResolvedSeatAnchor;
  public readonly rootObject: THREE.Object3D;
  private readonly mixer: THREE.AnimationMixer;
  private readonly actions = new Map<SeatedClipKey, THREE.AnimationAction>();
  private readonly uniqueActionEntries: UniqueActionEntry[] = [];
  private readonly bones: ResolvedCharacterBones;
  private readonly morphBindings: MorphBinding[];
  private readonly basePelvisY: number;
  private isCulled = false;
  private midMorphAccum = 0;

  // Deterministic character-specific organic motion parameters (never regenerated per frame)
  private readonly phaseOffset: number;
  private readonly breathFreq: number;
  private readonly swayFreqA: number;
  private readonly swayFreqB: number;
  private rngState: number;

  // Smoothly damped head/neck gaze & nod state
  private currentGazeYaw = 0;
  private currentGazePitch = 0;
  private currentGazeRoll = 0;
  private currentNodPitch = 0;

  // Smoothly damped drinking kinematics state
  private currentDrinkArmWeight = 0;
  private currentDrinkCupBlend = 0;

  // Smoothly damped ARKit facial expression state
  private facial: FacialDampedState;

  // Distant-LOD smooth bone snapshot interpolation (eliminates low-Hz stepping!)
  private distantAccum = 0;
  private distantSampleInterval = 1 / 18;
  private snapBones: THREE.Bone[] = [];
  private snapPrevQuats: THREE.Quaternion[] = [];
  private snapNextQuats: THREE.Quaternion[] = [];
  private snapInitialized = false;

  // Optional dev-only head discontinuity tracking
  private lastHeadQuatValid = false;
  private lastHeadQuat = new THREE.Quaternion();
  public lastFrameMaxBoneDeltaDeg = 0;

  constructor(
    seat: ResolvedSeatAnchor,
    clonedScene: THREE.Object3D,
    clipBank: SeatedClipBank
  ) {
    this.seat = seat;
    this.rootObject = clonedScene;
    this.mixer = new THREE.AnimationMixer(clonedScene);
    this.bones = resolveBones(clonedScene);
    this.morphBindings = resolveMorphBindings(clonedScene);

    // Deterministic unique per-seat seed derived from seatId
    let hash = 2166136261;
    for (let i = 0; i < seat.seatId.length; i++) {
      hash ^= seat.seatId.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    this.rngState = Math.abs(hash) % 2147483640 || 9187;
    this.phaseOffset = seat.occupant.timeOffset * 1.37 + (this.nextRand() * 6.28);
    // Natural human resting breath rate: 13–17 breaths/min (0.215–0.28 Hz)
    this.breathFreq = 0.215 + this.nextRand() * 0.065;
    this.swayFreqA = 0.055 + this.nextRand() * 0.025;
    this.swayFreqB = 0.095 + this.nextRand() * 0.035;

    this.facial = {
      blink: 0,
      smile: 0.2,
      cheekSquint: 0.08,
      eyeSquint: 0.04,
      jawOpen: 0,
      mouthFunnel: 0,
      mouthPucker: 0,
      mouthDimple: 0.06,
      mouthStretch: 0,
      browInnerUp: 0,
      browOuterUp: 0,
      eyeYaw: 0,
      eyePitch: 0,
      blinkTimer: 1.1 + this.nextRand() * 3.8,
      blinkPhase: -1,
      blinkDuration: 0.175,
      doubleBlinkQueued: false,
    };

    // Initialize all available actions in the clip bank once — NEVER stop/reset during runtime!
    const speedBase = seat.occupant.playbackSpeed * (0.94 + this.nextRand() * 0.12);
    const clipEntries: Array<[SeatedClipKey, THREE.AnimationClip | null]> = [
      ['relaxed', clipBank.relaxed],
      ['breathe', clipBank.breathe],
      ['talk', clipBank.talk],
      ['look', clipBank.look],
      ['shrug', clipBank.shrug],
    ];

    const seenClips = new Set<THREE.AnimationClip>();
    for (const [key, clip] of clipEntries) {
      if (!clip) continue;
      // If `breathe` aliases `relaxed` (male bank), share the underlying action safely
      if (seenClips.has(clip) && key === 'breathe') {
        const relaxedAct = this.actions.get('relaxed');
        if (relaxedAct) {
          this.actions.set('breathe', relaxedAct);
          continue;
        }
      }
      seenClips.add(clip);

      const action = this.mixer.clipAction(clip);
      action.loop = THREE.LoopRepeat;
      action.time =
        (seat.occupant.timeOffset * (1 + key.length * 0.19) + this.nextRand() * 4) %
        Math.max(clip.duration, 0.5);
      // Slight per-clip speed variation so motions feel unhurried & natural
      const clipSpeedScale =
        key === 'talk'
          ? 0.88
          : key === 'look'
            ? 0.78
            : key === 'shrug'
              ? 0.82
              : 0.96;
      action.timeScale = speedBase * clipSpeedScale;
      const initialW = key === 'relaxed' ? 1 : 0;
      action.setEffectiveWeight(initialW);
      action.play();
      this.actions.set(key, action);
      this.uniqueActionEntries.push({ key, action, weight: initialW });
    }

    // Evaluate Frame 0 immediately so character is 100% seated before first paint
    this.mixer.update(0.016);
    this.basePelvisY = this.bones.root ? this.bones.root.position.y : 0.59;
    clonedScene.updateMatrixWorld(true);

    // Register upper-body bones for smooth distant-LOD SLERP interpolation
    const maybeSnap = [
      this.bones.spine,
      this.bones.spine1,
      this.bones.spine2,
      this.bones.neck,
      this.bones.head,
      this.bones.lClavicle,
      this.bones.rClavicle,
      this.bones.rUpperArm,
      this.bones.rForearm,
    ];
    for (const b of maybeSnap) {
      if (b) {
        this.snapBones.push(b);
        this.snapPrevQuats.push(b.quaternion.clone());
        this.snapNextQuats.push(b.quaternion.clone());
      }
    }
  }

  private nextRand(): number {
    this.rngState = (this.rngState * 16807) % 2147483647;
    return (this.rngState - 1) / 2147483646;
  }

  /**
   * Frustum-culls off-screen skinned characters so neither CPU skeletal mixers
   * nor GPU vertex skinning run on characters outside the camera view.
   */
  public setCulled(hidden: boolean): void {
    if (this.isCulled === hidden) return;
    this.isCulled = hidden;
    this.rootObject.visible = !hidden;
    if (!hidden) {
      // Reset distant snapshot interpolation cleanly so returning characters never pop
      this.snapInitialized = false;
      this.distantAccum = 0;
      this.midMorphAccum = 0.06;
    }
  }

  /**
   * Main frame-rate-independent animation update.
   * Works identically on 30 FPS, 60 FPS, and 120 FPS displays.
   */
  public update(
    dt: number,
    elapsedTime: number,
    intent: CharacterBehaviorIntent,
    lodBand: CharacterLodBand,
    handCupGroup?: THREE.Group | null
  ): void {
    if (dt <= 0) return;

    // 1. Base skeletal animation with smooth exponential multi-action weight cross-fading
    this.updateActionWeights(dt, intent);

    if (lodBand === 'distant') {
      // Smooth pose-interpolated distant evaluation (~18Hz mixer sample + per-frame SLERP)
      // Eliminates the old stop-motion 10Hz stepping while saving skeletal skinning CPU!
      this.distantAccum += dt;
      if (!this.snapInitialized || this.distantAccum >= this.distantSampleInterval) {
        for (let i = 0; i < this.snapBones.length; i++) {
          this.snapPrevQuats[i].copy(
            this.snapInitialized
              ? this.snapNextQuats[i]
              : this.snapBones[i].quaternion
          );
        }
        this.mixer.update(
          this.snapInitialized ? this.distantAccum : dt
        );
        for (let i = 0; i < this.snapBones.length; i++) {
          this.snapNextQuats[i].copy(this.snapBones[i].quaternion);
        }
        this.distantAccum = 0;
        this.snapInitialized = true;
      }
      const alpha = THREE.MathUtils.clamp(
        this.distantAccum / this.distantSampleInterval,
        0,
        1
      );
      for (let i = 0; i < this.snapBones.length; i++) {
        this.snapBones[i].quaternion.slerpQuaternions(
          this.snapPrevQuats[i],
          this.snapNextQuats[i],
          alpha
        );
      }
    } else {
      this.snapInitialized = false;
      this.distantAccum = 0;
      this.mixer.update(dt);
    }

    // 2. Pelvis contact stability guard (prevents any vertical drift during cross-fades)
    if (this.bones.root) {
      this.bones.root.position.y = THREE.MathUtils.clamp(
        this.bones.root.position.y,
        this.basePelvisY - 0.012,
        this.basePelvisY + 0.012
      );
    }

    // 3. Natural restrained additive micro-movements (breathing, subtle clavicles, weight shift)
    this.applyMicroMovements(dt, elapsedTime, intent, lodBand);

    // 4. Table-aware anatomical head & neck quaternion tracking (near + mid)
    if (lodBand !== 'distant') {
      this.applyHeadAndNeckTracking(dt, intent);
    }

    // 5. Smooth 5-phase Hero Female tea-drinking arm kinematics & cup handoff
    if (this.seat.seatId === 'seat-couple-female') {
      this.applyHeroDrinkingMotion(dt, intent, handCupGroup);
    }

    // 6. Smooth damped ARKit 52-blendshape facial expressions (60Hz near, ~20Hz mid)
    if (lodBand !== 'distant' && this.morphBindings.length > 0) {
      if (lodBand === 'near') {
        this.midMorphAccum = 0;
        this.updateFacialExpressions(dt, elapsedTime, intent, lodBand);
      } else {
        this.midMorphAccum += dt;
        if (this.midMorphAccum >= 0.05) {
          this.updateFacialExpressions(this.midMorphAccum, elapsedTime, intent, lodBand);
          this.midMorphAccum = 0;
        }
      }
    }

    // Optional dev-only bone discontinuity check on head bone
    if (process.env.NODE_ENV === 'development' && this.bones.head) {
      _qPrevHead.copy(this.bones.head.quaternion);
      if (this.lastHeadQuatValid) {
        const dot = Math.min(1, Math.abs(this.lastHeadQuat.dot(_qPrevHead)));
        this.lastFrameMaxBoneDeltaDeg = (2 * Math.acos(dot) * 180) / Math.PI;
      }
      this.lastHeadQuat.copy(_qPrevHead);
      this.lastHeadQuatValid = true;
    }
  }

  /**
   * Exponentially blends multi-action weights so transitions take 0.5–1.4s
   * and NEVER snap even if a character changes state mid-fade.
   */
  private updateActionWeights(dt: number, intent: CharacterBehaviorIntent): void {
    const targetAction =
      this.actions.get(intent.targetClip) ?? this.actions.get('relaxed');
    if (!targetAction) return;

    // Convert blendDuration (seconds to reach ~95%) into damping lambda (3 / duration)
    const lambda = 3.0 / Math.max(0.35, intent.blendDuration);
    const entries = this.uniqueActionEntries;
    const count = entries.length;

    let weightSum = 0;
    for (let i = 0; i < count; i++) {
      const e = entries[i];
      const isTarget = e.action === targetAction;
      const nextW = THREE.MathUtils.damp(e.weight, isTarget ? 1 : 0, lambda, dt);
      const clampedW = nextW < 0.002 ? 0 : nextW;
      e.weight = clampedW;
      weightSum += clampedW;
    }

    // Normalize weights to exactly 1.0 so blended seated pose never collapses toward bind pose
    const invSum = weightSum > 0.0001 ? 1 / weightSum : 1;
    for (let i = 0; i < count; i++) {
      const e = entries[i];
      e.weight *= invSum;
      e.action.setEffectiveWeight(e.weight);
    }
  }

  /**
   * Subtle, restrained human micro-movements using verified Rocketbox local axes:
   * - Local X = Yaw, Local Y = Roll, Local Z = Pitch (forward/back)
   * Post-multiplied cleanly after mixer.update() so zero bone error ever accumulates.
   */
  private applyMicroMovements(
    dt: number,
    elapsedTime: number,
    intent: CharacterBehaviorIntent,
    lodBand: CharacterLodBand
  ): void {
    const t = elapsedTime + this.phaseOffset;

    // Organic non-sinusoidal breathing (slightly longer relaxed exhale)
    const breathPhase = t * this.breathFreq * Math.PI * 2;
    const inhale =
      0.5 + 0.5 * Math.sin(breathPhase - 0.28 * Math.sin(breathPhase));
    const breathCentered = inhale - 0.5; // [-0.5 .. +0.5]

    // Gentle chest expansion pitch (local Z) ~±0.85°
    if (this.bones.spine2) {
      const chestPitch =
        breathCentered * 0.028 +
        (intent.amusementTarget > 0.2
          ? Math.sin(t * 7.2) * 0.012 * intent.amusementTarget
          : 0);
      _qDelta1.setFromAxisAngle(_axisZ, chestPitch);
      this.bones.spine2.quaternion.multiply(_qDelta1);
    }

    if (lodBand === 'distant') return;

    // Ultra-slow subtle posture weight shift (~±0.9° lateral roll + ±0.7° pitch)
    if (this.bones.spine) {
      const swayRoll =
        (Math.sin(t * this.swayFreqA * Math.PI * 2) * 0.65 +
          Math.sin(t * this.swayFreqB * Math.PI * 2 + 1.4) * 0.35) *
        0.016;
      const swayPitch =
        Math.sin(t * this.swayFreqA * Math.PI * 2 * 0.8 + 0.9) * 0.012;
      _qDelta1.setFromAxisAngle(_axisY, swayRoll);
      _qDelta2.setFromAxisAngle(_axisZ, swayPitch);
      this.bones.spine.quaternion.multiply(_qDelta1).multiply(_qDelta2);
    }

    // Subtle clavicle breathing lift (near characters only)
    if (lodBand === 'near') {
      const clavLift = breathCentered * 0.016;
      if (this.bones.lClavicle) {
        _qDelta1.setFromAxisAngle(_axisZ, clavLift);
        this.bones.lClavicle.quaternion.multiply(_qDelta1);
      }
      if (this.bones.rClavicle) {
        _qDelta1.setFromAxisAngle(_axisZ, clavLift);
        this.bones.rClavicle.quaternion.multiply(_qDelta1);
      }
    }

    // Smooth conversational nod damping
    this.currentNodPitch = THREE.MathUtils.damp(
      this.currentNodPitch,
      intent.nodAmount * 0.088,
      7.5,
      dt
    );
  }

  /**
   * Anatomical quaternion head & neck tracking toward the active conversational target
   * at the character's table (strictly clamped yaw ±32°, pitch -12.5°..+15°).
   */
  private applyHeadAndNeckTracking(
    dt: number,
    intent: CharacterBehaviorIntent
  ): void {
    const neck = this.bones.neck;
    const head = this.bones.head;
    if (!head && !neck) return;

    // Compute direction to gazeTargetWorld in character's chair-facing local frame
    // In Three.js right-handed space (+Y up, +Z forward), local +X (character LEFT) is (cos θ, 0, -sin θ)
    const seatRot = this.seat.rotationY;
    _localForward.set(Math.sin(seatRot), 0, Math.cos(seatRot));
    _localLeft.set(Math.cos(seatRot), 0, -Math.sin(seatRot));

    const headH = this.seat.occupant.ageGroup === 'child' ? 1.02 : 1.18;
    _headWorld.set(
      this.seat.position[0],
      this.seat.position[1] + headH,
      this.seat.position[2]
    );
    _dirWorld.subVectors(intent.gazeTargetWorld, _headWorld);

    const forwardDist = Math.max(0.25, _dirWorld.dot(_localForward));
    const leftDist = _dirWorld.dot(_localLeft);
    const upDist = _dirWorld.y;

    // Positive yaw around Rocketbox local +X (world +Y up) turns head LEFT toward +leftDist
    const rawYaw = Math.atan2(leftDist, forwardDist);
    const rawPitch = Math.atan2(-upDist, Math.hypot(forwardDist, leftDist));

    // Strict anatomical neck + head limits (prevents unnatural twisting)
    const targetYaw =
      THREE.MathUtils.clamp(rawYaw, -0.56, 0.56) * intent.gazeStrength;
    const targetPitch =
      THREE.MathUtils.clamp(rawPitch, -0.22, 0.25) * intent.gazeStrength;
    // Gentle empathetic head tilt when listening or smiling
    const targetRoll =
      intent.state === 'listening' || intent.state === 'nodding'
        ? Math.sign(targetYaw || 1) * 0.036
        : intent.state === 'amused'
          ? -0.042
          : 0;

    // Frame-rate-independent natural cervical damping (slightly faster turning toward speaker, slower relaxing)
    const yawLambda = intent.gazeStrength > 0.5 ? 3.4 : 2.1;
    this.currentGazeYaw = THREE.MathUtils.damp(
      this.currentGazeYaw,
      targetYaw,
      yawLambda,
      dt
    );
    this.currentGazePitch = THREE.MathUtils.damp(
      this.currentGazePitch,
      targetPitch,
      3.2,
      dt
    );
    this.currentGazeRoll = THREE.MathUtils.damp(
      this.currentGazeRoll,
      targetRoll,
      2.4,
      dt
    );

    const totalPitch = this.currentGazePitch + this.currentNodPitch;

    // Cervical distribution: 35% Neck + 65% Head (using verified Rocketbox local axes)
    if (neck) {
      _qDelta1.setFromAxisAngle(_axisX, this.currentGazeYaw * 0.35);
      _qDelta2.setFromAxisAngle(_axisZ, totalPitch * 0.35);
      _qDelta3.setFromAxisAngle(_axisY, this.currentGazeRoll * 0.3);
      neck.quaternion.multiply(_qDelta1).multiply(_qDelta2).multiply(_qDelta3);
    }
    if (head) {
      _qDelta1.setFromAxisAngle(_axisX, this.currentGazeYaw * 0.65);
      _qDelta2.setFromAxisAngle(_axisZ, totalPitch * 0.65);
      _qDelta3.setFromAxisAngle(_axisY, this.currentGazeRoll * 0.7);
      head.quaternion.multiply(_qDelta1).multiply(_qDelta2).multiply(_qDelta3);
    }
  }

  /**
   * Smooth 5-phase drinking arm kinematics + teleport-free teacup handoff for Hero Female (Table 01):
   * 1. Reach (0.00–0.22)  -> hand glides smoothly forward & down to cup handle
   * 2. Lift  (0.22–0.44)  -> cup attaches seamlessly to hand & rises level to lips
   * 3. Sip   (0.44–0.62)  -> gentle hold with subtle head tilt & lip sip
   * 4. Lower (0.62–0.84)  -> smooth arc back onto saucer coordinates
   * 5. Rest  (0.84–1.00)  -> cup releases cleanly onto saucer, arm returns to idle
   */
  private applyHeroDrinkingMotion(
    dt: number,
    intent: CharacterBehaviorIntent,
    handCupGroup?: THREE.Group | null
  ): void {
    const p = intent.drinkProgress;
    const active = p > 0.001 && p < 0.999;

    // Phase envelopes (all C1 smoothstep, zero abrupt transitions)
    let reachFactor = 0;
    let liftFactor = 0;
    let sipTilt = 0;

    if (active) {
      if (p < 0.22) {
        reachFactor = smoothstep01(p / 0.22);
      } else if (p < 0.44) {
        const u = smoothstep01((p - 0.22) / 0.22);
        reachFactor = 1 - u * 0.65;
        liftFactor = u;
      } else if (p < 0.62) {
        reachFactor = 0.35;
        liftFactor = 1.0;
        sipTilt = smoothstep01((p - 0.44) / 0.09) * (1 - smoothstep01((p - 0.55) / 0.07));
      } else if (p < 0.84) {
        const u = smoothstep01((p - 0.62) / 0.22);
        reachFactor = 0.35 + u * 0.65;
        liftFactor = 1 - u;
      } else {
        reachFactor = 1 - smoothstep01((p - 0.84) / 0.16);
      }
    }

    const targetArmW = active ? 1 : 0;
    this.currentDrinkArmWeight = THREE.MathUtils.damp(
      this.currentDrinkArmWeight,
      targetArmW,
      6.0,
      dt
    );

    const w = this.currentDrinkArmWeight;
    if (w > 0.004) {
      // Right arm additive quaternion adjustments (verified Rocketbox R-arm axes)
      if (this.bones.rUpperArm) {
        // Reach forward/inward toward saucer, then raise elbow gently during lift
        const upperZ = (reachFactor * 0.24 + liftFactor * 0.34) * w;
        const upperY = (reachFactor * 0.16 + liftFactor * 0.28) * w;
        const upperX = (-reachFactor * 0.12 + liftFactor * 0.14) * w;
        _qDelta1.setFromAxisAngle(_axisZ, upperZ);
        _qDelta2.setFromAxisAngle(_axisY, upperY);
        _qDelta3.setFromAxisAngle(_axisX, upperX);
        this.bones.rUpperArm.quaternion
          .multiply(_qDelta1)
          .multiply(_qDelta2)
          .multiply(_qDelta3);
      }
      if (this.bones.rForearm) {
        // Extend slightly on reach, flex smoothly to bring cup toward chin/lips on lift
        const elbowFlex = (reachFactor * 0.14 - liftFactor * 0.68) * w;
        _qDelta1.setFromAxisAngle(_axisZ, elbowFlex);
        this.bones.rForearm.quaternion.multiply(_qDelta1);
      }
      if (this.bones.rHand) {
        const wristLevel = (liftFactor * 0.26 - sipTilt * 0.12) * w;
        _qDelta1.setFromAxisAngle(_axisX, wristLevel);
        this.bones.rHand.quaternion.multiply(_qDelta1);
      }
      if (this.bones.head && sipTilt > 0.001) {
        // Subtle gentle head incline while sipping (never clips face)
        _qDelta1.setFromAxisAngle(_axisZ, -sipTilt * 0.07 * w);
        this.bones.head.quaternion.multiply(_qDelta1);
      }
    }

    // Update hand-held TeaStreet cup world transform smoothly with zero teleportation
    if (handCupGroup) {
      const showCup = intent.cupInHand;
      if (handCupGroup.visible !== showCup) {
        handCupGroup.visible = showCup;
      }
      if (showCup && this.bones.rHand) {
        this.rootObject.updateMatrixWorld(true);
        this.bones.rHand.getWorldPosition(_handWorldPos);
        this.bones.rHand.getWorldQuaternion(_handWorldQuat);

        // Smooth handoff blend over first 10% and last 10% of cup-in-hand window
        // so cup lifts cleanly off the exact saucer position and returns right onto it!
        const liftEdge = smoothstep01((p - 0.22) / 0.08);
        const dropEdge = 1 - smoothstep01((p - 0.76) / 0.08);
        const handFollow = Math.min(liftEdge, dropEdge);
        this.currentDrinkCupBlend = THREE.MathUtils.damp(
          this.currentDrinkCupBlend,
          handFollow,
          14,
          dt
        );

        _cupTargetPos
          .copy(_cupHandOffset)
          .applyQuaternion(_handWorldQuat)
          .add(_handWorldPos);

        // Lerp smoothly between exact saucer world pos and hand grip anchor
        handCupGroup.position.lerpVectors(
          _saucerWorldPos,
          _cupTargetPos,
          this.currentDrinkCupBlend
        );
        // Keep cup upright (hot tea stays level!) with gentle sip tilt only at lips
        handCupGroup.rotation.set(
          sipTilt * 0.18 * this.currentDrinkCupBlend,
          Math.PI * 0.48,
          0
        );
      } else {
        this.currentDrinkCupBlend = 0;
      }
    }
  }

  /**
   * Smooth damped ARKit 52-blendshape facial expression controller.
   * - Irregular natural blinking with occasional double-blinks (never synchronized)
   * - Smooth conversational mouth/jaw syllables ONLY when speaking/responding
   * - Gentle smiles, listening warmth, cheek squint, eyebrow lift & eye gaze leading
   * - Zero binary step functions or un-damped morph snaps!
   */
  private updateFacialExpressions(
    dt: number,
    elapsedTime: number,
    intent: CharacterBehaviorIntent,
    lodBand: CharacterLodBand
  ): void {
    const f = this.facial;
    const t = elapsedTime + this.phaseOffset;

    // 1. Irregular natural blinking state machine
    if (f.blinkPhase >= 0) {
      f.blinkPhase += dt / f.blinkDuration;
      if (f.blinkPhase >= 1) {
        f.blinkPhase = -1;
        f.blink = 0;
        if (f.doubleBlinkQueued) {
          f.doubleBlinkQueued = false;
          f.blinkTimer = 0.14 + this.nextRand() * 0.1;
        } else {
          // Irregular natural interval between 2.6s and 6.2s
          f.blinkTimer = 2.6 + this.nextRand() * 3.6;
        }
      } else {
        f.blink = evaluateHumanBlinkCurve(f.blinkPhase);
      }
    } else {
      f.blinkTimer -= dt;
      f.blink = 0;
      if (f.blinkTimer <= 0) {
        f.blinkPhase = 0;
        f.blinkDuration = 0.15 + this.nextRand() * 0.055;
        f.doubleBlinkQueued = this.nextRand() < 0.12;
      }
    }

    // 2. Compute smooth target facial weights from conversation intent
    const smileWave = 0.5 + 0.5 * Math.sin(t * 0.42);
    const targetSmile = THREE.MathUtils.clamp(
      intent.smileTarget + smileWave * 0.06,
      0,
      0.66
    );
    const targetCheek = targetSmile * 0.46 + intent.amusementTarget * 0.18;
    const targetEyeSquint = targetSmile * 0.24 + intent.amusementTarget * 0.22;

    let targetJaw = 0;
    let targetFunnel = 0;
    let targetPucker = 0;
    let targetStretch = 0;
    let targetBrowInner = 0;
    let targetBrowOuter = 0;

    if (intent.state === 'drinking' && intent.drinkProgress > 0.4 && intent.drinkProgress < 0.66) {
      // Gentle relaxed sip expression
      targetPucker = 0.24;
      targetJaw = 0.03;
      f.blink = Math.max(f.blink, 0.35);
    } else if (intent.talkActivity > 0.05) {
      // Continuous smooth syllable envelope (NO hard step gates!)
      const phraseEnv =
        0.5 +
        0.5 *
          Math.tanh((Math.sin(t * 0.92) + 0.35 * Math.sin(t * 2.15 + 0.7)) * 2.1);
      const syllable =
        0.5 +
        0.5 *
          Math.sin(t * 4.6 + Math.sin(t * 1.9) * 1.4);
      const talkAmt = intent.talkActivity * phraseEnv;

      targetJaw = talkAmt * (0.035 + syllable * 0.125);
      targetFunnel =
        talkAmt * Math.max(0, Math.sin(t * 3.1 + 1.1)) * 0.11;
      targetStretch =
        talkAmt * Math.max(0, Math.cos(t * 2.8 + 0.4)) * 0.09;
      targetBrowInner =
        talkAmt * (0.04 + Math.max(0, Math.sin(t * 1.05)) * 0.11);
      targetBrowOuter = targetBrowInner * 0.65;
    } else if (intent.state === 'listening' || intent.state === 'nodding') {
      targetBrowInner =
        0.04 + intent.nodAmount * 0.1 + Math.max(0, Math.sin(t * 0.65)) * 0.05;
      targetBrowOuter = targetBrowInner * 0.5;
    } else if (intent.state === 'amused') {
      targetJaw = 0.07 + Math.max(0, Math.sin(t * 5.2)) * 0.05;
      targetBrowOuter = 0.12;
    }

    const targetDimple = targetSmile * 0.35;

    // 3. Smooth exponential damping for every facial channel (frame-rate independent!)
    f.smile = THREE.MathUtils.damp(f.smile, targetSmile, 3.6, dt);
    f.cheekSquint = THREE.MathUtils.damp(f.cheekSquint, targetCheek, 3.8, dt);
    f.eyeSquint = THREE.MathUtils.damp(f.eyeSquint, targetEyeSquint, 4.0, dt);
    f.jawOpen = THREE.MathUtils.damp(f.jawOpen, targetJaw, 10.5, dt);
    f.mouthFunnel = THREE.MathUtils.damp(f.mouthFunnel, targetFunnel, 8.5, dt);
    f.mouthPucker = THREE.MathUtils.damp(f.mouthPucker, targetPucker, 5.5, dt);
    f.mouthDimple = THREE.MathUtils.damp(f.mouthDimple, targetDimple, 4.0, dt);
    f.mouthStretch = THREE.MathUtils.damp(f.mouthStretch, targetStretch, 8.0, dt);
    f.browInnerUp = THREE.MathUtils.damp(f.browInnerUp, targetBrowInner, 4.2, dt);
    f.browOuterUp = THREE.MathUtils.damp(f.browOuterUp, targetBrowOuter, 4.2, dt);

    // Subtle eye gaze leading head yaw/pitch (near characters only)
    if (lodBand === 'near') {
      const targetEyeYaw = THREE.MathUtils.clamp(
        this.currentGazeYaw * 0.42,
        -0.24,
        0.24
      );
      const targetEyePitch = THREE.MathUtils.clamp(
        this.currentGazePitch * 0.45,
        -0.18,
        0.18
      );
      f.eyeYaw = THREE.MathUtils.damp(f.eyeYaw, targetEyeYaw, 9.0, dt);
      f.eyePitch = THREE.MathUtils.damp(f.eyePitch, targetEyePitch, 9.0, dt);
    }

    // 4. Write damped weights directly to pre-indexed morphTargetInfluences (zero string lookups!)
    for (let i = 0; i < this.morphBindings.length; i++) {
      const b = this.morphBindings[i];
      const inf = b.influences;
      const m = b.idx;

      if (m.blinkL >= 0) inf[m.blinkL] = f.blink;
      if (m.blinkR >= 0) inf[m.blinkR] = f.blink;
      if (m.smileL >= 0) inf[m.smileL] = f.smile;
      if (m.smileR >= 0) inf[m.smileR] = f.smile;
      if (m.cheekSquintL >= 0) inf[m.cheekSquintL] = f.cheekSquint;
      if (m.cheekSquintR >= 0) inf[m.cheekSquintR] = f.cheekSquint;
      if (m.eyeSquintL >= 0) inf[m.eyeSquintL] = f.eyeSquint;
      if (m.eyeSquintR >= 0) inf[m.eyeSquintR] = f.eyeSquint;
      if (m.jawOpen >= 0) inf[m.jawOpen] = f.jawOpen;
      if (m.mouthFunnel >= 0) inf[m.mouthFunnel] = f.mouthFunnel;
      if (m.mouthPucker >= 0) inf[m.mouthPucker] = f.mouthPucker;
      if (m.mouthDimpleL >= 0) inf[m.mouthDimpleL] = f.mouthDimple;
      if (m.mouthDimpleR >= 0) inf[m.mouthDimpleR] = f.mouthDimple;
      if (m.mouthStretchL >= 0) inf[m.mouthStretchL] = f.mouthStretch;
      if (m.mouthStretchR >= 0) inf[m.mouthStretchR] = f.mouthStretch;
      if (m.browInnerUp >= 0) inf[m.browInnerUp] = f.browInnerUp;
      if (m.browOuterUpL >= 0) inf[m.browOuterUpL] = f.browOuterUp;
      if (m.browOuterUpR >= 0) inf[m.browOuterUpR] = f.browOuterUp;

      if (lodBand === 'near') {
        const lookLeft = Math.max(0, f.eyeYaw);
        const lookRight = Math.max(0, -f.eyeYaw);
        const lookDown = Math.max(0, f.eyePitch);
        const lookUp = Math.max(0, -f.eyePitch);

        if (m.eyeLookOutL >= 0) inf[m.eyeLookOutL] = lookLeft;
        if (m.eyeLookInR >= 0) inf[m.eyeLookInR] = lookLeft;
        if (m.eyeLookInL >= 0) inf[m.eyeLookInL] = lookRight;
        if (m.eyeLookOutR >= 0) inf[m.eyeLookOutR] = lookRight;
        if (m.eyeLookDownL >= 0) inf[m.eyeLookDownL] = lookDown;
        if (m.eyeLookDownR >= 0) inf[m.eyeLookDownR] = lookDown;
        if (m.eyeLookUpL >= 0) inf[m.eyeLookUpL] = lookUp;
        if (m.eyeLookUpR >= 0) inf[m.eyeLookUpR] = lookUp;
      }
    }
  }

  /** Formats active action weights concisely for dev-only telemetry HUD */
  public getActiveWeightsSummary(): string {
    const parts: string[] = [];
    for (let i = 0; i < this.uniqueActionEntries.length; i++) {
      const e = this.uniqueActionEntries[i];
      if (e.weight >= 0.05) {
        parts.push(`${e.key}:${Math.round(e.weight * 100)}%`);
      }
    }
    return parts.join(' ');
  }

  public dispose(): void {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.rootObject);
    this.actions.clear();
    this.uniqueActionEntries.length = 0;
  }
}
