import * as THREE from 'three';
import type {
  CharacterAgeGroup,
  CharacterClipRole,
  CharacterGender,
} from './seatingSystem';
import {
  loadSanitizedRocketboxClip,
  loadSeatedClipBank,
  type SeatedClipBank,
  type SeatedClipKey,
} from './clipSanitizer';

export type { SeatedClipBank, SeatedClipKey };
export { loadSanitizedRocketboxClip, loadSeatedClipBank };

export interface LoadedSeatedClips {
  primary: THREE.AnimationClip;
  secondary: THREE.AnimationClip | null;
  bank: SeatedClipBank;
}

/**
 * Loads the conditioned, seamlessly looped full seated clip bank for an occupant,
 * returning both the full multi-state clip bank and backwards-compatible primary/secondary references.
 */
export async function loadSeatedClipsForOccupant(
  gender: CharacterGender,
  role: CharacterClipRole,
  ageGroup: CharacterAgeGroup,
  seatOffsetY = 0,
  seatOffsetZ = -0.02
): Promise<LoadedSeatedClips | null> {
  const bank = await loadSeatedClipBank(
    gender,
    ageGroup,
    seatOffsetY,
    seatOffsetZ
  );
  if (!bank) return null;

  const primaryMap: Record<CharacterClipRole, THREE.AnimationClip> = {
    seated_relaxed: bank.relaxed,
    seated_breathe: bank.breathe,
    seated_talk: bank.talk,
    seated_listen: bank.look,
    seated_shrug: bank.shrug ?? bank.talk,
  };

  return {
    primary: primaryMap[role] ?? bank.relaxed,
    secondary: bank.relaxed,
    bank,
  };
}

/** Collects all SkinnedMeshes with ARKit facial morph targets on a cloned Rocketbox avatar */
export function collectMorphMeshes(root: THREE.Object3D): THREE.SkinnedMesh[] {
  const morphMeshes: THREE.SkinnedMesh[] = [];
  root.traverse((obj) => {
    const sm = obj as THREE.SkinnedMesh;
    if (
      sm.isSkinnedMesh &&
      sm.morphTargetDictionary &&
      sm.morphTargetInfluences
    ) {
      morphMeshes.push(sm);
    }
  });
  return morphMeshes;
}
