export type Drivetrain = 'AWD' | 'RWD' | 'FWD';

export type CarId =
  | 'r34'
  | 'supra'
  | 's15'
  | 'rx7'
  | 'r33'
  | 'evo6'
  | 'sti'
  | 'ae86'
  | 'nsx'
  | 'z32';

export type UpgradeCategory =
  | 'turbo'
  | 'motor'
  | 'suspension'
  | 'weight'
  | 'tires'
  | 'gearbox';

export type DifficultyId = 'easy' | 'medium' | 'hard';

export type WheelStyle = 'stock' | 'te37' | 'bbs' | 'meister' | 'drag';
export type RideHeightLevel = 0 | 1 | 2; // 0: Original, 1: Rebaixado, 2: Socado
export type SpoilerStyle = 'none' | 'lip' | 'oem' | 'gt_wing';
export type DecalStyle = 'clean' | 'jdm_kanji' | 'racing_stripe' | 'drift_pro';

export interface CarCustomizations {
  paintColor: string;
  wheelStyle: WheelStyle;
  rideHeight: RideHeightLevel;
  spoiler: SpoilerStyle;
  decal: DecalStyle;
  carbonHood: boolean;
}

export type CarUpgrades = Record<UpgradeCategory, number>; // 0..4

export interface CarBaseSpec {
  id: CarId;
  name: string;
  shortName: string;
  engineCode: string;
  year: number;
  baseHp: number; // CV
  baseTorqueNm: number;
  baseWeightKg: number;
  drivetrain: Drivetrain;
  gearRatios: number[]; // 1st .. 5th or 6th
  finalDrive: number;
  wheelRadiusM: number;
  redlineRpm: number;
  peakTorqueRpm: number;
  peakPowerRpm: number;
  idleRpm: number;
  dragCdA: number;
  stockBoostBar: number; // 0 for NA, >0 for turbo
  stockColor: string;
  stockSpoiler: SpoilerStyle;
  description: string;
  // Pixel-art silhouette hints
  bodyStyle: 'coupe_box' | 'coupe_fastback' | 'coupe_wedge' | 'coupe_curvy' | 'sedan_evo' | 'sedan_sti' | 'hatch_86' | 'mid_exotic' | 'gt_z32';
}

export interface EffectiveCarStats {
  hp: number;
  torqueNm: number;
  weightKg: number;
  drivetrain: Drivetrain;
  gearRatios: number[];
  finalDrive: number;
  wheelRadiusM: number;
  redlineRpm: number;
  peakTorqueRpm: number;
  peakPowerRpm: number;
  idleRpm: number;
  dragCdA: number;
  maxBoostBar: number;
  gripMultiplier: number;
  suspensionStability: number;
  shiftDurationMs: number;
  estimatedTopSpeedKmh: number;
  powerToWeight: number; // CV per ton
}

export interface DifficultyConfig {
  id: DifficultyId;
  label: string;
  subtitle: string;
  location: string;
  minHp: number;
  requireOver200Hp?: boolean;
  minTotalUpgrades: number;
  requiredMinParts?: Partial<Record<UpgradeCategory, number>>;
  rewardWin: number;
  rewardParticipation: number;
  opponentHpRange: [number, number];
  opponentReactionMs: number;
  opponentShiftError: number;
  accentColor: string;
}

export interface DifficultyEligibility {
  allowed: boolean;
  reasons: string[];
}

export interface CarProgress {
  upgrades: CarUpgrades;
  customization: CarCustomizations;
  bestQuarterMileSec: number | null;
  bestTrapSpeedKmh: number | null;
  wins: number;
}

export interface SaveState {
  money: number;
  xp: number;
  selectedCarId: CarId;
  selectedDifficulty: DifficultyId;
  muted: boolean;
  tractionControl: boolean;
  cars: Record<CarId, CarProgress>;
  totalRaces: number;
  totalWins: number;
}

export interface RaceCarState {
  isPlayer: boolean;
  carId: CarId;
  stats: EffectiveCarStats;
  customization: CarCustomizations;
  upgrades: CarUpgrades;
  positionM: number;
  velocityMs: number;
  rpm: number;
  gear: number; // 0 = N, 1..N
  boostBar: number;
  wheelspinRatio: number; // 0 = full grip, >0 = slipping
  shiftTimerMs: number;
  shiftPenaltyFlashMs: number;
  shiftFeedback: 'none' | 'perfect' | 'early' | 'overrev' | 'moneyshift';
  backfireTimerMs: number;
  finished: boolean;
  finishTimeMs: number | null;
  trapSpeedKmh: number | null;
  zeroToHundredMs: number | null;
  reactionTimeMs: number | null;
  launchQuality: 'none' | 'perfect' | 'wheelspin' | 'bog';
  wheelAngleRad: number;
  pitchRad: number; // squat under acceleration, dive under braking
  laneOffset: number; // -1..1 lateral position within player's drag lane
}

export interface RaceInput {
  throttle: boolean;
  brake: boolean;
  handbrake: boolean;
  steer: -1 | 0 | 1;
  shiftUpPressed: boolean;
  shiftDownPressed: boolean;
  tractionControl: boolean;
}
