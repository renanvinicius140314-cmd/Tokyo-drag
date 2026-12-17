import React, {useEffect, useRef} from 'react';
import {drawCarSprite, SPRITE_H, SPRITE_W} from '../game/carRenderer';
import type {CarCustomizations, CarId, CarUpgrades} from '../game/types';

interface PixelCarCanvasProps {
  carId: CarId;
  customization: CarCustomizations;
  upgrades?: CarUpgrades;
  scale?: number;
  reflection?: boolean;
  headlights?: boolean;
  className?: string;
}

export const PixelCarCanvas: React.FC<PixelCarCanvasProps> = ({
  carId,
  customization,
  upgrades,
  scale = 1.4,
  reflection = true,
  headlights = false,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const w = Math.round(SPRITE_W * scale);
  const h = Math.round((SPRITE_H + (reflection ? 26 : 0)) * scale);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawCarSprite(ctx, 0, 0, {
      carId,
      customization,
      upgrades,
      scale,
      reflection,
      headlights,
    });
  }, [carId, customization, upgrades, scale, reflection, headlights]);

  return (
    <canvas
      ref={canvasRef}
      width={w}
      height={h}
      className={`pixelated block ${className}`}
      style={{maxWidth: '100%', height: 'auto'}}
    />
  );
};
