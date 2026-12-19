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
  for (let i = 0; ; i++) {
    const r = await sysWin({ title: '[SYSTEM]', text: 'Вы получили право стать Игроком.\nПринять?', speed: 40, buttons: [{ t: 'Нет', cls: 'ghost', v: 0 }, { t: 'Да', v: 1 }] });
    if (r) break;
    await sysWin({ title: '[SYSTEM]', color: 'red', text: 'Отказ принят к рассмотрению...', voice: false, buttons: [{ t: '...' }],
      onOpen: async (w, close) => { const b = w.querySelector('.wbtns'); b.style.visibility = 'hidden'; const p = w.querySelector('.wtext');
        for (let n = 3; n > 0; n--) { p.textContent = `Обратный отсчёт: ${n}`; AU.error(); vibe(80); await sleep(900); }
        p.textContent = 'Отказ невозможен.'; p.classList.add('glitch'); AU.siren(1.2); VOICE.say('Отказ невозможен.'); FX.flash('rgba(255,30,50,.5)'); await sleep(1800); close(); } });
  }
  // имя
  let name = '';
  await sysWin({ title: '[Регистрация Игрока]', text: 'Введите имя Игрока.', html: `<input class="field mt" id="awName" maxlength="24" autocomplete="off" placeholder="Имя">`,
    buttons: [{ t: 'Подтвердить', fn: w => { name = w.querySelector('#awName').value.trim(); if (!name) { AU.error(); toast('Введите имя'); return false; } } }],
    onOpen: w => setTimeout(() => w.querySelector('#awName')?.focus(), 50) });
  S.name = name;
  await sysWin({ title: '[SYSTEM]', text: `Регистрация Игрока завершена.\nДобро пожаловать, Игрок ${name}.`, voiceText: 'Регистрация Игрока завершена. Добро пожаловать, Игрок.' });
  // сканирование
  await sysWin({ title: '[SYSTEM]', text: 'Оценка ранга...', voice: false, html: `<div class="mt">${'<div class="bar xp"><i id="scanB" style="width:0"></i></div>'}</div><p class="sub center mt mono" id="scanT">СКАНИРОВАНИЕ ФИЗИЧЕСКИХ ДАННЫХ</p>`, buttons: [{ t: '...' }],
    onOpen: async (w, close) => {
      w.querySelector('.wbtns').style.visibility = 'hidden'; VOICE.say('Оценка ранга.');
      const steps = ['СКАНИРОВАНИЕ ФИЗИЧЕСКИХ ДАННЫХ', 'АНАЛИЗ МАНЫ', 'ОЦЕНКА ПОТЕНЦИАЛА', 'СИНХРОНИЗАЦИЯ'];
      for (let p = 0; p <= 100; p += 2) { $('#scanB').style.width = p + '%'; $('#scanT').textContent = steps[Math.min(3, p / 26 | 0)] + ' ' + p + '%'; if (p % 10 === 0) AU.tick(); await sleep(55); }
      await sleep(400); close();
    } });
  FX.flash('#9aa7b8'); AU.levelUp();
  setTimeout(() => FX.big('E', 'РАНГ ОПРЕДЕЛЁН', '', '#9aa7b8'), 1100);
  await sleep(3300);
  S.awakened = true; S.rank = 'E'; S.created = Date.now(); S.lastDay = dkey(); S.daily = makeDaily(); save();
  await sysWin({ title: '[SYSTEM]', text: `Ранг Игрока: E.\nНачинается обучение.\nВыполняйте ежедневный квест, чтобы стать сильнее.`, buttons: [{ t: 'Начать' }] });
  d.style.transition = 'opacity 1s'; d.style.opacity = 0; setTimeout(() => d.remove(), 1000);
  BG.ps.forEach(p => p.a = Math.random() * .6 + .15);
  startApp(true);
}

let started = false;
function startApp(first) {
  started = true;
  $('#app').classList.remove('hidden');
  passiveTick(); rollover(); ensureDaily();
  // рейд, прерванный закрытием приложения
  if (S.focusRun) { if (Date.now() >= S.focusRun.end && !S.focusRun.hiddenAt) finishFocus(true); else finishFocus(false, 'Связь с данжем потеряна.\nРейд провален.'); }
  render(true);
  if (S.redGate?.state === 'inside') { if (Date.now() < S.redGate.until) showRedLock(); else finishRed(false); }
  if (S.redGate?.state === 'appeared' && Date.now() - S.redGate.appeared > 3 * 3600e3) { S.redGate = null; save(); }
  if (S.penalty.quest && S.penalty.zoneUntil > Date.now()) setTimeout(showPenaltyZone, 400);
  if (S.urgent && Date.now() > S.urgent.until) urgentDone();
  const h = new Date().getHours();
  if (h < 4 && !first) hidden('night');
  if (isDoubleDay() && S.doubleNotified !== dkey()) { S.doubleNotified = dkey(); save(); setTimeout(() => { BG.tint = [179, 107, 255]; sysWin({ title: '[Секретное событие]', color: 'purple', text: 'Обнаружен Двойной данж.\nВесь полученный сегодня опыт удваивается.' }); }, 900); }
  else if (isDoubleDay()) BG.tint = [179, 107, 255];
  if (!first) { checkSchedule(true); maybeRedGate(); maybeUrgent(); }
  else setTimeout(() => sysWin({ title: '[Ежедневный квест прибыл]', text: 'Подготовка к тому, чтобы стать сильным.\nПерейдите в раздел «Квесты».', buttons: [{ t: 'К квесту', fn: () => go('quests') }] }), 600);
  setInterval(loopTick, 20000);
}
function passiveTick() {
  const now = Date.now(), hrs = (now - (S.lastTick || now)) / 3600e3;
  if (hrs > 0) { S.fatigue = Math.max(0, S.fatigue - hrs * 5); S.mp = Math.min(maxMp(), S.mp + hrs * 4); S.hp = Math.min(maxHp(), S.hp + hrs * 1.5); }
  S.lastTick = now; save();
}
function loopTick() {
  passiveTick();
  if (S.lastDay !== dkey()) { rollover(); render(); }
  checkSchedule(false);
  if (S.urgent && Date.now() > S.urgent.until + 1000 && cur !== 'quests') urgentDone();
  if (cur === 'status') { refreshTop(); }
}

/* музыка: кнопка в шапке */
$('#btnMusic').onclick = () => {
  AU.init();
  const order = ['off', 'calm', 'battle']; const curM = !S.settings.music ? 'off' : S.settings.musicMode === 'auto' ? (MUSIC.mode || 'calm') : S.settings.musicMode;
  const nx = order[(order.indexOf(curM) + 1) % 3];
  if (nx === 'off') { S.settings.music = false; MUSIC.stop(); toast('Музыка выключена'); }
  else { S.settings.music = true; S.settings.musicMode = nx; MUSIC.start(nx); toast(nx === 'battle' ? '⚔ Музыка: тренировка' : '♪ Музыка: учёба'); }
  save();
};
/* первый жест — разблокировать звук */
document.addEventListener('pointerdown', () => { AU.init(); if (S?.settings.music && !MUSIC.mode && started) musicFor(null); }, { once: true });

/* запуск */
load(); BG.init(); FX.init();
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').then(r => swReg = r).catch(() => {});
if (S.awakened) startApp(false); else awakening();
updMusicBtn();
</script>
</body>
</html>
