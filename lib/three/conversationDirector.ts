import * as THREE from 'three';
import {
  ALL_OCCUPIED_SEATS,
  CAFE_TABLES,
  type ResolvedSeatAnchor,
} from './seatingSystem';
import type { SeatedClipKey } from './clipSanitizer';

export type CharacterBehaviorState =
  | 'relaxed_idle'
  | 'listening'
  | 'speaking'
  | 'responding'
  | 'nodding'
  | 'amused'
  | 'looking_around'
  | 'drinking';

export type TableGroupArchetype = 'couple' | 'friends' | 'family';

export interface CharacterBehaviorIntent {
  seatId: string;
  tableId: string;
  state: CharacterBehaviorState;
  targetClip: SeatedClipKey;
  /** Suggested exponential cross-fade duration in seconds for current transition */
  blendDuration: number;
  /** World-space gaze point the character naturally looks toward */
  gazeTargetWorld: THREE.Vector3;
  /** Blend weight [0..1] controlling how strongly head tracks gazeTargetWorld */
  gazeStrength: number;
  /** Smooth bell-curved nod signal [0..1] during attentive nods */
  nodAmount: number;
  /** Target warm smile intensity [0..1] */
  smileTarget: number;
  /** Target conversational mouth/speech activity [0..1] */
  talkActivity: number;
  /** Target amusement / warm laugh cheek & brow lift [0..1] */
  amusementTarget: number;
  /** Smooth 0..1 progress through hero tea sipping sequence (0 when not drinking) */
  drinkProgress: number;
  /** True while hero cup should be held in hand rather than resting on saucer */
  cupInHand: boolean;
}

interface SeatRuntimeInfo {
  seatId: string;
  tableId: string;
  isChild: boolean;
  isHeroFemale: boolean;
  headWorldPos: THREE.Vector3;
  forwardWorld: THREE.Vector3;
  rightWorld: THREE.Vector3;
  /** Local-stable personality offsets so no two guests share identical timing */
  smileBias: number;
  nodTimer: number;
  nodDuration: number;
  nodCooldown: number;
  glanceTimer: number;
  glanceYawOffset: number;
  glancePitchOffset: number;
  drinkCooldown: number;
  drinkElapsed: number;
  drinkDuration: number;
  isDrinking: boolean;
  intent: CharacterBehaviorIntent;
}

type TableBeatMode = 'speaking_turn' | 'response_beat' | 'shared_amusement' | 'pause';

interface TableConversationGroup {
  tableId: string;
  archetype: TableGroupArchetype;
  centerWorld: THREE.Vector3;
  seats: SeatRuntimeInfo[];
  beatMode: TableBeatMode;
  beatElapsed: number;
  beatDuration: number;
  speakerIdx: number;
  previousSpeakerIdx: number;
  responderIdx: number;
  rngState: number;
  /** Current speaker's chosen gesture style during this turn */
  speakerUsesShrug: boolean;
  /** Smooth pause/emphasis sub-phase inside speaking turns */
  speakSubTimer: number;
  speakSubPaused: boolean;
}

export interface TableDebugSummary {
  tableId: string;
  archetype: TableGroupArchetype;
  beatMode: TableBeatMode;
  speakerId: string;
  speakerState: CharacterBehaviorState;
}

/** Deterministic fast Park-Miller PRNG (zero Math.random per-frame jitter) */
function nextRand(group: TableConversationGroup): number {
  group.rngState = (group.rngState * 16807) % 2147483647;
  return (group.rngState - 1) / 2147483646;
}

function randRange(
  group: TableConversationGroup,
  min: number,
  max: number
): number {
  return min + nextRand(group) * (max - min);
}

function resolveArchetype(tableId: string): TableGroupArchetype {
  if (
    tableId === 'table-couple-01' ||
    tableId === 'table-mid-06' ||
    tableId === 'table-patio-08'
  ) {
    return 'couple';
  }
  if (tableId === 'table-family-03') {
    return 'family';
  }
  return 'friends';
}

/**
 * Lightweight, allocation-free Café Conversation Director.
 *
 * Orchestrates realistic, independent social behavior across all 9 occupied tables:
 * - Only one primary speaker per table at a time (no simultaneous robotic talking)
 * - Other tablemates naturally listen, look toward the active speaker, and occasionally nod or smile
 * - Includes organic pauses between turns, brief ambient glances, shared amusement beats
 *   for friend groups, gentle exchanges for couples & families, and deliberate tea-sipping
 *   cycles on the hero couple table (`seat-couple-female`).
 */
class CafeConversationDirector {
  private groups: TableConversationGroup[] = [];
  private seatById = new Map<string, SeatRuntimeInfo>();
  private initialized = false;
  private lastUpdatedClock = -1;

  private ensureInitialized(): void {
    if (this.initialized) return;
    this.initialized = true;

    const seatsByTable = new Map<string, ResolvedSeatAnchor[]>();
    for (const seat of ALL_OCCUPIED_SEATS) {
      const list = seatsByTable.get(seat.tableId) ?? [];
      list.push(seat);
      seatsByTable.set(seat.tableId, list);
    }

    CAFE_TABLES.forEach((table, tableIndex) => {
      const anchors = seatsByTable.get(table.tableId);
      if (!anchors || anchors.length === 0) return;

      const archetype = resolveArchetype(table.tableId);
      const centerWorld = new THREE.Vector3(
        table.position[0],
        table.position[1] + 0.92,
        table.position[2]
      );

      const group: TableConversationGroup = {
        tableId: table.tableId,
        archetype,
        centerWorld,
        seats: [],
        beatMode: tableIndex % 3 === 1 ? 'pause' : 'speaking_turn',
        beatElapsed: 0,
        beatDuration: 3.5,
        speakerIdx: tableIndex % anchors.length,
        previousSpeakerIdx: -1,
        responderIdx: (tableIndex + 1) % anchors.length,
        rngState: 1337 + tableIndex * 7919,
        speakerUsesShrug: false,
        speakSubTimer: 2.2,
        speakSubPaused: false,
      };

      anchors.forEach((seat, seatIdx) => {
        const isChild = seat.occupant.ageGroup === 'child';
        const isHeroFemale = seat.seatId === 'seat-couple-female';
        const headHeight = isChild ? 1.02 : 1.18;
        const headWorldPos = new THREE.Vector3(
          seat.position[0],
          seat.position[1] + headHeight,
          seat.position[2]
        );
        const forwardWorld = new THREE.Vector3(
          Math.sin(seat.rotationY),
          0,
          Math.cos(seat.rotationY)
        ).normalize();
        const rightWorld = new THREE.Vector3(
          Math.cos(seat.rotationY),
          0,
          -Math.sin(seat.rotationY)
        ).normalize();

        const gazeTargetWorld = centerWorld.clone();

        const runtime: SeatRuntimeInfo = {
          seatId: seat.seatId,
          tableId: seat.tableId,
          isChild,
          isHeroFemale,
          headWorldPos,
          forwardWorld,
          rightWorld,
          smileBias: 0.16 + nextRand(group) * 0.16,
          nodTimer: -1,
          nodDuration: 0.85,
          nodCooldown: 1.8 + nextRand(group) * 3.6 + seatIdx * 0.65,
          glanceTimer: 3.5 + nextRand(group) * 5.0,
          glanceYawOffset: 0,
          glancePitchOffset: 0,
          // Hero female starts her first deliberate sip ~9s in so visitors see it cleanly
          drinkCooldown: isHeroFemale ? 8.5 : 9999,
          drinkElapsed: 0,
          drinkDuration: 6.8,
          isDrinking: false,
          intent: {
            seatId: seat.seatId,
            tableId: seat.tableId,
            state: 'relaxed_idle',
            targetClip: 'relaxed',
            blendDuration: 0.9,
            gazeTargetWorld,
            gazeStrength: 0.75,
            nodAmount: 0,
            smileTarget: 0.24,
            talkActivity: 0,
            amusementTarget: 0,
            drinkProgress: 0,
            cupInHand: false,
          },
        };

        group.seats.push(runtime);
        this.seatById.set(seat.seatId, runtime);
      });

      // Stagger initial beat durations & progress so no two tables transition together
      group.beatDuration =
        group.beatMode === 'pause'
          ? randRange(group, 1.5, 3.0)
          : randRange(group, 3.8, 6.6);
      group.beatElapsed = randRange(group, 0, group.beatDuration * 0.55);

      this.groups.push(group);
    });
  }

  /**
   * Advances all 9 independent table conversation state machines once per rendered frame.
   * Safe to call multiple times in the same frame — guarded by clock timestamp.
   */
  public update(dt: number, elapsedTime: number): void {
    this.ensureInitialized();
    if (dt <= 0) return;
    if (Math.abs(elapsedTime - this.lastUpdatedClock) < 0.0001) return;
    this.lastUpdatedClock = elapsedTime;

    for (let g = 0; g < this.groups.length; g++) {
      this.updateTableGroup(this.groups[g], dt);
    }
  }

  private pickNextSpeaker(group: TableConversationGroup): number {
    const count = group.seats.length;
    if (count <= 1) return 0;

    // Prefer switching to someone other than the current speaker
    const candidates: number[] = [];
    for (let i = 0; i < count; i++) {
      const seat = group.seats[i];
      if (seat.isDrinking) continue;
      if (i !== group.speakerIdx) {
        // Children speak slightly less often than parents in family group
        if (group.archetype === 'family' && seat.isChild && nextRand(group) < 0.45) {
          continue;
        }
        candidates.push(i);
      }
    }
    if (candidates.length === 0) {
      return (group.speakerIdx + 1) % count;
    }
    const idx = Math.floor(nextRand(group) * candidates.length);
    return candidates[Math.min(idx, candidates.length - 1)];
  }

  private advanceBeat(group: TableConversationGroup): void {
    group.beatElapsed = 0;
    const r = nextRand(group);

    if (group.beatMode === 'speaking_turn') {
      if (group.archetype === 'friends' && r < 0.28) {
        group.beatMode = 'shared_amusement';
        group.beatDuration = randRange(group, 1.4, 2.3);
      } else if (r < 0.62 && group.seats.length > 1) {
        group.beatMode = 'response_beat';
        group.responderIdx = this.pickNextSpeaker(group);
        group.beatDuration = randRange(group, 1.8, 3.1);
      } else {
        group.beatMode = 'pause';
        group.beatDuration =
          group.archetype === 'couple'
            ? randRange(group, 1.8, 3.4)
            : randRange(group, 1.3, 2.7);
      }
    } else if (group.beatMode === 'response_beat') {
      if (r < 0.55) {
        // Responder seamlessly becomes the next active speaker
        group.previousSpeakerIdx = group.speakerIdx;
        group.speakerIdx = group.responderIdx;
        group.beatMode = 'speaking_turn';
        group.beatDuration =
          group.archetype === 'couple'
            ? randRange(group, 3.4, 6.2)
            : randRange(group, 3.6, 6.8);
        group.speakerUsesShrug =
          group.archetype === 'friends' && nextRand(group) < 0.26;
      } else {
        group.beatMode = 'pause';
        group.beatDuration = randRange(group, 1.4, 2.9);
      }
    } else {
      // Coming out of `pause` or `shared_amusement` into a fresh speaking turn
      group.previousSpeakerIdx = group.speakerIdx;
      group.speakerIdx = this.pickNextSpeaker(group);
      group.beatMode = 'speaking_turn';
      group.beatDuration =
        group.archetype === 'couple'
          ? randRange(group, 3.6, 6.4)
          : group.archetype === 'family'
            ? randRange(group, 3.4, 6.0)
            : randRange(group, 3.8, 7.0);
      group.speakerUsesShrug =
        group.archetype === 'friends' && nextRand(group) < 0.24;
      group.speakSubTimer = randRange(group, 1.6, 3.0);
      group.speakSubPaused = false;
    }
  }

  private updateTableGroup(group: TableConversationGroup, dt: number): void {
    group.beatElapsed += dt;
    if (group.beatElapsed >= group.beatDuration) {
      this.advanceBeat(group);
    }

    // Natural breath pauses inside a speaking turn so the speaker doesn't talk nonstop
    if (group.beatMode === 'speaking_turn') {
      group.speakSubTimer -= dt;
      if (group.speakSubTimer <= 0) {
        group.speakSubPaused = !group.speakSubPaused;
        group.speakSubTimer = group.speakSubPaused
          ? randRange(group, 0.55, 1.15)
          : randRange(group, 1.7, 3.2);
      }
    } else {
      group.speakSubPaused = false;
    }

    const activeSpeakerIdx =
      group.beatMode === 'response_beat' ? group.responderIdx : group.speakerIdx;
    const activeSpeaker = group.seats[activeSpeakerIdx];
    const seatCount = group.seats.length;

    for (let i = 0; i < seatCount; i++) {
      const seat = group.seats[i];
      const intent = seat.intent;

      // 1. Hero Female deliberate multi-phase tea drinking cycle (only when not active speaker)
      if (seat.isHeroFemale) {
        if (seat.isDrinking) {
          seat.drinkElapsed += dt;
          const p = seat.drinkElapsed / seat.drinkDuration;
          if (p >= 1) {
            seat.isDrinking = false;
            seat.drinkElapsed = 0;
            seat.drinkCooldown = randRange(group, 16.5, 25.0);
            intent.drinkProgress = 0;
            intent.cupInHand = false;
          } else {
            intent.drinkProgress = p;
            intent.cupInHand = p >= 0.22 && p <= 0.84;
          }
        } else {
          seat.drinkCooldown -= dt;
          intent.drinkProgress = 0;
          intent.cupInHand = false;
          const isCurrentlyTalking =
            (group.beatMode === 'speaking_turn' && i === group.speakerIdx) ||
            (group.beatMode === 'response_beat' && i === group.responderIdx);
          if (seat.drinkCooldown <= 0 && !isCurrentlyTalking) {
            seat.isDrinking = true;
            seat.drinkElapsed = 0;
            seat.drinkDuration = randRange(group, 6.4, 7.4);
          }
        }
      }

      // 2. Independent subtle gaze wander offsets (updated infrequently, never per-frame jitter)
      seat.glanceTimer -= dt;
      if (seat.glanceTimer <= 0) {
        seat.glanceTimer = randRange(group, 3.4, 6.8);
        if (group.beatMode === 'pause' && nextRand(group) < 0.55) {
          // Gentle look at table food or nearby ambiance during quiet pauses
          seat.glanceYawOffset = randRange(group, -0.35, 0.35);
          seat.glancePitchOffset = randRange(group, -0.18, 0.06);
        } else {
          seat.glanceYawOffset = randRange(group, -0.07, 0.07);
          seat.glancePitchOffset = randRange(group, -0.04, 0.04);
        }
      }

      // 3. Independent organic listening nod timer (0.7–1.15s smooth bell curve)
      let nodAmount = 0;
      if (seat.nodTimer >= 0) {
        seat.nodTimer += dt;
        const u = seat.nodTimer / seat.nodDuration;
        if (u >= 1) {
          seat.nodTimer = -1;
          seat.nodCooldown = randRange(group, 2.8, 6.5);
        } else {
          // Gentle double-humped or single smooth nod curve
          const env = Math.sin(u * Math.PI);
          const doublePulse = 0.72 + 0.28 * Math.sin(u * Math.PI * 3);
          nodAmount = env * env * doublePulse;
        }
      } else {
        seat.nodCooldown -= dt;
      }

      // 4. Determine per-seat behavioral state, clip target, blend time & facial targets
      if (seat.isDrinking) {
        intent.state = 'drinking';
        intent.targetClip = 'relaxed';
        intent.blendDuration = 0.85;
        intent.nodAmount = 0;
        intent.smileTarget = seat.smileBias * 0.85;
        intent.talkActivity = 0;
        intent.amusementTarget = 0;
        // Look gently down toward cup during reach/lower, forward during sip
        const lookCup =
          intent.drinkProgress < 0.3 || intent.drinkProgress > 0.74 ? 1 : 0.25;
        intent.gazeTargetWorld
          .copy(group.centerWorld)
          .addScaledVector(seat.forwardWorld, 0.12);
        intent.gazeTargetWorld.y -= 0.22 * lookCup;
        intent.gazeStrength = 0.65;
        continue;
      }

      const isActiveSpeaker =
        (group.beatMode === 'speaking_turn' && i === group.speakerIdx) ||
        (group.beatMode === 'response_beat' && i === group.responderIdx);

      if (isActiveSpeaker) {
        const isResponding = group.beatMode === 'response_beat';
        intent.state = isResponding ? 'responding' : 'speaking';
        intent.targetClip =
          !isResponding && group.speakerUsesShrug
            ? 'shrug'
            : group.speakSubPaused
              ? 'relaxed'
              : 'talk';
        intent.blendDuration = isResponding ? 0.65 : 0.8;
        intent.nodAmount = nodAmount * 0.35;
        intent.smileTarget =
          seat.smileBias + (group.archetype === 'couple' ? 0.18 : 0.12);
        intent.talkActivity = group.speakSubPaused
          ? 0.08
          : isResponding
            ? 0.68
            : 0.92;
        intent.amusementTarget = 0.08;

        // Speaker looks toward a listener (cycles naturally across tablemates)
        const listenerIdx =
          seatCount > 1
            ? (i + 1 + (Math.floor(group.beatElapsed / 3.2) % (seatCount - 1))) %
              seatCount
            : i;
        const targetSeat = group.seats[listenerIdx];
        if (targetSeat && targetSeat !== seat) {
          intent.gazeTargetWorld.copy(targetSeat.headWorldPos);
        } else {
          intent.gazeTargetWorld.copy(group.centerWorld);
        }
        intent.gazeStrength = 0.82;
      } else if (group.beatMode === 'shared_amusement') {
        intent.state = 'amused';
        intent.targetClip = i === group.speakerIdx ? 'talk' : 'relaxed';
        intent.blendDuration = 0.55;
        intent.nodAmount = Math.max(nodAmount, 0.22);
        intent.smileTarget = Math.min(0.68, seat.smileBias + 0.42);
        intent.talkActivity = i === group.speakerIdx ? 0.25 : 0.1;
        intent.amusementTarget = 0.72;
        if (activeSpeaker && activeSpeaker !== seat) {
          intent.gazeTargetWorld.copy(activeSpeaker.headWorldPos);
        } else {
          intent.gazeTargetWorld.copy(group.centerWorld);
        }
        intent.gazeStrength = 0.78;
      } else if (group.beatMode === 'pause') {
        const lookingAround = Math.abs(seat.glanceYawOffset) > 0.14;
        intent.state = lookingAround ? 'looking_around' : 'relaxed_idle';
        intent.targetClip = lookingAround ? 'breathe' : 'relaxed';
        intent.blendDuration = 1.15;
        intent.nodAmount = nodAmount * 0.25;
        intent.smileTarget =
          seat.smileBias + (group.archetype === 'couple' ? 0.1 : 0.04);
        intent.talkActivity = 0;
        intent.amusementTarget = 0;

        // Relaxed glance near table food or gently across the table
        intent.gazeTargetWorld
          .copy(seat.headWorldPos)
          .addScaledVector(seat.forwardWorld, 1.35)
          .addScaledVector(seat.rightWorld, seat.glanceYawOffset * 1.4);
        intent.gazeTargetWorld.y += seat.glancePitchOffset * 0.9;
        intent.gazeStrength = lookingAround ? 0.62 : 0.32;
      } else {
        // Attentive listener during another seat's speaking_turn or response_beat
        if (seat.nodTimer < 0 && seat.nodCooldown <= 0 && !group.speakSubPaused) {
          seat.nodTimer = 0;
          seat.nodDuration = randRange(group, 0.72, 1.15);
        }
        intent.state = nodAmount > 0.15 ? 'nodding' : 'listening';
        intent.targetClip = seat.isChild ? 'look' : 'breathe';
        intent.blendDuration = nodAmount > 0.15 ? 0.55 : 0.95;
        intent.nodAmount = nodAmount;
        intent.smileTarget =
          seat.smileBias +
          (group.archetype === 'couple' ? 0.2 : 0.12) +
          nodAmount * 0.12;
        intent.talkActivity = 0;
        intent.amusementTarget = 0.06;

        if (activeSpeaker && activeSpeaker !== seat) {
          intent.gazeTargetWorld.copy(activeSpeaker.headWorldPos);
          intent.gazeTargetWorld.x += seat.glanceYawOffset * 0.22;
          intent.gazeTargetWorld.y += seat.glancePitchOffset * 0.16;
        } else {
          intent.gazeTargetWorld.copy(group.centerWorld);
        }
        intent.gazeStrength = 0.88;
      }
    }
  }

  public getIntent(seatId: string): CharacterBehaviorIntent | null {
    this.ensureInitialized();
    return this.seatById.get(seatId)?.intent ?? null;
  }

  public getDebugSummaries(): TableDebugSummary[] {
    this.ensureInitialized();
    return this.groups.map((g) => {
      const sp = g.seats[g.speakerIdx];
      return {
        tableId: g.tableId,
        archetype: g.archetype,
        beatMode: g.beatMode,
        speakerId: sp?.seatId ?? '-',
        speakerState: sp?.intent.state ?? 'relaxed_idle',
      };
    });
  }
}

export const conversationDirector = new CafeConversationDirector();
