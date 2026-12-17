import {CAR_SPECS, createInitialSaveState} from './cars';
import type {CarId, SaveState} from './types';

const STORAGE_KEY = 'tokyo_street_drag_save_v1';

export function loadSaveState(): SaveState {
  const fallback = createInitialSaveState();
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<SaveState>;
    const mergedCars = {...fallback.cars};
    if (parsed.cars) {
      for (const spec of CAR_SPECS) {
        const savedCar = parsed.cars[spec.id];
        if (savedCar) {
          mergedCars[spec.id] = {
            upgrades: {...fallback.cars[spec.id].upgrades, ...savedCar.upgrades},
            customization: {
              ...fallback.cars[spec.id].customization,
              ...savedCar.customization,
            },
            bestQuarterMileSec:
              typeof savedCar.bestQuarterMileSec === 'number'
                ? savedCar.bestQuarterMileSec
                : null,
            bestTrapSpeedKmh:
              typeof savedCar.bestTrapSpeedKmh === 'number'
                ? savedCar.bestTrapSpeedKmh
                : null,
            wins: typeof savedCar.wins === 'number' ? savedCar.wins : 0,
          };
        }
      }
    }

    const validCarId = CAR_SPECS.some((c) => c.id === parsed.selectedCarId)
      ? (parsed.selectedCarId as CarId)
      : fallback.selectedCarId;

    return {
      money: typeof parsed.money === 'number' ? Math.max(0, parsed.money) : fallback.money,
      xp: typeof parsed.xp === 'number' ? Math.max(0, parsed.xp) : fallback.xp,
      selectedCarId: validCarId,
      selectedDifficulty:
        parsed.selectedDifficulty === 'easy' ||
        parsed.selectedDifficulty === 'medium' ||
        parsed.selectedDifficulty === 'hard'
          ? parsed.selectedDifficulty
          : fallback.selectedDifficulty,
      muted: Boolean(parsed.muted),
      tractionControl: Boolean(parsed.tractionControl),
      cars: mergedCars,
      totalRaces: typeof parsed.totalRaces === 'number' ? parsed.totalRaces : 0,
      totalWins: typeof parsed.totalWins === 'number' ? parsed.totalWins : 0,
    };
  } catch {
    return fallback;
  }
}

export function persistSaveState(state: SaveState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function getPlayerLevel(xp: number): {
  level: number;
  progress: number;
  nextLevelXp: number;
} {
  const level = Math.floor(Math.sqrt(xp / 120)) + 1;
  const currentLevelBase = Math.pow(level - 1, 2) * 120;
  const nextLevelXp = Math.pow(level, 2) * 120;
  const progress = Math.min(
    1,
    Math.max(0, (xp - currentLevelBase) / Math.max(1, nextLevelXp - currentLevelBase)),
  );
  return {level, progress, nextLevelXp};
}
