import { C, rr, fillStroke, circle, shade } from './draw';
import { starPath } from '../engine/particles';

export interface BlockDef { color: string; frost: string; clue: 'drip' | 'sprinkles' | 'candle' }

export const BLOCKS: BlockDef[] = [
  { color: '#ff7eb6', frost: '#fff4fa', clue: 'drip' },
  { color: '#59c9f5', frost: '#fffbe6', clue: 'sprinkles' },
  { color: '#8ee07a', frost: '#fff7d6', clue: 'candle' },
];

export const BLOCK = 92;

export function drawBlock(ctx: CanvasRenderingContext2D, b: BlockDef, x: number, y: number, s = 1, rot = 0, glow = 0) {
  const h = BLOCK / 2;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(s, s);
  if (glow > 0) {
    ctx.shadowColor = 'rgba(255,255,200,0.95)';
    ctx.shadowBlur = 30 * glow;
  }
  rr(ctx, -h, -h, BLOCK, BLOCK, 14);
  fillStroke(ctx, b.color, C.outline, 4);
  ctx.shadowBlur = 0;
  ctx.save();
  rr(ctx, -h, -h, BLOCK, BLOCK, 14);
  ctx.clip();
  ctx.fillStyle = shade(b.color, -0.18);
  ctx.fillRect(-h, h - 14, BLOCK, 14);
  ctx.fillRect(h - 12, -h, 12, BLOCK);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(-h + 8, -h + 8, BLOCK - 28, 8);
  if (b.clue === 'drip') {
    ctx.fillStyle = b.frost;
    ctx.beginPath();
    ctx.moveTo(-h, -h);
    ctx.lineTo(h, -h);
    ctx.lineTo(h, -h + 18);
    for (let i = 0; i < 4; i++) {
      const x0 = h - (i + 1) * (BLOCK / 4);
      ctx.quadraticCurveTo(x0 + 12, -h + 40 - (i % 2) * 14, x0, -h + 18);
    }
    ctx.closePath();
    ctx.fill();
  } else if (b.clue === 'sprinkles') {
    const cols = ['#ffd23f', '#ff5d8f', '#ffffff', '#a06cd5', '#3bceac'];
    const pts = [[-24, -20], [10, -26], [26, 4], [-14, 10], [16, 24], [-28, 26], [0, -2], [-4, 30]];
    pts.forEach(([px, py], i) => {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(i * 1.3);
      ctx.fillStyle = cols[i % cols.length];
      rr(ctx, -7, -2.5, 14, 5, 2.5);
      ctx.fill();
      ctx.restore();
    });
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = -1; i <= 1; i++) {
      rr(ctx, i * 22 - 5, -14, 10, 34, 4);
      ctx.fill();
    }
    ctx.fillStyle = '#ffd23f';
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath(); ctx.ellipse(i * 22, -22, 5, 8, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
  ctx.fillStyle = 'rgba(58,42,26,0.55)';
  for (const [bx, by] of [[-h + 10, -h + 10], [h - 10, -h + 10], [-h + 10, h - 10], [h - 10, h - 10]]) {
    circle(ctx, bx, by, 3.5); ctx.fill();
  }
  ctx.restore();
}

export interface TierDef { w: number; h: number }
export const TIERS: TierDef[] = [{ w: 470, h: 120 }, { w: 360, h: 108 }, { w: 250, h: 96 }];

export function drawTier(ctx: CanvasRenderingContext2D, b: BlockDef, cx: number, bottom: number, w: number, h: number, t = 1) {
  ctx.save();
  const x = cx - w / 2, y = bottom - h;
  rr(ctx, x, y, w, h, 18);
  fillStroke(ctx, b.color, C.outline, 4);
  ctx.save();
  rr(ctx, x, y, w, h, 18);
  ctx.clip();
  ctx.fillStyle = shade(b.color, -0.15);
  ctx.fillRect(x, bottom - 16, w, 16);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(x + 16, y + h * 0.45, w - 32, 6);
  if (b.clue === 'sprinkles') {
    const cols = ['#ffd23f', '#ff5d8f', '#ffffff', '#a06cd5'];
    for (let i = 0; i < Math.floor(w / 28); i++) {
      const px = x + 20 + i * 28, py = y + h * 0.62 + ((i * 37) % 22);
      ctx.save(); ctx.translate(px, py); ctx.rotate(i * 1.1);
      ctx.fillStyle = cols[i % cols.length]; rr(ctx, -7, -2.5, 14, 5, 2.5); ctx.fill();
      ctx.restore();
    }
  } else if (b.clue === 'drip') {
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < Math.floor(w / 60); i++) {
      circle(ctx, x + 36 + i * 60, y + h * 0.68, 7); ctx.fill();
    }
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    for (let i = 0; i < Math.floor(w / 50); i++) {
      starPath(ctx, x + 30 + i * 50, y + h * 0.66, 10, 4.5, 5); ctx.fill();
    }
  }
  const dh = Math.min(1, t) * h * 0.42;
  ctx.fillStyle = b.frost;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + 16);
  const n = Math.max(4, Math.round(w / 48));
  for (let i = 0; i < n; i++) {
    const x1 = x + w - (i + 1) * (w / n);
    const deep = 14 + dh * (i % 2 ? 0.55 : 1);
    ctx.bezierCurveTo(x1 + (w / n) * 0.8, y + 16, x1 + (w / n) * 0.75, y + deep + 10, x1 + (w / n) * 0.5, y + deep + 10);
    ctx.bezierCurveTo(x1 + (w / n) * 0.25, y + deep + 10, x1 + (w / n) * 0.2, y + 16, x1, y + 16);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(58,42,26,0.25)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
  rr(ctx, x, y, w, h, 18);
  ctx.strokeStyle = C.outline; ctx.lineWidth = 4; ctx.stroke();
  ctx.restore();
}

export function drawThree(ctx: CanvasRenderingContext2D, x: number, y: number, s = 1, glow = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.strokeStyle = '#c98f00'; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(0, 60); ctx.lineTo(0, 114); ctx.stroke();
  if (glow) { ctx.shadowColor = 'rgba(255,230,120,1)'; ctx.shadowBlur = 40 * glow; }
  ctx.font = `900 170px Nunito, system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 16; ctx.strokeStyle = '#7a4a00'; ctx.strokeText('3', 0, 0);
  const g = ctx.createLinearGradient(0, -70, 0, 70);
  g.addColorStop(0, '#fff2a0'); g.addColorStop(0.5, '#ffc928'); g.addColorStop(1, '#f39a00');
  ctx.fillStyle = g; ctx.fillText('3', 0, 0);
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  starPath(ctx, -30, -50, 12, 5, 4); ctx.fill();
  ctx.restore();
}
