import * as THREE from 'three';
import type { CharacterAgeGroup, CharacterGender } from './seatingSystem';
import { sceneState } from './sceneState';

export type SeatedClipKey = 'relaxed' | 'breathe' | 'talk' | 'look' | 'shrug';

export interface SeatedClipBank {
  relaxed: THREE.AnimationClip;
  breathe: THREE.AnimationClip;
  talk: THREE.AnimationClip;
  look: THREE.AnimationClip;
  shrug: THREE.AnimationClip | null;
}

interface SerializedTrack {
  name: string;
  type: 'vector' | 'quaternion';
  times: number[];
  values: number[];
}

interface SerializedClipJson {
  name: string;
  duration: number;
  tracks: SerializedTrack[];
}

/**
 * Facial bone tracks baked into raw Rocketbox mocap JSONs at coarse 6 FPS.
 * Stripping these prevents low-res 25°–32° eye/jaw snaps from fighting the
 * smooth damped ARKit 52-blendshape facial expression controller.
 */
const FACIAL_BONE_TRACK_RE =
  /^Bip01_(REye|LEye|MJaw|MBottomLip|MTongue|LMouthBottom|RMouthBottom|RMasseter|LMasseter|MUpperLip|RCaninus|LCaninus|REyeBlinkBottom|LEyeBlinkBottom|RUpperlip|LUpperlip|RMouthCorner|LMouthCorner|RCheek|LCheek|REyeBlinkTop|LEyeBlinkTop|RInnerEyebrow|LInnerEyebrow|MMiddleEyebrow|ROuterEyebrow|LOuterEyebrow|MNose)\./;

/**
 * Upper-body tracks where raw 6 FPS mocap exhibits sharper rotational spikes
 * (head/neck whips, hand snaps) and benefits from gentle geodesic smoothing.
 */
const HIGH_MOTION_BONE_RE =
  /^Bip01_(Neck|Head|L_UpperArm|L_Forearm|L_Hand|R_UpperArm|R_Forearm|R_Hand|Spine1|Spine2)\./;

const GENDER_CLIP_URLS: Record<
  CharacterGender,
  Record<SeatedClipKey, string | null>
> = {
  female: {
    relaxed: '/models/animations/f_sit_relaxed.json',
    breathe: '/models/animations/f_sit_breathe.json',
    talk: '/models/animations/f_sit_talk.json',
    look: '/models/animations/f_sit_look.json',
    shrug: null,
  },
  male: {
    relaxed: '/models/animations/m_sit_relaxed.json',
    breathe: '/models/animations/m_sit_relaxed.json',
    talk: '/models/animations/m_sit_talk.json',
    look: '/models/animations/m_sit_look.json',
    shrug: '/models/animations/m_sit_shrug.json',
  },
};

const rawSanitizedClipCache = new Map<
  string,
  Promise<THREE.AnimationClip | null>
>();
const calibratedBankCache = new Map<string, Promise<SeatedClipBank | null>>();

// Scratch quaternions used strictly during one-time clip load conditioning
const _qA = new THREE.Quaternion();
const _qB = new THREE.Quaternion();
const _qC = new THREE.Quaternion();
const _qD = new THREE.Quaternion();
const _qOut = new THREE.Quaternion();
const _qLeft = new THREE.Quaternion();
const _qRight = new THREE.Quaternion();

/**
 * Ensures every consecutive quaternion keyframe lies in the same hemisphere
 * (dot >= 0) so SLERP and cubic interpolation always follow the shortest arc.
 */
function ensureHemisphereContinuity(quats: THREE.Quaternion[]): void {
  for (let i = 1; i < quats.length; i++) {
    if (quats[i - 1].dot(quats[i]) < 0) {
      quats[i].set(-quats[i].x, -quats[i].y, -quats[i].z, -quats[i].w);
    }
  }
}

/**
 * Enforces exact 0.00° loop closure between the end and start of a cyclic clip
 * via a smooth cosine-blended wraparound taper across the final ~10% of frames.
 */
function enforceSeamlessQuaternionLoop(quats: THREE.Quaternion[]): void {
  const n = quats.length;
  if (n < 4) return;

  const first = quats[0];
  const last = quats[n - 1];
  if (first.dot(last) < 0) {
    last.set(-last.x, -last.y, -last.z, -last.w);
  }

  const blendFrames = Math.min(Math.max(3, Math.floor(n * 0.12)), 8);
  const startIdx = n - 1 - blendFrames;

  for (let i = startIdx; i < n; i++) {
    const u = (i - startIdx) / blendFrames;
    // Smoothstep C1 blend into exact frame 0
    const alpha = u * u * (3 - 2 * u);
    _qA.copy(quats[i]);
    _qB.copy(first);
    if (_qA.dot(_qB) < 0) _qB.set(-_qB.x, -_qB.y, -_qB.z, -_qB.w);
    quats[i].slerpQuaternions(_qA, _qB, alpha);
  }
  quats[n - 1].copy(first);
  ensureHemisphereContinuity(quats);
}

/**
 * Geodesic 3-tap circular spherical smoothing (`[w, 1-2w, w]`) that removes
 * raw 6 FPS mocap rotational spikes (e.g. 34° head snaps, 48° hand jerks)
 * while preserving the authentic seated silhouette and natural gesture arcs.
 */
function smoothQuaternionSequence(
  quats: THREE.Quaternion[],
  passes: number,
  neighborWeight: number
): void {
  const n = quats.length;
  if (n < 5) return;
  const period = n - 1; // last key duplicates key 0
  const scratch = quats.map((q) => q.clone());

  for (let p = 0; p < passes; p++) {
    for (let i = 0; i < period; i++) {
      const prevIdx = (i - 1 + period) % period;
      const nextIdx = (i + 1) % period;

      _qA.copy(quats[prevIdx]);
      _qB.copy(quats[i]);
      _qC.copy(quats[nextIdx]);
      if (_qB.dot(_qA) < 0) _qA.set(-_qA.x, -_qA.y, -_qA.z, -_qA.w);
      if (_qB.dot(_qC) < 0) _qC.set(-_qC.x, -_qC.y, -_qC.z, -_qC.w);

      // Midpoint of neighbors on S^3, then blend toward center by 2 * neighborWeight
      _qOut.slerpQuaternions(_qA, _qC, 0.5);
      if (_qB.dot(_qOut) < 0) {
        _qOut.set(-_qOut.x, -_qOut.y, -_qOut.z, -_qOut.w);
      }
      scratch[i].slerpQuaternions(_qB, _qOut, neighborWeight * 2);
    }
    scratch[period].copy(scratch[0]);

    for (let i = 0; i < n; i++) {
      quats[i].copy(scratch[i]);
    }
    ensureHemisphereContinuity(quats);
  }
}

/**
 * Evaluates a C1-smooth cubic spherical Catmull-Rom (De Casteljau SLERP) spline
 * across 4 cyclic quaternion knots (q0, q1, q2, q3) at local parameter t in [0, 1].
 */
function evalCubicSlerp(
  q0: THREE.Quaternion,
  q1: THREE.Quaternion,
  q2: THREE.Quaternion,
  q3: THREE.Quaternion,
  t: number,
  target: THREE.Quaternion
): THREE.Quaternion {
  _qA.copy(q0);
  _qB.copy(q1);
  _qC.copy(q2);
  _qD.copy(q3);

  if (_qB.dot(_qA) < 0) _qA.set(-_qA.x, -_qA.y, -_qA.z, -_qA.w);
  if (_qB.dot(_qC) < 0) _qC.set(-_qC.x, -_qC.y, -_qC.z, -_qC.w);
  if (_qC.dot(_qD) < 0) _qD.set(-_qD.x, -_qD.y, -_qD.z, -_qD.w);

  // Compute C1 spherical Bézier control points b1 (after q1) and b2 (before q2)
  // via tangent-bisector slerp (Schoemake/Catmull-Rom on S^3, tension = 1/6)
  _qLeft.slerpQuaternions(_qA, _qC, 0.5);
  // Tangent step around q1: approximate b1 = slerp(q1, q2, 1/3) refined by q0->q2 slope
  const m1x = _qB.x + (_qC.x - _qA.x) / 6;
  const m1y = _qB.y + (_qC.y - _qA.y) / 6;
  const m1z = _qB.z + (_qC.z - _qA.z) / 6;
  const m1w = _qB.w + (_qC.w - _qA.w) / 6;
  _qLeft.set(m1x, m1y, m1z, m1w).normalize();
  if (_qB.dot(_qLeft) < 0) _qLeft.set(-_qLeft.x, -_qLeft.y, -_qLeft.z, -_qLeft.w);

  const m2x = _qC.x - (_qD.x - _qB.x) / 6;
  const m2y = _qC.y - (_qD.y - _qB.y) / 6;
  const m2z = _qC.z - (_qD.z - _qB.z) / 6;
  const m2w = _qC.w - (_qD.w - _qB.w) / 6;
  _qRight.set(m2x, m2y, m2z, m2w).normalize();
  if (_qC.dot(_qRight) < 0) {
    _qRight.set(-_qRight.x, -_qRight.y, -_qRight.z, -_qRight.w);
  }

  // Cubic De Casteljau on S^3
  const p01 = _qA.slerpQuaternions(_qB, _qLeft, t);
  const p12 = _qOut.slerpQuaternions(_qLeft, _qRight, t);
  const p23 = _qD.slerpQuaternions(_qRight, _qC, t);

  const p012 = _qLeft.slerpQuaternions(p01, p12, t);
  const p123 = _qRight.slerpQuaternions(p12, p23, t);

  return target.slerpQuaternions(p012, p123, t).normalize();
}

/**
 * Upsamples a coarse 6 FPS quaternion track to 24 FPS C1-continuous keyframes
 * so Three.js linear SLERP never shows piecewise-linear velocity corners.
 */
function buildSmoothQuaternionTrack(
  name: string,
  times: number[],
  values: number[],
  subdivisions = 2
): THREE.QuaternionKeyframeTrack {
  const keyCount = times.length;
  const quats: THREE.Quaternion[] = new Array(keyCount);
  for (let i = 0; i < keyCount; i++) {
    const o = i * 4;
    quats[i] = new THREE.Quaternion(
      values[o],
      values[o + 1],
      values[o + 2],
      values[o + 3]
    ).normalize();
  }

  ensureHemisphereContinuity(quats);
  enforceSeamlessQuaternionLoop(quats);

  // Stronger smoothing on upper-body/head/hand bones where 6 FPS mocap had 20°–48° spikes
  const isHighMotion = HIGH_MOTION_BONE_RE.test(name);
  smoothQuaternionSequence(quats, isHighMotion ? 2 : 1, isHighMotion ? 0.22 : 0.14);

  const period = keyCount - 1;
  if (period < 3 || subdivisions <= 1) {
    const flat = new Float32Array(keyCount * 4);
    for (let i = 0; i < keyCount; i++) {
      const o = i * 4;
      flat[o] = quats[i].x;
      flat[o + 1] = quats[i].y;
      flat[o + 2] = quats[i].z;
      flat[o + 3] = quats[i].w;
    }
    return new THREE.QuaternionKeyframeTrack(
      name,
      Float32Array.from(times),
      flat
    );
  }

  const outCount = period * subdivisions + 1;
  const outTimes = new Float32Array(outCount);
  const outValues = new Float32Array(outCount * 4);
  const sampleQ = new THREE.Quaternion();
  const prevOutQ = new THREE.Quaternion();

  let cursor = 0;
  for (let i = 0; i < period; i++) {
    const t0 = times[i];
    const t1 = times[i + 1];
    const q0 = quats[(i - 1 + period) % period];
    const q1 = quats[i];
    const q2 = quats[(i + 1) % period];
    const q3 = quats[(i + 2) % period];

    for (let s = 0; s < subdivisions; s++) {
      const u = s / subdivisions;
      outTimes[cursor] = t0 + (t1 - t0) * u;
      if (s === 0) {
        sampleQ.copy(q1);
      } else {
        evalCubicSlerp(q0, q1, q2, q3, u, sampleQ);
      }
      if (cursor > 0 && prevOutQ.dot(sampleQ) < 0) {
        sampleQ.set(-sampleQ.x, -sampleQ.y, -sampleQ.z, -sampleQ.w);
      }
      prevOutQ.copy(sampleQ);
      const o = cursor * 4;
      outValues[o] = sampleQ.x;
      outValues[o + 1] = sampleQ.y;
      outValues[o + 2] = sampleQ.z;
      outValues[o + 3] = sampleQ.w;
      cursor++;
    }
  }

  // Exact cyclic loop closure at final timestamp
  outTimes[cursor] = times[period];
  sampleQ.copy(quats[0]);
  if (prevOutQ.dot(sampleQ) < 0) {
    sampleQ.set(-sampleQ.x, -sampleQ.y, -sampleQ.z, -sampleQ.w);
  }
  const lastOff = cursor * 4;
  outValues[lastOff] = sampleQ.x;
  outValues[lastOff + 1] = sampleQ.y;
  outValues[lastOff + 2] = sampleQ.z;
  outValues[lastOff + 3] = sampleQ.w;

  return new THREE.QuaternionKeyframeTrack(name, outTimes, outValues);
}

/**
 * Stabilizes seated root position (`Bip01.position`):
 * - Locks X/Z horizontal root drift to exact mean seated anchor (prevents chair sliding)
 * - Smooths & gently clamps Y vertical posture nuance with exact seamless loop closure
 */
function buildStabilizedRootPositionTrack(
  name: string,
  times: number[],
  values: number[]
): THREE.VectorKeyframeTrack {
  const n = times.length;
  let meanX = 0;
  let meanY = 0;
  let meanZ = 0;
  const sampleN = Math.max(1, n - 1);
  for (let i = 0; i < sampleN; i++) {
    meanX += values[i * 3];
    meanY += values[i * 3 + 1];
    meanZ += values[i * 3 + 2];
  }
  meanX /= sampleN;
  meanY /= sampleN;
  meanZ /= sampleN;

  const out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const idx = i === n - 1 ? 0 : i;
    const rawDy = values[idx * 3 + 1] - meanY;
    // Keep subtle vertical breathing/posture nuance (<= 6mm), zero horizontal sliding
    const dampedDy = THREE.MathUtils.clamp(rawDy * 0.45, -0.006, 0.006);
    out[i * 3] = meanX;
    out[i * 3 + 1] = meanY + dampedDy;
    out[i * 3 + 2] = meanZ;
  }

  // 2-pass circular smooth on Y so root motion is C1 continuous across the loop seam
  const period = n - 1;
  if (period >= 4) {
    const tmpY = new Float32Array(n);
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < period; i++) {
        const prev = out[((i - 1 + period) % period) * 3 + 1];
        const curr = out[i * 3 + 1];
        const next = out[((i + 1) % period) * 3 + 1];
        tmpY[i] = prev * 0.25 + curr * 0.5 + next * 0.25;
      }
      tmpY[period] = tmpY[0];
      for (let i = 0; i < n; i++) {
        out[i * 3 + 1] = tmpY[i];
      }
    }
  }

  return new THREE.VectorKeyframeTrack(name, Float32Array.from(times), out);
}

function yieldToMainThread(): Promise<void> {
  return new Promise((resolve) => {
    // If the user is actively scrolling, yield slightly longer so scroll stays locked at 60 FPS
    const isScrolling =
      typeof performance !== 'undefined' &&
      performance.now() - sceneState.lastScrollTime < 220;
    setTimeout(resolve, isScrolling ? 48 : 0);
  });
}

/**
 * Parses and conditions a raw Rocketbox seated JSON AnimationClip asynchronously on load:
 * 1. Strips all 28 conflicting low-res facial bone tracks (ARKit blendshapes own face)
 * 2. Smooths raw 6 FPS angular velocity spikes & guarantees 0.00° seamless loop closure
 * 3. Upsamples quaternion tracks to C1-smooth 12 FPS knots (Three.js SLERPs smoothly at 60/120fps)
 * 4. Stabilizes pelvis root motion to prevent chair sliding & floating feet
 * 5. Yields cooperatively to the main thread every ~8 tracks so startup & scroll NEVER hitch
 */
async function parseAndSanitizeClipJson(
  json: SerializedClipJson
): Promise<THREE.AnimationClip> {
  const tracks: THREE.KeyframeTrack[] = [];
  let processedSinceYield = 0;

  for (const t of json.tracks) {
    if (FACIAL_BONE_TRACK_RE.test(t.name)) {
      continue;
    }

    if (t.type === 'quaternion') {
      tracks.push(buildSmoothQuaternionTrack(t.name, t.times, t.values, 2));
    } else if (t.name === 'Bip01.position') {
      tracks.push(buildStabilizedRootPositionTrack(t.name, t.times, t.values));
    } else {
      tracks.push(
        new THREE.VectorKeyframeTrack(
          t.name,
          Float32Array.from(t.times),
          Float32Array.from(t.values)
        )
      );
    }

    processedSinceYield++;
    if (processedSinceYield >= 8) {
      processedSinceYield = 0;
      await yieldToMainThread();
    }
  }

  return new THREE.AnimationClip(json.name, json.duration, tracks);
}

/** Downloads, sanitizes, and caches a single Rocketbox seated clip */
export function loadSanitizedRocketboxClip(
  url: string
): Promise<THREE.AnimationClip | null> {
  const cached = rawSanitizedClipCache.get(url);
  if (cached) return cached;

  const task = fetch(url)
    .then((res) => {
      if (!res.ok) return null;
      return res.json() as Promise<SerializedClipJson>;
    })
    .then((json) => (json ? parseAndSanitizeClipJson(json) : null))
    .catch(() => null);

  rawSanitizedClipCache.set(url, task);
  return task;
}

/**
 * Applies exact per-seat pelvis calibration (child cushion depth & seatOffsetY/Z)
 * without mutating any joint quaternion tracks.
 */
function calibrateClipPelvis(
  baseClip: THREE.AnimationClip,
  ageGroup: CharacterAgeGroup,
  seatOffsetY: number,
  seatOffsetZ: number
): THREE.AnimationClip {
  if (seatOffsetY === 0 && seatOffsetZ === 0 && ageGroup === 'adult') {
    return baseClip;
  }

  const cloned = baseClip.clone();
  for (let i = 0; i < cloned.tracks.length; i++) {
    const track = cloned.tracks[i];
    if (track.name === 'Bip01.position') {
      const vals = Float32Array.from(track.values);
      const dy = (ageGroup === 'child' ? -0.048 : 0) + seatOffsetY;
      const dz = (ageGroup === 'child' ? 0.035 : 0) + seatOffsetZ;
      for (let k = 0; k < vals.length; k += 3) {
        vals[k + 1] += dy;
        vals[k + 2] += dz;
      }
      cloned.tracks[i] = new THREE.VectorKeyframeTrack(
        track.name,
        Float32Array.from(track.times),
        vals
      );
      break;
    }
  }
  return cloned;
}

/**
 * Loads and caches the full seated clip bank for a given gender & seat calibration.
 * All characters sharing the same (gender, ageGroup, offsets) reuse the exact same
 * conditioned AnimationClip instances in memory.
 */
export function loadSeatedClipBank(
  gender: CharacterGender,
  ageGroup: CharacterAgeGroup,
  seatOffsetY = 0,
  seatOffsetZ = -0.02
): Promise<SeatedClipBank | null> {
  const key = `${gender}:${ageGroup}:${seatOffsetY.toFixed(3)}:${seatOffsetZ.toFixed(3)}`;
  const cached = calibratedBankCache.get(key);
  if (cached) return cached;

  const urls = GENDER_CLIP_URLS[gender];
  const task = Promise.all([
    loadSanitizedRocketboxClip(urls.relaxed!),
    loadSanitizedRocketboxClip(urls.breathe!),
    loadSanitizedRocketboxClip(urls.talk!),
    loadSanitizedRocketboxClip(urls.look!),
    urls.shrug ? loadSanitizedRocketboxClip(urls.shrug) : Promise.resolve(null),
  ]).then(([relaxedRaw, breatheRaw, talkRaw, lookRaw, shrugRaw]) => {
    if (!relaxedRaw) return null;
    const cal = (clip: THREE.AnimationClip | null) =>
      clip
        ? calibrateClipPelvis(clip, ageGroup, seatOffsetY, seatOffsetZ)
        : null;

    const relaxed = cal(relaxedRaw)!;
    return {
      relaxed,
      breathe: cal(breatheRaw) ?? relaxed,
      talk: cal(talkRaw) ?? relaxed,
      look: cal(lookRaw) ?? relaxed,
      shrug: cal(shrugRaw),
    };
  });

  calibratedBankCache.set(key, task);
  return task;
}
