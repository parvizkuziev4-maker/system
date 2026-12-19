<script>
/* =====================================================================
   ЭКРАНЫ: Статус, Квест, Прогресс, Настройки
   ===================================================================== */
let cur = 'status', sub = {};
const NAV = [['status', '◈', 'Статус'], ['quests', '‼', 'Квест'], ['progress', '▤', 'Прогресс'], ['settings', '⚙', 'Настройки']];
const SCREENS = {}, AFTER = {};
function go(s) {
  cur = s; AU.click(); render(true); $('#screen').scrollTop = 0;
  if (S.settings.music && S.settings.musicMode === 'auto') musicFor(s === 'quests' ? 'battle' : 'calm');
}
function refreshTop() { $('#chipLv b').textContent = S.level; }
function renderNav() {
  $('#nav').innerHTML = NAV.map(([id, ic, n]) => `<button class="${id === cur ? 'on' : ''}" data-go="${id}"><span class="ic">${ic}</span>${n}</button>`).join('');
  $$('#nav button').forEach(b => b.onclick = () => go(b.dataset.go));
}
function render(anim) {
  ensureDaily(); refreshTop(); renderNav();
  const el = $('#screen');
  el.innerHTML = (SCREENS[cur] || SCREENS.status)();
  if (anim) $$('.win', el).forEach((w, i) => { w.classList.add('open-anim'); w.style.animationDelay = (i * 70) + 'ms'; });
  $$('[data-act]', el).forEach(b => b.onclick = e => { e.stopPropagation(); const [fn, ...a] = b.dataset.act.split(':'); ACT[fn]?.(...a); });
  AFTER[cur]?.();
}
const bar = (cls, v, max) => `<div class="bar ${cls}"><i style="width:${clamp(v / max * 100, 0, 100)}%"></i></div>`;
const win = (title, body, color = '') => `<div class="win ${color}">${title ? `<h2>${title}</h2>` : ''}${body}</div>`;
const fmtN = v => Number.isInteger(+v) ? +v : (+v).toFixed(1);

const ACT = {
  stat: k => addStat(k),
  task: (id, d) => addTask(id, +d),
  anime: () => {
    S.settings.animeMode = !S.settings.animeMode;
    const old = S.daily, nd = makeDaily();
    nd.done = old.done;
    nd.tasks.forEach(t => { const o = old.tasks.find(x => x.id === t.id); if (o) { t.count = o.count; t.paid = o.paid; t.bonus = o.bonus; } });
    S.daily = nd; save(); AU.whoosh(); render();
  },
};

/* ---------------- СТАТУС ---------------- */
SCREENS.status = () => {
  const r = rankObj(S.rank), n = nextRank(), need = xpNeed(S.level);
  let h = win('[STATUS]', `
    <div class="row" style="align-items:flex-start">
      <div class="grow statusHead">
        <span class="k">ИМЯ</span><b>${esc(S.name)}</b>
        <span class="k">РАНГ</span><span style="color:${r.c}">${rankName(S.rank)}-ранг</span>
        <span class="k">СЕРИЯ</span><span>${S.streak} дн. подряд</span>
      </div>
      <div class="center"><div class="sub" style="letter-spacing:.2em">LEVEL</div><div class="levelBig">${S.level}</div></div>
    </div>
    <div class="kv mt"><span>EXP</span><b>${S.xp} / ${need}</b></div>${bar('xp', S.xp, need)}
    <p class="sub mt">До следующего уровня: <b class="t-blue">${need - S.xp}</b> опыта</p>
    <p class="sub">${n ? `Следующий ранг: <span style="color:${n.c}">${rankName(n.id)}</span> на ${n.lv} уровне` : 'Достигнут максимальный ранг'}</p>
  `);
  h += win('', `
    <div class="row"><div class="grow t-dim" style="letter-spacing:.14em;font-size:12px">ХАРАКТЕРИСТИКИ</div>
    <div class="t-gold" style="font-size:13px;letter-spacing:.1em">Свободные очки: <b class="mono">${S.points}</b></div></div>
    ${Object.entries(STATS).map(([k, s]) => { const n = inv(k), ts = tasksOf(k);
      return `<div class="statline"><div class="nm"><b>${s.n}</b>
        <small class="eff ${n ? 't-blue' : ''}">Задания: +${Math.round(n * PT_NORM * 100)}% · Опыт: +${Math.round(n * PT_XP * 100)}%</small>
        <small>${ts.length ? esc(ts.map(t => t.name).join(', ')) : 'нет заданий'}</small></div>
      <div class="val">${S.stats[k]}</div><button class="plus" data-act="stat:${k}" ${S.points ? '' : 'disabled'}>+</button></div>`; }).join('')}
    <p class="sub mt">Каждое очко: +${Math.round(PT_NORM * 100)}% к норме заданий характеристики и +${Math.round(PT_XP * 100)}% опыта за них. Новые нормы — со следующего дня. Очки: 1 за каждый новый уровень.</p>
  `);
  return h;
};

/* ---------------- КВЕСТ ---------------- */
SCREENS.quests = () => {
  ensureDaily();
  const d = S.daily;
  return win('[Ежедневный квест: Подготовка к тому, чтобы стать сильным]', `
    ${d.anime ? '<p class="center t-gold" style="font-size:12px;letter-spacing:.2em">РЕЖИМ АНИМЕ</p>' : ''}
    <h3>ЦЕЛИ</h3>
    ${d.tasks.map(t => `<div class="qitem ${t.count >= t.target ? 'done' : ''}">
      <div class="nm">${esc(t.name)}<small>${isNamaz(t) ? `${NAMAZ_N} в день` : (STATS[t.stat]?.n || '') + (t.xm > 1 ? ` · опыт +${Math.round((t.xm - 1) * 100)}%` : '')}</small></div>
      <button class="step" data-act="task:${t.id}:-${t.step}">−</button>
      <div class="cnt">[${fmtN(t.count)}/${fmtN(t.target)}${t.unit ? ' ' + esc(t.unit) : ''}]</div>
      <button class="step" data-act="task:${t.id}:${t.step}" ${isNamaz(t) && t.count >= NAMAZ_N ? 'disabled' : ''}>+</button></div>`).join('') || '<p class="list-empty">Нет заданий. Добавьте их в Настройках.</p>'}
    <div class="kv mt"><span>ПРОГРЕСС</span><b>${Math.round(dailyProgress() * 100)}%</b></div>${bar('xp', dailyProgress(), 1)}
    <p class="sub mt">Награда: ${TASK_XP} опыта за каждое задание (больше с очками характеристик), за весь квест +${questBonus()} опыта.${d.tasks.some(isNamaz) ? ` Намаз: ${TASK_XP} опыта за каждый, за все ${NAMAZ_N} ещё +${NAMAZ_BONUS}.` : ''}</p>
    ${d.done ? '<p class="center mt" style="color:#6bffb0;letter-spacing:.2em">✔ QUEST COMPLETE</p>'
      : '<p class="warn">ВНИМАНИЕ: невыполнение ежедневного квеста повлечёт за собой наказание.</p>'}
    ${S.animeUnlocked ? `<div class="toggle mt" data-act="anime"><span>Режим аниме (100/100/100/10 км)</span><span class="sw ${S.settings.animeMode ? 'on' : ''}"></span></div>` : ''}
  `);
};

/* ---------------- ПРОГРЕСС ---------------- */
SCREENS.progress = () => {
  const m = sub.calM ? new Date(sub.calM) : new Date(); m.setDate(1);
  const y = m.getFullYear(), mo = m.getMonth(), dim = new Date(y, mo + 1, 0).getDate(), off = (m.getDay() + 6) % 7;
  let cal = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map(d => `<div class="h">${d}</div>`).join('') + '<div style="border:0"></div>'.repeat(off);
  for (let d = 1; d <= dim; d++) {
    const k = `${y}-${pad(mo + 1)}-${pad(d)}`, hh = S.history[k];
    cal += `<div class="${hh?.ok || hh?.rest ? 'ok' : hh?.fail ? 'fail' : ''} ${k === dkey() ? 'today' : ''}">${d}</div>`;
  }
  const okDays = Object.values(S.history).filter(x => x.ok).length;
  let h = win('[Прогресс]', `<div class="grid3">
    <div class="card center"><div class="sub">Серия</div><div class="levelBig" style="font-size:32px">${S.streak}</div></div>
    <div class="card center"><div class="sub">Лучшая</div><div class="levelBig" style="font-size:32px">${S.best}</div></div>
    <div class="card center"><div class="sub">Квестов</div><div class="levelBig" style="font-size:32px">${okDays}</div></div></div>`);
  h += win('[Календарь]', `<div class="row mb"><button class="btn sm ghost" data-act="calM:-1">‹</button><div class="grow center" style="letter-spacing:.14em">${m.toLocaleString('ru', { month: 'long', year: 'numeric' }).toUpperCase()}</div><button class="btn sm ghost" data-act="calM:1">›</button></div><div class="cal">${cal}</div>
    <p class="sub mt">Синий — квест выполнен, красный — пропущен.</p>`);
  h += win('[EXP за 30 дней]', `<canvas class="chart" id="chXp"></canvas>`);
  h += win('[Характеристики]', `<canvas class="chart" id="chSt" style="height:220px"></canvas>`);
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
AFTER.progress = () => {
  const days = [], lab = []; for (let i = 29; i >= 0; i--) { const k = addDays(dkey(), -i); days.push(S.xpLog[k] || 0); lab.push(i % 5 === 0 ? k.slice(8) : ''); }
  barChart('chXp', days, lab);
  radar('chSt');
};

/* ---------------- НАСТРОЙКИ ---------------- */
SCREENS.settings = () => {
  const st = S.settings, T = st.times;
  const tg = (k, n) => `<div class="toggle" data-act="tg:${k}"><span>${n}</span><span class="sw ${st[k] ? 'on' : ''}"></span></div>`;
  let h = win('[Настройки]', `
    <label class="lb">Имя Игрока</label><div class="row"><input class="field" id="setName" maxlength="24" value="${esc(S.name)}"><button class="btn sm" data-act="setName">OK</button></div>
    <h3>Звук и отклик</h3>
    ${tg('sfx', 'Звуковые эффекты')}${tg('music', 'Фоновая музыка')}
    <div class="toggle"><span>Тип музыки</span><select class="field" id="musMode" style="width:150px;min-height:36px;padding:4px 8px;font-size:14px">
      <option value="auto" ${st.musicMode === 'auto' ? 'selected' : ''}>По экрану</option><option value="battle" ${st.musicMode === 'battle' ? 'selected' : ''}>Тренировка</option><option value="calm" ${st.musicMode === 'calm' ? 'selected' : ''}>Спокойная</option></select></div>
    ${tg('vibe', 'Вибрация')}`);
  h += win('[Напоминания]', `
    <div class="grid3"><div><label class="lb">Квест</label><input class="field" type="time" id="tm_morning" value="${T.morning}"></div>
    <div><label class="lb">3 часа</label><input class="field" type="time" id="tm_warn1" value="${T.warn1}"></div>
    <div><label class="lb">Внимание</label><input class="field" type="time" id="tm_warn2" value="${T.warn2}"></div></div>
    <button class="btn sm full mt" data-act="saveTimes">Сохранить время</button>
    <p class="sub mt">В это время Система показывает окно, если приложение открыто, или сразу при следующем открытии. Чтобы телефон напоминал сам, добавь события в календарь:</p>
    <button class="btn gold full mt" data-act="ics">📅 Скачать напоминания (.ics)</button>
    <p class="sub mt">iPhone: открой файл → «Добавить все». Android: открой файл в Google Календаре. Или поставь будильники в «Часах».</p>`);
  h += win('[Задания ежедневного квеста]', `
    <p class="sub">Здесь базовая норма. К ней добавляется +${Math.round(PT_NORM * 100)}% за каждое очко в характеристике задания (со следующего дня).</p>
    ${S.tasks.map((t, i) => isNamaz(t) ? `<div class="card"><div class="row"><div class="grow"><b>${esc(t.name)}</b><div class="sub">Норма: ${NAMAZ_N} в день · не меняется</div></div><button class="step" data-act="tDel:${i}">×</button></div></div>` : `<div class="card"><div class="row"><input class="field grow" id="tn_${i}" value="${esc(t.name)}" maxlength="30"><button class="step" data-act="tDel:${i}">×</button></div>
      <div class="grid3 mt"><div><label class="lb">Норма</label><input class="field" id="tb_${i}" type="number" inputmode="decimal" value="${t.base}"></div>
      <div><label class="lb">Ед.</label><input class="field" id="tu_${i}" value="${esc(t.unit)}" maxlength="6"></div>
      <div><label class="lb">Шаг</label><input class="field" id="ts_${i}" type="number" inputmode="decimal" value="${t.step}"></div></div>
      <label class="lb">Характеристика</label><select class="field" id="tt_${i}">${Object.entries(STATS).map(([k, s]) => `<option value="${k}" ${t.stat === k ? 'selected' : ''}>${s.n}</option>`).join('')}</select></div>`).join('')}
    <div class="grid2"><button class="btn sm ghost" data-act="tNew">+ Задание</button><button class="btn sm" data-act="tSave">Сохранить</button></div>
    ${S.tasks.some(isNamaz) ? '' : '<button class="btn sm ghost full mt" data-act="tNamaz">+ Намаз</button>'}`);
  const left = resetLeft(), total = Object.keys(STATS).reduce((a, k) => a + inv(k), 0);
  h += win('[Очки характеристик]', `<p class="sub">Вложено: <b class="mono">${total}</b> · свободно: <b class="mono">${S.points}</b></p>
    <button class="btn sm full mt ${left || !total ? 'ghost' : 'gold'}" data-act="resetPts" ${left || !total ? 'disabled' : ''}>Сбросить очки</button>
    <p class="sub mt">${left ? `Следующий сброс — через ${left} дн.` : `Все вложенные очки вернутся, их можно раздать заново. Сброс — раз в ${RESET_DAYS} дней.`}</p>`);
  h += win('[Данные]', `<p class="sub">Все данные хранятся только на этом телефоне. Сохраняйте копию в файл.</p>
    <div class="grid2 mt"><button class="btn sm" data-act="exp">⬇ Экспорт</button><button class="btn sm" data-act="imp">⬆ Импорт</button></div>
    <input type="file" id="impF" accept=".json,application/json" class="hidden">
    <button class="btn sm red full mt" data-act="wipe">Удалить все данные</button>`);
  h += `<p class="sub center mb">SYSTEM v2 · офлайн · данные на устройстве</p><p class="sub center mb mono" style="font-size:10px;opacity:.7">${esc(screenInfo())}</p>`;
  return h;
};
AFTER.settings = () => {
  $('#musMode').onchange = e => { S.settings.musicMode = e.target.value; save(); if (S.settings.music) { MUSIC.stop(true); musicFor(cur === 'quests' ? 'battle' : 'calm'); } };
};
Object.assign(ACT, {
  tg: k => {
    S.settings[k] = !S.settings[k]; save(); AU.init(); AU.click();
    if (k === 'music') S.settings.music ? musicFor(cur === 'quests' ? 'battle' : 'calm') : MUSIC.stop();
    render();
  },
  setName: () => { const v = $('#setName').value.trim(); if (v) { S.name = v; save(); toast('Имя изменено'); render(); } },
  saveTimes: () => { ['morning', 'warn1', 'warn2'].forEach(k => S.settings.times[k] = $('#tm_' + k).value || S.settings.times[k]); save(); toast('Время сохранено'); },
  ics: () => downloadICS(),
  tNew: () => { saveTasksFromForm(); S.tasks.push({ id: uid(), name: 'Новое задание', base: 10, anime: 0, unit: 'раз', stat: 'str', step: 1, kind: 'reps' }); save(); rebuildDaily(); render(); },
  tDel: i => { saveTasksFromForm(); S.tasks.splice(+i, 1); save(); rebuildDaily(); render(); },
  tSave: () => { saveTasksFromForm(); toast('Задания сохранены'); render(); },
  resetPts: () => resetPoints(),
  tNamaz: () => { saveTasksFromForm(); S.tasks.push(namazTask()); save(); rebuildDaily(); render(); },
  exp: () => dl(new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' }), `SYSTEM-backup-${dkey()}.json`),
  imp: () => {
    const f = $('#impF');
    f.onchange = async () => {
      try { const d = JSON.parse(await f.files[0].text()); if (!d || typeof d !== 'object' || !d.stats) throw 0; S = migrate(d); S.awakened = true; save(); rollover(); toast('Данные восстановлены'); render(); }
      catch (e) { toast('Неверный файл'); }
    };
    f.click();
  },
  wipe: async () => {
    const r = await sysWin({ title: '[ВНИМАНИЕ]', color: 'red', text: 'Удалить все данные Игрока безвозвратно?\nСначала сделайте экспорт.', buttons: [{ t: 'Отмена', cls: 'ghost', v: 0 }, { t: 'Удалить', cls: 'red', v: 1 }] });
    if (r) { localStorage.removeItem(SKEY); location.reload(); }
  },
});
function saveTasksFromForm() {
  S.tasks.forEach((t, i) => {
    if (!$('#tn_' + i)) return;
    t.name = $('#tn_' + i).value.trim() || t.name; t.base = Math.max(.1, +$('#tb_' + i).value || t.base); t.unit = $('#tu_' + i).value || t.unit;
    t.step = Math.max(.1, +$('#ts_' + i).value || t.step); t.stat = $('#tt_' + i).value;
    if (t.anime && t.anime < t.base) t.anime = 0;
  });
  save(); rebuildDaily();
}
function rebuildDaily() {
  const old = S.daily; S.daily = makeDaily();
  if (old && old.date === S.daily.date) { S.daily.done = old.done; S.daily.tasks.forEach(t => { const o = old.tasks.find(x => x.id === t.id); if (o) { t.count = Math.min(o.count, isNamaz(t) ? NAMAZ_N : o.count); t.paid = o.paid; t.bonus = o.bonus; } }); }
  save();
}
function dl(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); }
function downloadICS() {
  const T = S.settings.times, d = dkey().replace(/-/g, '');
  const ev = (id, t, sum, desc) => ['BEGIN:VEVENT', `UID:system-${id}-${d}@system.local`, `DTSTAMP:${d}T000000`, `DTSTART:${d}T${t.replace(':', '')}00`, 'DURATION:PT5M', 'RRULE:FREQ=DAILY', `SUMMARY:${sum}`, `DESCRIPTION:${desc}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:PT0M', `DESCRIPTION:${sum}`, 'END:VALARM', 'END:VEVENT'].join('\r\n');
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//SYSTEM//RU', 'CALSCALE:GREGORIAN',
    ev('m', T.morning, '[SYSTEM] Ежедневный квест прибыл', 'Подготовка к тому\\, чтобы стать сильным.'),
    ev('w1', T.warn1, '[SYSTEM] Осталось 3 часа', 'Ежедневный квест не выполнен?'),
    ev('w2', T.warn2, '[SYSTEM] ВНИМАНИЕ', 'Невыполнение ежедневного квеста повлечёт за собой наказание.'),
    'END:VCALENDAR'].join('\r\n');
  dl(new Blob([ics], { type: 'text/calendar' }), 'SYSTEM-reminders.ics');
}
</script>
