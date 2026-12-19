<script>
/* =====================================================================
   AUDIO — всё синтезируется через Web Audio API
   ===================================================================== */
const AU = {
  ctx: null, master: null, sfxBus: null, musBus: null, rev: null,
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    this.ctx = new C();
    this.master = this.ctx.createGain(); this.master.gain.value = .9; this.master.connect(this.ctx.destination);
    this.sfxBus = this.ctx.createGain(); this.sfxBus.connect(this.master);
    this.musBus = this.ctx.createGain(); this.musBus.gain.value = 0; this.musBus.connect(this.master);
    // простая реверберация из шума
    const len = this.ctx.sampleRate * 2.6, ir = this.ctx.createBuffer(2, len, this.ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.4); }
    this.rev = this.ctx.createConvolver(); this.rev.buffer = ir;
    const rg = this.ctx.createGain(); rg.gain.value = .35; this.rev.connect(rg); rg.connect(this.master);
    // разблокировка iOS
    const b = this.ctx.createBuffer(1, 1, 22050), s = this.ctx.createBufferSource(); s.buffer = b; s.connect(this.ctx.destination); s.start(0);
  },
  get t() { return this.ctx.currentTime; },
  ok() { return this.ctx && S?.settings.sfx; },
  env(g, t, a, peak, d, end = 0.0001) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(end, t + a + d); },
  osc(type, f, t, dur, peak, dest, a = .005) {
    const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
    this.env(g, t, a, peak, dur); o.connect(g); g.connect(dest || this.sfxBus); o.start(t); o.stop(t + a + dur + .05); return { o, g };
  },
  noise(t, dur, peak, filtType = 'bandpass', f = 1000, q = 1, dest) {
    const n = this.ctx.createBufferSource(), len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const b = this.ctx.createBuffer(1, len, this.ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    n.buffer = b; const fl = this.ctx.createBiquadFilter(); fl.type = filtType; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
    const g = this.ctx.createGain(); this.env(g, t, .01, peak, dur); n.connect(fl); fl.connect(g); g.connect(dest || this.sfxBus); n.start(t); n.stop(t + dur + .05);
    return { n, fl, g };
  },
  toRev(node) { node.connect(this.rev); },

  ding() { if (!this.ok()) return; const t = this.t;
    [[1318.5, .18], [2637, .06], [3951, .03]].forEach(([f, v]) => { const { g } = this.osc('sine', f, t, 1.6, v); this.toRev(g); });
    const { g } = this.osc('triangle', 659.25, t, .8, .05); this.toRev(g); },
  hum() { if (!this.ok()) return; const t = this.t;
    [55, 55.4, 110].forEach(f => this.osc('sawtooth', f, t, 3.2, .03, null, 1.2)); },
  whoosh() { if (!this.ok()) return; const t = this.t;
    const { fl, g } = this.noise(t, .55, .22, 'lowpass', 180, 6); fl.frequency.exponentialRampToValueAtTime(1400, t + .25); fl.frequency.exponentialRampToValueAtTime(200, t + .55);
    this.osc('sine', 70, t, .4, .18).o.frequency.exponentialRampToValueAtTime(40, t + .4); },
  click() { if (!this.ok()) return; const t = this.t;
    this.osc('square', 1800, t, .04, .05); this.osc('sine', 880, t + .03, .12, .08); },
  tick() { if (!this.ok()) return; this.osc('sine', 1400, this.t, .03, .03); },
  complete() { if (!this.ok()) return; const t = this.t;
    [880, 1318.5, 1760].forEach((f, i) => { const { g } = this.osc('sine', f, t + i * .07, .5, .1); this.toRev(g); }); },
  error() { if (!this.ok()) return; const t = this.t; this.osc('sawtooth', 140, t, .25, .12); this.osc('sawtooth', 110, t + .15, .35, .12); },
  levelUp() { if (!this.ok()) return; const t = this.t;
    const sweep = this.osc('sawtooth', 110, t, 1.2, .08, null, .4); sweep.o.frequency.exponentialRampToValueAtTime(880, t + 1.2);
    this.noise(t, 1.2, .08, 'highpass', 3000, .5).fl.frequency.exponentialRampToValueAtTime(9000, t + 1.2);
    const b = this.osc('sine', 110, t + 1.2, 1.8, .45); b.o.frequency.exponentialRampToValueAtTime(41, t + 2.6);
    this.noise(t + 1.2, .5, .3, 'lowpass', 400, 1);
    [523.25, 659.25, 783.99, 1046.5, 1318.5, 2093].forEach((f, i) => { const { g } = this.osc('triangle', f, t + 1.2 + i * .06, 2.2, .09); this.toRev(g); });
    [2093, 3136, 4186].forEach((f, i) => { const { g } = this.osc('sine', f, t + 1.6 + i * .1, 2.5, .05); this.toRev(g); }); },
  siren(dur = 4) { if (!this.ctx || !S?.settings.sfx) return; const t = this.t;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain(), f = this.ctx.createBiquadFilter(); o.type = 'sawtooth'; f.type = 'lowpass'; f.frequency.value = 2200;
    for (let i = 0; i < dur * 2; i++) { o.frequency.setValueAtTime(620, t + i * .5); o.frequency.linearRampToValueAtTime(940, t + i * .5 + .25); o.frequency.linearRampToValueAtTime(620, t + i * .5 + .5); }
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(.12, t + .1); g.gain.setValueAtTime(.12, t + dur - .3); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(f); f.connect(g); g.connect(this.sfxBus); o.start(t); o.stop(t + dur + .1);
    this.osc('square', 55, t, dur, .05, null, .2); },
  arise() { if (!this.ok()) return; const t = this.t;
    [36.7, 37.1, 55, 73.4].forEach(f => { const { g } = this.osc('sawtooth', f, t, 5, .07, null, 1.5); const lp = this.ctx.createBiquadFilter(); });
    const { fl } = this.noise(t, 4.5, .12, 'lowpass', 120, 4); fl.frequency.exponentialRampToValueAtTime(900, t + 2.3); fl.frequency.exponentialRampToValueAtTime(100, t + 4.5);
    const hit = this.osc('sine', 90, t + 2.2, 2.5, .6); hit.o.frequency.exponentialRampToValueAtTime(30, t + 4.5);
    this.noise(t + 2.2, 1, .35, 'lowpass', 600, 1);
    [146.8, 174.6, 220, 293.7].forEach(f => { const { g } = this.osc('sawtooth', f, t + 2.2, 3, .025, null, .3); this.toRev(g); }); },
  rankUp() { this.levelUp(); },
  boss() { if (!this.ok()) return; const t = this.t;
    [220, 277.2, 329.6, 440].forEach((f, i) => { const { g } = this.osc('sawtooth', f, t + i * .12, 1.4, .05); this.toRev(g); });
    this.osc('sine', 60, t, 1.5, .4).o.frequency.exponentialRampToValueAtTime(30, t + 1.5); },
  purple() { if (!this.ok()) return; const t = this.t;
    [415.3, 523.25, 622.25, 830.6].forEach((f, i) => { const { g } = this.osc('sine', f, t + i * .09, 1.6, .07); this.toRev(g); }); },
};

/* ---------------- MUSIC (генеративная) ---------------- */
const MUSIC = {
  mode: null, timer: null, step: 0, next: 0, nodes: [],
  start(mode) {
    if (!AU.ctx || !S.settings.music) return this.stop();
    if (this.mode === mode) return;
    this.stop(true); this.mode = mode; this.step = 0; this.next = AU.t + .1;
    AU.musBus.gain.cancelScheduledValues(AU.t); AU.musBus.gain.setValueAtTime(AU.musBus.gain.value, AU.t); AU.musBus.gain.linearRampToValueAtTime(mode === 'battle' ? .55 : .45, AU.t + 2);
    this.timer = setInterval(() => this.sched(), 100);
    updMusicBtn();
  },
  stop(keep) {
    clearInterval(this.timer); this.timer = null; this.mode = null;
    if (AU.ctx) { AU.musBus.gain.cancelScheduledValues(AU.t); AU.musBus.gain.setValueAtTime(AU.musBus.gain.value, AU.t); AU.musBus.gain.linearRampToValueAtTime(0, AU.t + (keep ? .3 : 1)); }
    if (!keep) updMusicBtn();
  },
  sched() {
    const bpm = this.mode === 'battle' ? 84 : 66, sp = 60 / bpm / 4; // 16-е
    while (this.next < AU.t + .4) { this.play(this.step, this.next, sp); this.next += sp; this.step++; }
  },
  // Dm – Bb – Gm – A  (тёмная эпика) / Am – F – C – G (спокойная)
  play(st, t, sp) {
    const bar = Math.floor(st / 16) % 4, s = st % 16, B = AU.musBus;
    if (this.mode === 'battle') {
      const ch = [[146.83, 174.61, 220], [116.54, 146.83, 174.61], [98, 116.54, 146.83], [110, 138.59, 164.81]][bar];
      const root = ch[0] / 2;
      if (s === 0) { this.choir(ch, t, sp * 16); this.pad(ch, t, sp * 16); }
      // бас: остинато 8-ми
      if (s % 2 === 0) { const o = AU.osc('sawtooth', root, t, sp * 1.6, .16, B); const f = AU.ctx.createBiquadFilter(); }
      // барабаны
      if (s === 0 || s === 6 || s === 10) this.kick(t);
      if (s === 4 || s === 12) this.snare(t);
      if (s % 2 === 1) AU.noise(t, .04, .025, 'highpass', 8000, .7, B);
      if (bar === 3 && s >= 12) this.tom(t, 120 - (s - 12) * 15);
      // арпеджио-струны
      if (s % 4 === 2) { const n = ch[(s / 4 | 0) % 3] * 2; const { g } = AU.osc('triangle', n, t, sp * 3, .035, B); AU.toRev(g); }
    } else {
      const ch = [[220, 261.63, 329.63], [174.61, 220, 261.63], [130.81, 164.81, 196], [196, 246.94, 293.66]][bar];
      if (s === 0) this.pad(ch, t, sp * 16, true);
      if (s === 0) AU.osc('sine', ch[0] / 2, t, sp * 15, .1, B, .5);
      if (s % 3 === 0) { const n = ch[(st / 3 | 0) % 3] * 2 * (s > 8 ? 2 : 1); const { g } = AU.osc('sine', n, t, sp * 6, .04, B); AU.toRev(g); }
      if (s === 8 && bar % 2) { const { g } = AU.osc('sine', ch[2] * 4, t, sp * 8, .015, B); AU.toRev(g); }
    }
  },
  pad(ch, t, dur, soft) {
    ch.forEach(f => [-6, 6].forEach(det => {
      const o = AU.ctx.createOscillator(), g = AU.ctx.createGain(), lp = AU.ctx.createBiquadFilter();
      o.type = soft ? 'triangle' : 'sawtooth'; o.frequency.value = f; o.detune.value = det; lp.type = 'lowpass'; lp.frequency.value = soft ? 1200 : 700;
      g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(soft ? .03 : .022, t + dur * .3); g.gain.linearRampToValueAtTime(.0001, t + dur);
      o.connect(lp); lp.connect(g); g.connect(AU.musBus); AU.toRev(g); o.start(t); o.stop(t + dur + .1);
    }));
  },
  // «хор»: пилы через форманты гласной «а» с вибрато
  choir(ch, t, dur) {
    ch.forEach((f, i) => {
      const o = AU.ctx.createOscillator(), lfo = AU.ctx.createOscillator(), lg = AU.ctx.createGain(), g = AU.ctx.createGain();
      o.type = 'sawtooth'; o.frequency.value = f * 2; lfo.frequency.value = 5 + i * .3; lg.gain.value = 3; lfo.connect(lg); lg.connect(o.frequency);
      g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.05, t + dur * .25); g.gain.linearRampToValueAtTime(.0001, t + dur);
      [[730, 8, 1], [1090, 10, .5], [2440, 12, .25]].forEach(([ff, q, v]) => {
        const bp = AU.ctx.createBiquadFilter(), bg = AU.ctx.createGain(); bp.type = 'bandpass'; bp.frequency.value = ff; bp.Q.value = q; bg.gain.value = v;
        o.connect(bp); bp.connect(bg); bg.connect(g);
      });
      g.connect(AU.musBus); AU.toRev(g); o.start(t); lfo.start(t); o.stop(t + dur + .1); lfo.stop(t + dur + .1);
    });
  },
  kick(t) { const k = AU.osc('sine', 120, t, .45, .6, AU.musBus, .002); k.o.frequency.exponentialRampToValueAtTime(38, t + .3); },
  snare(t) { AU.noise(t, .22, .18, 'bandpass', 1800, .8, AU.musBus); AU.osc('triangle', 190, t, .12, .12, AU.musBus); },
  tom(t, f) { const k = AU.osc('sine', f, t, .3, .35, AU.musBus); k.o.frequency.exponentialRampToValueAtTime(f * .5, t + .3); },
};
function musicFor(ctx) { // ctx: 'battle' | 'calm' | null
  if (!S.settings.music) return MUSIC.stop();
  const m = S.settings.musicMode;
  if (m === 'battle' || m === 'calm') return MUSIC.start(m);
  MUSIC.start(ctx || 'calm');
}
function updMusicBtn() { const b = $('#btnMusic'); if (b) { b.style.opacity = MUSIC.mode ? 1 : .45; b.textContent = MUSIC.mode === 'battle' ? '⚔' : '♪'; } }

/* ---------------- VOICE ---------------- */
const VOICE = {
  v: null,
  pickVoice() {
    const vs = speechSynthesis.getVoices().filter(v => /^ru/i.test(v.lang));
    this.v = vs.find(v => /yuri|юрий|dmitri|pavel|male|maxim|milena/i.test(v.name)) || vs[0] || null;
  },
  say(text) {
    if (!S?.settings.voice || !('speechSynthesis' in window)) return;
    try {
      if (!this.v) this.pickVoice();
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(String(text).replace(/[\[\]«»]/g, '').slice(0, 260));
      u.lang = 'ru-RU'; if (this.v) u.voice = this.v; u.pitch = .1; u.rate = .88; u.volume = 1;
      speechSynthesis.speak(u);
    } catch (e) {}
  },
};
if ('speechSynthesis' in window) speechSynthesis.onvoiceschanged = () => VOICE.pickVoice();
</script>
