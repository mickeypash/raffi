export const VW = 1600;
export const VH = 900;

export interface View { x: number; y: number; w: number; h: number }
export interface Ptr { id: number; x: number; y: number }

export interface Scene {
  enter?(): void;
  exit?(): void;
  update(dt: number): void;
  draw(ctx: CanvasRenderingContext2D, view: View): void;
  down?(p: Ptr): void;
  move?(p: Ptr): void;
  up?(p: Ptr): void;
}

export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const dist = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by);
export const rand = (a: number, b: number) => a + Math.random() * (b - a);
export const pick = <T,>(arr: T[]) => arr[(Math.random() * arr.length) | 0];
export const smooth = (t: number) => t * t * (3 - 2 * t);
export const easeOutBack = (t: number) => {
  const c1 = 1.70158, c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};
export const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
export const damp = (cur: number, target: number, rate: number, dt: number) =>
  lerp(cur, target, 1 - Math.exp(-rate * dt));

export function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export class Spring {
  v = 0;
  constructor(public x = 0, public k = 120, public d = 10) {}
  step(target: number, dt: number) {
    const a = -this.k * (this.x - target) - this.d * this.v;
    this.v += a * dt;
    this.x += this.v * dt;
    return this.x;
  }
  kick(v: number) { this.v += v; }
}

export class Timers {
  private list: { t: number; fn: () => void }[] = [];
  after(t: number, fn: () => void) { this.list.push({ t, fn }); }
  update(dt: number) {
    const due: (() => void)[] = [];
    this.list = this.list.filter((e) => {
      e.t -= dt;
      if (e.t <= 0) { due.push(e.fn); return false; }
      return true;
    });
    due.forEach((f) => f());
  }
  clear() { this.list = []; }
}
