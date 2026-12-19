<script>
'use strict';
/* =====================================================================
   SYSTEM — личная система прокачки. Все данные в localStorage.
   ===================================================================== */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;
const pick = a => a[Math.floor(Math.random() * a.length)];
const uid = () => Math.random().toString(36).slice(2, 9);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad = n => String(n).padStart(2, '0');
const dkey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseKey = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (k, n) => { const d = parseKey(k); d.setDate(d.getDate() + n); return dkey(d); };
const daysBetween = (a, b) => Math.round((parseKey(b) - parseKey(a)) / 864e5);
const fmtTime = ms => { ms = Math.max(0, ms); const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return (h ? pad(h) + ':' : '') + pad(m) + ':' + pad(s % 60); };
const weekKey = (d = new Date()) => { const x = new Date(d); x.setHours(0,0,0,0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return dkey(x); };
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ---------------- constants ---------------- */
const STATS = {
  str: { n: 'СИЛА', d: 'зал, отжимания, силовые' },
  vit: { n: 'ЖИВУЧЕСТЬ', d: 'бег, кардио, сон, вода' },
  agi: { n: 'ЛОВКОСТЬ', d: 'растяжка, скакалка, скорость' },
  int: { n: 'ИНТЕЛЛЕКТ', d: 'учёба, книги, английский' },
  sen: { n: 'ЧУВСТВА', d: 'фокус, медитация, без телефона' },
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
const RANK_TRIALS = {
  D: ['Выполнить ежедневный квест 3 дня подряд', 'Пройти 2 мгновенных данжа (фокус)', 'Пробежать 3 км без остановки'],
  C: ['Серия ежедневных квестов 7 дней', '50 отжиманий за один подход (можно с паузой 1 мин)', 'Прочитать 100 страниц'],
  B: ['Серия ежедневных квестов 14 дней', 'Пробежать 5 км', 'Закрыть одни Врата ранга C или выше'],
  A: ['Серия 21 день', '100 отжиманий за 10 минут', '10 часов фокуса за неделю'],
  S: ['Серия 30 дней', 'Режим аниме выполнен 3 дня', 'Закрыть одни Врата ранга A или выше'],
  NATIONAL: ['Серия 60 дней', 'Армия теней: 3 тени', 'Закрыть одни Врата ранга S'],
};
const GATE_RANKS = { E: { xp: 50, gold: 50, c: '#9aa7b8' }, D: { xp: 100, gold: 90, c: '#4ade80' }, C: { xp: 200, gold: 160, c: '#38bdf8' }, B: { xp: 350, gold: 260, c: '#a78bfa' }, A: { xp: 600, gold: 420, c: '#ff6b6b' }, S: { xp: 1000, gold: 700, c: '#ffcf4a' } };
const SHADOW_RANKS = [
  { n: 'Солдат', d: 30 }, { n: 'Элита', d: 60 }, { n: 'Рыцарь', d: 100 }, { n: 'Командир', d: 180 }, { n: 'Маршал', d: 365 },
];
const TITLES = {
  awake:    { n: 'Пробуждённый', d: 'Получить право стать Игроком', b: 'нет бонуса', xp: 0 },
  nogiveup: { n: 'Тот, кто не сдаётся', d: '7 дней подряд выполнять ежедневный квест', b: '+5% опыта', xp: .05 },
  awakened: { n: 'Пробудившийся', d: '30 дней подряд', b: '+10% опыта', xp: .10 },
  early:    { n: 'Ранняя пташка', d: 'Скрытое условие', b: '+3% опыта', xp: .03 },
  bookworm: { n: 'Книжный червь', d: 'Прочитать 1000 страниц', b: '+5% опыта за ИНТ', xp: .05 },
  gatebreaker: { n: 'Разрушитель врат', d: 'Закрыть 5 Врат', b: '+7% опыта', xp: .07 },
  bosskiller: { n: 'Охотник на боссов', d: 'Пройти 20 данжей', b: '+5% опыта', xp: .05 },
  survivor: { n: 'Выживший', d: 'Пережить Зону наказания', b: '+2% опыта', xp: .02 },
  redwalker: { n: 'Идущий сквозь красное', d: 'Закрыть Красные врата', b: '+8% опыта', xp: .08 },
  necro:    { n: 'Некромант', d: 'Пройти квест смены класса', b: '+12% опыта', xp: .12 },
  monarch:  { n: 'Монарх теней', d: 'Некромант 80 ур. и 5 теней', b: '+20% опыта', xp: .20 },
};
const DEFAULT_TASKS = [
  { id: 't1', name: 'Отжимания', base: 30, anime: 100, unit: 'раз', stat: 'str', skill: 'Сила рук', step: 5, kind: 'reps' },
  { id: 't2', name: 'Приседания', base: 30, anime: 100, unit: 'раз', stat: 'str', skill: 'Сила ног', step: 5, kind: 'reps' },
  { id: 't3', name: 'Скручивания', base: 30, anime: 100, unit: 'раз', stat: 'agi', skill: 'Стальной пресс', step: 5, kind: 'reps' },
  { id: 't4', name: 'Бег', base: 2, anime: 10, unit: 'км', stat: 'vit', skill: 'Выносливость', step: 0.5, kind: 'run' },
  { id: 't5', name: 'Чтение книги', base: 20, anime: 50, unit: 'стр', stat: 'int', skill: 'Скорочтение', step: 5, kind: 'pages' },
  { id: 't6', name: 'Учёба', base: 60, anime: 120, unit: 'мин', stat: 'int', skill: 'Концентрация', step: 10, kind: 'study' },
];
const URGENT = [
  ['20 отжиманий', 5, 'str'], ['30 приседаний', 5, 'str'], ['Планка 2 минуты', 5, 'agi'], ['50 прыжков на скакалке', 5, 'agi'],
  ['Выпить стакан воды и сделать 10 глубоких вдохов', 3, 'vit'], ['Выучить 10 английских слов', 10, 'int'], ['15 бёрпи', 6, 'str'],
  ['Убрать рабочее место', 10, 'sen'], ['5 минут медитации', 7, 'sen'], ['Растяжка 5 минут', 7, 'agi'],
];
const RED_GATES = [
  ['100 отжиманий за 20 минут', 30], ['Пробежать 5 км', 60], ['2 часа учёбы без телефона', 130], ['200 приседаний за 30 минут', 40],
  ['Прочитать 50 страниц', 120], ['Тренировка 45 минут без перерывов', 60], ['300 прыжков на скакалке и 50 бёрпи', 40],
];
const SPECIAL = { potion: { n: 'Зелье восстановления', d: 'День отдыха без наказания', ic: '🧪', price: 300 },
  key: { n: 'Ключ от данжа', d: 'Вход в мгновенный данж', ic: '🗝️', price: 120 },
  box: { n: 'Случайный бокс', d: 'Случайная награда', ic: '🎁', price: 200 } };

/* ---------------- state ---------------- */
const SKEY = 'SYSTEM_SAVE_V1';
function freshState() {
  const today = dkey();
  return {
    v: 1, awakened: false, name: '', created: Date.now(),
    level: 1, xp: 0, points: 0, gold: 0,
    stats: { str: 10, vit: 10, agi: 10, int: 10, sen: 10 },
    hp: 200, mp: 60, fatigue: 0, lastTick: Date.now(),
    rank: 'E', cls: 'Нет', title: 'awake', titles: ['awake'],
    settings: { sfx: true, music: false, musicMode: 'auto', voice: true, vibe: true, animeMode: false,
      times: { morning: '06:00', warn1: '21:00', warn2: '23:00' }, notif: false },
    tasks: DEFAULT_TASKS.map(t => ({ ...t })),
    diff: 1, diffWeek: weekKey(), animeUnlocked: false,
    daily: null, lastDay: today,
    history: {}, streak: 0, best: 0, animeDays: 0,
    penalty: { zoneUntil: 0, quest: null },
    protect: {}, // dkey -> true (зелье)
    inv: { potion: 0, key: 2, box: 1 },
    shop: [
      { id: uid(), n: '30 минут игр', p: 150, lv: 1, ic: '🎮' },
      { id: uid(), n: 'Вкусняшка', p: 120, lv: 1, ic: '🍫' },
      { id: uid(), n: 'Фильм вечером', p: 300, lv: 3, ic: '🎬' },
    ],
    bought: [],
    gates: [], redGate: null, gatesCleared: 0, redCleared: 0,
    dungeons: [], dungeonCount: 0, focusRun: null,
    gym: { log: [], pr: {} },
    boss: null,
    urgent: null, urgentDay: '',
    hidden: [], secretTaps: 0,
    job: null,
    habits: [],
    skills: {},
    books: [], pagesTotal: 0,
    xpLog: {}, // dkey -> xp
    notified: {}, // dkey+slot
    redDay: '', doubleNotified: '',
    reassess: null,
  };
}
let S;
function load() {
  try { S = JSON.parse(localStorage.getItem(SKEY)); } catch (e) { S = null; }
  if (!S || !S.v) S = freshState();
  const f = freshState();
  for (const k in f) if (S[k] === undefined) S[k] = f[k];
  for (const k in f.settings) if (S.settings[k] === undefined) S.settings[k] = f.settings[k];
}
function save() { try { localStorage.setItem(SKEY, JSON.stringify(S)); } catch (e) { toast('Ошибка сохранения'); } }

/* ---------------- derived ---------------- */
const maxHp = () => 100 + S.stats.vit * 10;
const maxMp = () => 30 + S.stats.int * 3 + S.stats.sen * 2;
const xpNeed = l => Math.round(100 + (l - 1) * 40 + Math.pow(l - 1, 1.6) * 6);
const rankObj = id => RANKS.find(r => r.id === id) || RANKS[0];
const rankName = id => rankObj(id).name || id;
const titleBonus = () => (TITLES[S.title]?.xp || 0) + (S.cls === 'Некромант' ? .0 : 0);
const isDoubleDay = (d = new Date()) => {
  const y = d.getFullYear(), m = d.getMonth();
  const dim = new Date(y, m + 1, 0).getDate();
  const day = ((y * 31 + m * 17 + 7) % (dim - 2)) + 2;
  return d.getDate() === day;
};
const shadowCount = () => S.habits.filter(h => h.shadow).length;
const totalStats = () => Object.values(S.stats).reduce((a, b) => a + b, 0);

/* ---------------- toast ---------------- */
function toast(msg) {
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
  document.body.appendChild(t); setTimeout(() => t.remove(), 2700);
}
function vibe(p) { if (S?.settings.vibe && navigator.vibrate) try { navigator.vibrate(p); } catch (e) {} }
</script>
