/* StudySpace — design-to-code implementation of the Figma screens.
   State mirrors the prototype variables: isLoggedIn, activeBookings (max 2), selectedSlot,
   showModal, activeTab, theme. Routing uses plain #names. */
{
const { RULES, TYPES, EQ, ROOMS, LOAD, ICONS, ART } = window.SS;
const app = document.getElementById('app');
const modalRoot = document.getElementById('modal-root');
const toastRoot = document.getElementById('toast-root');

/* ---------- helpers ---------- */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ic = (n, cls = '') => `<svg class="icon ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ''}</svg>`;
const pad = n => String(n).padStart(2, '0');
const SLOTS = (RULES.openTo - RULES.openFrom) / RULES.slotMin;            // 26 slots, 08:00–21:00
const clock = m => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
const tm = i => clock(RULES.openFrom + RULES.slotMin * i);
const hrs = n => { const h = n / 2; return h === 1 ? '1 час' : `${String(h).replace('.', ',')} часа`; };
const range = (a, b) => `${tm(a)} – ${tm(b)}`;
const plural = (n, one, few, many) => { const m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? one : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? few : many; };
const roomById = id => ROOMS.find(r => r.id === id);
const where = r => `${TYPES[r.type]} · ${r.place}`;
const initials = name => name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('') || 'S';

/* ---------- time (real date; outside opening hours a demo time 10:40 is used) ---------- */
const real = new Date();
const realMin = real.getHours() * 60 + real.getMinutes();
const DEMO_TIME = realMin < RULES.openFrom || realMin >= RULES.openTo - RULES.slotMin;
const NOW_MIN = DEMO_TIME ? 10 * 60 + 40 : realMin;
const NOW_SLOT = Math.floor((NOW_MIN - RULES.openFrom) / RULES.slotMin);
const dayDate = off => { const d = new Date(real.getFullYear(), real.getMonth(), real.getDate() + off); return d; };
const dayKey = off => { const d = dayDate(off); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const fmtDay = off => { const d = dayDate(off); const wd = d.toLocaleDateString('ru-RU', { weekday: 'short' }); const dm = d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' }); return `${off === 0 ? 'Сегодня' : off === 1 ? 'Завтра' : wd[0].toUpperCase() + wd.slice(1)}, ${off <= 1 ? wd + ' ' : ''}${dm}`; };
const fmtLong = off => dayDate(off).toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^./, c => c.toUpperCase());

/* ---------- state ---------- */
let theme = null; try { theme = localStorage.getItem('ss-theme'); } catch (e) { /* storage unavailable */ }
const S = {
  user: null,                                         // isLoggedIn  ⇔  S.user !== null
  bookings: [{ id: 'b1', room: 'q12', day: 3, from: 14, to: 18, checked: false }],
  cancelled: [],
  past: [{ room: 'r305', day: -2, from: 12, to: 15, result: 'Отмечено' }, { room: 'lab', day: -6, from: 4, to: 8, result: 'Отмечено' }, { room: 'r214', day: -9, from: 16, to: 18, result: 'Неявка' }],
  noShows: 1,
  favs: new Set(['q12', 'r214', 'lab']),
  notes: [
    { id: 'n1', kind: 'info', title: 'Помещение закрыто', msg: 'Медиа-зал 3.1 закрыт на мероприятие до 15:00', when: 'Сегодня · 07:30', unread: true, link: 'room-m31' },
    { id: 'n2', kind: 'error', title: 'Бронь отменена автоматически', msg: 'Переговорная 214 · вы не отметились вовремя (1 неявка)', when: 'Вчера · 16:20', unread: false, link: 'bookings' },
    { id: 'n3', kind: 'fav', title: 'Освободилось избранное место', msg: 'Тихая зона, место 12 свободна до вечера', when: 'Вчера · 13:02', unread: false, link: 'room-q12' }
  ],
  f: { q: '', floor: '', type: '', cap: '', eq: new Set(), chips: new Set(['free']), sort: 'free' },
  sel: { room: null, day: 0, a: null, b: null },        // selectedSlot = [a, b)
  showLimit: false, tab: 'active', ntab: 'all', last: null, loginError: null, after: null,
  settings: { remind: true, fav: true, email: false }
};
const activeCount = () => S.bookings.length;          // activeBookings
const applyTheme = () => { if (theme) document.documentElement.dataset.theme = theme; else delete document.documentElement.dataset.theme; };
applyTheme();
const isDark = () => theme ? theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;

/* ---------- availability ---------- */
const cache = new Map();
function rng(seed) { let h = 2166136261; for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; }; }
function slotsOf(room, day) {                          // 0 free · 1 booked by others · 2 mine
  const key = room.id + dayKey(day);
  if (!cache.has(key)) { const r = rng(key), a = new Array(SLOTS).fill(0); let i = 0; while (i < SLOTS) { if (r() < 0.2) { const len = 1 + Math.floor(r() * 4); for (let k = 0; k < len && i + k < SLOTS; k++) a[i + k] = 1; i += len + 1; } else i++; } cache.set(key, a); }
  const a = cache.get(key).slice();
  for (const b of S.bookings) if (b.room === room.id && b.day === day) for (let i = b.from; i < b.to; i++) a[i] = 2;
  return a;
}
function status(room) {
  if (room.closed) return { k: 'closed', label: 'Закрыто', cap: 'Администратор закрыл', until: '—' };
  const a = slotsOf(room, 0), i = NOW_SLOT;
  if (a[i]) { let j = i; while (j < SLOTS && a[j]) j++; const left = RULES.openFrom + j * RULES.slotMin - NOW_MIN;
    return a[i] === 2 ? { k: 'booked', label: 'Моя бронь', cap: 'Ваша бронь до', until: tm(j) } : { k: left <= 30 ? 'soon' : 'busy', label: left <= 30 ? 'Скоро освободится' : 'Занято', cap: 'Освободится в', until: tm(j) }; }
  let j = i; while (j < SLOTS && !a[j]) j++;
  return { k: 'free', label: 'Свободно', cap: 'Свободно до', until: tm(j) };
}

/* ---------- shared UI pieces ---------- */
const badge = st => `<span class="badge ${st.k}">${esc(st.label)}</span>`;
const eqIcons = r => `<div class="eq">${r.eq.map(e => `<span title="${esc(EQ[e][1])}">${ic(EQ[e][0])}</span>`).join('')}</div>`;
function card(r) {
  const st = status(r), fav = S.favs.has(r.id);
  return `<article class="card">
    <div class="img">${badge(st)}<button class="fav" data-act="fav" data-id="${r.id}" aria-pressed="${fav}" aria-label="${fav ? 'Убрать из избранного' : 'В избранное'}">${ic('heart', 'sm')}</button>${ART}</div>
    <div class="body"><h4>${esc(r.name)}</h4><p class="small muted">${esc(where(r))}</p>
      <div class="meta"><span>${ic('layers', 'sm')}${r.floor} этаж</span><span>${ic('users', 'sm')}до ${r.cap} чел.</span></div>${eqIcons(r)}
      <div class="foot"><div class="until"><span class="caption">${esc(st.cap)}</span><b>${esc(st.until)}</b></div>
      <a class="btn btn-secondary" href="#room-${r.id}">Выбрать</a></div></div></article>`;
}
const alert = (k, title, msg, close) => `<div class="alert ${k}" role="${k === 'error' || k === 'warning' ? 'alert' : 'status'}">${ic({ info: 'info', success: 'checkCircle', warning: 'alert', error: 'xCircle' }[k])}<div style="flex:1"><p class="t">${esc(title)}</p>${msg ? `<p class="m">${esc(msg)}</p>` : ''}</div>${close ? `<button class="iconbtn" style="width:28px;height:28px;background:none" data-act="${close}" aria-label="Закрыть">${ic('close', 'sm')}</button>` : ''}</div>`;
function topbar(view) {
  const logo = `<a class="logo" href="#${S.user ? 'dashboard' : 'landing'}"><span class="mark">${ic('layers')}</span>StudySpace</a>`;
  if (!S.user) return `<header class="topbar"><div class="container">${logo}
    <nav class="nav" aria-label="Разделы"><a href="#landing" data-scroll="how">Как это работает</a><a href="#landing" data-scroll="rooms">Помещения</a><a href="#landing" data-scroll="rules">Правила</a></nav>
    <div class="row"><a class="btn btn-ghost" href="#login">Войти</a><a class="btn btn-primary desk" href="#register">Регистрация</a></div></div></header>`;
  const unread = S.notes.some(n => n.unread);
  const cur = v => view === v ? ' aria-current="page"' : '';
  return `<header class="topbar"><div class="container">${logo}
    <nav class="nav" aria-label="Разделы"><a href="#dashboard"${cur('dashboard')}>Главная</a><a href="#search"${cur('search')}>Поиск</a><a href="#bookings"${cur('bookings')}>Мои брони</a></nav>
    <div class="row"><a class="iconbtn" href="#notifications" aria-label="Уведомления${unread ? ', есть непрочитанные' : ''}">${ic('bell')}${unread ? '<span class="dot"></span>' : ''}</a>
    <a class="avatar" href="#profile" aria-label="Профиль">${esc(initials(S.user.name))}</a></div></div></header>`;
}
const tabbar = view => S.user ? `<nav class="tabbar" aria-label="Навигация">${[['dashboard', 'home', 'Главная'], ['search', 'search', 'Поиск'], ['bookings', 'calendar', 'Брони'], ['profile', 'user', 'Профиль']].map(([v, i, l]) => `<a href="#${v}"${view === v ? ' aria-current="page"' : ''}>${ic(i)}${l}</a>`).join('')}</nav>` : '';
const footer = () => `<footer class="site"><div class="container row between"><span>© ${real.getFullYear()} StudySpace · учебный проект по UI/UX</span><span>${DEMO_TIME ? 'Вне часов работы показано демо-время 10:40' : 'Время и дата — реальные'}</span></div></footer>`;

/* ---------- views ---------- */
const V = {};
V.landing = () => {
  const free = ROOMS.filter(r => status(r).k === 'free');
  const hero = free.find(r => r.cap > 1) || ROOMS[0];
  return `${topbar('landing')}
  <section class="hero"><div class="container">
    <div class="stack" style="gap:24px"><span class="pill">${ic('layers', 'sm')}Для студентов кампуса</span>
      <h1>Найди место для учёбы за минуту</h1>
      <p class="lead">Смотри свободные аудитории и переговорные в реальном времени, фильтруй по этажу и оборудованию и бронируй слот в пару кликов.</p>
      <div class="row"><button class="btn btn-primary" data-act="find">${ic('search')}Найти место</button><button class="btn btn-secondary" data-scroll="how">Как это работает</button></div>
      <div class="stats"><div><b>${ROOMS.length}</b><span class="caption">помещений в демо</span></div><div><b>${free.length}</b><span class="caption">свободно сейчас</span></div><div><b>30 мин</b><span class="caption">шаг брони</span></div></div></div>
    <div class="visual">${card(hero)}${alert('success', 'Бронь подтверждена', `${hero.name}, сегодня в ${tm(Math.min(NOW_SLOT + 1, SLOTS - 1))}`)}</div>
  </div></section>
  <section class="band alt" id="how"><div class="container stack" style="gap:32px"><h2>Как это работает</h2><div class="grid-3">
    ${[['search', '1. Найди', 'Фильтруй помещения по этажу, вместимости и оборудованию.'], ['calendar', '2. Забронируй', 'Выбери свободные слоты по 30 минут и подтверди бронь в один клик.'], ['checkCircle', '3. Отметься', `Сделай check-in в течение ${RULES.checkInMin} минут после начала — место твоё.`]].map(([i, t, d]) => `<div class="step"><span class="ib">${ic(i)}</span><h4>${t}</h4><p class="small muted">${d}</p></div>`).join('')}
  </div></div></section>
  <section class="band" id="rooms"><div class="container stack" style="gap:32px"><div class="row between"><h2>Свободно прямо сейчас</h2><button class="btn btn-ghost" data-act="find">Все помещения${ic('chevRight')}</button></div>
    <div class="grid-3">${free.slice(0, 3).map(card).join('') || '<p class="muted">Сейчас всё занято — загляните позже.</p>'}</div></div></section>
  <section class="band alt" id="rules"><div class="container stack"><h2>Правила бронирования</h2><div class="grid-3">
    ${[['clock', 'Слоты по 30 минут', 'Одна бронь — до 3 часов подряд, на 7 дней вперёд.'], ['calendar', 'Не больше 2 броней', 'Чтобы места хватало всем, активных броней может быть максимум две.'], ['alert', 'Check-in обязателен', `Не отметились за ${RULES.checkInMin} минут — бронь отменится. После 3 неявок бронирование блокируется на 7 дней.`]].map(([i, t, d]) => `<div class="step"><span class="ib">${ic(i)}</span><h4>${t}</h4><p class="small muted">${d}</p></div>`).join('')}
  </div></div></section>${footer()}`;
};

const authSide = title => `<aside class="side"><span class="logo" style="color:#fff"><span class="mark">${ic('layers')}</span>StudySpace</span><h2>${title}</h2>
  <ul>${['Свободные места в реальном времени', 'Бронь слота за 4 шага', 'Напоминания и check-in'].map(t => `<li>${ic('checkCircle')}${t}</li>`).join('')}</ul></aside>`;
V.login = () => `<div class="auth">${authSide('С возвращением!')}
  <form id="login" novalidate><a class="logo" href="#landing"><span class="mark">${ic('layers')}</span>StudySpace</a><h1>Вход</h1><p class="muted">Войдите, чтобы бронировать места и видеть свои брони.</p>
    ${S.loginError ? alert('error', 'Неверный email или пароль', S.loginError) : ''}
    <label class="field${S.loginError ? ' error' : ''}"><span>Email</span><div class="control">${ic('user')}<input class="input" name="email" type="email" autocomplete="username" value="${esc(S.loginEmail || '')}" placeholder="a.nurlanova${RULES.domain}" required></div><small class="help">Используйте университетский email (${RULES.domain})</small></label>
    <label class="field"><span>Пароль</span><input class="input" name="pass" type="password" autocomplete="current-password" minlength="6" required></label>
    <div class="row between"><label class="check"><input type="checkbox" checked> Запомнить меня</label><a href="#login" data-act="forgot">Забыли пароль?</a></div>
    <button class="btn btn-primary block" type="submit">Войти</button>
    <p class="small muted">Нет аккаунта? <a href="#register">Зарегистрироваться</a></p>
    <p class="caption">Демо: любой адрес ${RULES.domain} и пароль от 6 символов. admin${RULES.domain} откроет панель администратора.</p></form></div>`;
V.register = () => `<div class="auth">${authSide('Место для учёбы — без поисков')}
  <form id="register" novalidate><a class="logo" href="#landing"><span class="mark">${ic('layers')}</span>StudySpace</a><h1>Регистрация</h1><p class="muted">Только для студентов и сотрудников университета.</p>
    <div id="reg-err"></div>
    <label class="field"><span>Имя и фамилия</span><input class="input" name="name" autocomplete="name" required placeholder="Айгерим Нурланова"></label>
    <label class="field"><span>Университетский email</span><input class="input" name="email" type="email" autocomplete="email" required placeholder="a.nurlanova${RULES.domain}"></label>
    <label class="field"><span>Факультет</span><select class="select" name="fac"><option>Школа цифровых технологий</option><option>Школа экономики и менеджмента</option><option>Школа права и госуправления</option></select></label>
    <label class="field"><span>Пароль</span><input class="input" name="pass" type="password" autocomplete="new-password" minlength="6" required><small class="help">Минимум 6 символов</small></label>
    <label class="check"><input type="checkbox" name="agree"> Принимаю правила бронирования</label>
    <button class="btn btn-primary block" type="submit">Создать аккаунт</button>
    <p class="small muted">Уже есть аккаунт? <a href="#login">Войти</a></p></form></div>`;

function upcomingBlock() {
  const b = [...S.bookings].sort((x, y) => x.day - y.day || x.from - y.from)[0];
  if (!b) return `<div class="empty">${ic('calendar', 'lg')}<h4>Активных броней нет</h4><p class="small muted">Найдите свободное место и забронируйте слот.</p><a class="btn btn-primary" href="#search">Найти место</a></div>`;
  const r = roomById(b.room);
  return `<div class="upcoming"><div class="row between"><span class="overline">Ближайшая бронь</span><span class="badge booked">Моя бронь</span></div><h2>${esc(r.name)}</h2>
    <div class="meta"><span>${ic('clock', 'sm')}${esc(fmtDay(b.day))}, ${range(b.from, b.to)}</span><span>${ic('layers', 'sm')}${r.floor} этаж, ${esc(r.place)}</span><span>${ic('users', 'sm')}до ${r.cap} чел.</span></div>
    <div class="row">${checkinBtn(b)}<a class="btn btn-secondary" href="#room-${r.id}">Открыть</a><button class="btn btn-ghost" data-act="cancel" data-id="${b.id}">Отменить</button></div></div>`;
}
const canCheckIn = b => b.day === 0 && NOW_MIN >= RULES.openFrom + b.from * 30 - 10 && NOW_MIN <= RULES.openFrom + b.from * 30 + RULES.checkInMin;
const checkinBtn = b => b.checked ? `<span class="badge free">Вы отметились</span>` : canCheckIn(b) ? `<button class="btn btn-primary" data-act="checkin" data-id="${b.id}">${ic('checkCircle')}Отметиться</button>` : `<button class="btn btn-secondary" disabled title="Check-in открывается за 10 минут до начала">${ic('clock')}Check-in в ${tm(b.from)}</button>`;

V.dashboard = () => {
  const free = ROOMS.filter(r => status(r).k === 'free').length;
  const favs = ROOMS.filter(r => S.favs.has(r.id));
  const hour = real.getHours();
  return `${topbar('dashboard')}<main class="container page">
  <div class="stack" style="gap:4px"><h1>${hour < 12 ? 'Доброе утро' : hour < 18 ? 'Добрый день' : 'Добрый вечер'}, ${esc(S.user.name.split(' ')[0])}</h1><p class="lead">${esc(fmtLong(0))} · свободно ${free} ${plural(free, 'помещение', 'помещения', 'помещений')}</p></div>
  <form class="panel searchbar" id="quick"><label class="field q"><span>Что ищем?</span><div class="control">${ic('search')}<input class="input" name="q" placeholder="Аудитория, переговорная, тихая зона…"></div></label>
    <label class="field"><span>Этаж</span><select class="select" name="floor"><option value="">Все этажи</option><option value="1">1 этаж</option><option value="2">2 этаж</option><option value="3">3 этаж</option></select></label>
    <label class="field"><span>Тип</span><select class="select" name="type"><option value="">Любой</option>${Object.entries(TYPES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
    <button class="btn btn-primary" type="submit">${ic('search')}Найти</button></form>
  <div class="overview">${upcomingBlock()}
    <div class="stack" style="gap:12px">${[[String(activeCount()), `из ${RULES.maxActive} активных броней`, 'calendar'], [`${String(S.past.filter(p => p.result === 'Отмечено').reduce((s, p) => s + (p.to - p.from), 0) / 2).replace('.', ',')} ч`, 'учёбы за последние 2 недели', 'clock'], [String(S.noShows), S.noShows ? `${plural(S.noShows, 'неявка', 'неявки', 'неявок')} из ${RULES.noShowBlock} до блокировки` : 'неявок — так держать!', 'checkCircle']].map(([n, l, i]) => `<div class="panel statcard"><span class="ib">${ic(i)}</span><div><b>${n}</b><span class="small muted">${l}</span></div></div>`).join('')}</div></div>
  <div class="row between"><h2>Избранные места</h2><a class="btn btn-ghost" href="#search">Смотреть все${ic('chevRight')}</a></div>
  ${favs.length ? `<div class="grid-3">${favs.map(card).join('')}</div>` : `<div class="empty">${ic('heart', 'lg')}<h4>Пока пусто</h4><p class="small muted">Нажмите ♡ на карточке помещения, чтобы добавить его сюда.</p></div>`}
  </main>${tabbar('dashboard')}`;
};

function filtered() {
  const f = S.f, q = f.q.trim().toLowerCase();
  let list = ROOMS.filter(r => (!q || `${r.name} ${TYPES[r.type]} ${r.place}`.toLowerCase().includes(q))
    && (!f.floor || r.floor === +f.floor) && (!f.type || r.type === f.type) && (!f.cap || r.cap >= +f.cap)
    && [...f.eq].every(e => r.eq.includes(e))
    && (!f.chips.has('free') || status(r).k === 'free') && (!f.chips.has('quiet') || r.type === 'quiet')
    && (!f.chips.has('meeting') || r.type === 'meeting') && (!f.chips.has('screen') || r.eq.includes('screen')) && (!f.chips.has('fav') || S.favs.has(r.id)));
  const rank = { free: 0, soon: 1, booked: 2, busy: 3, closed: 4 };
  list.sort(f.sort === 'cap' ? (a, b) => b.cap - a.cap : f.sort === 'name' ? (a, b) => a.name.localeCompare(b.name, 'ru') : (a, b) => rank[status(a).k] - rank[status(b).k]);
  return list;
}
const resultsHTML = () => { const l = filtered(); return `<div class="row between"><span class="small muted" style="font-weight:600">Найдено ${l.length} ${plural(l.length, 'помещение', 'помещения', 'помещений')}</span>
  <label class="row small" style="gap:8px">Сортировка <select class="select" data-f="sort" style="width:auto;min-height:36px;padding-block:4px"><option value="free"${S.f.sort === 'free' ? ' selected' : ''}>Сначала свободные</option><option value="cap"${S.f.sort === 'cap' ? ' selected' : ''}>По вместимости</option><option value="name"${S.f.sort === 'name' ? ' selected' : ''}>По названию</option></select></label></div>
  ${l.length ? `<div class="grid-3">${l.map(card).join('')}</div>` : `<div class="empty">${ic('search', 'lg')}<h4>Ничего не нашлось</h4><p class="small muted">Попробуйте убрать часть фильтров или выбрать другой этаж.</p><button class="btn btn-secondary" data-act="reset">Сбросить фильтры</button></div>`}`; };
V.search = () => {
  const f = S.f, sel = (v, cur) => v === cur ? ' selected' : '';
  const chip = (k, l) => `<button class="chip" data-act="chip" data-k="${k}" aria-pressed="${f.chips.has(k)}">${f.chips.has(k) ? ic('check', 'sm') : ''}${l}</button>`;
  return `${topbar('search')}<main class="container page"><div class="searchpage">
  <details class="panel filters" open><summary class="row" style="cursor:pointer;list-style:none">${ic('filter')}<h4>Фильтры</h4></summary><div class="fbody">
    <label class="field"><span>Этаж</span><select class="select" data-f="floor"><option value="">Все этажи</option>${[1, 2, 3].map(n => `<option value="${n}"${sel(String(n), f.floor)}>${n} этаж</option>`).join('')}</select></label>
    <label class="field"><span>Тип помещения</span><select class="select" data-f="type"><option value="">Любой</option>${Object.entries(TYPES).map(([k, v]) => `<option value="${k}"${sel(k, f.type)}>${v}</option>`).join('')}</select></label>
    <fieldset><legend>Вместимость</legend>${[['', 'Любая'], ['4', 'от 4 человек'], ['8', 'от 8 человек'], ['20', 'от 20 человек']].map(([v, l]) => `<label class="check"><input type="radio" name="cap" data-f="cap" value="${v}"${f.cap === v ? ' checked' : ''}> ${l}</label>`).join('')}</fieldset>
    <fieldset><legend>Оборудование</legend>${Object.entries(EQ).map(([k, [, l]]) => `<label class="check"><input type="checkbox" data-f="eq" value="${k}"${f.eq.has(k) ? ' checked' : ''}> ${l}</label>`).join('')}</fieldset>
    <button class="btn btn-secondary" data-act="reset">Сбросить всё</button></div></details>
  <div class="stack" style="gap:20px"><h1>Поиск помещений</h1>
    <label class="field"><span class="sr">Поиск</span><div class="control">${ic('search')}<input class="input" data-f="q" type="search" value="${esc(f.q)}" placeholder="Аудитория, номер или корпус"></div></label>
    <div class="chips">${chip('free', 'Свободно сейчас')}${chip('quiet', 'Тихая зона')}${chip('meeting', 'Переговорная')}${chip('screen', 'С экраном')}${chip('fav', 'Избранное')}</div>
    <div id="results" class="stack" style="gap:20px">${resultsHTML()}</div></div></div></main>${tabbar('search')}`;
};

function bookingPanel(r) {
  const s = S.sel, a = slotsOf(r, s.day), n = s.a === null ? 0 : s.b - s.a;
  const cls = i => (s.day === 0 && RULES.openFrom + i * RULES.slotMin < NOW_MIN) ? 'past' : a[i] ? 'booked' : (s.a !== null && i >= s.a && i < s.b) ? 'sel' : '';
  return `<h3>Выберите время</h3>
    <div class="daybar"><button data-act="day" data-d="-1" aria-label="Предыдущий день"${s.day === 0 ? ' disabled' : ''}>${ic('chevLeft')}</button><span class="row" style="gap:8px;font:var(--text-label-md);font-weight:600">${ic('calendar', 'sm')}${esc(fmtDay(s.day))}</span><button data-act="day" data-d="1" aria-label="Следующий день"${s.day >= RULES.daysAhead - 1 ? ' disabled' : ''}>${ic('chevRight')}</button></div>
    ${r.closed ? alert('warning', 'Помещение временно закрыто', 'Бронирование недоступно, выберите другое место.') : `${s.day === 0 && a.some((v, i) => cls(i) === 'past') ? '<p class="caption">Прошедшее время скрыто</p>' : ''}<div class="slots" role="group" aria-label="Слоты по 30 минут">${a.map((v, i) => { const c = cls(i); if (c === 'past') return ''; return `<button class="slot ${c}" data-act="slot" data-i="${i}"${c === 'booked' || c === 'past' ? ' disabled' : ''} aria-pressed="${c === 'sel'}" title="${v === 2 ? 'Ваша бронь' : v ? 'Занято' : tm(i) + ' – ' + tm(i + 1)}">${tm(i)}</button>`; }).join('')}</div>`}
    <div class="legend"><span><i style="border:1px solid var(--color-border-strong)"></i>Свободно</span><span><i style="background:var(--color-primary-default)"></i>Выбрано</span><span><i style="background:var(--color-error-subtle)"></i>Занято</span></div>
    ${S.showLimit ? alert('warning', `Достигнут лимит: ${RULES.maxActive} активные брони`, 'Отмените одну из броней в «Мои брони», чтобы забронировать новую.', 'hidelimit') : ''}
    <div class="cta"><div class="summary" style="flex:1"><span class="caption">Ваш выбор</span><b>${n ? `${range(s.a, s.b)} · ${hrs(n)}` : 'Нажмите на свободный слот'}</b></div>
    <button class="btn btn-primary block" data-act="book"${n && !r.closed ? '' : ' disabled'}>Забронировать</button></div>
    <p class="caption">Шаг 30 минут, до 3 часов подряд. Отметьтесь в течение ${RULES.checkInMin} минут после начала, иначе бронь отменится автоматически.</p>`;
}
V.room = id => {
  const r = roomById(id); if (!r) return V.notfound();
  if (S.sel.room !== id) Object.assign(S.sel, { room: id, day: 0, a: null, b: null }), S.showLimit = false;
  const st = status(r);
  return `${topbar('search')}<main class="container page" style="gap:24px">
  <nav class="crumbs" aria-label="Навигация"><a class="row" style="gap:4px" href="#search">${ic('chevLeft', 'sm')}Поиск</a><span>/</span><span>${esc(r.name)}</span></nav>
  <div class="roomgrid"><div class="stack" style="gap:24px"><div class="photo">${badge(st)}${ART}</div>
    <div class="row between"><div><h1>${esc(r.name)}</h1><p class="lead">${esc(where(r))} · ${r.floor} этаж</p></div>
      <button class="btn btn-secondary" data-act="fav" data-id="${r.id}" aria-pressed="${S.favs.has(r.id)}">${ic('heart')}${S.favs.has(r.id) ? 'В избранном' : 'В избранное'}</button></div>
    <div class="facts"><span>${ic('users', 'sm')}до ${r.cap} ${plural(r.cap, 'человека', 'человек', 'человек')}</span><span>${ic('layers', 'sm')}${r.floor} этаж</span><span>${ic('pin', 'sm')}${esc(r.place)}</span><span>${ic('clock', 'sm')}Открыто 08:00–21:00</span></div>
    <p class="lead" style="max-width:68ch">${esc(r.desc)}</p>
    <div class="panel stack"><h4>Оборудование</h4><div class="row" style="gap:24px">${r.eq.map(e => `<span class="row" style="gap:8px;color:var(--color-primary-default)">${ic(EQ[e][0])}<span style="color:var(--color-text-primary)">${EQ[e][1]}</span></span>`).join('')}</div></div></div>
  <aside class="panel booking sheet" id="bookpanel">${bookingPanel(r)}</aside></div></main>${tabbar('search')}`;
};
V.success = () => {
  const b = S.last; if (!b) { go('dashboard'); return ''; }
  const r = roomById(b.room);
  return `${topbar('success')}<main class="container page"><section class="panel stack success" style="gap:20px">
    <span class="ring">${ic('checkCircle')}</span><h1>Место забронировано!</h1>
    <p class="lead">Подтверждение придёт в уведомления. Не забудьте отметиться в течение ${RULES.checkInMin} минут после начала.</p>
    <div class="details">${[['pin', 'Помещение', `${r.name}, ${r.floor} этаж, ${r.place}`], ['calendar', 'Дата', fmtLong(b.day)], ['clock', 'Время', `${range(b.from, b.to)} (${hrs(b.to - b.from)})`]].map(([i, l, v]) => `<div>${ic(i)}<div><small>${l}</small><b>${esc(v)}</b></div></div>`).join('')}</div>
    ${S.settings.remind ? alert('info', 'Напоминание включено', `Пришлём уведомление за ${RULES.checkInMin} минут до начала`) : ''}
    <div class="two" style="width:100%"><a class="btn btn-secondary" href="#dashboard">На главную</a><a class="btn btn-primary" href="#bookings" data-act="tab-active">Мои брони</a></div>
    <button class="btn btn-ghost" data-act="copycal">${ic('copy')}Скопировать для календаря</button></section></main>${tabbar('')}`;
};
V.bookings = () => {
  const t = S.tab, tab = (k, l) => `<button class="tab" role="tab" data-act="tab" data-k="${k}" aria-selected="${t === k}">${l}</button>`;
  const open = S.bookings.find(b => !b.checked && canCheckIn(b));
  const row = b => { const r = roomById(b.room), d = dayDate(b.day); return `<div class="brow"><div class="date"><b>${d.getDate()}</b><small>${d.toLocaleDateString('ru-RU', { month: 'short', weekday: 'short' })}</small></div>
    <div class="info"><div class="row" style="gap:8px"><h4>${esc(r.name)}</h4>${b.result ? `<span class="badge ${b.result === 'Неявка' ? 'busy' : b.result === 'Отменено' ? 'closed' : 'free'}">${b.result}</span>` : '<span class="badge booked">Моя бронь</span>'}</div>
    <span class="row small" style="gap:6px;font-weight:500">${ic('clock', 'sm')}${esc(fmtDay(b.day))} · ${range(b.from, b.to)}</span><span class="small muted">${r.floor} этаж, ${esc(r.place)} · до ${r.cap} чел.</span></div>
    ${b.result ? '' : `<div class="row acts">${checkinBtn(b)}<button class="btn btn-ghost" data-act="cancel" data-id="${b.id}">Отменить</button></div>`}</div>`; };
  const lists = { active: S.bookings, past: S.past, cancelled: S.cancelled };
  const items = [...lists[t]].sort((a, b) => t === 'active' ? a.day - b.day || a.from - b.from : b.day - a.day);
  return `${topbar('bookings')}<main class="container page" style="gap:24px">
  <div class="row between"><h1>Мои брони</h1><a class="btn btn-primary" href="#search">${ic('plus')}Новая бронь</a></div>
  <div class="tabs" role="tablist">${tab('active', `Активные (${S.bookings.length})`)}${tab('past', `Прошедшие (${S.past.length})`)}${tab('cancelled', `Отменённые (${S.cancelled.length})`)}</div>
  ${t === 'active' && open ? alert('warning', 'Check-in открыт', `${roomById(open.room).name} — отметьтесь до ${clock(RULES.openFrom + open.from * RULES.slotMin + RULES.checkInMin)}, иначе бронь отменится`) : ''}
  ${items.length ? `<div class="list">${items.map(row).join('')}</div>` : `<div class="empty">${ic('calendar', 'lg')}<h4>${t === 'active' ? 'Активных броней нет' : 'Здесь пока пусто'}</h4>${t === 'active' ? '<a class="btn btn-primary" href="#search">Найти место</a>' : ''}</div>`}
  <p class="row caption" style="gap:6px">${ic('info', 'sm')}Активных броней: ${activeCount()} из ${RULES.maxActive}. После ${RULES.noShowBlock} неявок бронирование блокируется на 7 дней (сейчас: ${S.noShows}).</p></main>${tabbar('bookings')}`;
};
V.notifications = () => {
  const kinds = { info: ['info', 'info'], error: ['xCircle', 'error'], fav: ['bell', 'primary'], success: ['checkCircle', 'success'], warning: ['alert', 'warning'] };
  const list = S.notes.filter(n => S.ntab === 'all' || n.unread), unread = S.notes.filter(n => n.unread).length;
  return `${topbar('notifications')}<main class="narrow page" style="gap:24px">
  <div class="row between"><h1>Уведомления</h1><button class="btn btn-ghost" data-act="readall"${unread ? '' : ' disabled'}>${ic('check')}Прочитать все</button></div>
  <div class="tabs" role="tablist"><button class="tab" role="tab" data-act="ntab" data-k="all" aria-selected="${S.ntab === 'all'}">Все</button><button class="tab" role="tab" data-act="ntab" data-k="unread" aria-selected="${S.ntab === 'unread'}">Непрочитанные (${unread})</button></div>
  ${list.length ? `<div class="list">${list.map(n => { const [i, c] = kinds[n.kind]; return `<a class="note${n.unread ? ' unread' : ''}" href="#${n.link}" data-act="note" data-id="${n.id}" style="color:inherit;text-decoration:none"><span class="ib" style="background:var(--color-${c}-subtle);color:var(--color-${c === 'primary' ? 'primary-default' : c + '-text'})">${ic(i)}</span><span class="txt"><b>${esc(n.title)}</b><span class="small muted">${esc(n.msg)}</span></span><span class="caption" style="white-space:nowrap">${esc(n.when)}</span>${n.unread ? '<span class="udot"></span>' : ''}</a>`; }).join('')}</div>` : `<div class="empty">${ic('bell', 'lg')}<h4>Всё прочитано</h4></div>`}
  </main>${tabbar('')}`;
};
V.profile = () => {
  const u = S.user, done = S.past.filter(p => p.result === 'Отмечено');
  const set = (k, l, d) => `<label class="setting"><span><b style="font:var(--text-label-lg);display:block">${l}</b><span class="small muted">${d}</span></span><span class="toggle"><input type="checkbox" data-act="setting" data-k="${k}"${S.settings[k] ? ' checked' : ''} aria-label="${l}"></span></label>`;
  return `${topbar('profile')}<main class="container page"><div class="profile">
  <section class="panel pcard"><span class="avatar xl">${esc(initials(u.name))}</span><h3>${esc(u.name)}</h3><p class="small muted">${esc(u.email)}</p><div class="row" style="justify-content:center"><span class="tag">${esc(u.fac)}</span></div>
    <div class="row" style="gap:28px;justify-content:center;padding-block:8px">${[[S.bookings.length + S.past.length, 'брони'], [String(done.reduce((s, p) => s + (p.to - p.from), 0) / 2).replace('.', ',') + ' ч', 'учёбы'], [S.noShows, plural(S.noShows, 'неявка', 'неявки', 'неявок')]].map(([n, l]) => `<div><b style="font:var(--text-h4);display:block">${n}</b><span class="caption">${l}</span></div>`).join('')}</div>
    <button class="btn btn-ghost" data-act="logout">${ic('logout')}Выйти из аккаунта</button></section>
  <form class="stack" id="profile" style="gap:24px"><h1>Профиль и настройки</h1>
    <section class="panel stack"><h4>Личные данные</h4><div class="two"><label class="field"><span>Имя и фамилия</span><div class="control">${ic('user')}<input class="input" name="name" value="${esc(u.name)}" required></div></label>
      <label class="field"><span>Email</span><input class="input" value="${esc(u.email)}" disabled><small class="help">Email нельзя изменить</small></label></div>
      <label class="field"><span>Факультет</span><select class="select" name="fac">${['Школа цифровых технологий', 'Школа экономики и менеджмента', 'Школа права и госуправления'].map(x => `<option${x === u.fac ? ' selected' : ''}>${x}</option>`).join('')}</select></label></section>
    <section class="panel stack" style="gap:8px"><h4>Уведомления</h4>${set('remind', `Напоминание за ${RULES.checkInMin} минут`, 'Перед началом каждой брони')}${set('fav', 'Освободилось избранное место', 'Когда место из избранного становится свободным')}${set('email', 'Письма на email', 'Дублировать уведомления на почту')}</section>
    <section class="panel stack"><h4>Внешний вид</h4><label class="setting"><span class="row"><span class="iconbtn">${ic('moon')}</span><span><b style="font:var(--text-label-lg);display:block">Тёмная тема</b><span class="small muted">Удобно вечером в библиотеке</span></span></span><span class="toggle"><input type="checkbox" data-act="theme"${isDark() ? ' checked' : ''} aria-label="Тёмная тема"></span></label>
      <fieldset class="row" style="border:0;padding:0;margin:0"><legend class="sr">Язык</legend><b style="font:var(--text-label-lg)">Язык:</b><label class="check"><input type="radio" name="lang" checked> Русский</label><label class="check" style="opacity:.55"><input type="radio" name="lang" disabled> Қазақша (скоро)</label><label class="check" style="opacity:.55"><input type="radio" name="lang" disabled> English (скоро)</label></fieldset></section>
    <div class="row" style="justify-content:flex-end"><a class="btn btn-secondary" href="#dashboard">Отмена</a><button class="btn btn-primary" type="submit">Сохранить изменения</button></div></form></div></main>${tabbar('profile')}`;
};
V.admin = () => {
  const st = ROOMS.map(r => ({ r, s: status(r), load: Math.round(slotsOf(r, 0).filter(Boolean).length / SLOTS * 100) }));
  const busy = st.filter(x => x.s.k !== 'free' && x.s.k !== 'closed').length, free = st.filter(x => x.s.k === 'free').length;
  const avg = Math.round(st.filter(x => !x.r.closed).reduce((s, x) => s + x.load, 0) / st.filter(x => !x.r.closed).length);
  const max = Math.max(...LOAD.map(l => l[1]));
  return `<div class="admin"><aside class="side"><a class="logo" href="#admin"><span class="mark">${ic('layers')}</span><span>StudySpace<br><span class="caption">Администратор</span></span></a>
    ${[['home', 'Обзор', true], ['layers', 'Помещения'], ['calendar', 'Бронирования'], ['users', 'Пользователи'], ['settings', 'Правила'], ['chart', 'Статистика']].map(([i, l, a]) => `<a href="#admin"${a ? ' aria-current="page"' : ' aria-disabled="true" title="Раздел в разработке"'}>${ic(i)}${l}</a>`).join('')}
    <a href="#landing" data-act="logout" style="margin-top:24px">${ic('logout')}Выйти</a></aside>
  <main class="page" style="padding-inline:clamp(16px,3vw,40px)"><div class="row between"><div><h1>Обзор</h1><p class="muted">${esc(fmtLong(0))} · обновлено в ${pad(Math.floor(NOW_MIN / 60))}:${pad(NOW_MIN % 60)}</p></div>
    <div class="row"><button class="btn btn-secondary" data-act="export">${ic('copy')}Скопировать отчёт (CSV)</button><a class="btn btn-ghost" href="#landing" data-act="logout">Выйти</a></div></div>
  <div class="kpis">${[['Загрузка сегодня', avg + '%', 'средняя по открытым помещениям', 'layers', 'primary'], ['Занято сейчас', busy, `из ${ROOMS.length} помещений`, 'calendar', 'info'], ['Свободно сейчас', free, plural(free, 'помещение', 'помещения', 'помещений'), 'checkCircle', 'success'], ['Закрыто', st.filter(x => x.r.closed).length, 'на обслуживании или мероприятии', 'alert', 'warning']].map(([l, n, d, i, c]) => `<div class="panel kpi"><div class="row between"><span class="small muted" style="font-weight:500">${l}</span><span class="iconbtn" style="width:32px;height:32px;background:var(--color-${c}-subtle);color:var(--color-${c === 'primary' ? 'primary-default' : c + '-text'})">${ic(i, 'sm')}</span></div><b>${n}</b><span class="caption">${d}</span></div>`).join('')}</div>
  <section class="panel stack"><div><h4>Загрузка по часам, %</h4><p class="small muted">Пик в 12:00–14:00 — ${max}% помещений заняты (данные за прошлую неделю)</p></div>
    <div class="bars" role="img" aria-label="Загрузка по часам: пик ${max}% в 12:00">${LOAD.map(([h, v]) => `<div class="bar${v >= 90 ? ' peak' : ''}"><span>${v}</span><div style="height:${v / max * 100}%"></div><small>${h}</small></div>`).join('')}</div></section>
  <section class="panel stack"><div class="row between"><h4>Помещения</h4><span class="caption">Закрытие сразу скрывает помещение из свободных у студентов</span></div><div class="tbl-wrap"><table>
    <thead><tr><th>Помещение</th><th>Этаж</th><th class="num">Мест</th><th>Статус</th><th>Загрузка</th><th></th></tr></thead>
    <tbody>${st.map(({ r, s, load }) => `<tr><td style="font-weight:600">${esc(r.name)}</td><td>${r.floor} этаж</td><td class="num">${r.cap}</td><td>${badge(s)}</td><td><span class="prog${load > 70 ? ' hot' : ''}"><span><i style="width:${load}%"></i></span>${load}%</span></td>
      <td style="text-align:right"><button class="btn ${r.closed ? 'btn-secondary' : 'btn-ghost'}" data-act="toggleroom" data-id="${r.id}">${r.closed ? 'Открыть' : 'Закрыть'}</button></td></tr>`).join('')}</tbody></table></div></section></main></div>`;
};
V.notfound = () => `${topbar('')}<main class="container page"><div class="empty"><h2>Страница не найдена</h2><a class="btn btn-primary" href="#${S.user ? 'dashboard' : 'landing'}">На главную</a></div></main>`;

/* ---------- router ---------- */
const PROTECTED = ['dashboard', 'search', 'success', 'bookings', 'notifications', 'profile'];
function go(v) { if (location.hash.slice(1) === v) render(); else location.hash = v; }
function render() {
  let v = location.hash.slice(1) || 'landing';
  const base = v.startsWith('room-') ? 'room' : v;
  if (S.user && S.user.role === 'admin' && base !== 'admin' && base !== 'landing') v = 'admin';
  else if (!S.user && (PROTECTED.includes(base) || base === 'admin')) { S.after = v; S.loginError = null; v = 'login'; }
  else if (S.user && (base === 'login' || base === 'register')) v = 'dashboard';
  else if (base === 'admin' && (!S.user || S.user.role !== 'admin')) v = 'dashboard';
  if (location.hash.slice(1) !== v && location.hash) { history.replaceState(null, '', '#' + v); }
  const b = v.startsWith('room-') ? 'room' : v;
  const html = b === 'room' ? V.room(v.slice(5)) : (V[b] || V.notfound)();
  if (html) app.innerHTML = html;
  document.body.classList.toggle('has-tabbar', !!S.user && S.user.role !== 'admin');
  document.title = `StudySpace — ${({ landing: 'бронирование учебных пространств', login: 'вход', register: 'регистрация', dashboard: 'главная', search: 'поиск', room: 'помещение', success: 'бронь подтверждена', bookings: 'мои брони', notifications: 'уведомления', profile: 'профиль', admin: 'администратор' })[b] || 'страница'}`;
  window.scrollTo(0, 0);
}
addEventListener('hashchange', render);

/* ---------- feedback ---------- */
let tt; function toast(msg) { toastRoot.innerHTML = `<div class="toast" role="status">${esc(msg)}</div>`; clearTimeout(tt); tt = setTimeout(() => { toastRoot.innerHTML = ''; }, 2800); }
function modal(html) { modalRoot.innerHTML = `<div class="overlay" data-act="closemodal"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="mt">${html}</div></div>`; modalRoot.querySelector('.modal button:last-of-type, .modal button')?.focus(); }
const closeModal = () => { modalRoot.innerHTML = ''; };
addEventListener('keydown', e => { if (e.key === 'Escape' && modalRoot.innerHTML) closeModal(); });

function refreshPanel() { const r = roomById(S.sel.room), p = document.getElementById('bookpanel'); if (r && p) p.innerHTML = bookingPanel(r); }
function pickSlot(i) {
  const s = S.sel;
  if (s.a !== null && i === s.b && s.b - s.a < RULES.maxSlots) s.b++;
  else if (s.a !== null && i === s.a - 1 && s.b - s.a < RULES.maxSlots) s.a--;
  else if (s.a !== null && (i === s.b || i === s.a - 1)) { toast('Одна бронь — не больше 3 часов подряд'); return; }
  else if (s.a !== null && i === s.b - 1 && s.b - s.a > 1) s.b--;
  else if (s.a !== null && i === s.a && s.b - s.a > 1) s.a++;
  else if (s.a !== null && i >= s.a && i < s.b) { s.a = null; s.b = null; }
  else { s.a = i; s.b = i + 1; }
  refreshPanel();
}
function confirmBooking() {
  const s = S.sel, r = roomById(s.room);
  modal(`<div class="row between"><h3 id="mt">Подтвердите бронь</h3><button class="iconbtn" style="background:none" data-act="closemodal" aria-label="Закрыть">${ic('close')}</button></div>
    <div class="details">${[['pin', 'Помещение', `${r.name}, ${r.floor} этаж`], ['calendar', 'Дата', fmtDay(s.day)], ['clock', 'Время', `${range(s.a, s.b)} (${hrs(s.b - s.a)})`]].map(([i, l, v]) => `<div>${ic(i)}<div><small>${l}</small><b>${esc(v)}</b></div></div>`).join('')}</div>
    <label class="check"><input type="checkbox" id="agree" checked> Отмечусь в течение ${RULES.checkInMin} минут после начала</label>
    <div class="row" style="justify-content:flex-end"><button class="btn btn-secondary" data-act="closemodal">Отмена</button><button class="btn btn-primary" data-act="confirm">Подтвердить</button></div>`);
}

/* ---------- events ---------- */
document.addEventListener('click', e => {
  const sc = e.target.closest('[data-scroll]');
  if (sc) { e.preventDefault(); const go2 = () => document.getElementById(sc.dataset.scroll)?.scrollIntoView({ behavior: 'smooth' }); if ((location.hash.slice(1) || 'landing') !== 'landing') { location.hash = 'landing'; setTimeout(go2, 50); } else go2(); return; }
  const el = e.target.closest('[data-act]'); if (!el) return;
  const act = el.dataset.act, id = el.dataset.id;
  if (act === 'closemodal') { if (e.target === el || el.tagName === 'BUTTON') closeModal(); return; }
  switch (act) {
    case 'find': go(S.user ? 'search' : 'login'); if (!S.user) S.after = 'search'; break;
    case 'forgot': e.preventDefault(); toast('Ссылка для сброса пароля придёт на университетскую почту — в демо письма не отправляются'); break;
    case 'fav': e.preventDefault(); S.favs.has(id) ? S.favs.delete(id) : S.favs.add(id); toast(S.favs.has(id) ? 'Добавлено в избранное' : 'Убрано из избранного');
      if (document.getElementById('results')) document.getElementById('results').innerHTML = resultsHTML(); else render(); break;
    case 'chip': { const k = el.dataset.k; S.f.chips.has(k) ? S.f.chips.delete(k) : S.f.chips.add(k); el.setAttribute('aria-pressed', S.f.chips.has(k)); el.innerHTML = (S.f.chips.has(k) ? ic('check', 'sm') : '') + el.textContent; document.getElementById('results').innerHTML = resultsHTML(); break; }
    case 'reset': S.f = { q: '', floor: '', type: '', cap: '', eq: new Set(), chips: new Set(), sort: 'free' }; render(); break;
    case 'day': S.sel.day = Math.max(0, Math.min(RULES.daysAhead - 1, S.sel.day + +el.dataset.d)); S.sel.a = S.sel.b = null; refreshPanel(); break;
    case 'slot': pickSlot(+el.dataset.i); break;
    case 'book': if (!S.user) { S.after = 'room-' + S.sel.room; go('login'); break; }
      if (activeCount() >= RULES.maxActive) { S.showLimit = true; refreshPanel(); break; }    // if activeBookings < 2 → modal, else limit
      S.showLimit = false; confirmBooking(); break;
    case 'hidelimit': S.showLimit = false; refreshPanel(); break;
    case 'confirm': { if (!document.getElementById('agree').checked) { toast('Подтвердите, что отметитесь вовремя'); break; }
      const s = S.sel, b = { id: 'b' + Date.now(), room: s.room, day: s.day, from: s.a, to: s.b, checked: false };
      S.bookings.push(b); S.last = b; s.a = s.b = null; closeModal();
      S.notes.unshift({ id: 'n' + Date.now(), kind: 'success', title: 'Бронь подтверждена', msg: `${roomById(b.room).name} · ${fmtDay(b.day)}, ${range(b.from, b.to)}`, when: 'Только что', unread: true, link: 'bookings' });
      go('success'); break; }
    case 'cancel': { const b = S.bookings.find(x => x.id === id); if (!b) break; const r = roomById(b.room);
      modal(`<h3 id="mt">Отменить бронь?</h3><p class="muted">${esc(r.name)} · ${esc(fmtDay(b.day))}, ${range(b.from, b.to)}. Слот снова станет доступен другим студентам.</p><div class="row" style="justify-content:flex-end"><button class="btn btn-secondary" data-act="closemodal">Оставить</button><button class="btn btn-danger" data-act="docancel" data-id="${b.id}">Отменить бронь</button></div>`); break; }
    case 'docancel': { const i = S.bookings.findIndex(x => x.id === id); if (i < 0) break; const [b] = S.bookings.splice(i, 1); S.cancelled.unshift({ ...b, result: 'Отменено' }); closeModal(); toast('Бронь отменена'); render(); break; }
    case 'checkin': { const b = S.bookings.find(x => x.id === id); if (b) { b.checked = true; toast('Вы отметились — приятной учёбы!'); render(); } break; }
    case 'tab': S.tab = el.dataset.k; render(); break;
    case 'tab-active': S.tab = 'active'; break;
    case 'ntab': S.ntab = el.dataset.k; render(); break;
    case 'readall': S.notes.forEach(n => { n.unread = false; }); render(); break;
    case 'note': { const n = S.notes.find(x => x.id === id); if (n) n.unread = false; break; }
    case 'copycal': { const b = S.last, r = roomById(b.room); const txt = `StudySpace: ${r.name}, ${fmtLong(b.day)}, ${range(b.from, b.to)}, ${r.place}`;
      navigator.clipboard?.writeText(txt).then(() => toast('Скопировано — вставьте в свой календарь'), () => toast(txt)); break; }
    case 'export': { const rows = [['Помещение', 'Этаж', 'Мест', 'Статус', 'Загрузка %'], ...ROOMS.map(r => [r.name, r.floor, r.cap, status(r).label, Math.round(slotsOf(r, 0).filter(Boolean).length / SLOTS * 100)])];
      const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
      navigator.clipboard?.writeText(csv).then(() => toast('Отчёт скопирован в буфер обмена (CSV)'), () => toast('Браузер не дал доступ к буферу обмена')); break; }
    case 'toggleroom': { const r = roomById(id); r.closed = !r.closed; toast(r.closed ? `${r.name} закрыто для бронирования` : `${r.name} снова открыто`); render(); break; }
    case 'logout': e.preventDefault(); S.user = null; S.after = null; toast('Вы вышли из аккаунта'); go('landing'); break;
  }
});
document.addEventListener('change', e => {
  const el = e.target;
  if (el.dataset.act === 'theme') { theme = el.checked ? 'dark' : 'light'; try { localStorage.setItem('ss-theme', theme); } catch (err) { /* ignore */ } applyTheme(); return; }
  if (el.dataset.act === 'setting') { S.settings[el.dataset.k] = el.checked; toast('Настройка сохранена'); return; }
  const f = el.dataset.f; if (!f) return;
  if (f === 'eq') el.checked ? S.f.eq.add(el.value) : S.f.eq.delete(el.value); else S.f[f] = el.value;
  document.getElementById('results').innerHTML = resultsHTML();
});
document.addEventListener('input', e => { if (e.target.dataset.f === 'q') { S.f.q = e.target.value; document.getElementById('results').innerHTML = resultsHTML(); } });
document.addEventListener('submit', e => {
  e.preventDefault();
  const fm = e.target, d = Object.fromEntries(new FormData(fm));
  if (fm.id === 'login') {
    const email = (d.email || '').trim().toLowerCase(); S.loginEmail = email;
    if (!email.endsWith(RULES.domain) || email.length <= RULES.domain.length) { S.loginError = `Проверьте адрес: нужен университетский email ${RULES.domain}`; render(); return; }
    if ((d.pass || '').length < 6) { S.loginError = 'Пароль должен быть не короче 6 символов'; render(); return; }
    const admin = email === 'admin' + RULES.domain;
    const nm = admin ? 'Елена Администратор' : email === 'a.nurlanova' + RULES.domain ? 'Айгерим Нурланова' : email.split('@')[0].split(/[._-]/).filter(Boolean).map(w => w[0].toUpperCase() + w.slice(1)).reverse().join(' ');
    S.user = { name: nm, email, fac: 'Школа цифровых технологий', role: admin ? 'admin' : 'student' }; S.loginError = null;
    const to = admin ? 'admin' : S.after || 'dashboard'; S.after = null; go(to); return;
  }
  if (fm.id === 'register') {
    const errs = [];
    if ((d.name || '').trim().split(/\s+/).length < 2) errs.push('укажите имя и фамилию');
    if (!(d.email || '').toLowerCase().endsWith(RULES.domain)) errs.push(`email должен заканчиваться на ${RULES.domain}`);
    if ((d.pass || '').length < 6) errs.push('пароль от 6 символов');
    if (!d.agree) errs.push('примите правила бронирования');
    if (errs.length) { document.getElementById('reg-err').innerHTML = alert('error', 'Проверьте форму', errs.join(', ').replace(/^./, c => c.toUpperCase())); return; }
    S.user = { name: d.name.trim(), email: d.email.trim().toLowerCase(), fac: d.fac, role: 'student' }; toast('Аккаунт создан'); const to = S.after || 'dashboard'; S.after = null; go(to); return;
  }
  if (fm.id === 'quick') { S.f = { ...S.f, q: d.q || '', floor: d.floor || '', type: d.type || '', chips: new Set() }; go('search'); return; }
  if (fm.id === 'profile') { if (!(d.name || '').trim()) { toast('Имя не может быть пустым'); return; } S.user.name = d.name.trim(); S.user.fac = d.fac; toast('Изменения сохранены'); render(); }
});

render();
}
