type OscType = OscillatorType;

interface ToneOpts { f: number; f2?: number; dur: number; type?: OscType; vol?: number; at?: number; attack?: number; filter?: number; vib?: number; vibRate?: number; bus?: 'sfx' | 'music' }
interface NoiseOpts { dur: number; f: number; f2?: number; q?: number; type?: BiquadFilterType; vol?: number; at?: number; attack?: number }

const NOTE = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

class AudioEngine {
  ctx: AudioContext | null = null;
  private master!: GainNode;
  private sfx!: GainNode;
  private music!: GainNode;
  private noiseBuf!: AudioBuffer;
  muted = localStorage.getItem('raffi.muted') === '1';
  private eng: { o1: OscillatorNode; o2: OscillatorNode; o3: OscillatorNode; lp: BiquadFilterNode; g: GainNode; lfo: OscillatorNode } | null = null;
  private hyd: { o: OscillatorNode; bp: BiquadFilterNode; g: GainNode; ng: GainNode } | null = null;
  private musicOn = false;
  private musicStep = 0;
  private musicNext = 0;
  private musicTimer = 0;
  private duckUntil = 0;

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      try {
        const nav = navigator as unknown as { audioSession?: { type: string } };
        if (nav.audioSession) nav.audioSession.type = 'playback';
      } catch { /* not supported */ }
      const ctx = new AC();
      this.ctx = ctx;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14; comp.ratio.value = 4;
      comp.connect(ctx.destination);
      this.master = ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.9;
      this.master.connect(comp);
      this.sfx = ctx.createGain(); this.sfx.connect(this.master);
      this.music = ctx.createGain(); this.music.gain.value = 0.5; this.music.connect(this.master);
      const len = ctx.sampleRate * 2;
      this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const silent = ctx.createBufferSource();
      silent.buffer = ctx.createBuffer(1, 1, 22050);
      silent.connect(ctx.destination); silent.start();
      document.addEventListener('visibilitychange', () => {
        if (!this.ctx) return;
        if (document.hidden) this.ctx.suspend(); else this.ctx.resume();
      });
    }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
  }

  get ready() { return !!this.ctx && this.ctx.state === 'running'; }

  setMuted(m: boolean) {
    this.muted = m;
    localStorage.setItem('raffi.muted', m ? '1' : '0');
    if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.05);
  }

  private now() { return this.ctx!.currentTime; }

  tone(o: ToneOpts) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const at = o.at ?? this.now();
    const osc = ctx.createOscillator();
    osc.type = o.type ?? 'sine';
    osc.frequency.setValueAtTime(o.f, at);
    if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, at + o.dur);
    const g = ctx.createGain();
    const vol = o.vol ?? 0.3, attack = o.attack ?? 0.008;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(vol, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + o.dur);
    let node: AudioNode = osc;
    if (o.filter) {
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = o.filter;
      osc.connect(lp); node = lp;
    }
    if (o.vib) {
      const lfo = ctx.createOscillator(); lfo.frequency.value = o.vibRate ?? 6;
      const lg = ctx.createGain(); lg.gain.value = o.vib;
      lfo.connect(lg); lg.connect(osc.frequency); lfo.start(at); lfo.stop(at + o.dur + 0.05);
    }
    node.connect(g); g.connect(o.bus === 'music' ? this.music : this.sfx);
    osc.start(at); osc.stop(at + o.dur + 0.05);
  }

  noise(o: NoiseOpts) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const at = o.at ?? this.now();
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = o.type ?? 'bandpass';
    f.frequency.setValueAtTime(o.f, at);
    if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, at + o.dur);
    f.Q.value = o.q ?? 1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(o.vol ?? 0.3, at + (o.attack ?? 0.01));
    g.gain.exponentialRampToValueAtTime(0.0001, at + o.dur);
    src.connect(f); f.connect(g); g.connect(this.sfx);
    src.start(at, Math.random() * 1.5); src.stop(at + o.dur + 0.05);
  }

  horn(big = false) {
    if (!this.ctx) return;
    const t = this.now();
    const [a, b] = big ? [262, 330] : [392, 494];
    for (const s of [0, 0.3]) {
      this.tone({ f: a, dur: 0.24, type: 'square', vol: 0.12, at: t + s, filter: 1600, attack: 0.02 });
      this.tone({ f: b, dur: 0.24, type: 'square', vol: 0.1, at: t + s, filter: 1600, attack: 0.02 });
    }
  }
  dig() {
    this.noise({ dur: 0.3, f: 700, type: 'lowpass', vol: 0.5 });
    this.tone({ f: 90, f2: 45, dur: 0.18, type: 'sine', vol: 0.35 });
  }
  soil() { this.noise({ dur: 0.7, f: 1600, f2: 300, q: 0.8, vol: 0.35, attack: 0.05 }); }
  splash() {
    this.noise({ dur: 0.45, f: 2600, f2: 500, q: 0.7, vol: 0.45 });
    if (!this.ctx) return;
    const t = this.now();
    for (let i = 0; i < 3; i++) this.tone({ f: 500 + Math.random() * 500, f2: 1400, dur: 0.07, vol: 0.08, at: t + 0.1 + i * 0.07 });
  }
  click() {
    if (!this.ctx) return;
    const t = this.now();
    this.tone({ f: 1500, dur: 0.03, type: 'square', vol: 0.12, filter: 3000, at: t });
    this.tone({ f: 800, dur: 0.04, type: 'square', vol: 0.1, filter: 2500, at: t + 0.05 });
  }
  clunk() {
    this.tone({ f: 140, f2: 55, dur: 0.18, type: 'triangle', vol: 0.5 });
    this.noise({ dur: 0.12, f: 500, type: 'lowpass', vol: 0.3 });
  }
  chime(i = 0) {
    if (!this.ctx) return;
    const scale = [72, 74, 76, 79, 81, 84, 86, 88, 91, 93];
    const n = scale[Math.min(i, scale.length - 1)];
    this.tone({ f: NOTE(n), dur: 0.5, vol: 0.18 });
    this.tone({ f: NOTE(n + 12), dur: 0.35, vol: 0.06, at: this.now() + 0.03 });
  }
  sparkle() {
    if (!this.ctx) return;
    const t = this.now();
    [84, 88, 91, 96].forEach((n, i) => this.tone({ f: NOTE(n), dur: 0.35, vol: 0.1, at: t + i * 0.06 }));
  }
  place() { this.clunk(); this.click(); setTimeout(() => this.sparkle(), 120); }
  pop() {
    this.tone({ f: 900, f2: 180, dur: 0.09, vol: 0.3 });
    this.noise({ dur: 0.05, f: 4000, type: 'highpass', vol: 0.25 });
  }
  puff() { this.noise({ dur: 0.4, f: 1100, type: 'lowpass', vol: 0.3, attack: 0.04 }); }
  whoosh() { this.noise({ dur: 0.55, f: 300, f2: 2400, q: 1.5, vol: 0.18, attack: 0.2 }); }
  fanfare() {
    if (!this.ctx) return;
    const t = this.now();
    [60, 64, 67, 72].forEach((n, i) => {
      this.tone({ f: NOTE(n), dur: 0.3, type: 'triangle', vol: 0.18, at: t + i * 0.11 });
    });
    [72, 76, 79].forEach((n) => this.tone({ f: NOTE(n), dur: 0.9, type: 'triangle', vol: 0.12, at: t + 0.45 }));
  }
  moo() { this.tone({ f: 150, f2: 105, dur: 0.8, type: 'sawtooth', vol: 0.12, filter: 520, attack: 0.08, vib: 4, vibRate: 5 }); }
  baa() { this.tone({ f: 330, f2: 300, dur: 0.55, type: 'sawtooth', vol: 0.08, filter: 1500, attack: 0.03, vib: 30, vibRate: 13 }); }
  quack() {
    if (!this.ctx) return;
    const t = this.now();
    for (const s of [0, 0.18]) this.tone({ f: 520, f2: 330, dur: 0.12, type: 'square', vol: 0.07, filter: 1400, at: t + s });
  }
  tweet() {
    if (!this.ctx) return;
    const t = this.now();
    for (let i = 0; i < 3; i++) this.tone({ f: 2600 + i * 200, f2: 3600, dur: 0.06, vol: 0.07, at: t + i * 0.09 });
  }
  boing() { this.tone({ f: 220, f2: 700, dur: 0.18, type: 'sine', vol: 0.2 }); }
  ding() {
    if (!this.ctx) return;
    const t = this.now();
    this.tone({ f: NOTE(84), dur: 1, vol: 0.12, at: t });
    this.tone({ f: NOTE(91), dur: 1, vol: 0.08, at: t + 0.12 });
  }
  bark() {
    if (!this.ctx) return;
    const t = this.now();
    for (const s of [0, 0.2]) this.tone({ f: 600, f2: 300, dur: 0.1, type: 'sawtooth', vol: 0.08, filter: 1200, at: t + s });
  }

  setEngine(level: number) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    if (!this.eng) {
      const o1 = ctx.createOscillator(); o1.type = 'sawtooth';
      const o2 = ctx.createOscillator(); o2.type = 'sawtooth'; o2.detune.value = 18;
      const o3 = ctx.createOscillator(); o3.type = 'square';
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 300; lp.Q.value = 3;
      const g = ctx.createGain(); g.gain.value = 0;
      const chug = ctx.createGain(); chug.gain.value = 0.7;
      const lfo = ctx.createOscillator(); lfo.frequency.value = 9;
      const lfoG = ctx.createGain(); lfoG.gain.value = 0.3;
      lfo.connect(lfoG); lfoG.connect(chug.gain);
      o1.connect(lp); o2.connect(lp); o3.connect(lp); lp.connect(chug); chug.connect(g); g.connect(this.sfx);
      [o1, o2, o3, lfo].forEach((o) => o.start());
      this.eng = { o1, o2, o3, lp, g, lfo };
    }
    const e = this.eng, t = ctx.currentTime;
    const l = Math.max(0, level);
    const f = 36 + 46 * Math.min(1, l);
    e.o1.frequency.setTargetAtTime(f, t, 0.1);
    e.o2.frequency.setTargetAtTime(f, t, 0.1);
    e.o3.frequency.setTargetAtTime(f / 2, t, 0.1);
    e.lfo.frequency.setTargetAtTime(7 + 12 * Math.min(1, l), t, 0.1);
    e.lp.frequency.setTargetAtTime(220 + 650 * Math.min(1, l), t, 0.1);
    e.g.gain.setTargetAtTime(level < 0 ? 0 : 0.06 + 0.08 * Math.min(1, l), t, 0.12);
  }
  stopEngine() { this.setEngine(-1); }

  setHydraulic(level: number, pitch = 1) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    if (!this.hyd) {
      const o = ctx.createOscillator(); o.type = 'sawtooth';
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 700; bp.Q.value = 2;
      const src = ctx.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
      const nf = ctx.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 2200; nf.Q.value = 1.5;
      const ng = ctx.createGain(); ng.gain.value = 0.3;
      const g = ctx.createGain(); g.gain.value = 0;
      o.connect(bp); bp.connect(g); src.connect(nf); nf.connect(ng); ng.connect(g); g.connect(this.sfx);
      o.start(); src.start();
      this.hyd = { o, bp, g, ng };
    }
    const t = ctx.currentTime, l = Math.min(1, Math.max(0, level));
    this.hyd.o.frequency.setTargetAtTime((95 + 70 * l) * pitch, t, 0.08);
    this.hyd.bp.frequency.setTargetAtTime((600 + 500 * l) * pitch, t, 0.08);
    this.hyd.g.gain.setTargetAtTime(l * 0.09, t, 0.06);
  }

  startMusic() {
    if (!this.ctx || this.musicOn) return;
    this.musicOn = true;
    this.musicNext = this.now() + 0.1;
    this.musicTimer = window.setInterval(() => this.scheduleMusic(), 90);
  }
  stopMusic() { this.musicOn = false; clearInterval(this.musicTimer); }

  private scheduleMusic() {
    if (!this.ctx || !this.musicOn) return;
    const step = 60 / 104 / 2;
    const chords = [[48, 52, 55], [45, 48, 52], [41, 45, 48], [43, 47, 50]];
    const mel = [76, -1, 79, 76, 74, -1, 72, -1, 72, -1, 76, 74, 72, -1, 69, -1, 69, 72, 74, -1, 72, -1, 69, 67, 67, -1, 71, 74, 72, -1, -1, -1];
    while (this.musicNext < this.now() + 0.3) {
      const s = this.musicStep % 32;
      const at = this.musicNext;
      const ducked = at < this.duckUntil;
      if (!ducked) {
        const ch = chords[Math.floor(s / 8)];
        if (s % 4 === 0) this.tone({ f: NOTE(ch[0] - 12), dur: step * 3, type: 'triangle', vol: 0.09, at, bus: 'music', attack: 0.02 });
        if (s % 2 === 1) ch.forEach((n) => this.tone({ f: NOTE(n + 12), dur: step * 0.9, type: 'sine', vol: 0.025, at, bus: 'music' }));
        if (mel[s] > 0 && this.musicStep % 64 >= 32) this.tone({ f: NOTE(mel[s]), dur: step * 1.6, type: 'triangle', vol: 0.06, at, bus: 'music', attack: 0.02 });
      }
      this.musicStep++;
      this.musicNext += step;
    }
  }

  happyBirthday() {
    if (!this.ctx) return 0;
    const b = 0.42;
    const notes: [number, number][] = [
      [67, 0.75], [67, 0.25], [69, 1], [67, 1], [72, 1], [71, 2],
      [67, 0.75], [67, 0.25], [69, 1], [67, 1], [74, 1], [72, 2],
      [67, 0.75], [67, 0.25], [79, 1], [76, 1], [72, 1], [71, 1], [69, 2],
      [77, 0.75], [77, 0.25], [76, 1], [72, 1], [74, 1], [72, 3],
    ];
    let t = this.now() + 0.15;
    const start = t;
    for (const [n, d] of notes) {
      this.tone({ f: NOTE(n), dur: d * b * 0.95, type: 'triangle', vol: 0.2, at: t, attack: 0.02, bus: 'music' });
      this.tone({ f: NOTE(n + 12), dur: d * b * 0.6, type: 'sine', vol: 0.04, at: t, bus: 'music' });
      t += d * b;
    }
    const bass = [48, 43, 43, 48, 48, 53, 48, 43, 48];
    const bt = (t - start) / bass.length;
    bass.forEach((n, i) => this.tone({ f: NOTE(n - 12), dur: bt * 0.9, type: 'triangle', vol: 0.1, at: start + i * bt, bus: 'music', attack: 0.03 }));
    this.duckUntil = t + 0.3;
    return t - start;
  }
}

export const audio = new AudioEngine();
