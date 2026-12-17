import {useCallback, useEffect, useState} from 'react';
import {RotateCw, Smartphone} from 'lucide-react';
import {DifficultyScreen} from './components/DifficultyScreen';
import {GarageScreen} from './components/GarageScreen';
import {MainMenu} from './components/MainMenu';
import {OfflineIndicator} from './components/PWAInstallButton';
import {RaceCompletionSummary, RaceScreen} from './components/RaceScreen';
import {WorkshopScreen} from './components/WorkshopScreen';
import {soundEngine} from './game/audio';
import {CAR_MAP} from './game/cars';
import {checkDifficultyEligibility} from './game/physics';
import {loadSaveState, persistSaveState} from './game/storage';
import type {
  CarCustomizations,
  CarId,
  DifficultyId,
  SaveState,
  UpgradeCategory,
} from './game/types';

type ScreenView = 'menu' | 'garage' | 'workshop' | 'difficulty' | 'race';

export default function App() {
  const [save, setSave] = useState<SaveState>(() => {
    const loaded = loadSaveState();
    soundEngine.setMuted(loaded.muted);
    return loaded;
  });

  const [screen, setScreen] = useState<ScreenView>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        return 'race';
      }
    }
    return 'menu';
  });

  const [isPortraitMobile, setIsPortraitMobile] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.innerHeight > window.innerWidth && window.innerWidth < 768;
  });

  const tryLockLandscape = useCallback(async (withFullscreen = false) => {
    try {
      if (withFullscreen && document.documentElement.requestFullscreen && !document.fullscreenElement) {
        await document.documentElement.requestFullscreen().catch(() => {});
      }
      const orientation = window.screen?.orientation as ScreenOrientation & {
        lock?: (orientation: 'landscape' | 'portrait') => Promise<void>;
      };
      if (orientation?.lock) {
        await orientation.lock('landscape').catch(() => {});
      }
    } catch {
      // Browser declined orientation lock; portrait overlay guides the user
    }
  }, []);

  useEffect(() => {
    const checkOrientation = () => {
      setIsPortraitMobile(
        window.innerHeight > window.innerWidth && window.innerWidth < 768,
      );
    };
    checkOrientation();
    window.addEventListener('resize', checkOrientation);
    window.addEventListener('orientationchange', checkOrientation);
    return () => {
      window.removeEventListener('resize', checkOrientation);
      window.removeEventListener('orientationchange', checkOrientation);
    };
  }, []);

  // Attempt landscape lock automatically on first mobile touch gesture
  useEffect(() => {
    const onFirstTouch = () => {
      if (window.innerWidth < 1024) {
        void tryLockLandscape(false);
      }
    };
    window.addEventListener('pointerdown', onFirstTouch, {once: true, passive: true});
    return () => window.removeEventListener('pointerdown', onFirstTouch);
  }, [tryLockLandscape]);

  // Sync body state for external observers & ultra-mode verification
  useEffect(() => {
    if (screen === 'menu') document.body.dataset.state = 'title';
    else if (screen === 'race') document.body.dataset.state = 'playing';
    else document.body.dataset.state = screen;
  }, [screen]);

  const updateSave = useCallback((updater: (prev: SaveState) => SaveState) => {
    setSave((prev) => {
      const next = updater(prev);
      persistSaveState(next);
      return next;
    });
  }, []);

  const handleSelectCar = (carId: CarId) => {
    soundEngine.playClick();
    updateSave((prev) => ({...prev, selectedCarId: carId}));
  };

  const handleToggleMute = () => {
    updateSave((prev) => {
      const nextMuted = !prev.muted;
      soundEngine.setMuted(nextMuted);
      return {...prev, muted: nextMuted};
    });
  };

  const handleToggleTractionControl = () => {
    soundEngine.playClick();
    updateSave((prev) => ({
      ...prev,
      tractionControl: !prev.tractionControl,
    }));
  };

  const handlePlayFromMenu = () => {
    soundEngine.unlock();
    soundEngine.playClick();
    void tryLockLandscape(false);
    const spec = CAR_MAP[save.selectedCarId];
    const prog = save.cars[spec.id];
    const check = checkDifficultyEligibility(
      spec,
      prog.upgrades,
      save.selectedDifficulty,
    );
    if (check.allowed) {
      soundEngine.startEngine();
      setScreen('race');
    } else {
      // Guide player to Difficulty screen where missing CV/parts are explained
      setScreen('difficulty');
    }
  };

  const handleSelectDifficulty = (difficultyId: DifficultyId) => {
    soundEngine.playClick();
    updateSave((prev) => ({...prev, selectedDifficulty: difficultyId}));
  };

  const handleStartRace = (difficultyId: DifficultyId) => {
    soundEngine.unlock();
    soundEngine.playClick();
    soundEngine.startEngine();
    void tryLockLandscape(false);
    updateSave((prev) => ({...prev, selectedDifficulty: difficultyId}));
    setScreen('race');
  };

  const handleBuyUpgrade = (
    category: UpgradeCategory,
    nextLevel: number,
    price: number,
  ) => {
    soundEngine.playCashRegister();
    updateSave((prev) => {
      if (prev.money < price) return prev;
      const carId = prev.selectedCarId;
      const carProg = prev.cars[carId];
      return {
        ...prev,
        money: prev.money - price,
        xp: prev.xp + 35,
        cars: {
          ...prev.cars,
          [carId]: {
            ...carProg,
            upgrades: {
              ...carProg.upgrades,
              [category]: nextLevel,
            },
          },
        },
      };
    });
  };

  const handleApplyCustomization = (
    nextCust: CarCustomizations,
    cost: number,
  ) => {
    soundEngine.playCashRegister();
    updateSave((prev) => {
      if (prev.money < cost) return prev;
      const carId = prev.selectedCarId;
      const carProg = prev.cars[carId];
      return {
        ...prev,
        money: prev.money - cost,
        cars: {
          ...prev.cars,
          [carId]: {
            ...carProg,
            customization: nextCust,
          },
        },
      };
    });
  };

  const handleRaceFinished = useCallback(
    (summary: RaceCompletionSummary) => {
      updateSave((prev) => {
        const carId = prev.selectedCarId;
        const carProg = prev.cars[carId];
        const prevBest = carProg.bestQuarterMileSec;
        const bestQuarterMileSec =
          prevBest === null || summary.playerTimeSec < prevBest
            ? summary.playerTimeSec
            : prevBest;
        const prevBestTrap = carProg.bestTrapSpeedKmh;
        const bestTrapSpeedKmh =
          prevBestTrap === null || summary.trapSpeedKmh > prevBestTrap
            ? summary.trapSpeedKmh
            : prevBestTrap;

        return {
          ...prev,
          money: prev.money + summary.rewardMoney,
          xp: prev.xp + summary.rewardXp,
          totalRaces: prev.totalRaces + 1,
          totalWins: prev.totalWins + (summary.won ? 1 : 0),
          cars: {
            ...prev.cars,
            [carId]: {
              ...carProg,
              bestQuarterMileSec,
              bestTrapSpeedKmh,
              wins: carProg.wins + (summary.won ? 1 : 0),
            },
          },
        };
      });
    },
    [updateSave],
  );

  // Allow Enter / Space in Main Menu to start immediately per game shell spec
  useEffect(() => {
    if (screen !== 'menu') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Enter') {
        handlePlayFromMenu();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <main className="h-screen w-screen overflow-hidden bg-[#080b12]">
      {screen === 'menu' && (
        <MainMenu
          save={save}
          onSelectCar={handleSelectCar}
          onPlay={handlePlayFromMenu}
          onOpenGarage={() => {
            soundEngine.playClick();
            setScreen('garage');
          }}
          onOpenWorkshop={() => {
            soundEngine.playClick();
            setScreen('workshop');
          }}
          onOpenDifficulty={() => {
            soundEngine.playClick();
            setScreen('difficulty');
          }}
          onToggleMute={handleToggleMute}
        />
      )}

      {screen === 'garage' && (
        <GarageScreen
          save={save}
          onBack={() => {
            soundEngine.playClick();
            setScreen('menu');
          }}
          onOpenWorkshop={() => {
            soundEngine.playClick();
            setScreen('workshop');
          }}
          onApplyCustomization={handleApplyCustomization}
        />
      )}

      {screen === 'workshop' && (
        <WorkshopScreen
          save={save}
          onBack={() => {
            soundEngine.playClick();
            setScreen('menu');
          }}
          onOpenGarage={() => {
            soundEngine.playClick();
            setScreen('garage');
          }}
          onBuyUpgrade={handleBuyUpgrade}
        />
      )}

      {screen === 'difficulty' && (
        <DifficultyScreen
          save={save}
          onBack={() => {
            soundEngine.playClick();
            setScreen('menu');
          }}
          onSelectDifficulty={handleSelectDifficulty}
          onStartRace={handleStartRace}
          onOpenWorkshop={() => {
            soundEngine.playClick();
            setScreen('workshop');
          }}
        />
      )}

      {screen === 'race' && (
        <RaceScreen
          save={save}
          difficultyId={save.selectedDifficulty}
          onExitToMenu={() => {
            soundEngine.stopEngine();
            setScreen('menu');
          }}
          onOpenWorkshop={() => {
            soundEngine.stopEngine();
            setScreen('workshop');
          }}
          onToggleMute={handleToggleMute}
          onToggleTractionControl={handleToggleTractionControl}
          onRaceFinished={handleRaceFinished}
        />
      )}

      <OfflineIndicator />

      {/* Mobile Portrait Orientation Prompt */}
      {isPortraitMobile && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Orientação horizontal recomendada"
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#060913]/96 px-6 text-center text-slate-100"
        >
          <div className="relative mb-5 flex h-20 w-20 items-center justify-center rounded-2xl border-2 border-sky-400/70 bg-sky-950/40 shadow-[0_0_24px_rgba(56,189,248,0.25)]">
            <Smartphone className="h-10 w-10 text-sky-300 -rotate-90" />
            <RotateCw className="absolute -top-2 -right-2 h-6 w-6 rounded-full bg-[#060913] p-1 text-amber-300 border border-amber-400/70" />
          </div>
          <h2 className="font-pixel text-base leading-relaxed text-sky-300">
            VIRE O CELULAR PARA A HORIZONTAL
          </h2>
          <p className="mt-3 max-w-xs text-xs leading-relaxed text-slate-300">
            TOKYO STREET DRAG foi projetado para tela horizontal (paisagem) para
            exibir toda a pista, os carros JDM e os pedais simultâneos sem cortes.
          </p>
          <button
            type="button"
            onClick={() => void tryLockLandscape(true)}
            className="mt-6 flex min-h-[48px] items-center gap-2 rounded border-2 border-emerald-400 bg-emerald-950/70 px-5 py-2.5 font-pixel text-xs text-emerald-200 hover:bg-emerald-500/20 cursor-pointer"
          >
            <RotateCw className="h-4 w-4" />
            <span>ATIVAR TELA HORIZONTAL</span>
          </button>
        </div>
      )}
    </main>
  );
}
