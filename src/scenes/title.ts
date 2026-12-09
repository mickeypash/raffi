import { Scene, View, Ptr, VW, dist, Timers } from '../engine/core';
import { audio } from '../engine/audio';
import { Particles, CONFETTI } from '../engine/particles';
import { Ambience, drawSky, drawHills, drawSiteGround, drawTree, drawCone } from '../art/env';
import { Excavator } from '../art/excavator';
import { DumpTruck } from '../art/truck';
import { TowerCrane } from '../art/crane';
import { drawButton, iconPlay, drawWorker } from '../art/ui';
import { C, rr, fillStroke, text, hazard, FONT } from '../art/draw';
import { CONFIG } from '../config';
import type { Game } from '../game';

const GROUND = 760;
const PLAY = { x: 800, y: 640, r: 92 };

export class TitleScene implements Scene {
  amb = new Ambience(140, 120, 4);
  ex = new Excavator(250, GROUND);
  truck = new DumpTruck(1300, GROUND);
  crane = new TowerCrane(1040, GROUND - 120, 110, 1540, 900);
  parts = new Particles();
  timers = new Timers();
  t = 0;
  pressed = false;
  started = false;
  workerWave = 0;

  constructor(private game: Game) {
    this.ex.scale = 0.78;
    this.truck.scale = 0.8;
    this.truck.facing = -1;
    this.truck.soil = 0.6;
    this.amb.birds.add(300, 260).add(900, 200, false, '#ff7a59');
    this.amb.flowers.add(60, 860).add(120, 880, undefined, 1.1).add(560, 870).add(1080, 875, undefined, 0.9).add(1530, 865).add(1460, 885, undefined, 1.1);
    this.crane.trolleyX = 1300; this.crane.hookY = 420;
  }

  update(dt: number) {
    this.t += dt;
    this.timers.update(dt);
    this.amb.update(dt, this.game.view);
    const a = this.t * 0.9;
    this.ex.setTargetWorld(this.ex.x + 330 + Math.cos(a) * 60, GROUND - 330 + Math.sin(a * 1.3) * 70);
    this.ex.bucketTarget = 0.4 + Math.sin(a) * 0.5;
    this.ex.update(dt);
    this.truck.update(dt);
    this.crane.setTarget(1300 + Math.sin(this.t * 0.5) * 150, 430 + Math.sin(this.t * 0.7) * 40);
    this.crane.update(dt);
    this.parts.update(dt);
    if (Math.random() < dt * 2) {
      const e = this.ex.exhaustWorld();
      this.parts.add({ x: e.x, y: e.y, vx: 10, vy: -40, g: -10, kind: 'puff', size: 8, grow: 14, life: 1.4, color: 'rgba(140,140,150,0.8)' });
    }
  }

  down(p: Ptr) {
    if (this.started) return;
    if (dist(p.x, p.y, PLAY.x, PLAY.y) < PLAY.r + 40) { this.pressed = true; return; }
    if (this.amb.tap(p.x, p.y)) return;
    if (this.ex.cabHit(p.x, p.y)) { this.ex.driverWave = 2; this.ex.lights = 1.5; audio.horn(true); return; }
    if (this.truck.hit(p.x, p.y)) { this.truck.honk = 1; this.truck.lights = 1.2; audio.horn(); return; }
    if (dist(p.x, p.y, 620, GROUND - 120) < 110) { this.workerWave = 1; audio.tweet(); }
  }

  up(p: Ptr) {
    if (!this.pressed) return;
    this.pressed = false;
    if (dist(p.x, p.y, PLAY.x, PLAY.y) < PLAY.r + 60) this.begin();
  }

  begin() {
    if (this.started) return;
    this.started = true;
    audio.unlock();
    audio.fanfare();
    audio.startMusic();
    this.parts.burst(PLAY.x, PLAY.y, 60, { speed: 700, colors: CONFETTI, kind: 'rect', size: 8, life: 1.4, g: 900 });
    this.timers.after(0.5, () => this.game.go('dig'));
  }

  draw(ctx: CanvasRenderingContext2D, view: View) {
    drawSky(ctx, view);
    this.amb.drawBack(ctx);
    drawHills(ctx, view, this.t * 4, [
      { color: '#b6e3a0', base: 560, amp: 40, freq: 0.004, par: 0.2, seed: 1 },
      { color: '#93d67a', base: 640, amp: 30, freq: 0.006, par: 0.5, seed: 3 },
    ]);
    drawTree(ctx, 70, 700, 0.9, 0);
    drawTree(ctx, 560, 690, 0.6, 1);
    this.crane.drawStructure(ctx);
    this.crane.drawHook(ctx);
    ctx.save();
    ctx.translate(this.crane.hook().x, this.crane.hook().y + 20);
    ctx.rotate(this.crane.swing.x);
    rr(ctx, -80, 0, 160, 24, 5); fillStroke(ctx, '#ff8a1f', C.outline, 4);
    ctx.restore();
    drawSiteGround(ctx, view, GROUND);
    this.amb.birds.draw(ctx);
    this.drawSign(ctx);
    drawCone(ctx, 470, GROUND + 30, 0.8);
    drawCone(ctx, 1060, GROUND + 40, 0.9);
    this.ex.draw(ctx);
    this.truck.draw(ctx);
    drawWorker(ctx, 620, GROUND + 6, 0.75, this.t + this.workerWave, true);
    this.drawGreeting(ctx);
    const pulse = this.started ? 0 : Math.sin(this.t * 4) * 0.05;
    drawButton(ctx, PLAY.x, PLAY.y, PLAY.r, '#3bd16f', this.pressed, pulse);
    ctx.save();
    ctx.translate(PLAY.x, PLAY.y + (this.pressed ? 6 : 0));
    ctx.scale(1 + pulse, 1 + pulse);
    iconPlay(ctx, 6, 0, 80);
    ctx.restore();
    this.amb.flowers.draw(ctx, this.t);
    this.amb.bf.draw(ctx);
    this.parts.draw(ctx);
  }

  private drawSign(ctx: CanvasRenderingContext2D) {
    const x = VW / 2, y = 70, w = 760, h = 190;
    ctx.fillStyle = '#7a5230';
    for (const px of [x - w / 2 + 70, x + w / 2 - 70]) {
      rr(ctx, px - 12, y + h - 10, 24, 120, 6); fillStroke(ctx, '#9a6a3f', '#5a3a1f', 4);
    }
    ctx.save();
    ctx.translate(x, y + h / 2);
    ctx.rotate(Math.sin(this.t * 1.2) * 0.008);
    rr(ctx, -w / 2 + 6, -h / 2 + 10, w, h, 22); ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fill();
    rr(ctx, -w / 2, -h / 2, w, h, 22); fillStroke(ctx, C.yellow, C.outline, 6);
    ctx.save();
    rr(ctx, -w / 2, -h / 2, w, h, 22); ctx.clip();
    hazard(ctx, -w / 2, -h / 2, w, 28, 22, this.t * 20);
    hazard(ctx, -w / 2, h / 2 - 28, w, 28, 22, -this.t * 20);
    ctx.restore();
    rr(ctx, -w / 2, -h / 2, w, h, 22); ctx.strokeStyle = C.outline; ctx.lineWidth = 6; ctx.stroke();
    const name = CONFIG.companyName.toUpperCase();
    const [first, ...rest] = name.split(' ');
    text(ctx, first, 0, -24, 76, '#fff', C.outline, 14);
    ctx.font = `900 40px ${FONT}`;
    text(ctx, rest.join(' '), 0, 42, 40, C.outline, 'rgba(0,0,0,0)', 0);
    ctx.restore();
  }

  private drawGreeting(ctx: CanvasRenderingContext2D) {
    const s = CONFIG.greeting;
    ctx.font = `900 84px ${FONT}`;
    const total = ctx.measureText(s).width;
    let x = VW / 2 - total / 2;
    const cols = ['#ff5d8f', '#ffb627', '#3bceac', '#4d9de0', '#a06cd5'];
    let i = 0;
    for (const ch of s) {
      ctx.font = `900 84px ${FONT}`;
      const w = ctx.measureText(ch).width;
      const bounce = Math.sin(this.t * 4 - i * 0.45) * 8;
      text(ctx, ch, x + w / 2, 420 + bounce, 84, ch === ' ' ? '#fff' : cols[i % cols.length], '#fff', 16);
      ctx.lineWidth = 0;
      x += w;
      i++;
    }
  }
}
