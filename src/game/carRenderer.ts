import {CAR_MAP} from './cars';
import type {
  CarBaseSpec,
  CarCustomizations,
  CarId,
  CarUpgrades,
  WheelStyle,
} from './types';

export const SPRITE_W = 220;
export const SPRITE_H = 72;

type Pt = [number, number];

interface CarBlueprint {
  rearAxleX: number;
  frontAxleX: number;
  wheelR: number;
  groundY: number;
  // Smooth closed body contour (rear bumper bottom -> trunk -> roof -> hood -> front bumper bottom)
  bodyPath: Pt[];
  // Main side window greenhouse
  windowPath: Pt[];
  // B-pillar / C-pillar X coordinates
  pillarsX: number[];
  // Character crease line across door/fender [x1, y1, x2, y2]
  beltline: [number, number, number, number];
  hoodRange: [number, number, number]; // startX, endX, topY
  wingAnchor: Pt;
  headlight: {x: number; y: number; w: number; h: number; slanted?: boolean};
  taillight: {x: number; y: number; w: number; h: number; style: 'gtr' | 'strip' | 'block'};
  exhaust: Pt;
  mirror: Pt;
  doorSeamX: [number, number];
  sideIntake?: [number, number, number, number];
  fenderVent?: [number, number, number, number];
  hoodScoop?: [number, number, number, number];
  twoToneLowerY?: number;
  isFourDoor?: boolean;
}

const BLUEPRINTS: Record<CarId, CarBlueprint> = {
  r34: {
    rearAxleX: 54,
    frontAxleX: 162,
    wheelR: 14,
    groundY: 58,
    bodyPath: [
      [20, 56], [17, 50], [18, 41], [21, 35], [42, 34], [54, 28],
      [68, 20], [108, 20], [134, 33], [178, 35], [193, 38], [199, 44],
      [201, 52], [197, 57], [181, 57], [34, 57],
    ],
    windowPath: [
      [53, 33], [70, 22], [107, 22], [130, 33],
    ],
    pillarsX: [98],
    beltline: [24, 39, 190, 41],
    hoodRange: [134, 190, 35],
    wingAnchor: [25, 34],
    headlight: {x: 188, y: 39, w: 10, h: 5},
    taillight: {x: 18, y: 37, w: 8, h: 5, style: 'gtr'},
    exhaust: [15, 55],
    mirror: [125, 33],
    doorSeamX: [76, 128],
  },
  supra: {
    rearAxleX: 53,
    frontAxleX: 164,
    wheelR: 14,
    groundY: 58,
    bodyPath: [
      [18, 55], [16, 48], [19, 40], [25, 35], [45, 33], [60, 27],
      [74, 21], [106, 21], [130, 33], [176, 36], [195, 41], [202, 47],
      [200, 54], [194, 57], [182, 57], [32, 57],
    ],
    windowPath: [
      [48, 33], [74, 23], [105, 23], [127, 33],
    ],
    pillarsX: [95],
    beltline: [28, 40, 188, 42],
    hoodRange: [130, 192, 36],
    wingAnchor: [24, 35],
    headlight: {x: 189, y: 42, w: 10, h: 5, slanted: true},
    taillight: {x: 18, y: 39, w: 9, h: 4, style: 'strip'},
    exhaust: [15, 54],
    mirror: [122, 33],
    doorSeamX: [75, 125],
    sideIntake: [69, 45, 10, 6],
  },
  s15: {
    rearAxleX: 54,
    frontAxleX: 163,
    wheelR: 14,
    groundY: 58,
    bodyPath: [
      [20, 55], [18, 48], [21, 41], [26, 36], [46, 35], [62, 28],
      [76, 22], [110, 22], [134, 34], [180, 38], [197, 43], [201, 49],
      [198, 55], [190, 57], [180, 57], [33, 57],
    ],
    windowPath: [
      [52, 34], [76, 24], [109, 24], [131, 34],
    ],
    pillarsX: [99],
    beltline: [26, 40, 191, 43],
    hoodRange: [134, 193, 38],
    wingAnchor: [26, 36],
    headlight: {x: 188, y: 43, w: 11, h: 4, slanted: true},
    taillight: {x: 20, y: 40, w: 8, h: 4, style: 'strip'},
    exhaust: [17, 54],
    mirror: [126, 34],
    doorSeamX: [78, 128],
  },
  rx7: {
    rearAxleX: 55,
    frontAxleX: 163,
    wheelR: 14,
    groundY: 58,
    bodyPath: [
      [19, 55], [17, 48], [21, 41], [29, 36], [46, 34], [64, 27],
      [78, 22], [106, 22], [129, 34], [178, 38], [196, 43], [201, 49],
      [197, 56], [189, 57], [181, 57], [33, 57],
    ],
    windowPath: [
      [48, 34], [77, 24], [105, 24], [126, 34],
    ],
    pillarsX: [96],
    beltline: [32, 41, 188, 43],
    hoodRange: [129, 192, 38],
    wingAnchor: [25, 36],
    headlight: {x: 189, y: 43, w: 9, h: 4, slanted: true},
    taillight: {x: 20, y: 40, w: 10, h: 4, style: 'strip'},
    exhaust: [17, 54],
    mirror: [122, 34],
    doorSeamX: [77, 124],
    fenderVent: [131, 44, 7, 5],
  },
  r33: {
    rearAxleX: 53,
    frontAxleX: 163,
    wheelR: 14,
    groundY: 58,
    bodyPath: [
      [18, 56], [16, 49], [18, 41], [22, 35], [44, 34], [58, 27],
      [72, 21], [110, 21], [135, 33], [180, 36], [195, 40], [200, 46],
      [200, 53], [195, 57], [181, 57], [32, 57],
    ],
    windowPath: [
      [51, 33], [72, 23], [108, 23], [131, 33],
    ],
    pillarsX: [99],
    beltline: [23, 39, 191, 41],
    hoodRange: [135, 191, 36],
    wingAnchor: [23, 34],
    headlight: {x: 189, y: 41, w: 10, h: 4},
    taillight: {x: 18, y: 38, w: 8, h: 5, style: 'gtr'},
    exhaust: [15, 55],
    mirror: [126, 33],
    doorSeamX: [76, 128],
  },
  evo6: {
    rearAxleX: 56,
    frontAxleX: 161,
    wheelR: 14,
    groundY: 58,
    bodyPath: [
      [21, 56], [19, 48], [20, 39], [22, 34], [42, 33], [52, 24],
      [64, 19], [114, 19], [138, 33], [182, 35], [194, 39], [199, 46],
      [199, 54], [194, 57], [180, 57], [35, 57],
    ],
    windowPath: [
      [48, 32], [65, 21], [112, 21], [133, 32],
    ],
    pillarsX: [77, 102],
    beltline: [24, 38, 190, 40],
    hoodRange: [138, 190, 35],
    wingAnchor: [25, 33],
    headlight: {x: 188, y: 39, w: 10, h: 5},
    taillight: {x: 20, y: 37, w: 7, h: 5, style: 'block'},
    exhaust: [18, 55],
    mirror: [128, 32],
    doorSeamX: [76, 132],
    isFourDoor: true,
  },
  sti: {
    rearAxleX: 56,
    frontAxleX: 161,
    wheelR: 14,
    groundY: 58,
    bodyPath: [
      [21, 56], [19, 48], [20, 40], [24, 35], [44, 34], [54, 25],
      [66, 20], [113, 20], [138, 33], [181, 35], [194, 39], [199, 46],
      [199, 54], [194, 57], [180, 57], [35, 57],
    ],
    windowPath: [
      [50, 33], [67, 22], [111, 22], [133, 33],
    ],
    pillarsX: [78, 102],
    beltline: [25, 39, 190, 40],
    hoodRange: [138, 190, 35],
    wingAnchor: [25, 34],
    headlight: {x: 187, y: 40, w: 10, h: 5},
    taillight: {x: 20, y: 38, w: 7, h: 5, style: 'block'},
    exhaust: [18, 55],
    mirror: [128, 33],
    doorSeamX: [77, 132],
    hoodScoop: [152, 31, 18, 4],
    isFourDoor: true,
  },
  ae86: {
    rearAxleX: 56,
    frontAxleX: 158,
    wheelR: 13,
    groundY: 58,
    bodyPath: [
      [24, 55], [22, 47], [24, 39], [31, 33], [48, 25], [64, 21],
      [110, 21], [134, 34], [178, 38], [192, 42], [195, 48], [193, 55],
      [184, 57], [36, 57],
    ],
    windowPath: [
      [38, 33], [65, 23], [108, 23], [129, 34],
    ],
    pillarsX: [94],
    beltline: [26, 40, 188, 42],
    hoodRange: [134, 188, 38],
    wingAnchor: [30, 33],
    headlight: {x: 182, y: 42, w: 9, h: 4},
    taillight: {x: 23, y: 39, w: 7, h: 5, style: 'block'},
    exhaust: [20, 54],
    mirror: [124, 34],
    doorSeamX: [76, 126],
    twoToneLowerY: 48,
  },
  nsx: {
    rearAxleX: 54,
    frontAxleX: 164,
    wheelR: 14,
    groundY: 58,
    bodyPath: [
      [17, 54], [16, 47], [19, 39], [27, 36], [68, 33], [84, 22],
      [122, 22], [146, 35], [186, 41], [199, 45], [202, 51], [196, 56],
      [182, 57], [32, 57],
    ],
    windowPath: [
      [74, 32], [86, 24], [120, 24], [142, 34],
    ],
    pillarsX: [110],
    beltline: [25, 41, 188, 44],
    hoodRange: [146, 194, 39],
    wingAnchor: [23, 35],
    headlight: {x: 189, y: 44, w: 10, h: 4, slanted: true},
    taillight: {x: 18, y: 39, w: 11, h: 4, style: 'strip'},
    exhaust: [15, 53],
    mirror: [137, 34],
    doorSeamX: [83, 134],
    sideIntake: [69, 38, 12, 11],
  },
  z32: {
    rearAxleX: 55,
    frontAxleX: 164,
    wheelR: 14,
    groundY: 58,
    bodyPath: [
      [19, 55], [17, 48], [20, 41], [27, 36], [48, 34], [66, 26],
      [80, 22], [112, 22], [136, 34], [181, 39], [197, 44], [201, 50],
      [197, 56], [188, 57], [180, 57], [33, 57],
    ],
    windowPath: [
      [52, 33], [80, 24], [110, 24], [132, 34],
    ],
    pillarsX: [99],
    beltline: [26, 41, 190, 44],
    hoodRange: [136, 193, 38],
    wingAnchor: [26, 36],
    headlight: {x: 188, y: 43, w: 11, h: 4, slanted: true},
    taillight: {x: 19, y: 40, w: 10, h: 4, style: 'strip'},
    exhaust: [16, 54],
    mirror: [127, 34],
    doorSeamX: [78, 128],
  },
};

function adjustHex(hex: string, amount: number): string {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  const r = Math.max(0, Math.min(255, ((num >> 16) & 0xff) + amount));
  const g = Math.max(0, Math.min(255, ((num >> 8) & 0xff) + amount));
  const b = Math.max(0, Math.min(255, (num & 0xff) + amount));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

let offscreenCanvas: HTMLCanvasElement | null = null;
let offscreenCtx: CanvasRenderingContext2D | null = null;

function ensureOffscreen(): {canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D} {
  if (!offscreenCanvas) {
    offscreenCanvas = document.createElement('canvas');
    offscreenCanvas.width = SPRITE_W;
    offscreenCanvas.height = SPRITE_H;
    offscreenCtx = offscreenCanvas.getContext('2d');
  }
  if (!offscreenCtx) {
    throw new Error('Could not initialize offscreen 2D context');
  }
  return {canvas: offscreenCanvas, ctx: offscreenCtx};
}

/**
 * Traces a smooth closed curve through control points using midpoint quadratic curves
 * so hoods, fenders, roofs, and bumpers look sleek and proportional rather than blocky.
 */
function traceSmoothClosedPath(ctx: CanvasRenderingContext2D, pts: Pt[]): void {
  const n = pts.length;
  ctx.beginPath();
  const startMidX = (pts[n - 1][0] + pts[0][0]) * 0.5;
  const startMidY = (pts[n - 1][1] + pts[0][1]) * 0.5;
  ctx.moveTo(startMidX, startMidY);
  for (let i = 0; i < n; i++) {
    const curr = pts[i];
    const next = pts[(i + 1) % n];
    const midX = (curr[0] + next[0]) * 0.5;
    const midY = (curr[1] + next[1]) * 0.5;
    ctx.quadraticCurveTo(curr[0], curr[1], midX, midY);
  }
  ctx.closePath();
}

function drawWheel(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  style: WheelStyle,
  angle: number,
  speedMs: number,
): void {
  // Outer rubber tire
  ctx.fillStyle = '#07090e';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  // Tire tread sidewall ring
  ctx.strokeStyle = '#1b2130';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 1.5, 0, Math.PI * 2);
  ctx.stroke();

  const rimR = style === 'drag' ? r - 5.2 : r - 4.0;

  let spokeColor = '#cbd5e1';
  let lipColor = '#f1f5f9';
  let barrelColor = '#0f172a';
  let spokes = 5;

  if (style === 'te37') {
    spokeColor = '#d97706';
    lipColor = '#fbbf24';
    barrelColor = '#1c1208';
    spokes = 6;
  } else if (style === 'bbs') {
    spokeColor = '#eab308';
    lipColor = '#fef08a';
    barrelColor = '#18181b';
    spokes = 8;
  } else if (style === 'meister') {
    spokeColor = '#e2e8f0';
    lipColor = '#ffffff';
    barrelColor = '#090d16';
    spokes = 5;
  } else if (style === 'drag') {
    spokeColor = '#facc15';
    lipColor = '#fef08a';
    barrelColor = '#05070c';
    spokes = 5;
  }

  // Dark barrel
  ctx.fillStyle = barrelColor;
  ctx.beginPath();
  ctx.arc(cx, cy, rimR, 0, Math.PI * 2);
  ctx.fill();

  // Ventilated brake rotor
  ctx.fillStyle = '#475569';
  ctx.beginPath();
  ctx.arc(cx, cy, rimR - 1.8, 0, Math.PI * 2);
  ctx.fill();

  // Brembo brake caliper
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(Math.round(cx - rimR + 1), Math.round(cy - 3), 3, 6);

  // Outer alloy lip
  ctx.strokeStyle = lipColor;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(cx, cy, rimR, 0, Math.PI * 2);
  ctx.stroke();

  if (speedMs > 16) {
    // High-speed motion blur ring
    ctx.strokeStyle = spokeColor;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(cx, cy, rimR * 0.62, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.strokeStyle = spokeColor;
    ctx.lineWidth = style === 'bbs' ? 1.2 : 1.9;
    for (let i = 0; i < spokes; i++) {
      const a = angle + (i * Math.PI * 2) / spokes;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a) * (rimR - 0.8), cy + Math.sin(a) * (rimR - 0.8));
      ctx.stroke();
    }
  }

  // Center hub & lug nut glint
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(cx, cy, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = lipColor;
  ctx.fillRect(Math.round(cx - 0.5), Math.round(cy - 0.5), 1, 1);
}

export interface DrawCarOptions {
  carId: CarId;
  customization: CarCustomizations;
  upgrades?: CarUpgrades;
  wheelAngleRad?: number;
  speedMs?: number;
  braking?: boolean;
  backfire?: boolean;
  pitchRad?: number;
  scale?: number;
  reflection?: boolean;
  headlights?: boolean;
}

export function renderCarToOffscreen(opts: DrawCarOptions): HTMLCanvasElement {
  const {canvas, ctx} = ensureOffscreen();
  ctx.clearRect(0, 0, SPRITE_W, SPRITE_H);
  ctx.imageSmoothingEnabled = false;

  const spec: CarBaseSpec = CAR_MAP[opts.carId];
  const bp = BLUEPRINTS[opts.carId];
  const cust = opts.customization;
  const turboLvl = opts.upgrades?.turbo ?? 0;

  const dropPx = cust.rideHeight === 2 ? 4.2 : cust.rideHeight === 1 ? 2.1 : 0;

  const mainColor = cust.paintColor || spec.stockColor;
  const specHighlight = adjustHex(mainColor, 54);
  const upperTone = adjustHex(mainColor, 22);
  const lowerTone = adjustHex(mainColor, -28);
  const skirtShadow = adjustHex(mainColor, -58);

  ctx.save();
  if (opts.pitchRad) {
    ctx.translate(SPRITE_W / 2, bp.groundY);
    ctx.rotate(opts.pitchRad);
    ctx.translate(-SPRITE_W / 2, -bp.groundY);
  }

  // Ground contact shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
  ctx.fillRect(16, bp.groundY + 10, 186, 3);

  ctx.save();
  ctx.translate(0, dropPx);

  // Rear Spoiler / Aerofólio
  const [wx, wy] = bp.wingAnchor;
  if (cust.spoiler === 'lip') {
    ctx.fillStyle = '#090d16';
    ctx.fillRect(wx - 4, wy - 3, 10, 4);
    ctx.fillStyle = upperTone;
    ctx.fillRect(wx - 3, wy - 2, 8, 2);
  } else if (cust.spoiler === 'oem') {
    ctx.fillStyle = '#090d16';
    ctx.fillRect(wx - 6, wy - 9, 17, 4);
    ctx.fillRect(wx - 2, wy - 5, 5, 6);
    ctx.fillStyle = upperTone;
    ctx.fillRect(wx - 5, wy - 8, 15, 2);
    ctx.fillStyle = mainColor;
    ctx.fillRect(wx - 1, wy - 5, 3, 5);
  } else if (cust.spoiler === 'gt_wing') {
    ctx.fillStyle = '#090d16';
    ctx.fillRect(wx, wy - 13, 3, 13);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(wx - 10, wy - 16, 22, 4);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(wx - 10, wy - 17, 4, 6);
  }

  // Main curved chassis body
  traceSmoothClosedPath(ctx, bp.bodyPath);
  const bodyGrad = ctx.createLinearGradient(0, 19, 0, 57);
  bodyGrad.addColorStop(0, specHighlight);
  bodyGrad.addColorStop(0.28, upperTone);
  bodyGrad.addColorStop(0.55, mainColor);
  bodyGrad.addColorStop(0.84, lowerTone);
  bodyGrad.addColorStop(1, skirtShadow);
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  // Clip interior paint details (two-tone, carbon hood, decals, beltline highlight, front splitter)
  ctx.save();
  traceSmoothClosedPath(ctx, bp.bodyPath);
  ctx.clip();

  // AE86 Panda two-tone lower trim
  if (bp.twoToneLowerY) {
    ctx.fillStyle = '#111827';
    ctx.fillRect(10, bp.twoToneLowerY, 200, 16);
    ctx.fillStyle = '#334155';
    ctx.fillRect(10, bp.twoToneLowerY, 200, 1);
  }

  // Carbon Fiber Hood
  if (cust.carbonHood) {
    const [hs, he, hy] = bp.hoodRange;
    ctx.fillStyle = '#111827';
    ctx.fillRect(hs, hy - 2, he - hs + 4, 6);
    ctx.fillStyle = '#263348';
    for (let cx = hs; cx < he; cx += 4) {
      ctx.fillRect(cx, hy - 1, 2, 2);
      ctx.fillRect(cx + 2, hy + 1, 2, 2);
    }
  }

  // Decals / Adesivos
  if (cust.decal === 'racing_stripe') {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(22, 42, 168, 2);
    ctx.fillStyle = '#0ea5e9';
    ctx.fillRect(22, 44, 168, 2);
  } else if (cust.decal === 'jdm_kanji') {
    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(68, 45, 58, 2);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(82, 40, 8, 1);
    ctx.fillRect(85, 39, 2, 8);
    ctx.fillRect(94, 40, 7, 1);
    ctx.fillRect(97, 40, 2, 7);
    ctx.fillRect(105, 41, 6, 5);
  } else if (cust.decal === 'drift_pro') {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(82, 38, 28, 12);
    ctx.fillStyle = '#090d16';
    // Stylized "77"
    ctx.fillRect(86, 40, 7, 2);
    ctx.fillRect(91, 42, 2, 5);
    ctx.fillRect(97, 40, 7, 2);
    ctx.fillRect(102, 42, 2, 5);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(24, 46, 56, 3);
    ctx.fillRect(112, 46, 74, 3);
  }

  // Specular metallic beltline highlight & dark lower rocker/splitter
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(bp.beltline[0], bp.beltline[1]);
  ctx.lineTo(bp.beltline[2], bp.beltline[3]);
  ctx.stroke();

  // Lower black carbon side skirt & front chin splitter
  ctx.fillStyle = '#0b0f19';
  ctx.fillRect(16, 54, 186, 4);
  ctx.restore();

  // Hood scoop (Impreza WRX STI)
  if (bp.hoodScoop) {
    const [sx, sy, sw, sh] = bp.hoodScoop;
    ctx.fillStyle = cust.carbonHood ? '#0f172a' : upperTone;
    ctx.fillRect(sx, sy, sw, sh);
    ctx.fillStyle = '#090d16';
    ctx.fillRect(sx + sw - 3, sy + 1, 3, sh - 1);
  }

  // Crisp outer body contour stroke
  ctx.strokeStyle = '#070a10';
  ctx.lineWidth = 1.4;
  traceSmoothClosedPath(ctx, bp.bodyPath);
  ctx.stroke();

  // Curved Window Greenhouse
  traceSmoothClosedPath(ctx, bp.windowPath);
  const winGrad = ctx.createLinearGradient(0, 20, 0, 35);
  winGrad.addColorStop(0, '#16233a');
  winGrad.addColorStop(1, '#090f1b');
  ctx.fillStyle = winGrad;
  ctx.fill();

  // Driver helmet & rollbar inside cabin
  ctx.save();
  traceSmoothClosedPath(ctx, bp.windowPath);
  ctx.clip();
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(88, 25, 8, 9);
  ctx.fillStyle = '#334155';
  ctx.fillRect(90, 26, 4, 4);
  // Glass diagonal reflection streak
  ctx.fillStyle = 'rgba(186, 230, 253, 0.22)';
  ctx.beginPath();
  ctx.moveTo(76, 21);
  ctx.lineTo(94, 21);
  ctx.lineTo(82, 34);
  ctx.lineTo(68, 34);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Window frame & pillars
  ctx.strokeStyle = '#070a10';
  ctx.lineWidth = 1.2;
  traceSmoothClosedPath(ctx, bp.windowPath);
  ctx.stroke();

  ctx.fillStyle = '#090d16';
  for (const px of bp.pillarsX) {
    ctx.fillRect(px, 21, 3, 13);
  }

  // Door shutlines & handles
  ctx.fillStyle = 'rgba(9, 13, 22, 0.55)';
  ctx.fillRect(bp.doorSeamX[0], 35, 1, 18);
  ctx.fillRect(bp.doorSeamX[1], 35, 1, 18);
  if (bp.isFourDoor) {
    ctx.fillRect(102, 34, 1, 19);
    ctx.fillStyle = '#090d16';
    ctx.fillRect(80, 37, 5, 2);
  }
  ctx.fillStyle = '#090d16';
  ctx.fillRect(bp.doorSeamX[0] + 6, 37, 5, 2);

  // Side mirror
  ctx.fillStyle = upperTone;
  ctx.fillRect(bp.mirror[0], bp.mirror[1], 6, 3);
  ctx.strokeStyle = '#070a10';
  ctx.lineWidth = 1;
  ctx.strokeRect(bp.mirror[0], bp.mirror[1], 6, 3);

  // Side air intakes / fender vents
  if (bp.sideIntake) {
    const [ix, iy, iw, ih] = bp.sideIntake;
    ctx.fillStyle = '#090d16';
    ctx.fillRect(ix, iy, iw, ih);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(ix + 1, iy + 1, iw - 2, 1);
  }
  if (bp.fenderVent) {
    const [vx, vy, vw, vh] = bp.fenderVent;
    ctx.fillStyle = '#090d16';
    ctx.fillRect(vx, vy, vw, vh);
  }

  // Front-Mount Intercooler (FMIC) in bumper grille
  if (turboLvl >= 1 || spec.stockBoostBar > 0) {
    ctx.fillStyle = '#070a10';
    ctx.fillRect(188, 49, 11, 6);
    ctx.fillStyle = turboLvl >= 2 ? '#e2e8f0' : '#94a3b8';
    ctx.fillRect(189, 50, 9, 4);
    ctx.fillStyle = '#475569';
    ctx.fillRect(189, 52, 9, 1);
  }

  // Detailed Multi-Element Headlight
  const hl = bp.headlight;
  ctx.fillStyle = opts.headlights ? '#fef9c3' : '#e2e8f0';
  ctx.fillRect(hl.x, hl.y, hl.w, hl.h);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(hl.x + 2, hl.y + 1, 3, 2);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(hl.x, hl.y + 1, 2, 2);

  // Detailed Model-Specific Taillights
  const tl = bp.taillight;
  ctx.fillStyle = opts.braking ? '#ff1e4d' : '#be123c';
  ctx.fillRect(tl.x, tl.y, tl.w, tl.h);
  if (tl.style === 'gtr') {
    ctx.fillStyle = '#fda4af';
    ctx.fillRect(tl.x + 1, tl.y + 1, 2, 2);
    ctx.fillRect(tl.x + 4, tl.y + 1, 2, 2);
  } else if (tl.style === 'strip') {
    ctx.fillStyle = '#fecdd3';
    ctx.fillRect(tl.x + 1, tl.y + 1, tl.w - 2, 1);
  } else {
    ctx.fillStyle = '#fb923c';
    ctx.fillRect(tl.x + 1, tl.y + 1, 2, 2);
  }

  // Exhaust tip & Backfire Flame
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(bp.exhaust[0], bp.exhaust[1] - 2, 6, 3);
  if (opts.backfire) {
    ctx.fillStyle = '#f97316';
    ctx.fillRect(bp.exhaust[0] - 12, bp.exhaust[1] - 3, 12, 5);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(bp.exhaust[0] - 8, bp.exhaust[1] - 2, 8, 3);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(bp.exhaust[0] - 3, bp.exhaust[1] - 2, 3, 2);
  }

  // Wheel arches (dark inner wheelhouse + raised painted fender lip)
  ctx.fillStyle = '#05070c';
  ctx.beginPath();
  ctx.arc(bp.rearAxleX, bp.groundY - dropPx + 1, bp.wheelR + 3, Math.PI, 0);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(bp.frontAxleX, bp.groundY - dropPx + 1, bp.wheelR + 3, Math.PI, 0);
  ctx.fill();

  ctx.strokeStyle = specHighlight;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(bp.rearAxleX, bp.groundY - dropPx + 1, bp.wheelR + 3.5, Math.PI + 0.15, -0.15);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(bp.frontAxleX, bp.groundY - dropPx + 1, bp.wheelR + 3.5, Math.PI + 0.15, -0.15);
  ctx.stroke();

  ctx.restore(); // End suspension drop transform so tires stay planted

  // Circular detailed wheels planted on asphalt
  drawWheel(
    ctx,
    bp.rearAxleX,
    bp.groundY,
    bp.wheelR,
    cust.wheelStyle,
    opts.wheelAngleRad ?? 0,
    opts.speedMs ?? 0,
  );
  drawWheel(
    ctx,
    bp.frontAxleX,
    bp.groundY,
    bp.wheelR,
    cust.wheelStyle,
    opts.wheelAngleRad ?? 0,
    opts.speedMs ?? 0,
  );

  ctx.restore();
  return canvas;
}

export function drawCarSprite(
  targetCtx: CanvasRenderingContext2D,
  x: number,
  y: number,
  opts: DrawCarOptions,
): void {
  const sprite = renderCarToOffscreen(opts);
  const scale = opts.scale ?? 1.5;
  const drawW = SPRITE_W * scale;
  const drawH = SPRITE_H * scale;

  targetCtx.save();
  targetCtx.imageSmoothingEnabled = false;

  // Wet asphalt mirror reflection anchored cleanly under tires
  if (opts.reflection) {
    targetCtx.save();
    targetCtx.globalAlpha = 0.22;
    targetCtx.translate(x, y + 70 * scale);
    targetCtx.scale(1, -0.72);
    targetCtx.translate(0, -70 * scale);
    targetCtx.drawImage(sprite, 0, 0, drawW, drawH);
    targetCtx.restore();
  }

  // Headlight beam cone
  if (opts.headlights) {
    const beamX = x + 196 * scale;
    const beamY = y + 42 * scale;
    const grad = targetCtx.createLinearGradient(beamX, beamY, beamX + 115 * scale, beamY);
    grad.addColorStop(0, 'rgba(254, 249, 195, 0.34)');
    grad.addColorStop(1, 'rgba(254, 249, 195, 0)');
    targetCtx.fillStyle = grad;
    targetCtx.beginPath();
    targetCtx.moveTo(beamX, beamY);
    targetCtx.lineTo(beamX + 115 * scale, beamY - 14 * scale);
    targetCtx.lineTo(beamX + 115 * scale, beamY + 26 * scale);
    targetCtx.closePath();
    targetCtx.fill();
  }

  targetCtx.drawImage(sprite, Math.round(x), Math.round(y), drawW, drawH);
  targetCtx.restore();
}
