<script>
/* =====================================================================
   ЭКРАНЫ
   ===================================================================== */
let cur = 'status', sub = {};
const NAV = [
  ['status', '◈', 'Статус'], ['quests', '‼', 'Квесты'], ['gates', '⛩', 'Врата'], ['dungeon', '⚔', 'Данж'], ['more', '☰', 'Ещё'],
];
const MORE = [
  ['shadows', '👁', 'Армия теней'], ['shop', '💰', 'Магазин'], ['inv', '🎒', 'Инвентарь'], ['books', '📖', 'Книги'],
  ['skills', '✦', 'Навыки и титулы'], ['stats', '📊', 'Статистика'], ['settings', '⚙', 'Настройки'],
];
function go(s) { cur = s; AU.click(); render(true); $('#screen').scrollTop = 0; }
function refreshTop() {
  $('#chipGold b').textContent = S.gold; $('#chipLv b').textContent = S.level;
}
function renderNav() {
  const urgentBadge = (S.urgent || S.penalty.quest || !S.daily?.done) ? 1 : 0;
  $('#nav').innerHTML = NAV.map(([id, ic, n]) => {
    const on = id === cur || (id === 'more' && MORE.some(m => m[0] === cur));
    return `<button class="${on ? 'on' : ''}" data-go="${id}"><span class="ic">${ic}</span>${n}${id === 'quests' && urgentBadge ? '<span class="badge">!</span>' : ''}</button>`;
  }).join('');
  $$('#nav button').forEach(b => b.onclick = () => go(b.dataset.go));
}
function render(anim) {
  ensureDaily(); refreshTop(); renderNav();
  const el = $('#screen');
  el.innerHTML = (SCREENS[cur] || SCREENS.status)();
  if (anim) $$('.win', el).forEach((w, i) => { w.classList.add('open-anim'); w.style.animationDelay = (i * 70) + 'ms'; });
  bind(el);
  AFTER[cur]?.();
}
// делегирование кликов: data-act="fn:arg"
function bind(root) {
  $$('[data-act]', root).forEach(b => b.onclick = e => { e.stopPropagation(); const [fn, ...a] = b.dataset.act.split(':'); ACT[fn]?.(...a); });
}
const bar = (cls, v, max) => `<div class="bar ${cls}"><i style="width:${clamp(v / max * 100, 0, 100)}%"></i></div>`;
const win = (title, body, color = '') => `<div class="win ${color}">${title ? `<h2>${title}</h2>` : ''}${body}</div>`;

const ACT = {
  go: s => go(s), stat: k => addStat(k), task: (id, d) => addTask(id, +d), rest, box: openBox, potion: usePotion, water: addWater,
  sleep: () => { const v = $('#sleepIn').value; logSleep(v); },
  pen: i => penaltyItem(+i), reas: startReassess, reasI: i => reassessCheck(+i), urgent: urgentDone,
  job: () => startJob(), anime: () => { S.settings.animeMode = !S.settings.animeMode; S.daily = Object.assign(makeDaily(), { tasks: makeDaily().tasks.map(t => ({ ...t, count: S.daily.tasks.find(x => x.id === t.id)?.count || 0 })) }); save(); AU.whoosh(); render(); },
  redEnter: () => enterRed(), redLater: () => {},
  secret: () => { S.secretTaps = (S.secretTaps || 0) + 1; if (S.secretTaps >= 7) hidden('curious'); save(); },
  tab: (g, v) => { sub[g] = v; AU.click(); render(); },
  equip: id => { S.title = id; save(); AU.click(); render(); toast('Титул экипирован'); },
};

/* ---------------- СТАТУС ---------------- */
const SCREENS = {};
SCREENS.status = () => {
  const r = rankObj(S.rank), n = nextRank();
  const hpP = S.hp / maxHp();
  let h = '';
  if (S.penalty.quest) h += `<div class="banner" data-act="go:quests"><span>⚠</span><div class="grow">Штрафной квест активен. Опыт не начисляется.</div><span>›</span></div>`;
  if (isDoubleDay()) h += `<div class="banner purple"><span>☠</span><div class="grow"><b>Секретное событие: Двойной данж</b><br>Весь опыт сегодня ×2</div></div>`;
  if (S.redGate?.state === 'appeared') h += `<div class="banner" data-act="redEnter"><span>⛩</span><div class="grow"><b>Красные врата</b>: ${esc(S.redGate.n)}</div><span>Войти ›</span></div>`;
  h += win('[STATUS]', `
    <div class="row" style="align-items:flex-start">
      <div class="grow statusHead">
        <span class="k">ИМЯ</span><b data-act="secret">${esc(S.name)}</b>
        <span class="k">КЛАСС</span><span>${esc(S.cls)}</span>
        <span class="k">ТИТУЛ</span><span class="t-gold" data-act="go:skills">${esc(TITLES[S.title]?.n || 'Нет')}</span>
        <span class="k">РАНГ</span><span style="color:${r.c}">${rankName(S.rank)}-ранг</span>
      </div>
      <div class="center"><div class="k sub" style="letter-spacing:.2em">LEVEL</div><div class="levelBig">${S.level}</div></div>
    </div>
    <div class="kv mt"><span>EXP</span><b>${S.xp} / ${xpNeed(S.level)}</b></div>${bar('xp', S.xp, xpNeed(S.level))}
    <div class="hr"></div>
    <div class="kv"><span>HP</span><b class="${hpP < .3 ? 't-red' : ''}">${Math.round(S.hp)} / ${maxHp()}</b></div>${bar('hp', S.hp, maxHp())}
    <div class="kv"><span>MP</span><b>${Math.round(S.mp)} / ${maxMp()}</b></div>${bar('mp', S.mp, maxMp())}
    <div class="kv"><span>УСТАЛОСТЬ</span><b class="${S.fatigue >= 100 ? 't-red' : ''}">${Math.round(S.fatigue)}</b></div>${bar('fa', S.fatigue, 100)}
    ${S.fatigue >= 70 ? `<button class="btn sm ghost full mt" data-act="rest">Отдых (−40 усталости)</button>` : ''}
  `);
  h += win('', `
    <div class="row"><div class="grow" style="letter-spacing:.14em;font-size:12px" class="t-dim">ХАРАКТЕРИСТИКИ</div>
    <div class="t-gold" style="font-size:13px;letter-spacing:.1em">Очки: <b class="mono">${S.points}</b></div></div>
    ${Object.entries(STATS).map(([k, s]) => `<div class="statline"><div class="nm"><b>${s.n}</b><small>${s.d}</small></div>
      <div class="val">${S.stats[k]}</div><button class="plus" data-act="stat:${k}" ${S.points ? '' : 'disabled'}>+</button></div>`).join('')}
  `);
  // ранг
  if (S.reassess) {
    const ra = S.reassess;
    h += win('[Переоценка ранга]', `<p class="sub center">Испытание на ${rankName(ra.rank)}-ранг · осталось ${Math.max(0, Math.ceil((ra.until - Date.now()) / 864e5))} дн.</p>
      ${ra.items.map((x, i) => `<div class="qitem ${x.done ? 'done' : ''}" data-act="reasI:${i}"><span class="check">${x.done ? '✔' : ''}</span><div class="nm">${esc(x.t)}</div></div>`).join('')}`, 'gold');
  } else if (n) {
    h += win('', `<div class="row"><div class="rankBadge" style="color:${r.c}">${S.rank === 'NATIONAL' ? 'N' : S.rank}</div>
      <div class="grow"><b style="letter-spacing:.12em">ПЕРЕОЦЕНКА РАНГА</b><div class="sub">Следующий: <span style="color:${n.c}">${rankName(n.id)}</span> · нужен уровень ${n.lv}</div></div>
      <button class="btn sm ${S.level >= n.lv ? 'gold' : 'ghost'}" data-act="reas">${S.level >= n.lv ? 'Начать' : S.level + '/' + n.lv}</button></div>`);
  }
  // смена класса
  if (S.job?.state === 'active') {
    let ok = 0; for (let i = 0; i < 7; i++) { const d = addDays(S.job.start, i); if (S.job.days[d]?.daily && S.job.days[d]?.focus) ok++; }
    const td = S.job.days[dkey()] || {};
    h += win('[QUEST: Смена класса]', `<p class="sub center">День ${Math.min(7, daysBetween(S.job.start, dkey()) + 1)} из 7 · пройдено ${ok}/7</p>
      <div class="qitem ${td.daily ? 'done' : ''}"><span class="check">${td.daily ? '✔' : ''}</span><div class="nm">Ежедневный квест</div></div>
      <div class="qitem ${td.focus ? 'done' : ''}"><span class="check">${td.focus ? '✔' : ''}</span><div class="nm">Данж фокуса 50 минут</div></div>`, 'purple');
  } else if (S.job && (S.job.state === 'offered' || S.job.state === 'failed')) {
    h += `<button class="btn purple full mb" data-act="job">Начать квест смены класса</button>`;
  }
  h += `<div class="grid3">
    <button class="btn sm ghost" data-act="go:inv">🎒 ${S.inv.potion + S.inv.key + S.inv.box}</button>
    <button class="btn sm ghost" data-act="go:skills">✦ Навыки</button>
    <button class="btn sm ghost" data-act="go:shadows">👁 ${shadowCount()}</button></div>`;
  return h;
};

/* ---------------- КВЕСТЫ ---------------- */
SCREENS.quests = () => {
  ensureDaily();
  const d = S.daily; let h = '';
  if (S.penalty.quest) {
    h += win('[Штрафной квест]', `<p class="sub center">Пока не выполнен — опыт не начисляется.</p>
      ${S.penalty.zoneUntil > Date.now() ? `<p class="center t-red mono" id="zoneT">Зона наказания: ${fmtTime(S.penalty.zoneUntil - Date.now())}</p>` : ''}
      ${S.penalty.quest.items.map((x, i) => `<div class="qitem ${x.done ? 'done' : ''}" data-act="pen:${i}"><span class="check">${x.done ? '✔' : ''}</span><div class="nm">${esc(x.t)}</div></div>`).join('')}`, 'red');
  }
  if (S.urgent) {
    h += win('[Срочный квест]', `<p class="center">${esc(S.urgent.n)}</p><div class="timerBig t-red" id="urgT" style="font-size:44px">${fmtTime(S.urgent.until - Date.now())}</div>
      <button class="btn red full" data-act="urgent">Выполнено</button>`, 'red');
  }
  const prot = S.protect[dkey()];
  h += win('[Ежедневный квест: Подготовка к тому, чтобы стать сильным]', `
    ${d.anime ? '<p class="center t-gold" style="font-size:12px;letter-spacing:.2em">РЕЖИМ АНИМЕ</p>' : ''}
    <h3>ЦЕЛИ</h3>
    ${d.tasks.map(t => `<div class="qitem ${t.count >= t.target ? 'done' : ''}">
      <div class="nm">${esc(t.name)}<small>${STATS[t.stat]?.n || ''}${t.skill ? ' · ' + esc(t.skill) : ''}</small></div>
      <button class="step" data-act="task:${t.id}:-${t.step}">−</button>
      <div class="cnt">[${fmtN(t.count)}/${fmtN(t.target)}]</div>
      <button class="step" data-act="task:${t.id}:${t.step}">+</button></div>`).join('')}
    <div class="kv mt"><span>ПРОГРЕСС</span><b>${Math.round(dailyProgress() * 100)}%</b></div>${bar('xp', dailyProgress(), 1)}
    ${d.done ? '<p class="center mt" style="color:#6bffb0;letter-spacing:.2em">✔ QUEST COMPLETE</p>'
      : prot ? '<p class="center mt t-gold">🧪 Сегодня день отдыха — наказания не будет</p>'
      : '<p class="warn">ВНИМАНИЕ: невыполнение ежедневного квеста повлечёт за собой наказание.</p>'}
    ${!d.done && !prot && S.inv.potion ? `<button class="btn sm ghost full mt" data-act="potion">🧪 Использовать Зелье восстановления (${S.inv.potion})</button>` : ''}
    ${S.animeUnlocked ? `<div class="toggle mt" data-act="anime"><span>Режим аниме (100/100/100/10 км)</span><span class="sw ${S.settings.animeMode ? 'on' : ''}"></span></div>` : ''}
  `);
  const sl = S.sleepLog?.[dkey()], wt = S.water?.[dkey()] || 0;
  h += win('[Восстановление]', `
    <div class="row"><div class="grow"><label class="lb" style="margin-top:0">Сон прошлой ночью, ч</label>
      ${sl ? `<b class="mono">${sl} ч ✔</b>` : `<div class="row"><input class="field" id="sleepIn" type="number" inputmode="decimal" min="0" max="16" step="0.5" placeholder="7.5"><button class="btn sm" data-act="sleep">OK</button></div>`}</div></div>
    <label class="lb">Вода: ${wt}/8 стаканов</label>
    <div class="row"><div class="grow">${bar('mp', wt, 8)}</div><button class="btn sm" data-act="water">+💧</button></div>
    <p class="sub mt">Мало сна (&lt;6 ч) — HP падает. 7+ часов — восстановление HP и усталости.</p>`);
  // привычки быстрые отметки
  if (S.habits.length) h += win('[Привычки]', S.habits.map(x => `<div class="qitem ${x.lastDone === dkey() ? 'done' : ''}"><div class="nm">${esc(x.name)}<small>серия ${x.streak} дн.${x.shadow ? ' · тень ' + esc(x.sname) : x.streak < 30 ? ' · до тени ' + (30 - x.streak) : ''}</small></div>
    <button class="btn sm ${x.lastDone === dkey() ? 'ghost' : x.shadow ? 'purple' : ''}" data-act="habit:${x.id}">${x.lastDone === dkey() ? '✔' : 'Отметить'}</button></div>`).join(''), '');
  return h;
};
const fmtN = v => Number.isInteger(v) ? v : (+v).toFixed(1);
ACT.habit = id => doHabit(id);
const AFTER = {};
let screenTimer = null;
AFTER.quests = () => {
  clearInterval(screenTimer);
  screenTimer = setInterval(() => {
    if (cur !== 'quests') return clearInterval(screenTimer);
    if (S.urgent && $('#urgT')) { const l = S.urgent.until - Date.now(); $('#urgT').textContent = fmtTime(l); if (l <= 0) urgentDone(); }
    if ($('#zoneT')) $('#zoneT').textContent = 'Зона наказания: ' + fmtTime(S.penalty.zoneUntil - Date.now());
  }, 1000);
};

/* ---------------- ВРАТА ---------------- */
SCREENS.gates = () => {
  let h = '';
  if (S.redGate?.state === 'appeared') h += win('[КРАСНЫЕ ВРАТА]', `<p class="center">${esc(S.redGate.n)}</p><p class="sub center">Время: ${S.redGate.mins} мин · после входа выйти нельзя</p>
    <button class="btn red full mt" data-act="redEnter">Войти</button>`, 'red');
  const open = S.gates.filter(g => !g.done), done = S.gates.filter(g => g.done);
  h += win('[GATE]', `<p class="sub center">Каждая большая цель — это Врата. Разбейте её на этапы.</p>
    <label class="lb">Цель</label><input class="field" id="gName" maxlength="60" placeholder="Например: сдать экзамен по английскому">
    <label class="lb">Ранг врат (сложность)</label>
    <div class="grid3" id="gRank">${Object.keys(GATE_RANKS).map(k => `<button class="btn sm ${k === (sub.gr || 'E') ? '' : 'ghost'}" style="color:${GATE_RANKS[k].c}" data-act="gr:${k}">${k}</button>`).join('')}</div>
    <label class="lb">Этапы (каждый с новой строки)</label><textarea class="field" id="gSteps" rows="3" placeholder="Выучить 500 слов&#10;Пройти 3 пробных теста"></textarea>
    <label class="lb">Срок</label><input class="field" id="gDate" type="date">
    <button class="btn full mt" data-act="gAdd">Открыть врата</button>`);
  h += open.length ? open.map(g => gateCard(g)).join('') : '<p class="list-empty">Нет открытых врат</p>';
  if (done.length) h += win('[Закрытые врата]', done.slice(-10).reverse().map(g => `<div class="qitem done"><span class="tag" style="color:${GATE_RANKS[g.rank].c}">${g.rank}</span><div class="nm">${esc(g.n)}</div></div>`).join(''));
  return h;
};
function gateCard(g) {
  const R = GATE_RANKS[g.rank], dn = g.steps.filter(s => s.d).length, tot = g.steps.length || 1;
  const left = g.date ? daysBetween(dkey(), g.date) : null;
  return `<div class="win"><div class="row"><div class="rankBadge" style="color:${R.c};min-width:36px;height:36px;font-size:18px">${g.rank}</div>
    <div class="grow"><b>${esc(g.n)}</b><div class="sub">${left !== null ? (left >= 0 ? `осталось ${left} дн.` : '<span class="t-red">срок истёк</span>') : 'без срока'} · награда ${R.xp} EXP, ${R.gold} 💰</div></div></div>
    <div class="mt">${bar('xp', dn, tot)}</div>
    ${g.steps.map((s, i) => `<div class="qitem ${s.d ? 'done' : ''}" data-act="gStep:${g.id}:${i}"><span class="check">${s.d ? '✔' : ''}</span><div class="nm">${esc(s.t)}</div></div>`).join('')}
    <div class="row mt"><button class="btn sm ghost" data-act="gDel:${g.id}">Удалить</button><div class="grow"></div><button class="btn sm gold" data-act="gClose:${g.id}" ${dn === g.steps.length ? '' : 'disabled'}>Закрыть врата</button></div></div>`;
}
Object.assign(ACT, {
  gr: k => { sub.gr = k; const n = $('#gName').value, st = $('#gSteps').value, dt = $('#gDate').value; render(); $('#gName').value = n; $('#gSteps').value = st; $('#gDate').value = dt; },
  gAdd: () => {
    const n = $('#gName').value.trim(); if (!n) return toast('Назовите цель');
    let steps = $('#gSteps').value.split('\n').map(s => s.trim()).filter(Boolean).map(t => ({ t, d: false }));
    if (!steps.length) steps = [{ t: n, d: false }];
    S.gates.push({ id: uid(), n, rank: sub.gr || 'E', steps, date: $('#gDate').value || '', created: dkey() }); save();
    AU.whoosh(); FX.flash('rgba(79,195,255,.4)');
    sysWin({ title: '[GATE]', text: `Врата ранга ${sub.gr || 'E'} открыты.\n«${n}»` }); render();
  },
  gStep: (id, i) => { const g = S.gates.find(x => x.id === id); g.steps[i].d = !g.steps[i].d; if (g.steps[i].d) { AU.complete(); gainXP(Math.round(GATE_RANKS[g.rank].xp / g.steps.length / 3)); } save(); render(); },
  gDel: async id => { const r = await sysWin({ title: '[SYSTEM]', color: 'red', text: 'Удалить врата?', voice: false, buttons: [{ t: 'Нет', cls: 'ghost', v: 0 }, { t: 'Удалить', cls: 'red', v: 1 }] }); if (r) { S.gates = S.gates.filter(x => x.id !== id); save(); render(); } },
  gClose: id => {
    const g = S.gates.find(x => x.id === id); const R = GATE_RANKS[g.rank];
    g.done = true; g.doneAt = dkey(); S.gatesCleared++; S.gold += R.gold; if ('BAS'.includes(g.rank)) S.inv.box++; save();
    FX.burst(R.c, 140); AU.boss(); gainXP(R.xp);
    sysWin({ title: '[Врата закрыты]', color: 'gold', sound: 'boss', text: `Босс повержен.\n«${g.n}»\nНаграды: ${R.xp} EXP, ${R.gold} золота${'BAS'.includes(g.rank) ? ', Случайный бокс' : ''}.` });
    checkTitles(); render();
  },
});

/* ---------------- ДАНЖ ---------------- */
const GYM_DAYS = [0, 2, 4]; // вс, вт, чт
SCREENS.dungeon = () => {
  const t = sub.dg || 'focus';
  let h = `<div class="tabs"><button class="${t === 'focus' ? 'on' : ''}" data-act="tab:dg:focus">Мгновенный</button><button class="${t === 'gym' ? 'on' : ''}" data-act="tab:dg:gym">Зал</button><button class="${t === 'boss' ? 'on' : ''}" data-act="tab:dg:boss">Босс недели</button></div>`;
  if (t === 'focus') {
    const f = S.focusRun;
    if (f) {
      h += win('[INSTANT DUNGEON]', `<p class="center sub">Рейд: ${f.min} минут фокуса</p><div class="timerBig" id="focT">${fmtTime(f.end - Date.now())}</div>
        <div class="mb">${bar('mp', f.min * 60e3 - (f.end - Date.now()), f.min * 60e3)}</div>
        <p class="warn">Не покидайте приложение. Выход из данжа = «Рейд провален».</p>
        <button class="btn ghost full mt" data-act="fAbort">Сдаться</button>`);
    } else {
      h += win('[INSTANT DUNGEON]', `<p class="sub center">Таймер фокуса для учёбы. Вход: 🗝️ Ключ ×1 и 10 MP.<br>Есть ключей: <b>${S.inv.key}</b> · MP: <b>${Math.round(S.mp)}</b></p>
        <div class="grid2 mt"><button class="btn" data-act="fStart:25">25 мин</button><button class="btn" data-act="fStart:50">50 мин</button></div>
        <label class="lb">Тема рейда</label><select class="field" id="fSkill">${['Концентрация', 'Английский', 'Программирование', 'Математика', 'Чтение', 'Медитация'].map(x => `<option>${x}</option>`).join('')}</select>`);
      const last = S.dungeons.slice(-6).reverse();
      if (last.length) h += win('[Журнал рейдов]', last.map(x => `<div class="qitem ${x.ok ? 'done' : ''}"><div class="nm">${x.d} · ${esc(x.s || '')}<small>${x.min} мин</small></div><div class="cnt ${x.ok ? '' : 't-red'}">${x.ok ? 'CLEAR' : 'FAIL'}</div></div>`).join(''));
    }
  } else if (t === 'gym') {
    const today = new Date().getDay(), open = GYM_DAYS.includes(today);
    const exs = Object.keys(S.gym.pr);
    h += win('[DUNGEON: Зал]', open
      ? `<p class="sub center">Данж открыт (вт, чт, вс). Запишите подходы.</p>
        <label class="lb">Упражнение</label><input class="field" id="gyEx" list="gyList" placeholder="Жим лёжа"><datalist id="gyList">${exs.map(e => `<option value="${esc(e)}">`).join('')}</datalist>
        <div class="grid3"><div><label class="lb">Подходы</label><input class="field" id="gyS" type="number" inputmode="numeric" value="3"></div>
        <div><label class="lb">Повторы</label><input class="field" id="gyR" type="number" inputmode="numeric" value="10"></div>
        <div><label class="lb">Вес, кг</label><input class="field" id="gyW" type="number" inputmode="decimal" placeholder="0"></div></div>
        <button class="btn full mt" data-act="gyAdd">Записать</button>`
      : `<p class="center t-dim">Данж закрыт.</p><p class="sub center">Открывается по вторникам, четвергам и воскресеньям.</p>`);
    const todayLog = S.gym.log.filter(l => l.d === dkey());
    if (todayLog.length) h += win('[Сегодня]', todayLog.map(l => `<div class="qitem"><div class="nm">${esc(l.ex)}<small>${l.s}×${l.r}</small></div><div class="cnt">${l.w} кг</div></div>`).join(''));
    if (exs.length) h += win('[Рекорды]', exs.map(e => `<div class="qitem"><div class="nm">${esc(e)}</div><div class="cnt t-gold">${S.gym.pr[e].w} кг × ${S.gym.pr[e].r}</div></div>`).join(''), 'gold');
  } else {
    const wk = weekKey(), b = S.boss?.wk === wk ? S.boss : null;
    h += win('[Босс недели]', b
      ? `<p class="center" style="font-size:18px">${esc(b.n)}</p><p class="sub center">До конца недели: ${7 - daysBetween(wk, dkey())} дн.</p>
         ${b.done ? '<p class="center t-gold mt" style="letter-spacing:.2em">БОСС ПОВЕРЖЕН</p>' : `<button class="btn gold full mt" data-act="bossDone">Босс повержен</button>`}`
      : `<p class="sub center">Одна большая цель на неделю: экзамен, рекорд, прочитанная книга.</p>
         <input class="field mt" id="bossIn" maxlength="60" placeholder="Цель недели"><button class="btn full mt" data-act="bossSet">Призвать босса</button>`, 'red');
  }
  return h;
};
AFTER.dungeon = () => {
  clearInterval(screenTimer);
  if (S.focusRun) screenTimer = setInterval(() => {
    const f = S.focusRun; if (!f) return clearInterval(screenTimer);
    const l = f.end - Date.now(); const el = $('#focT'); if (el) el.textContent = fmtTime(l);
    if (l <= 0) { clearInterval(screenTimer); finishFocus(true); }
  }, 500);
};
function finishFocus(ok, why) {
  const f = S.focusRun; if (!f) return; S.focusRun = null;
  S.dungeons.push({ d: dkey(), min: f.min, ok, s: f.s }); if (S.dungeons.length > 300) S.dungeons.shift();
  musicFor(null);
  if (ok) {
    S.dungeonCount++; S.gold += f.min * 2;
    const t = S.daily.tasks.find(x => x.kind === 'study'); save();
    skillGain(f.s, f.min / 5); gainXP(f.min * 2);
    if (f.min >= 50 && S.job?.state === 'active') { S.job.days[dkey()] = { ...(S.job.days[dkey()] || {}), focus: true }; checkJob(); }
    if (S.dungeons.filter(x => x.d === dkey() && x.ok).length >= 3) hidden('triple');
    FX.burst('#5ff4ff', 120); FX.flash('rgba(79,195,255,.5)'); AU.boss();
    sysWin({ title: '[DUNGEON CLEAR]', color: 'gold', sound: 'boss', text: `Босс повержен.\nНаграды: ${f.min * 2} EXP, ${f.min * 2} золота.`, buttons: [{ t: 'OK', fn: () => { if (t) addTask(t.id, f.min); } }] });
    checkTitles();
  } else {
    AU.error(); FX.flash('rgba(255,30,50,.6)'); vibe([300, 100, 300]);
    sysWin({ title: '[Рейд провален]', color: 'red', text: why || 'Игрок покинул данж.\nРейд провален.' });
  }
  save(); if (cur === 'dungeon') render();
}
Object.assign(ACT, {
  fStart: m => {
    m = +m;
    if (S.inv.key <= 0) return sysWin({ title: '[SYSTEM]', color: 'red', text: 'Нет Ключа от данжа.\nКлючи выдаются за ежедневный квест, боксы и в магазине.' });
    if (S.mp < 10) return sysWin({ title: '[SYSTEM]', color: 'red', text: 'Недостаточно MP.\nТребуется 10 MP.' });
    S.inv.key--; S.mp -= 10;
    S.focusRun = { min: m, end: Date.now() + m * 60e3, s: $('#fSkill').value }; save();
    AU.whoosh(); FX.flash('rgba(79,195,255,.5)'); musicFor('calm');
    sysWin({ title: '[INSTANT DUNGEON]', text: 'Вы вошли в данж.\nНе покидайте его до победы над боссом.', buttons: [{ t: 'В бой' }] });
    render();
  },
  fAbort: async () => { const r = await sysWin({ title: '[SYSTEM]', color: 'red', text: 'Покинуть данж? Рейд будет провален.', voice: false, buttons: [{ t: 'Остаться', v: 0 }, { t: 'Выйти', cls: 'red', v: 1 }] }); if (r) finishFocus(false, 'Игрок сдался.\nРейд провален.'); },
  gyAdd: () => {
    const ex = $('#gyEx').value.trim(), s = +$('#gyS').value || 1, r = +$('#gyR').value || 1, w = +$('#gyW').value || 0;
    if (!ex) return toast('Введите упражнение');
    if (S.fatigue >= 100) return sysWin({ title: '[ВНИМАНИЕ]', color: 'red', text: 'Усталость: 100. Требуется отдых.' });
    S.gym.log.push({ d: dkey(), ex, s, r, w });
    const pr = S.gym.pr[ex]; let rec = false;
    if (pr && (w > pr.w || (w === pr.w && r > pr.r))) rec = true;
    if (!pr || rec) S.gym.pr[ex] = { w, r };
    S.fatigue = clamp(S.fatigue + s * 4, 0, 100); musicFor('battle');
    save(); skillGain('Тяжёлая атлетика', s); gainXP(s * 5 + (rec ? 50 : 0));
    AU.click();
    if (rec) { FX.burst('#ffcf4a', 100); sysWin({ title: '[Рекорд побит]', color: 'gold', sound: 'complete', text: `${ex}: ${w} кг × ${r}.\nБонус: +50 EXP.` }); }
    render();
  },
  bossSet: () => { const n = $('#bossIn').value.trim(); if (!n) return; S.boss = { wk: weekKey(), n, done: false }; save(); AU.boss(); FX.flash('rgba(255,30,50,.4)'); sysWin({ title: '[Босс недели]', color: 'red', text: `Босс призван:\n«${n}»` }); render(); },
  bossDone: () => { S.boss.done = true; S.gold += 300; S.inv.box++; save(); FX.burst('#ff3b4e', 140); FX.shake(); gainXP(300); sysWin({ title: '[Босс повержен]', color: 'gold', sound: 'boss', text: 'Награды: 300 EXP, 300 золота, Случайный бокс.' }); render(); },
});
// провал рейда при уходе из приложения
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { if (S?.focusRun) S.focusRun.hiddenAt = Date.now(), save(); }
  else {
    if (S?.focusRun?.hiddenAt) {
      const away = Date.now() - S.focusRun.hiddenAt; delete S.focusRun.hiddenAt;
      if (away > 4000 && Date.now() < S.focusRun.end) finishFocus(false);
      else if (Date.now() >= S.focusRun.end) finishFocus(true);
    }
    if (S?.awakened) { rollover(); checkSchedule(true); render(); }
  }
});

/* ---------------- ЕЩЁ ---------------- */
SCREENS.more = () => win('[MENU]', `<div class="more-grid">${MORE.map(([id, ic, n]) => `<button data-act="go:${id}"><span>${ic}</span>${n}</button>`).join('')}</div>`);
</script>
