import { Scene, View, Ptr, VW, VH, dist } from './engine/core';
import { audio } from './engine/audio';
import { drawButton, drawWipe, iconSpeaker } from './art/ui';
import { C, rr, fillStroke } from './art/draw';

export type SceneName = 'title' | 'dig' | 'drive' | 'crane' | 'finale';

const MUTE = { x: VW - 62, y: 58, r: 40 };

export class Game {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  view: View = { x: 0, y: 0, w: VW, h: VH };
  scale = 1;
  ox = 0;
  oy = 0;
  dpr = 1;
  scene!: Scene;
  sceneName: SceneName = 'title';
  private factories: Record<SceneName, () => Scene>;
  private wipeP = 0;
  private wipeDir = 0;
  private next: SceneName | null = null;
  private t = 0;
  private last = 0;
  private muteCaptured = new Set<number>();
  private sceneCaptured = new Set<number>();
  time = 0;

  constructor(canvas: HTMLCanvasElement, factories: Record<SceneName, () => Scene>) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.factories = factories;
    this.resize();
    window.addEventListener('resize', () => this.resize());
    window.visualViewport?.addEventListener('resize', () => this.resize());
    this.bindInput();
  }

  start(name: SceneName) {
    this.sceneName = name;
    this.scene = this.factories[name]();
    this.scene.enter?.();
    this.last = performance.now();
    requestAnimationFrame((t) => this.frame(t));
  }

  go(name: SceneName) {
    if (this.next) return;
    this.next = name;
    this.wipeDir = 1;
    audio.whoosh();
  }

  get busy() { return this.next !== null || this.wipeDir !== 0; }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.scale = Math.min(w / VW, h / VH);
    this.ox = (w - VW * this.scale) / 2;
    this.oy = (h - VH * this.scale) / 2;
    this.view = { x: -this.ox / this.scale, y: -this.oy / this.scale, w: w / this.scale, h: h / this.scale };
  }

  private toVirtual(e: PointerEvent): Ptr {
    const r = this.canvas.getBoundingClientRect();
    return { id: e.pointerId, x: (e.clientX - r.left - this.ox) / this.scale, y: (e.clientY - r.top - this.oy) / this.scale };
  }

  private bindInput() {
    const c = this.canvas;
    const unlock = () => audio.unlock();
    c.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      unlock();
      try { c.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      const p = this.toVirtual(e);
      if (dist(p.x, p.y, MUTE.x, MUTE.y) < MUTE.r + 20) {
        this.muteCaptured.add(p.id);
        audio.setMuted(!audio.muted);
        return;
      }
      if (this.busy) return;
      this.sceneCaptured.add(p.id);
      this.scene.down?.(p);
    });
    c.addEventListener('pointermove', (e) => {
      e.preventDefault();
      const p = this.toVirtual(e);
      if (this.sceneCaptured.has(p.id) && !this.busy) this.scene.move?.(p);
    });
    const up = (e: PointerEvent) => {
      e.preventDefault();
      unlock();
      const p = this.toVirtual(e);
      if (this.muteCaptured.delete(p.id)) return;
      if (this.sceneCaptured.delete(p.id)) this.scene.up?.(p);
    };
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', up);
    const stop = (e: Event) => e.preventDefault();
    document.addEventListener('touchstart', stop, { passive: false });
    document.addEventListener('touchmove', stop, { passive: false });
    document.addEventListener('touchend', (e) => { unlock(); e.preventDefault(); }, { passive: false });
    document.addEventListener('gesturestart', stop);
    document.addEventListener('dblclick', stop);
    document.addEventListener('contextmenu', stop);
  }

  private frame(now: number) {
    const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    this.t += dt;
    this.time = this.t;
    this.updateWipe(dt);
    this.scene.update(dt);
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    const k = this.dpr * this.scale;
    ctx.setTransform(k, 0, 0, k, this.dpr * this.ox, this.dpr * this.oy);
    this.scene.draw(ctx, this.view);
    this.drawMute(ctx);
    this.drawRotateHint(ctx);
    drawWipe(ctx, this.view, this.wipeP, this.t);
    requestAnimationFrame((t) => this.frame(t));
  }

  private updateWipe(dt: number) {
    if (this.wipeDir === 0) return;
    this.wipeP += this.wipeDir * dt * 2.4;
    if (this.wipeDir > 0 && this.wipeP >= 1) {
      this.wipeP = 1;
      this.scene.exit?.();
      this.sceneCaptured.clear();
      if (this.next) {
        this.sceneName = this.next;
        this.scene = this.factories[this.next]();
        this.scene.enter?.();
      }
      this.wipeDir = -1;
    } else if (this.wipeDir < 0 && this.wipeP <= 0) {
      this.wipeP = 0;
      this.wipeDir = 0;
      this.next = null;
    }
  }

  private drawMute(ctx: CanvasRenderingContext2D) {
    drawButton(ctx, MUTE.x, MUTE.y, MUTE.r, audio.muted ? '#9aa3b5' : '#4d9de0');
    iconSpeaker(ctx, MUTE.x + 2, MUTE.y, MUTE.r * 1.25, audio.muted);
  }

  private drawRotateHint(ctx: CanvasRenderingContext2D) {
    const v = this.view;
    if (v.h < VH * 1.3) return;
    const cy = v.y + (-v.y) / 2;
    const a = Math.sin(this.t * 2) > 0 ? -Math.PI / 2 : 0;
    ctx.save();
    ctx.translate(VW / 2, cy);
    ctx.rotate(a * Math.min(1, Math.abs(Math.sin(this.t * 2)) * 2));
    rr(ctx, -45, -75, 90, 150, 16);
    fillStroke(ctx, 'rgba(255,255,255,0.85)', C.outline, 5);
    rr(ctx, -33, -58, 66, 112, 6);
    ctx.fillStyle = '#8fd3ff'; ctx.fill();
    ctx.restore();
  }
}
