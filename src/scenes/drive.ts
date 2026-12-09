import { Scene, View, Ptr, VW, dist, clamp, Timers, rand, seeded, smooth, damp } from '../engine/core';
import { audio } from '../engine/audio';
import { Particles, starPath, CONFETTI } from '../engine/particles';
import { Clouds, Birds, Butterflies, drawSky, drawHills, drawTree, Sun } from '../art/env';
import { DumpTruck } from '../art/truck';
import { TowerCrane } from '../art/crane';
import { BLOCKS, BlockDef, drawBlock, BLOCK } from '../art/blocks';
import { drawAnimal, AnimalKind } from '../art/animals';
import { drawButton, iconArrow, iconHorn, iconDump, HandHint } from '../art/ui';
import { C, rr, fillStroke, circle, text } from '../art/draw';
import { state } from '../state';
import type { Game } from '../game';

const W = 6800;
const START = 360;
const STOP = 6250;
const B0 = 3300, B1 = 3720;
const P0 = 1720, P1 = 1900;
const S = 0.85;
const VMAX = 470;
const HORN = { x: 140, y: 775, r: 90 };
const PEDAL = { x: 1460, y: 765, r: 104 };

function base(x: number) {
  return 690 + Math.sin(x / 430) * 46 + Math.sin(x / 200 + 1.3) * 20 + Math.sin(x / 97 + 0.4) * 4;
}
const FLAT = 700;
function road(x: number) {
  let w = 1;
  if (x < 900) w = smooth(clamp((x - 450) / 450, 0, 1));
  if (x > 5700) w = Math.min(w, smooth(clamp((6150 - x) / 450, 0, 1)));
  w = Math.min(w, smooth(clamp(Math.max(B0 - x, x - B1, 0) / 320, 0, 1)));
  w = Math.min(w, smooth(clamp(Math.max(P0 - x, x - P1, 0) / 260, 0, 1)));
  return FLAT + (base(x) - FLAT) * w;
}
function ground(x: number) {
  const r = road(x);
  if (x > B0 - 30 && x < B1 + 30) return r + 190 * Math.sin((Math.PI * (x - B0 + 30)) / (B1 - B0 + 60));
  return r;
}

interface Animal { kind: AnimalKind; x: number; joy: number; done: boolean; dir: number; dy: number }
interface Star { x: number; y: number; got: boolean; fly: number; sx: number; sy: number }
interface Loose { def: BlockDef; x: number; y: number; vx: number; vy: number; rot: number; vr: number; rest: boolean }

type Phase = 'intro' | 'drive' | 'arrived' | 'dumping' | 'done';

export class DriveScene implements Scene {
  truck = new DumpTruck(START, FLAT);
  parts = new Particles();
  clouds = new Clouds(6, 40, 280);
  birds = new Birds();
  bf = new Butterflies();
  sun = new Sun(1350, 110, 56);
  timers = new Timers();
  hint = new HandHint();
  crane = new TowerCrane(6700, FLAT - 40, 160, 6980, 6560);
  x = START;
  v = 0;
  camX = 0;
  camY = 0;
  phase: Phase = 'intro';
  pedalIds = new Set<number>();
  hornId: number | null = null;
  hornPress = 0;
  t = 0;
  animals: Animal[] = [];
  stars: Star[] = [];
  trees: { x: number; k: number; s: number }[] = [];
  flowers: { x: number; c: string; s: number; b: number }[] = [];
  loose: Loose[] = [];
  soilPile = 0;
  splashCD = [0, 0];
  prevY = [FLAT, FLAT];
  prevVy = [0, 0];
  plankAcc = 0;
  dumpHeld = false;
  dumpPressT = 0;
  autoRaise = false;
  released = false;
  starPop = 0;
  exhaustT = 0;
  dustT = 0;
  prevV = 0;

  constructor(private game: Game) {
    this.truck.scale = S;
    this.truck.soil = 1;
    this.truck.cargo = [BLOCKS[0], BLOCKS[1], BLOCKS[2]];
    const kinds: [AnimalKind, number, number][] = [['cow', 1250, -1], ['sheep', 2550, -1], ['duck', 3560, 1], ['rabbit', 4450, -1], ['dog', 5250, -1], ['sheep', 2700, 1]];
    for (const [kind, x, dir] of kinds) this.animals.push({ kind, x, joy: 0, done: false, dir, dy: kind === 'duck' ? 0 : -34 });
    for (let sx = 850; sx < STOP - 300; sx += 520) this.stars.push({ x: sx, y: 0, got: false, fly: 0, sx: 0, sy: 0 });
    const r = seeded(5);
    for (let tx = 150; tx < W; tx += 220 + r() * 260) {
      if (tx > B0 - 120 && tx < B1 + 120) continue;
      if (this.animals.some((a) => Math.abs(a.x - tx) < 110)) continue;
      this.trees.push({ x: tx, k: Math.floor(r() * 3), s: 0.65 + r() * 0.35 });
    }
    const cols = ['#ff6fa8', '#ffd23f', '#ffffff', '#ff8c42', '#b98cff'];
    for (let fx = 100; fx < W; fx += 90 + r() * 200) {
      if (fx > B0 - 60 && fx < B1 + 60) continue;
      this.flowers.push({ x: fx, c: cols[Math.floor(r() * cols.length)], s: 0.7 + r() * 0.5, b: 0 });
    }
    this.birds.add(400, 180).add(1100, 230, false, '#ff7a59').add(700, 140);
    this.place();
    this.camX = 0;
    this.camY = this.targetCamY();
    this.timers.after(0.6, () => { this.phase = 'drive'; });
  }

  enter() { audio.setEngine(0.1); }
  exit() { audio.stopEngine(); audio.setHydraulic(0); }

  private targetCamY() { return clamp(road(this.x) - 690, -120, 120); }

  private place() {
    const xr = this.x - 125 * S, xf = this.x + 135 * S;
    const yr = road(xr), yf = road(xf);
    this.truck.x = this.x;
    this.truck.y = (yr + yf) / 2;
    this.truck.tilt = Math.atan2(yf - yr, 260 * S);
    [yr, yf].forEach((y, i) => {
      const vy = (y - this.prevY[i]);
      const acc = vy - this.prevVy[i];
      if (Math.abs(acc) > 0.4) { this.truck.susp.kick(-acc * 40); this.truck.wobble.kick(acc * 0.6); }
      this.prevVy[i] = vy;
      this.prevY[i] = y;
    });
  }

  private toWorld(p: Ptr) { return { x: p.x + this.camX, y: p.y + this.camY }; }

  down(p: Ptr) {
    this.hint.poke();
    if (dist(p.x, p.y, HORN.x, HORN.y) < HORN.r + 40) {
      this.hornId = p.id; this.hornPress = 1; this.truck.honk = 1; this.truck.lights = 0.8; audio.horn();
      this.scareAnimals();
      return;
    }
    if (dist(p.x, p.y, PEDAL.x, PEDAL.y) < PEDAL.r + 50) {
      if (this.phase === 'arrived' || this.phase === 'dumping') { this.dumpHeld = true; this.dumpPressT = 0; }
      else this.pedalIds.add(p.id);
      return;
    }
    const w = this.toWorld(p);
    if (this.sun.hit(p.x, p.y)) return;
    if (this.birds.hit(p.x, p.y)) return;
    if ((this.phase === 'arrived' || this.phase === 'dumping') && this.truck.bedHit(w.x, w.y)) { this.autoRaise = true; return; }
    if (this.truck.hit(w.x, w.y)) { this.truck.honk = 1; this.truck.driverWave = 1.4; audio.horn(); return; }
    for (const a of this.animals) {
      if (dist(w.x, w.y, a.x, road(a.x) + a.dy - 50) < 90) { this.cheer(a); return; }
    }
    for (const f of this.flowers) {
      const fy = road(f.x) + 70;
      if (dist(w.x, w.y, f.x, fy - 40) < 50) { f.b = 1; this.bf.spawn(f.x - this.camX, fy - 50 - this.camY, 2); audio.sparkle(); return; }
    }
    if (w.x > P0 && w.x < P1 && Math.abs(w.y - road(w.x)) < 80) { this.splash((P0 + P1) / 2, 1.2); return; }
    if (this.phase === 'drive' && p.x > VW * 0.55) this.pedalIds.add(p.id);
  }

  move(p: Ptr) {
    if (this.pedalIds.has(p.id) && dist(p.x, p.y, PEDAL.x, PEDAL.y) > PEDAL.r + 260 && p.x < VW * 0.5) this.pedalIds.delete(p.id);
  }

  up(p: Ptr) {
    this.pedalIds.delete(p.id);
    if (this.hornId === p.id) this.hornId = null;
    if (this.dumpHeld) {
      if (this.dumpPressT < 0.3) this.autoRaise = true;
      this.dumpHeld = false;
    }
  }

  private cheer(a: Animal) {
    if (a.joy > 0) return;
    a.joy = 1;
    if (a.kind === 'cow') audio.moo();
    else if (a.kind === 'sheep') audio.baa();
    else if (a.kind === 'duck') { audio.quack(); this.splash(a.x, 0.5, road(a.x) + a.dy + 150); }
    else if (a.kind === 'rabbit') audio.boing();
    else audio.bark();
  }

  private scareAnimals() {
    for (const a of this.animals) if (Math.abs(a.x - this.x) < 500) this.timers.after(0.2, () => this.cheer(a));
  }

  private splash(x: number, k = 1, y = road(x)) {
    audio.splash();
    this.parts.burst(x, y, Math.round(26 * k), { kind: 'drop', colors: ['#6fb7e8', '#9fd3f5', '#7a5a3a', '#a8d8f0'], speed: 420 * k, spread: 1.6, angle: -Math.PI / 2, size: 7, life: 1, g: 1200, floor: y + 10 });
  }

  update(dt: number) {
    this.t += dt;
    this.timers.update(dt);
    const pedal = this.pedalIds.size > 0 && this.phase === 'drive';
    if (this.phase === 'drive' || this.phase === 'intro') {
      if (pedal) this.v = Math.min(VMAX, this.v + 560 * dt);
      else this.v = Math.max(0, this.v - 330 * dt);
      const rem = STOP - this.x;
      if (rem < 700) {
        const vm = Math.sqrt(2 * 420 * Math.max(0, rem)) + 8;
        this.v = Math.min(this.v, vm);
        if (rem < 140 && this.v < 120) this.v = Math.max(this.v, Math.min(90, rem * 2));
      }
      this.x += this.v * dt;
      if (this.x >= STOP - 1) { this.x = STOP; this.v = 0; this.arrive(); }
    }
    const accel = (this.v - this.prevV) / Math.max(dt, 1e-3);
    this.prevV = this.v;
    this.truck.wobble.kick(-accel * 0.00025);
    this.truck.sway.kick(-accel * 0.00008);
    this.truck.wheelRot += (this.v * dt) / (46 * S);
    this.place();
    this.truck.update(dt);
    audio.setEngine(this.phase === 'done' ? 0.05 : this.v / VMAX * 0.85 + (pedal ? 0.2 : 0));

    if (this.x > B0 && this.x < B1 && this.v > 20) {
      this.plankAcc += this.v * dt;
      if (this.plankAcc > 34) { this.plankAcc = 0; this.truck.susp.kick(-18); audio.tone({ f: 120, f2: 80, dur: 0.06, type: 'triangle', vol: 0.12 }); }
    }

    const wheels = [this.x - 125 * S, this.x + 135 * S];
    wheels.forEach((wx, i) => {
      this.splashCD[i] -= dt;
      if (wx > P0 + 10 && wx < P1 - 10 && this.v > 25 && this.splashCD[i] <= 0) {
        this.splashCD[i] = 0.5;
        this.splash(wx, 0.6 + this.v / VMAX);
        this.truck.mud = 1;
        this.truck.susp.kick(60);
      }
    });

    this.dustT -= dt;
    if (this.v > 60 && this.dustT < 0) {
      this.dustT = 0.05;
      const wx = wheels[0] - 40;
      this.parts.add({ x: wx, y: road(wx) - 10, vx: -this.v * 0.3 + rand(-30, 30), vy: rand(-60, -20), g: -20, kind: 'puff', size: rand(8, 14), grow: 30, life: 0.9, color: 'rgba(214,180,130,0.9)', drag: 2 });
    }
    this.exhaustT -= dt;
    if (this.exhaustT < 0 && this.phase !== 'done') {
      this.exhaustT = pedal ? 0.14 : 0.35;
      const e = this.truck.toWorld(86, -275);
      this.parts.add({ x: e.x, y: e.y + this.truck.susp.x, vx: -this.v * 0.25 - 20, vy: -60, g: -20, kind: 'puff', size: 6, grow: 26, life: 0.75, color: 'rgba(170,170,180,0.6)', drag: 1.5 });
    }

    for (const a of this.animals) {
      if (!a.done && Math.abs(this.x - a.x) < 260) { a.done = true; this.cheer(a); }
      if (a.joy > 0) a.joy = Math.max(0, a.joy - dt * 0.7);
    }
    for (const s of this.stars) {
      s.y = road(s.x) - 250 + Math.sin(this.t * 3 + s.x) * 10;
      if (!s.got && Math.abs(this.x + 40 - s.x) < 110) {
        s.got = true; s.fly = 0; s.sx = s.x - this.camX; s.sy = s.y - this.camY;
        state.stars++;
        audio.chime(state.stars);
        this.starPop = 1;
        this.parts.burst(s.x, s.y, 12, { kind: 'star', colors: ['#ffe066', '#fff'], speed: 300, size: 9, life: 0.7, g: 300 });
      }
      if (s.got) s.fly = Math.min(1, s.fly + dt * 1.6);
    }
    this.starPop = Math.max(0, this.starPop - dt * 3);
    for (const f of this.flowers) f.b = Math.max(0, f.b - dt * 2);
    this.hornPress = Math.max(0, this.hornPress - dt * 3);

    if (this.phase === 'arrived' || this.phase === 'dumping') this.updateDump(dt);
    for (const l of this.loose) {
      if (l.rest) continue;
      l.vy += 1500 * dt;
      l.x += l.vx * dt; l.y += l.vy * dt; l.rot += l.vr * dt;
      const gy = road(l.x) - (BLOCK * 0.85) / 2 + 10;
      if (l.y > gy) {
        l.y = gy;
        if (Math.abs(l.vy) > 200) { l.vy *= -0.3; l.vx *= 0.5; l.vr *= 0.4; audio.clunk(); }
        else { l.vy = 0; l.vx = 0; l.vr = 0; l.rest = true; l.rot = 0; }
      }
    }

    const tcx = clamp(this.x - 560, 0, W - VW);
    this.camX = damp(this.camX, tcx, 6, dt);
    this.camY = damp(this.camY, this.targetCamY(), 2.5, dt);
    this.sun.update(dt);
    this.clouds.update(dt, this.game.view);
    this.birds.update(dt, this.game.view);
    this.bf.update(dt);
    this.parts.update(dt);

    if (this.hint.tick(dt)) {
      if (this.phase === 'drive' && this.v < 5) this.hint.show('hold', PEDAL.x + 10, PEDAL.y + 10);
      else if (this.phase === 'arrived') this.hint.show('hold', PEDAL.x + 10, PEDAL.y + 10);
      else this.hint.hide();
    }
  }

  private arrive() {
    if (this.phase !== 'drive') return;
    this.phase = 'arrived';
    this.truck.honk = 1; this.truck.lights = 1;
    audio.horn();
    audio.sparkle();
    this.hint.idle = 2;
  }

  private updateDump(dt: number) {
    const tr = this.truck;
    if (this.dumpHeld) this.dumpPressT += dt;
    const raising = (this.dumpHeld || this.autoRaise) && !this.released;
    if (raising) {
      if (this.phase === 'arrived') this.phase = 'dumping';
      tr.bed = Math.min(0.95, tr.bed + dt * 0.75);
      audio.setHydraulic(0.7, 0.8);
      tr.wobble.kick((Math.random() - 0.5) * 0.4);
    } else if (!this.released) audio.setHydraulic(0);
    if (!this.released && tr.bed > 0.62) {
      this.released = true;
      audio.soil();
      tr.cargo.forEach((def, i) => {
        if (!def) return;
        const p = tr.slotWorld(i);
        this.loose.push({ def, x: p.x, y: p.y, vx: -220 - (2 - i) * 40 + rand(-30, 30), vy: -60 + i * 20, rot: tr.bed, vr: rand(-4, -1), rest: false });
      });
      tr.cargo = [null, null, null];
      this.timers.after(0.0, () => this.soilStream());
      this.timers.after(1.4, () => { this.autoRaise = false; this.dumpHeld = false; });
      this.timers.after(1.6, () => { tr.honk = 1; tr.lights = 1.5; tr.driverWave = 2; audio.horn(); audio.fanfare(); });
      this.timers.after(1.6, () => {
        const c = tr.toWorld(-280, -100);
        this.parts.burst(c.x, c.y - 120, 70, { kind: 'rect', colors: CONFETTI, speed: 700, size: 9, life: 2, g: 700, drag: 1 });
      });
      this.timers.after(3.6, () => { this.phase = 'done'; this.game.go('crane'); });
    }
    if (this.released && !this.autoRaise && !this.dumpHeld) {
      tr.bed = Math.max(0, tr.bed - dt * 0.6);
      audio.setHydraulic(tr.bed > 0.01 ? 0.4 : 0, 0.8);
    }
    if (this.released) {
      tr.soil = Math.max(0, tr.soil - dt * 1.2);
      this.soilPile = Math.min(1, this.soilPile + dt * 1.0);
    }
  }

  private soilStream() {
    const tr = this.truck;
    for (let i = 0; i < 40; i++) {
      this.timers.after(i * 0.025, () => {
        const p = tr.bedToWorld(-10, -60);
        this.parts.add({ x: p.x + rand(-10, 10), y: p.y + rand(-20, 20), vx: rand(-160, -40), vy: rand(-40, 60), size: rand(5, 10), color: Math.random() < 0.5 ? C.soil : C.soilLight, life: 1.2, floor: road(p.x) - 4 });
      });
    }
  }

  draw(ctx: CanvasRenderingContext2D, view: View) {
    drawSky(ctx, view, C.sky1, C.sky2, 760);
    this.sun.draw(ctx);
    this.clouds.draw(ctx);
    drawHills(ctx, view, this.camX, [
      { color: '#b9c8ec', base: 470 - this.camY * 0.1, amp: 70, freq: 0.0025, par: 0.1, seed: 4 },
      { color: '#c4e7ae', base: 560 - this.camY * 0.25, amp: 46, freq: 0.004, par: 0.25, seed: 1 },
      { color: '#a6dc8b', base: 630 - this.camY * 0.45, amp: 34, freq: 0.006, par: 0.45, seed: 7 },
    ]);
    this.birds.draw(ctx);
    ctx.save();
    ctx.translate(-this.camX, -this.camY);
    const x0 = this.camX + view.x - 60, x1 = this.camX + view.x + view.w + 60;
    const bottom = this.camY + view.y + view.h + 20;
    ctx.fillStyle = '#8fd273';
    ctx.beginPath(); ctx.moveTo(x0, bottom);
    for (let x = x0; x <= x1; x += 16) ctx.lineTo(x, ground(x) - 46);
    ctx.lineTo(x1, bottom); ctx.closePath(); ctx.fill();
    this.drawSite(ctx, x0, x1);
    for (const tr of this.trees) if (tr.x > x0 - 150 && tr.x < x1 + 150) drawTree(ctx, tr.x, ground(tr.x) - 34, tr.s, tr.k, Math.sin(this.t + tr.x) * 0.02);
    for (const a of this.animals) if (a.x > x0 - 100 && a.x < x1 + 100) drawAnimal(ctx, a.kind, a.x, (a.kind === 'duck' ? this.waterY() : road(a.x) + a.dy), this.t, a.joy, a.dir);
    if (x1 > B0 - 100 && x0 < B1 + 100) this.drawCreek(ctx);
    this.drawRoad(ctx, x0, x1, bottom);
    if (x1 > B0 - 100 && x0 < B1 + 100) this.drawBridge(ctx);
    this.drawSoilPile(ctx);
    for (const s of this.stars) if (!s.got) this.drawStar(ctx, s.x, s.y, 1);
    for (const l of this.loose) drawBlock(ctx, l.def, l.x, l.y, 0.85, l.rot);
    this.truck.draw(ctx);
    for (const f of this.flowers) if (f.x > x0 && f.x < x1) this.drawFlower(ctx, f);
    this.parts.draw(ctx);
    ctx.restore();
    this.bf.draw(ctx);
    for (const s of this.stars) {
      if (s.got && s.fly < 1) {
        const e = s.fly * s.fly;
        this.drawStar(ctx, s.sx + (330 - s.sx) * e, s.sy + (60 - s.sy) * e, 1 - s.fly * 0.5);
      }
    }
    this.drawHud(ctx);
    this.drawControls(ctx);
    this.hint.draw(ctx);
  }

  private waterY() { return road(B0) + 120; }

  private drawCreek(ctx: CanvasRenderingContext2D) {
    const wy = this.waterY();
    const g = ctx.createLinearGradient(0, wy, 0, wy + 120);
    g.addColorStop(0, '#6cc4f0'); g.addColorStop(1, '#3d8fd1');
    ctx.fillStyle = g;
    ctx.fillRect(B0 - 60, wy, B1 - B0 + 120, 260);
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const x = B0 + 30 + ((i * 70 + this.t * 30) % (B1 - B0 - 60));
      ctx.beginPath(); ctx.moveTo(x, wy + 20 + (i % 3) * 22); ctx.lineTo(x + 30, wy + 20 + (i % 3) * 22); ctx.stroke();
    }
  }

  private drawRoad(ctx: CanvasRenderingContext2D, x0: number, x1: number, bottom: number) {
    ctx.beginPath(); ctx.moveTo(x0, bottom);
    for (let x = x0; x <= x1; x += 12) ctx.lineTo(x, ground(x) + 20);
    ctx.lineTo(x1, bottom); ctx.closePath();
    const g = ctx.createLinearGradient(0, 650, 0, 1000);
    g.addColorStop(0, '#79c95a'); g.addColorStop(0.25, '#6abb4d'); g.addColorStop(0.26, '#b07a48'); g.addColorStop(1, '#8a5a33');
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = '#4f9a3a'; ctx.lineWidth = 4; ctx.stroke();
    const segs: [number, number][] = [[x0, Math.min(x1, B0)], [Math.max(x0, B1), x1]];
    for (const [a, b] of segs) {
      if (b <= a) continue;
      ctx.beginPath();
      for (let x = a; x <= b; x += 12) ctx.lineTo(x, road(x) - 8);
      for (let x = b; x >= a; x -= 12) ctx.lineTo(x, road(x) + 22);
      ctx.closePath();
      ctx.fillStyle = '#d9b27a'; ctx.fill();
      ctx.strokeStyle = '#a77d4c'; ctx.lineWidth = 3; ctx.stroke();
      ctx.strokeStyle = 'rgba(140,100,60,0.35)'; ctx.lineWidth = 3;
      ctx.setLineDash([30, 26]);
      ctx.beginPath();
      for (let x = a; x <= b; x += 12) ctx.lineTo(x, road(x) + 7);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (x1 > P0 - 50 && x0 < P1 + 50) {
      const cx = (P0 + P1) / 2, cy = road(cx) + 8;
      ctx.fillStyle = '#7a5a3a';
      ctx.beginPath(); ctx.ellipse(cx, cy, (P1 - P0) / 2 + 10, 18, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#7fb6d9';
      ctx.beginPath(); ctx.ellipse(cx, cy - 2, (P1 - P0) / 2 - 6, 12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.beginPath(); ctx.ellipse(cx - 30 + Math.sin(this.t * 2) * 6, cy - 5, 26, 3, 0, 0, Math.PI * 2); ctx.fill();
    }
  }

  private drawBridge(ctx: CanvasRenderingContext2D) {
    const y0 = road(B0), y1 = road(B1);
    const yAt = (x: number) => y0 + ((y1 - y0) * (x - B0)) / (B1 - B0);
    for (let x = B0 + 60; x < B1 - 30; x += 120) {
      rr(ctx, x - 9, yAt(x), 18, 220, 4); fillStroke(ctx, '#8a5a33', '#5a3a1f', 3);
    }
    for (let x = B0 - 10; x < B1 + 10; x += 34) {
      const y = yAt(x);
      rr(ctx, x, y - 8, 32, 26, 4); fillStroke(ctx, '#c58b52', '#6b4325', 3);
    }
    ctx.strokeStyle = '#6b4325'; ctx.lineWidth = 8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(B0 - 10, yAt(B0) - 50); ctx.lineTo(B1 + 10, yAt(B1) - 50); ctx.stroke();
    ctx.strokeStyle = '#b57d44'; ctx.lineWidth = 5; ctx.stroke();
    for (let x = B0 - 10; x <= B1 + 10; x += 70) {
      ctx.strokeStyle = '#6b4325'; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(x, yAt(x) - 8); ctx.lineTo(x, yAt(x) - 54); ctx.stroke();
    }
    ctx.lineCap = 'butt';
  }

  private drawSite(ctx: CanvasRenderingContext2D, x0: number, x1: number) {
    if (x1 < STOP - 800) return;
    this.crane.drawStructure(ctx);
    this.crane.drawHook(ctx);
    const sx = STOP + 380;
    for (let x = STOP - 700; x < STOP + 700; x += 120) {
      if (x > x0 - 100 && x < x1 + 100) {
        rr(ctx, x, FLAT - 150, 112, 100, 6); fillStroke(ctx, '#ffffff', '#9aa3b5', 3);
        ctx.fillStyle = '#ff8a1f'; ctx.fillRect(x, FLAT - 150, 112, 14);
      }
    }
    ctx.save();
    ctx.translate(sx, FLAT - 50);
    rr(ctx, -8, -260, 16, 260, 4); fillStroke(ctx, '#9a6a3f', '#5a3a1f', 3);
    ctx.beginPath(); ctx.moveTo(8, -258); ctx.lineTo(110, -230 + Math.sin(this.t * 4) * 6); ctx.lineTo(8, -200); ctx.closePath();
    fillStroke(ctx, '#ff5a4f', C.outline, 3);
    ctx.restore();
    rr(ctx, STOP - 520, FLAT - 330, 300, 120, 16); fillStroke(ctx, C.yellow, C.outline, 5);
    text(ctx, "RAFFI'S", STOP - 370, FLAT - 290, 44, '#fff', C.outline, 9);
    text(ctx, 'CONSTRUCTION CO.', STOP - 370, FLAT - 240, 24, C.outline, '', 0);
    rr(ctx, STOP - 480, FLAT - 210, 14, 170, 4); fillStroke(ctx, '#9a6a3f', '#5a3a1f', 3);
    rr(ctx, STOP - 274, FLAT - 210, 14, 170, 4); fillStroke(ctx, '#9a6a3f', '#5a3a1f', 3);
  }

  private drawSoilPile(ctx: CanvasRenderingContext2D) {
    if (this.soilPile <= 0) return;
    const cx = STOP - 330, y = road(cx) + 4, w = 150 * this.soilPile, h = 70 * this.soilPile;
    ctx.beginPath(); ctx.moveTo(cx - w, y);
    ctx.quadraticCurveTo(cx - w * 0.4, y - h * 1.3, cx, y - h);
    ctx.quadraticCurveTo(cx + w * 0.5, y - h * 1.1, cx + w * 0.9, y);
    ctx.closePath();
    fillStroke(ctx, C.soil, C.soilDark, 3);
  }

  private drawStar(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.rotate(Math.sin(this.t * 2 + x) * 0.15);
    ctx.fillStyle = 'rgba(255,240,150,0.4)';
    circle(ctx, 0, 0, 46); ctx.fill();
    starPath(ctx, 0, 0, 34, 15, 5);
    fillStroke(ctx, '#ffd23f', '#c98f00', 4);
    ctx.fillStyle = '#fff6c0';
    starPath(ctx, -6, -8, 9, 4, 5); ctx.fill();
    ctx.restore();
  }

  private drawFlower(ctx: CanvasRenderingContext2D, f: { x: number; c: string; s: number; b: number }) {
    const y = road(f.x) + 72;
    ctx.save();
    ctx.translate(f.x, y);
    ctx.scale(f.s * (1 + f.b * 0.3), f.s * (1 + f.b * 0.3));
    ctx.rotate(Math.sin(this.t * 1.5 + f.x) * 0.08);
    ctx.strokeStyle = C.grassDark; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -34); ctx.stroke();
    ctx.translate(0, -38);
    for (let i = 0; i < 5; i++) {
      ctx.rotate((Math.PI * 2) / 5);
      ctx.beginPath(); ctx.ellipse(0, -9, 6, 9, 0, 0, Math.PI * 2); fillStroke(ctx, f.c, 'rgba(90,40,60,0.6)', 2);
    }
    circle(ctx, 0, 0, 6); fillStroke(ctx, '#ffb627', 'rgba(90,40,60,0.6)', 2);
    ctx.restore();
  }

  private drawHud(ctx: CanvasRenderingContext2D) {
    const x0 = 560, x1 = 1120, y = 60;
    rr(ctx, x0 - 40, y - 34, x1 - x0 + 110, 68, 34);
    ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.fill();
    ctx.strokeStyle = '#a77d4c'; ctx.lineWidth = 12; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x0, y + 8); ctx.lineTo(x1, y + 8); ctx.stroke();
    ctx.strokeStyle = '#d9b27a'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(x0, y + 8); ctx.lineTo(x1, y + 8); ctx.stroke();
    ctx.lineCap = 'butt';
    rr(ctx, x1 + 14, y - 28, 6, 46, 2); ctx.fillStyle = '#5a3a1f'; ctx.fill();
    ctx.beginPath(); ctx.moveTo(x1 + 20, y - 28); ctx.lineTo(x1 + 56, y - 18 + Math.sin(this.t * 5) * 3); ctx.lineTo(x1 + 20, y - 8); ctx.closePath();
    fillStroke(ctx, '#ff5a4f', C.outline, 3);
    const p = clamp((this.x - START) / (STOP - START), 0, 1);
    const tx = x0 + (x1 - x0) * p;
    ctx.save();
    ctx.translate(tx, y - 6);
    rr(ctx, -26, -10, 30, 18, 4); fillStroke(ctx, C.orange, C.outline, 3);
    rr(ctx, 4, -16, 16, 24, 4); fillStroke(ctx, C.yellow, C.outline, 3);
    circle(ctx, -16, 12, 7); fillStroke(ctx, '#333', C.outline, 2);
    circle(ctx, 12, 12, 7); fillStroke(ctx, '#333', C.outline, 2);
    ctx.restore();
    const k = 1 + this.starPop * 0.4;
    ctx.save();
    ctx.translate(330, 60);
    rr(ctx, -50, -34, 150, 68, 34); ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.fill();
    ctx.scale(k, k);
    starPath(ctx, -12, 0, 26, 11, 5); fillStroke(ctx, '#ffd23f', '#c98f00', 4);
    ctx.restore();
    text(ctx, String(state.stars), 380, 62, 46, '#fff', C.outline, 9);
  }

  private drawControls(ctx: CanvasRenderingContext2D) {
    const hp = this.hornId !== null;
    drawButton(ctx, HORN.x, HORN.y, HORN.r, '#ffb627', hp);
    iconHorn(ctx, HORN.x - 4, HORN.y + (hp ? 6 : 0), 92, this.hornPress);
    if (this.phase === 'arrived' || this.phase === 'dumping' || this.phase === 'done') {
      const pulse = this.phase === 'arrived' ? Math.sin(this.t * 5) * 0.05 : 0;
      const pressed = this.dumpHeld;
      drawButton(ctx, PEDAL.x, PEDAL.y, PEDAL.r, '#ff8a1f', pressed, pulse);
      ctx.save();
      ctx.translate(PEDAL.x, PEDAL.y + (pressed ? 6 : 0));
      ctx.scale(1 + pulse, 1 + pulse);
      iconDump(ctx, 0, 0, 110, 0.15 + this.truck.bed * 0.6);
      ctx.restore();
    } else {
      const pressed = this.pedalIds.size > 0;
      drawButton(ctx, PEDAL.x, PEDAL.y, PEDAL.r, '#3bd16f', pressed);
      iconArrow(ctx, PEDAL.x + 4, PEDAL.y + (pressed ? 6 : 0), 110);
    }
  }
}

