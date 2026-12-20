<script>
'use strict';
/* =====================================================================
   SYSTEM — личная система прокачки. Все данные в localStorage.
   ===================================================================== */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;
const uid = () => Math.random().toString(36).slice(2, 9);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad = n => String(n).padStart(2, '0');
const dkey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseKey = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (k, n) => { const d = parseKey(k); d.setDate(d.getDate() + n); return dkey(d); };
const daysBetween = (a, b) => Math.round((parseKey(b) - parseKey(a)) / 864e5);
const weekKey = (d = new Date()) => { const x = new Date(d); x.setHours(0,0,0,0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return dkey(x); };
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ---------------- константы ---------------- */
const STATS = {
  str: { n: 'СИЛА', acc: 'СИЛУ', d: 'зал, отжимания, силовые' },
  vit: { n: 'ЖИВУЧЕСТЬ', acc: 'ЖИВУЧЕСТЬ', d: 'кардио, сон, вода' },
  agi: { n: 'ЛОВКОСТЬ', acc: 'ЛОВКОСТЬ', d: 'растяжка, скакалка, скорость' },
  int: { n: 'ИНТЕЛЛЕКТ', acc: 'ИНТЕЛЛЕКТ', d: 'учёба, книги, английский' },
  sen: { n: 'ЧУВСТВА', acc: 'ЧУВСТВА', d: 'фокус, медитация, без телефона' },
};
const RANKS = [
  { id: 'E', c: '#9aa7b8', lv: 1 },
  { id: 'D', c: '#4ade80', lv: 10 },
  { id: 'C', c: '#38bdf8', lv: 20 },
  { id: 'B', c: '#a78bfa', lv: 35 },
  { id: 'A', c: '#ff6b6b', lv: 50 },
  { id: 'S', c: '#ffcf4a', lv: 70 },
  { id: 'NATIONAL', c: '#ff5cf0', lv: 100, name: 'Национальный' },
];
const DEFAULT_TASKS = [
  { id: 't1', name: 'Отжимания', base: 30, anime: 100, unit: 'раз', stat: 'str', step: 5, kind: 'reps' },
  { id: 't2', name: 'Приседания', base: 30, anime: 100, unit: 'раз', stat: 'str', step: 5, kind: 'reps' },
  { id: 't3', name: 'Скручивания', base: 30, anime: 100, unit: 'раз', stat: 'agi', step: 5, kind: 'reps' },
  { id: 't5', name: 'Чтение книги', base: 20, anime: 50, unit: 'стр', stat: 'int', step: 5, kind: 'pages' },
  { id: 't6', name: 'Учёба', base: 60, anime: 120, unit: 'мин', stat: 'int', step: 10, kind: 'study' },
  { id: 'namaz', name: 'Намаз', base: 5, anime: 0, unit: '', stat: '', step: 1, kind: 'namaz' },
];
/* Намаз: всегда ровно 5, не зависит от очков, режима аниме и сложности */
const NAMAZ_N = 5, NAMAZ_BONUS = 20;
const isNamaz = t => t?.kind === 'namaz';
const namazTask = () => ({ ...DEFAULT_TASKS.find(isNamaz) });
/* Очки характеристик: каждое вложенное очко = +5% к норме и +10% опыта за задания этой характеристики */
const PT_NORM = 0.05, PT_XP = 0.10, RESET_DAYS = 7;

/* ---------------- состояние ---------------- */
const SKEY = 'SYSTEM_SAVE_V1';
function freshState() {
  return {
    v: 3, awakened: false, name: '', created: Date.now(),
    level: 1, xp: 0, points: 0,
    stats: { str: 10, vit: 10, agi: 10, int: 10, sen: 10 },
    rank: 'E',
    settings: { sfx: true, music: false, musicMode: 'auto', vibe: true, animeMode: false,
      times: { morning: '06:00', warn1: '21:00', warn2: '23:00' } },
    tasks: DEFAULT_TASKS.map(t => ({ ...t })),
    animeUnlocked: false, lastReset: 0, namazAdded: true, runRemoved: true,
    daily: null, lastDay: dkey(),
    history: {}, streak: 0, best: 0,
    xpLog: {}, notified: {},
  };
}
const num = (v, d, min = 0) => (typeof v === 'number' && isFinite(v) && v >= min) ? v : d;
/* Переносит любое сохранение (в т.ч. старой версии с HP, золотом, вратами и т.д.)
   в новый формат: берёт только нужные поля, остальное отбрасывает. */
function migrate(o) {
  const f = freshState();
  if (!o || typeof o !== 'object') return f;
  const s = f;
  s.awakened = !!o.awakened;
  s.name = typeof o.name === 'string' ? o.name : '';
  s.created = num(o.created, f.created);
  s.level = Math.floor(num(o.level, 1, 1));
  s.xp = Math.floor(num(o.xp, 0));
  s.points = Math.floor(num(o.points, 0));
  for (const k in STATS) s.stats[k] = Math.floor(num(o.stats?.[k], 10));
  const os = o.settings || {};
  for (const k of ['sfx', 'music', 'vibe', 'animeMode']) if (typeof os[k] === 'boolean') s.settings[k] = os[k];
  if (['auto', 'battle', 'calm'].includes(os.musicMode)) s.settings.musicMode = os.musicMode;
  for (const k of ['morning', 'warn1', 'warn2']) if (/^\d\d:\d\d$/.test(os.times?.[k] || '')) s.settings.times[k] = os.times[k];
  if (Array.isArray(o.tasks) && o.tasks.length) s.tasks = o.tasks.filter(t => t && typeof t === 'object').map(t => ({
    id: String(t.id || uid()), name: String(t.name || 'Задание'), base: num(+t.base, 10, .1), anime: num(+t.anime, 0),
    unit: String(t.unit ?? 'раз'), stat: STATS[t.stat] ? t.stat : 'str', step: num(+t.step, 1, .1), kind: t.kind || 'reps',
  })).map(t => isNamaz(t) ? { ...namazTask(), name: t.name } : t);
  // старая недельная сложность (diff) больше не используется — нормы зависят только от очков
  s.lastReset = num(o.lastReset, 0);
  s.animeUnlocked = !!o.animeUnlocked || s.level >= 25;
  if (!s.animeUnlocked) s.settings.animeMode = false;
  if (o.daily && typeof o.daily.date === 'string' && Array.isArray(o.daily.tasks)) s.daily = {
    date: o.daily.date, done: !!o.daily.done, anime: !!o.daily.anime, doneAt: o.daily.doneAt || 0,
    inv: o.daily.inv && typeof o.daily.inv === 'object' ? o.daily.inv : null,
    tasks: o.daily.tasks.map(t => ({ id: t.id, name: t.name, unit: t.unit, stat: t.stat, kind: t.kind, step: num(+t.step, 1, .1), target: num(+t.target, 1, .1), count: num(+t.count, 0),
      paid: num(+t.paid, Math.min(1, num(+t.count, 0) / num(+t.target, 1, .1))), xm: num(+t.xm, 1), bonus: !!t.bonus })),
  };
  if (typeof o.lastDay === 'string') s.lastDay = o.lastDay;
  if (o.history && typeof o.history === 'object') for (const [k, h] of Object.entries(o.history)) {
    if (h?.ok) s.history[k] = { ok: true, anime: !!h.anime }; else if (h?.fail) s.history[k] = { fail: true }; else if (h?.rest) s.history[k] = { rest: true };
  }
  s.streak = Math.floor(num(o.streak, 0)); s.best = Math.max(s.streak, Math.floor(num(o.best, 0)));
  if (o.xpLog && typeof o.xpLog === 'object') s.xpLog = o.xpLog;
  if (o.notified && typeof o.notified === 'object') s.notified = o.notified;
  s.rank = rankForLevel(s.level).id;   // ранг теперь зависит только от уровня
  // Намаз добавляется в старые сохранения один раз (если потом удалить — не вернётся)
  s.namazAdded = !!o.namazAdded;
  if (!s.namazAdded) {
    if (!s.tasks.some(isNamaz)) s.tasks.push(namazTask());
    if (s.daily && !s.daily.done && !s.daily.tasks.some(isNamaz)) s.daily.tasks.push({ id: 'namaz', name: 'Намаз', unit: '', stat: '', kind: 'namaz', step: 1, target: NAMAZ_N, count: 0, paid: 0, xm: 1, bonus: false });
    s.namazAdded = true;
  }
  // Бег убран из квеста (один раз; если потом добавить своё задание «Бег» — оно останется)
  if (!o.runRemoved) {
    const isRun = t => t?.kind === 'run' || (t?.id === 't4' && t?.unit === 'км');
    s.tasks = s.tasks.filter(t => !isRun(t));
    if (s.daily && !s.daily.done) s.daily.tasks = s.daily.tasks.filter(t => !isRun(t));
  }
  s.runRemoved = true;
  return s;
}
let S;
function load() {
  let raw = null;
  try { raw = JSON.parse(localStorage.getItem(SKEY)); } catch (e) { raw = null; }
  S = migrate(raw);
  if (raw && raw.v !== 3) save(); // сохранить уже в новом формате
}
function save() { try { localStorage.setItem(SKEY, JSON.stringify(S)); } catch (e) { toast('Ошибка сохранения'); } }

/* ---------------- производные ---------------- */
const xpNeed = l => Math.round(100 + (l - 1) * 40 + Math.pow(l - 1, 1.6) * 6);
const rankObj = id => RANKS.find(r => r.id === id) || RANKS[0];
const rankName = id => rankObj(id).name || id;
function rankForLevel(l) { let r = RANKS[0]; for (const x of RANKS) if (l >= x.lv) r = x; return r; }
/* Вложенные очки = всё, что выше базовых 10 */
const inv = k => Math.max(0, (S.stats[k] || 10) - 10);
const invAll = () => Object.fromEntries(Object.keys(STATS).map(k => [k, inv(k)]));
const resetLeft = () => Math.max(0, Math.ceil((S.lastReset + RESET_DAYS * 864e5 - Date.now()) / 864e5));
const nextRank = () => RANKS[RANKS.findIndex(r => r.id === S.rank) + 1] || null;

function toast(msg) {
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
  document.body.appendChild(t); setTimeout(() => t.remove(), 2700);
}
function vibe(p) { if (S?.settings.vibe && navigator.vibrate) try { navigator.vibrate(p); } catch (e) {} }
</script>
