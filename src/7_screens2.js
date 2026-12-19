<script>
/* ---------------- АРМИЯ ТЕНЕЙ ---------------- */
SCREENS.shadows = () => {
  const sh = S.habits.filter(h => h.shadow), hb = S.habits.filter(h => !h.shadow);
  let h = win('[Армия теней]', sh.length ? sh.map(x => `<div class="shadowCard">
      <div class="row"><span><i class="eyesm"></i><i class="eyesm"></i></span><div class="grow"><b style="letter-spacing:.12em">${esc(x.sname)}</b>
      <div class="sub">${esc(x.rankN || 'Солдат')} · из привычки «${esc(x.name)}» · серия ${x.streak}</div></div>
      <button class="btn sm purple" data-act="habit:${x.id}" ${x.lastDone === dkey() ? 'disabled' : ''}>${x.lastDone === dkey() ? '✔' : 'Отметить'}</button></div>
      <div class="kv"><span class="sub">Сила тени</span><b>${x.hp ?? 100}%</b></div>${bar('pu', x.hp ?? 100, 100)}
      <div class="sub mt">След. ранг: ${(SHADOW_RANKS.find(r => r.d > x.streak) || { n: '—', d: x.streak }).n} (${(SHADOW_RANKS.find(r => r.d > x.streak)?.d || x.streak)} дн.)</div></div>`).join('')
    : `<p class="list-empty">Армия пуста.<br>Удерживайте привычку 30 дней подряд, чтобы извлечь тень.</p>`, 'purple');
  h += win('[Привычки]', `
    ${hb.map(x => `<div class="qitem ${x.lastDone === dkey() ? 'done' : ''}"><div class="nm">${esc(x.name)}<small>${STATS[x.stat]?.n || ''} · серия ${x.streak}/30</small>${bar('pu', x.streak, 30)}</div>
      <button class="btn sm ${x.lastDone === dkey() ? 'ghost' : ''}" data-act="habit:${x.id}">${x.lastDone === dkey() ? '✔' : 'Отметить'}</button>
      <button class="step" data-act="hDel:${x.id}">×</button></div>`).join('') || '<p class="list-empty">Нет привычек</p>'}
    <label class="lb">Новая привычка</label><input class="field" id="hN" maxlength="40" placeholder="Например: без телефона до 10:00">
    <label class="lb">Характеристика</label><select class="field" id="hS">${Object.entries(STATS).map(([k, s]) => `<option value="${k}">${s.n}</option>`).join('')}</select>
    <button class="btn full mt" data-act="hAdd">Добавить</button>
    <p class="sub mt">Ранги теней: ${SHADOW_RANKS.map(r => `${r.n} (${r.d})`).join(' · ')}.<br>Пропуск дня ослабляет тень на 34%. При 0% тень исчезает.</p>`);
  return h;
};
Object.assign(ACT, {
  hAdd: () => { const n = $('#hN').value.trim(); if (!n) return; S.habits.push({ id: uid(), name: n, stat: $('#hS').value, streak: 0, best: 0, lastDone: '', shadow: false }); save(); AU.click(); render(); },
  hDel: async id => { const r = await sysWin({ title: '[SYSTEM]', color: 'red', text: 'Удалить привычку?', voice: false, buttons: [{ t: 'Нет', cls: 'ghost', v: 0 }, { t: 'Удалить', cls: 'red', v: 1 }] }); if (r) { S.habits = S.habits.filter(x => x.id !== id); save(); render(); } },
});

/* ---------------- МАГАЗИН ---------------- */
const shopSlots = () => 3 + Math.floor(S.level / 5);
SCREENS.shop = () => {
  const slots = shopSlots();
  const list = S.shop.slice(0, slots);
  let h = win('[SHOP]', `<p class="sub center">Золото: <b class="t-gold mono">${S.gold}</b> · слотов: ${slots} (растёт с уровнем)</p>
    <h3>Предметы Системы</h3>
    ${Object.entries(SPECIAL).map(([k, it]) => `<div class="qitem"><div class="nm">${it.ic} ${it.n}<small>${it.d}</small></div><button class="btn sm gold" data-act="buyS:${k}">${it.price} 💰</button></div>`).join('')}
    <h3>Награды из реальной жизни</h3>
    ${list.map(it => `<div class="qitem"><div class="nm">${esc(it.ic || '🎁')} ${esc(it.n)}<small>${it.lv > S.level ? 'с ' + it.lv + ' ур.' : ''}</small></div>
      <button class="btn sm ${it.lv > S.level ? 'ghost' : 'gold'}" data-act="buy:${it.id}" ${it.lv > S.level ? 'disabled' : ''}>${it.p} 💰</button><button class="step" data-act="sDel:${it.id}">×</button></div>`).join('')}
    ${S.shop.length > slots ? `<p class="sub center mt">Ещё ${S.shop.length - slots} товаров откроются с ростом уровня</p>` : ''}`, 'gold');
  h += win('[Добавить награду]', `<div class="row"><input class="field" id="shI" style="width:60px;flex:none" maxlength="2" value="🎁"><input class="field grow" id="shN" maxlength="40" placeholder="30 минут игр"></div>
    <div class="grid2"><div><label class="lb">Цена</label><input class="field" id="shP" type="number" inputmode="numeric" value="150"></div><div><label class="lb">С уровня</label><input class="field" id="shL" type="number" inputmode="numeric" value="1"></div></div>
    <button class="btn full mt" data-act="sAdd">Добавить</button>`);
  if (S.bought.length) h += win('[Купленные награды]', S.bought.slice(-8).reverse().map(b => `<div class="qitem ${b.used ? 'done' : ''}"><div class="nm">${esc(b.n)}<small>${b.d}</small></div>${b.used ? '<div class="cnt">✔</div>' : `<button class="btn sm" data-act="useR:${b.id}">Использовать</button>`}</div>`).join(''));
  return h;
};
Object.assign(ACT, {
  buyS: k => { const it = SPECIAL[k]; if (S.gold < it.price) { AU.error(); return toast('Недостаточно золота'); } S.gold -= it.price; S.inv[k]++; save(); AU.complete(); toast(`Куплено: ${it.n}`); render(); },
  buy: async id => {
    const it = S.shop.find(x => x.id === id); if (S.gold < it.p) { AU.error(); return toast('Недостаточно золота'); }
    S.gold -= it.p; S.bought.push({ id: uid(), n: it.n, d: dkey(), used: false }); save(); FX.burst('#ffcf4a', 60);
    sysWin({ title: '[SHOP]', color: 'gold', sound: 'complete', text: `Покупка: «${it.n}».\nНаграда заслужена. Наслаждайтесь.` }); render();
  },
  useR: id => { const b = S.bought.find(x => x.id === id); b.used = true; save(); AU.click(); render(); },
  sAdd: () => { const n = $('#shN').value.trim(); if (!n) return; S.shop.push({ id: uid(), n, ic: $('#shI').value || '🎁', p: Math.max(1, +$('#shP').value || 100), lv: Math.max(1, +$('#shL').value || 1) }); S.shop.sort((a, b) => a.lv - b.lv); save(); AU.click(); render(); },
  sDel: id => { S.shop = S.shop.filter(x => x.id !== id); save(); render(); },
});

/* ---------------- ИНВЕНТАРЬ ---------------- */
SCREENS.inv = () => win('[INVENTORY]', Object.entries(SPECIAL).map(([k, it]) => `<div class="qitem"><div class="nm">${it.ic} ${it.n} <b class="mono">×${S.inv[k]}</b><small>${it.d}</small></div>
  ${k === 'potion' ? `<button class="btn sm" data-act="potion" ${S.inv.potion ? '' : 'disabled'}>Выпить</button>` : k === 'box' ? `<button class="btn sm gold" data-act="box" ${S.inv.box ? '' : 'disabled'}>Открыть</button>` : `<button class="btn sm ghost" data-act="go:dungeon">В данж</button>`}</div>`).join('')
  + `<p class="sub mt">Золото: <b class="t-gold">${S.gold}</b></p>`);

/* ---------------- КНИГИ ---------------- */
SCREENS.books = () => {
  const act = S.books.filter(b => !b.done), dn = S.books.filter(b => b.done);
  let h = win('[Библиотека]', `<p class="sub center">Всего прочитано страниц: <b class="mono">${S.pagesTotal}</b></p>
    ${act.map(b => `<div class="card"><div class="row"><div class="grow"><b>${esc(b.t)}</b><div class="sub">${esc(b.a || '')} · ${b.r}/${b.p} стр.</div></div><button class="step" data-act="bDel:${b.id}">×</button></div>
      <div class="mt">${bar('xp', b.r, b.p)}</div>
      <div class="row mt"><input class="field" id="bp_${b.id}" type="number" inputmode="numeric" placeholder="Прочитано страниц"><button class="btn sm" data-act="bRead:${b.id}">+ стр.</button></div></div>`).join('') || '<p class="list-empty">Нет книг в процессе</p>'}`);
  h += win('[Добавить книгу]', `<input class="field" id="bT" maxlength="60" placeholder="Название"><input class="field mt" id="bA" maxlength="40" placeholder="Автор">
    <input class="field mt" id="bP" type="number" inputmode="numeric" placeholder="Страниц всего"><button class="btn full mt" data-act="bAdd">Добавить</button>`);
  if (dn.length) h += win('[Прочитано]', dn.map(b => `<div class="qitem done"><div class="nm">📕 ${esc(b.t)}<small>${esc(b.a || '')} · ${b.p} стр. · ${b.doneAt}</small></div></div>`).join(''), 'gold');
  return h;
};
Object.assign(ACT, {
  bAdd: () => { const t = $('#bT').value.trim(), p = +$('#bP').value; if (!t || !p) return toast('Название и число страниц'); S.books.push({ id: uid(), t, a: $('#bA').value.trim(), p, r: 0, done: false }); save(); AU.click(); render(); },
  bDel: id => { S.books = S.books.filter(b => b.id !== id); save(); render(); },
  bRead: id => {
    const b = S.books.find(x => x.id === id), n = Math.max(0, Math.min(+$('#bp_' + id).value || 0, b.p - b.r)); if (!n) return;
    b.r += n; S.pagesTotal += n; save();
    const t = S.daily.tasks.find(x => x.kind === 'pages');
    if (t) addTask(t.id, n); else { skillGain('Скорочтение', Math.ceil(n / 5)); gainXP(Math.ceil(n / 2)); }
    if (b.r >= b.p) { b.done = true; b.doneAt = dkey(); S.gold += 150; save(); gainXP(150); FX.burst('#ffcf4a', 100); sysWin({ title: '[Книга прочитана]', color: 'gold', sound: 'complete', text: `«${b.t}»\nНаграды: 150 EXP, 150 золота.` }); hidden('reader'); }
    checkTitles(); render();
  },
});

/* ---------------- НАВЫКИ И ТИТУЛЫ ---------------- */
SCREENS.skills = () => {
  const sk = Object.entries(S.skills).sort((a, b) => b[1].lv - a[1].lv || b[1].xp - a[1].xp);
  let h = win('[SKILLS]', sk.length ? sk.map(([n, s]) => `<div class="qitem"><div class="nm">${esc(n)} <b class="t-blue">Lv.${s.lv}</b>${bar('xp', s.xp, s.lv * 40)}</div></div>`).join('') : '<p class="list-empty">Навыки растут от практики. Выполняйте задания.</p>');
  h += win('[Титулы]', Object.entries(TITLES).map(([id, t]) => {
    const has = S.titles.includes(id);
    return `<div class="qitem ${has ? '' : 'done'}"><div class="nm">${has ? '' : '🔒 '}${esc(t.n)}<small>${has ? t.b : t.d}</small></div>
      ${has ? (S.title === id ? '<span class="tag t-gold">ЭКИП.</span>' : `<button class="btn sm gold" data-act="equip:${id}">Надеть</button>`) : ''}</div>`;
  }).join(''), 'gold');
  h += win('[Скрытые квесты]', `<p class="sub center">Открыто: ${S.hidden.length}/${Object.keys(HIDDEN).length}</p>` + Object.entries(HIDDEN).map(([id, q]) => S.hidden.includes(id) ? `<div class="qitem"><div class="nm t-purple">◆ ${q.n}<small>${q.d}</small></div></div>` : `<div class="qitem done"><div class="nm">◇ ???<small>Условие скрыто</small></div></div>`).join(''), 'purple');
  return h;
};

/* ---------------- СТАТИСТИКА ---------------- */
SCREENS.stats = () => {
  const m = sub.calM ? new Date(sub.calM) : new Date(); m.setDate(1);
  const y = m.getFullYear(), mo = m.getMonth(), dim = new Date(y, mo + 1, 0).getDate(), off = (m.getDay() + 6) % 7;
  let cal = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map(d => `<div class="h">${d}</div>`).join('') + '<div style="border:0"></div>'.repeat(off);
  for (let d = 1; d <= dim; d++) {
    const k = `${y}-${pad(mo + 1)}-${pad(d)}`, hh = S.history[k];
    cal += `<div class="${hh?.ok ? 'ok' : hh?.fail ? 'fail' : ''} ${k === dkey() ? 'today' : ''}" title="${k}">${hh?.rest ? '🧪' : d}</div>`;
  }
  const okDays = Object.values(S.history).filter(x => x.ok).length, failDays = Object.values(S.history).filter(x => x.fail).length;
  const focusMin = S.dungeons.filter(x => x.ok).reduce((a, b) => a + b.min, 0);
  let h = win('[Статистика]', `<div class="grid2">
    <div class="card center"><div class="sub">Серия</div><div class="levelBig" style="font-size:34px">${S.streak}</div><div class="sub">лучшая ${S.best}</div></div>
    <div class="card center"><div class="sub">Квестов выполнено</div><div class="levelBig" style="font-size:34px">${okDays}</div><div class="sub">провалов ${failDays}</div></div>
    <div class="card center"><div class="sub">Фокус</div><div class="levelBig" style="font-size:28px">${Math.round(focusMin / 60 * 10) / 10}ч</div><div class="sub">${S.dungeonCount} данжей</div></div>
    <div class="card center"><div class="sub">Врата</div><div class="levelBig" style="font-size:28px">${S.gatesCleared}</div><div class="sub">красных ${S.redCleared}</div></div></div>`);
  h += win('[EXP за 30 дней]', `<canvas class="chart" id="chXp"></canvas>`);
  h += win('[Характеристики]', `<canvas class="chart" id="chSt" style="height:220px"></canvas>`);
  h += win('[Календарь серий]', `<div class="row mb"><button class="btn sm ghost" data-act="calM:-1">‹</button><div class="grow center" style="letter-spacing:.14em">${m.toLocaleString('ru', { month: 'long', year: 'numeric' }).toUpperCase()}</div><button class="btn sm ghost" data-act="calM:1">›</button></div><div class="cal">${cal}</div>`);
  if (S.gym.log.length) h += win('[Тоннаж в зале, 8 недель]', `<canvas class="chart" id="chGym"></canvas>`);
  return h;
};
ACT.calM = d => { const m = sub.calM ? new Date(sub.calM) : new Date(); m.setDate(1); m.setMonth(m.getMonth() + +d); sub.calM = m.getTime(); render(); };
function chartCanvas(id) {
  const c = $('#' + id); if (!c) return null; const d = Math.min(devicePixelRatio || 1, 2);
  c.width = c.clientWidth * d; c.height = c.clientHeight * d; const x = c.getContext('2d'); x.scale(d, d); return [x, c.clientWidth, c.clientHeight];
}
function barChart(id, vals, labels, color = '#5ff4ff') {
  const r = chartCanvas(id); if (!r) return; const [x, w, h] = r; const max = Math.max(1, ...vals), bw = w / vals.length;
  x.strokeStyle = 'rgba(79,195,255,.15)'; for (let i = 1; i < 4; i++) { x.beginPath(); x.moveTo(0, h * i / 4); x.lineTo(w, h * i / 4); x.stroke(); }
  vals.forEach((v, i) => { const bh = (v / max) * (h - 22); const g = x.createLinearGradient(0, h - 14 - bh, 0, h - 14); g.addColorStop(0, color); g.addColorStop(1, 'rgba(30,144,255,.2)');
    x.fillStyle = g; x.shadowColor = color; x.shadowBlur = v ? 6 : 0; x.fillRect(i * bw + bw * .18, h - 14 - bh, bw * .64, bh); x.shadowBlur = 0;
    if (labels[i]) { x.fillStyle = '#56728a'; x.font = '9px monospace'; x.textAlign = 'center'; x.fillText(labels[i], i * bw + bw / 2, h - 2); } });
  x.fillStyle = '#8fb3cc'; x.font = '10px monospace'; x.textAlign = 'left'; x.fillText(String(max), 2, 10);
}
function radar(id) {
  const r = chartCanvas(id); if (!r) return; const [x, w, h] = r; const cx = w / 2, cy = h / 2 + 4, R = Math.min(w, h) / 2 - 26;
  const ks = Object.keys(STATS), max = Math.max(20, ...ks.map(k => S.stats[k]));
  const pt = (i, v) => [cx + Math.cos(-Math.PI / 2 + i * 2 * Math.PI / 5) * R * v, cy + Math.sin(-Math.PI / 2 + i * 2 * Math.PI / 5) * R * v];
  x.strokeStyle = 'rgba(79,195,255,.2)';
  [.25, .5, .75, 1].forEach(s => { x.beginPath(); ks.forEach((_, i) => { const [a, b] = pt(i, s); i ? x.lineTo(a, b) : x.moveTo(a, b); }); x.closePath(); x.stroke(); });
  x.beginPath(); ks.forEach((k, i) => { const [a, b] = pt(i, S.stats[k] / max); i ? x.lineTo(a, b) : x.moveTo(a, b); }); x.closePath();
  x.fillStyle = 'rgba(79,195,255,.25)'; x.strokeStyle = '#4fc3ff'; x.shadowColor = '#4fc3ff'; x.shadowBlur = 10; x.fill(); x.stroke(); x.shadowBlur = 0;
  x.fillStyle = '#eaf6ff'; x.font = '10px sans-serif'; x.textAlign = 'center';
  ks.forEach((k, i) => { const [a, b] = pt(i, 1.17); x.fillText(STATS[k].n + ' ' + S.stats[k], a, b + 3); });
}
AFTER.stats = () => {
  const days = [], lab = []; for (let i = 29; i >= 0; i--) { const k = addDays(dkey(), -i); days.push(S.xpLog[k] || 0); lab.push(i % 5 === 0 ? k.slice(8) : ''); }
  barChart('chXp', days, lab);
  radar('chSt');
  if ($('#chGym')) {
    const v = [], l = []; for (let i = 7; i >= 0; i--) { const wk = addDays(weekKey(), -7 * i), we = addDays(wk, 7); v.push(S.gym.log.filter(g => g.d >= wk && g.d < we).reduce((a, g) => a + g.s * g.r * (g.w || 1), 0)); l.push(wk.slice(5)); }
    barChart('chGym', v, l, '#ffcf4a');
  }
};

/* ---------------- НАСТРОЙКИ ---------------- */
SCREENS.settings = () => {
  const st = S.settings, T = st.times;
  const tg = (k, n) => `<div class="toggle" data-act="tg:${k}"><span>${n}</span><span class="sw ${st[k] ? 'on' : ''}"></span></div>`;
  let h = win('[Настройки]', `
    <label class="lb">Имя Игрока</label><div class="row"><input class="field" id="setName" maxlength="24" value="${esc(S.name)}"><button class="btn sm" data-act="setName">OK</button></div>
    <h3>Звук и отклик</h3>
    ${tg('sfx', 'Звуковые эффекты')}${tg('music', 'Фоновая музыка')}
    <div class="toggle"><span>Музыка</span><select class="field" id="musMode" style="width:150px;min-height:36px;padding:4px 8px;font-size:14px">
      <option value="auto" ${st.musicMode === 'auto' ? 'selected' : ''}>По ситуации</option><option value="battle" ${st.musicMode === 'battle' ? 'selected' : ''}>Тренировка</option><option value="calm" ${st.musicMode === 'calm' ? 'selected' : ''}>Учёба</option></select></div>
    ${tg('voice', 'Голос Системы')}${tg('vibe', 'Вибрация')}
    <button class="btn sm ghost full mt" data-act="testVoice">Проверить голос и звук</button>`);
  h += win('[Уведомления]', `
    <div class="grid3"><div><label class="lb">Квест</label><input class="field" type="time" id="tm_morning" value="${T.morning}"></div>
    <div><label class="lb">3 часа</label><input class="field" type="time" id="tm_warn1" value="${T.warn1}"></div>
    <div><label class="lb">Внимание</label><input class="field" type="time" id="tm_warn2" value="${T.warn2}"></div></div>
    <button class="btn sm full mt" data-act="saveTimes">Сохранить время</button>
    ${tg('notif', 'Системные уведомления (пока приложение открыто)')}
    <p class="sub mt">Веб-приложение не может надёжно будить телефон в фоне. Поэтому Система показывает пропущенные окна при каждом открытии, а для настоящих напоминаний:</p>
    <button class="btn gold full mt" data-act="ics">📅 Скачать напоминания в Календарь (.ics)</button>
    <p class="sub mt">iPhone: открой файл → «Добавить все». Или: Часы → Будильник на ${T.morning}, ${T.warn1}, ${T.warn2} с подписью «SYSTEM». Можно также Команды → Автоматизация → «Время суток» → «Открыть приложение SYSTEM».<br>Android: открой .ics в Google Календаре, или поставь будильники в «Часах».</p>`);
  h += win('[Ежедневный квест]', `
    <p class="sub">Сложность растёт сама на 5–10% в неделю. Текущий множитель: <b class="mono">×${S.diff.toFixed(2)}</b></p>
    ${S.tasks.map((t, i) => `<div class="card"><div class="row"><input class="field grow" id="tn_${i}" value="${esc(t.name)}" maxlength="30"><button class="step" data-act="tDel:${i}">×</button></div>
      <div class="grid3 mt"><div><label class="lb">Норма</label><input class="field" id="tb_${i}" type="number" inputmode="decimal" value="${t.base}"></div>
      <div><label class="lb">Ед.</label><input class="field" id="tu_${i}" value="${esc(t.unit)}" maxlength="6"></div>
      <div><label class="lb">Шаг</label><input class="field" id="ts_${i}" type="number" inputmode="decimal" value="${t.step}"></div></div>
      <div class="grid2"><div><label class="lb">Хар-ка</label><select class="field" id="tt_${i}">${Object.entries(STATS).map(([k, s]) => `<option value="${k}" ${t.stat === k ? 'selected' : ''}>${s.n}</option>`).join('')}</select></div>
      <div><label class="lb">Навык</label><input class="field" id="tk_${i}" value="${esc(t.skill || '')}" maxlength="24"></div></div></div>`).join('')}
    <div class="grid2"><button class="btn sm ghost" data-act="tNew">+ Задание</button><button class="btn sm" data-act="tSave">Сохранить</button></div>
    <button class="btn sm ghost full mt" data-act="diffReset">Сбросить сложность до ×1</button>`);
  h += win('[Резервная копия]', `<p class="sub">Все данные хранятся только на этом телефоне. Сохраняйте копию в файл.</p>
    <div class="grid2 mt"><button class="btn sm" data-act="exp">⬇ Экспорт</button><button class="btn sm" data-act="imp">⬆ Импорт</button></div>
    <input type="file" id="impF" accept=".json,application/json" class="hidden">
    <button class="btn sm red full mt" data-act="wipe">Удалить все данные</button>`);
  h += `<p class="sub center mb">SYSTEM v1 · офлайн · данные на устройстве</p>`;
  return h;
};
Object.assign(ACT, {
  tg: k => {
    S.settings[k] = !S.settings[k]; save(); AU.init(); AU.click();
    if (k === 'music') S.settings.music ? musicFor(null) : MUSIC.stop();
    if (k === 'voice' && !S.settings.voice) speechSynthesis?.cancel();
    if (k === 'notif' && S.settings.notif && 'Notification' in window) Notification.requestPermission().then(p => { if (p !== 'granted') { S.settings.notif = false; save(); toast('Разрешение не выдано'); render(); } else notify('[SYSTEM]', 'Уведомления включены.'); });
    if (k === 'notif' && !('Notification' in window)) { S.settings.notif = false; save(); toast('Уведомления не поддерживаются. Установите на главный экран.'); }
    render();
  },
  setName: () => { const v = $('#setName').value.trim(); if (v) { S.name = v; save(); toast('Имя изменено'); render(); } },
  testVoice: () => { AU.init(); AU.ding(); setTimeout(() => VOICE.say('Система активна. Добро пожаловать, Игрок.'), 300); },
  saveTimes: () => { ['morning', 'warn1', 'warn2'].forEach(k => S.settings.times[k] = $('#tm_' + k).value || S.settings.times[k]); save(); toast('Время сохранено'); },
  ics: () => downloadICS(),
  tNew: () => { saveTasksFromForm(); S.tasks.push({ id: uid(), name: 'Новое задание', base: 10, unit: 'раз', stat: 'str', skill: '', step: 1, kind: 'reps' }); save(); render(); },
  tDel: i => { saveTasksFromForm(); S.tasks.splice(+i, 1); save(); render(); },
  tSave: () => { saveTasksFromForm(); toast('Задания сохранены'); render(); },
  diffReset: () => { S.diff = 1; save(); rebuildDaily(); toast('Сложность ×1'); render(); },
  exp: () => { const b = new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' }); dl(b, `SYSTEM-backup-${dkey()}.json`); },
  imp: () => { const f = $('#impF'); f.onchange = async () => { try { const d = JSON.parse(await f.files[0].text()); if (!d.v || !d.stats) throw 0; S = d; load2(); save(); toast('Данные восстановлены'); render(); } catch (e) { toast('Неверный файл'); } }; f.click(); },
  wipe: async () => { const r = await sysWin({ title: '[ВНИМАНИЕ]', color: 'red', text: 'Удалить все данные Игрока безвозвратно?\nСначала сделайте экспорт.', voice: false, buttons: [{ t: 'Отмена', cls: 'ghost', v: 0 }, { t: 'Удалить', cls: 'red', v: 1 }] }); if (r) { localStorage.removeItem(SKEY); location.reload(); } },
});
function load2() { const f = freshState(); for (const k in f) if (S[k] === undefined) S[k] = f[k]; }
function saveTasksFromForm() {
  S.tasks.forEach((t, i) => {
    if (!$('#tn_' + i)) return;
    t.name = $('#tn_' + i).value.trim() || t.name; t.base = Math.max(.1, +$('#tb_' + i).value || t.base); t.unit = $('#tu_' + i).value || t.unit;
    t.step = Math.max(.1, +$('#ts_' + i).value || t.step); t.stat = $('#tt_' + i).value; t.skill = $('#tk_' + i).value.trim();
    if (/км|km/i.test(t.unit)) t.kind = 'run'; else if (/стр/i.test(t.unit)) t.kind = 'pages'; else if (/мин|ч/i.test(t.unit) && t.stat === 'int') t.kind = 'study'; else if (t.kind === 'pages' || t.kind === 'study' || t.kind === 'run') t.kind = 'reps';
    if (t.anime && t.anime < t.base) t.anime = 0;
  });
  save(); rebuildDaily();
}
function rebuildDaily() { const old = S.daily; S.daily = makeDaily(); if (old && old.date === S.daily.date) { S.daily.done = old.done; S.daily.tasks.forEach(t => { const o = old.tasks.find(x => x.id === t.id); if (o) t.count = o.count; }); } save(); }
function dl(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); }
function downloadICS() {
  const T = S.settings.times, d = dkey().replace(/-/g, '');
  const ev = (id, t, sum, desc) => { const hhmm = t.replace(':', '') + '00'; return ['BEGIN:VEVENT', `UID:system-${id}-${d}@system.local`, `DTSTAMP:${d}T000000`, `DTSTART:${d}T${hhmm}`, `DURATION:PT5M`, 'RRULE:FREQ=DAILY', `SUMMARY:${sum}`, `DESCRIPTION:${desc}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:PT0M', `DESCRIPTION:${sum}`, 'END:VALARM', 'END:VEVENT'].join('\r\n'); };
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//SYSTEM//RU', 'CALSCALE:GREGORIAN',
    ev('m', T.morning, '[SYSTEM] Ежедневный квест прибыл', 'Подготовка к тому\\, чтобы стать сильным.'),
    ev('w1', T.warn1, '[SYSTEM] Осталось 3 часа', 'Ежедневный квест не выполнен?'),
    ev('w2', T.warn2, '[SYSTEM] ВНИМАНИЕ', 'Невыполнение ежедневного квеста повлечёт за собой наказание.'),
    'END:VCALENDAR'].join('\r\n');
  dl(new Blob([ics], { type: 'text/calendar' }), 'SYSTEM-reminders.ics');
}
</script>
