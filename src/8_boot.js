<script>
/* =====================================================================
   ПРОБУЖДЕНИЕ И ЗАПУСК
   ===================================================================== */
async function awakening() {
  const d = document.createElement('div'); d.id = 'awaken'; d.className = 'fs'; d.style.zIndex = 40;
  d.innerHTML = `<div class="t-dim" style="font-size:12px;letter-spacing:.4em;opacity:.5" id="awTap">КОСНИТЕСЬ ЭКРАНА</div>`;
  document.body.appendChild(d);
  BG.ps.forEach(p => p.a *= .3);
  await new Promise(r => d.addEventListener('click', r, { once: true }));
  AU.init(); $('#awTap').remove();
  AU.hum(); await sleep(2600);
  // согласие
  for (;;) {
    const r = await sysWin({ title: '[SYSTEM]', text: 'Вы получили право стать Игроком.\nПринять?', speed: 40, buttons: [{ t: 'Нет', cls: 'ghost', v: 0 }, { t: 'Да', v: 1 }] });
    if (r) break;
    await sysWin({ title: '[SYSTEM]', color: 'red', text: 'Отказ принят к рассмотрению...', buttons: [{ t: '...' }],
      onOpen: async (w, close) => { const b = w.querySelector('.wbtns'); b.style.visibility = 'hidden'; const p = w.querySelector('.wtext');
        for (let n = 3; n > 0; n--) { p.textContent = `Обратный отсчёт: ${n}`; AU.error(); vibe(80); await sleep(900); }
        p.textContent = 'Отказ невозможен.'; p.classList.add('glitch'); AU.siren(1.2); FX.flash('rgba(255,30,50,.5)'); await sleep(1800); close(); } });
  }
  // имя
  let name = '';
  await sysWin({ title: '[Регистрация Игрока]', text: 'Введите имя Игрока.', html: `<input class="field mt" id="awName" maxlength="24" autocomplete="off" placeholder="Имя">`,
    buttons: [{ t: 'Подтвердить', fn: w => { name = w.querySelector('#awName').value.trim(); if (!name) { AU.error(); toast('Введите имя'); return false; } } }],
    onOpen: w => setTimeout(() => w.querySelector('#awName')?.focus(), 50) });
  S.name = name;
  await sysWin({ title: '[SYSTEM]', text: `Регистрация Игрока завершена.\nДобро пожаловать, Игрок ${name}.` });
  // сканирование
  await sysWin({ title: '[SYSTEM]', text: 'Оценка ранга...', html: `<div class="mt"><div class="bar xp"><i id="scanB" style="width:0"></i></div></div><p class="sub center mt mono" id="scanT">СКАНИРОВАНИЕ ФИЗИЧЕСКИХ ДАННЫХ</p>`, buttons: [{ t: '...' }],
    onOpen: async (w, close) => {
      w.querySelector('.wbtns').style.visibility = 'hidden';
      const steps = ['СКАНИРОВАНИЕ ФИЗИЧЕСКИХ ДАННЫХ', 'АНАЛИЗ МАНЫ', 'ОЦЕНКА ПОТЕНЦИАЛА', 'СИНХРОНИЗАЦИЯ'];
      for (let p = 0; p <= 100; p += 2) { $('#scanB').style.width = p + '%'; $('#scanT').textContent = steps[Math.min(3, p / 26 | 0)] + ' ' + p + '%'; if (p % 10 === 0) AU.tick(); await sleep(55); }
      await sleep(400); close();
    } });
  FX.flash('#9aa7b8'); AU.levelUp();
  setTimeout(() => FX.big('E', 'РАНГ ОПРЕДЕЛЁН', '', '#9aa7b8'), 1100);
  await sleep(3300);
  S.awakened = true; S.rank = 'E'; S.created = Date.now(); S.lastDay = dkey(); S.daily = makeDaily(); save();
  await sysWin({ title: '[SYSTEM]', text: 'Ранг Игрока: E.\nВыполняйте ежедневный квест, чтобы стать сильнее.', buttons: [{ t: 'Начать' }] });
  d.style.transition = 'opacity 1s'; d.style.opacity = 0; setTimeout(() => d.remove(), 1000);
  BG.ps.forEach(p => p.a = Math.random() * .6 + .15);
  startApp(true);
}

let started = false;
function startApp(first) {
  started = true;
  $('#app').classList.remove('hidden');
  rollover(); ensureDaily(); save();
  render(true);
  if (first) setTimeout(() => sysWin({ title: '[Ежедневный квест прибыл]', text: 'Подготовка к тому, чтобы стать сильным.\nПерейдите в раздел «Квест».', buttons: [{ t: 'К квесту', fn: () => go('quests') }] }), 600);
  else checkSchedule();
  setInterval(() => { if (S.lastDay !== dkey()) { rollover(); render(); } checkSchedule(); }, 20000);
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && started) { rollover(); checkSchedule(); render(); }
});

/* музыка: кнопка в шапке — выкл → спокойная → тренировка */
$('#btnMusic').onclick = () => {
  AU.init();
  const order = ['off', 'calm', 'battle']; const curM = !S.settings.music ? 'off' : S.settings.musicMode === 'auto' ? (MUSIC.mode || 'calm') : S.settings.musicMode;
  const nx = order[(order.indexOf(curM) + 1) % 3];
  if (nx === 'off') { S.settings.music = false; MUSIC.stop(); toast('Музыка выключена'); }
  else { S.settings.music = true; S.settings.musicMode = nx; MUSIC.start(nx); toast(nx === 'battle' ? '⚔ Музыка: тренировка' : '♪ Музыка: спокойная'); }
  save(); if (cur === 'settings') render();
};
/* первый жест — разблокировать звук */
document.addEventListener('pointerdown', () => { AU.init(); if (S?.settings.music && !MUSIC.mode && started) musicFor(cur === 'quests' ? 'battle' : 'calm'); }, { once: true });

/* ---------- iOS: на весь экран в режиме «с главного экрана» ----------
   В веб-приложении с главного экрана iOS считает высоту окна меньше экрана,
   и всё, что прижато к низу, не доходит до края. Задаём высоту в пикселях. */
function isStandalone() { return navigator.standalone === true || matchMedia('(display-mode: standalone)').matches; }
/* Самая большая высота, которую сообщает iOS: окно, вьюпорт, 100lvh и сам экран */
function measureH() {
  const portrait = innerHeight >= innerWidth;
  const scr = portrait ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height);
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:100vh;height:100lvh;visibility:hidden;pointer-events:none';
  document.body.appendChild(probe); const lvh = probe.getBoundingClientRect().height; probe.remove();
  return { scr, lvh: Math.round(lvh), inner: innerHeight, client: document.documentElement.clientHeight, vv: Math.round(window.visualViewport?.height || 0) };
}
function fitScreen() {
  if (!isStandalone()) return; // обычный Safari — ничего не меняем
  const m = measureH();
  const H = Math.max(m.scr, m.lvh, m.inner, m.client, m.vv);
  APP_H = H;
  const root = document.documentElement, app = $('#app');
  root.classList.add('standalone');
  root.style.setProperty('--appH', H + 'px');
  // html/body по высоте окна и без обрезки: иначе iOS срезает всё ниже своего (заниженного) окна
  root.style.height = document.body.style.height = '100%';
  app.style.height = H + 'px'; app.style.top = '0'; app.style.bottom = 'auto';
  BG.resize(); FX.resize();
}
/* Строка-диагностика для Настроек: что видит iOS */
function screenInfo() {
  const m = measureH(), nb = Math.round($('#nav')?.getBoundingClientRect().bottom || 0);
  return `Экран: ${screen.width}×${screen.height} · окно ${m.inner} · клиент ${m.client} · vv ${m.vv} · lvh ${m.lvh} · H ${APP_H || '—'} · меню до ${nb} · ${isStandalone() ? 'с главного экрана' : 'браузер'}`;
}
addEventListener('resize', fitScreen);
window.visualViewport?.addEventListener('resize', fitScreen);
addEventListener('pageshow', fitScreen);
addEventListener('orientationchange', () => { fitScreen(); setTimeout(fitScreen, 350); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) fitScreen(); });

/* запуск */
load(); BG.init(); FX.init(); fitScreen(); setTimeout(fitScreen, 500);
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
if (S.awakened) startApp(false); else awakening();
updMusicBtn();
</script>
</body>
</html>
