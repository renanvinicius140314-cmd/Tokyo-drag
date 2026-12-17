import React, {useEffect, useRef, useState} from 'react';
import {ArrowLeft, ArrowUpCircle, Palette} from 'lucide-react';
import {CAR_MAP, UPGRADE_CATALOG} from '../game/cars';
import {drawCarSprite} from '../game/carRenderer';
import {computeEffectiveCarStats} from '../game/physics';
import {drawGarageBackdrop} from '../game/sceneRenderer';
import type {SaveState, UpgradeCategory} from '../game/types';

interface WorkshopScreenProps {
  save: SaveState;
  onBack: () => void;
  onOpenGarage: () => void;
  onBuyUpgrade: (category: UpgradeCategory, nextLevel: number, price: number) => void;
}

export const WorkshopScreen: React.FC<WorkshopScreenProps> = ({
  save,
  onBack,
  onOpenGarage,
  onBuyUpgrade,
}) => {
  const spec = CAR_MAP[save.selectedCarId];
  const progress = save.cars[spec.id];
  const currentStats = computeEffectiveCarStats(spec, progress.upgrades);

  const [selectedCat, setSelectedCat] = useState<UpgradeCategory>('turbo');
  const [purchaseFlash, setPurchaseFlash] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const activeCategoryConfig =
    UPGRADE_CATALOG.find((c) => c.id === selectedCat) ?? UPGRADE_CATALOG[0];
  const currentLevel = progress.upgrades[selectedCat];
  const nextTier = activeCategoryConfig.tiers.find((t) => t.level === currentLevel + 1);

  const previewUpgrades = nextTier
    ? {...progress.upgrades, [selectedCat]: nextTier.level}
    : progress.upgrades;
  const previewStats = computeEffectiveCarStats(spec, previewUpgrades);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const render = () => {
      const rect = canvas.getBoundingClientRect();
      const targetW = Math.min(1024, Math.max(360, Math.floor(rect.width)));
      const aspect = rect.height / Math.max(1, rect.width);
      canvas.width = targetW;
      canvas.height = Math.max(200, Math.floor(targetW * aspect));

      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);
      drawGarageBackdrop(ctx, w, h);

      const scale = Math.max(1.2, Math.min(2.75, w / 305));
      const carW = 220 * scale;
      const floorY = Math.round(h * 0.7);
      const carX = Math.round(w / 2 - carW / 2);
      const carY = Math.round(floorY - 66 * scale);

      drawCarSprite(ctx, carX, carY, {
        carId: spec.id,
        customization: progress.customization,
        upgrades: progress.upgrades,
        scale,
        reflection: true,
        headlights: false,
      });
    };

    render();
    window.addEventListener('resize', render);
    return () => window.removeEventListener('resize', render);
  }, [spec.id, progress.customization, progress.upgrades]);

  const handleInstall = () => {
    if (!nextTier) return;
    if (save.money < nextTier.price) return;
    onBuyUpgrade(selectedCat, nextTier.level, nextTier.price);
    setPurchaseFlash(`${nextTier.name} instalado!`);
    setTimeout(() => setPurchaseFlash(null), 2200);
  };

  return (
    <div className="flex h-full w-full flex-col bg-[#080b12] text-slate-100">
      {/* Top Bar */}
      <header className="flex items-center justify-between gap-3 border-b border-slate-800 bg-[#0b1120] px-4 py-2.5">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="flex min-h-[40px] items-center gap-1.5 rounded border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-bold text-slate-200 hover:border-sky-400 hover:text-sky-300 transition cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>VOLTAR</span>
          </button>
          <div className="min-w-0">
            <h1 className="font-pixel text-xs sm:text-sm text-rose-400 truncate">
              OFICINA · {spec.name}
            </h1>
            <p className="font-hud text-[11px] text-slate-400 truncate">
              {spec.engineCode} · {currentStats.hp} CV · {currentStats.weightKg} kg
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenGarage}
            className="flex min-h-[40px] items-center gap-1.5 rounded border border-sky-500/70 bg-sky-950/60 px-3 py-1.5 text-xs font-bold text-sky-200 hover:bg-sky-500/20 transition cursor-pointer whitespace-nowrap"
          >
            <Palette className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">GARAGEM VISUAL</span>
            <span className="sm:hidden">GARAGEM</span>
          </button>
          <div className="rounded border border-slate-700 bg-slate-900 px-3 py-1.5 font-hud text-sm font-extrabold text-amber-400">
            R$ {save.money.toLocaleString('pt-BR')}
          </div>
        </div>
      </header>

      <div className="flex flex-1 min-h-0 flex-col min-[480px]:flex-row">
        {/* Left: Garage Preview + Live Telemetry Specs */}
        <div className="relative flex flex-1 flex-col min-h-[180px] bg-[#090d16]">
          <div className="relative flex-1 min-h-[130px]">
            <canvas ref={canvasRef} className="h-full w-full block" />
            {purchaseFlash && (
              <div className="absolute top-3 left-3 rounded border border-emerald-400/70 bg-emerald-950/95 px-3 py-1.5 text-xs font-bold text-emerald-200 shadow-lg">
                {purchaseFlash}
              </div>
            )}
          </div>

          {/* Dyno / Telemetry Comparison Strip */}
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 border-t border-slate-800 bg-[#0b1120]/95 px-3 py-2">
            <StatCompare label="POTÊNCIA" current={`${currentStats.hp} CV`} next={previewStats.hp !== currentStats.hp ? `${previewStats.hp} CV` : null} />
            <StatCompare label="TORQUE" current={`${currentStats.torqueNm} Nm`} next={previewStats.torqueNm !== currentStats.torqueNm ? `${previewStats.torqueNm} Nm` : null} />
            <StatCompare label="PESO" current={`${currentStats.weightKg} kg`} next={previewStats.weightKg !== currentStats.weightKg ? `${previewStats.weightKg} kg` : null} />
            <StatCompare label="TURBO" current={`${currentStats.maxBoostBar.toFixed(1)} bar`} next={previewStats.maxBoostBar !== currentStats.maxBoostBar ? `${previewStats.maxBoostBar.toFixed(1)} bar` : null} />
            <StatCompare label="ADERÊNCIA" current={`${currentStats.gripMultiplier.toFixed(2)}x`} next={previewStats.gripMultiplier !== currentStats.gripMultiplier ? `${previewStats.gripMultiplier.toFixed(2)}x` : null} />
            <StatCompare label="TROCA" current={`${currentStats.shiftDurationMs} ms`} next={previewStats.shiftDurationMs !== currentStats.shiftDurationMs ? `${previewStats.shiftDurationMs} ms` : null} />
          </div>
        </div>

        {/* Right: 6 Mechanical Upgrade Categories */}
        <aside className="flex w-full min-[480px]:w-[290px] sm:w-[340px] lg:w-[430px] flex-col border-t min-[480px]:border-t-0 min-[480px]:border-l border-slate-800 bg-[#0b1120]">
          <div className="tokyo-scroll flex-1 overflow-y-auto p-3 space-y-2">
            {UPGRADE_CATALOG.map((cat) => {
              const lvl = progress.upgrades[cat.id];
              const isSelected = selectedCat === cat.id;
              const tier = cat.tiers[lvl];
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCat(cat.id)}
                  className={`flex w-full flex-col gap-1.5 rounded border p-3 text-left transition cursor-pointer ${
                    isSelected
                      ? 'border-rose-400 bg-rose-500/12'
                      : 'border-slate-800 bg-slate-900/60 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-pixel text-xs text-white">
                      {cat.shortLabel}
                    </span>
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4].map((pip) => (
                        <span
                          key={pip}
                          className={`h-2 w-4 rounded-xs ${
                            lvl >= pip ? 'bg-rose-400' : 'bg-slate-800'
                          }`}
                        />
                      ))}
                      <span className="ml-1.5 font-hud text-[11px] font-bold text-slate-300">
                        NV {lvl}/4
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span className="truncate">{tier.name}</span>
                    <span className="font-hud text-[11px] text-sky-300 shrink-0 ml-2">
                      {tier.effectText}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Upgrade Purchase Box */}
          <div className="border-t border-slate-800 bg-[#080d18] p-3.5 space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-slate-200">
                  {activeCategoryConfig.label}
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {nextTier
                    ? `Próximo: ${nextTier.name} (${nextTier.effectText})`
                    : 'Preparação máxima instalada nesta categoria.'}
                </p>
              </div>
              {nextTier && (
                <span className="font-hud text-sm font-extrabold text-amber-400 shrink-0">
                  R$ {nextTier.price.toLocaleString('pt-BR')}
                </span>
              )}
            </div>

            <button
              type="button"
              disabled={!nextTier || save.money < nextTier.price}
              onClick={handleInstall}
              className={`flex w-full min-h-[46px] items-center justify-center gap-2 rounded border-2 px-4 py-2 font-pixel text-xs sm:text-sm transition ${
                !nextTier
                  ? 'border-emerald-700/60 bg-emerald-950/40 text-emerald-400 cursor-default'
                  : save.money >= nextTier.price
                    ? 'border-rose-500 bg-rose-600/90 text-white hover:bg-rose-500 cursor-pointer active:scale-[0.99]'
                    : 'border-amber-700/60 bg-amber-950/40 text-amber-300 cursor-not-allowed'
              }`}
            >
              <ArrowUpCircle className="h-4 w-4" />
              <span>
                {!nextTier
                  ? 'NÍVEL MÁXIMO'
                  : save.money >= nextTier.price
                    ? `INSTALAR NÍVEL ${nextTier.level}`
                    : 'DINHEIRO INSUFICIENTE'}
              </span>
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
};

const StatCompare: React.FC<{
  label: string;
  current: string;
  next: string | null;
}> = ({label, current, next}) => (
  <div>
    <div className="text-[10px] font-bold tracking-wider text-slate-400">
      {label}
    </div>
    <div className="font-hud text-xs sm:text-sm font-bold text-slate-100">
      {current}
    </div>
    {next && (
      <div className="font-hud text-[11px] font-bold text-emerald-400">
        → {next}
      </div>
    )}
  </div>
);
