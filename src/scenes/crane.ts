import { Scene, View, Ptr, dist, Timers, lerp, easeOutBack, rand } from '../engine/core';
import { audio } from '../engine/audio';
import { Particles, CONFETTI } from '../engine/particles';
import { Ambience, drawSky, drawHills, drawSiteGround, drawTree, drawCone } from '../art/env';
import { TowerCrane } from '../art/crane';
import { DumpTruck } from '../art/truck';
import { BLOCKS, BlockDef, drawBlock, drawTier, drawThree, TIERS, BLOCK } from '../art/blocks';
import { HandHint, drawHelmets, drawWorker } from '../art/ui';
import { C, rr, fillStroke } from '../art/draw';
import type { Game } from '../game';

export const GROUND = 780;
export const BX = 720;
const PLAT = 18;

interface Piece {
  def: BlockDef | null;
  x: number; y: number; rot: number;
  st: 'ground' | 'hooked' | 'snapping' | 'placed' | 'hidden';
  slot: number; snapT: number; sx: number; sy: number; morph: number;
}

export function slotBottom(i: number) {
  let b = GROUND - PLAT;
  for (let k = 0; k < i; k++) b -= TIERS[k].h;
  return b;
}

export function drawFence(ctx: CanvasRenderingContext2D, x0: number, x1: number, y: number, h: number) {
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(x0, y - h, x1 - x0, h);
  ctx.strokeStyle = 'rgba(90,100,115,0.55)'; ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = x0; x < x1 + h; x += 16) { ctx.moveTo(x, y - h); ctx.lineTo(x - h, y); ctx.moveTo(x - h, y - h); ctx.lineTo(x, y); }
  ctx.save(); ctx.beginPath(); ctx.rect(x0, y - h, x1 - x0, h); ctx.clip();
  ctx.beginPath();
  for (let x = x0; x < x1 + h; x += 16) { ctx.moveTo(x, y - h); ctx.lineTo(x - h, y); ctx.moveTo(x - h, y - h); ctx.lineTo(x, y); }
  ctx.stroke(); ctx.restore();
  ctx.fillStyle = '#ff8a1f';
  ctx.fillRect(x0, y - h * 0.62, x1 - x0, 18);
  for (let x = x0; x <= x1; x += (x1 - x0) / 4) {
    rr(ctx, x - 5, y - h - 6, 10, h + 6, 3); fillStroke(ctx, '#9aa3b5', '#5a6070', 2.5);
    rr(ctx, x - 22, y - 8, 44, 12, 4); fillStroke(ctx, '#d9534f', '#7a2a20', 2.5);
  }
  ctx.restore();
}

export class CraneScene implements Scene {
  amb = new Ambience(-1, 0, 4);
  crane = new TowerCrane(170, GROUND, 150, 1570, 20);
  truck = new DumpTruck(1440, GROUND - 6);
  parts = new Particles();
  timers = new Timers();
  hint = new HandHint();
  pieces: Piece[] = [];
  hooked: Piece | null = null;
  placed = 0;
  drag: number | null = null;
  dragOff = { x: 0, y: 0 };
  pops = [0, 0, 0, 0];
  t = 0;
  done = false;
  cheer = 0;

  constructor(private game: Game) {
    this.truck.scale = 0.55;
    this.truck.facing = 1;
    this.truck.bed = 0.2;
    const xs = [1080, 1220, 1360];
    BLOCKS.forEach((def, i) => this.pieces.push({ def, x: xs[i], y: GROUND - BLOCK / 2 + 4, rot: rand(-0.12, 0.12), st: 'ground', slot: -1, snapT: 0, sx: 0, sy: 0, morph: 0 }));
    this.pieces.push({ def: null, x: 1230, y: GROUND - 100, rot: 0, st: 'hidden', slot: 3, snapT: 0, sx: 0, sy: 0, morph: 0 });
    this.crane.trolleyX = 900; this.crane.hookY = 420; this.crane.setTarget(900, 420);
    this.amb.birds.add(860, 128, true, '#4d9de0').add(1290, 128, true, '#ff7a59');
    this.amb.birds.add(600, 300);
    this.amb.flowers.add(60, 860).add(130, 880, undefined, 1.1).add(980, 885, undefined, 0.85).add(1520, 870).add(1450, 885, undefined, 0.9);
  }

  exit() { audio.setHydraulic(0); }

  private pieceH(p: Piece) { return p.def ? BLOCK : 190; }
  private pieceTop(p: Piece) { return { x: p.x, y: p.y - this.pieceH(p) / 2 }; }

  private slotCenter(i: number) {
    if (i >= 3) return { x: BX, y: slotBottom(3) - 95 };
    return { x: BX, y: slotBottom(i) - TIERS[i].h / 2 };
  }

  down(p: Ptr) {
    this.hint.poke();
    const hk = this.crane.hook();
    const nearHook = dist(p.x, p.y, hk.x, hk.y) < 150 || (!!this.hooked && dist(p.x, p.y, this.hooked.x, this.hooked.y) < 150);
    if (!nearHook || this.done) {
      if (this.amb.tap(p.x, p.y)) return;
      if (this.truck.hit(p.x, p.y) && !this.pieces.some((pc) => pc.st === 'ground' && dist(p.x, p.y, pc.x, pc.y) < 80)) { this.truck.honk = 1; this.truck.lights = 1; audio.horn(); return; }
      if (dist(p.x, p.y, 330, GROUND - 120) < 80) { this.cheer = 1.2; audio.boing(); return; }
      if (p.y < this.crane.jibY + 40 && p.x < this.crane.mastX + 120) { this.crane.lights = 1.5; audio.horn(true); return; }
    }
    if (this.done) return;
    this.drag = p.id;
    const h = this.crane.hook();
    const grabY = this.hooked ? this.hooked.y : h.y;
    const gx = this.hooked ? this.hooked.x : h.x;
    this.dragOff = dist(p.x, p.y, gx, grabY) < 140 ? { x: h.x - p.x, y: h.y - p.y } : { x: 0, y: this.hooked ? h.y - grabY : 0 };
    this.aim(p);
  }

  move(p: Ptr) { if (p.id === this.drag) { this.hint.poke(); this.aim(p); } }
  up(p: Ptr) { if (p.id === this.drag) this.drag = null; }

  private aim(p: Ptr) { this.crane.setTarget(p.x + this.dragOff.x, p.y + this.dragOff.y); }

  update(dt: number) {
    this.t += dt;
    this.timers.update(dt);
    this.amb.update(dt, this.game.view);
    this.crane.update(dt);
    this.truck.update(dt);
    this.parts.update(dt);
    this.cheer = Math.max(0, this.cheer - dt);
    this.pops = this.pops.map((v) => Math.max(0, v - dt * 2.5));
    audio.setHydraulic(this.crane.motion() * 0.8, 1.5);
    const h = this.crane.hook();

    if (!this.hooked && !this.done) {
      for (const pc of this.pieces) {
        if (pc.st !== 'ground') continue;
        const top = this.pieceTop(pc);
        if (dist(h.x, h.y + 14, top.x, top.y) < 100) {
          pc.st = 'hooked';
          this.hooked = pc;
          audio.click();
          audio.tone({ f: 600, f2: 900, dur: 0.12, vol: 0.12 });
          break;
        }
      }
    }
    if (this.hooked) {
      const pc = this.hooked;
      const L = 22 + this.pieceH(pc) / 2;
      pc.x = h.x + Math.sin(this.crane.swing.x) * L;
      pc.y = h.y + Math.cos(this.crane.swing.x) * L;
      pc.rot = this.crane.swing.x;
      const sc = this.slotCenter(this.placed);
      if (dist(pc.x, pc.y, sc.x, sc.y) < 190) {
        pc.st = 'snapping'; pc.snapT = 0; pc.sx = pc.x; pc.sy = pc.y; pc.slot = this.placed;
        this.hooked = null;
        this.placed++;
        this.crane.setTarget(this.crane.trolleyX, Math.min(this.crane.hookY, sc.y - 200));
        this.drag = null;
      }
    }
    for (const pc of this.pieces) {
      if (pc.st === 'snapping') {
        pc.snapT += dt / 0.35;
        const sc = this.slotCenter(pc.slot);
        const e = Math.min(1, pc.snapT);
        pc.x = lerp(pc.sx, sc.x, e); pc.y = lerp(pc.sy, sc.y, e * e); pc.rot *= 0.8;
        if (pc.snapT >= 1) this.land(pc);
      } else if (pc.st === 'placed' && pc.morph < 1) {
        pc.morph = Math.min(1, pc.morph + dt * 1.8);
      }
    }

    if (!this.done && this.hint.tick(dt)) {
      if (this.hooked) {
        const sc = this.slotCenter(this.placed);
        this.hint.show('drag', this.hooked.x, this.hooked.y, sc.x, sc.y);
      } else {
        const next = this.pieces.find((pc) => pc.st === 'ground');
        if (next) this.hint.show('drag', h.x, h.y, next.x, this.pieceTop(next).y - 10);
      }
    }
  }

  private land(pc: Piece) {
    pc.st = 'placed';
    pc.morph = 0;
    const sc = this.slotCenter(pc.slot);
    pc.x = sc.x; pc.y = sc.y; pc.rot = 0;
    audio.place();
    this.cheer = 1.2;
    this.pops[pc.slot] = 1;
    this.parts.burst(sc.x, sc.y, 26, { kind: 'star', colors: ['#fff6a0', '#ffffff', '#ffd23f', pc.def?.color ?? '#ffd23f'], speed: 500, size: 11, life: 0.9, g: 300 });
    this.parts.burst(sc.x, slotBottom(pc.slot), 14, { kind: 'puff', color: 'rgba(230,210,180,0.9)', speed: 200, spread: Math.PI, angle: -Math.PI / 2, size: 12, grow: 20, life: 0.7, g: -20 });
    if (pc.slot === 2) {
      this.timers.after(0.9, () => {
        const three = this.pieces[3];
        three.st = 'ground';
        this.parts.burst(three.x, three.y, 40, { kind: 'star', colors: ['#ffe066', '#fff', '#ffb627'], speed: 520, size: 12, life: 1, g: 200 });
        audio.sparkle();
        audio.ding();
      });
    }
    if (pc.slot === 3) {
      this.done = true;
      this.crane.lights = 3;
      this.timers.after(0.4, () => {
        audio.fanfare();
        this.parts.burst(BX, 300, 120, { kind: 'rect', colors: CONFETTI, speed: 900, size: 10, life: 2.4, g: 650, drag: 1 });
      });
      this.timers.after(1.2, () => { this.truck.honk = 1; this.truck.lights = 2; audio.horn(); });
      this.timers.after(3.4, () => this.game.go('finale'));
    }
  }

  draw(ctx: CanvasRenderingContext2D, view: View) {
    drawSky(ctx, view);
    this.amb.clouds.draw(ctx);
    drawHills(ctx, view, 0, [
      { color: '#c2e8ad', base: 560, amp: 36, freq: 0.005, par: 0, seed: 8 },
      { color: '#9fdb86', base: 650, amp: 26, freq: 0.008, par: 0, seed: 2 },
    ]);
    drawTree(ctx, 1560, 720, 0.7, 1);
    drawTree(ctx, 420, 715, 0.6, 0);
    drawSiteGround(ctx, view, GROUND);
    this.crane.drawStructure(ctx);
    this.amb.birds.draw(ctx);
    this.truck.draw(ctx);
    rr(ctx, BX - 300, GROUND - PLAT, 600, PLAT + 6, 6); fillStroke(ctx, '#b8b2a7', '#6b655c', 3);
    if (!this.done) this.drawSlot(ctx);
    const placed = this.pieces.filter((p) => p.st === 'placed').sort((a, b) => a.slot - b.slot);
    for (const pc of placed) this.drawPiece(ctx, pc);
    drawFence(ctx, BX - 320, BX + 320, GROUND, 70);
    drawWorker(ctx, 330, GROUND + 4, 0.62, this.t * (this.cheer > 0 ? 3 : 1), this.cheer > 0);
    for (const pc of this.pieces) if (pc.st === 'ground' || pc.st === 'snapping' || pc.st === 'hooked') this.drawPiece(ctx, pc);
    this.crane.drawHook(ctx);
    drawCone(ctx, 1010, GROUND + 60, 0.8);
    drawCone(ctx, 250, GROUND + 70, 0.85);
    this.parts.draw(ctx);
    this.amb.drawFront(ctx);
    drawHelmets(ctx, 800, 62, 4, this.placed, this.pops);
    this.hint.draw(ctx);
  }

  private drawSlot(ctx: CanvasRenderingContext2D) {
    const i = this.placed;
    const sc = this.slotCenter(i);
    const w = i < 3 ? TIERS[i].w : 150, h = i < 3 ? TIERS[i].h : 190;
    const a = 0.5 + Math.sin(this.t * 5) * 0.3 + (this.hooked ? 0.3 : 0);
    ctx.save();
    ctx.globalAlpha = Math.min(1, a);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    rr(ctx, sc.x - w / 2, sc.y - h / 2, w, h, 18); ctx.fill();
    ctx.setLineDash([18, 12]);
    ctx.lineDashOffset = -this.t * 40;
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 7; ctx.stroke();
    ctx.restore();
    const ay = sc.y - h / 2 - 50 + Math.sin(this.t * 6) * 10;
    ctx.beginPath(); ctx.moveTo(sc.x - 26, ay - 20); ctx.lineTo(sc.x + 26, ay - 20); ctx.lineTo(sc.x, ay + 14); ctx.closePath();
    fillStroke(ctx, '#ffd23f', C.outline, 4);
  }

  drawPiece(ctx: CanvasRenderingContext2D, pc: Piece) {
    if (pc.st === 'hidden') return;
    if (!pc.def) {
      ctx.save(); ctx.translate(pc.x, pc.y); ctx.rotate(pc.rot);
      drawThree(ctx, 0, -10, 1, pc.st === 'ground' ? 0.6 + Math.sin(this.t * 4) * 0.3 : 0.3);
      ctx.restore();
      return;
    }
    if (pc.st === 'placed') {
      const tier = TIERS[pc.slot];
      const e = easeOutBack(pc.morph);
      const w = lerp(BLOCK, tier.w, e), h = lerp(BLOCK, tier.h, Math.min(1, e));
      drawTier(ctx, pc.def, pc.x, pc.y + tier.h / 2, w, h, pc.morph);
      return;
    }
    const glow = pc.st === 'ground' ? 0.4 + Math.sin(this.t * 4 + pc.x) * 0.3 : 0;
    drawBlock(ctx, pc.def, pc.x, pc.y, 1, pc.rot, glow);
  }
}
