import { rr, fillStroke, circle } from './draw';

export type AnimalKind = 'cow' | 'sheep' | 'duck' | 'rabbit' | 'dog';

export function drawAnimal(ctx: CanvasRenderingContext2D, kind: AnimalKind, x: number, y: number, t: number, joy: number, dir = 1) {
  const hop = joy > 0 ? Math.abs(Math.sin(joy * Math.PI * 2)) * (kind === 'rabbit' ? 60 : kind === 'duck' ? 10 : 30) : 0;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(40,30,20,0.18)';
  if (kind !== 'duck') { ctx.beginPath(); ctx.ellipse(0, 2, 60 * (kind === 'rabbit' ? 0.5 : 1), 8, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.translate(0, -hop);
  ctx.scale(dir, 1);
  const o = '#3a2a1a';
  if (kind === 'cow') {
    for (const lx of [-34, -16, 18, 36]) { rr(ctx, lx - 6, -40, 12, 40, 5); fillStroke(ctx, '#fff', o, 3); }
    ctx.beginPath(); ctx.moveTo(-50, -64); ctx.quadraticCurveTo(-68, -50, -62, -28);
    ctx.strokeStyle = o; ctx.lineWidth = 4; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, -62, 56, 32, 0, 0, Math.PI * 2); fillStroke(ctx, '#fff', o, 4);
    ctx.fillStyle = '#2b2b2b';
    for (const [sx, sy, sr] of [[-22, -70, 13], [14, -52, 10], [30, -74, 8]]) { ctx.beginPath(); ctx.ellipse(sx, sy, sr * 1.3, sr, 0.3, 0, Math.PI * 2); ctx.fill(); }
    ctx.save(); ctx.translate(56, -82); ctx.rotate(joy > 0 ? Math.sin(t * 20) * 0.2 : Math.sin(t * 1.5) * 0.05);
    ctx.beginPath(); ctx.ellipse(0, 0, 26, 24, 0, 0, Math.PI * 2); fillStroke(ctx, '#fff', o, 4);
    ctx.beginPath(); ctx.ellipse(10, 12, 20, 13, 0, 0, Math.PI * 2); fillStroke(ctx, '#ffb3c1', o, 3);
    ctx.fillStyle = o; circle(ctx, 4, 12, 3); ctx.fill(); circle(ctx, 16, 12, 3); ctx.fill();
    circle(ctx, 2, -6, 4); ctx.fill(); circle(ctx, 16, -6, 4); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-12, -20); ctx.lineTo(-18, -34); ctx.lineTo(-4, -22); fillStroke(ctx, '#f3e3c3', o, 2.5);
    ctx.beginPath(); ctx.moveTo(14, -22); ctx.lineTo(22, -36); ctx.lineTo(24, -18); fillStroke(ctx, '#f3e3c3', o, 2.5);
    ctx.restore();
  } else if (kind === 'sheep') {
    for (const lx of [-24, -8, 12, 28]) { rr(ctx, lx - 5, -34, 10, 34, 4); fillStroke(ctx, '#3a3a44', o, 3); }
    ctx.beginPath();
    for (const [px, py, r] of [[-30, -54, 20], [-10, -66, 22], [14, -64, 22], [32, -52, 18], [0, -44, 22], [-26, -40, 16], [24, -40, 16]]) { ctx.moveTo(px + r, py); ctx.arc(px, py, r, 0, Math.PI * 2); }
    fillStroke(ctx, '#fbf8f1', o, 3.5);
    ctx.save(); ctx.translate(46, -62); ctx.rotate(joy > 0 ? -0.3 : 0);
    ctx.beginPath(); ctx.ellipse(0, 0, 18, 22, 0.2, 0, Math.PI * 2); fillStroke(ctx, '#3a3a44', o, 3);
    ctx.fillStyle = '#fff'; circle(ctx, 5, -4, 4); ctx.fill();
    ctx.fillStyle = o; circle(ctx, 6, -4, 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-12, -10, 12, 6, -0.5, 0, Math.PI * 2); fillStroke(ctx, '#3a3a44', o, 2.5);
    ctx.restore();
  } else if (kind === 'duck') {
    const flap = joy > 0 ? Math.sin(t * 30) : 0;
    ctx.beginPath(); ctx.ellipse(0, -14, 30, 18, 0, 0, Math.PI * 2); fillStroke(ctx, '#ffd23f', o, 3.5);
    ctx.beginPath(); ctx.moveTo(-6, -20); ctx.quadraticCurveTo(-14, -42 - 16 * flap, -24, -18); fillStroke(ctx, '#ffc21a', o, 3);
    ctx.beginPath(); ctx.ellipse(22, -40, 15, 15, 0, 0, Math.PI * 2); fillStroke(ctx, '#ffd23f', o, 3.5);
    ctx.beginPath(); ctx.moveTo(34, -42); ctx.lineTo(50, -38); ctx.lineTo(34, -32); fillStroke(ctx, '#ff8a1f', o, 2.5);
    ctx.fillStyle = o; circle(ctx, 26, -44, 3); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(0, 2, 40 + Math.sin(t * 3) * 4, 6, 0, 0, Math.PI * 2); ctx.stroke();
  } else if (kind === 'rabbit') {
    ctx.beginPath(); ctx.ellipse(0, -26, 26, 22, 0, 0, Math.PI * 2); fillStroke(ctx, '#c9b8a6', o, 3.5);
    circle(ctx, -24, -30, 9); fillStroke(ctx, '#fff', o, 3);
    ctx.save(); ctx.translate(18, -50);
    for (const [ex, ea] of [[-6, -0.2], [6, 0.15]]) {
      ctx.save(); ctx.translate(ex, -12); ctx.rotate(ea + (joy > 0 ? Math.sin(t * 20) * 0.2 : 0));
      ctx.beginPath(); ctx.ellipse(0, -18, 7, 22, 0, 0, Math.PI * 2); fillStroke(ctx, '#c9b8a6', o, 3);
      ctx.fillStyle = '#ffb3c1'; ctx.beginPath(); ctx.ellipse(0, -18, 3, 15, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    circle(ctx, 0, 0, 18); fillStroke(ctx, '#c9b8a6', o, 3.5);
    ctx.fillStyle = o; circle(ctx, 6, -4, 3); ctx.fill();
    ctx.fillStyle = '#ff8fa3'; circle(ctx, 16, 4, 3.5); ctx.fill();
    ctx.restore();
  } else {
    const wag = Math.sin(t * (joy > 0 ? 30 : 8)) * 0.4;
    for (const lx of [-24, -10, 14, 28]) { rr(ctx, lx - 5, -32, 10, 32, 4); fillStroke(ctx, '#b07a45', o, 3); }
    ctx.save(); ctx.translate(-36, -46); ctx.rotate(-0.8 + wag);
    rr(ctx, -4, -26, 8, 28, 4); fillStroke(ctx, '#b07a45', o, 3); ctx.restore();
    ctx.beginPath(); ctx.ellipse(0, -44, 40, 20, 0, 0, Math.PI * 2); fillStroke(ctx, '#c98b50', o, 3.5);
    ctx.save(); ctx.translate(40, -62);
    ctx.beginPath(); ctx.ellipse(0, 0, 22, 20, 0, 0, Math.PI * 2); fillStroke(ctx, '#c98b50', o, 3.5);
    ctx.beginPath(); ctx.ellipse(18, 6, 12, 9, 0, 0, Math.PI * 2); fillStroke(ctx, '#e0b07a', o, 3);
    ctx.fillStyle = o; circle(ctx, 27, 3, 4); ctx.fill(); circle(ctx, 8, -6, 3.5); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-12, 2, 8, 16, 0.3, 0, Math.PI * 2); fillStroke(ctx, '#7a4f2a', o, 3);
    if (joy > 0) { ctx.fillStyle = '#ff6f91'; rr(ctx, 16, 14, 8, 12, 4); ctx.fill(); }
    ctx.restore();
  }
  ctx.restore();
  if (joy > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, joy * 2);
    const hy = y - 150 - (1 - joy) * 60;
    ctx.fillStyle = '#ff5d8f';
    ctx.translate(x + 10, hy);
    ctx.beginPath(); ctx.moveTo(0, 12); ctx.bezierCurveTo(-18, -2, -8, -18, 0, -8); ctx.bezierCurveTo(8, -18, 18, -2, 0, 12); ctx.fill();
    ctx.restore();
  }
}
