export type PKind = 'dot' | 'rect' | 'star' | 'puff' | 'drop';

export interface Particle {
  x: number; y: number; vx: number; vy: number;
  life: number; max: number; size: number; color: string;
  g: number; kind: PKind; rot: number; vr: number; floor?: number; drag: number; grow: number;
}

export class Particles {
  list: Particle[] = [];

  add(p: Partial<Particle> & { x: number; y: number }) {
    this.list.push({
      vx: 0, vy: 0, life: 1, max: 1, size: 6, color: '#fff', g: 900, kind: 'dot',
      rot: Math.random() * 6.28, vr: 0, drag: 0, grow: 0, ...p,
      ...(p.life !== undefined && p.max === undefined ? { max: p.life } : {}),
    });
    if (this.list.length > 900) this.list.splice(0, this.list.length - 900);
  }

  burst(x: number, y: number, n: number, opts: Partial<Particle> & { speed?: number; spread?: number; angle?: number; colors?: string[] }) {
    const { speed = 300, spread = Math.PI * 2, angle = -Math.PI / 2, colors, ...rest } = opts;
    for (let i = 0; i < n; i++) {
      const a = angle + (Math.random() - 0.5) * spread;
      const s = speed * (0.4 + Math.random() * 0.6);
      const life = (rest.life ?? 1) * (0.6 + Math.random() * 0.6);
      this.add({
        ...rest, x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life, max: life,
        size: (rest.size ?? 6) * (0.6 + Math.random() * 0.8),
        color: colors ? colors[(Math.random() * colors.length) | 0] : rest.color ?? '#fff',
        vr: (Math.random() - 0.5) * 12,
      });
    }
  }

  update(dt: number) {
    for (const p of this.list) {
      p.life -= dt;
      p.vy += p.g * dt;
      if (p.drag) { const f = Math.exp(-p.drag * dt); p.vx *= f; p.vy *= f; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      p.size += p.grow * dt;
      if (p.floor !== undefined && p.y > p.floor) {
        p.y = p.floor; p.vy *= -0.25; p.vx *= 0.6; p.vr *= 0.5;
      }
    }
    this.list = this.list.filter((p) => p.life > 0);
  }

  draw(ctx: CanvasRenderingContext2D) {
    for (const p of this.list) {
      const t = Math.max(0, p.life / p.max);
      ctx.globalAlpha = p.kind === 'puff' ? t * 0.6 : Math.min(1, t * 3);
      ctx.fillStyle = p.color;
      const s = Math.max(0.1, p.size);
      if (p.kind === 'dot' || p.kind === 'puff') {
        ctx.beginPath(); ctx.arc(p.x, p.y, s, 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === 'drop') {
        ctx.beginPath(); ctx.ellipse(p.x, p.y, s * 0.7, s, Math.atan2(p.vy, p.vx) + Math.PI / 2, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        if (p.kind === 'rect') ctx.fillRect(-s, -s * 0.5, s * 2, s);
        else starPath(ctx, 0, 0, s, s * 0.45, 5), ctx.fill();
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
  }
}

export function starPath(ctx: CanvasRenderingContext2D, x: number, y: number, r1: number, r2: number, n: number) {
  ctx.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 ? r2 : r1;
    const a = -Math.PI / 2 + (i * Math.PI) / n;
    const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
    i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
  }
  ctx.closePath();
}

export const CONFETTI = ['#ff5d8f', '#ffd23f', '#3bceac', '#4d9de0', '#ff8c42', '#a06cd5', '#ffffff'];
