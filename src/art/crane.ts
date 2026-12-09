import { Spring, clamp } from '../engine/core';
import { C, rr, fillStroke, circle } from './draw';

export class TowerCrane {
  trolleyX: number;
  hookY: number;
  swing = new Spring(0, 9, 3.2);
  prevTX: number;
  ttx: number;
  thy: number;
  speed = 0;
  t = 0;
  lights = 0;

  constructor(public mastX: number, public baseY: number, public jibY: number, public jibX1: number, public jibX0: number) {
    this.trolleyX = (mastX + jibX1) / 2;
    this.hookY = jibY + 260;
    this.prevTX = this.trolleyX;
    this.ttx = this.trolleyX;
    this.thy = this.hookY;
  }

  get minX() { return this.mastX + 150; }
  get maxX() { return this.jibX1 - 40; }

  setTarget(x: number, y: number) {
    this.ttx = clamp(x, this.minX, this.maxX);
    this.thy = clamp(y, this.jibY + 110, this.baseY - 60);
  }

  update(dt: number) {
    this.t += dt;
    const maxV = 900;
    const dx = this.ttx - this.trolleyX;
    const vx = clamp(dx * 7, -maxV, maxV);
    this.trolleyX += vx * dt;
    const dy = this.thy - this.hookY;
    const vy = clamp(dy * 7, -maxV, maxV);
    this.hookY += vy * dt;
    const acc = (this.trolleyX - this.prevTX) / Math.max(dt, 1e-3);
    this.swing.v -= (acc - this.speed) * 0.0016;
    this.speed = acc;
    this.prevTX = this.trolleyX;
    this.swing.step(0, dt);
    this.swing.x = clamp(this.swing.x, -0.35, 0.35);
    this.lights = Math.max(0, this.lights - dt);
  }

  get cableLen() { return this.hookY - (this.jibY + 44); }
  hook() {
    const L = this.cableLen;
    return { x: this.trolleyX + Math.sin(this.swing.x) * L, y: this.jibY + 44 + Math.cos(this.swing.x) * L };
  }
  motion() { return Math.min(1, (Math.abs(this.ttx - this.trolleyX) + Math.abs(this.thy - this.hookY)) / 160); }

  private lattice(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, w: number, vertical: boolean) {
    ctx.strokeStyle = C.outline; ctx.lineWidth = 9; ctx.lineCap = 'round';
    const draw = (col: string, lw: number) => {
      ctx.strokeStyle = col; ctx.lineWidth = lw;
      ctx.beginPath();
      if (vertical) {
        ctx.moveTo(x0 - w / 2, y0); ctx.lineTo(x1 - w / 2, y1);
        ctx.moveTo(x0 + w / 2, y0); ctx.lineTo(x1 + w / 2, y1);
        const n = Math.floor(Math.abs(y1 - y0) / w);
        for (let i = 0; i < n; i++) {
          const ya = y0 + ((y1 - y0) * i) / n, yb = y0 + ((y1 - y0) * (i + 1)) / n;
          ctx.moveTo(x0 + (i % 2 ? w / 2 : -w / 2), ya); ctx.lineTo(x0 + (i % 2 ? -w / 2 : w / 2), yb);
        }
      } else {
        ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
        ctx.moveTo(x0, y0 + w); ctx.lineTo(x1, y1 + w);
        const n = Math.floor(Math.abs(x1 - x0) / w);
        for (let i = 0; i < n; i++) {
          const xa = x0 + ((x1 - x0) * i) / n, xb = x0 + ((x1 - x0) * (i + 1)) / n;
          ctx.moveTo(xa, y0 + (i % 2 ? w : 0)); ctx.lineTo(xb, y0 + (i % 2 ? 0 : w));
        }
      }
      ctx.stroke();
    };
    draw(C.outline, 10);
    draw(C.yellow, 5);
    ctx.lineCap = 'butt';
  }

  drawStructure(ctx: CanvasRenderingContext2D) {
    const { mastX: mx, baseY, jibY, jibX1, jibX0 } = this;
    rr(ctx, mx - 70, baseY - 30, 140, 34, 6); fillStroke(ctx, '#b8b2a7', '#6b655c', 3);
    this.lattice(ctx, mx, baseY - 30, mx, jibY + 36, 56, true);
    ctx.strokeStyle = '#6b6f7a'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(mx, jibY - 120); ctx.lineTo(jibX1 - 10, jibY);
    ctx.moveTo(mx, jibY - 120); ctx.lineTo(jibX0 + 20, jibY);
    ctx.moveTo(mx, jibY - 120); ctx.lineTo(mx + (jibX1 - mx) * 0.5, jibY);
    ctx.stroke();
    this.lattice(ctx, mx, jibY, mx, jibY - 120, 30, true);
    this.lattice(ctx, jibX0, jibY, jibX1, jibY, 36, false);
    for (let i = 0; i < 3; i++) {
      rr(ctx, jibX0 + 8 + i * 30, jibY + 36, 26, 60, 4); fillStroke(ctx, '#c9c3b8', '#6b655c', 3);
    }
    const tx = this.trolleyX;
    rr(ctx, tx - 26, jibY + 30, 52, 22, 6); fillStroke(ctx, C.steel, C.outline, 3);
    rr(ctx, mx + 22, jibY + 36, 76, 66, 10); fillStroke(ctx, C.yellow, C.outline, 4);
    rr(ctx, mx + 52, jibY + 46, 38, 36, 6); ctx.fillStyle = C.glass; ctx.fill();
    ctx.strokeStyle = C.outline; ctx.lineWidth = 3; ctx.stroke();
    circle(ctx, mx, jibY - 126, 8);
    fillStroke(ctx, this.lights > 0 && Math.floor(this.lights * 8) % 2 === 0 ? '#ffee66' : '#ff4d3d', C.outline, 3);
    if (this.lights > 0) { ctx.fillStyle = 'rgba(255,90,60,0.3)'; circle(ctx, mx, jibY - 126, 30); ctx.fill(); }
    circle(ctx, jibX1, jibY + 4, 6); ctx.fillStyle = '#ff4d3d'; ctx.fill();
  }

  drawHook(ctx: CanvasRenderingContext2D) {
    const h = this.hook();
    const tx = this.trolleyX, ty = this.jibY + 50;
    ctx.strokeStyle = '#2f3138'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(tx - 8, ty); ctx.lineTo(h.x - 8, h.y - 30);
    ctx.moveTo(tx + 8, ty); ctx.lineTo(h.x + 8, h.y - 30); ctx.stroke();
    ctx.save();
    ctx.translate(h.x, h.y);
    ctx.rotate(this.swing.x);
    rr(ctx, -24, -40, 48, 36, 10); fillStroke(ctx, C.yellow, C.outline, 4);
    hazardStripe(ctx, -24, -20, 48, 10);
    ctx.strokeStyle = C.outline; ctx.lineWidth = 10; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(0, 8); ctx.arc(-10, 8, 10, 0, Math.PI * 0.95); ctx.stroke();
    ctx.strokeStyle = C.steelLight; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(0, 8); ctx.arc(-10, 8, 10, 0, Math.PI * 0.95); ctx.stroke();
    ctx.lineCap = 'butt';
    ctx.restore();
  }
}

function hazardStripe(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.fillStyle = '#2b2b2b';
  for (let i = x - h; i < x + w; i += 14) {
    ctx.beginPath(); ctx.moveTo(i, y + h); ctx.lineTo(i + 7, y + h); ctx.lineTo(i + 7 + h, y); ctx.lineTo(i + h, y); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}
