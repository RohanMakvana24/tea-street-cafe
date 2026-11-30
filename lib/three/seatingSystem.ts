export type CharacterTier = 'hero' | 'lod';

export type CharacterGender = 'female' | 'male';

export type CharacterClipRole =
  | 'seated_relaxed'
  | 'seated_talk'
  | 'seated_listen'
  | 'seated_breathe'
  | 'seated_shrug';

export type CharacterAgeGroup = 'adult' | 'child';

export type TableFoodPreset =
  | 'couple'
  | 'boys_group'
  | 'family'
  | 'girls_group'
  | 'ambient_tea'
  | 'ambient_snacks'
  | 'closing_tea';

export interface SeatOccupantConfig {
  id: string;
  label: string;
  tier: CharacterTier;
  gender: CharacterGender;
  ageGroup: CharacterAgeGroup;
  /** Local MIT-licensed Rocketbox GLB path inside `/public/models/characters/` */
  modelPath: string;
  /** Uniform scale multiplier tuned to natural chair/table proportions */
  scale: number;
  /** Native motion-captured Rocketbox `sit_table` animation clip role */
  primaryClip: CharacterClipRole;
  /** Deterministic phase offset in seconds so characters never sync */
  timeOffset: number;
  /** Subtle per-character playback speed multiplier (0.88 - 1.12) */
  playbackSpeed: number;
  /** Optional fine pelvis Z shift in meters relative to chair center (default -0.02) */
  seatOffsetZ?: number;
  /** Optional fine pelvis Y shift in meters relative to native clip height (default 0) */
  seatOffsetY?: number;
  /** Keep visible on mobile screens for balanced crowd density */
  includeOnMobile: boolean;
}

export interface ChairSeatConfig {
  seatId: string;
  /** Chair position in parent table local coordinates [x, 0, z] */
  localPos: [number, number, number];
  /** Chair facing yaw in parent table local coordinates (radians) */
  localRotY: number;
  /** Woven rattan chair seat cushion top height in meters */
  seatHeight: number;
  /** Seated character assigned to this chair, or null for realistic empty chair */
  occupant: SeatOccupantConfig | null;
}

export interface CafeTableDefinition {
  tableId: string;
  label: string;
  variant: 'hero_round' | 'square_bistro';
  foodPreset: TableFoodPreset;
  position: [number, number, number];
  rotationY: number;
  chairs: ChairSeatConfig[];
}

export interface ResolvedSeatAnchor {
  seatId: string;
  tableId: string;
  tableLabel: string;
  /** Exact world-space chair origin [x, floorY, z] */
  position: [number, number, number];
  /** Exact world-space facing yaw in radians */
  rotationY: number;
  /** Chair seat top surface height above floorY */
  seatHeight: number;
  occupant: SeatOccupantConfig;
}

/**
 * Single Source of Truth for TeaStreet outdoor tables, chairs, food presets,
 * and 25 realistically seated 3D human customers across the entire café courtyard:
 *
 * - Table 01 (Review 01): Young Couple (2) — Hero Round Walnut Table, tea, Gathiya & Jalebi
 * - Table 02 (Review 02): Boys Group (4 young adult males) — Burgers, Pizza, Fries & Cold Coffee
 * - Table 03 (Review 03): Family of 4 (Father, Mother, Boy, Girl) — Gujarati snacks, Paratha, Lassi & Juice
 * - Table 04 (Review 04): Girls Group (4 young adult females) — Tea, Cold Coffee & snacks
 * - Table 05 (Rear-Center): Adult Friends (3 + 1 open chair) — visible right behind Hero Couple
 * - Table 06 (Mid-Right): Evening Couple (2 + 1 open chair) — visible along terrace
 * - Table 07 (Front-Right): Café Guests (2 + 1 open chair) — visible from entrance gates
 * - Table 08 (Left Gravel Patio Front): Café Couple (2 + 2 open chairs) — visible inside left entrance
 * - Table 09 (Left Gravel Patio Rear): Café Friends (2 + 1 open chair) — completes full café occupancy
 */
export const CAFE_TABLES: CafeTableDefinition[] = [
  // ============================================================================
  // TABLE 01 — YOUNG COUPLE (Review Stop 01 — Hero Foreground Round Walnut Table)
  // ============================================================================
  {
    tableId: 'table-couple-01',
    label: 'Couple Courtyard Table',
    variant: 'hero_round',
    foodPreset: 'couple',
    position: [3.95, 0.29, -13.95],
    rotationY: 0,
    chairs: [
      {
        seatId: 'seat-couple-female',
        localPos: [0, 0, 0.8],
        localRotY: Math.PI,
        seatHeight: 0.486,
        occupant: {
          id: 'hero-female-01',
          label: 'Foreground Female Customer',
          tier: 'hero',
          gender: 'female',
          ageGroup: 'adult',
          modelPath: '/models/characters/customer_female_hero.glb',
          scale: 1.0,
          primaryClip: 'seated_talk',
          timeOffset: 1.4,
          playbackSpeed: 0.94,
          seatOffsetZ: -0.02,
          includeOnMobile: true,
        },
      },
      {
        seatId: 'seat-couple-male',
        localPos: [0, 0, -0.8],
        localRotY: 0,
        seatHeight: 0.486,
        occupant: {
          id: 'hero-male-01',
          label: 'Foreground Male Customer',
          tier: 'hero',
          gender: 'male',
          ageGroup: 'adult',
          modelPath: '/models/characters/customer_male_hero.glb',
          scale: 1.0,
          primaryClip: 'seated_relaxed',
          timeOffset: 3.2,
          playbackSpeed: 0.98,
          seatOffsetZ: -0.02,
          includeOnMobile: true,
        },
      },
    ],
  },

  // ============================================================================
  // TABLE 02 — BOYS GROUP OF FOUR (Review Stop 02 — Burgers, Pizza, Fries & Cold Coffee)
  // ============================================================================
  {
    tableId: 'table-boys-02',
    label: 'Boys Group Terrace Table',
    variant: 'square_bistro',
    foodPreset: 'boys_group',
    position: [4.55, 0.29, -18.0],
    rotationY: 0.04,
    chairs: [
      {
        seatId: 'seat-boys-01',
        localPos: [-0.72, 0, 0.04],
        localRotY: Math.PI / 2 + 0.08,
        seatHeight: 0.486,
        occupant: {
          id: 'boys-friend-01',
          label: 'Boys Group Friend 01',
          tier: 'lod',
          gender: 'male',
          ageGroup: 'adult',
          modelPath: '/models/characters/customer_lod_02.glb',
          scale: 1.0,
          primaryClip: 'seated_talk',
          timeOffset: 0.9,
          playbackSpeed: 0.98,
          seatOffsetZ: -0.02,
          includeOnMobile: true,
        },
      },
      {
        seatId: 'seat-boys-02',
        localPos: [0.72, 0, -0.04],
        localRotY: -Math.PI / 2 - 0.08,
        seatHeight: 0.486,
        occupant: {
          id: 'boys-friend-02',
          label: 'Boys Group Friend 02',
          tier: 'lod',
          gender: 'male',
          ageGroup: 'adult',
          modelPath: '/models/characters/customer_lod_04.glb',
          scale: 1.01,
          primaryClip: 'seated_shrug',
          timeOffset: 2.6,
          playbackSpeed: 0.93,
          seatOffsetZ: -0.02,
          includeOnMobile: true,
        },
      },
      {
        seatId: 'seat-boys-03',
        localPos: [0.04, 0, -0.72],
        localRotY: 0.06,
        seatHeight: 0.486,
        occupant: {
          id: 'boys-friend-03',
          label: 'Boys Group Friend 03',
          tier: 'lod',
          gender: 'male',
          ageGroup: 'adult',
          modelPath: '/models/characters/customer_lod_06.glb',
          scale: 0.99,
          primaryClip: 'seated_listen',
          timeOffset: 4.1,
          playbackSpeed: 1.04,
          seatOffsetZ: -0.02,
          includeOnMobile: true,
        },
      },
      {
        seatId: 'seat-boys-04',
        localPos: [-0.04, 0, 0.72],
        localRotY: Math.PI - 0.06,
        seatHeight: 0.486,
        occupant: {
          id: 'boys-friend-04',
          label: 'Boys Group Friend 04',
          tier: 'lod',
          gender: 'male',
          ageGroup: 'adult',
          modelPath: '/models/characters/customer_lod_08.glb',
          scale: 1.0,
          primaryClip: 'seated_relaxed',
          timeOffset: 6.3,
          playbackSpeed: 0.95,
          seatOffsetZ: -0.02,
          includeOnMobile: false,
        },
      },
    ],
  },

  // ============================================================================
  // TABLE 03 — FAMILY OF FOUR (Review Stop 03 — Father, Mother, Boy & Girl)
  // ============================================================================
  {
    tableId: 'table-family-03',
    label: 'Family Courtyard Table',
    variant: 'square_bistro',
    foodPreset: 'family',
    position: [4.45, 0.29, -27.1],
    rotationY: -0.05,
    chairs: [
      {
        seatId: 'seat-family-father',
        localPos: [-0.72, 0, 0.04],
        localRotY: Math.PI / 2 + 0.08,
        seatHeight: 0.486,
        occupant: {
          id: 'family-father',
          label: 'Family Father',
          tier: 'lod',
          gender: 'male',
          ageGroup: 'adult',
          modelPath: '/models/characters/customer_lod_10.glb',
          scale: 1.01,
          primaryClip: 'seated_talk',
          timeOffset: 1.8,
          playbackSpeed: 0.94,
          seatOffsetZ: -0.02,
          includeOnMobile: true,
        },
      },
      {
        seatId: 'seat-family-mother',
        localPos: [0.72, 0, -0.04],
        localRotY: -Math.PI / 2 - 0.08,
        seatHeight: 0.486,
        occupant: {
          id: 'family-mother',
          label: 'Family Mother',
          tier: 'lod',
          gender: 'female',
          ageGroup: 'adult',
          modelPath: '/models/characters/customer_lod_05.glb',
          scale: 0.99,
          primaryClip: 'seated_relaxed',
          timeOffset: 3.9,
          playbackSpeed: 1.02,
          seatOffsetZ: -0.02,
          includeOnMobile: true,
        },
      },
      {
        seatId: 'seat-family-boy',
        localPos: [0.04, 0, -0.7],
        localRotY: 0.06,
        seatHeight: 0.486,
        occupant: {
          id: 'family-boy',
          label: 'Family Son (Child)',
          tier: 'lod',
          gender: 'male',
          ageGroup: 'child',
          modelPath: '/models/characters/customer_child_boy.glb',
          scale: 1.0,
          primaryClip: 'seated_listen',
          timeOffset: 0.7,
          playbackSpeed: 1.08,
          includeOnMobile: true,
        },
      },
      {
        seatId: 'seat-family-girl',
        localPos: [-0.04, 0, 0.7],
        localRotY: Math.PI - 0.06,
        seatHeight: 0.486,
        occupant: {
          id: 'family-girl',
          label: 'Family Daughter (Child)',
          tier: 'lod',
          gender: 'female',
          ageGroup: 'child',
          modelPath: '/models/characters/customer_child_girl.glb',
          scale: 1.0,
          primaryClip: 'seated_breathe',
          timeOffset: 4.5,
          playbackSpeed: 1.06,
          includeOnMobile: true,
        },
      },
    ],
  },

  // ============================================================================
  // TABLE 04 — GIRLS GROUP OF FOUR (Review Stop 04 — Rear Courtyard)
  // ============================================================================
  {
    tableId: 'table-girls-04',
    label: 'Girls Group Courtyard Table',
    variant: 'square_bistro',
    foodPreset: 'girls_group',
    position: [-5.15, 0.297, -25.3],
    rotationY: 0.12,
    chairs: [
      {
        seatId: 'seat-girls-01',
        localPos: [-0.72, 0, 0.04],
        localRotY: Math.PI / 2 + 0.08,
        seatHeight: 0.486,
        occupant: {
          id: 'girls-friend-01',
          label: 'Girls Group Friend 01',
          tier: 'lod',
          gender: 'female',
          ageGroup: 'adult',
          modelPath: '/models/characters/customer_lod_01.glb',
          scale: 0.99,
          primaryClip: 'seated_talk',
          timeOffset: 1.6,
          playbackSpeed: 0.99,
          seatOffsetZ: -0.02,
          includeOnMobile: true,
        },
      },
      {
        seatId: 'seat-girls-02',
        localPos: [0.72, 0, -0.04],
        localRotY: -Math.PI / 2 - 0.08,
        seatHeight: 0.486,
        occupant: {
          id: 'girls-friend-02',
          label: 'Girls Group Friend 02',
          tier: 'lod',
          gender: 'female',
          ageGroup: 'adult',
          modelPath: '/models/characters/customer_lod_03.glb',
          scale: 0.98,
          primaryClip: 'seated_relaxed',
          timeOffset: 4.85,
          playbackSpeed: 1.04,
          seatOffsetZ: -0.02,
          includeOnMobile: true,
        },
      },
      {
        seatId: 'seat-girls-03',
        localPos: [0.04, 0, -0.72],
        localRotY: 0.08,
        seatHeight: 0.486,
        occupant: {
          id: 'girls-friend-03',
          label: 'Girls Group Friend 03',
          tier: 'lod',
          gender: 'female',
          ageGroup: 'adult',
          modelPath: '/models/characters/customer_lod_07.glb',
          scale: 1.0,
          primaryClip: 'seated_listen',
          timeOffset: 2.3,
          playbackSpeed: 0.95,
          seatOffsetZ: -0.02,
          includeOnMobile: true,
        },
      },
      {
        seatId: 'seat-girls-04',
        localPos: [-0.04, 0, 0.72],
        localRotY: Math.PI - 0.08,
        seatHeight: 0.486,
        occupant: {
          id: 'girls-friend-04',
          label: 'Girls Group Friend 04',
          tier: 'lod',
          gender: 'female',
          ageGroup: 'adult',
          modelPath: '/models/characters/customer_lod_09.glb',
          scale: 0.99,
          primaryClip: 'seated_breathe',
          timeOffset: 6.1,
          playbackSpeed: 0.92,
          seatOffsetZ: -0.02,
          includeOnMobile: false,
        },
      },
    ],
  },

  // ============================================================================
  // TABLE 05 — ADULT FRIENDS (Rear-Center Courtyard — 3 Guests + 1 Open Chair)
  // ============================================================================
  {
    tableId: 'table-rear-05',
    label: 'Rear Center Friends Table',
    variant: 'square_bistro',
    foodPreset: 'ambient_snacks',
    position: [4.6, 0.29, -31.6],
    rotationY: -0.08,
    chairs: [
      {
        seatId: 'seat-rear-01',
        localPos: [-0.71, 0, 0.05],
        localRotY: Math.PI / 2 + 0.1,
        seatHeight: 0.486,
        occupant: {
          id: 'rear-guest-01',
          label: 'Rear Center Guest 01',
          tier: 'lod',
          gender: 'female',
          ageGroup: 'adult',
          modelPath: '/models/characters/customer_lod_05.glb',
          scale: 0.99,
          primaryClip: 'seated_talk',
          timeOffset: 5.15,
          playbackSpeed: 1.01,
          seatOffsetZ: -0.02,
          includeOnMobile: false,
        },
      },
      {
        seatId: 'seat-rear-02',
        localPos: [0.71, 0, -0.05],
        localRotY: -Math.PI / 2 - 0.1,
        seatHeight: 0.486,
        occupant: {
          id: 'rear-guest-02',
          label: 'Rear Center Guest 02',
          tier: 'lod',
          gender: 'male',
          ageGroup: 'adult',
          modelPath: '/models/characters/customer_lod_06.glb',
          scale: 1.01,
          primaryClip: 'seated_listen',
          timeOffset: 2.8,
          playbackSpeed: 0.93,
          seatOffsetZ: -0.02,
          includeOnMobile: false,
        },
      },
      {
        seatId: 'seat-rear-03',
        localPos: [0.04, 0, -0.71],
        localRotY: 0.08,
        seatHeight: 0.486,
        occupant: {
          id: 'rear-guest-03',
          label: 'Rear Center Guest 03',
          tier: 'lod',
          gender: 'male',
          ageGroup: 'adult',
          modelPath: '/models/characters/customer_lod_02.glb',
          scale: 0.99,
          primaryClip: 'seated_relaxed',
          timeOffset: 7.4,
          playbackSpeed: 0.97,
          seatOffsetZ: -0.02,
          includeOnMobile: false,
        },
      },
      {
        seatId: 'seat-rear-empty',
        localPos: [-0.05, 0, 0.71],
        localRotY: Math.PI - 0.14,
        seatHeight: 0.486,
        occupant: null,
      },
    ],
  },

  // ============================================================================
  // TABLE 06 — ANOTHER COUPLE (Mid-Right Terrace — 2 Distinct Adults + 1 Open Chair)
  // ============================================================================
  {
    tableId: 'table-mid-06',
    label: 'Mid Terrace Couple Table',
    variant: 'square_bistro',
    foodPreset: 'ambient_tea',
    position: [4.85, 0.29, -9.2],
    rotationY: 0.08,
    chairs: [
      {
        seatId: 'seat-mid-01',
        localPos: [-0.71, 0, 0.05],
        localRotY: Math.PI / 2 + 0.1,
        seatHeight: 0.486,
        occupant: {
          id: 'mid-guest-01',
          label: 'Mid Terrace Couple Female',
          tier: 'lod',
          gender: 'female',
          ageGroup: 'adult',
          modelPath: '/models/characters/customer_lod_09.glb',
          scale: 1.0,
          primaryClip: 'seated_relaxed',
          timeOffset: 0.7,
          playbackSpeed: 0.97,
          seatOffsetZ: -0.02,
          includeOnMobile: false,
        },
      },
      {
        seatId: 'seat-mid-02',
        localPos: [0.71, 0, -0.05],
        localRotY: -Math.PI / 2 - 0.1,
        seatHeight: 0.486,
        occupant: {
          id: 'mid-guest-02',
          label: 'Mid Terrace Couple Male',
          tier: 'lod',
          gender: 'male',
          ageGroup: 'adult',
          modelPath: '/models/characters/customer_lod_04.glb',
          scale: 0.99,
          primaryClip: 'seated_talk',
          timeOffset: 6.9,
          playbackSpeed: 1.03,
          seatOffsetZ: -0.02,
          includeOnMobile: false,
        },
      },
      {
        seatId: 'seat-mid-empty',
        localPos: [0.04, 0, -0.71],
        localRotY: 0.1,
        seatHeight: 0.486,
        occupant: null,
      },
    ],
  },

  // ============================================================================
  // TABLE 07 — FRONT-RIGHT TERRACE (2 Guests + 1 Open Chair)
  // ============================================================================
  {
    tableId: 'table-front-07',
    label: 'Entry Terrace Table',
    variant: 'square_bistro',
    foodPreset: 'closing_tea',
    position: [4.85, 0.29, -4.6],
    rotationY: -0.08,
    chairs: [
      {
        seatId: 'seat-front-01',
        localPos: [-0.71, 0, 0.05],
        localRotY: Math.PI / 2 + 0.1,
        seatHeight: 0.486,
        occupant: {
          id: 'front-guest-01',
          label: 'Entry Terrace Guest 01',
          tier: 'lod',
          gender: 'female',
          ageGroup: 'adult',
          modelPath: '/models/characters/customer_lod_07.glb',
          scale: 0.99,
          primaryClip: 'seated_talk',
          timeOffset: 3.1,
          playbackSpeed: 1.02,
          seatOffsetZ: -0.02,
          includeOnMobile: false,
        },
      },
      {
        seatId: 'seat-front-02',
        localPos: [0.71, 0, -0.05],
        localRotY: -Math.PI / 2 - 0.1,
        seatHeight: 0.486,
        occupant: {
          id: 'front-guest-02',
          label: 'Entry Terrace Guest 02',
          tier: 'lod',
          gender: 'male',
          ageGroup: 'adult',
          modelPath: '/models/characters/customer_lod_10.glb',
          scale: 1.0,
          primaryClip: 'seated_listen',
          timeOffset: 4.8,
          playbackSpeed: 0.91,
          seatOffsetZ: -0.02,
          includeOnMobile: false,
        },
      },
      {
        seatId: 'seat-front-empty',
        localPos: [0.04, 0, -0.71],
        localRotY: 0.1,
        seatHeight: 0.486,
        occupant: null,
      },
    ],
  },

  // ============================================================================
  // TABLE 08 — LEFT FORECOURT GRAVEL PATIO FRONT (2 Guests + 2 Open Chairs)
  // ============================================================================
  {
    tableId: 'table-patio-08',
    label: 'Left Gravel Patio Table',
    variant: 'square_bistro',
    foodPreset: 'ambient_tea',
    position: [-4.85, 0.3, -2.75],
    rotationY: 0.14,
    chairs: [
      {
        seatId: 'seat-patio-01',
        localPos: [-0.71, 0, 0.05],
        localRotY: Math.PI / 2 + 0.12,
        seatHeight: 0.486,
        occupant: {
          id: 'patio-guest-01',
          label: 'Left Patio Guest 01',
          tier: 'lod',
          gender: 'female',
          ageGroup: 'adult',
          modelPath: '/models/characters/customer_lod_01.glb',
          scale: 0.98,
          primaryClip: 'seated_talk',
          timeOffset: 5.5,
          playbackSpeed: 1.04,
          seatOffsetZ: -0.02,
          includeOnMobile: false,
        },
      },
      {
        seatId: 'seat-patio-02',
        localPos: [0.71, 0, -0.04],
        localRotY: -Math.PI / 2 - 0.1,
        seatHeight: 0.486,
        occupant: {
          id: 'patio-guest-02',
          label: 'Left Patio Guest 02',
          tier: 'lod',
          gender: 'male',
          ageGroup: 'adult',
          modelPath: '/models/characters/customer_lod_08.glb',
          scale: 1.01,
          primaryClip: 'seated_relaxed',
          timeOffset: 1.15,
          playbackSpeed: 0.94,
          seatOffsetZ: -0.02,
          includeOnMobile: false,
        },
      },
      {
        seatId: 'seat-patio-empty-01',
        localPos: [0.05, 0, -0.71],
        localRotY: 0.1,
        seatHeight: 0.486,
        occupant: null,
      },
      {
        seatId: 'seat-patio-empty-02',
        localPos: [-0.06, 0, 0.71],
        localRotY: Math.PI - 0.14,
        seatHeight: 0.486,
        occupant: null,
      },
    ],
  },

  // ============================================================================
  // TABLE 09 — LEFT FORECOURT GRAVEL PATIO REAR (2 Guests + 1 Open Chair)
  // ============================================================================
  {
    tableId: 'table-patio-09',
    label: 'Left Gravel Patio Rear Table',
    variant: 'square_bistro',
    foodPreset: 'ambient_snacks',
    position: [-4.55, 0.3, -5.35],
    rotationY: -0.14,
    chairs: [
      {
        seatId: 'seat-patio-rear-01',
        localPos: [-0.71, 0, 0.05],
        localRotY: Math.PI / 2 + 0.12,
        seatHeight: 0.486,
        occupant: {
          id: 'patio-rear-guest-01',
          label: 'Left Patio Rear Guest 01',
          tier: 'lod',
          gender: 'female',
          ageGroup: 'adult',
          modelPath: '/models/characters/customer_lod_03.glb',
          scale: 0.99,
          primaryClip: 'seated_breathe',
          timeOffset: 2.1,
          playbackSpeed: 0.96,
          seatOffsetZ: -0.02,
          includeOnMobile: false,
        },
      },
      {
        seatId: 'seat-patio-rear-02',
        localPos: [0.71, 0, -0.05],
        localRotY: -Math.PI / 2 - 0.1,
        seatHeight: 0.486,
        occupant: {
          id: 'patio-rear-guest-02',
          label: 'Left Patio Rear Guest 02',
          tier: 'lod',
          gender: 'male',
          ageGroup: 'adult',
          modelPath: '/models/characters/customer_lod_02.glb',
          scale: 1.0,
          primaryClip: 'seated_shrug',
          timeOffset: 0.5,
          playbackSpeed: 0.92,
          seatOffsetZ: -0.02,
          includeOnMobile: false,
        },
      },
      {
        seatId: 'seat-patio-rear-empty',
        localPos: [0.04, 0, -0.71],
        localRotY: 0.1,
        seatHeight: 0.486,
        occupant: null,
      },
    ],
  },
  {
    tableId: 'table-rear-covered',
    label: 'Rear Covered Seating',
    variant: 'square_bistro',
    foodPreset: 'girls_group',
    position: [-5.15, 0.297, -30.05],
    rotationY: 0,
    chairs: [-1, 1].map((side) => ({
      seatId: 'seat-rear-covered-' + side,
      localPos: [side * 0.72, 0, 0],
      localRotY: -side * Math.PI / 2,
      seatHeight: 0.486,
      occupant: null,
    })),
  },
  {
    tableId: 'table-rear-terrace',
    label: 'Rear Courtyard Seating',
    variant: 'square_bistro',
    foodPreset: 'girls_group',
    position: [6.02, 0.29, -32.55],
    rotationY: Math.PI / 2,
    chairs: [-1, 1].map((side) => ({
      seatId: 'seat-rear-terrace-' + side,
      localPos: [side * 0.72, 0, 0],
      localRotY: -side * Math.PI / 2,
      seatHeight: 0.486,
      occupant: null,
    })),
  },
];

/** Compute exact world-space seat anchor coordinates for every occupied chair across all tables */
export function resolveOccupiedSeatAnchors(
  tables: CafeTableDefinition[]
): ResolvedSeatAnchor[] {
  const result: ResolvedSeatAnchor[] = [];
  for (const table of tables) {
    const cos = Math.cos(table.rotationY);
    const sin = Math.sin(table.rotationY);
    for (const chair of table.chairs) {
      if (!chair.occupant) continue;
      const [lx, , lz] = chair.localPos;
      const wx = table.position[0] + lx * cos + lz * sin;
      const wz = table.position[2] - lx * sin + lz * cos;
      result.push({
        seatId: chair.seatId,
        tableId: table.tableId,
        tableLabel: table.label,
        position: [wx, table.position[1], wz],
        rotationY: table.rotationY + chair.localRotY,
        seatHeight: chair.seatHeight,
        occupant: chair.occupant,
      });
    }
  }
  return result;
}

export const ALL_OCCUPIED_SEATS: ResolvedSeatAnchor[] =
  resolveOccupiedSeatAnchors(CAFE_TABLES);

export const REQUIRED_CHARACTER_ASSETS: string[] = Array.from(
  new Set(ALL_OCCUPIED_SEATS.map((seat) => seat.occupant.modelPath))
);
