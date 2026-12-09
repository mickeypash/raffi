import { Spring, clamp, damp } from '../engine/core';
import { C, rr, fillStroke, circle, text } from './draw';
import { BlockDef, drawBlock } from './blocks';

const SH = { x: 125, y: -130 };
const PIVOT = { x: 170, y: 0 };

export class Excavator {
  facing = 1;
  scale = 1;
  L1 = 430;
  L2 = 350;
  wl = { x: 380, y: -260 };
  target = { x: 380, y: -260 };
  boomA = 0;
  stickA = 0;
  bucketA = 0.2;
  bucketTarget = 0.2;
  track = 0;
  rock = new Spring(0, 70, 6);
  rockTarget = 0;
  driverWave = 0;
  lights = 0;
  load = 0;
  block: BlockDef | null = null;
  speed = 0;
  t = 0;
  maxSpeed = 950;
  glowBucket = 0;

  constructor(public x: number, public y: number) { this.solve(); }

  toLocal(wx: number, wy: number) { return { x: (wx - this.x) / (this.scale * this.facing), y: (wy - this.y) / this.scale }; }
  toWorld(lx: number, ly: number) { return { x: this.x + lx * this.scale * this.facing, y: this.y + ly * this.scale }; }

  private rot(p: { x: number; y: number }) {
    const a = this.rock.x, c = Math.cos(a), s = Math.sin(a);
    const dx = p.x - PIVOT.x, dy = p.y - PIVOT.y;
    return { x: PIVOT.x + dx * c - dy * s, y: PIVOT.y + dx * s + dy * c };
  }

  shoulderLocal() { return this.rot(SH); }

  setTargetWorld(wx: number, wy: number) {
    const l = this.toLocal(wx, wy);
    this.target.x = l.x; this.target.y = l.y;
  }

  clampTarget(p: { x: number; y: number }) {
    const s = this.shoulderLocal();
    p.x = Math.max(p.x, s.x + 150);
    p.y = Math.min(p.y, -40);
    const dx = p.x - s.x, dy = p.y - s.y, d = Math.hypot(dx, dy);
    const maxR = this.L1 + this.L2 - 12, minR = 170;
    if (d > maxR) { p.x = s.x + (dx / d) * maxR; p.y = s.y + (dy / d) * maxR; }
    if (d < minR) { p.x = s.x + (dx / d) * minR; p.y = s.y + (dy / d) * minR; }
    return p;
  }

  update(dt: number) {
    this.t += dt;
    this.clampTarget(this.target);
    const dx = this.target.x - this.wl.x, dy = this.target.y - this.wl.y;
    const d = Math.hypot(dx, dy);
    const step = Math.min(d, Math.max(this.maxSpeed * dt * Math.min(1, d / 120), d * Math.min(1, 6 * dt)));
    if (d > 0.01) { this.wl.x += (dx / d) * step; this.wl.y += (dy / d) * step; }
    this.speed = dt > 0 ? step / dt : 0;
    this.clampTarget(this.wl);
    this.solve();
    this.bucketA = damp(this.bucketA, this.bucketTarget, 9, dt);
    const reach = clamp((this.wl.x - 200) / 500, 0, 1);
    this.rock.step(this.rockTarget + (this.load > 0.5 ? 0.022 * reach : 0.006 * reach), dt);
    this.driverWave = Math.max(0, this.driverWave - dt);
    this.lights = Math.max(0, this.lights - dt);
    this.glowBucket = Math.max(0, this.glowBucket - dt);
  }

  solve() {
    const s = this.shoulderLocal();
    const dx = this.wl.x - s.x, dy = this.wl.y - s.y;
    const d = clamp(Math.hypot(dx, dy), Math.abs(this.L1 - this.L2) + 1, this.L1 + this.L2 - 1);
    const base = Math.atan2(dy, dx);
    const a = Math.acos(clamp((this.L1 * this.L1 + d * d - this.L2 * this.L2) / (2 * this.L1 * d), -1, 1));
    this.boomA = clamp(base - a, -1.15 + this.rock.x, 0.25);
    const ex = s.x + Math.cos(this.boomA) * this.L1, ey = s.y + Math.sin(this.boomA) * this.L1;
    const wx = s.x + Math.cos(base) * d, wy = s.y + Math.sin(base) * d;
    this.stickA = this.boomA + clamp(Math.atan2(wy - ey, wx - ex) - this.boomA, 0.35, 2.7);
  }

  elbowLocal() {
    const s = this.shoulderLocal();
    return { x: s.x + Math.cos(this.boomA) * this.L1, y: s.y + Math.sin(this.boomA) * this.L1 };
  }
  wristLocal() {
    const e = this.elbowLocal();
    return { x: e.x + Math.cos(this.stickA) * this.L2, y: e.y + Math.sin(this.stickA) * this.L2 };
  }
  private bucketPoint(px: number, py: number) {
    const w = this.wristLocal(), a = this.bucketA, c = Math.cos(a), s = Math.sin(a);
    return { x: w.x + px * c - py * s, y: w.y + px * s + py * c };
  }
  bucketCenterWorld() { const p = this.bucketPoint(-14, 50); return this.toWorld(p.x, p.y); }
  teethWorld() { const p = this.bucketPoint(-62, 86); return this.toWorld(p.x, p.y); }
  bucketProbesWorld() { return [[-62, 86], [-6, 94], [-14, 50], [30, 60]].map(([x, y]) => { const p = this.bucketPoint(x, y); return this.toWorld(p.x, p.y); }); }
  bucketMouthWorld() { const p = this.bucketPoint(-56, 50); return this.toWorld(p.x, p.y); }
  bucketOffset() { return { x: -14 * this.facing * this.scale, y: 50 * this.scale }; }
  cabHit(wx: number, wy: number) {
    const l = this.toLocal(wx, wy);
    return l.x > -50 && l.x < 110 && l.y > -310 && l.y < -90;
  }
  bodyHit(wx: number, wy: number) {
    const l = this.toLocal(wx, wy);
    return l.x > -200 && l.x < 160 && l.y > -300 && l.y < 0;
  }
  exhaustWorld() { const p = this.rot({ x: -112, y: -248 }); return this.toWorld(p.x, p.y); }

  draw(ctx: CanvasRenderingContext2D) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.scale(this.scale * this.facing, this.scale);
    ctx.fillStyle = 'rgba(40,30,20,0.2)';
    ctx.beginPath(); ctx.ellipse(0, 4, 210, 18, 0, 0, Math.PI * 2); ctx.fill();
    this.drawTracks(ctx);
    ctx.save();
    ctx.translate(PIVOT.x, PIVOT.y);
    ctx.rotate(this.rock.x);
    ctx.translate(-PIVOT.x, -PIVOT.y);
    this.drawHouse(ctx);
    ctx.restore();
    this.drawArm(ctx);
    ctx.restore();
  }

  private drawTracks(ctx: CanvasRenderingContext2D) {
    rr(ctx, -182, -82, 364, 82, 41);
    fillStroke(ctx, C.steelDark, '#16171c', 4);
    ctx.save();
    rr(ctx, -176, -76, 352, 70, 35);
    ctx.setLineDash([16, 10]);
    ctx.lineDashOffset = -this.track;
    ctx.strokeStyle = '#5c6270';
    ctx.lineWidth = 9;
    ctx.stroke();
    ctx.restore();
    rr(ctx, -150, -62, 300, 44, 22);
    ctx.fillStyle = C.steel; ctx.fill();
    for (const [x, r] of [[-140, 26], [140, 26]] as const) {
      circle(ctx, x, -41, r); fillStroke(ctx, C.yellowDark, '#16171c', 3);
      ctx.save(); ctx.translate(x, -41); ctx.rotate(this.track / 26);
      ctx.fillStyle = C.steelDark;
      for (let i = 0; i < 5; i++) { ctx.rotate((Math.PI * 2) / 5); circle(ctx, 0, -13, 4); ctx.fill(); }
      ctx.restore();
      circle(ctx, x, -41, 7); ctx.fillStyle = C.steelLight; ctx.fill();
    }
    for (let i = -2; i <= 2; i++) {
      circle(ctx, i * 50, -36, 13);
      fillStroke(ctx, C.steelLight, '#16171c', 3);
      circle(ctx, i * 50, -36, 4); ctx.fillStyle = C.steelDark; ctx.fill();
    }
  }

  private drawHouse(ctx: CanvasRenderingContext2D) {
    rr(ctx, -128, -102, 250, 24, 8);
    fillStroke(ctx, C.steel, '#16171c', 3);
    ctx.beginPath(); ctx.moveTo(-112, -205); ctx.lineTo(-112, -245);
    ctx.strokeStyle = '#3b3e47'; ctx.lineWidth = 12; ctx.lineCap = 'round'; ctx.stroke();
    ctx.lineCap = 'butt';
    rr(ctx, -122, -252, 20, 10, 3); ctx.fillStyle = '#2a2c33'; ctx.fill();
    rr(ctx, -192, -178, 46, 82, 20);
    fillStroke(ctx, C.yellowDark, C.outline, 4);
    const g = ctx.createLinearGradient(0, -210, 0, -96);
    g.addColorStop(0, C.yellowLight); g.addColorStop(0.35, C.yellow); g.addColorStop(1, C.yellowDark);
    rr(ctx, -178, -208, 196, 112, 20);
    fillStroke(ctx, g, C.outline, 4);
    ctx.fillStyle = 'rgba(58,42,26,0.55)';
    for (let i = 0; i < 4; i++) { rr(ctx, -158 + i * 20, -186, 10, 40, 5); ctx.fill(); }
    text(ctx, 'RAFFI', -88, -128, 24, '#3a2a1a', 'rgba(0,0,0,0)', 0);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    rr(ctx, -166, -202, 150, 8, 4); ctx.fill();
    ctx.save();
    ctx.translate(-50, 0);
    ctx.beginPath();
    ctx.moveTo(20, -98);
    ctx.lineTo(20, -262);
    ctx.quadraticCurveTo(20, -284, 44, -284);
    ctx.lineTo(112, -284);
    ctx.quadraticCurveTo(132, -284, 136, -264);
    ctx.lineTo(150, -150);
    ctx.lineTo(150, -98);
    ctx.closePath();
    fillStroke(ctx, g, C.outline, 4);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(36, -150); ctx.lineTo(36, -256); ctx.quadraticCurveTo(36, -268, 48, -268);
    ctx.lineTo(108, -268); ctx.quadraticCurveTo(120, -268, 122, -256); ctx.lineTo(136, -156); ctx.lineTo(136, -150);
    ctx.closePath();
    const gl = ctx.createLinearGradient(36, -268, 136, -150);
    gl.addColorStop(0, '#e6f7ff'); gl.addColorStop(1, C.glassDark);
    ctx.fillStyle = gl; ctx.fill();
    ctx.clip();
    this.drawDriver(ctx, 80, -160);
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath(); ctx.moveTo(60, -268); ctx.lineTo(80, -268); ctx.lineTo(40, -180); ctx.lineTo(36, -200); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = C.outline; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(36, -150); ctx.lineTo(36, -256); ctx.quadraticCurveTo(36, -268, 48, -268);
    ctx.lineTo(108, -268); ctx.quadraticCurveTo(120, -268, 122, -256); ctx.lineTo(136, -156); ctx.lineTo(136, -150);
    ctx.closePath(); ctx.stroke();
    const on = this.lights > 0 && Math.floor(this.lights * 8) % 2 === 0;
    rr(ctx, 60, -300, 26, 16, 6);
    fillStroke(ctx, on ? '#ffdd55' : '#ff9a2e', C.outline, 3);
    if (on) {
      ctx.fillStyle = 'rgba(255,220,80,0.35)';
      circle(ctx, 73, -292, 36); ctx.fill();
    }
    circle(ctx, 146, -124, 9);
    fillStroke(ctx, this.lights > 0 ? '#fffbd0' : '#f2f2f2', C.outline, 3);
    if (this.lights > 0) {
      ctx.fillStyle = 'rgba(255,250,200,0.45)';
      ctx.beginPath(); ctx.moveTo(150, -124); ctx.lineTo(300, -170); ctx.lineTo(300, -80); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    rr(ctx, 70, -150, 80, 54, 10);
    fillStroke(ctx, C.yellowDark, C.outline, 4);
  }

  private drawDriver(ctx: CanvasRenderingContext2D, x: number, y: number) {
    ctx.save();
    ctx.translate(x, y);
    rr(ctx, -24, -30, 48, 50, 14); fillStroke(ctx, C.orange, C.outline, 3);
    ctx.fillStyle = '#d6ff3f'; ctx.fillRect(-24, -12, 48, 7);
    const wave = this.driverWave > 0 ? Math.sin(this.t * 16) * 0.5 : 0;
    ctx.save();
    ctx.translate(18, -18);
    ctx.rotate(this.driverWave > 0 ? -2.3 + wave : 0.3);
    rr(ctx, -6, 0, 12, 34, 6); fillStroke(ctx, C.orange, C.outline, 3);
    circle(ctx, 0, 36, 7); fillStroke(ctx, C.skin, C.outline, 2.5);
    ctx.restore();
    circle(ctx, 0, -50, 20); fillStroke(ctx, C.skin, C.outline, 3);
    ctx.fillStyle = C.outline;
    circle(ctx, 7, -52, 2.8); ctx.fill();
    circle(ctx, -5, -52, 2.8); ctx.fill();
    ctx.strokeStyle = C.outline; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(2, -46, 7, 0.2, Math.PI - 0.2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -58, 22, Math.PI, 0); ctx.closePath();
    fillStroke(ctx, C.yellow, C.outline, 3);
    rr(ctx, -26, -60, 54, 7, 3); fillStroke(ctx, C.yellow, C.outline, 2.5);
    ctx.restore();
  }

  private piston(ctx: CanvasRenderingContext2D, a: { x: number; y: number }, b: { x: number; y: number }, w = 14) {
    const mx = a.x + (b.x - a.x) * 0.55, my = a.y + (b.y - a.y) * 0.55;
    ctx.lineCap = 'round';
    ctx.strokeStyle = C.outline; ctx.lineWidth = w * 0.55 + 4;
    ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.strokeStyle = C.chrome; ctx.lineWidth = w * 0.55;
    ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.strokeStyle = C.outline; ctx.lineWidth = w + 4;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(mx, my); ctx.stroke();
    ctx.strokeStyle = C.steelLight; ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(mx, my); ctx.stroke();
    ctx.lineCap = 'butt';
  }

  private drawArm(ctx: CanvasRenderingContext2D) {
    const s = this.shoulderLocal();
    const e = this.elbowLocal();
    const w = this.wristLocal();
    const bx = e.x - s.x, by = e.y - s.y, bl = Math.hypot(bx, by);
    const nx = -by / bl, ny = bx / bl;
    const flip = ny > 0 ? -1 : 1;
    const ctrl = { x: s.x + bx * 0.45 + nx * 46 * flip, y: s.y + by * 0.45 + ny * 46 * flip };
    const sdx = Math.cos(this.stickA), sdy = Math.sin(this.stickA);
    const heel = { x: e.x - sdx * 56, y: e.y - sdy * 56 };
    const boomMid = { x: s.x + bx * 0.5 + nx * 20 * flip, y: s.y + by * 0.5 + ny * 20 * flip };
    const body = this.rot({ x: 70, y: -96 });
    this.piston(ctx, body, { x: s.x + bx * 0.42 - nx * 18 * flip, y: s.y + by * 0.42 - ny * 18 * flip }, 18);
    const strokeBand = (pts: () => void, wd: number, col: string) => {
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.strokeStyle = C.outline; ctx.lineWidth = wd + 8; pts(); ctx.stroke();
      ctx.strokeStyle = col; ctx.lineWidth = wd; pts(); ctx.stroke();
    };
    const boomPath = () => { ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.quadraticCurveTo(ctrl.x, ctrl.y, e.x, e.y); };
    strokeBand(boomPath, 44, C.yellow);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(s.x + nx * 12 * flip, s.y + ny * 12 * flip);
    ctx.quadraticCurveTo(ctrl.x + nx * 12 * flip, ctrl.y + ny * 12 * flip, e.x + nx * 10 * flip, e.y + ny * 10 * flip);
    ctx.stroke();
    this.piston(ctx, boomMid, heel, 14);
    const stickPath = () => { ctx.beginPath(); ctx.moveTo(heel.x, heel.y); ctx.lineTo(w.x, w.y); };
    strokeBand(stickPath, 30, C.yellow);
    ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(heel.x + nx * 0, heel.y - 8); ctx.lineTo(w.x, w.y - 8); ctx.stroke();
    const bA = this.bucketA, bc = Math.cos(bA), bs = Math.sin(bA);
    const link = { x: w.x + (-30) * bc - (-6) * bs, y: w.y + (-30) * bs + (-6) * bc };
    this.piston(ctx, { x: e.x + sdx * 60 - sdy * 22, y: e.y + sdy * 60 + sdx * 22 }, link, 11);
    this.drawBucket(ctx, w.x, w.y);
    for (const p of [s, e, w]) {
      circle(ctx, p.x, p.y, 13); fillStroke(ctx, C.steelLight, C.outline, 3);
      circle(ctx, p.x, p.y, 5); ctx.fillStyle = C.steelDark; ctx.fill();
    }
  }

  private drawBucket(ctx: CanvasRenderingContext2D, x: number, y: number) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(this.bucketA);
    if (this.glowBucket > 0) {
      ctx.shadowColor = 'rgba(255,255,180,1)';
      ctx.shadowBlur = 40;
    }
    if (this.block) {
      ctx.save();
      drawBlock(ctx, this.block, -54, 40, 0.72, -this.bucketA + 0.15);
      ctx.restore();
    }
    if (this.load > 0.05) {
      ctx.fillStyle = C.soil;
      ctx.beginPath();
      ctx.moveTo(-64, 86);
      ctx.quadraticCurveTo(-64 - 50 * this.load, 50, -40, 12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = C.soilLight;
      for (const [px, py, r] of [[-70, 60, 9], [-62, 34, 7], [-78, 44, 6]]) {
        circle(ctx, px - (1 - this.load) * 20, py, r * this.load); ctx.fill();
      }
    }
    ctx.beginPath();
    ctx.moveTo(-40, 12);
    ctx.lineTo(-14, -10);
    ctx.quadraticCurveTo(26, -6, 34, 36);
    ctx.quadraticCurveTo(38, 84, -6, 94);
    ctx.lineTo(-64, 86);
    ctx.quadraticCurveTo(-30, 70, -40, 12);
    ctx.closePath();
    const g = ctx.createLinearGradient(-60, 0, 40, 90);
    g.addColorStop(0, C.yellowLight); g.addColorStop(1, C.yellowDark);
    fillStroke(ctx, g, C.outline, 4);
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(58,42,26,0.25)';
    ctx.beginPath(); ctx.moveTo(-6, 94); ctx.quadraticCurveTo(38, 84, 34, 36); ctx.lineTo(24, 40); ctx.quadraticCurveTo(26, 76, -6, 84); ctx.closePath(); ctx.fill();
    ctx.fillStyle = C.chrome; ctx.strokeStyle = C.outline; ctx.lineWidth = 2.5;
    for (let i = 0; i < 3; i++) {
      const tx = -10 - i * 18, ty = 92 - i * 3;
      ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx - 16, ty + 2); ctx.lineTo(tx - 8, ty - 8); ctx.closePath();
      ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }
}
