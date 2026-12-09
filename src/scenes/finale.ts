import { Scene, View, Ptr, dist, Timers, rand, clamp, easeOutBack, easeOutCubic } from '../engine/core';
import { audio } from '../engine/audio';
import { Particles, CONFETTI, starPath } from '../engine/particles';
import { Clouds, Birds, Butterflies, Flowers, drawSky, drawHills, drawSiteGround, drawTree } from '../art/env';
import { Excavator } from '../art/excavator';
import { DumpTruck } from '../art/truck';
import { TowerCrane } from '../art/crane';
import { BLOCKS, drawTier, drawThree, TIERS } from '../art/blocks';
import { HandHint, drawButton, iconReplay, iconEnvelope } from '../art/ui';
import { C, rr, fillStroke, circle, text, wrap, FONT } from '../art/draw';
import { CONFIG } from '../config';
import { state } from '../state';
import type { Game } from '../game';

const GROUND = 800;
const CX = 800;
const PLAT = 18;
const REPLAY = { x: 1522, y: 812, r: 66 };
const ENV = { x: 90, y: 66, r: 48 };

interface Balloon { x: number; y: number; c: string; seed: number; popped: number; vy: number }
interface Candle { x: number; y: number; lit: boolean; out: number }

type Phase = 'arrive' | 'candles' | 'party';

export class FinaleScene implements Scene {
  clouds = new Clouds(4, 40, 220);
  birds = new Birds();
  bf = new Butterflies();
  flowers = new Flowers(this.bf);
  ex = new Excavator(-320, GROUND);
  truck = new DumpTruck(1950, GROUND);
  crane = new TowerCrane(0, 0, -880, 760, -260);
  parts = new Particles();
  timers = new Timers();
  hint = new HandHint();
  balloons: Balloon[] = [];
  candles: Candle[] = [];
  phase: Phase = 'arrive';
  t = 0;
  candleT = -1;
  titleT = -1;
  cardT = -1;
  cardOpen = false;
  replayT = -1;
  exWave = 0;
  voice: HTMLAudioElement | null = null;
  replayPressed = false;
  gather = 0;

  constructor(private game: Game) {
    this.ex.scale = 0.72;
    this.truck.scale = 0.72;
    this.truck.facing = -1;
    this.truck.soil = 0;
    const cols = ['#ff5d8f', '#ffd23f', '#3bceac', '#4d9de0', '#a06cd5', '#ff8c42'];
    const spots = [[150, 300], [270, 230], [390, 330], [1210, 330], [1330, 240], [1450, 320]];
    spots.forEach(([x, y], i) => this.balloons.push({ x, y, c: cols[i % cols.length], seed: rand(0, 6), popped: 0, vy: 0 }));
    const top = this.topY();
    [-86, 0, 86].forEach((dx) => this.candles.push({ x: CX + dx, y: top, lit: false, out: 0 }));
    this.birds.add(600, 170).add(1000, 140, false, '#ff7a59');
    this.flowers.add(70, 880).add(140, 868, undefined, 1.1).add(560, 885, undefined, 0.85).add(1060, 885, undefined, 0.9).add(1380, 880).add(1560, 870);
    this.crane.trolleyX = 520; this.crane.hookY = -420; this.crane.setTarget(520, -420);
    if (CONFIG.voiceMessageUrl) {
      this.voice = new Audio(CONFIG.voiceMessageUrl);
      this.voice.preload = 'auto';
    }
  }

  topY() { return GROUND - PLAT - TIERS[0].h - TIERS[1].h - TIERS[2].h; }

  enter() {
    audio.setEngine(0.3);
    this.timers.after(2.4, () => {
      audio.stopEngine();
      this.ex.lights = 2.5; this.truck.lights = 2.5; this.crane.lights = 3;
      this.truck.honk = 1; audio.horn();
      this.timers.after(0.45, () => audio.horn(true));
      this.exWave = 2.5;
    });
    this.timers.after(3.6, () => {
      this.phase = 'candles';
      this.candleT = 0;
      this.candles.forEach((c, i) => this.timers.after(i * 0.25, () => { c.lit = true; audio.chime(4 + i); this.parts.burst(c.x, c.y - 80, 10, { kind: 'star', colors: ['#fff6a0', '#ffd23f'], speed: 200, size: 7, life: 0.6, g: 100 }); }));
      this.hint.idle = 0;
      this.hint.delay = 3;
    });
  }

  exit() { audio.stopEngine(); this.voice?.pause(); }

  down(p: Ptr) {
    this.hint.poke();
    if (this.cardOpen) {
      if (this.cardT > 0.6) { this.cardOpen = false; audio.pop(); }
      return;
    }
    if (this.replayT >= 0 && dist(p.x, p.y, REPLAY.x, REPLAY.y) < REPLAY.r + 30) { this.replayPressed = true; return; }
    if (this.cardT >= 0 && dist(p.x, p.y, ENV.x, ENV.y) < ENV.r + 30) { this.openCard(); return; }
    if (this.phase === 'candles') {
      for (const c of this.candles) {
        if (c.lit && dist(p.x, p.y, c.x, c.y - 60) < 70) { this.blow(c); return; }
      }
    }
    for (const b of this.balloons) {
      if (b.popped === 0 && dist(p.x, p.y, b.x, this.balloonY(b)) < 62) { this.pop(b); return; }
    }
    if (this.birds.hit(p.x, p.y) || this.flowers.hit(p.x, p.y)) return;
    if (this.ex.bodyHit(p.x, p.y)) { this.exWave = 2; this.ex.driverWave = 2; this.ex.lights = 1.5; audio.horn(true); return; }
    if (this.truck.hit(p.x, p.y)) { this.truck.honk = 1; this.truck.lights = 1.5; this.truck.driverWave = 2; audio.horn(); return; }
    if (p.x > 1100 && p.y < 520 && p.y > 0) { this.crane.lights = 2; this.crane.setTarget(rand(300, 700), rand(-600, -300)); audio.click(); return; }
    this.parts.burst(p.x, p.y, 18, { kind: 'rect', colors: CONFETTI, speed: 420, size: 7, life: 1.2, g: 600, drag: 1 });
    audio.pop();
  }

  up(p: Ptr) {
    if (this.replayPressed) {
      this.replayPressed = false;
      if (dist(p.x, p.y, REPLAY.x, REPLAY.y) < REPLAY.r + 50) { state.reset(); this.game.go('title'); }
    }
  }

  private blow(c: Candle) {
    c.lit = false; c.out = 1;
    audio.puff();
    for (let i = 0; i < 8; i++) this.parts.add({ x: c.x + rand(-6, 6), y: c.y - 78, vx: rand(-20, 20), vy: rand(-90, -50), g: -30, kind: 'puff', size: 6, grow: 16, life: 1.4, color: 'rgba(200,200,210,0.9)' });
    if (this.candles.every((k) => !k.lit)) this.timers.after(0.4, () => this.party());
  }

  private party() {
    if (this.phase === 'party') return;
    this.phase = 'party';
    this.hint.hide();
    const len = audio.happyBirthday();
    for (let i = 0; i < 5; i++) {
      this.timers.after(i * 0.35, () => {
        const x = 200 + Math.random() * 1200;
        this.parts.burst(x, 200 + Math.random() * 200, 70, { kind: 'rect', colors: CONFETTI, speed: 900, size: 10, life: 3, g: 500, drag: 1.2 });
        audio.pop();
      });
    }
    this.titleT = 0;
    this.ex.lights = 4; this.truck.lights = 4; this.crane.lights = 5;
    this.exWave = 4;
    this.timers.after(1.8, () => this.openCard());
    this.timers.after(Math.max(3, len * 0.5), () => { this.replayT = 0; });
  }

  private openCard() {
    this.cardOpen = true;
    this.cardT = 0;
    audio.sparkle();
    if (this.voice) { this.voice.currentTime = 0; this.voice.play().catch(() => {}); }
  }

  private pop(b: Balloon) {
    b.popped = 1;
    audio.pop();
    const y = this.balloonY(b);
    this.parts.burst(b.x, y, 24, { kind: 'rect', colors: [b.c, '#fff', ...CONFETTI], speed: 480, size: 7, life: 1.2, g: 600, drag: 1 });
    this.timers.after(3, () => { b.popped = 0; b.vy = 500; });
  }

  private balloonY(b: Balloon) { return b.y + Math.sin(this.t * 1.3 + b.seed) * 12 + b.vy; }

  update(dt: number) {
    this.t += dt;
    this.timers.update(dt);
    this.gather = clamp(this.t / 2.4, 0, 1);
    const g = easeOutCubic(this.gather);
    const exX = -320 + (290 + 320) * g, trX = 1950 + (1290 - 1950) * g;
    if (this.gather < 1) {
      this.ex.track += (exX - this.ex.x) / 0.72;
      this.truck.wheelRot += (this.truck.x - trX) / (46 * 0.72);
    }
    this.ex.x = exX; this.truck.x = trX;
    const w = this.exWave > 0;
    this.exWave = Math.max(0, this.exWave - dt);
    const a = this.t * (w ? 4 : 0.8);
    this.ex.setTargetWorld(this.ex.x + 200 + Math.cos(a) * 30, GROUND - (w ? 520 : 440) + Math.sin(a) * (w ? 70 : 25));
    this.ex.bucketTarget = w ? Math.sin(a * 1.5) * 0.9 : 0.4;
    this.ex.update(dt);
    this.truck.bed = w ? Math.max(0, Math.sin(this.t * 3)) * 0.4 : Math.max(0, this.truck.bed - dt);
    this.truck.update(dt);
    this.crane.update(dt);
    if (Math.random() < dt * 0.5) this.crane.setTarget(rand(300, 700), rand(-600, -300));
    this.clouds.update(dt, this.game.view);
    this.birds.update(dt, this.game.view);
    this.bf.update(dt);
    this.flowers.update(dt);
    this.parts.update(dt);
    for (const b of this.balloons) if (b.vy > 0) b.vy = Math.max(0, b.vy - dt * 260);
    for (const c of this.candles) c.out = Math.max(0, c.out - dt * 0.5);
    if (this.candleT >= 0) this.candleT += dt;
    if (this.titleT >= 0) this.titleT += dt;
    if (this.cardT >= 0) this.cardT += dt;
    if (this.replayT >= 0) this.replayT += dt;
    if (this.phase === 'party' && Math.random() < dt * 3) {
      this.parts.add({ x: rand(0, 1600), y: -20, vx: rand(-40, 40), vy: rand(60, 140), g: 30, kind: 'rect', size: 7, life: 6, color: CONFETTI[(Math.random() * CONFETTI.length) | 0], drag: 0.2 });
    }
    if (this.phase === 'candles' && this.hint.tick(dt)) {
      const c = this.candles.find((k) => k.lit);
      if (c) this.hint.show('tap', c.x + 14, c.y - 50);
    }
  }

  draw(ctx: CanvasRenderingContext2D, view: View) {
    drawSky(ctx, view, '#7fc4ff', '#ffe6c2', 780);
    this.clouds.draw(ctx);
    drawHills(ctx, view, 0, [
      { color: '#c6e9b0', base: 580, amp: 34, freq: 0.004, par: 0, seed: 3 },
      { color: '#a3dd8a', base: 660, amp: 24, freq: 0.007, par: 0, seed: 6 },
    ]);
    ctx.save();
    ctx.translate(1180, GROUND - 40);
    ctx.scale(0.52, 0.52);
    this.crane.drawStructure(ctx);
    this.crane.drawHook(ctx);
    const h = this.crane.hook();
    ctx.translate(h.x, h.y + 24);
    ctx.rotate(this.crane.swing.x);
    ctx.fillStyle = '#ff5d8f';
    ctx.beginPath(); ctx.moveTo(0, 90); ctx.bezierCurveTo(-90, 20, -50, -50, 0, -10); ctx.bezierCurveTo(50, -50, 90, 20, 0, 90); ctx.fill();
    ctx.strokeStyle = C.outline; ctx.lineWidth = 7; ctx.stroke();
    ctx.restore();
    drawTree(ctx, 60, 740, 0.8, 2);
    drawTree(ctx, 1560, 745, 0.7, 0);
    this.drawBunting(ctx);
    drawSiteGround(ctx, view, GROUND);
    this.birds.draw(ctx);
    for (const b of this.balloons) this.drawBalloon(ctx, b);
    this.drawCake(ctx);
    this.ex.draw(ctx);
    this.truck.draw(ctx);
    this.flowers.draw(ctx, this.t);
    this.bf.draw(ctx);
    this.parts.draw(ctx);
    this.drawTitle(ctx);
    if (this.cardT >= 0 && !this.cardOpen) {
      const k = 1 + Math.sin(this.t * 4) * 0.05;
      drawButton(ctx, ENV.x, ENV.y, ENV.r, '#ff8fb8', false, k - 1);
      iconEnvelope(ctx, ENV.x, ENV.y, ENV.r * 1.3 * k);
    }
    if (this.replayT >= 0) {
      const s = easeOutBack(clamp(this.replayT * 2, 0, 1));
      ctx.save();
      ctx.translate(REPLAY.x, REPLAY.y);
      ctx.scale(s, s);
      drawButton(ctx, 0, 0, REPLAY.r, '#4d9de0', this.replayPressed, Math.sin(this.t * 3) * 0.03);
      iconReplay(ctx, 0, this.replayPressed ? 6 : 0, 100);
      ctx.restore();
    }
    if (this.cardOpen) this.drawCard(ctx, view);
    this.hint.draw(ctx);
  }

  private drawBunting(ctx: CanvasRenderingContext2D) {
    const cols = ['#ff5d8f', '#ffd23f', '#3bceac', '#4d9de0', '#a06cd5', '#ff8c42'];
    const strings: [number, number, number, number, number][] = [[-20, 190, 820, 250, 70], [780, 250, 1620, 190, 70]];
    for (const [x0, y0, x1, y1, sag] of strings) {
      const pt = (u: number) => ({ x: x0 + (x1 - x0) * u, y: y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * sag });
      ctx.strokeStyle = '#7a5a3a'; ctx.lineWidth = 3;
      ctx.beginPath();
      for (let u = 0; u <= 1.001; u += 0.05) { const p = pt(u); u ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); }
      ctx.stroke();
      for (let i = 0; i < 12; i++) {
        const p = pt((i + 0.5) / 12);
        const sw = Math.sin(this.t * 2 + i) * 0.08;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(sw);
        ctx.beginPath(); ctx.moveTo(-22, 0); ctx.lineTo(22, 0); ctx.lineTo(0, 44); ctx.closePath();
        fillStroke(ctx, cols[i % cols.length], 'rgba(58,42,26,0.7)', 2.5);
        ctx.restore();
      }
    }
  }

  private drawBalloon(ctx: CanvasRenderingContext2D, b: Balloon) {
    if (b.popped) return;
    const y = this.balloonY(b);
    const sway = Math.sin(this.t * 1.1 + b.seed) * 10;
    ctx.strokeStyle = 'rgba(80,60,40,0.7)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(b.x, y + 56); ctx.quadraticCurveTo(b.x + sway, y + 140, b.x - sway * 0.5, y + 220); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(b.x, y, 44, 54, 0, 0, Math.PI * 2);
    fillStroke(ctx, b.c, 'rgba(58,42,26,0.8)', 3);
    ctx.beginPath(); ctx.moveTo(b.x - 8, y + 60); ctx.lineTo(b.x + 8, y + 60); ctx.lineTo(b.x, y + 50); ctx.closePath();
    fillStroke(ctx, b.c, 'rgba(58,42,26,0.8)', 2);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.ellipse(b.x - 15, y - 20, 9, 15, -0.5, 0, Math.PI * 2); ctx.fill();
  }

  private drawCake(ctx: CanvasRenderingContext2D) {
    rr(ctx, CX - 300, GROUND - PLAT, 600, PLAT + 6, 6); fillStroke(ctx, '#f2e3c6', '#8a6a3a', 3);
    if (this.phase === 'party') {
      const gl = ctx.createRadialGradient(CX, GROUND - 200, 50, CX, GROUND - 200, 420);
      gl.addColorStop(0, 'rgba(255,240,170,0.55)'); gl.addColorStop(1, 'rgba(255,240,170,0)');
      ctx.fillStyle = gl; ctx.fillRect(CX - 420, GROUND - 620, 840, 640);
    }
    let bottom = GROUND - PLAT;
    TIERS.forEach((tier, i) => { drawTier(ctx, BLOCKS[i], CX, bottom, tier.w, tier.h, 1); bottom -= tier.h; });
    const top = bottom;
    ctx.strokeStyle = '#c98f00'; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(CX, top - 120); ctx.lineTo(CX, top); ctx.stroke();
    drawThree(ctx, CX, top - 190, 0.95, this.phase === 'party' ? 0.6 + Math.sin(this.t * 4) * 0.3 : 0.2);
    for (const c of this.candles) this.drawCandle(ctx, c);
    if (this.phase === 'party') {
      for (let i = 0; i < 6; i++) {
        const a = this.t * 0.8 + (i * Math.PI) / 3;
        const x = CX + Math.cos(a) * 300, y = GROUND - 230 + Math.sin(a) * 120;
        ctx.fillStyle = 'rgba(255,240,150,0.9)';
        starPath(ctx, x, y, 10 + Math.sin(this.t * 6 + i) * 4, 4, 4); ctx.fill();
      }
    }
  }

  private drawCandle(ctx: CanvasRenderingContext2D, c: Candle) {
    if (this.candleT < 0) return;
    const i = this.candles.indexOf(c);
    const s = easeOutBack(clamp((this.candleT - i * 0.25) * 2.5, 0, 1));
    if (s <= 0) return;
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.scale(s, s);
    rr(ctx, -10, -70, 20, 70, 6); fillStroke(ctx, '#ffffff', C.outline, 3);
    ctx.save(); rr(ctx, -10, -70, 20, 70, 6); ctx.clip();
    ctx.fillStyle = ['#ff5d8f', '#4d9de0', '#3bceac'][i % 3];
    for (let k = -1; k < 6; k++) { ctx.beginPath(); ctx.moveTo(-12, -k * 16); ctx.lineTo(12, -k * 16 - 12); ctx.lineTo(12, -k * 16 - 4); ctx.lineTo(-12, -k * 16 + 8); ctx.closePath(); ctx.fill(); }
    ctx.restore();
    ctx.strokeStyle = C.outline; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, -70); ctx.lineTo(0, -80); ctx.stroke();
    if (c.lit) {
      const f = 1 + Math.sin(this.t * 22 + i) * 0.08;
      const gl = ctx.createRadialGradient(0, -96, 2, 0, -96, 46);
      gl.addColorStop(0, 'rgba(255,230,120,0.7)'); gl.addColorStop(1, 'rgba(255,230,120,0)');
      ctx.fillStyle = gl; circle(ctx, 0, -96, 46); ctx.fill();
      ctx.save(); ctx.translate(0, -80); ctx.scale(f, 1 / f);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(-16, -10, -12, -30, 0, -44); ctx.bezierCurveTo(12, -30, 16, -10, 0, 0);
      fillStroke(ctx, '#ffb627', '#e0620a', 2.5);
      ctx.beginPath(); ctx.moveTo(0, -4); ctx.bezierCurveTo(-7, -10, -6, -20, 0, -28); ctx.bezierCurveTo(6, -20, 7, -10, 0, -4);
      ctx.fillStyle = '#fff4b0'; ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  private drawTitle(ctx: CanvasRenderingContext2D) {
    if (this.titleT < 0) return;
    const s = easeOutBack(clamp(this.titleT * 1.6, 0, 1));
    ctx.save();
    ctx.translate(800, 110);
    ctx.scale(s, s);
    ctx.rotate(Math.sin(this.t * 2) * 0.015);
    const str = CONFIG.finaleTitle;
    ctx.font = `900 76px ${FONT}`;
    const tw = ctx.measureText(str).width;
    rr(ctx, -tw / 2 - 40, -58, tw + 80, 116, 58);
    fillStroke(ctx, '#ff5d8f', C.outline, 6);
    text(ctx, str, 0, 4, 76, '#fff', '#b8245a', 10);
    ctx.restore();
  }

  private drawCard(ctx: CanvasRenderingContext2D, view: View) {
    const e = easeOutBack(clamp(this.cardT * 2.2, 0, 1));
    ctx.fillStyle = `rgba(30,20,40,${0.45 * Math.min(1, this.cardT * 3)})`;
    ctx.fillRect(view.x, view.y, view.w, view.h);
    ctx.save();
    ctx.translate(800, 470);
    ctx.scale(e, e);
    ctx.rotate(-0.01);
    const w = 980, h = 560;
    rr(ctx, -w / 2 + 8, -h / 2 + 14, w, h, 36); ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fill();
    rr(ctx, -w / 2, -h / 2, w, h, 36); fillStroke(ctx, '#fffaf0', C.outline, 6);
    ctx.save(); rr(ctx, -w / 2, -h / 2, w, h, 36); ctx.clip();
    const cols = ['#ff5d8f', '#ffd23f', '#3bceac', '#4d9de0', '#a06cd5'];
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = cols[i % cols.length];
      const x = -w / 2 + ((i * 97) % w), y = (i % 2 ? -h / 2 + 16 : h / 2 - 16) + Math.sin(i) * 6;
      ctx.save(); ctx.translate(x, y); ctx.rotate(i); ctx.fillRect(-9, -4, 18, 8); ctx.restore();
    }
    ctx.restore();
    const lines = wrap(ctx, CONFIG.finalMessage, w - 140, 46, 800);
    const lh = 64, y0 = -40 - ((lines.length - 1) * lh) / 2;
    lines.forEach((ln, i) => text(ctx, ln, 0, y0 + i * lh, 46, '#4a3a5a', '', 0, 800));
    if (CONFIG.senderName) text(ctx, '— ' + CONFIG.senderName, w / 2 - 70, h / 2 - 70, 40, '#ff5d8f', '', 0, 900, 'right');
    ctx.save();
    ctx.translate(-w / 2 + 90, h / 2 - 80);
    ctx.rotate(-0.15);
    drawThree(ctx, 0, 0, 0.45, 0.3);
    ctx.restore();
    if (state.stars > 0) {
      starPath(ctx, -w / 2 + 190, h / 2 - 76, 30, 13, 5);
      fillStroke(ctx, '#ffd23f', '#c98f00', 4);
      text(ctx, '× ' + state.stars, -w / 2 + 230, h / 2 - 72, 40, '#c98f00', '', 0, 900, 'left');
    }
    ctx.restore();
  }
}
