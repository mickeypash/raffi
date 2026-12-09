export const C = {
  yellow: '#ffc21a',
  yellowDark: '#e39a00',
  yellowLight: '#ffe07a',
  orange: '#ff8a1f',
  orangeDark: '#d9620a',
  steel: '#4a4f5c',
  steelDark: '#2c2f38',
  steelLight: '#7d8494',
  chrome: '#d9e2ec',
  glass: '#bfe9ff',
  glassDark: '#7cc6ef',
  outline: '#3a2a1a',
  soil: '#8a5a33',
  soilDark: '#6b4325',
  soilLight: '#a8754a',
  grass: '#7ccf5a',
  grassDark: '#55a83c',
  skin: '#f6c49a',
  skinDark: '#e0a57a',
  white: '#ffffff',
  red: '#ff5a4f',
  sky1: '#7cc8ff',
  sky2: '#d9f2ff',
};

export const FONT = 'Nunito, "Arial Rounded MT Bold", system-ui, sans-serif';

export function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export function fillStroke(ctx: CanvasRenderingContext2D, fill: string | CanvasGradient, stroke = C.outline, lw = 4) {
  ctx.fillStyle = fill;
  ctx.fill();
  if (lw > 0) {
    ctx.lineWidth = lw;
    ctx.strokeStyle = stroke;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

export function circle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
}

export function shadow(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h = 14, a = 0.18) {
  ctx.fillStyle = `rgba(40,30,20,${a})`;
  ctx.beginPath();
  ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
  ctx.fill();
}

export function text(
  ctx: CanvasRenderingContext2D, s: string, x: number, y: number, size: number,
  fill = '#fff', stroke = C.outline, lw = size * 0.16, weight = 900, align: CanvasTextAlign = 'center',
) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  if (lw > 0) {
    ctx.lineWidth = lw;
    ctx.strokeStyle = stroke;
    ctx.strokeText(s, x, y);
  }
  ctx.fillStyle = fill;
  ctx.fillText(s, x, y);
}

export function wrap(ctx: CanvasRenderingContext2D, s: string, maxW: number, size: number, weight = 800) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  const words = s.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = w; } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

export function shade(hex: string, amt: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (c: number) => Math.max(0, Math.min(255, Math.round(c + amt * (amt > 0 ? 255 - c : c))));
  const r = f(n >> 16), g = f((n >> 8) & 255), b = f(n & 255);
  return `rgb(${r},${g},${b})`;
}

export function hazard(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, stripe = 26, offset = 0) {
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.fillStyle = C.yellow; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#2b2b2b';
  for (let i = -h - stripe * 2 + (offset % (stripe * 2)); i < w + h; i += stripe * 2) {
    ctx.beginPath();
    ctx.moveTo(x + i, y + h); ctx.lineTo(x + i + stripe, y + h);
    ctx.lineTo(x + i + stripe + h, y); ctx.lineTo(x + i + h, y);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}
