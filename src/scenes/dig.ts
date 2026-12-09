import { Scene, View, Ptr, dist, clamp, Timers, seeded, rand } from '../engine/core';
import { audio } from '../engine/audio';
import { Particles, CONFETTI } from '../engine/particles';
import { Ambience, drawSky, drawHills, drawSiteGround, drawTree, drawCone, drawBarrier } from '../art/env';
import { Excavator } from '../art/excavator';
import { DumpTruck } from '../art/truck';
import { BLOCKS, BlockDef, drawBlock, BLOCK } from '../art/blocks';
import { HandHint, drawHelmets } from '../art/ui';
import { C } from '../art/draw';
import { state } from '../state';
import type { Game } from '../game';

const GROUND = 760;
const PX0 = 590, PX1 = 950, PCX = 770, PHW = 180, PEAK = 175, STEP = 6;

interface Buried { def: BlockDef; x: number; y: number; rot: number; taken: boolean }
interface Falling { def: BlockDef; x0: number; y0: number; slot: number; t: number; rot: number }

type St = 'empty' | 'digging' | 'loaded' | 'dumping' | 'done';

export class DigScene implements Scene {
  amb = new Ambience(150, 120, 4);
  ex = new Excavator(300, GROUND);
  truck = new DumpTruck(1176, GROUND);
  parts = new Particles();
  timers = new Timers();
  hint = new HandHint();
  heights: number[] = [];
  buried: Buried[] = [];
  falling: Falling | null = null;
  st: St = 'empty';
  digT = 0;
  dumpT = 0;
  dwell = 0;
  drag: number | null = null;
  dragOff = { x: 0, y: 0 };
  autoDump = false;
  delivered = 0;
  pops = [0, 0, 0];
  t = 0;
  crumbT = 0;

  constructor(private game: Game) {
    this.truck.scale = 0.9;
    for (let x = PX0; x <= PX1; x += STEP) {
      const u = (x - PCX) / PHW;
      this.heights.push(Math.abs(u) >= 1 ? 0 : PEAK * Math.pow(Math.cos((u * Math.PI) / 2), 1.1));
    }
    const xs = [680, 775, 870];
    xs.forEach((x, i) => {
      const y = this.surface(x) + (BLOCK * 0.8) / 2 - 24;
      this.buried.push({ def: BLOCKS[i], x, y, rot: (i - 1) * 0.25, taken: false });
    });
    this.ex.setTargetWorld(640, 400);
    this.ex.wl = { ...this.ex.target };
    this.ex.solve();
    this.amb.birds.add(1450, 200).add(500, 260, false, '#ff7a59');
    this.amb.flowers.add(50, 850).add(110, 875, undefined, 1.15).add(1500, 860).add(1555, 880, undefined, 0.9).add(470, 885, undefined, 0.85);
  }

  surface(x: number) {
    if (x < PX0 || x > PX1) return GROUND;
    const i = (x - PX0) / STEP, i0 = Math.floor(i), f = i - i0;
    const h0 = this.heights[i0] ?? 0, h1 = this.heights[i0 + 1] ?? 0;
    return GROUND - (h0 + (h1 - h0) * f);
  }

  private digAt(x: number, amount: number) {
    for (let k = 0; k < this.heights.length; k++) {
      const hx = PX0 + k * STEP, d = Math.abs(hx - x);
      if (d < 70) this.heights[k] = Math.max(12 * (1 - Math.abs(hx - PCX) / PHW), this.heights[k] - amount * (1 - d / 70));
    }
    const h = this.heights.slice();
    for (let k = 1; k < h.length - 1; k++) this.heights[k] = (h[k - 1] + h[k] * 2 + h[k + 1]) / 4;
  }

  enter() { audio.setEngine(0.05); }
  exit() { audio.setHydraulic(0); audio.stopEngine(); }

  down(p: Ptr) {
    this.hint.poke();
    if (this.st === 'done') { this.amb.tap(p.x, p.y); return; }
    const bc0 = this.ex.bucketCenterWorld();
    const nearBucket = dist(p.x, p.y, bc0.x, bc0.y) < 150;
    if (!nearBucket && this.amb.tap(p.x, p.y)) return;
    if (!nearBucket && this.ex.cabHit(p.x, p.y)) { this.ex.driverWave = 2; this.ex.lights = 1.2; audio.horn(true); return; }
    if (!nearBucket && this.truck.hit(p.x, p.y) && this.st !== 'loaded') {
      this.truck.honk = 1; this.truck.lights = 1; this.truck.driverWave = 1.5; audio.horn();
      return;
    }
    this.drag = p.id;
    const bc = this.ex.bucketCenterWorld();
    this.dragOff = dist(p.x, p.y, bc.x, bc.y) < 150 ? { x: bc.x - p.x, y: bc.y - p.y } : { x: 0, y: 0 };
    this.autoDump = false;
    this.aim(p);
  }

  move(p: Ptr) { if (p.id === this.drag) { this.hint.poke(); this.aim(p); } }

  up(p: Ptr) {
    if (p.id !== this.drag) return;
    this.drag = null;
    if (this.st === 'loaded') {
      const bc = this.ex.bucketCenterWorld(), bed = this.truck.bedCenterWorld();
      if (dist(bc.x, bc.y, bed.x, bed.y - 120) < 380 || this.truck.hit(p.x, p.y)) this.autoDump = true;
    }
  }

  private aim(p: Ptr) {
    const o = this.ex.bucketOffset();
    this.ex.setTargetWorld(p.x + this.dragOff.x - o.x, p.y + this.dragOff.y - o.y);
  }

  private bedZone() {
    const a = this.truck.bedToWorld(-20, -112), b = this.truck.bedToWorld(320, -112);
    return { x0: a.x - 70, x1: b.x + 40, y: a.y + 40 };
  }

  update(dt: number) {
    this.t += dt;
    this.timers.update(dt);
    this.amb.update(dt, this.game.view);
    this.pops = this.pops.map((v) => Math.max(0, v - dt * 2.5));
    const ex = this.ex;

    if (this.autoDump && this.st === 'loaded') {
      const bed = this.truck.bedCenterWorld(), o = ex.bucketOffset();
      ex.setTargetWorld(bed.x - 40 - o.x, bed.y - 150 - o.y);
    }

    ex.update(dt);
    audio.setHydraulic(ex.speed / 900);

    const teeth = ex.teethWorld();
    if (this.st === 'empty') {
      ex.bucketTarget = 0.15;
      ex.load = Math.max(0, ex.load - dt);
      const touching = ex.bucketProbesWorld().some((q) => q.x > PX0 + 10 && q.x < PX1 - 10 && q.y > this.surface(q.x) - 45);
      if (touching) {
        this.st = 'digging'; this.digT = 0; audio.dig();
      }
    } else if (this.st === 'digging') {
      this.digT += dt;
      const k = clamp(this.digT / 0.55, 0, 1);
      ex.bucketTarget = 0.15 + k * 1.1;
      ex.load = k;
      const sy = this.surface(teeth.x);
      if (this.drag === null && teeth.y < sy) {
        const o = ex.bucketOffset(), bc = ex.bucketCenterWorld();
        ex.setTargetWorld(bc.x - o.x, bc.y - o.y + 6);
      }
      this.digAt(clamp(teeth.x, PX0, PX1), 110 * dt);
      if (Math.random() < 0.6) {
        this.parts.add({ x: teeth.x + rand(-20, 20), y: sy, vx: rand(-160, 160), vy: rand(-320, -120), size: rand(4, 8), color: Math.random() < 0.5 ? C.soil : C.soilLight, life: 0.9, floor: GROUND + rand(0, 40) });
      }
      if (this.digT >= 0.55) this.finishScoop(teeth.x);
    } else if (this.st === 'loaded') {
      ex.bucketTarget = 1.25;
      const bc = ex.bucketCenterWorld();
      const z = this.bedZone();
      const inZone = bc.x > z.x0 && bc.x < z.x1 && bc.y < z.y;
      if (inZone) { this.truck.glowBed = 0.3; this.dwell += dt; } else this.dwell = 0;
      if (inZone && ((this.drag === null && this.dwell > 0.25) || this.dwell > 0.8)) this.startDump();
      this.crumbT -= dt;
      if (ex.speed > 300 && this.crumbT < 0) {
        this.crumbT = 0.08;
        const m = ex.bucketMouthWorld();
        this.parts.add({ x: m.x, y: m.y, vx: rand(-40, 40), vy: 0, size: rand(3, 6), color: C.soil, life: 1.2, floor: GROUND + rand(0, 40) });
      }
    } else if (this.st === 'dumping') {
      this.dumpT += dt;
      ex.bucketTarget = -0.95;
      if (this.dumpT > 0.12 && this.dumpT < 0.6) {
        const m = ex.bucketMouthWorld();
        for (let i = 0; i < 3; i++) {
          this.parts.add({ x: m.x + rand(-20, 20), y: m.y + rand(-10, 10), vx: rand(-60, 60), vy: rand(0, 80), size: rand(4, 9), color: Math.random() < 0.5 ? C.soil : C.soilDark, life: 0.7, floor: this.bedZone().y - 40 + rand(-10, 10) });
        }
        ex.load = Math.max(0, ex.load - dt * 2.2);
      }
      if (this.dumpT > 0.2 && ex.block) {
        const m = ex.bucketMouthWorld();
        this.falling = { def: ex.block, x0: m.x, y0: m.y, slot: this.delivered, t: 0, rot: rand(-0.5, 0.5) };
        ex.block = null;
        audio.soil();
      }
      if (this.dumpT > 1.0) {
        this.st = this.delivered >= 3 ? 'done' : 'empty';
        if (this.st === 'done') this.complete();
      }
    }

    if (this.falling) {
      const f = this.falling;
      f.t += dt / 0.55;
      if (f.t >= 1) this.landBlock(f);
    }

    this.truck.update(dt);
    this.parts.update(dt);

    if (this.st !== 'done' && this.hint.tick(dt)) {
      const bc = ex.bucketCenterWorld();
      if (this.st === 'loaded') {
        const bed = this.truck.bedCenterWorld();
        this.hint.show('drag', bc.x, bc.y, bed.x, bed.y - 110);
      } else if (this.st === 'empty') {
        const tx = this.buried.find((b) => !b.taken)?.x ?? PCX;
        this.hint.show('drag', bc.x, bc.y, tx, this.surface(tx) - 30);
      }
    }
  }

  private finishScoop(x: number) {
    const ex = this.ex;
    let best: Buried | null = null;
    for (const b of this.buried) if (!b.taken && (!best || Math.abs(b.x - x) < Math.abs(best.x - x))) best = b;
    if (best) {
      best.taken = true;
      ex.block = best.def;
      ex.glowBucket = 0.8;
      const bc = ex.bucketCenterWorld();
      this.parts.burst(bc.x, bc.y, 16, { kind: 'star', colors: ['#fff6a0', '#ffffff', best.def.color], speed: 380, size: 10, life: 0.8, g: 200 });
      audio.sparkle();
    }
    this.st = 'loaded';
    this.dwell = 0;
  }

  private startDump() {
    this.st = 'dumping';
    this.dumpT = 0;
    this.autoDump = false;
    this.hint.poke();
    this.ex.rock.kick(-0.25);
  }

  private landBlock(f: Falling) {
    this.falling = null;
    this.truck.cargo[f.slot] = f.def;
    this.truck.soil = Math.min(1, this.truck.soil + 0.34);
    this.truck.susp.kick(220);
    this.truck.wobble.kick(2);
    this.delivered++;
    state.delivered = this.delivered;
    this.pops[this.delivered - 1] = 1;
    const s = this.truck.slotWorld(f.slot);
    this.parts.burst(s.x, s.y - 20, 14, { color: C.soil, speed: 260, size: 6, life: 0.6, colors: [C.soil, C.soilLight] });
    audio.clunk();
    audio.chime(this.delivered + 2);
    this.timers.after(0.35, () => { this.truck.honk = 1; this.truck.lights = 0.8; audio.horn(); });
  }

  private complete() {
    this.timers.after(0.9, () => {
      audio.fanfare();
      this.truck.lights = 2;
      this.truck.driverWave = 2;
      this.ex.driverWave = 2;
      const c = this.truck.bedCenterWorld();
      this.parts.burst(c.x, c.y - 100, 90, { kind: 'rect', colors: CONFETTI, speed: 800, size: 9, life: 2, g: 700, drag: 1 });
    });
    this.timers.after(1.6, () => { this.truck.honk = 1; audio.horn(); });
    this.timers.after(3.2, () => this.game.go('drive'));
  }

  draw(ctx: CanvasRenderingContext2D, view: View) {
    drawSky(ctx, view);
    this.amb.drawBack(ctx);
    drawHills(ctx, view, 0, [
      { color: '#c2e8ad', base: 540, amp: 36, freq: 0.0045, par: 0, seed: 2 },
      { color: '#9fdb86', base: 630, amp: 26, freq: 0.007, par: 0, seed: 5 },
    ]);
    drawTree(ctx, 1480, 700, 0.85, 2);
    drawTree(ctx, 1560, 705, 0.65, 1);
    drawTree(ctx, 70, 700, 0.75, 0);
    drawSiteGround(ctx, view, GROUND);
    drawBarrier(ctx, 1490, GROUND + 4, 150);
    this.drawPile(ctx);
    this.ex.draw(ctx);
    this.truck.draw(ctx);
    if (this.falling) {
      const f = this.falling, s = this.truck.slotWorld(f.slot);
      const e = f.t * f.t;
      const x = f.x0 + (s.x - f.x0) * f.t, y = f.y0 + (s.y - f.y0) * e - Math.sin(f.t * Math.PI) * 40;
      drawBlock(ctx, f.def, x, y, 0.72 + 0.1 * f.t, f.rot * (1 - f.t));
    }
    drawCone(ctx, 540, GROUND + 60, 0.9);
    drawCone(ctx, 980, GROUND + 70, 0.75);
    this.parts.draw(ctx);
    this.amb.drawFront(ctx);
    drawHelmets(ctx, 800, 62, 3, this.delivered, this.pops);
    this.hint.draw(ctx);
  }

  private drawPile(ctx: CanvasRenderingContext2D) {
    for (const b of this.buried) if (!b.taken) drawBlock(ctx, b.def, b.x, b.y, 0.8, b.rot, 0.4 + Math.sin(this.t * 3) * 0.3);
    ctx.beginPath();
    ctx.moveTo(PX0 - 30, GROUND + 6);
    for (let k = 0; k < this.heights.length; k++) ctx.lineTo(PX0 + k * STEP, GROUND - this.heights[k]);
    ctx.lineTo(PX1 + 30, GROUND + 6);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, GROUND - PEAK, 0, GROUND);
    g.addColorStop(0, C.soilLight); g.addColorStop(1, C.soil);
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = C.soilDark; ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.save();
    ctx.clip();
    const r = seeded(11);
    for (let i = 0; i < 40; i++) {
      const x = PX0 + r() * (PX1 - PX0), y = GROUND - r() * PEAK;
      ctx.fillStyle = r() > 0.5 ? 'rgba(80,45,20,0.35)' : 'rgba(255,230,190,0.25)';
      ctx.beginPath(); ctx.ellipse(x, y, 4 + r() * 6, 3 + r() * 4, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    for (const b of this.buried) {
      if (b.taken) continue;
      const sy = this.surface(b.x);
      ctx.save();
      ctx.beginPath(); ctx.rect(b.x - 60, b.y - 70, 120, sy - (b.y - 70) + 2); ctx.clip();
      drawBlock(ctx, b.def, b.x, b.y, 0.8, b.rot, 0.4 + Math.sin(this.t * 3) * 0.3);
      ctx.restore();
    }
  }
}
