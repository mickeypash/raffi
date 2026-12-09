import { Spring } from '../engine/core';
import { C, rr, fillStroke, circle } from './draw';
import { BlockDef, drawBlock } from './blocks';

export const BED_PIVOT = { x: -218, y: -112 };
export const SLOTS = [62, 152, 242];

export class DumpTruck {
  facing = 1;
  scale = 1;
  tilt = 0;
  wheelRot = 0;
  bed = 0;
  susp = new Spring(0, 160, 9);
  sway = new Spring(0, 120, 7);
  wobble = new Spring(0, 90, 5);
  soil = 0;
  cargo: (BlockDef | null)[] = [null, null, null];
  honk = 0;
  lights = 0;
  driverWave = 0;
  mud = 0;
  t = 0;
  glowBed = 0;

  constructor(public x: number, public y: number) {}

  toWorld(lx: number, ly: number) {
    const c = Math.cos(this.tilt), s = Math.sin(this.tilt);
    const rx = lx * c - ly * s, ry = lx * s + ly * c;
    return { x: this.x + rx * this.scale * this.facing, y: this.y + ry * this.scale };
  }
  bedToWorld(bx: number, by: number) {
    const a = -this.bed, c = Math.cos(a), s = Math.sin(a);
    return this.toWorld(BED_PIVOT.x + bx * c - by * s, BED_PIVOT.y + this.susp.x + bx * s + by * c);
  }
  slotWorld(i: number) { return this.bedToWorld(SLOTS[i], -118); }
  bedCenterWorld() { return this.bedToWorld(150, -112); }

  hit(wx: number, wy: number) {
    const lx = (wx - this.x) / (this.scale * this.facing), ly = (wy - this.y) / this.scale;
    return lx > -240 && lx < 240 && ly > -280 && ly < 10;
  }
  bedHit(wx: number, wy: number) {
    const lx = (wx - this.x) / (this.scale * this.facing), ly = (wy - this.y) / this.scale;
    return lx > -240 && lx < 100 && ly > -300 && ly < -60;
  }
  cabHit(wx: number, wy: number) {
    const lx = (wx - this.x) / (this.scale * this.facing), ly = (wy - this.y) / this.scale;
    return lx > 80 && lx < 240 && ly > -280 && ly < -60;
  }

  update(dt: number) {
    this.t += dt;
    this.susp.step(0, dt);
    this.sway.step(0, dt);
    this.wobble.step(0, dt);
    this.honk = Math.max(0, this.honk - dt);
    this.lights = Math.max(0, this.lights - dt);
    this.driverWave = Math.max(0, this.driverWave - dt);
    this.glowBed = Math.max(0, this.glowBed - dt);
  }

  draw(ctx: CanvasRenderingContext2D) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.scale(this.scale * this.facing, this.scale);
    ctx.fillStyle = 'rgba(40,30,20,0.2)';
    ctx.beginPath(); ctx.ellipse(0, 4, 240, 16, 0, 0, Math.PI * 2); ctx.fill();
    ctx.rotate(this.tilt);
    const shake = this.honk > 0 ? Math.sin(this.t * 60) * 1.5 : 0;
    ctx.save();
    ctx.translate(0, this.susp.x + shake);
    ctx.translate(0, -60);
    ctx.rotate(this.sway.x);
    ctx.translate(0, 60);
    this.drawBody(ctx);
    ctx.restore();
    this.drawWheel(ctx, -125, -46);
    this.drawWheel(ctx, 135, -46);
    ctx.restore();
  }

  private drawWheel(ctx: CanvasRenderingContext2D, x: number, y: number) {
    ctx.save();
    ctx.translate(x, y);
    circle(ctx, 0, 0, 46); fillStroke(ctx, '#2b2d33', '#121317', 4);
    ctx.rotate(this.wheelRot);
    ctx.fillStyle = '#41444d';
    for (let i = 0; i < 12; i++) { ctx.rotate(Math.PI / 6); rr(ctx, -5, -46, 10, 9, 2); ctx.fill(); }
    circle(ctx, 0, 0, 27); fillStroke(ctx, C.yellow, C.outline, 3);
    ctx.fillStyle = C.yellowDark;
    for (let i = 0; i < 5; i++) { ctx.rotate((Math.PI * 2) / 5); circle(ctx, 0, -16, 4.5); ctx.fill(); }
    circle(ctx, 0, 0, 8); fillStroke(ctx, C.steelLight, C.outline, 2.5);
    if (this.mud > 0) {
      ctx.fillStyle = `rgba(110,72,40,${Math.min(0.85, this.mud)})`;
      for (const [mx, my, mr] of [[-20, 30, 12], [24, 26, 10], [30, -10, 8], [-32, -6, 9]]) { circle(ctx, mx, my, mr); ctx.fill(); }
    }
    ctx.restore();
  }

  private drawBody(ctx: CanvasRenderingContext2D) {
    rr(ctx, -222, -116, 432, 32, 8);
    fillStroke(ctx, C.steel, '#16171c', 3);
    for (const wx of [-125, 135]) {
      ctx.beginPath(); ctx.arc(wx, -46, 60, Math.PI * 1.05, Math.PI * 1.95);
      ctx.strokeStyle = C.outline; ctx.lineWidth = 16; ctx.stroke();
      ctx.strokeStyle = C.steelDark; ctx.lineWidth = 10; ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(86, -116); ctx.lineTo(86, -268);
    ctx.strokeStyle = C.outline; ctx.lineWidth = 14; ctx.lineCap = 'round'; ctx.stroke();
    ctx.strokeStyle = C.chrome; ctx.lineWidth = 9; ctx.stroke();
    ctx.lineCap = 'butt';
    const g = ctx.createLinearGradient(0, -260, 0, -100);
    g.addColorStop(0, C.yellowLight); g.addColorStop(0.3, C.yellow); g.addColorStop(1, C.yellowDark);
    ctx.beginPath();
    ctx.moveTo(98, -108);
    ctx.lineTo(98, -236);
    ctx.quadraticCurveTo(98, -258, 120, -258);
    ctx.lineTo(178, -258);
    ctx.quadraticCurveTo(196, -258, 200, -240);
    ctx.lineTo(210, -178);
    ctx.lineTo(236, -170);
    ctx.quadraticCurveTo(246, -168, 246, -156);
    ctx.lineTo(246, -108);
    ctx.closePath();
    fillStroke(ctx, g, C.outline, 4);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(116, -180); ctx.lineTo(116, -232); ctx.quadraticCurveTo(116, -242, 126, -242);
    ctx.lineTo(176, -242); ctx.quadraticCurveTo(184, -242, 186, -234); ctx.lineTo(196, -180); ctx.closePath();
    const gl = ctx.createLinearGradient(116, -242, 196, -180);
    gl.addColorStop(0, '#e6f7ff'); gl.addColorStop(1, C.glassDark);
    ctx.fillStyle = gl; ctx.fill();
    ctx.clip();
    this.drawDriver(ctx, 152, -170);
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath(); ctx.moveTo(140, -242); ctx.lineTo(158, -242); ctx.lineTo(126, -186); ctx.lineTo(118, -196); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = C.outline; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(116, -180); ctx.lineTo(116, -232); ctx.quadraticCurveTo(116, -242, 126, -242);
    ctx.lineTo(176, -242); ctx.quadraticCurveTo(184, -242, 186, -234); ctx.lineTo(196, -180); ctx.closePath(); ctx.stroke();
    rr(ctx, 130, -160, 26, 8, 4); ctx.fillStyle = 'rgba(58,42,26,0.5)'; ctx.fill();
    ctx.fillStyle = 'rgba(58,42,26,0.5)';
    for (let i = 0; i < 3; i++) { rr(ctx, 222, -160 + i * 14, 20, 7, 3); ctx.fill(); }
    rr(ctx, 236, -118, 22, 22, 6); fillStroke(ctx, C.steelLight, C.outline, 3);
    const on = this.lights > 0;
    circle(ctx, 238, -146, 10); fillStroke(ctx, on ? '#fffbd0' : '#f4f4f4', C.outline, 3);
    if (on && Math.floor(this.lights * 8) % 2 === 0) {
      ctx.fillStyle = 'rgba(255,250,200,0.5)';
      ctx.beginPath(); ctx.moveTo(244, -146); ctx.lineTo(420, -200); ctx.lineTo(420, -90); ctx.closePath(); ctx.fill();
    }
    rr(ctx, 128, -272, 28, 14, 6);
    fillStroke(ctx, on && Math.floor(this.lights * 8) % 2 ? '#ffdd55' : '#ff9a2e', C.outline, 3);
    if (this.honk > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const r = 30 + i * 22 + (1 - this.honk) * 30;
        ctx.globalAlpha = Math.max(0, this.honk * 1.5 - i * 0.2);
        ctx.beginPath(); ctx.arc(250, -150, r, -0.5, 0.5); ctx.stroke();
      }
      ctx.globalAlpha = 1; ctx.lineCap = 'butt';
    }
    ctx.save();
    ctx.translate(BED_PIVOT.x, BED_PIVOT.y);
    ctx.rotate(-this.bed);
    this.drawBed(ctx);
    ctx.restore();
  }

  private drawBed(ctx: CanvasRenderingContext2D) {
    if (this.soil > 0.02) {
      const h = 14 + 34 * this.soil;
      ctx.fillStyle = C.soil;
      ctx.beginPath();
      ctx.moveTo(-6, -106);
      ctx.quadraticCurveTo(40, -106 - h * 1.2, 150, -106 - h);
      ctx.quadraticCurveTo(260, -106 - h * 1.2, 308, -106);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = C.soilLight;
      for (const [px, r] of [[60, 8], [130, 10], [210, 7], [270, 9]]) { circle(ctx, px, -106 - h * 0.6, r * this.soil); ctx.fill(); }
    }
    this.cargo.forEach((b, i) => {
      if (b) drawBlock(ctx, b, SLOTS[i], -118 + Math.abs(this.wobble.x) * 4, 0.82, this.wobble.x * (i - 1 + 0.5) * 0.6 + (i - 1) * 0.06);
    });
    const g = ctx.createLinearGradient(0, -120, 0, 0);
    g.addColorStop(0, '#ffb057'); g.addColorStop(0.4, C.orange); g.addColorStop(1, C.orangeDark);
    if (this.glowBed > 0) { ctx.shadowColor = 'rgba(255,255,170,1)'; ctx.shadowBlur = 40 * Math.min(1, this.glowBed * 3); }
    ctx.beginPath();
    ctx.moveTo(4, 0);
    ctx.lineTo(296, 0);
    ctx.lineTo(318, -112);
    ctx.lineTo(346, -128);
    ctx.lineTo(348, -112);
    ctx.lineTo(322, -96);
    ctx.lineTo(318, -112);
    ctx.lineTo(-14, -112);
    ctx.closePath();
    fillStroke(ctx, g, C.outline, 4);
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(120,50,0,0.45)'; ctx.lineWidth = 6;
    for (let i = 1; i < 5; i++) {
      const x = i * 62;
      ctx.beginPath(); ctx.moveTo(x - 4, -100); ctx.lineTo(x, -10); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(-6, -108, 318, 7);
    rr(ctx, -20, -118, 342, 14, 5); fillStroke(ctx, C.orangeDark, C.outline, 3);
    circle(ctx, 4, -4, 10); fillStroke(ctx, C.steelLight, C.outline, 3);
  }

  private drawDriver(ctx: CanvasRenderingContext2D, x: number, y: number) {
    ctx.save();
    ctx.translate(x, y);
    rr(ctx, -20, -14, 40, 40, 12); fillStroke(ctx, '#4d9de0', C.outline, 3);
    if (this.driverWave > 0) {
      ctx.save(); ctx.translate(14, -6); ctx.rotate(-2.4 + Math.sin(this.t * 16) * 0.5);
      rr(ctx, -5, 0, 10, 28, 5); fillStroke(ctx, '#4d9de0', C.outline, 2.5);
      circle(ctx, 0, 30, 6); fillStroke(ctx, C.skin, C.outline, 2);
      ctx.restore();
    }
    circle(ctx, 2, -30, 18); fillStroke(ctx, C.skin, C.outline, 3);
    ctx.fillStyle = C.outline;
    circle(ctx, 9, -32, 2.6); ctx.fill(); circle(ctx, -2, -32, 2.6); ctx.fill();
    ctx.strokeStyle = C.outline; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(4, -26, 6, 0.2, Math.PI - 0.2); ctx.stroke();
    ctx.fillStyle = '#ff5a4f';
    ctx.beginPath(); ctx.arc(2, -38, 19, Math.PI, 0); ctx.closePath(); fillStroke(ctx, '#ff5a4f', C.outline, 3);
    rr(ctx, 2, -42, 28, 6, 3); fillStroke(ctx, '#ff5a4f', C.outline, 2);
    ctx.restore();
  }
}
