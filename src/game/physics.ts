import {CAR_MAP, DIFFICULTIES, QUARTER_MILE_M} from './cars';
import type {
  CarBaseSpec,
  CarCustomizations,
  CarId,
  CarUpgrades,
  DifficultyConfig,
  DifficultyEligibility,
  DifficultyId,
  EffectiveCarStats,
  RaceCarState,
  RaceInput,
} from './types';

const AIR_DENSITY = 1.225;
const GRAVITY = 9.81;

const TURBO_HP_MULT = [1.0, 1.18, 1.42, 1.75, 2.15];
const TURBO_TORQUE_MULT = [1.0, 1.16, 1.38, 1.66, 1.98];
const TURBO_ADD_BAR = [0, 0.4, 0.9, 1.5, 2.3];

const MOTOR_HP_MULT = [1.0, 1.14, 1.30, 1.54, 1.82];
const MOTOR_TORQUE_MULT = [1.0, 1.12, 1.26, 1.46, 1.68];
const MOTOR_REDLINE_ADD = [0, 250, 550, 900, 1300];

const WEIGHT_REDUCTION_KG = [0, 55, 115, 185, 260];
const TIRE_GRIP_MULT = [1.0, 1.18, 1.38, 1.62, 1.88];
const SUSPENSION_STABILITY_MULT = [1.0, 1.08, 1.16, 1.26, 1.38];
const SHIFT_TIME_MS = [250, 190, 140, 95, 55];

export function computeEffectiveCarStats(
  spec: CarBaseSpec,
  upgrades: CarUpgrades,
): EffectiveCarStats {
  const turboLvl = clampLevel(upgrades.turbo);
  const motorLvl = clampLevel(upgrades.motor);
  const suspLvl = clampLevel(upgrades.suspension);
  const weightLvl = clampLevel(upgrades.weight);
  const tiresLvl = clampLevel(upgrades.tires);
  const gearLvl = clampLevel(upgrades.gearbox);

  // Naturally aspirated cars (AE86, NSX) gain slightly higher proportional boost when adding turbo kit
  const naTurboBonus = spec.stockBoostBar === 0 && turboLvl > 0 ? 1.12 : 1.0;

  const hp = Math.round(
    spec.baseHp * TURBO_HP_MULT[turboLvl] * MOTOR_HP_MULT[motorLvl] * naTurboBonus,
  );
  const torqueNm = Math.round(
    spec.baseTorqueNm * TURBO_TORQUE_MULT[turboLvl] * MOTOR_TORQUE_MULT[motorLvl] * naTurboBonus,
  );

  const weightKg = Math.max(720, spec.baseWeightKg - WEIGHT_REDUCTION_KG[weightLvl]);
  const redlineRpm = spec.redlineRpm + MOTOR_REDLINE_ADD[motorLvl];
  const peakTorqueRpm = spec.peakTorqueRpm + Math.round(MOTOR_REDLINE_ADD[motorLvl] * 0.4);
  const peakPowerRpm = spec.peakPowerRpm + Math.round(MOTOR_REDLINE_ADD[motorLvl] * 0.75);

  // Gearbox upgrades optimize final drive slightly for quicker acceleration + faster shifts
  const finalDriveMult = gearLvl >= 3 ? 1.06 : gearLvl >= 2 ? 1.03 : 1.0;
  const gearRatios = [...spec.gearRatios];
  if (gearLvl >= 3 && gearRatios.length >= 5) {
    // Tall top gear slightly lengthened so higher HP reaches higher top speed
    gearRatios[gearRatios.length - 1] = Number(
      (gearRatios[gearRatios.length - 1] * 0.94).toFixed(3),
    );
  }

  const maxBoostBar = Number(
    ((spec.stockBoostBar > 0 ? spec.stockBoostBar : 0) + TURBO_ADD_BAR[turboLvl]).toFixed(2),
  );

  // Estimate theoretical drag-limited top speed in km/h
  const powerWatts = hp * 735.5;
  const aeroTopMs = Math.cbrt((powerWatts * 0.88) / (0.5 * AIR_DENSITY * spec.dragCdA));
  const topGearRatio = gearRatios[gearRatios.length - 1] * spec.finalDrive * finalDriveMult;
  const gearingTopMs =
    ((redlineRpm / topGearRatio) * (2 * Math.PI * spec.wheelRadiusM)) / 60;
  const estimatedTopSpeedKmh = Math.round(Math.min(aeroTopMs, gearingTopMs) * 3.6);

  return {
    hp,
    torqueNm,
    weightKg,
    drivetrain: spec.drivetrain,
    gearRatios,
    finalDrive: Number((spec.finalDrive * finalDriveMult).toFixed(3)),
    wheelRadiusM: spec.wheelRadiusM,
    redlineRpm,
    peakTorqueRpm,
    peakPowerRpm,
    idleRpm: spec.idleRpm,
    dragCdA: spec.dragCdA,
    maxBoostBar,
    gripMultiplier: TIRE_GRIP_MULT[tiresLvl],
    suspensionStability: SUSPENSION_STABILITY_MULT[suspLvl],
    shiftDurationMs: SHIFT_TIME_MS[gearLvl],
    estimatedTopSpeedKmh,
    powerToWeight: Math.round((hp / weightKg) * 1000),
  };
}

function clampLevel(val: number): number {
  return Math.max(0, Math.min(4, Math.floor(val || 0)));
}

export function getTotalUpgradeLevels(upgrades: CarUpgrades): number {
  return (
    clampLevel(upgrades.turbo) +
    clampLevel(upgrades.motor) +
    clampLevel(upgrades.suspension) +
    clampLevel(upgrades.weight) +
    clampLevel(upgrades.tires) +
    clampLevel(upgrades.gearbox)
  );
}

export function checkDifficultyEligibility(
  spec: CarBaseSpec,
  upgrades: CarUpgrades,
  difficultyId: DifficultyId,
): DifficultyEligibility {
  const diff = DIFFICULTIES.find((d) => d.id === difficultyId) ?? DIFFICULTIES[0];
  const stats = computeEffectiveCarStats(spec, upgrades);
  const totalUpgrades = getTotalUpgradeLevels(upgrades);
  const reasons: string[] = [];

  if (diff.requireOver200Hp) {
    if (stats.hp <= 200) {
      reasons.push(`Potência acima de 200 CV necessária (atual: ${stats.hp} CV).`);
    }
  } else if (stats.hp < diff.minHp) {
    reasons.push(`Mínimo de ${diff.minHp} CV necessário (atual: ${stats.hp} CV).`);
  }

  if (totalUpgrades < diff.minTotalUpgrades) {
    reasons.push(
      `Mínimo de ${diff.minTotalUpgrades} níveis de preparação na Oficina (atual: ${totalUpgrades}).`,
    );
  }

  if (diff.requiredMinParts) {
    const labels: Record<string, string> = {
      motor: 'Motor',
      turbo: 'Turbo',
      suspension: 'Suspensão',
      weight: 'Redução de Peso',
      tires: 'Rodas e Pneus',
      gearbox: 'Câmbio',
    };
    for (const [part, minLvl] of Object.entries(diff.requiredMinParts)) {
      const current = clampLevel(upgrades[part as keyof CarUpgrades]);
      if (minLvl !== undefined && current < minLvl) {
        reasons.push(`${labels[part]} Nível ${minLvl}+ obrigatório (atual: Nível ${current}).`);
      }
    }
  }

  return {
    allowed: reasons.length === 0,
    reasons,
  };
}

/**
 * Computes engine torque (Nm) at a given RPM, smoothly peaking at peakTorqueRpm
 * and carrying power through peakPowerRpm, cutting sharply at redline.
 */
export function evaluateEngineTorqueNm(stats: EffectiveCarStats, rpm: number): number {
  if (rpm >= stats.redlineRpm) {
    return 0; // Rev limiter fuel cut
  }
  const clampedRpm = Math.max(stats.idleRpm, rpm);
  const norm =
    clampedRpm <= stats.peakTorqueRpm
      ? 0.58 +
        0.42 *
          ((clampedRpm - stats.idleRpm) /
            Math.max(1, stats.peakTorqueRpm - stats.idleRpm))
      : 1.0 -
        0.24 *
          ((clampedRpm - stats.peakTorqueRpm) /
            Math.max(1, stats.redlineRpm - stats.peakTorqueRpm));

  return Math.max(stats.torqueNm * 0.4, stats.torqueNm * norm);
}

export function createRaceCarState(params: {
  isPlayer: boolean;
  carId: CarId;
  upgrades: CarUpgrades;
  customization: CarCustomizations;
}): RaceCarState {
  const spec = CAR_MAP[params.carId];
  const stats = computeEffectiveCarStats(spec, params.upgrades);
  return {
    isPlayer: params.isPlayer,
    carId: params.carId,
    stats,
    customization: params.customization,
    upgrades: params.upgrades,
    positionM: 0,
    velocityMs: 0,
    rpm: stats.idleRpm,
    gear: 1, // Ready in 1st gear at the starting tree with clutch held
    boostBar: 0,
    wheelspinRatio: 0,
    shiftTimerMs: 0,
    shiftPenaltyFlashMs: 0,
    shiftFeedback: 'none',
    backfireTimerMs: 0,
    finished: false,
    finishTimeMs: null,
    trapSpeedKmh: null,
    zeroToHundredMs: null,
    reactionTimeMs: null,
    launchQuality: 'none',
    wheelAngleRad: 0,
    pitchRad: 0,
    laneOffset: 0,
  };
}

/**
 * Generates an opponent car and upgrade level appropriate for the selected difficulty.
 */
export function buildOpponentForDifficulty(
  playerCarId: CarId,
  difficulty: DifficultyConfig,
  seed = 0.5,
): {carId: CarId; upgrades: CarUpgrades; customization: CarCustomizations} {
  const candidates = Object.values(CAR_MAP).filter((c) => c.id !== playerCarId);
  const idx = Math.floor(seed * candidates.length) % candidates.length;
  const spec = candidates[idx];

  let upgrades: CarUpgrades = {
    turbo: 0,
    motor: 0,
    suspension: 0,
    weight: 0,
    tires: 0,
    gearbox: 0,
  };

  if (difficulty.id === 'easy') {
    // Ensure opponent lands cleanly in 195..275 CV range
    upgrades =
      spec.baseHp < 200
        ? {turbo: 1, motor: 2, suspension: 0, weight: 0, tires: 1, gearbox: 0}
        : {turbo: 0, motor: 0, suspension: 0, weight: 0, tires: 0, gearbox: 0};
  } else if (difficulty.id === 'medium') {
    upgrades = {turbo: 1, motor: 2, suspension: 1, weight: 1, tires: 2, gearbox: 1};
  } else {
    upgrades = {turbo: 3, motor: 3, suspension: 3, weight: 3, tires: 3, gearbox: 3};
  }

  const paintPalette = ['#dc2626', '#10b981', '#eab308', '#6d28d9', '#06b6d4', '#f97316'];
  const customization: CarCustomizations = {
    paintColor: paintPalette[idx % paintPalette.length],
    wheelStyle: difficulty.id === 'hard' ? 'drag' : difficulty.id === 'medium' ? 'te37' : 'stock',
    rideHeight: difficulty.id === 'hard' ? 2 : difficulty.id === 'medium' ? 1 : 0,
    spoiler: difficulty.id === 'hard' ? 'gt_wing' : spec.stockSpoiler,
    decal: difficulty.id === 'hard' ? 'drift_pro' : difficulty.id === 'medium' ? 'jdm_kanji' : 'clean',
    carbonHood: difficulty.id === 'hard',
  };

  return {carId: spec.id, upgrades, customization};
}

/**
 * Steps a car during the 3-2-1 Christmas Tree staging countdown (car stays at 0m).
 * Allows revving the engine and building turbo boost on the line!
 */
export function stepStagingPhysics(
  car: RaceCarState,
  input: RaceInput,
  dt: number,
): void {
  const {stats} = car;
  const clampedDt = Math.min(dt, 0.05);

  if (input.shiftUpPressed && car.gear < stats.gearRatios.length) {
    car.gear = Math.max(1, car.gear + 1);
  }
  if (input.shiftDownPressed && car.gear > 0) {
    car.gear = car.gear - 1;
  }

  if (input.throttle) {
    const revSpeed = 12500;
    car.rpm = Math.min(stats.redlineRpm + 80, car.rpm + revSpeed * clampedDt);
    if (car.rpm >= stats.redlineRpm - 120) {
      // Bounce off two-step launch limiter
      car.rpm = stats.redlineRpm - 260 + Math.sin(performance.now() * 0.08) * 140;
      car.backfireTimerMs = Math.max(car.backfireTimerMs, 60);
    }
    const targetBoost = stats.maxBoostBar * 0.72 * (car.rpm / stats.redlineRpm);
    car.boostBar += (targetBoost - car.boostBar) * Math.min(1, clampedDt * 5);
  } else {
    car.rpm = Math.max(stats.idleRpm, car.rpm - 7200 * clampedDt);
    car.boostBar = Math.max(0, car.boostBar - clampedDt * 2.5);
  }

  car.backfireTimerMs = Math.max(0, car.backfireTimerMs - clampedDt * 1000);
}

/**
 * Evaluates launch quality at GO! based on RPM & drivetrain.
 */
export function triggerLaunch(car: RaceCarState): void {
  const {stats} = car;
  if (car.gear === 0) {
    car.gear = 1;
  }
  const rpmRatio = car.rpm / stats.redlineRpm;
  if (rpmRatio >= 0.56 && rpmRatio <= 0.86) {
    car.launchQuality = 'perfect';
    car.velocityMs = 2.8 + stats.gripMultiplier * 1.1;
  } else if (rpmRatio > 0.86) {
    if (stats.drivetrain === 'AWD' || stats.gripMultiplier >= 1.55) {
      car.launchQuality = 'perfect';
      car.velocityMs = 3.2 + stats.gripMultiplier * 1.1;
    } else {
      car.launchQuality = 'wheelspin';
      car.wheelspinRatio = 0.65;
      car.velocityMs = 1.6;
    }
  } else {
    car.launchQuality = 'bog';
    car.velocityMs = 0.6;
  }
}

/**
 * Steps live quarter-mile drag physics.
 */
export function stepRaceCarPhysics(
  car: RaceCarState,
  input: RaceInput,
  dt: number,
  raceElapsedMs: number,
): void {
  const clampedDt = Math.min(dt, 0.05);
  const {stats} = car;

  car.shiftPenaltyFlashMs = Math.max(0, car.shiftPenaltyFlashMs - clampedDt * 1000);
  car.backfireTimerMs = Math.max(0, car.backfireTimerMs - clampedDt * 1000);

  if (car.reactionTimeMs === null && input.throttle) {
    car.reactionTimeMs = Math.round(raceElapsedMs);
  }

  // Handle manual gear shifting
  if (input.shiftUpPressed && car.shiftTimerMs <= 0) {
    if (car.gear < stats.gearRatios.length) {
      const nextGear = car.gear + 1;
      const rpmNorm = car.rpm / stats.redlineRpm;
      if (car.gear >= 1) {
        if (rpmNorm >= 0.83 && rpmNorm <= 0.995) {
          car.shiftFeedback = 'perfect';
          car.shiftPenaltyFlashMs = 650;
          if (stats.maxBoostBar > 0.5) {
            car.backfireTimerMs = 120;
          }
        } else if (rpmNorm < 0.52) {
          car.shiftFeedback = 'early';
          car.shiftPenaltyFlashMs = 750;
        } else {
          car.shiftFeedback = 'none';
        }
      }
      car.gear = nextGear;
      car.shiftTimerMs = stats.shiftDurationMs;
    }
  } else if (input.shiftDownPressed && car.shiftTimerMs <= 0) {
    if (car.gear > 1) {
      const prevGear = car.gear - 1;
      const prevRatio = stats.gearRatios[prevGear - 1] * stats.finalDrive;
      const wheelOmega = car.velocityMs / stats.wheelRadiusM;
      const projectedRpm = (wheelOmega * prevRatio * 60) / (2 * Math.PI);
      car.gear = prevGear;
      car.shiftTimerMs = stats.shiftDurationMs;
      if (projectedRpm > stats.redlineRpm * 1.04) {
        // Money shift / engine over-rev shock!
        car.shiftFeedback = 'moneyshift';
        car.shiftPenaltyFlashMs = 950;
        car.velocityMs *= 0.88;
        car.rpm = stats.redlineRpm;
      }
    }
  }

  const isShifting = car.shiftTimerMs > 0;
  if (isShifting) {
    car.shiftTimerMs = Math.max(0, car.shiftTimerMs - clampedDt * 1000);
  }

  // Wheel & Engine RPM coupling
  const activeRatio =
    car.gear >= 1 ? stats.gearRatios[car.gear - 1] * stats.finalDrive : 0;
  const wheelOmega = car.velocityMs / stats.wheelRadiusM;
  const roadCoupledRpm =
    car.gear >= 1 ? (wheelOmega * activeRatio * 60) / (2 * Math.PI) : stats.idleRpm;

  // Turbo spooling (snappy tip-in response)
  if (stats.maxBoostBar > 0) {
    const spoolDemand =
      input.throttle && !isShifting && car.rpm > stats.idleRpm * 1.4
        ? stats.maxBoostBar * Math.min(1, car.rpm / (stats.peakTorqueRpm * 0.95))
        : 0;
    const spoolRate = input.throttle ? 6.5 : 7.0;
    car.boostBar += (spoolDemand - car.boostBar) * Math.min(1, clampedDt * spoolRate);
  } else {
    car.boostBar = 0;
  }

  // Lateral steering within lane (works simultaneously with throttle, brake, handbrake)
  if (input.steer !== 0) {
    const steerSpeed = car.velocityMs > 2 ? 1.85 : 0.6;
    car.laneOffset = Math.max(
      -1,
      Math.min(1, car.laneOffset + input.steer * steerSpeed * clampedDt),
    );
  } else {
    car.laneOffset *= Math.max(0, 1 - clampedDt * 2.2);
  }

  // Compute drive force at wheels
  let driveForceN = 0;
  let targetPitch = 0;

  // Handbrake line-lock while launching/stationary holds chassis & builds wheelspin/boost
  const handbrakeBurnout = input.handbrake && input.throttle && car.velocityMs < 6;

  if (car.gear >= 1 && !isShifting && input.throttle && !input.brake && !handbrakeBurnout) {
    const torqueAtRpm = evaluateEngineTorqueNm(stats, car.rpm);
    const boostFactor =
      stats.maxBoostBar > 0
        ? 0.84 + 0.16 * (car.boostBar / Math.max(0.1, stats.maxBoostBar))
        : 1.0;

    const bogMult =
      car.gear >= 2 && car.rpm < stats.peakTorqueRpm * 0.55 ? 0.72 : 1.0;

    const drivetrainEff = stats.drivetrain === 'AWD' ? 0.86 : 0.90;
    const wheelTorqueNm =
      torqueAtRpm * boostFactor * bogMult * activeRatio * drivetrainEff;
    const rawDriveForceN = wheelTorqueNm / stats.wheelRadiusM;

    const drivetrainGripBonus =
      stats.drivetrain === 'AWD' ? 1.32 : stats.drivetrain === 'RWD' ? 1.02 : 0.92;
    const staticWeightTransfer = 1 + Math.min(0.22, (car.velocityMs / 40) * 0.12);
    const steerGripBonus = input.steer !== 0 && car.wheelspinRatio > 0.15 ? 1.08 : 1.0;
    const maxGripForceN =
      stats.weightKg *
      GRAVITY *
      0.86 *
      stats.gripMultiplier *
      stats.suspensionStability *
      drivetrainGripBonus *
      staticWeightTransfer *
      steerGripBonus;

    if (rawDriveForceN > maxGripForceN) {
      if (input.tractionControl) {
        driveForceN = maxGripForceN * 0.93;
        car.wheelspinRatio = 0.08;
      } else {
        const excessRatio = (rawDriveForceN - maxGripForceN) / maxGripForceN;
        car.wheelspinRatio = Math.min(1, excessRatio * 1.15);
        driveForceN = maxGripForceN * Math.max(0.62, 0.94 - car.wheelspinRatio * 0.28);
      }
    } else {
      driveForceN = rawDriveForceN;
      car.wheelspinRatio = Math.max(0, car.wheelspinRatio - clampedDt * 4.5);
    }

    if (car.rpm >= stats.redlineRpm - 60 || roadCoupledRpm >= stats.redlineRpm - 40) {
      car.shiftFeedback = 'overrev';
      car.backfireTimerMs = Math.max(car.backfireTimerMs, 45);
      driveForceN = 0;
    }

    targetPitch = -Math.min(0.048, (driveForceN / stats.weightKg) * 0.0048);
  } else if (handbrakeBurnout) {
    car.wheelspinRatio = 0.85;
    car.rpm = Math.min(stats.redlineRpm - 180, car.rpm + 9500 * clampedDt);
  } else {
    car.wheelspinRatio = Math.max(0, car.wheelspinRatio - clampedDt * 6);
  }

  // Immediate Brake & Handbrake stopping forces
  let brakeForceN = 0;
  if (input.brake) {
    brakeForceN += stats.weightKg * GRAVITY * 1.35;
    targetPitch = 0.045;
  }
  if (input.handbrake) {
    if (handbrakeBurnout) {
      brakeForceN += stats.weightKg * GRAVITY * 2.5;
    } else {
      brakeForceN += stats.weightKg * GRAVITY * 0.95;
      car.wheelspinRatio = Math.max(car.wheelspinRatio, 0.55);
      targetPitch = Math.max(targetPitch, 0.03);
    }
  }

  // Aerodynamic drag + rolling resistance
  const aeroDragN = 0.5 * AIR_DENSITY * stats.dragCdA * car.velocityMs * car.velocityMs;
  const rollingN = car.velocityMs > 0.05 ? stats.weightKg * GRAVITY * 0.014 : 0;

  const netForceN = driveForceN - aeroDragN - rollingN - brakeForceN;
  const accelMs2 = netForceN / stats.weightKg;

  car.velocityMs = Math.max(0, car.velocityMs + accelMs2 * clampedDt);
  car.positionM += car.velocityMs * clampedDt;
  car.wheelAngleRad += (car.velocityMs / stats.wheelRadiusM) * clampedDt * (1 + car.wheelspinRatio * 1.8);
  car.pitchRad += (targetPitch - car.pitchRad) * Math.min(1, clampedDt * 10);

  // Update RPM smoothly toward road-coupled RPM + wheelspin flare
  if (car.gear === 0 || isShifting) {
    const targetShiftRpm = input.throttle
      ? Math.min(stats.redlineRpm, Math.max(stats.idleRpm, roadCoupledRpm + 350))
      : Math.max(stats.idleRpm, roadCoupledRpm);
    car.rpm += (targetShiftRpm - car.rpm) * Math.min(1, clampedDt * 14);
  } else {
    const spinFlareRpm = car.wheelspinRatio * 1350;
    const minClutchRpm = input.throttle ? Math.max(stats.idleRpm + 600, roadCoupledRpm) : stats.idleRpm;
    const targetRpm = Math.min(stats.redlineRpm, Math.max(minClutchRpm, roadCoupledRpm) + spinFlareRpm);
    car.rpm += (targetRpm - car.rpm) * Math.min(1, clampedDt * 24);
  }

  // Telemetry milestones
  const speedKmh = car.velocityMs * 3.6;
  if (car.zeroToHundredMs === null && speedKmh >= 100) {
    car.zeroToHundredMs = Math.round(raceElapsedMs);
  }

  if (!car.finished && car.positionM >= QUARTER_MILE_M) {
    car.finished = true;
    car.finishTimeMs = Math.round(raceElapsedMs);
    car.trapSpeedKmh = Math.round(speedKmh);
  }
}

/**
 * Simple realistic AI opponent driver that waits for reaction time, holds throttle,
 * and shifts near peakPowerRpm with difficulty-calibrated precision.
 */
export function computeAiRaceInput(
  car: RaceCarState,
  difficulty: DifficultyConfig,
  raceElapsedMs: number,
): RaceInput {
  if (raceElapsedMs < difficulty.opponentReactionMs) {
    return {
      throttle: false,
      brake: false,
      handbrake: false,
      steer: 0,
      shiftUpPressed: false,
      shiftDownPressed: false,
      tractionControl: true,
    };
  }

  const targetShiftRpm =
    car.stats.redlineRpm * (0.93 - difficulty.opponentShiftError);
  const shouldShiftUp =
    car.gear < car.stats.gearRatios.length &&
    car.rpm >= targetShiftRpm &&
    car.shiftTimerMs <= 0 &&
    car.wheelspinRatio < 0.25;

  return {
    throttle: true,
    brake: false,
    handbrake: false,
    steer: 0,
    shiftUpPressed: shouldShiftUp,
    shiftDownPressed: false,
    tractionControl: difficulty.id !== 'easy',
  };
}
