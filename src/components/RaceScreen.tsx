import React, {useCallback, useEffect, useRef, useState} from 'react';
import {Pause, Play, RotateCcw, ShieldCheck, Volume2, VolumeX, Wrench} from 'lucide-react';
import {soundEngine} from '../game/audio';
import {CAR_MAP, DIFFICULTIES, QUARTER_MILE_M} from '../game/cars';
import {drawCarSprite} from '../game/carRenderer';
import {
  buildOpponentForDifficulty,
  computeAiRaceInput,
  createRaceCarState,
  stepRaceCarPhysics,
  stepStagingPhysics,
  triggerLaunch,
} from '../game/physics';
import {
  createParticlePool,
  drawTokyoNightSkyline,
  spawnSmokeParticle,
  stepAndDrawParticles,
} from '../game/sceneRenderer';
import type {DifficultyId, RaceCarState, SaveState} from '../game/types';

export interface RaceCompletionSummary {
  won: boolean;
  difficultyId: DifficultyId;
  playerTimeSec: number;
  opponentTimeSec: number;
  trapSpeedKmh: number;
  zeroToHundredSec: number | null;
  reactionTimeMs: number;
  rewardMoney: number;
  rewardXp: number;
  isNewRecord: boolean;
  opponentName: string;
}

interface RaceScreenProps {
  save: SaveState;
  difficultyId: DifficultyId;
  onExitToMenu: () => void;
  onOpenWorkshop: () => void;
  onToggleMute: () => void;
  onToggleTractionControl: () => void;
  onRaceFinished: (summary: RaceCompletionSummary) => void;
}

type RacePhase = 'countdown' | 'racing' | 'paused' | 'finished';

export const RaceScreen: React.FC<RaceScreenProps> = ({
  save,
  difficultyId,
  onExitToMenu,
  onOpenWorkshop,
  onToggleMute,
  onToggleTractionControl,
  onRaceFinished,
}) => {
  const difficulty =
    DIFFICULTIES.find((d) => d.id === difficultyId) ?? DIFFICULTIES[0];
  const playerSpec = CAR_MAP[save.selectedCarId];
  const playerProgress = save.cars[playerSpec.id];

  const [raceRunKey, setRaceRunKey] = useState(0);
  const [phase, setPhase] = useState<RacePhase>('countdown');
  const [countdownStep, setCountdownStep] = useState<number>(3); // 3, 2, 1, 0 (GO)
  const [gearDisplay, setGearDisplay] = useState<number>(1);
  const [shiftBanner, setShiftBanner] = useState<string | null>(null);
  const [wheelspinWarn, setWheelspinWarn] = useState(false);
  const [result, setResult] = useState<RaceCompletionSummary | null>(null);

  // DOM refs for 60Hz zero-re-render HUD updates
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const timerTextRef = useRef<HTMLSpanElement | null>(null);
  const speedTextRef = useRef<HTMLSpanElement | null>(null);
  const boostTextRef = useRef<HTMLSpanElement | null>(null);
  const needleRef = useRef<SVGGElement | null>(null);
  const shiftLightRef = useRef<HTMLDivElement | null>(null);
  const playerBarRef = useRef<HTMLDivElement | null>(null);
  const oppMarkerRef = useRef<HTMLDivElement | null>(null);

  type ControlKey =
    | 'throttle'
    | 'brake'
    | 'handbrake'
    | 'steerLeft'
    | 'steerRight'
    | 'shiftUp'
    | 'shiftDown';

  // Direct DOM refs for zero-latency visual button feedback (no React re-render on press)
  const btnRefs = useRef<Record<ControlKey, HTMLButtonElement | null>>({
    throttle: null,
    brake: null,
    handbrake: null,
    steerLeft: null,
    steerRight: null,
    shiftUp: null,
    shiftDown: null,
  });

  // Independent multitouch pointer sets per control + keyboard state
  const pointerSetsRef = useRef<Record<ControlKey, Set<number>>>({
    throttle: new Set(),
    brake: new Set(),
    handbrake: new Set(),
    steerLeft: new Set(),
    steerRight: new Set(),
    shiftUp: new Set(),
    shiftDown: new Set(),
  });
  const keysHeldRef = useRef<Set<string>>(new Set());
  const pendingShiftUpRef = useRef(false);
  const pendingShiftDownRef = useRef(false);

  const isControlHeldByKey = useCallback((key: ControlKey): boolean => {
    const keys = keysHeldRef.current;
    switch (key) {
      case 'throttle':
        return keys.has('ArrowRight') || keys.has('KeyW') || keys.has('Space');
      case 'brake':
        return keys.has('ArrowLeft') || keys.has('KeyS');
      case 'handbrake':
        return keys.has('KeyC') || keys.has('KeyV');
      case 'steerLeft':
        return keys.has('KeyA');
      case 'steerRight':
        return keys.has('KeyD');
      case 'shiftUp':
        return keys.has('ArrowUp') || keys.has('KeyE');
      case 'shiftDown':
        return keys.has('ArrowDown') || keys.has('KeyQ');
    }
  }, []);

  const syncButtonActive = useCallback(
    (key: ControlKey) => {
      const btn = btnRefs.current[key];
      if (!btn) return;
      const active =
        pointerSetsRef.current[key].size > 0 || isControlHeldByKey(key);
      btn.dataset.active = active ? 'true' : 'false';
    },
    [isControlHeldByKey],
  );

  const syncAllButtons = useCallback(() => {
    (Object.keys(pointerSetsRef.current) as ControlKey[]).forEach(syncButtonActive);
  }, [syncButtonActive]);

  const phaseRef = useRef<RacePhase>('countdown');
  const tcRef = useRef(save.tractionControl);
  tcRef.current = save.tractionControl;

  const onRaceFinishedRef = useRef(onRaceFinished);
  onRaceFinishedRef.current = onRaceFinished;

  const bestRecordRef = useRef(playerProgress.bestQuarterMileSec);
  bestRecordRef.current = playerProgress.bestQuarterMileSec;

  // Keep body data-state synced for accessibility/testability
  useEffect(() => {
    if (phase === 'finished') {
      document.body.dataset.state = 'gameover';
    } else if (phase === 'paused') {
      document.body.dataset.state = 'paused';
    } else {
      document.body.dataset.state = 'playing';
    }
  }, [phase]);

  // Global pointerup/pointercancel cleanup (deletes ONLY the matching pointerId) & blur clear
  useEffect(() => {
    const releasePointerId = (e: PointerEvent) => {
      const sets = pointerSetsRef.current;
      (Object.keys(sets) as ControlKey[]).forEach((key) => {
        if (sets[key].delete(e.pointerId)) {
          syncButtonActive(key);
        }
      });
    };

    const clearInputs = () => {
      keysHeldRef.current.clear();
      (Object.keys(pointerSetsRef.current) as ControlKey[]).forEach((key) => {
        pointerSetsRef.current[key].clear();
      });
      syncAllButtons();
    };

    window.addEventListener('pointerup', releasePointerId);
    window.addEventListener('pointercancel', releasePointerId);
    window.addEventListener('blur', clearInputs);
    document.addEventListener('visibilitychange', clearInputs);
    return () => {
      window.removeEventListener('pointerup', releasePointerId);
      window.removeEventListener('pointercancel', releasePointerId);
      window.removeEventListener('blur', clearInputs);
      document.removeEventListener('visibilitychange', clearInputs);
    };
  }, [syncAllButtons, syncButtonActive]);

  // Keyboard bindings
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const code = e.code;
      if (code === 'Escape' || code === 'KeyP') {
        if (phaseRef.current === 'racing' || phaseRef.current === 'countdown') {
          phaseRef.current = 'paused';
          setPhase('paused');
          soundEngine.stopEngine();
        } else if (phaseRef.current === 'paused') {
          phaseRef.current = 'racing';
          setPhase('racing');
          soundEngine.unlock();
          soundEngine.startEngine();
        }
        return;
      }

      if (e.repeat) return;
      soundEngine.unlock();
      soundEngine.startEngine();
      keysHeldRef.current.add(code);

      if (code === 'ArrowUp' || code === 'KeyE') {
        pendingShiftUpRef.current = true;
      } else if (code === 'ArrowDown' || code === 'KeyQ') {
        pendingShiftDownRef.current = true;
      }
      syncAllButtons();
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysHeldRef.current.delete(e.code);
      syncAllButtons();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [syncAllButtons]);

  const handleRestart = useCallback(() => {
    soundEngine.stopEngine();
    soundEngine.unlock();
    soundEngine.startEngine();
    setResult(null);
    setShiftBanner(null);
    setWheelspinWarn(false);
    setCountdownStep(3);
    setGearDisplay(1);
    phaseRef.current = 'countdown';
    setPhase('countdown');
    setRaceRunKey((k) => k + 1);
  }, []);

  // Main 60Hz Canvas2D Simulation & Render Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const oppSetup = buildOpponentForDifficulty(
      save.selectedCarId,
      difficulty,
      Math.random(),
    );
    const oppSpec = CAR_MAP[oppSetup.carId];

    const player: RaceCarState = createRaceCarState({
      isPlayer: true,
      carId: save.selectedCarId,
      upgrades: playerProgress.upgrades,
      customization: playerProgress.customization,
    });
    const opponent: RaceCarState = createRaceCarState({
      isPlayer: false,
      carId: oppSetup.carId,
      upgrades: oppSetup.upgrades,
      customization: oppSetup.customization,
    });

    const particles = createParticlePool(96);

    let countdownTimerSec = 1.8; // Snappy 3 steps x 0.6s
    let lastBeepStep = 4;
    let raceElapsedMs = 0;
    let postFinishTimerSec = 0;
    let lastGear = player.gear;
    let lastWheelspinWarn = false;
    let lastBannerKey = '';
    let cameraOffsetM = -8;
    let prevNow = performance.now();
    let rafId = 0;
    let completedEmitted = false;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const targetW = Math.min(1280, Math.max(640, Math.floor(rect.width)));
      const aspect = rect.height / Math.max(1, rect.width);
      canvas.width = targetW;
      canvas.height = Math.max(320, Math.floor(targetW * aspect));
    };
    resize();
    window.addEventListener('resize', resize);

    const loop = (now: number) => {
      const rawDt = (now - prevNow) / 1000;
      prevNow = now;
      const dt = Math.min(rawDt, 0.05);

      const currentPhase = phaseRef.current;

      const w = canvas.width;
      const h = canvas.height;
      const isShort = h < 480;
      const scale = Math.max(0.9, Math.min(1.65, isShort ? w / 920 : w / 820));
      const pxPerMeter = 17.5 * scale;
      const roadTopY = Math.round(h * (isShort ? 0.45 : 0.52));
      const oppY = roadTopY - 28 * scale;
      const playerY =
        roadTopY + (isShort ? -6 : 0) * scale + player.laneOffset * 10 * scale;

      const throttleHeld =
        pointerSetsRef.current.throttle.size > 0 ||
        keysHeldRef.current.has('ArrowRight') ||
        keysHeldRef.current.has('KeyW') ||
        keysHeldRef.current.has('Space');
      const brakeHeld =
        pointerSetsRef.current.brake.size > 0 ||
        keysHeldRef.current.has('ArrowLeft') ||
        keysHeldRef.current.has('KeyS');
      const handbrakeHeld =
        pointerSetsRef.current.handbrake.size > 0 ||
        keysHeldRef.current.has('KeyC') ||
        keysHeldRef.current.has('KeyV');
      const steerLeftHeld =
        pointerSetsRef.current.steerLeft.size > 0 ||
        keysHeldRef.current.has('KeyA');
      const steerRightHeld =
        pointerSetsRef.current.steerRight.size > 0 ||
        keysHeldRef.current.has('KeyD');
      const steer: -1 | 0 | 1 =
        steerRightHeld && !steerLeftHeld
          ? 1
          : steerLeftHeld && !steerRightHeld
            ? -1
            : 0;

      const shiftUpPressed = pendingShiftUpRef.current;
      const shiftDownPressed = pendingShiftDownRef.current;
      pendingShiftUpRef.current = false;
      pendingShiftDownRef.current = false;

      if (currentPhase === 'countdown') {
        countdownTimerSec -= dt;
        const step = Math.ceil(countdownTimerSec / 0.6);
        if (step !== lastBeepStep && step >= 1 && step <= 3) {
          lastBeepStep = step;
          setCountdownStep(step);
          soundEngine.playCountdownBeep(false);
        }

        stepStagingPhysics(
          player,
          {
            throttle: throttleHeld,
            brake: brakeHeld,
            handbrake: handbrakeHeld,
            steer,
            shiftUpPressed,
            shiftDownPressed,
            tractionControl: tcRef.current,
          },
          dt,
        );

        // Opponent revs gently on line
        opponent.rpm =
          opponent.stats.idleRpm +
          (countdownTimerSec < 0.9 ? opponent.stats.redlineRpm * 0.55 : 500);

        if (countdownTimerSec <= 0) {
          setCountdownStep(0);
          soundEngine.playCountdownBeep(true);
          triggerLaunch(player);
          opponent.rpm = opponent.stats.redlineRpm * 0.68;
          triggerLaunch(opponent);
          phaseRef.current = 'racing';
          setPhase('racing');
          if (player.launchQuality === 'perfect') {
            setShiftBanner('LARGADA PERFEITA!');
            lastBannerKey = 'launch-perfect';
          } else if (player.launchQuality === 'wheelspin') {
            setShiftBanner('PATINANDO NA LARGADA!');
            lastBannerKey = 'launch-spin';
          }
        }
      } else if (currentPhase === 'racing') {
        raceElapsedMs += dt * 1000;

        const prevPlayerGear = player.gear;
        stepRaceCarPhysics(
          player,
          {
            throttle: throttleHeld,
            brake: brakeHeld,
            handbrake: handbrakeHeld,
            steer,
            shiftUpPressed,
            shiftDownPressed,
            tractionControl: tcRef.current,
          },
          dt,
          raceElapsedMs,
        );

        if (player.gear !== prevPlayerGear) {
          soundEngine.playBlowOff(player.boostBar);
        }

        const aiInput = computeAiRaceInput(opponent, difficulty, raceElapsedMs);
        stepRaceCarPhysics(opponent, aiInput, dt, raceElapsedMs);

        // Spawn tire smoke particles from rear wheels on wheelspin or handbrake burnout
        if (player.wheelspinRatio > 0.18 && Math.random() < 0.75) {
          spawnSmokeParticle(
            particles,
            player.positionM * pxPerMeter + 54 * scale,
            playerY + 68 * scale,
            player.wheelspinRatio,
          );
        }
        if (opponent.wheelspinRatio > 0.22 && Math.random() < 0.4) {
          const oppScale = scale * 0.9;
          spawnSmokeParticle(
            particles,
            opponent.positionM * pxPerMeter + 54 * oppScale,
            oppY + 68 * oppScale,
            opponent.wheelspinRatio,
          );
        }

        // Check race completion
        if (player.finished) {
          postFinishTimerSec += dt;
          if ((opponent.finished || postFinishTimerSec >= 1.2) && !completedEmitted) {
            completedEmitted = true;
            soundEngine.stopEngine();

            const playerTimeSec = (player.finishTimeMs ?? raceElapsedMs) / 1000;
            // Estimate opponent ET if they haven't crossed yet
            const oppRemainingM = Math.max(0, QUARTER_MILE_M - opponent.positionM);
            const oppEstExtraMs =
              opponent.finished && opponent.finishTimeMs !== null
                ? 0
                : (oppRemainingM / Math.max(12, opponent.velocityMs)) * 1000;
            const opponentTimeSec =
              ((opponent.finishTimeMs ?? raceElapsedMs + oppEstExtraMs) / 1000);

            const won = playerTimeSec <= opponentTimeSec;
            const rewardMoney = won
              ? difficulty.rewardWin
              : difficulty.rewardParticipation;
            const rewardXp = won ? 180 : 65;
            const isNewRecord =
              bestRecordRef.current === null || playerTimeSec < bestRecordRef.current;

            soundEngine.playFinishFanfare(won);
            const summary: RaceCompletionSummary = {
              won,
              difficultyId,
              playerTimeSec,
              opponentTimeSec,
              trapSpeedKmh: player.trapSpeedKmh ?? Math.round(player.velocityMs * 3.6),
              zeroToHundredSec:
                player.zeroToHundredMs !== null ? player.zeroToHundredMs / 1000 : null,
              reactionTimeMs: player.reactionTimeMs ?? 0,
              rewardMoney,
              rewardXp,
              isNewRecord,
              opponentName: oppSpec.name,
            };

            phaseRef.current = 'finished';
            setPhase('finished');
            setResult(summary);
            onRaceFinishedRef.current(summary);
          }
        }
      }

      // Audio update
      if (currentPhase === 'countdown' || currentPhase === 'racing') {
        soundEngine.updateEngine(
          player.rpm,
          player.stats.redlineRpm,
          throttleHeld,
          player.wheelspinRatio,
        );
      }

      // Sync discrete HUD badges only when changed
      if (player.gear !== lastGear) {
        lastGear = player.gear;
        setGearDisplay(player.gear);
      }
      const spinningNow = player.wheelspinRatio > 0.25 && currentPhase === 'racing';
      if (spinningNow !== lastWheelspinWarn) {
        lastWheelspinWarn = spinningNow;
        setWheelspinWarn(spinningNow);
      }
      const bannerKey =
        player.shiftPenaltyFlashMs > 0 ? player.shiftFeedback : 'none';
      if (bannerKey !== lastBannerKey && currentPhase === 'racing') {
        lastBannerKey = bannerKey;
        if (player.shiftFeedback === 'perfect') setShiftBanner('TROCA PERFEITA!');
        else if (player.shiftFeedback === 'early') setShiftBanner('TROCA PRECOCE!');
        else if (player.shiftFeedback === 'moneyshift') setShiftBanner('CÂMBIO FORÇADO!');
        else if (bannerKey === 'none') setShiftBanner(null);
      }

      // Direct DOM updates for 60Hz HUD gauges (zero React re-renders)
      if (timerTextRef.current) {
        const totalSec = raceElapsedMs / 1000;
        const mins = Math.floor(totalSec / 60);
        const secs = totalSec % 60;
        timerTextRef.current.textContent = `${String(mins).padStart(2, '0')}:${secs
          .toFixed(2)
          .padStart(5, '0')}`;
      }
      if (speedTextRef.current) {
        const kmh = Math.round(player.velocityMs * 3.6);
        speedTextRef.current.textContent = String(kmh);
      }
      if (boostTextRef.current) {
        boostTextRef.current.textContent =
          player.stats.maxBoostBar > 0
            ? `${player.boostBar.toFixed(1)} BAR`
            : 'ASPIRADO';
      }
      if (needleRef.current) {
        // Map 0..10,000 RPM to -125deg .. +125deg
        const rpmThousands = Math.min(10, player.rpm / 1000);
        const deg = -125 + (rpmThousands / 10) * 250;
        needleRef.current.style.transform = `rotate(${deg.toFixed(1)}deg)`;
      }
      if (shiftLightRef.current) {
        const rpmNorm = player.rpm / player.stats.redlineRpm;
        const inShiftWindow = rpmNorm >= 0.83 && player.gear < player.stats.gearRatios.length;
        shiftLightRef.current.style.opacity = inShiftWindow ? '1' : '0.15';
        shiftLightRef.current.style.backgroundColor =
          rpmNorm >= 0.96 ? '#f43f5e' : '#38bdf8';
      }
      if (playerBarRef.current) {
        const pct = Math.min(100, (player.positionM / QUARTER_MILE_M) * 100);
        playerBarRef.current.style.width = `${pct.toFixed(2)}%`;
      }
      if (oppMarkerRef.current) {
        const pct = Math.min(100, (opponent.positionM / QUARTER_MILE_M) * 100);
        oppMarkerRef.current.style.left = `${pct.toFixed(2)}%`;
      }

      // Render Track & Cars on Canvas2D
      const targetCamM = player.positionM - 9;
      cameraOffsetM += (targetCamM - cameraOffsetM) * Math.min(1, dt * 12);
      const scrollPx = cameraOffsetM * pxPerMeter;

      ctx.clearRect(0, 0, w, h);
      drawTokyoNightSkyline(ctx, w, h, scrollPx, roadTopY, now / 1000);

      // Distance markers & Start/Finish gantries (nose of 220px sprite is ~198px)
      const startX = (0 - cameraOffsetM) * pxPerMeter + 198 * scale;
      // Start line white stripe
      if (startX > -100 && startX < w + 100) {
        ctx.fillStyle = 'rgba(248, 250, 252, 0.7)';
        ctx.fillRect(Math.round(startX), roadTopY, 6, h - roadTopY);

        // Christmas Tree gantry
        const treeX = Math.round(startX + 18 * scale);
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(treeX, roadTopY - 88 * scale, 8 * scale, 88 * scale);
        ctx.fillStyle = '#090d16';
        ctx.fillRect(treeX - 4 * scale, roadTopY - 86 * scale, 16 * scale, 48 * scale);
        const lights = [
          {active: currentPhase === 'countdown' && countdownStep <= 3, color: '#fbbf24', y: 78},
          {active: currentPhase === 'countdown' && countdownStep <= 2, color: '#fbbf24', y: 67},
          {active: currentPhase === 'countdown' && countdownStep <= 1, color: '#fbbf24', y: 56},
          {active: currentPhase === 'racing' && raceElapsedMs < 2000, color: '#10b981', y: 44},
        ];
        for (const l of lights) {
          ctx.fillStyle = l.active ? l.color : '#334155';
          ctx.fillRect(
            Math.round(treeX),
            Math.round(roadTopY - l.y * scale),
            Math.round(8 * scale),
            Math.round(7 * scale),
          );
        }
      }

      // 100m, 200m, 300m boards
      for (const markM of [100, 200, 300]) {
        const mx = Math.round((markM - cameraOffsetM) * pxPerMeter + 198 * scale);
        if (mx > -80 && mx < w + 80) {
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(mx, roadTopY - 40 * scale, 26 * scale, 16 * scale);
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(mx, roadTopY - 40 * scale, 26 * scale, 16 * scale);
          ctx.fillStyle = '#e2e8f0';
          ctx.font = `bold ${Math.round(8 * scale)}px monospace`;
          ctx.textAlign = 'center';
          ctx.fillText(`${markM}M`, mx + 13 * scale, roadTopY - 30 * scale);
        }
      }

      // 402m Finish Line Gantry & Checkered Line
      const finishX = Math.round((QUARTER_MILE_M - cameraOffsetM) * pxPerMeter + 198 * scale);
      if (finishX > -120 && finishX < w + 120) {
        // Checkered road strip
        const sq = Math.max(6, Math.round(6 * scale));
        for (let cy = roadTopY; cy < h; cy += sq) {
          for (let cx = 0; cx < 3; cx++) {
            ctx.fillStyle = (Math.floor((cy - roadTopY) / sq) + cx) % 2 === 0 ? '#f8fafc' : '#090d16';
            ctx.fillRect(finishX + cx * sq, cy, sq, sq);
          }
        }
        // Overhead Finish Gantry
        ctx.fillStyle = '#334155';
        ctx.fillRect(finishX, roadTopY - 105 * scale, 6 * scale, 105 * scale);
        ctx.fillStyle = '#e11d48';
        ctx.fillRect(finishX - 24 * scale, roadTopY - 108 * scale, 56 * scale, 18 * scale);
        ctx.fillStyle = '#ffffff';
        ctx.font = `bold ${Math.round(10 * scale)}px monospace`;
        ctx.textAlign = 'center';
        ctx.fillText('FINISH 402M', finishX + 4 * scale, roadTopY - 96 * scale);
      }

      // Draw Opponent Car (upper lane)
      const oppX = (opponent.positionM - cameraOffsetM) * pxPerMeter;
      if (oppX > -320 * scale && oppX < w + 100) {
        drawCarSprite(ctx, oppX, oppY, {
          carId: opponent.carId,
          customization: opponent.customization,
          upgrades: opponent.upgrades,
          wheelAngleRad: opponent.wheelAngleRad,
          speedMs: opponent.velocityMs,
          backfire: opponent.backfireTimerMs > 0,
          pitchRad: opponent.pitchRad,
          scale: scale * 0.9,
          reflection: true,
          headlights: true,
        });
      }

      // Draw Player Car (lower foreground lane, clear above bottom tachometer)
      const playerX = (player.positionM - cameraOffsetM) * pxPerMeter;
      drawCarSprite(ctx, playerX, playerY, {
        carId: player.carId,
        customization: player.customization,
        upgrades: player.upgrades,
        wheelAngleRad: player.wheelAngleRad,
        speedMs: player.velocityMs,
        braking: brakeHeld || handbrakeHeld,
        backfire: player.backfireTimerMs > 0,
        pitchRad: player.pitchRad,
        scale,
        reflection: true,
        headlights: true,
      });

      // Draw pooled tire smoke particles
      stepAndDrawParticles(ctx, particles, dt, cameraOffsetM, pxPerMeter);

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      soundEngine.stopEngine();
    };
  }, [raceRunKey, difficulty, save.selectedCarId, playerProgress.customization, playerProgress.upgrades, difficultyId]);

  // Zero-delay independent Pointer Events handlers (pointerdown activates; pointerup/cancel/leave deactivates ONLY its pointerId)
  const bindHoldControl = (
    key: 'throttle' | 'brake' | 'handbrake' | 'steerLeft' | 'steerRight',
  ) => ({
    ref: (el: HTMLButtonElement | null) => {
      btnRefs.current[key] = el;
    },
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      soundEngine.unlock();
      soundEngine.startEngine();
      pointerSetsRef.current[key].add(e.pointerId);
      syncButtonActive(key);
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      pointerSetsRef.current[key].delete(e.pointerId);
      syncButtonActive(key);
    },
    onPointerCancel: (e: React.PointerEvent<HTMLButtonElement>) => {
      pointerSetsRef.current[key].delete(e.pointerId);
      syncButtonActive(key);
    },
    onPointerLeave: (e: React.PointerEvent<HTMLButtonElement>) => {
      if (pointerSetsRef.current[key].delete(e.pointerId)) {
        syncButtonActive(key);
      }
    },
  });

  const bindTapShift = (dir: 'up' | 'down') => {
    const key: ControlKey = dir === 'up' ? 'shiftUp' : 'shiftDown';
    return {
      ref: (el: HTMLButtonElement | null) => {
        btnRefs.current[key] = el;
      },
      onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
        e.preventDefault();
        soundEngine.unlock();
        soundEngine.startEngine();
        if (!pointerSetsRef.current[key].has(e.pointerId)) {
          if (dir === 'up') pendingShiftUpRef.current = true;
          else pendingShiftDownRef.current = true;
        }
        pointerSetsRef.current[key].add(e.pointerId);
        syncButtonActive(key);
      },
      onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
        e.preventDefault();
        pointerSetsRef.current[key].delete(e.pointerId);
        syncButtonActive(key);
      },
      onPointerCancel: (e: React.PointerEvent<HTMLButtonElement>) => {
        pointerSetsRef.current[key].delete(e.pointerId);
        syncButtonActive(key);
      },
      onPointerLeave: (e: React.PointerEvent<HTMLButtonElement>) => {
        if (pointerSetsRef.current[key].delete(e.pointerId)) {
          syncButtonActive(key);
        }
      },
    };
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#060913] select-none">
      {/* 2D Drag Strip Canvas */}
      <canvas
        ref={canvasRef}
        data-testid="race-canvas"
        className="absolute inset-0 h-full w-full block"
      />

      {/* Pointer-pass-through HUD Overlay */}
      <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3 sm:p-4">
        {/* TOP HUD BAR: Chronometer + 402m Progress + Utility Buttons */}
        <div className="flex items-start justify-between gap-2">
          {/* Left: Car & Difficulty info */}
          <div className="hidden sm:flex flex-col rounded border border-slate-700/80 bg-[#080d18]/85 px-3 py-1.5">
            <span className="font-pixel text-[11px] text-sky-300">
              {playerSpec.shortName}
            </span>
            <span className="font-hud text-[11px] text-slate-400">
              {difficulty.label} · 402m
            </span>
          </div>

          {/* Center: Chronometer & Progress Bar matching reference #3 */}
          <div className="flex flex-col items-center gap-1.5 mx-auto">
            <div className="rounded border border-slate-600/80 bg-[#080d18]/92 px-4 py-1 shadow-lg">
              <span
                ref={timerTextRef}
                className="font-hud text-lg sm:text-2xl font-extrabold tracking-wider text-white"
              >
                00:00.00
              </span>
            </div>

            <div className="relative h-3.5 w-56 sm:w-80 rounded-sm border border-slate-600 bg-[#090d16]/90 overflow-hidden">
              <div
                ref={playerBarRef}
                className="h-full bg-sky-500 transition-none"
                style={{width: '0%'}}
              />
              {/* Opponent Marker */}
              <div
                ref={oppMarkerRef}
                className="absolute top-0 bottom-0 w-1.5 bg-rose-500 shadow-[0_0_6px_#f43f5e]"
                style={{left: '0%'}}
              />
            </div>
          </div>

          {/* Right: TC, Mute, Pause */}
          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleTractionControl();
              }}
              aria-label="Controle de tração"
              className={`flex h-10 items-center gap-1 rounded border px-2.5 text-[11px] font-bold transition cursor-pointer ${
                save.tractionControl
                  ? 'border-emerald-400 bg-emerald-950/85 text-emerald-300'
                  : 'border-slate-700 bg-[#080d18]/90 text-slate-400 hover:text-slate-200'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>TC {save.tractionControl ? 'ON' : 'OFF'}</span>
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              aria-label={save.muted ? 'Ativar som' : 'Silenciar som'}
              className="flex h-10 w-10 items-center justify-center rounded border border-slate-700 bg-[#080d18]/90 text-slate-200 hover:border-sky-400 cursor-pointer"
            >
              {save.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                if (phase === 'paused') {
                  phaseRef.current = 'racing';
                  setPhase('racing');
                  soundEngine.startEngine();
                } else if (phase !== 'finished') {
                  phaseRef.current = 'paused';
                  setPhase('paused');
                  soundEngine.stopEngine();
                }
              }}
              aria-label="Pausar corrida"
              className="flex h-10 w-10 items-center justify-center rounded border border-slate-700 bg-[#080d18]/90 text-slate-200 hover:border-sky-400 cursor-pointer"
            >
              <Pause className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* CENTER FEEDBACK: Countdown Tree / Shift Banner / Wheelspin Warning */}
        <div className="flex flex-col items-center justify-center gap-2">
          {phase === 'countdown' && (
            <div className="rounded border-2 border-amber-400/80 bg-[#080d18]/90 px-6 py-2 text-center shadow-2xl">
              <div className="font-pixel text-2xl sm:text-4xl text-amber-300">
                {countdownStep > 0 ? countdownStep : 'VAI!'}
              </div>
              <div className="text-[11px] font-bold tracking-wider text-slate-300 mt-1">
                SEGURE ACELERAR PARA ENCHER O GIRO
              </div>
            </div>
          )}

          {shiftBanner && phase === 'racing' && (
            <div className="rounded border border-sky-400/70 bg-[#080d18]/90 px-4 py-1 font-pixel text-xs sm:text-sm text-sky-300 shadow-lg">
              {shiftBanner}
            </div>
          )}

          {wheelspinWarn && phase === 'racing' && (
            <div className="rounded border border-rose-500/80 bg-rose-950/90 px-3 py-1 font-pixel text-[11px] text-rose-200">
              PATINANDO · SEM TRAÇÃO!
            </div>
          )}
        </div>

        {/* BOTTOM HUD & ZERO-DELAY MULTITOUCH CONTROLS */}
        <div className="flex items-end justify-between gap-2">
          {/* Bottom-Left: BRAKE + HANDBRAKE + STEERING (Simultaneous Pointer Events) */}
          <div className="pointer-events-auto flex items-end gap-1.5 sm:gap-2">
            <button
              type="button"
              aria-label="Freio"
              data-active="false"
              {...bindHoldControl('brake')}
              className="touch-none select-none transition-none flex h-14 w-18 sm:h-20 sm:w-24 flex-col items-center justify-center rounded border-2 border-slate-500 bg-[#0c1220]/90 font-pixel text-[11px] sm:text-sm text-slate-200 hover:border-rose-400 data-[active=true]:border-rose-400 data-[active=true]:bg-rose-600/85 data-[active=true]:text-white cursor-pointer"
            >
              <span>FREIO</span>
              <span className="font-sans text-[9px] text-slate-400 mt-0.5">[S / ←]</span>
            </button>

            <button
              type="button"
              aria-label="Freio de mão"
              data-active="false"
              {...bindHoldControl('handbrake')}
              className="touch-none select-none transition-none flex h-12 w-14 sm:h-16 sm:w-20 flex-col items-center justify-center rounded border-2 border-amber-500/70 bg-[#120e09]/92 font-pixel text-[10px] sm:text-xs text-amber-300 hover:border-amber-400 data-[active=true]:border-amber-300 data-[active=true]:bg-amber-600/85 data-[active=true]:text-white cursor-pointer"
            >
              <span>MÃO</span>
              <span className="font-sans text-[9px] text-amber-200/70 mt-0.5">[C]</span>
            </button>

            <div className="flex items-end gap-1">
              <button
                type="button"
                aria-label="Direção esquerda"
                data-active="false"
                {...bindHoldControl('steerLeft')}
                className="touch-none select-none transition-none flex h-12 w-11 sm:h-14 sm:w-12 flex-col items-center justify-center rounded border-2 border-slate-600 bg-[#0b1324]/92 text-slate-200 hover:border-sky-400 data-[active=true]:border-sky-300 data-[active=true]:bg-sky-600/70 data-[active=true]:text-white cursor-pointer"
              >
                <span className="text-sm leading-none">◀</span>
                <span className="font-hud text-[9px] font-bold">[A]</span>
              </button>
              <button
                type="button"
                aria-label="Direção direita"
                data-active="false"
                {...bindHoldControl('steerRight')}
                className="touch-none select-none transition-none flex h-12 w-11 sm:h-14 sm:w-12 flex-col items-center justify-center rounded border-2 border-slate-600 bg-[#0b1324]/92 text-slate-200 hover:border-sky-400 data-[active=true]:border-sky-300 data-[active=true]:bg-sky-600/70 data-[active=true]:text-white cursor-pointer"
              >
                <span className="text-sm leading-none">▶</span>
                <span className="font-hud text-[9px] font-bold">[D]</span>
              </button>
            </div>
          </div>

          {/* Bottom-Center: Analog Tachometer + Speedometer + Gear */}
          <div className="flex items-end gap-1.5 sm:gap-3">
            {/* Analog Tachometer Dial */}
            <div className="relative h-22 w-22 sm:h-34 sm:w-34 shrink-0">
              <svg viewBox="0 0 140 140" className="h-full w-full drop-shadow-xl">
                <circle
                  cx="70"
                  cy="70"
                  r="64"
                  fill="#0a0f1c"
                  stroke="#475569"
                  strokeWidth="4"
                />
                {/* Redline zone arc (8 to 10) */}
                <path
                  d="M 116 40 A 52 52 0 0 1 112 102"
                  fill="none"
                  stroke="#e11d48"
                  strokeWidth="7"
                  strokeLinecap="butt"
                />
                {/* Tick marks 0..10 */}
                {Array.from({length: 11}, (_, n) => {
                  const deg = -125 + (n / 10) * 250;
                  const rad = ((deg - 90) * Math.PI) / 180;
                  const x1 = 70 + Math.cos(rad) * 46;
                  const y1 = 70 + Math.sin(rad) * 46;
                  const x2 = 70 + Math.cos(rad) * 56;
                  const y2 = 70 + Math.sin(rad) * 56;
                  const tx = 70 + Math.cos(rad) * 35;
                  const ty = 70 + Math.sin(rad) * 35;
                  return (
                    <g key={n}>
                      <line
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke={n >= 8 ? '#fb7185' : '#e2e8f0'}
                        strokeWidth="2"
                      />
                      <text
                        x={tx}
                        y={ty + 3}
                        textAnchor="middle"
                        fontSize="9"
                        fontFamily="JetBrains Mono, monospace"
                        fontWeight="700"
                        fill={n >= 8 ? '#fb7185' : '#cbd5e1'}
                      >
                        {n}
                      </text>
                    </g>
                  );
                })}

                <text
                  x="70"
                  y="54"
                  textAnchor="middle"
                  fontSize="7"
                  fontFamily="JetBrains Mono, monospace"
                  fill="#94a3b8"
                >
                  x1000 RPM
                </text>

                {/* Animated Needle */}
                <g
                  ref={needleRef}
                  style={{
                    transformOrigin: '70px 70px',
                    transform: 'rotate(-125deg)',
                  }}
                >
                  <polygon points="68,74 72,74 70,18" fill="#ef4444" />
                  <circle cx="70" cy="70" r="6" fill="#e2e8f0" />
                </g>
              </svg>

              {/* Shift Light LED */}
              <div
                ref={shiftLightRef}
                className="absolute top-1.5 right-2 h-3 w-3 sm:h-3.5 sm:w-3.5 rounded-full border border-white/40 transition-none"
                style={{opacity: 0.15, backgroundColor: '#38bdf8'}}
                title="Luz de Troca"
              />

              {/* Digital Speedometer + Boost pill inside lower dial */}
              <div className="absolute inset-x-2.5 sm:inset-x-3 bottom-1 rounded border border-slate-600 bg-[#080d18]/95 px-1.5 py-0.5 text-center">
                <div className="font-hud text-sm sm:text-xl font-extrabold leading-none text-white">
                  <span ref={speedTextRef}>0</span>
                </div>
                <div className="flex items-center justify-between text-[8px] sm:text-[9px] font-hud text-slate-400 mt-0.5">
                  <span>KM/H</span>
                  <span ref={boostTextRef} className="text-sky-300">
                    0.0 BAR
                  </span>
                </div>
              </div>
            </div>

            {/* Large Cyan Gear Indicator */}
            <div className="flex h-14 w-12 sm:h-20 sm:w-16 flex-col items-center justify-center rounded border-2 border-slate-600 bg-[#080d18]/95 shadow-xl">
              <span className="text-[8px] sm:text-[9px] font-bold tracking-wider text-slate-400">
                MARCHA
              </span>
              <span className="font-pixel text-xl sm:text-3xl text-sky-300 leading-none mt-0.5">
                {gearDisplay === 0 ? 'N' : gearDisplay}
              </span>
            </div>
          </div>

          {/* Bottom-Right: Gear Up/Down + ACCEL Pedal (True Multitouch!) */}
          <div className="pointer-events-auto flex items-end gap-1.5 sm:gap-2.5">
            <div className="flex flex-col gap-1.5">
              <button
                type="button"
                aria-label="Subir marcha"
                data-active="false"
                {...bindTapShift('up')}
                className="touch-none select-none transition-none flex h-10 w-13 sm:h-14 sm:w-16 flex-col items-center justify-center rounded border-2 border-sky-500/70 bg-[#0b1324]/92 text-sky-300 hover:bg-sky-500/20 data-[active=true]:border-sky-300 data-[active=true]:bg-sky-500/60 data-[active=true]:text-white cursor-pointer"
              >
                <span className="text-base sm:text-lg leading-none">▲</span>
                <span className="font-hud text-[9px] font-bold">[E / ↑]</span>
              </button>
              <button
                type="button"
                aria-label="Reduzir marcha"
                data-active="false"
                {...bindTapShift('down')}
                className="touch-none select-none transition-none flex h-10 w-13 sm:h-14 sm:w-16 flex-col items-center justify-center rounded border-2 border-slate-600 bg-[#0b1324]/92 text-slate-300 hover:border-amber-400 data-[active=true]:border-amber-300 data-[active=true]:bg-amber-500/60 data-[active=true]:text-white cursor-pointer"
              >
                <span className="text-base sm:text-lg leading-none">▼</span>
                <span className="font-hud text-[9px] font-bold">[Q / ↓]</span>
              </button>
            </div>

            <button
              type="button"
              aria-label="Acelerar"
              data-active="false"
              {...bindHoldControl('throttle')}
              className="touch-none select-none transition-none flex h-22 w-20 sm:h-28 sm:w-26 flex-col items-center justify-center rounded border-2 border-emerald-500 bg-[#091c18]/92 font-pixel text-xs sm:text-sm text-emerald-300 hover:bg-emerald-500/20 data-[active=true]:border-emerald-300 data-[active=true]:bg-emerald-600/85 data-[active=true]:text-white data-[active=true]:shadow-[0_0_20px_rgba(16,185,129,0.5)] cursor-pointer"
            >
              <span>ACEL</span>
              <span className="font-sans text-[10px] text-emerald-200/80 mt-1">
                [W / →]
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* PAUSE MODAL */}
      {phase === 'paused' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-sm rounded-lg border-2 border-sky-400/70 bg-[#0b1120] p-6 shadow-2xl text-center space-y-4">
            <h2 className="font-pixel text-lg text-sky-300">CORRIDA PAUSADA</h2>
            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => {
                  phaseRef.current = 'racing';
                  setPhase('racing');
                  soundEngine.startEngine();
                }}
                className="flex min-h-[46px] items-center justify-center gap-2 rounded border-2 border-emerald-400 bg-emerald-950/60 font-pixel text-xs text-emerald-200 hover:bg-emerald-500/20 cursor-pointer"
              >
                <Play className="h-4 w-4" />
                <span>RETOMAR</span>
              </button>
              <button
                type="button"
                onClick={handleRestart}
                className="flex min-h-[46px] items-center justify-center gap-2 rounded border border-slate-600 bg-slate-900 font-pixel text-xs text-slate-200 hover:border-sky-400 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                <span>REINICIAR</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.stopEngine();
                  onExitToMenu();
                }}
                className="flex min-h-[46px] items-center justify-center rounded border border-rose-700/70 bg-rose-950/50 font-pixel text-xs text-rose-200 hover:bg-rose-500/20 cursor-pointer"
              >
                SAIR PARA MENU
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FINISH RESULT MODAL */}
      {phase === 'finished' && result && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-md rounded-lg border-2 border-slate-700 bg-[#0b1120] p-5 sm:p-6 shadow-2xl space-y-4">
            <div className="text-center">
              <h2
                className={`font-pixel text-2xl sm:text-3xl ${
                  result.won ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {result.won ? 'VITÓRIA!' : 'DERROTA'}
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                {difficulty.label} · Contra {result.opponentName}
              </p>
              {result.isNewRecord && (
                <div className="mt-2 inline-block rounded border border-amber-400/70 bg-amber-950/80 px-2.5 py-0.5 font-pixel text-[10px] text-amber-300">
                  NOVO RECORDE DO CARRO!
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5 rounded border border-slate-800 bg-[#080c16] p-3 text-xs">
              <div>
                <div className="text-slate-400">Seu Tempo (402m)</div>
                <div className="font-hud text-base font-extrabold text-sky-300">
                  {result.playerTimeSec.toFixed(2)}s
                </div>
              </div>
              <div>
                <div className="text-slate-400">Adversário (402m)</div>
                <div className="font-hud text-base font-extrabold text-rose-300">
                  {result.opponentTimeSec.toFixed(2)}s
                </div>
              </div>
              <div>
                <div className="text-slate-400">Velocidade Final</div>
                <div className="font-hud text-sm font-bold text-slate-100">
                  {result.trapSpeedKmh} km/h
                </div>
              </div>
              <div>
                <div className="text-slate-400">0–100 km/h · Reação</div>
                <div className="font-hud text-sm font-bold text-slate-100">
                  {result.zeroToHundredSec !== null
                    ? `${result.zeroToHundredSec.toFixed(2)}s`
                    : '--'}{' '}
                  · {result.reactionTimeMs}ms
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between rounded border border-amber-500/40 bg-amber-950/30 px-4 py-2.5">
              <span className="text-xs font-bold text-amber-200">
                Premiação da Corrida
              </span>
              <span className="font-hud text-base font-extrabold text-amber-400">
                + R$ {result.rewardMoney.toLocaleString('pt-BR')} · +{result.rewardXp} XP
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                data-start="true"
                onClick={handleRestart}
                className="flex min-h-[46px] items-center justify-center gap-1.5 rounded border-2 border-emerald-400 bg-emerald-950/60 px-3 py-2 font-pixel text-xs text-emerald-200 hover:bg-emerald-500/20 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>REVANCHE</span>
              </button>
              <button
                type="button"
                onClick={onOpenWorkshop}
                className="flex min-h-[46px] items-center justify-center gap-1.5 rounded border border-rose-500/80 bg-rose-950/50 px-3 py-2 font-pixel text-xs text-rose-200 hover:bg-rose-500/20 cursor-pointer"
              >
                <Wrench className="h-3.5 w-3.5" />
                <span>OFICINA</span>
              </button>
              <button
                type="button"
                onClick={onExitToMenu}
                className="flex min-h-[46px] items-center justify-center rounded border border-slate-600 bg-slate-900 px-3 py-2 font-pixel text-xs text-slate-200 hover:border-sky-400 cursor-pointer"
              >
                MENU
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
