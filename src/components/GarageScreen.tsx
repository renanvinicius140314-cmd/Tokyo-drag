import React, {useEffect, useRef, useState} from 'react';
import {ArrowLeft, Check, Wrench, ZoomIn, ZoomOut} from 'lucide-react';
import {
  CAR_MAP,
  DECAL_OPTIONS,
  PAINT_PALETTE,
  RIDE_HEIGHT_OPTIONS,
  SPOILER_OPTIONS,
  WHEEL_OPTIONS,
} from '../game/cars';
import {drawCarSprite} from '../game/carRenderer';
import {computeEffectiveCarStats} from '../game/physics';
import {drawGarageBackdrop} from '../game/sceneRenderer';
import type {CarCustomizations, SaveState} from '../game/types';

type CustomTab = 'paint' | 'wheels' | 'height' | 'spoiler' | 'decal' | 'hood';

interface GarageScreenProps {
  save: SaveState;
  onBack: () => void;
  onOpenWorkshop: () => void;
  onApplyCustomization: (
    next: CarCustomizations,
    cost: number,
  ) => void;
}

export const GarageScreen: React.FC<GarageScreenProps> = ({
  save,
  onBack,
  onOpenWorkshop,
  onApplyCustomization,
}) => {
  const spec = CAR_MAP[save.selectedCarId];
  const progress = save.cars[spec.id];
  const stats = computeEffectiveCarStats(spec, progress.upgrades);

  const [activeTab, setActiveTab] = useState<CustomTab>('paint');
  const [draft, setDraft] = useState<CarCustomizations>(progress.customization);
  const [zoomed, setZoomed] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    setDraft(progress.customization);
  }, [spec.id, progress.customization]);

  // Calculate total delta cost for changed items compared to currently installed customization
  const computePendingCost = (): number => {
    let total = 0;
    if (draft.paintColor !== progress.customization.paintColor) {
      const item = PAINT_PALETTE.find((p) => p.hex === draft.paintColor);
      total += item?.price ?? 0;
    }
    if (draft.wheelStyle !== progress.customization.wheelStyle) {
      const item = WHEEL_OPTIONS.find((w) => w.id === draft.wheelStyle);
      total += item?.price ?? 0;
    }
    if (draft.rideHeight !== progress.customization.rideHeight) {
      const item = RIDE_HEIGHT_OPTIONS.find((r) => r.id === draft.rideHeight);
      total += item?.price ?? 0;
    }
    if (draft.spoiler !== progress.customization.spoiler) {
      const item = SPOILER_OPTIONS.find((s) => s.id === draft.spoiler);
      total += item?.price ?? 0;
    }
    if (draft.decal !== progress.customization.decal) {
      const item = DECAL_OPTIONS.find((d) => d.id === draft.decal);
      total += item?.price ?? 0;
    }
    if (draft.carbonHood !== progress.customization.carbonHood && draft.carbonHood) {
      total += 1500;
    }
    return total;
  };

  const pendingCost = computePendingCost();
  const hasChanges =
    JSON.stringify(draft) !== JSON.stringify(progress.customization);
  const canAfford = save.money >= pendingCost;

  // Render garage bay + live preview of draft customization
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
      canvas.height = Math.max(220, Math.floor(targetW * aspect));

      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);
      drawGarageBackdrop(ctx, w, h);

      const baseScale = Math.max(1.25, Math.min(2.85, w / 300));
      const scale = zoomed ? baseScale * 1.22 : baseScale;
      const carW = 220 * scale;
      const floorY = Math.round(h * 0.7);
      const carX = Math.round(w / 2 - carW / 2);
      const carY = Math.round(floorY - 66 * scale);

      drawCarSprite(ctx, carX, carY, {
        carId: spec.id,
        customization: draft,
        upgrades: progress.upgrades,
        scale,
        reflection: true,
        headlights: true,
      });
    };

    render();
    window.addEventListener('resize', render);
    return () => window.removeEventListener('resize', render);
  }, [spec.id, draft, progress.upgrades, zoomed]);

  const handleConfirm = () => {
    if (!hasChanges) return;
    if (!canAfford) {
      setFeedback('Saldo insuficiente para aplicar estas peças visuais.');
      return;
    }
    onApplyCustomization(draft, pendingCost);
    setFeedback('Visual atualizado com sucesso!');
    setTimeout(() => setFeedback(null), 2200);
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
            <h1 className="font-pixel text-xs sm:text-sm text-sky-300 truncate">
              GARAGEM · {spec.name}
            </h1>
            <p className="font-hud text-[11px] text-slate-400">
              {stats.hp} CV · {stats.weightKg} kg · {stats.drivetrain}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenWorkshop}
            className="flex min-h-[40px] items-center gap-1.5 rounded border border-rose-500/70 bg-rose-950/60 px-3 py-1.5 text-xs font-bold text-rose-200 hover:bg-rose-500/20 transition cursor-pointer whitespace-nowrap"
          >
            <Wrench className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">OFICINA MECÂNICA</span>
            <span className="sm:hidden">OFICINA</span>
          </button>
          <div className="rounded border border-slate-700 bg-slate-900 px-3 py-1.5 font-hud text-sm font-extrabold text-amber-400">
            R$ {save.money.toLocaleString('pt-BR')}
          </div>
        </div>
      </header>

      {/* Main Content Split (always side-by-side on landscape phones) */}
      <div className="flex flex-1 min-h-0 flex-col min-[480px]:flex-row">
        {/* Left: Visual Car Preview Bay */}
        <div className="relative flex-1 min-h-[180px] bg-[#090d16]">
          <canvas ref={canvasRef} className="h-full w-full block" />

          {/* Bottom-left Garage Bay Utility Controls */}
          <div className="absolute bottom-3 left-3 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setZoomed((z) => !z)}
              aria-label={zoomed ? 'Reduzir zoom' : 'Ampliar zoom'}
              className="flex h-10 w-10 items-center justify-center rounded border border-slate-700 bg-[#0b1120]/90 text-slate-200 hover:border-sky-400 cursor-pointer"
            >
              {zoomed ? <ZoomOut className="h-4 w-4" /> : <ZoomIn className="h-4 w-4" />}
            </button>
            {feedback && (
              <div className="rounded border border-emerald-400/60 bg-emerald-950/90 px-3 py-1.5 text-xs font-bold text-emerald-200">
                {feedback}
              </div>
            )}
          </div>
        </div>

        {/* Right: Customization Categories & Options */}
        <aside className="flex w-full min-[480px]:w-[280px] sm:w-[330px] lg:w-[410px] flex-col border-t min-[480px]:border-t-0 min-[480px]:border-l border-slate-800 bg-[#0b1120]">
          {/* Category Tabs */}
          <div className="grid grid-cols-3 gap-1.5 border-b border-slate-800 p-2.5">
            {(
              [
                {id: 'paint', label: 'PINTURA'},
                {id: 'wheels', label: 'RODAS'},
                {id: 'height', label: 'ALTURA'},
                {id: 'spoiler', label: 'AEROFÓLIO'},
                {id: 'decal', label: 'ADESIVOS'},
                {id: 'hood', label: 'CAPÔ'},
              ] as {id: CustomTab; label: string}[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[38px] rounded border px-2 py-1.5 text-[11px] font-bold tracking-wider transition cursor-pointer whitespace-nowrap ${
                  activeTab === tab.id
                    ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                    : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Options List */}
          <div className="tokyo-scroll flex-1 overflow-y-auto p-3 space-y-2">
            {activeTab === 'paint' &&
              PAINT_PALETTE.map((c) => {
                const selected = draft.paintColor === c.hex;
                const owned = progress.customization.paintColor === c.hex;
                return (
                  <button
                    key={c.hex}
                    type="button"
                    onClick={() => setDraft({...draft, paintColor: c.hex})}
                    className={`flex w-full min-h-[46px] items-center justify-between rounded border px-3 py-2 text-left transition cursor-pointer ${
                      selected
                        ? 'border-sky-400 bg-sky-500/15'
                        : 'border-slate-800 bg-slate-900/60 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className="h-5 w-5 rounded-sm border border-white/30 shrink-0"
                        style={{backgroundColor: c.hex}}
                      />
                      <span className="text-xs sm:text-sm font-semibold text-slate-100">
                        {c.name}
                      </span>
                    </div>
                    <span className="font-hud text-xs font-bold text-amber-300">
                      {owned ? 'INSTALADO' : c.price === 0 ? 'GRÁTIS' : `R$ ${c.price.toLocaleString('pt-BR')}`}
                    </span>
                  </button>
                );
              })}

            {activeTab === 'wheels' &&
              WHEEL_OPTIONS.map((w) => {
                const selected = draft.wheelStyle === w.id;
                const owned = progress.customization.wheelStyle === w.id;
                return (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => setDraft({...draft, wheelStyle: w.id})}
                    className={`flex w-full min-h-[48px] items-center justify-between rounded border px-3 py-2 text-left transition cursor-pointer ${
                      selected
                        ? 'border-sky-400 bg-sky-500/15'
                        : 'border-slate-800 bg-slate-900/60 hover:border-slate-700'
                    }`}
                  >
                    <span className="text-xs sm:text-sm font-semibold text-slate-100">
                      {w.name}
                    </span>
                    <span className="font-hud text-xs font-bold text-amber-300">
                      {owned ? 'INSTALADO' : w.price === 0 ? 'GRÁTIS' : `R$ ${w.price.toLocaleString('pt-BR')}`}
                    </span>
                  </button>
                );
              })}

            {activeTab === 'height' &&
              RIDE_HEIGHT_OPTIONS.map((r) => {
                const selected = draft.rideHeight === r.id;
                const owned = progress.customization.rideHeight === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setDraft({...draft, rideHeight: r.id})}
                    className={`flex w-full min-h-[48px] items-center justify-between rounded border px-3 py-2 text-left transition cursor-pointer ${
                      selected
                        ? 'border-sky-400 bg-sky-500/15'
                        : 'border-slate-800 bg-slate-900/60 hover:border-slate-700'
                    }`}
                  >
                    <span className="text-xs sm:text-sm font-semibold text-slate-100">
                      {r.name}
                    </span>
                    <span className="font-hud text-xs font-bold text-amber-300">
                      {owned ? 'INSTALADO' : r.price === 0 ? 'GRÁTIS' : `R$ ${r.price.toLocaleString('pt-BR')}`}
                    </span>
                  </button>
                );
              })}

            {activeTab === 'spoiler' &&
              SPOILER_OPTIONS.map((s) => {
                const selected = draft.spoiler === s.id;
                const owned = progress.customization.spoiler === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setDraft({...draft, spoiler: s.id})}
                    className={`flex w-full min-h-[48px] items-center justify-between rounded border px-3 py-2 text-left transition cursor-pointer ${
                      selected
                        ? 'border-sky-400 bg-sky-500/15'
                        : 'border-slate-800 bg-slate-900/60 hover:border-slate-700'
                    }`}
                  >
                    <span className="text-xs sm:text-sm font-semibold text-slate-100">
                      {s.name}
                    </span>
                    <span className="font-hud text-xs font-bold text-amber-300">
                      {owned ? 'INSTALADO' : s.price === 0 ? 'GRÁTIS' : `R$ ${s.price.toLocaleString('pt-BR')}`}
                    </span>
                  </button>
                );
              })}

            {activeTab === 'decal' &&
              DECAL_OPTIONS.map((d) => {
                const selected = draft.decal === d.id;
                const owned = progress.customization.decal === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setDraft({...draft, decal: d.id})}
                    className={`flex w-full min-h-[48px] items-center justify-between rounded border px-3 py-2 text-left transition cursor-pointer ${
                      selected
                        ? 'border-sky-400 bg-sky-500/15'
                        : 'border-slate-800 bg-slate-900/60 hover:border-slate-700'
                    }`}
                  >
                    <span className="text-xs sm:text-sm font-semibold text-slate-100">
                      {d.name}
                    </span>
                    <span className="font-hud text-xs font-bold text-amber-300">
                      {owned ? 'INSTALADO' : d.price === 0 ? 'GRÁTIS' : `R$ ${d.price.toLocaleString('pt-BR')}`}
                    </span>
                  </button>
                );
              })}

            {activeTab === 'hood' && (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => setDraft({...draft, carbonHood: false})}
                  className={`flex w-full min-h-[48px] items-center justify-between rounded border px-3 py-2 text-left transition cursor-pointer ${
                    !draft.carbonHood
                      ? 'border-sky-400 bg-sky-500/15'
                      : 'border-slate-800 bg-slate-900/60 hover:border-slate-700'
                  }`}
                >
                  <span className="text-xs sm:text-sm font-semibold text-slate-100">
                    Capô Pintado na Cor
                  </span>
                  <span className="font-hud text-xs font-bold text-amber-300">
                    {!progress.customization.carbonHood ? 'INSTALADO' : 'GRÁTIS'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setDraft({...draft, carbonHood: true})}
                  className={`flex w-full min-h-[48px] items-center justify-between rounded border px-3 py-2 text-left transition cursor-pointer ${
                    draft.carbonHood
                      ? 'border-sky-400 bg-sky-500/15'
                      : 'border-slate-800 bg-slate-900/60 hover:border-slate-700'
                  }`}
                >
                  <span className="text-xs sm:text-sm font-semibold text-slate-100">
                    Capô Fibra de Carbono
                  </span>
                  <span className="font-hud text-xs font-bold text-amber-300">
                    {progress.customization.carbonHood ? 'INSTALADO' : 'R$ 1.500'}
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* Confirm Footer */}
          <div className="border-t border-slate-800 bg-[#080d18] p-3 flex items-center justify-between gap-3">
            <div>
              <div className="text-[11px] uppercase tracking-wider text-slate-400">
                Total da modificação
              </div>
              <div className="font-hud text-base font-extrabold text-amber-400">
                {pendingCost === 0 ? 'GRÁTIS' : `R$ ${pendingCost.toLocaleString('pt-BR')}`}
              </div>
            </div>
            <button
              type="button"
              disabled={!hasChanges || !canAfford}
              onClick={handleConfirm}
              className={`flex min-h-[46px] items-center gap-2 rounded border-2 px-5 py-2 font-pixel text-xs sm:text-sm transition whitespace-nowrap ${
                !hasChanges
                  ? 'border-slate-700 bg-slate-900 text-slate-500 cursor-not-allowed'
                  : canAfford
                    ? 'border-rose-500 bg-rose-600/90 text-white hover:bg-rose-500 cursor-pointer'
                    : 'border-amber-700 bg-amber-950/60 text-amber-400 cursor-not-allowed'
              }`}
            >
              <Check className="h-4 w-4" />
              <span>{hasChanges ? (canAfford ? 'CONFIRMAR' : 'SEM SALDO') : 'ATUAL'}</span>
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
};
