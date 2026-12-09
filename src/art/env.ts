import { audio } from '../engine/audio';
import { View, rand, dist, seeded } from '../engine/core';
import { C, circle, fillStroke } from './draw';

export function drawSky(ctx: CanvasRenderingContext2D, view: View, top = C.sky1, bottom = C.sky2, horizon = 700) {
  const g = ctx.createLinearGradient(0, view.y, 0, horizon);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  ctx.fillStyle = g;
  ctx.fillRect(view.x, view.y, view.w, view.h);
}

export class Sun {
  smile = 0;
  t = 0;
  constructor(public x: number, public y: number, public r = 62) {}
  update(dt: number) { this.t += dt; this.smile = Math.max(0, this.smile - dt); }
  hit(px: number, py: number) {
    if (dist(px, py, this.x, this.y) < this.r + 35) {
      this.smile = 2.6;
      audio.ding();
      return true;
    }
    return false;
  }
  draw(ctx: CanvasRenderingContext2D) {
    const { x, y, r } = this;
    const happy = this.smile > 0;
    const pulse = happy ? 1 + Math.sin(this.t * 12) * 0.04 : 1;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(pulse, pulse);
    ctx.rotate(this.t * 0.25);
    ctx.fillStyle = 'rgba(255,214,90,0.35)';
    circle(ctx, 0, 0, r * 1.6); ctx.fill();
    ctx.fillStyle = '#ffd34d';
    for (let i = 0; i < 12; i++) {
      ctx.rotate(Math.PI / 6);
      ctx.beginPath();
      ctx.moveTo(-10, -r - 6);
      ctx.lineTo(0, -r - 30 - (i % 2) * 10);
      ctx.lineTo(10, -r - 6);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(pulse, pulse);
    const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
    g.addColorStop(0, '#fff3a8');
    g.addColorStop(1, '#ffc928');
    circle(ctx, 0, 0, r);
    fillStroke(ctx, g, '#f0a500', 4);
    ctx.strokeStyle = '#7a4a10';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    if (happy) {
      ctx.beginPath(); ctx.arc(-20, -8, 9, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
      ctx.beginPath(); ctx.arc(20, -8, 9, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
      ctx.fillStyle = '#c0392b';
      ctx.beginPath(); ctx.arc(0, 12, 22, 0, Math.PI); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,120,120,0.55)';
      circle(ctx, -36, 14, 10); ctx.fill();
      circle(ctx, 36, 14, 10); ctx.fill();
    } else {
      ctx.fillStyle = '#7a4a10';
      circle(ctx, -20, -8, 6); ctx.fill();
      circle(ctx, 20, -8, 6); ctx.fill();
      ctx.beginPath(); ctx.arc(0, 8, 14, 0.2, Math.PI - 0.2); ctx.stroke();
    }
    ctx.restore();
  }
}

export class Clouds {
  list: { x: number; y: number; s: number; v: number }[] = [];
  constructor(n = 5, yMin = 60, yMax = 300) {
    for (let i = 0; i < n; i++) this.list.push({ x: rand(-100, 1700), y: rand(yMin, yMax), s: rand(0.7, 1.3), v: rand(8, 22) });
  }
  update(dt: number, view: View) {
    for (const c of this.list) {
      c.x += c.v * dt;
      if (c.x - 200 * c.s > view.x + view.w) c.x = view.x - 200 * c.s;
    }
  }
  draw(ctx: CanvasRenderingContext2D, offsetX = 0) {
    for (const c of this.list) drawCloud(ctx, c.x - offsetX, c.y, c.s);
  }
}

export function drawCloud(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = 'rgba(160,200,230,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 34, 120, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  const puffs: [number, number, number][] = [[-80, 10, 38], [-35, -10, 52], [25, -22, 60], [80, 0, 44], [110, 18, 30], [0, 20, 40], [-100, 26, 24]];
  ctx.beginPath();
  for (const [px, py, pr] of puffs) { ctx.moveTo(px + pr, py); ctx.arc(px, py, pr, 0, Math.PI * 2); }
  ctx.fill();
  ctx.fillStyle = 'rgba(200,225,245,0.6)';
  ctx.beginPath();
  ctx.ellipse(10, 34, 115, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

interface Bird { x: number; y: number; vx: number; vy: number; flap: number; state: 'fly' | 'flee' | 'perch' | 'return'; perch?: { x: number; y: number }; color: string; s: number; wait: number }

export class Birds {
  list: Bird[] = [];
  add(x: number, y: number, perch = false, color = '#4d9de0') {
    this.list.push({ x, y, vx: rand(40, 70) * (Math.random() < 0.5 ? -1 : 1), vy: 0, flap: rand(0, 6), state: perch ? 'perch' : 'fly', perch: perch ? { x, y } : undefined, color, s: rand(0.85, 1.1), wait: 0 });
    return this;
  }
  hit(px: number, py: number) {
    for (const b of this.list) {
      if ((b.state === 'fly' || b.state === 'perch') && dist(px, py, b.x, b.y) < 60) {
        b.state = 'flee';
        b.vx = (px < b.x ? 1 : -1) * rand(280, 380);
        b.vy = -rand(260, 360);
        audio.tweet();
        return true;
      }
    }
    return false;
  }
  update(dt: number, view: View) {
    for (const b of this.list) {
      b.flap += dt * (b.state === 'flee' ? 26 : b.state === 'perch' ? 0 : 12);
      if (b.state === 'fly') {
        b.x += b.vx * dt;
        b.y += Math.sin(b.flap * 0.3) * 12 * dt;
        if (b.x > view.x + view.w + 80) b.x = view.x - 60;
        if (b.x < view.x - 80) b.x = view.x + view.w + 60;
      } else if (b.state === 'flee') {
        b.x += b.vx * dt; b.y += b.vy * dt; b.vy -= 60 * dt;
        if (b.y < view.y - 100 || b.x < view.x - 150 || b.x > view.x + view.w + 150) {
          if (b.perch) { b.state = 'return'; b.wait = rand(3, 6); b.x = b.perch.x + 900 * Math.sign(b.vx || 1); b.y = b.perch.y - 400; }
          else { b.state = 'fly'; b.y = rand(120, 300); b.x = b.vx > 0 ? view.x - 60 : view.x + view.w + 60; b.vx = Math.sign(b.vx) * rand(40, 70); }
        }
      } else if (b.state === 'return' && b.perch) {
        if (b.wait > 0) { b.wait -= dt; continue; }
        b.flap += dt * 10;
        const dx = b.perch.x - b.x, dy = b.perch.y - b.y, d = Math.hypot(dx, dy);
        if (d < 6) { b.state = 'perch'; b.x = b.perch.x; b.y = b.perch.y; }
        else { const sp = Math.min(d, 260 * dt); b.x += (dx / d) * sp; b.y += (dy / d) * sp; b.vx = dx; }
      } else if (b.state === 'perch') {
        b.y = (b.perch?.y ?? b.y) + (Math.sin(performance.now() / 300 + b.x) > 0.95 ? -4 : 0);
      }
    }
  }
  draw(ctx: CanvasRenderingContext2D) {
    for (const b of this.list) {
      if (b.state === 'return' && b.wait > 0) continue;
      drawBird(ctx, b.x, b.y, b.s, b.flap, b.vx >= 0 ? 1 : -1, b.color, b.state === 'perch');
    }
  }
}

export function drawBird(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, flap: number, dir: number, color: string, perched: boolean) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s * dir, s);
  if (perched) {
    ctx.strokeStyle = '#e8892a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-4, 14); ctx.lineTo(-4, 22); ctx.moveTo(5, 14); ctx.lineTo(5, 22); ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(-22, 0); ctx.lineTo(-34, -6); ctx.lineTo(-32, 6); ctx.closePath();
  fillStroke(ctx, color, '#22344a', 2.5);
  ctx.beginPath();
  ctx.ellipse(0, 0, 22, 16, 0, 0, Math.PI * 2);
  fillStroke(ctx, color, '#22344a', 2.5);
  ctx.fillStyle = '#fff6e0';
  ctx.beginPath(); ctx.ellipse(4, 6, 12, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(20, -4); ctx.lineTo(32, 0); ctx.lineTo(20, 4); ctx.closePath();
  fillStroke(ctx, '#ffa62b', '#22344a', 2);
  ctx.fillStyle = '#22344a'; circle(ctx, 11, -5, 3); ctx.fill();
  const w = perched ? 0.15 : Math.sin(flap);
  ctx.beginPath();
  ctx.moveTo(-8, -4);
  ctx.quadraticCurveTo(-2, -4 - 26 * w, 10, -4 - 6 * w);
  ctx.closePath();
  fillStroke(ctx, color, '#22344a', 2.5);
  ctx.restore();
}

interface Fly { x: number; y: number; t: number; life: number; vx: number; vy: number; c: string; seed: number }

export class Butterflies {
  list: Fly[] = [];
  spawn(x: number, y: number, n = 2) {
    const cols = ['#ff7eb6', '#ffd23f', '#a06cd5', '#4fc3f7', '#ff9f43'];
    for (let i = 0; i < n; i++) this.list.push({ x, y, t: 0, life: rand(6, 9), vx: rand(-60, 60), vy: rand(-90, -50), c: cols[(Math.random() * cols.length) | 0], seed: rand(0, 10) });
  }
  update(dt: number) {
    for (const f of this.list) {
      f.t += dt;
      f.x += (f.vx + Math.sin(f.t * 1.7 + f.seed) * 70) * dt;
      f.y += (f.vy + Math.cos(f.t * 2.3 + f.seed) * 50) * dt;
      f.vy = Math.min(f.vy + 8 * dt, 10);
      if (f.t > f.life - 1.5) f.vy -= 120 * dt;
    }
    this.list = this.list.filter((f) => f.t < f.life);
  }
  draw(ctx: CanvasRenderingContext2D) {
    for (const f of this.list) {
      const flap = Math.abs(Math.sin(f.t * 18));
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(Math.sin(f.t * 3) * 0.2);
      ctx.globalAlpha = Math.min(1, (f.life - f.t) / 0.8);
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.scale(side * (0.25 + flap * 0.75), 1);
        ctx.beginPath(); ctx.ellipse(10, -6, 12, 10, -0.4, 0, Math.PI * 2);
        fillStroke(ctx, f.c, '#3a2a4a', 2);
        ctx.beginPath(); ctx.ellipse(8, 8, 8, 7, 0.4, 0, Math.PI * 2);
        fillStroke(ctx, f.c, '#3a2a4a', 2);
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        circle(ctx, 11, -7, 3.5); ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = '#3a2a4a';
      ctx.beginPath(); ctx.ellipse(0, 0, 3, 11, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#3a2a4a'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(-5, -18); ctx.moveTo(0, -10); ctx.lineTo(5, -18); ctx.stroke();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
}

interface Flower { x: number; y: number; c: string; s: number; bounce: number; seed: number }

export class Flowers {
  list: Flower[] = [];
  constructor(public bf: Butterflies) {}
  add(x: number, y: number, c?: string, s = 1) {
    const cols = ['#ff6fa8', '#ffd23f', '#ffffff', '#ff8c42', '#b98cff'];
    this.list.push({ x, y, c: c ?? cols[(Math.random() * cols.length) | 0], s, bounce: 0, seed: rand(0, 6) });
    return this;
  }
  hit(px: number, py: number) {
    for (const f of this.list) {
      if (dist(px, py, f.x, f.y - 40 * f.s) < 55 * f.s + 10) {
        f.bounce = 1;
        this.bf.spawn(f.x, f.y - 50 * f.s, 2);
        audio.sparkle();
        return true;
      }
    }
    return false;
  }
  update(dt: number) { for (const f of this.list) f.bounce = Math.max(0, f.bounce - dt * 2); }
  draw(ctx: CanvasRenderingContext2D, t: number) {
    for (const f of this.list) {
      const sway = Math.sin(t * 1.5 + f.seed) * 0.08 + Math.sin(f.bounce * 12) * f.bounce * 0.3;
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.scale(f.s, f.s);
      ctx.rotate(sway);
      ctx.strokeStyle = C.grassDark; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(4, -22, 0, -42); ctx.stroke();
      ctx.fillStyle = C.grass;
      ctx.beginPath(); ctx.ellipse(-9, -16, 10, 4, -0.6, 0, Math.PI * 2); ctx.fill();
      ctx.translate(0, -46);
      const sc = 1 + f.bounce * 0.25;
      ctx.scale(sc, sc);
      for (let i = 0; i < 6; i++) {
        ctx.rotate(Math.PI / 3);
        ctx.beginPath(); ctx.ellipse(0, -11, 7, 11, 0, 0, Math.PI * 2);
        fillStroke(ctx, f.c, 'rgba(90,40,60,0.6)', 2);
      }
      ctx.beginPath(); circle(ctx, 0, 0, 7);
      fillStroke(ctx, '#ffb627', 'rgba(90,40,60,0.6)', 2);
      ctx.restore();
    }
  }
}

export interface HillLayer { color: string; base: number; amp: number; freq: number; par: number; seed: number; detail?: string }

export function drawHills(ctx: CanvasRenderingContext2D, view: View, camX: number, layers: HillLayer[]) {
  for (const L of layers) {
    ctx.fillStyle = L.color;
    ctx.beginPath();
    const x0 = view.x - 20, x1 = view.x + view.w + 20;
    ctx.moveTo(x0, view.y + view.h + 10);
    for (let x = x0; x <= x1 + 20; x += 20) {
      const wx = x + camX * L.par;
      const y = L.base + Math.sin(wx * L.freq + L.seed) * L.amp + Math.sin(wx * L.freq * 2.3 + L.seed * 2) * L.amp * 0.4;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(x1 + 20, view.y + view.h + 10);
    ctx.closePath();
    ctx.fill();
  }
}

export function drawTree(ctx: CanvasRenderingContext2D, x: number, y: number, s = 1, kind = 0, sway = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = 'rgba(40,60,20,0.18)';
  ctx.beginPath(); ctx.ellipse(0, 2, 60, 12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-12, 0); ctx.lineTo(-8, -90); ctx.lineTo(8, -90); ctx.lineTo(12, 0); ctx.closePath();
  fillStroke(ctx, '#9a6a3f', '#5a3a1f', 3);
  ctx.rotate(sway);
  if (kind === 1) {
    for (let i = 0; i < 3; i++) {
      const w = 70 - i * 16, top = -70 - i * 50;
      ctx.beginPath(); ctx.moveTo(-w, top + 40); ctx.lineTo(0, top - 50); ctx.lineTo(w, top + 40); ctx.closePath();
      fillStroke(ctx, i % 2 ? '#3f9b4a' : '#4caf50', '#2a6a30', 3);
    }
  } else {
    const blobs: [number, number, number][] = [[-38, -110, 42], [36, -112, 44], [0, -150, 52], [-10, -100, 46], [20, -90, 36]];
    ctx.beginPath();
    for (const [bx, by, br] of blobs) { ctx.moveTo(bx + br, by); ctx.arc(bx, by, br, 0, Math.PI * 2); }
    fillStroke(ctx, kind === 2 ? '#8bd35f' : '#5cbf4f', '#2f7a2a', 3);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath(); ctx.arc(-14, -164, 22, 0, Math.PI * 2); ctx.fill();
    if (kind === 2) {
      ctx.fillStyle = '#ff5a4f';
      for (const [ax, ay] of [[-30, -120], [25, -140], [40, -100], [-5, -95]]) { circle(ctx, ax, ay, 7); ctx.fill(); }
    }
  }
  ctx.restore();
}

export function drawSiteGround(ctx: CanvasRenderingContext2D, view: View, y: number, grassTop = true) {
  const g = ctx.createLinearGradient(0, y, 0, y + 240);
  g.addColorStop(0, '#c99a62');
  g.addColorStop(1, '#a87443');
  ctx.fillStyle = g;
  ctx.fillRect(view.x, y, view.w, view.y + view.h - y + 10);
  if (grassTop) {
    ctx.fillStyle = C.grass;
    ctx.fillRect(view.x, y - 8, view.w, 14);
    ctx.fillStyle = C.grassDark;
    for (let x = Math.floor(view.x / 24) * 24; x < view.x + view.w; x += 24) {
      ctx.beginPath(); ctx.moveTo(x, y + 6); ctx.lineTo(x + 6, y - 12); ctx.lineTo(x + 12, y + 6); ctx.fill();
    }
  }
  const r = seeded(7);
  for (let i = 0; i < 70; i++) {
    const px = -400 + r() * 2400, py = y + 30 + r() * 220, pr = 3 + r() * 9;
    if (px < view.x - 20 || px > view.x + view.w + 20) continue;
    ctx.fillStyle = r() > 0.5 ? 'rgba(110,70,35,0.35)' : 'rgba(255,240,210,0.25)';
    ctx.beginPath(); ctx.ellipse(px, py, pr * 1.4, pr, 0, 0, Math.PI * 2); ctx.fill();
  }
}

export function drawCone(ctx: CanvasRenderingContext2D, x: number, y: number, s = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  rrPath(ctx, -30, -8, 60, 10, 3);
  fillStroke(ctx, '#ff7a1a', '#7a3a10', 3);
  ctx.beginPath(); ctx.moveTo(-20, -8); ctx.lineTo(-6, -70); ctx.lineTo(6, -70); ctx.lineTo(20, -8); ctx.closePath();
  fillStroke(ctx, '#ff7a1a', '#7a3a10', 3);
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.moveTo(-15, -28); ctx.lineTo(-11, -46); ctx.lineTo(11, -46); ctx.lineTo(15, -28); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function rrPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h);
}

export function drawBarrier(ctx: CanvasRenderingContext2D, x: number, y: number, w = 160) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#5a5f6b';
  ctx.fillRect(-w / 2 + 6, -60, 8, 60); ctx.fillRect(w / 2 - 14, -60, 8, 60);
  ctx.fillRect(-w / 2 - 6, -6, 32, 6); ctx.fillRect(w / 2 - 26, -6, 32, 6);
  ctx.save();
  ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-w / 2, -72, w, 26, 6) : ctx.rect(-w / 2, -72, w, 26);
  ctx.clip();
  ctx.fillStyle = '#fff'; ctx.fillRect(-w / 2, -72, w, 26);
  ctx.fillStyle = '#ff4d3d';
  for (let i = -w / 2 - 30; i < w / 2; i += 36) {
    ctx.beginPath(); ctx.moveTo(i, -46); ctx.lineTo(i + 18, -46); ctx.lineTo(i + 44, -72); ctx.lineTo(i + 26, -72); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = '#7a2a20'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-w / 2, -72, w, 26, 6) : ctx.rect(-w / 2, -72, w, 26); ctx.stroke();
  ctx.fillStyle = '#ffb627'; circle(ctx, -w / 2 + 10, -80, 7); ctx.fill();
  ctx.restore();
}

export class Ambience {
  sun: Sun | null;
  clouds: Clouds;
  birds = new Birds();
  bf = new Butterflies();
  flowers = new Flowers(this.bf);
  t = 0;
  constructor(sunX = 150, sunY = 120, clouds = 5) {
    this.sun = sunX < 0 ? null : new Sun(sunX, sunY);
    this.clouds = new Clouds(clouds);
  }
  update(dt: number, view: View) {
    this.t += dt;
    this.sun?.update(dt);
    this.clouds.update(dt, view);
    this.birds.update(dt, view);
    this.bf.update(dt);
    this.flowers.update(dt);
  }
  tap(x: number, y: number) {
    return this.birds.hit(x, y) || this.flowers.hit(x, y) || (this.sun?.hit(x, y) ?? false);
  }
  drawBack(ctx: CanvasRenderingContext2D) {
    this.sun?.draw(ctx);
    this.clouds.draw(ctx);
  }
  drawFront(ctx: CanvasRenderingContext2D) {
    this.flowers.draw(ctx, this.t);
    this.birds.draw(ctx);
    this.bf.draw(ctx);
  }
}
