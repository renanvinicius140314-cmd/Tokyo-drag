import React from 'react';
import {AlertTriangle, ArrowLeft, CheckCircle2, Flag, Wrench} from 'lucide-react';
import {CAR_MAP, DIFFICULTIES} from '../game/cars';
import {checkDifficultyEligibility, computeEffectiveCarStats} from '../game/physics';
import type {DifficultyId, SaveState} from '../game/types';
import {PixelCarCanvas} from './PixelCarCanvas';

interface DifficultyScreenProps {
  save: SaveState;
  onBack: () => void;
  onSelectDifficulty: (id: DifficultyId) => void;
  onStartRace: (id: DifficultyId) => void;
  onOpenWorkshop: () => void;
}

export const DifficultyScreen: React.FC<DifficultyScreenProps> = ({
  save,
  onBack,
  onSelectDifficulty,
  onStartRace,
  onOpenWorkshop,
}) => {
  const spec = CAR_MAP[save.selectedCarId];
  const progress = save.cars[spec.id];
  const stats = computeEffectiveCarStats(spec, progress.upgrades);

  return (
    <div className="flex h-full w-full flex-col bg-[#080b12] text-slate-100">
      {/* Header */}
      <header className="flex items-center justify-between gap-3 border-b border-slate-800 bg-[#0b1120] px-4 py-2.5">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="flex min-h-[40px] items-center gap-1.5 rounded border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-bold text-slate-200 hover:border-sky-400 hover:text-sky-300 transition cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>VOLTAR</span>
          </button>
          <div>
            <h1 className="font-pixel text-xs sm:text-sm text-purple-300">
              SELEÇÃO DE DIFICULDADE
            </h1>
            <p className="font-hud text-[11px] text-slate-400">
              {spec.name} · {stats.hp} CV · {stats.weightKg} kg
            </p>
          </div>
        </div>

        <div className="rounded border border-slate-700 bg-slate-900 px-3 py-1.5 font-hud text-sm font-extrabold text-amber-400">
          R$ {save.money.toLocaleString('pt-BR')}
        </div>
      </header>

      {/* Content */}
      <div className="tokyo-scroll flex-1 overflow-y-auto p-3 sm:p-6 flex flex-col gap-3 max-w-6xl w-full mx-auto">
        {/* Selected Car Compact Strip */}
        <div className="flex flex-col min-[480px]:flex-row items-center justify-between gap-3 rounded border border-slate-800 bg-[#0b1120] px-4 py-2.5">
          <div className="flex items-center gap-4">
            <div className="w-32 shrink-0">
              <PixelCarCanvas
                carId={spec.id}
                customization={progress.customization}
                upgrades={progress.upgrades}
                scale={1.0}
                reflection={false}
              />
            </div>
            <div>
              <div className="text-sm sm:text-base font-bold text-white">
                {spec.name}
              </div>
              <div className="font-hud text-xs text-slate-300 mt-0.5">
                {stats.hp} CV · {stats.torqueNm} Nm · {stats.weightKg} kg · {stats.drivetrain}
              </div>
              <div className="font-hud text-[11px] text-slate-400 mt-0.5">
                Motor Nv {progress.upgrades.motor} · Turbo Nv {progress.upgrades.turbo} · Suspensão Nv {progress.upgrades.suspension} · Pneus Nv {progress.upgrades.tires}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenWorkshop}
            className="flex min-h-[42px] items-center gap-2 rounded border border-rose-500/80 bg-rose-950/60 px-4 py-2 text-xs font-bold text-rose-200 hover:bg-rose-500/20 transition cursor-pointer whitespace-nowrap"
          >
            <Wrench className="h-4 w-4" />
            <span>PREPARAR NA OFICINA</span>
          </button>
        </div>

        {/* 3 Difficulty Cards */}
        <div className="grid grid-cols-1 min-[560px]:grid-cols-3 gap-3 sm:gap-4 flex-1">
          {DIFFICULTIES.map((diff) => {
            const check = checkDifficultyEligibility(spec, progress.upgrades, diff.id);
            const isSelected = save.selectedDifficulty === diff.id;

            return (
              <div
                key={diff.id}
                className={`flex flex-col justify-between rounded border-2 p-4 transition ${
                  isSelected
                    ? 'bg-[#0e1629]'
                    : 'bg-[#0b1120] border-slate-800'
                }`}
                style={{
                  borderColor: isSelected ? diff.accentColor : undefined,
                }}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span
                      className="font-pixel text-base sm:text-lg"
                      style={{color: diff.accentColor}}
                    >
                      {diff.label}
                    </span>
                    <span className="font-hud text-xs font-bold text-amber-400">
                      Prêmio: R$ {diff.rewardWin.toLocaleString('pt-BR')}
                    </span>
                  </div>

                  <p className="text-xs text-slate-300 leading-relaxed">
                    {diff.subtitle}
                  </p>

                  <div className="border-t border-slate-800 pt-2.5 space-y-1 text-xs">
                    <div className="flex justify-between text-slate-400">
                      <span>Local:</span>
                      <span className="font-semibold text-slate-200">{diff.location}</span>
                    </div>
                    <div className="flex justify-between text-slate-400">
                      <span>Adversários:</span>
                      <span className="font-hud text-slate-200">
                        {diff.opponentHpRange[0]}–{diff.opponentHpRange[1]} CV
                      </span>
                    </div>
                    <div className="flex justify-between text-slate-400">
                      <span>Requisito:</span>
                      <span className="font-hud text-slate-200">
                        {diff.requireOver200Hp
                          ? '> 200 CV + Preparação'
                          : `${diff.minHp}+ CV`}
                      </span>
                    </div>
                  </div>

                  {/* Eligibility feedback */}
                  <div
                    className={`rounded border p-2.5 text-xs ${
                      check.allowed
                        ? 'border-emerald-700/60 bg-emerald-950/35 text-emerald-300'
                        : 'border-rose-700/60 bg-rose-950/40 text-rose-200'
                    }`}
                  >
                    {check.allowed ? (
                      <div className="flex items-center gap-2 font-semibold">
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                        <span>Carro aprovado para esta categoria.</span>
                      </div>
                    ) : (
                      <div className="space-y-1">
                        <div className="flex items-center gap-1.5 font-bold text-rose-300">
                          <AlertTriangle className="h-4 w-4 shrink-0" />
                          <span>Requisitos pendentes:</span>
                        </div>
                        {check.reasons.map((reason) => (
                          <p key={reason} className="text-[11px] leading-snug text-rose-200/90">
                            • {reason}
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-4 flex gap-2">
                  {check.allowed ? (
                    <button
                      type="button"
                      data-start={isSelected ? 'true' : undefined}
                      onClick={() => {
                        onSelectDifficulty(diff.id);
                        onStartRace(diff.id);
                      }}
                      className="flex w-full min-h-[46px] items-center justify-center gap-2 rounded border-2 px-4 py-2 font-pixel text-xs sm:text-sm text-white transition cursor-pointer active:scale-[0.98]"
                      style={{
                        borderColor: diff.accentColor,
                        backgroundColor: `${diff.accentColor}28`,
                      }}
                    >
                      <Flag className="h-4 w-4" />
                      <span>CORRER ({diff.label})</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onOpenWorkshop}
                      className="flex w-full min-h-[46px] items-center justify-center gap-2 rounded border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-bold text-slate-200 hover:border-rose-400 hover:text-rose-200 transition cursor-pointer"
                    >
                      <Wrench className="h-4 w-4" />
                      <span>IR PARA OFICINA</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
