<script>
/* =====================================================================
   ЛОГИКА ИГРЫ
   ===================================================================== */
const PHYS = t => t.kind === 'reps' || t.kind === 'run' || ['str', 'agi', 'vit'].includes(t.stat) && t.kind !== 'pages' && t.kind !== 'study';

function roundStep(v, step) { return Math.max(step, Math.round(v / step) * step); }
function taskTarget(t) {
  if (S.settings.animeMode && t.anime) return t.anime;
  const v = roundStep(t.base * S.diff, t.step || 1);
  return t.anime ? Math.min(v, t.anime) : v;
}
function makeDaily(day = dkey()) {
  return { date: day, tasks: S.tasks.map(t => ({ id: t.id, name: t.name, unit: t.unit, stat: t.stat, skill: t.skill, kind: t.kind, step: t.step || 1, target: taskTarget(t), count: 0 })), done: false, anime: S.settings.animeMode, doneAt: 0 };
}
function ensureDaily() { if (!S.daily || S.daily.date !== dkey()) S.daily = makeDaily(); }
const dailyProgress = () => { const ts = S.daily.tasks; return ts.length ? ts.reduce((a, t) => a + Math.min(1, t.count / t.target), 0) / ts.length : 0; };

/* ---------- опыт, уровни, золото ---------- */
function xpMult() {
  let m = 1 + (TITLES[S.title]?.xp || 0);
  if (isDoubleDay()) m *= 2;
  return m;
}
function gainXP(n, src = '') {
  if (S.penalty.quest) { toast('⚠ Опыт заблокирован: выполните штрафной квест'); return 0; }
  n = Math.round(n * xpMult());
  S.xp += n; const k = dkey(); S.xpLog[k] = (S.xpLog[k] || 0) + n;
  let ups = 0;
  while (S.xp >= xpNeed(S.level)) { S.xp -= xpNeed(S.level); S.level++; S.points += 5; ups++; }
  if (ups) {
    S.hp = maxHp(); S.mp = maxMp(); S.fatigue = 0;
    save(); fxLevelUp(S.level);
    setTimeout(() => {
      sysWin({ title: '[LEVEL UP]', color: 'gold', sound: 'complete', text: `Уровень повышен: ${S.level}.\nПолучено очков характеристик: ${ups * 5}.\nHP, MP и Усталость полностью восстановлены.`, voiceText: 'Уровень повышен.' });
      afterLevel();
    }, 2900);
  }
  save(); refreshTop();
  return n;
}
function gainGold(n) { S.gold += Math.round(n); save(); refreshTop(); }
function afterLevel() {
  checkTitles();
  if (S.level >= 40 && !S.job) {
    S.job = { state: 'offered' }; save();
    sysWin({ title: '[QUEST: Смена класса]', color: 'purple', text: 'Игрок достиг 40 уровня.\nДоступен квест смены класса.\n7 дней испытаний: ежедневный квест + данж фокуса 50 минут каждый день.\nНаграда: новый класс.', buttons: [{ t: 'Позже', cls: 'ghost' }, { t: 'Принять', cls: 'purple', fn: () => startJob() }] });
  }
  if (S.cls === 'Некромант' && S.level >= 80 && shadowCount() >= 5) {
    S.cls = 'Монарх теней'; unlockTitle('monarch'); save();
    sysWin({ title: '[SYSTEM]', color: 'purple', text: 'Класс изменён.\nКласс: Монарх теней.' });
  }
}
function damage(n, why) {
  S.hp = Math.max(0, S.hp - Math.round(n));
  if (S.hp <= 0) {
    const lost = Math.round(S.gold * .2); S.gold -= lost; S.xp = 0; S.hp = Math.round(maxHp() * .5);
    sysWin({ title: '[ВНИМАНИЕ]', color: 'red', sound: 'error', text: `HP упало до нуля.\nОпыт текущего уровня потерян. Потеряно золота: ${lost}.\nHP частично восстановлено.` });
  }
  save();
}

/* ---------- навыки ---------- */
function skillGain(name, amt) {
  if (!name) return;
  let sk = S.skills[name], isNew = false;
  if (!sk) { sk = S.skills[name] = { lv: 1, xp: 0 }; isNew = true; }
  sk.xp += amt;
  let up = false; while (sk.xp >= sk.lv * 40) { sk.xp -= sk.lv * 40; sk.lv++; up = true; }
  save();
  if (isNew) { newSkills.push(name); clearTimeout(newSkillT); newSkillT = setTimeout(() => { const l = newSkills.splice(0); sysWin({ title: '[Получен новый навык]', text: l.map(n => `«${n} Lv.1»`).join('\n'), sound: 'ding' }); }, 700); }
  else if (up) toast(`Навык «${name}» → Lv.${sk.lv}`);
}
let newSkills = [], newSkillT = null;

/* ---------- титулы ---------- */
function unlockTitle(id) {
  if (S.titles.includes(id)) return;
  S.titles.push(id); save();
  sysWin({ title: '[Получен титул]', color: 'gold', sound: 'complete', text: `«${TITLES[id].n}»\nЭффект: ${TITLES[id].b}.`, buttons: [{ t: 'Позже', cls: 'ghost' }, { t: 'Экипировать', cls: 'gold', fn: () => { S.title = id; save(); render(); } }] });
}
function checkTitles() {
  if (S.streak >= 7) unlockTitle('nogiveup');
  if (S.streak >= 30) unlockTitle('awakened');
  if (S.pagesTotal >= 1000) unlockTitle('bookworm');
  if (S.gatesCleared >= 5) unlockTitle('gatebreaker');
  if (S.dungeonCount >= 20) unlockTitle('bosskiller');
  if (S.redCleared >= 1) unlockTitle('redwalker');
}

/* ---------- скрытые квесты ---------- */
const HIDDEN = {
  night: { n: 'Ночной охотник', d: 'Зайти в Систему между 00:00 и 04:00', r: () => { S.inv.box++; return '+1 Случайный бокс'; } },
  early: { n: 'Ранняя пташка', d: 'Выполнить ежедневный квест до 7:00', r: () => { unlockTitle('early'); S.points += 2; return '+2 очка, титул «Ранняя пташка»'; } },
  curious: { n: 'Любопытство', d: 'Нажать на своё имя 7 раз', r: () => { S.gold += 100; return '+100 золота'; } },
  triple: { n: 'Марафон подземелий', d: '3 данжа за день', r: () => { S.inv.key += 2; S.points += 1; return '+2 Ключа, +1 очко'; } },
  overkill: { n: 'Сверх нормы', d: 'Сделать задание ×2 от нормы', r: () => { S.points += 2; return '+2 очка'; } },
  reader: { n: 'Последняя страница', d: 'Дочитать книгу', r: () => { S.stats.int += 1; return 'ИНТЕЛЛЕКТ +1'; } },
  red: { n: 'Сквозь красное', d: 'Выжить в Красных вратах', r: () => { S.inv.potion++; return '+1 Зелье восстановления'; } },
  survivor: { n: 'Выживший', d: 'Выполнить штрафной квест', r: () => { unlockTitle('survivor'); return 'Титул «Выживший»'; } },
};
function hidden(id) {
  if (S.hidden.includes(id)) return; S.hidden.push(id);
  const reward = HIDDEN[id].r(); save();
  sysWin({ title: '[Скрытый квест выполнен]', color: 'purple', text: `«${HIDDEN[id].n}»\nНаграда: ${reward}.` });
}

/* ---------- ежедневный квест ---------- */
function addTask(id, delta) {
  ensureDaily();
  const t = S.daily.tasks.find(x => x.id === id); if (!t) return;
  if (delta > 0 && PHYS(t) && S.fatigue >= 100) {
    AU.error(); sysWin({ title: '[ВНИМАНИЕ]', color: 'red', text: 'Усталость: 100.\nТребуется отдых. Восстановитесь, прежде чем продолжать физические задания.' }); return;
  }
  const before = t.count;
  t.count = Math.max(0, +(t.count + delta).toFixed(2));
  const gained = Math.max(0, Math.min(t.count, t.target) - Math.min(before, t.target));
  if (delta > 0) {
    AU.click(); vibe(12);
    if (PHYS(t)) S.fatigue = clamp(S.fatigue + (delta / t.target) * 14, 0, 100);
    if (t.kind === 'study') S.mp = clamp(S.mp + 2, 0, maxMp());
    skillGain(t.skill, Math.max(1, Math.round(delta / (t.step || 1))));
    if (gained > 0) gainXP(Math.round(gained / t.target * 15));
    if (before < t.target && t.count >= t.target) { AU.complete(); toast(`✔ ${t.name}: выполнено`); }
    if (t.count >= t.target * 2) hidden('overkill');
  }
  save();
  if (!S.daily.done && S.daily.tasks.every(x => x.count >= x.target)) completeDaily();
  render();
}
function completeDaily() {
  const d = S.daily; d.done = true; d.doneAt = Date.now();
  const y = addDays(dkey(), -1);
  S.streak = (S.history[y]?.ok || S.history[y]?.rest) ? S.streak + 1 : 1;
  S.best = Math.max(S.best, S.streak);
  S.history[dkey()] = { ok: true, anime: d.anime };
  if (d.anime) S.animeDays++;
  S.hp = maxHp(); S.mp = maxMp(); S.fatigue = 0;
  S.points += 3; S.inv.box++; S.inv.key++;
  const g = 60 + S.level * 5; S.gold += g;
  if (S.job?.state === 'active') S.job.days[dkey()] = { ...(S.job.days[dkey()] || {}), daily: true };
  save();
  FX.burst('#5ff4ff', 80); FX.flash('rgba(79,195,255,.6)');
  sysWin({ title: '[QUEST COMPLETE]', sound: 'complete', text: `Ежедневный квест выполнен.\nНаграды:\n• Полное восстановление\n• +3 очка характеристик\n• Случайный бокс ×1\n• Ключ от данжа ×1\n• Золото +${g}`, voiceText: 'Квест выполнен. Награды получены.',
    buttons: [{ t: 'OK' }, { t: 'Открыть бокс', cls: 'gold', fn: () => { setTimeout(openBox, 300); } }] });
  gainXP(40 + S.level * 2);
  if (new Date().getHours() < 7) hidden('early');
  checkTitles(); checkJob();
}

/* ---------- бокс ---------- */
function openBox() {
  if (S.inv.box <= 0) return toast('Нет боксов');
  S.inv.box--;
  const roll = Math.random(); let txt;
  if (roll < .3) { const g = rnd(50, 200); S.gold += g; txt = `Золото +${g}`; }
  else if (roll < .5) { S.inv.key++; txt = 'Ключ от данжа ×1'; }
  else if (roll < .62) { S.inv.potion++; txt = 'Зелье восстановления ×1'; }
  else if (roll < .8) { S.points += 1; txt = 'Очко характеристик +1'; }
  else if (roll < .95) { const x = rnd(40, 120); save(); gainXP(x); txt = `Опыт +${x}`; }
  else { S.points += 3; S.gold += 300; txt = 'РЕДКАЯ НАГРАДА: +3 очка, +300 золота'; }
  save(); FX.burst('#ffcf4a', 70);
  sysWin({ title: '[Случайный бокс]', color: 'gold', sound: 'complete', text: `Получено: ${txt}` });
  render();
}
function usePotion() {
  if (S.inv.potion <= 0) return;
  const k = dkey();
  if (S.protect[k]) return toast('Зелье уже действует сегодня');
  S.inv.potion--; S.protect[k] = true; S.hp = maxHp(); S.fatigue = 0; save();
  sysWin({ title: '[Зелье восстановления]', text: 'Зелье использовано.\nСегодня — день отдыха. Наказание за невыполнение ежедневного квеста не применяется. Серия сохраняется.' });
  render();
}

/* ---------- смена дня / наказание ---------- */
function rollover() {
  const today = dkey();
  if (S.lastDay === today) return;
  let missed = [];
  for (let d = S.lastDay; d < today; d = addDays(d, 1)) {
    if (S.history[d]?.ok) continue;
    if (S.protect[d]) { S.history[d] = { rest: true }; continue; }
    if (d < dkey(new Date(S.created))) continue;
    S.history[d] = { fail: true }; missed.push(d);
  }
  // сложность растёт каждую неделю
  const wk = weekKey();
  if (wk !== S.diffWeek) {
    const weeks = Math.max(1, Math.round(daysBetween(S.diffWeek, wk) / 7));
    for (let i = 0; i < Math.min(weeks, 4); i++) S.diff = Math.min(3.4, +(S.diff * (1 + rnd(5, 10) / 100)).toFixed(3));
    S.diffWeek = wk;
    if (!S.animeUnlocked && (S.diff >= 2 || S.level >= 25)) unlockAnime();
  }
  // привычки
  S.habits.forEach(h => {
    if (!h.lastDone) return;
    const gap = daysBetween(h.lastDone, today) - 1;
    if (gap <= 0) return;
    if (h.shadow) {
      h.hp = (h.hp ?? 100) - 34 * gap;
      if (h.hp <= 0) { h.shadow = false; h.streak = 0; h.hp = 100; setTimeout(() => sysWin({ title: '[SYSTEM]', color: 'purple', text: `Тень «${h.sname}» рассеялась.\nПривычка «${h.name}» заброшена.` }), 800); }
      else setTimeout(() => toast(`Тень «${h.sname}» слабеет (${h.hp}%)`), 1200);
    } else h.streak = 0;
  });
  if (S.job?.state === 'active') checkJob(true);
  S.lastDay = today; S.daily = makeDaily(today);
  if (missed.length) {
    S.streak = 0;
    damage(maxHp() * .35 * Math.min(missed.length, 2), 'missed');
    S.penalty.zoneUntil = Date.now() + 4 * 3600e3;
    S.penalty.quest = { items: [
      { t: `Штрафной: ${Math.round(50 * S.diff)} приседаний`, done: false },
      { t: `Штрафной: ${Math.round(30 * S.diff)} отжиманий`, done: false },
      { t: `Штрафной: ${(2 * S.diff).toFixed(1)} км бега или 30 мин ходьбы`, done: false },
    ], from: missed[missed.length - 1] };
    save();
    setTimeout(showPenaltyZone, 600);
  }
  save();
}
function unlockAnime() {
  S.animeUnlocked = true; save();
  sysWin({ title: '[SYSTEM]', color: 'gold', text: 'Открыт «Режим аниме».\n100 отжиманий, 100 приседаний, 100 скручиваний, 10 км бега.\nВключается в разделе Квесты.' });
}
function showPenaltyZone() {
  if (document.getElementById('penalty')) return;
  const d = document.createElement('div'); d.id = 'penalty'; d.className = 'fs';
  d.innerHTML = `<div class="win red open-anim" style="width:100%;max-width:420px">
    <div class="wtitle">[ВНИМАНИЕ]</div>
    <p class="pt center" style="white-space:pre-line"></p>
    <div class="timerBig t-red" id="penTimer">04:00:00</div>
    <p class="sub center">Штрафной квест добавлен. Пока он не выполнен, опыт не начисляется.</p>
    <button class="btn red full mt" id="penClose">Принять</button></div>`;
  document.body.appendChild(d);
  BG.tint = [255, 59, 78];
  vibe([400, 200, 400, 200, 400]); AU.siren(5);
  typeInto(d.querySelector('.pt'), 'Ежедневный квест не выполнен.\nВы перемещены в Зону наказания.\nДлительность: 4 часа.', 35);
  VOICE.say('Внимание. Вы перемещены в зону наказания. Длительность: четыре часа.');
  const iv = setInterval(() => { const el = $('#penTimer'); if (!el) return clearInterval(iv); el.textContent = fmtTime(S.penalty.zoneUntil - Date.now()); }, 500);
  d.querySelector('#penClose').onclick = () => { AU.click(); d.remove(); clearInterval(iv); BG.tint = [79, 195, 255]; go('quests'); };
}
function penaltyItem(i) {
  const q = S.penalty.quest; if (!q) return;
  q.items[i].done = !q.items[i].done; AU.click();
  if (q.items.every(x => x.done)) {
    S.penalty.quest = null; save();
    sysWin({ title: '[SYSTEM]', text: 'Штрафной квест выполнен.\nНачисление опыта восстановлено.' });
    hidden('survivor');
  }
  save(); render();
}

/* ---------- характеристики ---------- */
function addStat(k) {
  if (S.points <= 0) return;
  S.points--; S.stats[k]++;
  if (k === 'vit') S.hp = Math.min(maxHp(), S.hp + 10);
  if (k === 'int' || k === 'sen') S.mp = Math.min(maxMp(), S.mp + 3);
  AU.click(); vibe(10); save(); render();
}
function rest() {
  const last = S.lastRest || 0;
  if (Date.now() - last < 90 * 60e3) return toast('Отдых доступен раз в 1.5 часа');
  S.lastRest = Date.now(); S.fatigue = Math.max(0, S.fatigue - 40); S.hp = Math.min(maxHp(), S.hp + 15); save();
  sysWin({ title: '[Отдых]', text: 'Восстановление выполнено.\nУсталость −40, HP +15.' }); render();
}
function logSleep(h) {
  h = +h; if (!(h > 0)) return;
  const k = dkey(); S.sleepLog = S.sleepLog || {};
  if (S.sleepLog[k]) return toast('Сон за сегодня уже записан');
  S.sleepLog[k] = h;
  if (h < 6) { damage(maxHp() * .15); sysWin({ title: '[ВНИМАНИЕ]', color: 'red', text: `Сон: ${h} ч.\nНедостаток сна. HP −15%.` }); }
  else { S.hp = Math.min(maxHp(), S.hp + (h >= 7 ? 40 : 15)); S.fatigue = Math.max(0, S.fatigue - (h >= 7 ? 50 : 20)); skillGain('Восстановление', 2); toast(`Сон ${h} ч записан. HP восстановлено`); }
  save(); render();
}
function addWater() {
  const k = dkey(); S.water = S.water || {}; S.water[k] = (S.water[k] || 0) + 1;
  if (S.water[k] <= 8) S.hp = Math.min(maxHp(), S.hp + 3);
  if (S.water[k] === 8) { skillGain('Гидратация', 3); toast('💧 Норма воды выполнена'); }
  AU.click(); save(); render();
}

/* ---------- переоценка ранга ---------- */
function nextRank() { const i = RANKS.findIndex(r => r.id === S.rank); return RANKS[i + 1] || null; }
function startReassess() {
  const n = nextRank(); if (!n) return;
  if (S.level < n.lv) return sysWin({ title: '[Переоценка ранга]', text: `Недостаточный уровень.\nТребуется уровень ${n.lv}.` });
  S.reassess = { rank: n.id, items: RANK_TRIALS[n.id].map(t => ({ t, done: false })), until: Date.now() + 7 * 864e5 }; save();
  sysWin({ title: '[Переоценка ранга]', text: `Испытание на ${rankName(n.id)}-ранг начато.\nСрок: 7 дней.\n\n` + RANK_TRIALS[n.id].map(x => '• ' + x).join('\n'), align: 'left' });
  render();
}
async function reassessCheck(i) {
  const r = S.reassess; if (!r) return;
  r.items[i].done = !r.items[i].done; AU.click(); save();
  if (r.items.every(x => x.done)) {
    S.reassess = null; S.rank = r.rank; S.points += 5; S.inv.box += 2; save();
    await sysWin({ title: '[Переоценка ранга]', text: 'Оценка ранга...\nАнализ данных Игрока...', voice: false, buttons: [{ t: 'Продолжить' }] });
    fxRankUp(r.rank);
    setTimeout(() => sysWin({ title: '[Ранг повышен]', color: 'gold', text: `Новый ранг: ${rankName(r.rank)}.\nНаграды: +5 очков, Случайный бокс ×2.` }), 2800);
  }
  render();
}

/* ---------- класс ---------- */
function startJob() { S.job = { state: 'active', start: dkey(), days: {} }; save(); toast('Квест смены класса начат'); render(); }
function checkJob(atRollover) {
  const j = S.job; if (!j || j.state !== 'active') return;
  const y = addDays(dkey(), -1);
  if (atRollover && y >= j.start) {
    const dd = j.days[y] || {};
    if (!(dd.daily && dd.focus)) { j.state = 'failed'; save(); setTimeout(() => sysWin({ title: '[Квест смены класса]', color: 'red', text: 'Испытание провалено.\nКвест можно начать заново на экране Статус.' }), 1000); return; }
  }
  let ok = 0; for (let i = 0; i < 7; i++) { const d = addDays(j.start, i); if (j.days[d]?.daily && j.days[d]?.focus) ok++; }
  if (ok >= 7) {
    j.state = 'done'; S.cls = 'Некромант'; unlockTitle('necro'); save();
    fxRankUp('B');
    setTimeout(() => sysWin({ title: '[Смена класса завершена]', color: 'purple', text: 'Класс изменён.\nКласс: Некромант.\nВы получили власть над тенями.' }), 2800);
  }
}

/* ---------- привычки → тени ---------- */
function shadowRank(st) { let r = null; SHADOW_RANKS.forEach(x => { if (st >= x.d) r = x.n; }); return r; }
async function doHabit(id) {
  const h = S.habits.find(x => x.id === id); if (!h) return;
  const k = dkey(); if (h.lastDone === k) return toast('Уже отмечено сегодня');
  const y = addDays(k, -1);
  h.streak = (h.lastDone === y || h.shadow) ? h.streak + 1 : 1; h.lastDone = k; h.best = Math.max(h.best || 0, h.streak);
  h.days = h.days || {}; h.days[k] = 1;
  if (h.shadow) h.hp = Math.min(100, (h.hp ?? 100) + 15);
  AU.complete(); vibe(15);
  skillGain(h.skill || h.name, 2); gainXP(8);
  if (STATS[h.stat] && h.streak % 10 === 0) { S.stats[h.stat]++; toast(`${STATS[h.stat].n} +1 за серию ${h.streak}`); }
  const prevRank = h.rankN;
  h.rankN = shadowRank(h.streak);
  save();
  if (h.streak >= 30 && !h.shadow) {
    const ans = await sysWin({ title: '[SYSTEM]', color: 'purple', text: `Привычка «${h.name}» удерживается 30 дней.\nМожно извлечь тень.\nДайте тени имя.`, html: `<input class="field mt" id="shName" maxlength="20" placeholder="Имя тени">`,
      buttons: [{ t: 'ARISE', cls: 'purple', fn: w => { const v = w.querySelector('#shName').value.trim(); if (!v) { toast('Введите имя'); return false; } h.sname = v; } }] });
    h.shadow = true; h.hp = 100; h.rankN = shadowRank(h.streak); save();
    await fxArise(h.sname);
    sysWin({ title: '[Извлечение тени]', color: 'purple', text: `Тень «${h.sname}» присоединилась к армии.\nРанг: ${h.rankN}.` });
    afterLevel();
  } else if (h.shadow && prevRank !== h.rankN) {
    sysWin({ title: '[SYSTEM]', color: 'purple', text: `Тень «${h.sname}» повышена.\nРанг: ${h.rankN}.` });
  }
  render();
}

/* ---------- срочные квесты и красные врата ---------- */
function maybeUrgent() {
  const k = dkey(), h = new Date().getHours();
  if (S.urgentDay === k || S.urgent || h < 9 || h >= 21) return;
  S.urgentDay = k; save();
  if (Math.random() > .45) return;
  setTimeout(() => {
    const [n, m, st] = pick(URGENT);
    S.urgent = { n: `${n} за ${m} мин`, until: Date.now() + m * 60e3, stat: st }; save();
    AU.siren(1.5); vibe([200, 100, 200]);
    sysWin({ title: '[Срочный квест]', color: 'red', text: `${S.urgent.n}.\nНаграда: опыт и золото.\nОтказ невозможен.`, buttons: [{ t: 'Начать', cls: 'red', fn: () => { go('quests'); } }] });
    render();
  }, rnd(8, 60) * 1000);
}
function urgentDone() {
  const u = S.urgent; if (!u) return;
  S.urgent = null;
  if (Date.now() <= u.until) {
    S.gold += 40; if (STATS[u.stat]) skillGain('Реакция', 3); save(); gainXP(30);
    sysWin({ title: '[Срочный квест выполнен]', sound: 'complete', text: 'Награда: опыт +30, золото +40.' });
  } else {
    damage(maxHp() * .1);
    sysWin({ title: '[Срочный квест провален]', color: 'red', text: 'Время вышло. HP −10%.' });
  }
  save(); render();
}
function maybeRedGate() {
  const k = dkey();
  if (S.redGate || S.redDay === k) return;
  S.redDay = k; save();
  if (Math.random() > .14) return;
  const [n, m] = pick(RED_GATES);
  S.redGate = { n, mins: m, state: 'appeared', appeared: Date.now() }; save();
  setTimeout(() => {
    FX.flash('rgba(255,30,50,.5)'); AU.siren(2);
    sysWin({ title: '[GATE]', color: 'red', text: `Обнаружены Красные врата.\nИспытание: ${n}.\nВремя: ${m} мин.\nПосле входа выйти нельзя.\nНаграда: большая.`, buttons: [{ t: 'Позже', cls: 'ghost' }, { t: 'Войти', cls: 'red', fn: () => enterRed() }] });
  }, 2500);
}
function enterRed() {
  const r = S.redGate; if (!r) return;
  r.state = 'inside'; r.until = Date.now() + r.mins * 60e3; save(); showRedLock();
}
function showRedLock() {
  const r = S.redGate; if (!r || r.state !== 'inside' || $('#redlock')) return;
  const d = document.createElement('div'); d.id = 'redlock'; d.className = 'fs'; d.style.background = 'radial-gradient(circle at 50% 30%,rgba(120,0,15,.85),rgba(10,0,2,.98))';
  d.innerHTML = `<div class="win red open-anim" style="width:100%;max-width:420px"><div class="wtitle">[КРАСНЫЕ ВРАТА]</div>
    <p class="center">${esc(r.n)}</p><div class="timerBig t-red" id="redT"></div>
    <p class="sub center">Врата закрыты. Выйти нельзя, пока испытание не пройдено или время не истечёт.</p>
    <button class="btn red full mt" id="redOk">Испытание пройдено</button></div>`;
  document.body.appendChild(d); BG.tint = [255, 59, 78]; musicFor('battle');
  const iv = setInterval(() => {
    const left = r.until - Date.now(); const el = $('#redT'); if (el) el.textContent = fmtTime(left);
    if (left <= 0) { clearInterval(iv); finishRed(false); }
  }, 500);
  d.querySelector('#redOk').onclick = () => { clearInterval(iv); finishRed(true); };
}
function finishRed(ok) {
  $('#redlock')?.remove(); BG.tint = [79, 195, 255];
  const r = S.redGate; S.redGate = null;
  if (ok) {
    S.redCleared++; S.gold += 500; S.inv.box += 2; S.points += 3; save(); gainXP(400);
    FX.burst('#ff3b4e', 150); FX.burst('#ffcf4a', 80);
    sysWin({ title: '[Красные врата закрыты]', color: 'gold', sound: 'boss', text: 'Босс повержен.\nНаграды: опыт +400, золото +500, +3 очка, Случайный бокс ×2.' });
    hidden('red'); checkTitles();
  } else {
    damage(maxHp() * .5);
    sysWin({ title: '[Рейд провален]', color: 'red', text: 'Время в Красных вратах истекло.\nHP −50%.' });
  }
  musicFor(null); save(); render();
}

/* ---------- уведомления ---------- */
let swReg = null;
function notify(title, body) {
  if (!S.settings.notif || !('Notification' in window) || Notification.permission !== 'granted') return;
  try { if (swReg) swReg.showNotification(title, { body, icon: 'icon-192.png', badge: 'icon-192.png', vibrate: [200, 100, 200], tag: 'system' }); else new Notification(title, { body }); } catch (e) {}
}
function hm(s) { const [h, m] = s.split(':').map(Number); const d = new Date(); d.setHours(h, m, 0, 0); return d.getTime(); }
function checkSchedule(onOpen) {
  ensureDaily();
  const k = dkey(), now = Date.now(), T = S.settings.times;
  const slots = [
    ['morning', T.morning, '[SYSTEM] Ежедневный квест прибыл', 'Подготовка к тому, чтобы стать сильным.'],
    ['warn1', T.warn1, '[SYSTEM] Осталось 3 часа', 'Ежедневный квест не выполнен.'],
    ['warn2', T.warn2, '[SYSTEM] ВНИМАНИЕ', 'Невыполнение ежедневного квеста повлечёт за собой наказание.'],
  ];
  let show = null;
  for (const [id, t, ti, b] of slots) {
    if (now < hm(t) || S.notified[k + id]) continue;
    S.notified[k + id] = 1;
    if (id !== 'morning' && S.daily.done) continue;
    show = [id, ti, b];
    if (!onOpen) notify(ti, b);
  }
  if (show) {
    save();
    const [id, ti, b] = show;
    sysWin({ title: ti.replace('[SYSTEM] ', '[') + (ti.includes('[SYSTEM] ') ? ']' : ''), color: id === 'morning' ? '' : 'red', text: b, buttons: [{ t: 'К квесту', fn: () => go('quests') }] });
  }
  // чистка старых меток
  if (Object.keys(S.notified).length > 60) S.notified = {};
}
</script>
