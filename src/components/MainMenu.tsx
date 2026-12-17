import React, {useEffect, useRef} from 'react';
import {ChevronLeft, ChevronRight, Volume2, VolumeX} from 'lucide-react';
import {CAR_SPECS, DIFFICULTIES} from '../game/cars';
import {drawCarSprite} from '../game/carRenderer';
import {checkDifficultyEligibility, computeEffectiveCarStats} from '../game/physics';
import {drawTokyoNightSkyline} from '../game/sceneRenderer';
import {getPlayerLevel} from '../game/storage';
import type {CarId, DifficultyId, SaveState} from '../game/types';
import {PWAInstallButton} from './PWAInstallButton';

interface MainMenuProps {
  save: SaveState;
  onSelectCar: (id: CarId) => void;
  onPlay: () => void;
  onOpenGarage: () => void;
  onOpenWorkshop: () => void;
  onOpenDifficulty: () => void;
  onToggleMute: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  save,
  onSelectCar,
  onPlay,
  onOpenGarage,
  onOpenWorkshop,
  onOpenDifficulty,
  onToggleMute,
}) => {
  const bgCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const selectedIndex = CAR_SPECS.findIndex((c) => c.id === save.selectedCarId);
  const safeIndex = selectedIndex >= 0 ? selectedIndex : 0;
  const selectedSpec = CAR_SPECS[safeIndex];
  const selectedProgress = save.cars[selectedSpec.id];
  const stats = computeEffectiveCarStats(selectedSpec, selectedProgress.upgrades);
  const activeDiff =
    DIFFICULTIES.find((d) => d.id === save.selectedDifficulty) ?? DIFFICULTIES[0];
  const eligibility = checkDifficultyEligibility(
    selectedSpec,
    selectedProgress.upgrades,
    activeDiff.id,
  );
  const levelInfo = getPlayerLevel(save.xp);

  const stepCar = (delta: number) => {
    const nextIdx = (safeIndex + delta + CAR_SPECS.length) % CAR_SPECS.length;
    onSelectCar(CAR_SPECS[nextIdx].id);
  };

  // Animated night Tokyo street + car showcase canvas
  useEffect(() => {
    const canvas = bgCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const start = performance.now();

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const targetW = Math.min(1280, Math.max(640, Math.floor(rect.width)));
      const aspect = rect.height / Math.max(1, rect.width);
      canvas.width = targetW;
      canvas.height = Math.max(360, Math.floor(targetW * aspect));
    };
    resize();
    window.addEventListener('resize', resize);

    const drawFrame = (now: number) => {
      const t = (now - start) / 1000;
      const w = canvas.width;
      const h = canvas.height;
      const isShort = h < 480;
      const roadTopY = Math.round(h * (isShort ? 0.44 : 0.56));

      ctx.clearRect(0, 0, w, h);
      drawTokyoNightSkyline(ctx, w, h, 0, roadTopY, t);

      // Draw neighbor + selected cars along the wet Tokyo street (SPRITE_W = 220)
      const scale = Math.max(0.88, Math.min(1.75, isShort ? w / 860 : w / 760));
      const carW = 220 * scale;
      const carSpacing = carW * 1.06;
      const centerX = w / 2 - carW / 2;
      const carY = roadTopY - 12 * scale;

      for (let offset = -1; offset <= 1; offset++) {
        const idx = (safeIndex + offset + CAR_SPECS.length) % CAR_SPECS.length;
        const spec = CAR_SPECS[idx];
        const prog = save.cars[spec.id];
        const x = centerX + offset * carSpacing;

        ctx.save();
        ctx.globalAlpha = offset === 0 ? 1 : 0.62;
        drawCarSprite(ctx, x, carY, {
          carId: spec.id,
          customization: prog.customization,
          upgrades: prog.upgrades,
          scale,
          reflection: true,
          headlights: offset === 0,
        });
        ctx.restore();

        // Crisp double-stroke cyan selection frame around active car
        if (offset === 0) {
          const pad = 8 * scale;
          const fx = Math.round(x - pad * 0.3);
          const fy = Math.round(carY + 12 * scale);
          const fw = Math.round(carW + pad * 0.6);
          const fh = Math.round(62 * scale);

          ctx.save();
          ctx.strokeStyle = 'rgba(6, 182, 212, 0.35)';
          ctx.lineWidth = Math.max(4, scale * 2.8);
          ctx.strokeRect(fx, fy, fw, fh);
          ctx.strokeStyle = '#22d3ee';
          ctx.lineWidth = Math.max(2, scale * 1.3);
          ctx.strokeRect(fx, fy, fw, fh);

          // Top cyan triangle pointer
          ctx.fillStyle = '#22d3ee';
          ctx.beginPath();
          ctx.moveTo(w / 2, fy - 4 * scale);
          ctx.lineTo(w / 2 - 7 * scale, fy - 12 * scale);
          ctx.lineTo(w / 2 + 7 * scale, fy - 12 * scale);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      }

      rafId = requestAnimationFrame(drawFrame);
    };

    rafId = requestAnimationFrame(drawFrame);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [safeIndex, save.cars]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#080b12]">
      {/* Live Tokyo Street Canvas */}
      <canvas
        ref={bgCanvasRef}
        data-testid="menu-street-canvas"
        className="absolute inset-0 h-full w-full block"
      />

      {/* Contrast scrims for UI legibility */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-[#060913]/90 via-[#060913]/55 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-[#060913]/95 via-[#060913]/70 to-transparent" />

      {/* Interactive Overlay */}
      <div className="relative z-10 flex h-full w-full flex-col justify-between px-4 py-3 sm:px-6 sm:py-4">
        {/* Top Row: Balance, Brand Lockup, XP & PWA Install */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="rounded border border-slate-700/80 bg-[#0b1120]/90 px-3 py-1.5 shadow-lg">
              <span className="font-hud text-sm sm:text-base font-extrabold text-amber-400">
                R$ {save.money.toLocaleString('pt-BR')}
              </span>
            </div>
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={save.muted ? 'Ativar som' : 'Silenciar som'}
              className="flex h-10 w-10 items-center justify-center rounded border border-slate-700/80 bg-[#0b1120]/90 text-slate-200 hover:border-sky-400 hover:text-sky-300 transition cursor-pointer"
            >
              {save.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
          </div>

          {/* Center Title Emblem */}
          <div className="flex flex-col items-center text-center">
            <svg
              viewBox="0 0 420 74"
              className="h-12 sm:h-16 w-auto drop-shadow-[0_4px_14px_rgba(6,182,212,0.45)]"
              aria-label="Tokyo Street Drag"
            >
              <defs>
                <linearGradient id="tokyoGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#67e8f9" />
                  <stop offset="100%" stopColor="#0284c7" />
                </linearGradient>
                <linearGradient id="dragGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#fb7185" />
                  <stop offset="100%" stopColor="#dc2626" />
                </linearGradient>
              </defs>
              <text
                x="210"
                y="30"
                textAnchor="middle"
                fontFamily="'Silkscreen', monospace"
                fontWeight="700"
                fontSize="28"
                fontStyle="italic"
                fill="url(#tokyoGrad)"
                stroke="#090d16"
                strokeWidth="5"
                paintOrder="stroke fill"
                letterSpacing="3"
              >
                TOKYO
              </text>
              <text
                x="210"
                y="60"
                textAnchor="middle"
                fontFamily="'Silkscreen', monospace"
                fontWeight="700"
                fontSize="27"
                fontStyle="italic"
                fill="url(#dragGrad)"
                stroke="#090d16"
                strokeWidth="5"
                paintOrder="stroke fill"
                letterSpacing="2"
              >
                STREET DRAG
              </text>
            </svg>
            <p className="font-pixel text-[10px] sm:text-xs tracking-[0.22em] text-slate-300">
              SELEÇÃO DE CARRO · {safeIndex + 1}/{CAR_SPECS.length}
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <PWAInstallButton />
            <div className="rounded border border-slate-700/80 bg-[#0b1120]/90 px-3 py-1.5 text-right shadow-lg">
              <div className="font-pixel text-xs text-slate-100">
                LVL {levelInfo.level}
              </div>
              <div className="mt-1 h-1.5 w-20 overflow-hidden rounded-sm bg-slate-800">
                <div
                  className="h-full bg-emerald-400 transition-all"
                  style={{width: `${Math.round(levelInfo.progress * 100)}%`}}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Middle Row: Left / Right Carousel Arrows */}
        <div className="flex items-center justify-between px-1 sm:px-4">
          <button
            type="button"
            onClick={() => stepCar(-1)}
            aria-label="Carro anterior"
            className="flex h-12 w-12 items-center justify-center rounded border border-slate-600/80 bg-[#0b1120]/85 text-white hover:border-sky-400 hover:text-sky-300 active:scale-95 transition cursor-pointer"
          >
            <ChevronLeft className="h-7 w-7" />
          </button>

          <button
            type="button"
            onClick={() => stepCar(1)}
            aria-label="Próximo carro"
            className="flex h-12 w-12 items-center justify-center rounded border border-slate-600/80 bg-[#0b1120]/85 text-white hover:border-sky-400 hover:text-sky-300 active:scale-95 transition cursor-pointer"
          >
            <ChevronRight className="h-7 w-7" />
          </button>
        </div>

        {/* Bottom Section: Selected Car Specs + Quick Dots + 4 Arcade Menu Buttons */}
        <div className="flex flex-col items-center gap-2.5">
          {/* Selected Car Telemetry Strip */}
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded border border-slate-700/80 bg-[#0b1120]/90 px-4 py-1.5 text-xs sm:text-sm shadow-lg">
            <span className="font-bold tracking-wide text-white">
              {selectedSpec.name}
            </span>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <span className="font-hud font-bold text-sky-300">
              {stats.hp} CV
            </span>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <span className="font-hud text-slate-200">{stats.torqueNm} Nm</span>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <span className="font-hud text-slate-200">{stats.weightKg} kg</span>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <span className="font-hud font-semibold text-amber-300">
              {stats.drivetrain} · {stats.gearRatios.length}M
            </span>
            <span className="text-slate-600 hidden sm:inline" aria-hidden="true">·</span>
            <span className="font-hud text-slate-300 hidden sm:inline">
              Vmax {stats.estimatedTopSpeedKmh} km/h
            </span>
            {selectedProgress.bestQuarterMileSec !== null && (
              <>
                <span className="text-slate-600 hidden md:inline" aria-hidden="true">·</span>
                <span className="font-hud text-emerald-400 hidden md:inline">
                  Recorde 402m: {selectedProgress.bestQuarterMileSec.toFixed(2)}s
                </span>
              </>
            )}
          </div>

          {/* 10 Car Direct Jump Buttons (single-line horizontal scroll on narrow/landscape mobile) */}
          <div className="tokyo-scroll flex max-w-full items-center gap-1.5 overflow-x-auto px-1 pb-0.5">
            {CAR_SPECS.map((car) => {
              const active = car.id === selectedSpec.id;
              return (
                <button
                  key={car.id}
                  type="button"
                  onClick={() => onSelectCar(car.id)}
                  className={`px-2 py-1 text-[10px] sm:text-[11px] font-bold rounded border transition cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                      : 'border-slate-800 bg-[#0b1120]/80 text-slate-400 hover:border-slate-600 hover:text-slate-200'
                  }`}
                >
                  {car.shortName}
                </button>
              );
            })}
          </div>

          {/* Warning if car does not qualify for currently selected difficulty */}
          {!eligibility.allowed && (
            <div className="text-[11px] sm:text-xs font-semibold text-amber-300 bg-amber-950/85 border border-amber-500/50 rounded px-3 py-0.5">
              {activeDiff.label}: {eligibility.reasons[0]}
            </div>
          )}

          {/* 4 Main Arcade Action Buttons matching reference */}
          <div className="grid w-full max-w-3xl grid-cols-4 gap-2 sm:gap-3">
            <button
              type="button"
              data-start="true"
              onClick={onPlay}
              className="min-h-[42px] sm:min-h-[48px] rounded border-2 border-emerald-400 bg-[#091c18]/90 px-2 sm:px-4 py-1.5 sm:py-2.5 font-pixel text-xs sm:text-base text-emerald-300 shadow-[0_0_14px_rgba(16,185,129,0.28)] hover:bg-emerald-500/20 active:scale-[0.98] transition cursor-pointer whitespace-nowrap"
            >
              JOGAR
            </button>
            <button
              type="button"
              onClick={onOpenGarage}
              className="min-h-[42px] sm:min-h-[48px] rounded border-2 border-sky-400 bg-[#0a1628]/90 px-2 sm:px-4 py-1.5 sm:py-2.5 font-pixel text-xs sm:text-base text-sky-300 shadow-[0_0_14px_rgba(56,189,248,0.25)] hover:bg-sky-500/20 active:scale-[0.98] transition cursor-pointer whitespace-nowrap"
            >
              GARAGEM
            </button>
            <button
              type="button"
              onClick={onOpenWorkshop}
              className="min-h-[42px] sm:min-h-[48px] rounded border-2 border-rose-500 bg-[#230b14]/90 px-2 sm:px-4 py-1.5 sm:py-2.5 font-pixel text-xs sm:text-base text-rose-300 shadow-[0_0_14px_rgba(244,63,94,0.25)] hover:bg-rose-500/20 active:scale-[0.98] transition cursor-pointer whitespace-nowrap"
            >
              OFICINA
            </button>
            <button
              type="button"
              onClick={onOpenDifficulty}
              className="min-h-[42px] sm:min-h-[48px] rounded border-2 border-purple-400 bg-[#180d28]/90 px-2 sm:px-4 py-1.5 sm:py-2.5 font-pixel text-[11px] sm:text-base text-purple-300 shadow-[0_0_14px_rgba(168,85,247,0.25)] hover:bg-purple-500/20 active:scale-[0.98] transition cursor-pointer whitespace-nowrap flex flex-col items-center justify-center leading-tight"
            >
              <span>DIFICULDADE</span>
              <span className="font-sans text-[9px] sm:text-[10px] font-bold text-purple-200/80">
                {activeDiff.label}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
