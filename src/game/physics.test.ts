import test from 'node:test';
import assert from 'node:assert/strict';
import {CAR_MAP, CAR_SPECS, createInitialUpgrades, QUARTER_MILE_M} from './cars';
import {
  checkDifficultyEligibility,
  computeEffectiveCarStats,
  createRaceCarState,
  stepRaceCarPhysics,
  triggerLaunch,
} from './physics';

test('all 10 initial cars exist and have distinct performance profiles', () => {
  assert.equal(CAR_SPECS.length, 10);
  const signatures = new Set(
    CAR_SPECS.map((c) => `${c.baseHp}-${c.baseWeightKg}-${c.baseTorqueNm}-${c.drivetrain}`),
  );
  assert.equal(signatures.size, 10, 'Each car must have unique performance specs');
});

test('AE86 stock (<180 CV) cannot enter Fácil, but becomes eligible after Motor/Turbo upgrades', () => {
  const ae86 = CAR_MAP.ae86;
  const stockUpgrades = createInitialUpgrades();
  const stockCheck = checkDifficultyEligibility(ae86, stockUpgrades, 'easy');
  assert.equal(stockCheck.allowed, false);
  assert.ok(stockCheck.reasons[0].includes('180 CV'));

  const upgraded = {...stockUpgrades, motor: 2, turbo: 1};
  const upgradedStats = computeEffectiveCarStats(ae86, upgraded);
  assert.ok(upgradedStats.hp >= 180, `Expected >= 180 CV, got ${upgradedStats.hp}`);
  const upgradedCheck = checkDifficultyEligibility(ae86, upgraded, 'easy');
  assert.equal(upgradedCheck.allowed, true);
});

test('Médio requires >200 CV and street/track upgrades; Difícil requires Motor, Turbo, Suspensão, and Pneus level 2+', () => {
  const r34 = CAR_MAP.r34;
  const stock = createInitialUpgrades();

  // Stock R34 has 280 CV (>200), but 0 upgrades -> blocked from Médio & Difícil
  assert.equal(checkDifficultyEligibility(r34, stock, 'easy').allowed, true);
  assert.equal(checkDifficultyEligibility(r34, stock, 'medium').allowed, false);
  assert.equal(checkDifficultyEligibility(r34, stock, 'hard').allowed, false);

  const streetPrepared = {...stock, turbo: 1, tires: 1};
  assert.equal(checkDifficultyEligibility(r34, streetPrepared, 'medium').allowed, true);
  assert.equal(checkDifficultyEligibility(r34, streetPrepared, 'hard').allowed, false);

  const fullBuild = {
    turbo: 2,
    motor: 2,
    suspension: 2,
    weight: 1,
    tires: 2,
    gearbox: 1,
  };
  assert.equal(checkDifficultyEligibility(r34, fullBuild, 'hard').allowed, true);
});

test('upgrades genuinely improve power, weight, and 402m quarter-mile time', () => {
  const supra = CAR_MAP.supra;
  const stockUpgrades = createInitialUpgrades();
  const tunedUpgrades = {
    turbo: 3,
    motor: 3,
    suspension: 3,
    weight: 3,
    tires: 3,
    gearbox: 3,
  };

  function runQuarterMile(upgrades: typeof stockUpgrades): number {
    const car = createRaceCarState({
      isPlayer: true,
      carId: 'supra',
      upgrades,
      customization: {
        paintColor: '#f97316',
        wheelStyle: 'stock',
        rideHeight: 0,
        spoiler: 'oem',
        decal: 'clean',
        carbonHood: false,
      },
    });
    car.rpm = car.stats.redlineRpm * 0.72;
    triggerLaunch(car);

    const dt = 1 / 60;
    for (let step = 0; step < 60 * 30; step++) {
      const elapsedMs = step * dt * 1000;
      const shouldShift =
        car.gear < car.stats.gearRatios.length &&
        car.rpm >= car.stats.redlineRpm * 0.91 &&
        car.shiftTimerMs <= 0;
      stepRaceCarPhysics(
        car,
        {
          throttle: true,
          brake: false,
          handbrake: false,
          steer: 0,
          shiftUpPressed: shouldShift,
          shiftDownPressed: false,
          tractionControl: false,
        },
        dt,
        elapsedMs,
      );
      if (car.finished) break;
    }
    assert.ok(car.finished && car.finishTimeMs !== null);
    assert.ok(car.positionM >= QUARTER_MILE_M);
    return car.finishTimeMs;
  }

  const stockTime = runQuarterMile(stockUpgrades);
  const tunedTime = runQuarterMile(tunedUpgrades);
  assert.ok(
    tunedTime < stockTime - 1500,
    `Tuned Supra (${tunedTime}ms) must be significantly faster than stock (${stockTime}ms)`,
  );
});

test('manual shifting makes a real difference compared to staying stuck in 1st gear', () => {
  const run = (allowShift: boolean) => {
    const car = createRaceCarState({
      isPlayer: true,
      carId: 's15',
      upgrades: createInitialUpgrades(),
      customization: {
        paintColor: '#f1f5f9',
        wheelStyle: 'stock',
        rideHeight: 0,
        spoiler: 'oem',
        decal: 'clean',
        carbonHood: false,
      },
    });
    car.rpm = 5000;
    triggerLaunch(car);

    const dt = 1 / 60;
    for (let step = 0; step < 60 * 12; step++) {
      const shouldShift =
        allowShift &&
        car.gear < car.stats.gearRatios.length &&
        car.rpm >= car.stats.redlineRpm * 0.9 &&
        car.shiftTimerMs <= 0;
      stepRaceCarPhysics(
        car,
        {
          throttle: true,
          brake: false,
          handbrake: false,
          steer: 0,
          shiftUpPressed: shouldShift,
          shiftDownPressed: false,
          tractionControl: true,
        },
        dt,
        step * dt * 1000,
      );
    }
    return car.positionM;
  };

  const shiftedDist = run(true);
  const stuckInFirstDist = run(false);
  assert.ok(
    shiftedDist > stuckInFirstDist + 100,
    `Manual shifting (${shiftedDist.toFixed(1)}m) must dramatically beat staying in 1st (${stuckInFirstDist.toFixed(1)}m)`,
  );
});

test('throttle, brake, handbrake, and simultaneous steering respond on the very first frame', () => {
  const car = createRaceCarState({
    isPlayer: true,
    carId: 'r34',
    upgrades: createInitialUpgrades(),
    customization: {
      paintColor: '#1258dc',
      wheelStyle: 'stock',
      rideHeight: 0,
      spoiler: 'oem',
      decal: 'clean',
      carbonHood: false,
    },
  });

  const dt = 1 / 60;
  // Simultaneous throttle + steer right
  stepRaceCarPhysics(
    car,
    {
      throttle: true,
      brake: false,
      handbrake: false,
      steer: 1,
      shiftUpPressed: false,
      shiftDownPressed: false,
      tractionControl: false,
    },
    dt,
    16,
  );
  assert.ok(car.velocityMs > 0, 'Throttle must accelerate immediately on frame 1');
  assert.ok(car.laneOffset > 0, 'Steer must update lateral lane immediately');

  // Speed up then test immediate brake deceleration
  for (let i = 0; i < 60; i++) {
    stepRaceCarPhysics(
      car,
      {
        throttle: true,
        brake: false,
        handbrake: false,
        steer: 0,
        shiftUpPressed: false,
        shiftDownPressed: false,
        tractionControl: true,
      },
      dt,
      (i + 2) * 16,
    );
  }
  const vBeforeBrake = car.velocityMs;
  stepRaceCarPhysics(
    car,
    {
      throttle: false,
      brake: true,
      handbrake: false,
      steer: 0,
      shiftUpPressed: false,
      shiftDownPressed: false,
      tractionControl: true,
    },
    dt,
    1050,
  );
  assert.ok(car.velocityMs < vBeforeBrake, 'Brake must decelerate immediately on frame 1');

  // Handbrake must engage wheelspin/deceleration immediately
  const vBeforeHandbrake = car.velocityMs;
  stepRaceCarPhysics(
    car,
    {
      throttle: false,
      brake: false,
      handbrake: true,
      steer: 0,
      shiftUpPressed: false,
      shiftDownPressed: false,
      tractionControl: false,
    },
    dt,
    1070,
  );
  assert.ok(car.velocityMs < vBeforeHandbrake && car.wheelspinRatio >= 0.5);
});
