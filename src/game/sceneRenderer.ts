export interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
}

export function createParticlePool(capacity = 96): Particle[] {
  return Array.from({length: capacity}, () => ({
    active: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    size: 4,
    life: 0,
    maxLife: 1,
    color: '#cbd5e1',
  }));
}

export function spawnSmokeParticle(
  pool: Particle[],
  x: number,
  y: number,
  intensity = 1,
): void {
  for (let i = 0; i < pool.length; i++) {
    const p = pool[i];
    if (!p.active) {
      p.active = true;
      p.x = x + (Math.random() - 0.5) * 10;
      p.y = y + (Math.random() - 0.5) * 4;
      p.vx = -40 - Math.random() * 80 * intensity;
      p.vy = -12 - Math.random() * 28;
      p.size = 6 + Math.random() * 8 * intensity;
      p.life = 0;
      p.maxLife = 0.45 + Math.random() * 0.35;
      p.color = Math.random() > 0.3 ? 'rgba(203, 213, 225, 0.55)' : 'rgba(148, 163, 184, 0.45)';
      return;
    }
  }
}

export function stepAndDrawParticles(
  ctx: CanvasRenderingContext2D,
  pool: Particle[],
  dt: number,
  cameraOffsetM: number,
  pxPerMeter: number,
): void {
  for (let i = 0; i < pool.length; i++) {
    const p = pool[i];
    if (!p.active) continue;
    p.life += dt;
    if (p.life >= p.maxLife) {
      p.active = false;
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.size += dt * 16;

    const screenX = p.x - cameraOffsetM * pxPerMeter;
    const alpha = 1 - p.life / p.maxLife;
    ctx.save();
    ctx.globalAlpha = alpha * 0.65;
    ctx.fillStyle = p.color;
    const s = Math.round(p.size);
    ctx.fillRect(Math.round(screenX - s / 2), Math.round(p.y - s / 2), s, s);
    ctx.restore();
  }
}

const NEON_SIGNS = [
  {text: '東京街道', color: '#0ea5e9', bg: '#082f49', w: 92, h: 36},
  {text: '電源發行', color: '#f43f5e', bg: '#4c0519', w: 108, h: 38},
  {text: '中央自動車', color: '#38bdf8', bg: '#0c4a6e', w: 118, h: 36},
  {text: '銀木酒夜', color: '#a855f7', bg: '#3b0764', w: 100, h: 36},
  {text: '峠クラブ', color: '#f59e0b', bg: '#451a03', w: 94, h: 34},
  {text: '深夜高速', color: '#22d3ee', bg: '#083344', w: 102, h: 36},
];

let cachedFarTile: HTMLCanvasElement | null = null;
let cachedMidTile: HTMLCanvasElement | null = null;

function getFarTile(): HTMLCanvasElement {
  if (cachedFarTile) return cachedFarTile;
  const span = 1400;
  const tileH = 240;
  const c = document.createElement('canvas');
  c.width = span;
  c.height = tileH;
  const ctx = c.getContext('2d')!;
  const heights = [120, 175, 95, 200, 140, 165, 110, 190, 130, 150];
  for (let i = 0; i < heights.length; i++) {
    const bx = i * 140;
    const bw = 118;
    const bh = heights[i];
    const by = tileH - bh;
    ctx.fillStyle = i % 2 === 0 ? '#0c1324' : '#0f182e';
    ctx.fillRect(bx, by, bw, bh);

    ctx.fillStyle =
      i % 3 === 0 ? 'rgba(56, 189, 248, 0.28)' : 'rgba(250, 204, 21, 0.24)';
    for (let wy = by + 12; wy < tileH - 12; wy += 16) {
      for (let wx = bx + 12; wx < bx + bw - 14; wx += 18) {
        if ((wx * 7 + wy * 13 + i) % 5 !== 0) {
          ctx.fillRect(wx, wy, 8, 6);
        }
      }
    }
  }
  cachedFarTile = c;
  return c;
}

function getMidTile(): HTMLCanvasElement {
  if (cachedMidTile) return cachedMidTile;
  const span = 1440;
  const tileH = 150;
  const c = document.createElement('canvas');
  c.width = span;
  c.height = tileH;
  const ctx = c.getContext('2d')!;
  for (let i = 0; i < 6; i++) {
    const bx = i * 240;
    const bh = 86 + (i % 3) * 24;
    const by = tileH - bh;
    ctx.fillStyle = '#111827';
    ctx.fillRect(bx, by, 210, bh);
    ctx.strokeStyle = '#1e293b';
    ctx.strokeRect(bx, by, 210, bh);

    const sign = NEON_SIGNS[i % NEON_SIGNS.length];
    const sx = bx + 28;
    const sy = by + 14;
    ctx.fillStyle = sign.bg;
    ctx.fillRect(sx, sy, sign.w, sign.h);
    ctx.strokeStyle = sign.color;
    ctx.lineWidth = 2;
    ctx.strokeRect(sx, sy, sign.w, sign.h);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 16px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(sign.text, sx + sign.w / 2, sy + sign.h / 2 + 1);

    const lx = bx + 218;
    ctx.fillStyle = '#334155';
    ctx.fillRect(lx, tileH - 92, 4, 92);
    ctx.fillRect(lx, tileH - 92, 18, 3);
    ctx.fillStyle = '#bae6fd';
    ctx.fillRect(lx + 12, tileH - 89, 8, 4);

    ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
    ctx.beginPath();
    ctx.moveTo(lx + 12, tileH - 85);
    ctx.lineTo(lx - 26, tileH);
    ctx.lineTo(lx + 54, tileH);
    ctx.lineTo(lx + 20, tileH - 85);
    ctx.closePath();
    ctx.fill();
  }
  cachedMidTile = c;
  return c;
}

export function drawTokyoNightSkyline(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  scrollPx: number,
  roadTopY: number,
  timeSec: number,
): void {
  // Sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, roadTopY);
  sky.addColorStop(0, '#050814');
  sky.addColorStop(0.65, '#0b1528');
  sky.addColorStop(1, '#16223b');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, roadTopY);

  // Distant Tokyo Tower (slow parallax)
  const towerX =
    (((width * 0.28 - scrollPx * 0.03) % (width + 300) + width + 300) %
      (width + 300)) -
    100;
  const towerBaseY = roadTopY - 38;
  ctx.strokeStyle = '#f97316';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(towerX - 24, towerBaseY);
  ctx.lineTo(towerX - 4, towerBaseY - 125);
  ctx.lineTo(towerX, towerBaseY - 165);
  ctx.lineTo(towerX + 4, towerBaseY - 125);
  ctx.lineTo(towerX + 24, towerBaseY);
  ctx.stroke();
  ctx.fillStyle = '#fb923c';
  ctx.fillRect(Math.round(towerX - 10), Math.round(towerBaseY - 82), 20, 5);
  ctx.fillRect(Math.round(towerX - 6), Math.round(towerBaseY - 125), 12, 4);

  // Far buildings parallax (cached tile!)
  const farTile = getFarTile();
  const farSpan = farTile.width;
  const farOffset = ((scrollPx * 0.14) % farSpan + farSpan) % farSpan;
  for (let rep = -1; rep <= Math.ceil(width / farSpan) + 1; rep++) {
    ctx.drawImage(
      farTile,
      Math.round(rep * farSpan - farOffset),
      roadTopY - 26 - farTile.height,
    );
  }

  // Midground shops & Japanese Neon Signs (cached tile!)
  const midTile = getMidTile();
  const midSpan = midTile.width;
  const midOffset = ((scrollPx * 0.42) % midSpan + midSpan) % midSpan;
  for (let rep = -1; rep <= Math.ceil(width / midSpan) + 1; rep++) {
    ctx.drawImage(
      midTile,
      Math.round(rep * midSpan - midOffset),
      roadTopY - 22 - midTile.height,
    );
  }

  // Expressway concrete & steel guardrail
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, roadTopY - 22, width, 10);
  ctx.fillStyle = '#64748b';
  ctx.fillRect(0, roadTopY - 22, width, 3);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, roadTopY - 12, width, 12);

  // Guardrail posts
  const postStep = 64;
  const postOff = ((scrollPx * 0.72) % postStep + postStep) % postStep;
  ctx.fillStyle = '#475569';
  for (let px = -postOff; px < width + postStep; px += postStep) {
    ctx.fillRect(Math.round(px), roadTopY - 18, 5, 18);
  }

  // Wet Asphalt Surface
  const roadGrad = ctx.createLinearGradient(0, roadTopY, 0, height);
  roadGrad.addColorStop(0, '#0f172a');
  roadGrad.addColorStop(0.45, '#131d31');
  roadGrad.addColorStop(1, '#080d19');
  ctx.fillStyle = roadGrad;
  ctx.fillRect(0, roadTopY, width, height - roadTopY);

  // Neon reflections smeared on wet asphalt
  for (let rep = -1; rep <= Math.ceil(width / midSpan) + 1; rep++) {
    const base = rep * midSpan - midOffset;
    for (let i = 0; i < 6; i++) {
      const sign = NEON_SIGNS[i % NEON_SIGNS.length];
      const rx = Math.round(base + i * 240 + 28);
      ctx.fillStyle = sign.color;
      ctx.globalAlpha = 0.08;
      ctx.fillRect(rx, roadTopY + 8, sign.w, height - roadTopY - 20);
      ctx.globalAlpha = 1;
    }
  }

  // Dashed lane lines scrolling with camera
  const dashStep = 120;
  const dashOff = ((scrollPx) % dashStep + dashStep) % dashStep;
  const laneY = roadTopY + Math.round((height - roadTopY) * 0.36);
  ctx.fillStyle = 'rgba(226, 232, 240, 0.32)';
  for (let dx = -dashOff; dx < width + dashStep; dx += dashStep) {
    ctx.fillRect(Math.round(dx), laneY, 56, 4);
  }

  // Rain streaks
  ctx.strokeStyle = 'rgba(186, 230, 253, 0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < 55; i++) {
    const rx = ((i * 97 + timeSec * 190) % (width + 80)) - 40;
    const ry = ((i * 61 + timeSec * 620) % height);
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx - 6, ry + 16);
  }
  ctx.stroke();
}

export function drawGarageBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
): void {
  // Deep garage bay wall
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, '#090d16');
  bg.addColorStop(0.68, '#131b2b');
  bg.addColorStop(1, '#080b12');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  const floorY = Math.round(height * 0.7);

  // Back wall corrugated panels
  ctx.strokeStyle = 'rgba(30, 41, 59, 0.6)';
  ctx.lineWidth = 1;
  for (let x = 0; x < width; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, floorY);
    ctx.stroke();
  }

  // Glowing ceiling & wall neon tubes (matching reference 2!)
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(Math.round(width * 0.08), 32, Math.round(width * 0.25), 5);
  ctx.fillRect(Math.round(width * 0.52), 32, Math.round(width * 0.35), 5);
  ctx.fillStyle = '#f43f5e';
  ctx.fillRect(Math.round(width * 0.14), Math.round(height * 0.22), Math.round(width * 0.32), 4);
  ctx.fillStyle = '#0ea5e9';
  ctx.fillRect(Math.round(width * 0.52), Math.round(height * 0.22), Math.round(width * 0.36), 4);

  // Pegboard tool wall
  const pegX = Math.round(width * 0.23);
  const pegY = Math.round(height * 0.28);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(pegX, pegY, 150, 82);
  ctx.strokeStyle = '#334155';
  ctx.strokeRect(pegX, pegY, 150, 82);
  // Wrenches & tools on pegboard
  ctx.fillStyle = '#64748b';
  for (let t = 0; t < 6; t++) {
    ctx.fillRect(pegX + 16 + t * 20, pegY + 14, 4, 24 + (t % 2) * 10);
  }

  // Red tool chest on left
  const chestX = Math.round(width * 0.05);
  const chestY = floorY - 96;
  ctx.fillStyle = '#991b1b';
  ctx.fillRect(chestX, chestY, 84, 96);
  ctx.strokeStyle = '#090d16';
  ctx.strokeRect(chestX, chestY, 84, 96);
  ctx.fillStyle = '#450a0a';
  for (let d = 0; d < 4; d++) {
    ctx.fillRect(chestX + 8, chestY + 12 + d * 20, 68, 12);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(chestX + 32, chestY + 16 + d * 20, 20, 2);
    ctx.fillStyle = '#450a0a';
  }

  // Stacked tires on right
  const tireX = Math.round(width * 0.62);
  for (let s = 0; s < 3; s++) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(tireX, floorY - 22 - s * 22, 62, 19);
    ctx.strokeStyle = '#334155';
    ctx.strokeRect(tireX, floorY - 22 - s * 22, 62, 19);
  }

  // Garage wet concrete floor
  const floorGrad = ctx.createLinearGradient(0, floorY, 0, height);
  floorGrad.addColorStop(0, '#1e293b');
  floorGrad.addColorStop(1, '#090d16');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, floorY, width, height - floorY);
  ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
  ctx.fillRect(0, floorY, width, 2);
}
