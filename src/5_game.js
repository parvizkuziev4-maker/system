<script>
/* =====================================================================
   ЛОГИКА: ежедневный квест, опыт, уровни, ранги, наказание
   ===================================================================== */
function roundStep(v, step) { return Math.max(step, Math.round(v / step) * step); }
/* Норма задания при данном числе вложенных очков (n) */
function normFor(t, n) {
  if (isNamaz(t)) return NAMAZ_N;
  return roundStep(t.base * (1 + PT_NORM * n), t.step || 1);
}
function taskTarget(t, iv) {
  if (isNamaz(t)) return NAMAZ_N;
  if (S.settings.animeMode && t.anime) return t.anime;
  return normFor(t, iv[t.stat] || 0);
}
const xpMul = (t, iv) => isNamaz(t) ? 1 : 1 + PT_XP * (iv[t.stat] || 0);
/* Очки фиксируются на весь день: вложенные сегодня начинают действовать завтра */
function makeDaily(day = dkey()) {
  const iv = (S.daily && S.daily.date === day && S.daily.inv) || invAll();
  return { date: day, inv: iv, tasks: S.tasks.map(t => ({ id: t.id, name: t.name, unit: t.unit, stat: t.stat, kind: t.kind, step: t.step || 1, target: taskTarget(t, iv), count: 0, paid: 0, xm: xpMul(t, iv), bonus: false })), done: false, anime: S.settings.animeMode, doneAt: 0 };
}
function ensureDaily() { if (!S.daily || S.daily.date !== dkey()) S.daily = makeDaily(); else if (!S.daily.inv) S.daily.inv = invAll(); }
const dailyProgress = () => { const ts = S.daily.tasks; return ts.length ? ts.reduce((a, t) => a + Math.min(1, t.count / t.target), 0) / ts.length : 0; };
const TASK_XP = 15;
const questBonus = () => 40 + S.level * 2;

/* ---------- опыт и уровни ---------- */
function gainXP(n) {
  n = Math.round(n); if (n <= 0) return 0;
  S.xp += n; const k = dkey(); S.xpLog[k] = (S.xpLog[k] || 0) + n;
  let ups = 0;
  while (S.xp >= xpNeed(S.level)) { S.xp -= xpNeed(S.level); S.level++; S.points += 1; ups++; }
  save(); refreshTop();
  if (ups) {
    fxLevelUp(S.level);
    setTimeout(() => {
      sysWin({ title: '[LEVEL UP]', color: 'gold', sound: 'complete', text: `Уровень повышен: ${S.level}.\nПолучено очков характеристик: ${ups}.` }).then(checkRank);
      render();
    }, 2900);
  }
  return n;
}
/* Ранг растёт сам по уровню */
function checkRank() {
  if (!S.animeUnlocked && S.level >= 25) unlockAnime();
  const r = rankForLevel(S.level);
  if (RANKS.indexOf(r) <= RANKS.findIndex(x => x.id === S.rank)) return;
  S.rank = r.id; save();
  fxRankUp(r.id);
  setTimeout(() => { sysWin({ title: '[Ранг повышен]', color: 'gold', sound: 'complete', text: `Новый ранг Игрока: ${rankName(r.id)}.` }); render(); }, 2800);
}

/* ---------- ежедневный квест ---------- */
function addTask(id, delta) {
  ensureDaily();
  const t = S.daily.tasks.find(x => x.id === id); if (!t) return;
  const before = t.count;
  t.count = Math.max(0, +(t.count + delta).toFixed(2));
  if (isNamaz(t)) t.count = Math.min(NAMAZ_N, Math.round(t.count)); // больше 5 нельзя
  if (delta > 0 && t.count > before) {
    AU.click(); vibe(12);
    // опыт за задание начисляется один раз (минус/плюс не дают повторного опыта)
    const frac = Math.min(t.count, t.target) / t.target, pay = frac - (t.paid || 0);
    if (pay > 0) { t.paid = frac; gainXP(pay * TASK_XP * (t.xm || 1)); }
    if (before < t.target && t.count >= t.target) {
      if (isNamaz(t)) {
        if (!t.bonus) { t.bonus = true; gainXP(NAMAZ_BONUS); }
        sysWin({ title: '[SYSTEM]', sound: 'complete', text: `Намаз: выполнено ${NAMAZ_N}/${NAMAZ_N}.\nОпыт +${NAMAZ_BONUS}` });
      } else { AU.complete(); toast(`✔ ${t.name}: выполнено`); }
    }
  }
  save();
  if (!S.daily.done && S.daily.tasks.length && S.daily.tasks.every(x => x.count >= x.target)) completeDaily();
  render();
}
function completeDaily() {
  const d = S.daily; d.done = true; d.doneAt = Date.now();
  const y = addDays(dkey(), -1);
  S.streak = (S.history[y]?.ok || S.history[y]?.rest) ? S.streak + 1 : 1;
  S.best = Math.max(S.best, S.streak);
  S.history[dkey()] = { ok: true, anime: d.anime };
  const bonus = questBonus();
  save();
  FX.burst('#5ff4ff', 80); FX.flash('rgba(79,195,255,.6)');
  sysWin({ title: '[QUEST COMPLETE]', sound: 'complete', text: `Ежедневный квест выполнен.\nНаграда: опыт +${bonus}.\n\nСерия: ${S.streak} дн.` });
  gainXP(bonus);
}

/* ---------- характеристики ---------- */
const tasksOf = k => S.tasks.filter(t => t.stat === k && !isNamaz(t));
let askBusy = false; // пока открыт вопрос «Да/Нет», повторные нажатия игнорируются
async function addStat(k) {
  if (askBusy || S.points <= 0 || !STATS[k]) return;
  askBusy = true; try { await addStatAsk(k); } finally { askBusy = false; }
}
async function addStatAsk(k) {
  const n = inv(k), ts = tasksOf(k);
  const lines = ts.map(t => {
    const a = normFor(t, n), b = normFor(t, n + 1);
    return `${t.name}: ${fmtN(a)} → ${fmtN(b)}${t.unit ? ' ' + t.unit : ''}${a === b ? ` (округление по шагу ${fmtN(t.step)})` : ''}`;
  });
  const ok = await sysWin({ title: '[SYSTEM]', text: `Вложить очко в ${STATS[k].acc}?\n\n${lines.join('\n') || 'Заданий этой характеристики нет.'}\nОпыт +${Math.round(PT_XP * 100)}%\n\nНовая норма — со следующего дня.`,
    buttons: [{ t: 'Нет', cls: 'ghost', v: 0 }, { t: 'Да', v: 1 }] });
  if (!ok || S.points <= 0) return;
  S.points--; S.stats[k]++;
  AU.click(); vibe(10); save(); render();
}
async function resetPoints() {
  if (askBusy) return;
  askBusy = true; try { await resetPointsAsk(); } finally { askBusy = false; }
}
async function resetPointsAsk() {
  const total = Object.keys(STATS).reduce((a, k) => a + inv(k), 0);
  if (resetLeft()) return toast(`Сброс будет доступен через ${resetLeft()} дн.`);
  if (!total) return toast('Вложенных очков нет');
  const ok = await sysWin({ title: '[SYSTEM]', text: `Вернуть все вложенные очки (${total})?\nИх можно будет раздать заново.\nСледующий сброс — через ${RESET_DAYS} дней.\n\nНормы изменятся со следующего дня.`,
    buttons: [{ t: 'Нет', cls: 'ghost', v: 0 }, { t: 'Да', v: 1 }] });
  if (!ok) return;
  for (const k in STATS) S.stats[k] = 10;
  S.points += total; S.lastReset = Date.now();
  AU.whoosh(); save(); toast(`Возвращено очков: ${total}`); render();
}

/* ---------- смена дня и наказание ---------- */
function rollover() {
  const today = dkey();
  if (S.lastDay === today) return;
  let missed = 0;
  const start = dkey(new Date(S.created));
  for (let d = S.lastDay; d < today; d = addDays(d, 1)) {
    if (S.history[d]?.ok || S.history[d]?.rest || d < start) continue;
    S.history[d] = { fail: true }; missed++;
  }
  if (!S.animeUnlocked && S.level >= 25) unlockAnime();
  S.lastDay = today; S.daily = makeDaily(today);
  if (missed) {
    const lost = Math.floor(S.xp / 2);
    S.streak = 0; S.xp -= lost;
    save();
    setTimeout(() => showPenalty(lost), 600);
  }
  save();
}
function unlockAnime() {
  S.animeUnlocked = true; save();
  sysWin({ title: '[SYSTEM]', color: 'gold', text: 'Открыт «Режим аниме».\n100 отжиманий, 100 приседаний, 100 скручиваний, 10 км бега.\nВключается на экране «Квест».' });
}
function showPenalty(lost) {
  if (document.getElementById('penalty')) return;
  const d = document.createElement('div'); d.id = 'penalty'; d.className = 'fs';
  d.innerHTML = `<div class="win red open-anim" style="width:100%;max-width:420px">
    <div class="wtitle">[ВНИМАНИЕ]</div>
    <p class="pt center" style="white-space:pre-line"></p>
    <p class="sub center mt">Потеряно опыта: ${lost}. Уровень сохранён.</p>
    <button class="btn red full mt" id="penClose">Принять</button></div>`;
  document.body.appendChild(d);
  BG.tint = [255, 59, 78];
  vibe([400, 200, 400, 200, 400]); AU.siren(4);
  typeInto(d.querySelector('.pt'), 'Ежедневный квест не выполнен.\nНаказание: серия сброшена, потеряна половина опыта текущего уровня.', 30);
  d.querySelector('#penClose').onclick = () => { AU.click(); d.remove(); BG.tint = [79, 195, 255]; render(); };
}

/* ---------- окна-напоминания (показываются, пока приложение открыто или при открытии) ---------- */
function hm(s) { const [h, m] = s.split(':').map(Number); const d = new Date(); d.setHours(h, m, 0, 0); return d.getTime(); }
function checkSchedule() {
  ensureDaily();
  const k = dkey(), now = Date.now(), T = S.settings.times;
  const slots = [
    ['morning', T.morning, '[Ежедневный квест прибыл]', 'Подготовка к тому, чтобы стать сильным.'],
    ['warn1', T.warn1, '[Осталось 3 часа]', 'Ежедневный квест не выполнен.'],
    ['warn2', T.warn2, '[ВНИМАНИЕ]', 'Невыполнение ежедневного квеста повлечёт за собой наказание.'],
  ];
  let show = null;
  for (const [id, t, ti, b] of slots) {
    if (now < hm(t) || S.notified[k + id]) continue;
    S.notified[k + id] = 1;
    if (id !== 'morning' && S.daily.done) continue;
    show = [id, ti, b];
  }
  for (const key of Object.keys(S.notified)) if (!key.startsWith(k)) delete S.notified[key];
  save();
  if (show) sysWin({ title: show[1], color: show[0] === 'morning' ? '' : 'red', text: show[2], buttons: [{ t: 'К квесту', fn: () => go('quests') }] });
}
</script>
