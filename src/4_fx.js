<script>
/* =====================================================================
   FX: частицы фона, вспышки, окна Системы, печать текста
   ===================================================================== */
const viewH = () => innerHeight;
const BG = {
  c: null, x: null, ps: [], tint: [79, 195, 255],
  init() {
    this.c = $('#particles'); this.x = this.c.getContext('2d'); this.resize(); addEventListener('resize', () => this.resize());
    for (let i = 0; i < 46; i++) this.ps.push(this.mk(true));
    const loop = () => { this.draw(); requestAnimationFrame(loop); }; loop();
  },
  resize() { const d = Math.min(devicePixelRatio || 1, 2); this.c.width = innerWidth * d; this.c.height = viewH() * d; this.d = d; },
  mk(any) { return { x: Math.random() * this.c.width, y: any ? Math.random() * this.c.height : this.c.height + 10, r: (Math.random() * 1.6 + .4) * this.d, v: (Math.random() * .25 + .06) * this.d, a: Math.random() * .6 + .15, w: Math.random() * 6.28 }; },
  draw() {
    const { x, c } = this; x.clearRect(0, 0, c.width, c.height);
    const [r, g, b] = this.tint;
    for (const p of this.ps) {
      p.y -= p.v; p.w += .01; p.x += Math.sin(p.w) * .15 * this.d;
      if (p.y < -10) Object.assign(p, this.mk(false));
      x.beginPath(); x.arc(p.x, p.y, p.r, 0, 6.283);
      x.fillStyle = `rgba(${r},${g},${b},${p.a})`; x.shadowColor = `rgb(${r},${g},${b})`; x.shadowBlur = 8 * this.d; x.fill();
    }
  },
};

const FX = {
  c: null, x: null, ps: [], running: false,
  init() { this.c = $('#fx'); this.x = this.c.getContext('2d'); this.resize(); addEventListener('resize', () => this.resize()); },
  resize() { this.c.width = innerWidth; this.c.height = viewH(); },
  burst(color = '#ffcf4a', n = 120, cx = innerWidth / 2, cy = viewH() / 2) {
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = Math.random() * 9 + 2; this.ps.push({ x: cx, y: cy, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 2, l: 1, r: Math.random() * 3 + 1, c: color }); }
    this.run();
  },
  run() {
    if (this.running) return; this.running = true;
    const step = () => {
      const x = this.x; x.clearRect(0, 0, this.c.width, this.c.height);
      this.ps = this.ps.filter(p => p.l > 0);
      for (const p of this.ps) {
        p.x += p.vx; p.y += p.vy;
        { p.vy += .12; p.vx *= .985; p.l -= .012; x.globalAlpha = Math.max(0, p.l); x.fillStyle = p.c; x.shadowColor = p.c; x.shadowBlur = 12; x.beginPath(); x.arc(p.x, p.y, p.r, 0, 6.283); x.fill(); x.globalAlpha = 1; x.shadowBlur = 0; }
      }
      if (this.ps.length) requestAnimationFrame(step); else { this.running = false; x.clearRect(0, 0, this.c.width, this.c.height); }
    };
    step();
  },
  flash(color = '#fff') { const f = $('#flash'); f.style.background = color; f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); },
  shake() { const a = $('#app'); a.classList.remove('shake'); void a.offsetWidth; a.classList.add('shake'); },
  big(text, sub = '', cls = 'lvlup', color) {
    const b = $('#bigtext'); b.querySelector('.t').textContent = text; b.querySelector('.t').className = 't ' + cls; b.querySelector('.s').textContent = sub;
    b.querySelector('.t').style.color = color || ''; b.querySelector('.s').style.color = color || '#fff3c0';
    b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
    clearTimeout(this._bt); this._bt = setTimeout(() => b.classList.remove('show'), 2600);
  },
};

/* печать по буквам */
async function typeInto(el, text, speed = 26) {
  el.textContent = ''; el.classList.add('cursor');
  for (let i = 0; i < text.length; i++) {
    el.textContent += text[i];
    if (i % 3 === 0 && text[i] !== ' ') AU.tick?.();
    await sleep(speed);
  }
  el.classList.remove('cursor');
}

/* ---------------- модальные окна Системы ----------------
   sysWin({title, text, html, color, buttons:[{t, cls, fn, keep}], sound})  */
let winQueue = [], winOpen = false;
function sysWin(o) { return new Promise(res => { winQueue.push({ ...o, res }); if (!winOpen) nextWin(); }); }
async function nextWin() {
  const o = winQueue.shift(); if (!o) { winOpen = false; $('#overlay').classList.remove('show'); return; }
  winOpen = true;
  const ov = $('#overlay'); ov.innerHTML = ''; ov.classList.add('show');
  const w = document.createElement('div'); w.className = 'win open-anim ' + (o.color || '');
  w.innerHTML = `<div class="wtitle">${o.title ? esc(o.title) : ''}</div><p class="wtext" style="white-space:pre-line;text-align:${o.align || 'center'}"></p>${o.html || ''}<div class="row wrap mt wbtns" style="justify-content:center"></div>`;
  ov.appendChild(w);
  AU[o.sound || (o.color === 'red' ? 'error' : 'ding')]?.();
  setTimeout(() => AU.whoosh(), 60);
  vibe(30);
  const bw = w.querySelector('.wbtns');
  const btns = o.buttons || [{ t: 'OK' }];
  // окно закрывается только один раз: повторное нажатие (двойной тап) игнорируется
  let closed = false;
  const close = (val) => { if (closed) return; closed = true; o.res(val); w.style.transition = 'transform .25s, opacity .25s'; w.style.transform = 'scaleY(.01)'; w.style.opacity = '0'; setTimeout(nextWin, 230); };
  btns.forEach(b => {
    const e = document.createElement('button'); e.className = 'btn ' + (b.cls || o.color || '') + (btns.length === 1 ? ' full' : ''); e.style.flex = '1'; e.textContent = b.t;
    e.onclick = async () => { if (closed || e.dataset.busy) return; e.dataset.busy = 1; AU.click(); if (b.fn) { const r = await b.fn(w); if (r === false) { delete e.dataset.busy; return; } } if (!b.keep) close(b.v ?? b.t); else delete e.dataset.busy; };
    bw.appendChild(e);
  });
  bw.style.visibility = 'hidden';
  await sleep(450);
  if (o.text) await typeInto(w.querySelector('.wtext'), o.text, o.speed || 22);
  bw.style.visibility = 'visible';
  o.onOpen?.(w, close);
}
function closeAllWins() { winQueue = []; nextWin(); }

/* ---------------- большие события ---------------- */
function fxLevelUp(lv) {
  AU.levelUp(); vibe([80, 60, 80, 60, 300]);
  setTimeout(() => { FX.flash('#fff7d6'); FX.shake(); FX.burst('#ffcf4a', 160); FX.burst('#5ff4ff', 60); FX.big('LEVEL UP!', 'УРОВЕНЬ ' + lv); }, 1150);
}
function fxRankUp(rank) {
  const r = rankObj(rank);
  AU.rankUp(); vibe([100, 50, 100, 50, 500]);
  setTimeout(() => { FX.flash(r.c); FX.shake(); FX.burst(r.c, 220); FX.burst('#ffffff', 60); FX.big(rankName(rank) + '-РАНГ', 'РАНГ ПОВЫШЕН', '', r.c); }, 1150);
}
</script>
