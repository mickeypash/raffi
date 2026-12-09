import { View, clamp } from '../engine/core';
import { C, rr, fillStroke, circle, shade, hazard } from './draw';

export function drawButton(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, pressed = false, pulse = 0) {
  const s = 1 + pulse;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  const dy = pressed ? 6 : 0;
  circle(ctx, 0, 10, r); ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fill();
  circle(ctx, 0, 8, r); fillStroke(ctx, shade(color, -0.35), C.outline, 5);
  const g = ctx.createRadialGradient(-r * 0.3, -r * 0.4 + dy, r * 0.1, 0, dy, r);
  g.addColorStop(0, shade(color, 0.35)); g.addColorStop(1, color);
  circle(ctx, 0, dy, r); fillStroke(ctx, g, C.outline, 5);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath(); ctx.ellipse(-r * 0.25, -r * 0.5 + dy, r * 0.45, r * 0.2, -0.4, 0, Math.PI * 2); ctx.fill();
  ctx.translate(0, dy);
  ctx.restore();
  return dy;
}

export function iconPlay(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.beginPath();
  ctx.moveTo(x - s * 0.35, y - s * 0.5);
  ctx.lineTo(x + s * 0.55, y);
  ctx.lineTo(x - s * 0.35, y + s * 0.5);
  ctx.closePath();
  ctx.lineJoin = 'round';
  fillStroke(ctx, '#fff', C.outline, 6);
}

export function iconArrow(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.beginPath();
  ctx.moveTo(x - s * 0.5, y - s * 0.18);
  ctx.lineTo(x + s * 0.05, y - s * 0.18);
  ctx.lineTo(x + s * 0.05, y - s * 0.45);
  ctx.lineTo(x + s * 0.55, y);
  ctx.lineTo(x + s * 0.05, y + s * 0.45);
  ctx.lineTo(x + s * 0.05, y + s * 0.18);
  ctx.lineTo(x - s * 0.5, y + s * 0.18);
  ctx.closePath();
  fillStroke(ctx, '#fff', C.outline, 6);
}

export function iconHorn(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, t = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(-s * 0.5, -s * 0.14);
  ctx.lineTo(-s * 0.1, -s * 0.14);
  ctx.lineTo(s * 0.3, -s * 0.42);
  ctx.lineTo(s * 0.3, s * 0.42);
  ctx.lineTo(-s * 0.1, s * 0.14);
  ctx.lineTo(-s * 0.5, s * 0.14);
  ctx.closePath();
  fillStroke(ctx, '#fff', C.outline, 6);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  for (let i = 0; i < 2; i++) {
    ctx.globalAlpha = t > 0 ? 1 : 0.85;
    ctx.beginPath(); ctx.arc(s * 0.3, 0, s * (0.2 + i * 0.17) + t * 8, -0.7, 0.7); ctx.stroke();
  }
  ctx.globalAlpha = 1; ctx.lineCap = 'butt';
  ctx.restore();
}

export function iconDump(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, a = 0.5) {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineJoin = 'round';
  rr(ctx, -s * 0.5, s * 0.1, s, s * 0.14, 4); fillStroke(ctx, '#fff', C.outline, 5);
  circle(ctx, -s * 0.3, s * 0.32, s * 0.12); fillStroke(ctx, '#fff', C.outline, 5);
  circle(ctx, s * 0.3, s * 0.32, s * 0.12); fillStroke(ctx, '#fff', C.outline, 5);
  ctx.save();
  ctx.translate(-s * 0.5, s * 0.08);
  ctx.rotate(-a);
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(s * 0.7, 0); ctx.lineTo(s * 0.78, -s * 0.36); ctx.lineTo(-s * 0.04, -s * 0.36); ctx.closePath();
  fillStroke(ctx, '#fff', C.outline, 5);
  ctx.restore();
  ctx.fillStyle = '#fff'; ctx.strokeStyle = C.outline; ctx.lineWidth = 3;
  for (const [px, py] of [[-s * 0.62, s * 0.05], [-s * 0.7, s * 0.22]]) { circle(ctx, px, py, s * 0.06); ctx.fill(); ctx.stroke(); }
  ctx.restore();
}

export function iconReplay(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineCap = 'round';
  const arc = () => { ctx.beginPath(); ctx.arc(0, 0, s * 0.36, -Math.PI * 0.35, Math.PI * 1.3); };
  ctx.strokeStyle = C.outline; ctx.lineWidth = s * 0.2; arc(); ctx.stroke();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = s * 0.12; arc(); ctx.stroke();
  const a = -Math.PI * 0.35, ax = Math.cos(a) * s * 0.36, ay = Math.sin(a) * s * 0.36;
  ctx.beginPath();
  ctx.moveTo(ax + s * 0.2, ay - s * 0.05);
  ctx.lineTo(ax - s * 0.12, ay - s * 0.22);
  ctx.lineTo(ax - s * 0.04, ay + s * 0.16);
  ctx.closePath();
  fillStroke(ctx, '#fff', C.outline, 5);
  ctx.restore();
}

export function iconSpeaker(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, muted: boolean) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(-s * 0.45, -s * 0.15); ctx.lineTo(-s * 0.2, -s * 0.15); ctx.lineTo(s * 0.08, -s * 0.4);
  ctx.lineTo(s * 0.08, s * 0.4); ctx.lineTo(-s * 0.2, s * 0.15); ctx.lineTo(-s * 0.45, s * 0.15); ctx.closePath();
  fillStroke(ctx, '#fff', C.outline, 4);
  ctx.lineCap = 'round';
  if (muted) {
    ctx.strokeStyle = C.outline; ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(s * 0.2, -s * 0.18); ctx.lineTo(s * 0.48, s * 0.18); ctx.moveTo(s * 0.48, -s * 0.18); ctx.lineTo(s * 0.2, s * 0.18); ctx.stroke();
    ctx.strokeStyle = '#ff5a4f'; ctx.lineWidth = 5; ctx.stroke();
  } else {
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 5;
    for (let i = 0; i < 2; i++) { ctx.beginPath(); ctx.arc(s * 0.08, 0, s * (0.2 + i * 0.16), -0.8, 0.8); ctx.stroke(); }
  }
  ctx.restore();
}

export function iconEnvelope(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.save();
  ctx.translate(x, y);
  rr(ctx, -s * 0.45, -s * 0.3, s * 0.9, s * 0.6, 6); fillStroke(ctx, '#fff', C.outline, 4);
  ctx.beginPath(); ctx.moveTo(-s * 0.45, -s * 0.28); ctx.lineTo(0, s * 0.06); ctx.lineTo(s * 0.45, -s * 0.28);
  ctx.strokeStyle = C.outline; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = '#ff5d8f';
  ctx.beginPath(); ctx.moveTo(0, s * 0.18); ctx.bezierCurveTo(-s * 0.18, s * 0.02, -s * 0.06, -s * 0.12, 0, -s * 0.02);
  ctx.bezierCurveTo(s * 0.06, -s * 0.12, s * 0.18, s * 0.02, 0, s * 0.18); ctx.fill();
  ctx.restore();
}

export function drawHelmet(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, filled: boolean, pop = 0) {
  ctx.save();
  ctx.translate(x, y);
  const k = s * (1 + Math.sin(Math.min(1, pop) * Math.PI) * 0.35);
  ctx.scale(k, k);
  const col = filled ? C.yellow : 'rgba(255,255,255,0.55)';
  const line = filled ? C.outline : 'rgba(58,42,26,0.45)';
  ctx.beginPath(); ctx.arc(0, 6, 30, Math.PI, 0); ctx.closePath();
  fillStroke(ctx, col, line, 4);
  rr(ctx, -40, 2, 80, 12, 6); fillStroke(ctx, col, line, 4);
  rr(ctx, -6, -26, 12, 30, 5); fillStroke(ctx, filled ? C.yellowLight : 'rgba(255,255,255,0.4)', line, 3);
  if (filled) {
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath(); ctx.ellipse(-14, -8, 8, 5, -0.6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

export function drawHelmets(ctx: CanvasRenderingContext2D, cx: number, y: number, total: number, filled: number, pops: number[]) {
  const gap = 100;
  const w = gap * total + 30;
  rr(ctx, cx - w / 2, y - 46, w, 82, 41);
  ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fill();
  for (let i = 0; i < total; i++) drawHelmet(ctx, cx + (i - (total - 1) / 2) * gap, y, 0.95, i < filled, pops[i] ?? 0);
}

type HandMode = 'drag' | 'tap' | 'hold';

export class HandHint {
  active = false;
  t = 0;
  mode: HandMode = 'tap';
  a = { x: 0, y: 0 };
  b = { x: 0, y: 0 };
  idle = 0;
  delay = 4;

  show(mode: HandMode, ax: number, ay: number, bx = ax, by = ay) {
    if (!this.active || this.mode !== mode) this.t = 0;
    this.active = true; this.mode = mode;
    this.a = { x: ax, y: ay }; this.b = { x: bx, y: by };
  }
  hide() { this.active = false; }
  poke() { this.idle = 0; this.active = false; }
  tick(dt: number) { this.idle += dt; this.t += dt; return this.idle > this.delay; }

  draw(ctx: CanvasRenderingContext2D) {
    if (!this.active) return;
    const fade = clamp(this.t * 3, 0, 1);
    if (this.mode === 'drag') {
      const cycle = 2.2, p = (this.t % cycle) / cycle;
      const move = clamp((p - 0.15) / 0.6, 0, 1);
      const e = move * move * (3 - 2 * move);
      const x = this.a.x + (this.b.x - this.a.x) * e, y = this.a.y + (this.b.y - this.a.y) * e;
      const pressed = p > 0.1 && p < 0.82;
      const alpha = fade * (p > 0.9 ? 1 - (p - 0.9) * 10 : 1);
      ctx.save();
      ctx.globalAlpha = alpha * 0.8;
      ctx.setLineDash([4, 18]); ctx.lineCap = 'round';
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 10;
      ctx.beginPath(); ctx.moveTo(this.a.x, this.a.y); ctx.lineTo(x, y); ctx.stroke();
      ctx.restore();
      ctx.globalAlpha = alpha;
      if (pressed) { ctx.fillStyle = 'rgba(255,255,255,0.5)'; circle(ctx, x, y, 26); ctx.fill(); }
      drawHand(ctx, x, y, pressed ? 0.92 : 1);
      ctx.globalAlpha = 1;
    } else {
      const cycle = this.mode === 'hold' ? 1.8 : 1.1, p = (this.t % cycle) / cycle;
      const pressed = this.mode === 'hold' ? p > 0.15 && p < 0.85 : p > 0.35 && p < 0.6;
      ctx.globalAlpha = fade;
      if (pressed) {
        const rp = this.mode === 'hold' ? (p - 0.15) / 0.7 : (p - 0.35) / 0.25;
        ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 6;
        circle(ctx, this.a.x, this.a.y, 20 + rp * 50); ctx.stroke();
      }
      drawHand(ctx, this.a.x, this.a.y + (pressed ? 6 : 0), pressed ? 0.92 : 1);
      ctx.globalAlpha = 1;
    }
  }
}

export function drawHand(ctx: CanvasRenderingContext2D, x: number, y: number, s = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.rotate(-0.35);
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-9, 2);
  ctx.lineTo(-9, 40);
  ctx.quadraticCurveTo(-30, 30, -36, 44);
  ctx.quadraticCurveTo(-38, 54, -22, 66);
  ctx.lineTo(-6, 92);
  ctx.quadraticCurveTo(4, 106, 24, 106);
  ctx.lineTo(34, 106);
  ctx.quadraticCurveTo(58, 104, 60, 80);
  ctx.lineTo(60, 52);
  ctx.quadraticCurveTo(60, 42, 50, 42);
  ctx.quadraticCurveTo(48, 34, 38, 34);
  ctx.quadraticCurveTo(34, 26, 24, 28);
  ctx.quadraticCurveTo(20, 22, 10, 24);
  ctx.lineTo(10, 2);
  ctx.quadraticCurveTo(10, -10, 0, -10);
  ctx.quadraticCurveTo(-9, -10, -9, 2);
  ctx.closePath();
  ctx.shadowColor = 'rgba(0,0,0,0.25)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 4;
  fillStroke(ctx, '#fff', C.outline, 5);
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = 'rgba(58,42,26,0.4)'; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(10, 24); ctx.lineTo(10, 44);
  ctx.moveTo(24, 28); ctx.lineTo(24, 46);
  ctx.moveTo(38, 34); ctx.lineTo(38, 48);
  ctx.stroke();
  ctx.restore();
}

export function drawWipe(ctx: CanvasRenderingContext2D, view: View, p: number, t: number) {
  if (p <= 0) return;
  const w = view.w + 300;
  const x = view.x + view.w - p * w;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x, view.y);
  ctx.lineTo(x + w + 300, view.y);
  ctx.lineTo(x + w + 300, view.y + view.h);
  ctx.lineTo(x - 150, view.y + view.h);
  ctx.closePath();
  ctx.clip();
  hazard(ctx, view.x - 200, view.y, view.w + 400, view.h, 70, t * 200);
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = C.outline; ctx.lineWidth = 12;
  ctx.beginPath(); ctx.moveTo(x, view.y); ctx.lineTo(x - 150, view.y + view.h); ctx.stroke();
  ctx.restore();
}

export function drawWorker(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, t: number, waving = true) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  const bob = Math.sin(t * 4) * 2;
  ctx.fillStyle = 'rgba(40,30,20,0.2)';
  ctx.beginPath(); ctx.ellipse(0, 2, 50, 10, 0, 0, Math.PI * 2); ctx.fill();
  rr(ctx, -26, -70, 20, 70, 8); fillStroke(ctx, '#3d6fb6', C.outline, 4);
  rr(ctx, 6, -70, 20, 70, 8); fillStroke(ctx, '#3d6fb6', C.outline, 4);
  rr(ctx, -32, -8, 30, 12, 6); fillStroke(ctx, '#5a3a20', C.outline, 3);
  rr(ctx, 2, -8, 30, 12, 6); fillStroke(ctx, '#5a3a20', C.outline, 3);
  ctx.translate(0, bob);
  ctx.save();
  ctx.translate(-34, -140);
  ctx.rotate(0.25);
  rr(ctx, -9, 0, 18, 56, 9); fillStroke(ctx, C.orange, C.outline, 4);
  circle(ctx, 0, 60, 10); fillStroke(ctx, C.skin, C.outline, 3);
  ctx.restore();
  rr(ctx, -38, -150, 76, 90, 22); fillStroke(ctx, C.orange, C.outline, 4);
  ctx.fillStyle = '#e8ff5a';
  ctx.fillRect(-36, -112, 72, 10);
  ctx.fillRect(-36, -90, 72, 10);
  ctx.save();
  ctx.translate(34, -140);
  ctx.rotate(waving ? -2.5 + Math.sin(t * 9) * 0.45 : -0.25);
  rr(ctx, -9, 0, 18, 56, 9); fillStroke(ctx, C.orange, C.outline, 4);
  circle(ctx, 0, 60, 11); fillStroke(ctx, C.skin, C.outline, 3);
  ctx.restore();
  circle(ctx, 0, -182, 34); fillStroke(ctx, C.skin, C.outline, 4);
  ctx.fillStyle = 'rgba(255,120,120,0.5)';
  circle(ctx, -18, -172, 7); ctx.fill(); circle(ctx, 20, -172, 7); ctx.fill();
  ctx.fillStyle = C.outline;
  circle(ctx, -11, -186, 4); ctx.fill(); circle(ctx, 13, -186, 4); ctx.fill();
  ctx.strokeStyle = C.outline; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(1, -176, 12, 0.15, Math.PI - 0.15); ctx.stroke();
  ctx.fillStyle = '#7a4a20';
  ctx.beginPath(); ctx.ellipse(0, -160, 22, 8, 0, 0, Math.PI); ctx.fill();
  ctx.beginPath(); ctx.arc(0, -196, 38, Math.PI, 0); ctx.closePath();
  fillStroke(ctx, C.yellow, C.outline, 4);
  rr(ctx, -46, -202, 92, 13, 6); fillStroke(ctx, C.yellow, C.outline, 4);
  rr(ctx, -7, -236, 14, 36, 6); fillStroke(ctx, C.yellowLight, C.outline, 3);
  ctx.restore();
}
