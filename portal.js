'use strict';

const staff = [
  ['Учебный центр', [
    ['study', 'Учёба', 'Курсы, темы, лекции и экзамены'],
    ['lectures', 'Лекции', 'Материалы курсов и прогресс просмотра'],
    ['reatt', 'Переаттестация', 'Назначенные тесты, сроки и попытки']
  ]],
  ['Рапорты и выплаты', [
    ['promo', 'Повышение', 'Ступени званий и рапорт на повышение'],
    ['reports', 'Отчёты', 'Еженедельный отчёт и история отправок'],
    ['forms', 'Бланки', 'Формы рапортов и отчётов'],
    ['premiums', 'Премии', 'Выплаты по неделям'],
    ['docs', 'База', 'Документы и инструкции']
  ]]
];

const lead = [
  ['Рапорты и состав', [
    ['queue', 'Рапорты', 'Проверка рапортов на повышение'],
    ['week', 'Неделя', 'Проверка еженедельных отчётов и сводка'],
    ['violations', 'Нарушения', 'Сроки и пропущенные отчёты'],
    ['staff', 'Состав', 'Учёт сотрудников и должностей'],
    ['people', 'Личные дела', 'Карточки и история событий'],
    ['users', 'Люди и роли', 'Назначение прав и ведение профилей']
  ]],
  ['Обучение и контроль', [
    ['review', 'Проверка', 'Попытки экзаменов и переаттестаций'],
    ['courses', 'Курсы', 'Темы, лекции и экзамены в составе курса'],
    ['edit-lectures', 'Лекции', 'Редактор учебных материалов'],
    ['exams', 'Конструктор', 'Экзамены и параметры сдачи'],
    ['bank', 'Банк вопросов', 'Переаттестация и экзамены'],
    ['access', 'Доступ к тестам', 'Назначения, сроки и лимиты попыток'],
    ['analytics', 'Аналитика', 'Результаты по вопросам и темам'],
    ['laws', 'Законодательство', 'Сверка документов и история'],
    ['bases', 'Сводка баз', 'Состояние баз вопросов'],
    ['media', 'Изображения', 'Материалы к вопросам']
  ]],
  ['Управление', [
    ['budget', 'Бюджет', 'Поступления, расходы и остаток фонда'],
    ['payouts', 'Таблицы выплат', 'Оклады, планы и параметры премий'],
    ['audit', 'Журнал', 'Действия в демонстрационной версии'],
    ['settings', 'Параметры', 'Настройки портала и правил']
  ]]
];

const byId = Object.fromEntries([...staff, ...lead].flatMap(([, pages]) => pages.map(page => [page[0], page])));
const types = { promo: 'Рапорт на повышение', weekly: 'Еженедельный отчёт' };
const statuses = { pending: 'На проверке', accepted: 'Принят', rejected: 'Отклонён' };
const demo = true;
const demoRate = Object.freeze({ 'Учебная лекция': 5, 'Отработка задания': 10 });
const defaultState = () => ({ profile: { name: '', staticId: '', rank: '' }, drafts: {}, reports: [], audit: [], mode: 'staff', access: { staff: false, lead: false, owner: false }, actions: [], queue: [], users: [], catalog: [] });
const storageKey = 'rmrp-vp-prototype-1';
let state = defaultState();
try {
  const previous = demo ? localStorage.getItem(storageKey) : null;
  if (previous) state = { ...state, ...JSON.parse(previous) };
} catch {}
let timer;
const select = (selector) => document.querySelector(selector);
const main = select('#main');
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]);
const date = (value) => new Intl.DateTimeFormat('ru-RU',{dateStyle:'medium',timeStyle:'short'}).format(new Date(value));
const route = () => location.hash.slice(2) || '';
const heading = (title, desc = '') => `<h1>${esc(title)}</h1>${desc ? `<p class="subtitle desc">${esc(desc)}</p>` : ''}`;
const button = (url, label, primary = false) => `<a class="btn${primary ? ' primary' : ''}" href="#/${url}">${esc(label)}</a>`;
const empty = (message) => `<p class="empty">${esc(message)}</p>`;
const badge = (status) => `<span class="status ${esc(status)}">${esc(statuses[status])}</span>`;
const previewNote = 'В макете оба режима доступны в одном браузере. Сохраняются только данные этого браузера.';

function notify(message) {
  const note = select('#notice');
  clearTimeout(timer);
  note.textContent = message;
  note.hidden = false;
  timer = setTimeout(() => { note.hidden = true; }, 3300);
}

async function api(path, data) {
  const response = await fetch('/api/' + path, data ? {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  } : {});
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || 'Не удалось связаться с порталом.');
  return result;
}

async function refresh() {
  if (demo) return;
  const current = await api('state');
  state = { ...state, ...current };
  if (!state.access.lead) state.mode = 'staff';
}

function save() {
  if (!demo) return false;
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

function log(message) {
  state.audit.unshift({ message, time: Date.now() });
  state.audit = state.audit.slice(0, 50);
}

function setMenu(open) {
  select('#side').classList.toggle('open', open);
  select('#menu').setAttribute('aria-expanded', String(open));
}

function setMode(mode) {
  if (mode === 'lead' && !demo && !state.access.lead) return;
  state.mode = mode;
  save();
  if (route()) location.hash = '#/';
  else render();
}

function navigation(current) {
  const active = current.startsWith('course/') ? 'study' : current.startsWith('new/') ? (current.endsWith('promo') ? 'promo' : 'reports') : current;
  const groups = !demo && !state.access.staff ? [] : state.mode === 'lead' ? lead : staff;
  select('#nav').innerHTML = `<a href="#/" ${active === '' ? 'aria-current="page"' : ''}>Главная</a>`
    + groups.map(([label, pages]) => `<div class="group">${esc(label)}</div>${pages.map(([id, name]) => `<a href="#/${id}" ${active === id ? 'aria-current="page"' : ''}>${esc(name)}</a>`).join('')}`).join('');
  const allowed = false;
  select('.modes').hidden = !allowed;
  document.querySelectorAll('[data-mode]').forEach((item) => item.setAttribute('aria-pressed', String(item.dataset.mode === state.mode)));
}

function tiles(ids) {
  return `<div class="grid">${ids.map((id) => {
    const [, name, desc] = byId[id];
    return `<a href="#/${id}" class="card tile"><h3>${esc(name)}</h3><p>${esc(desc)}</p></a>`;
  }).join('')}</div>`;
}

function home() {
  if (!demo && !state.access.staff) {
    main.innerHTML = heading('Кабинет сотрудника') + `<section class="card"><h2>Ожидает назначения роли</h2>
    <p>Заполните профиль. После назначения роли здесь откроются разделы сотрудника.</p>
    ${button('profile', 'Заполнить профиль', true)}</section>`;
    return;
  }
  const isLead = state.mode === 'lead';
  main.innerHTML = `<section class="hero"><p class="kicker">${demo ? 'Предпросмотр портала' : 'Военная полиция RMRP'}</p>
    <h1>${isLead ? 'Панель руководства' : 'Кабинет сотрудника'}</h1>
    <p class="subtitle">${isLead ? 'Откройте очередь и проверьте рапорт, отправленный из кабинета сотрудника.' : 'Подготовьте рапорт на повышение или сдайте еженедельный отчёт.'}</p>
    <div class="actions">${isLead ? button('queue', 'Открыть рапорты', true) + button('week', 'Отчёты за неделю') : button('new/promo', 'Создать рапорт', true) + button('reports', 'Мои отчёты')}</div></section>
    ${demo ? `<p class="preview-note">${previewNote} <a href="/">Рабочий портал</a></p>` : '<p class="preview-note"><a href="/demo/">Демонстрационный режим</a></p>'}<h2>Разделы</h2>${tiles((isLead ? lead : staff).flatMap(([, pages]) => pages.map(([id]) => id)))}`;
}

function profile() {
  const p = state.profile;
  main.innerHTML = heading('Мой профиль', 'Имя, статик и звание подставляются в новые документы.') + `
    <form id="profile-form" class="card">
    <div class="fields"><label>Имя Фамилия<input name="name" required maxlength="80" value="${esc(p.name)}" placeholder="Алексей Орлов"></label>
    <label>Статик<input name="staticId" required maxlength="32" value="${esc(p.staticId)}" placeholder="12345"></label>
    <label>Звание<input name="rank" required maxlength="45" value="${esc(p.rank)}" placeholder="Сержант"></label></div>
    <div class="actions"><button class="btn primary">Сохранить профиль</button></div></form>`;
  select('#profile-form').onsubmit = async (event) => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.target));
    const profile = Object.fromEntries(Object.entries(values).map(([key, value]) => [key, value.trim()]));
    if (Object.values(profile).some(value => !value)) {
      notify('Заполните все поля профиля');
      return;
    }
    try {
      if (!demo) await api('profile', profile);
      state.profile = profile;
      notify(!demo || save() ? 'Профиль сохранён' : 'Профиль сохранён до закрытия страницы');
    } catch (error) {
      notify(error.message);
    }
  };
}

function listReports(kind, reviewing = false) {
  const list = (reviewing && !demo ? state.queue : state.reports).filter(item => item.kind === kind);
  if (reviewing) list.sort((a,b) => Number(b.status === 'pending') - Number(a.status === 'pending') || b.sentAt - a.sentAt);
  if (!list.length) return empty(reviewing ? 'В очереди пока нет документов.' : 'Вы ещё не отправляли документы этого типа.');
  return `<div class="scroll"><table><thead><tr><th>Документ</th><th>Статус</th><th>Баллы</th></tr></thead><tbody>
    ${list.map(item => `<tr><td><a href="#/record/${item.id}">${esc(reviewing ? item.profile.name : item.period)}</a><br><span class="muted">${date(item.sentAt)}</span></td><td>${badge(item.status)}</td><td>${points(item.rows, item.kind)}</td></tr>`).join('')}</tbody></table></div>`;
}

let reference;
const courseLink = (course) => `<a href="#/course/${course.id}">${esc(course.title)}</a>`;
const external = (url, label) => `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`;
const workGroups = { main: 'Основная отчётность', extra: 'Дополнительная отчётность', gu: 'Работа ГУ ВП' };

function promotionCourses(rank) {
  const { all, by_rank: byRank } = reference.promo.courses;
  const ids = new Set([...all, ...(byRank[rank] || [])].map(String));
  return reference.study.courses.filter(course => ids.has(course.id));
}

function promotionSummary(rows, rank) {
  const step = reference.promo.ladder.find(item => item.rank.toLowerCase() === rank.trim().toLowerCase());
  if (!step) return empty('Для текущего звания в источнике нет ступени повышения.');
  const total = points(rows, 'promo');
  const counts = new Map();
  for (const row of rows) counts.set(row.work, (counts.get(row.work) || 0) + (Number(row.qty) || 0));
  const items = new Map(reference.promo.items.map(item => [item.key, item]));
  const requirements = Object.entries(step.need).map(([key, need]) => {
    const name = items.get(key)?.name || key;
    const completed = counts.get(name) || 0;
    return { name, done: completed >= need, completed, need };
  });
  const missing = Math.max(0, step.points - total);
  const courses = promotionCourses(step.rank);
  return `<h3>${esc(step.rank)} → ${esc(step.to)}</h3><p>${total} из ${step.points} баллов${missing ? ' · осталось ' + missing : ''}</p>
    ${requirements.length ? `<ul class="requirements">${requirements.map(req =>
      `<li class="${req.done ? 'done' : ''}">${esc(req.name)} · ${req.completed}/${req.need} ${req.done ? '(выполнено)' : ''}</li>`).join('')}</ul>` : ''}
    ${courses.length ? `<p class="muted">Обязательные курсы: ${courses.map(courseLink).join(', ')}. Прохождение проверяет руководство.</p>` : ''}`;
}

function promotionRules() {
  const promo = reference.promo;
  const items = new Map(promo.items.map(item => [item.key, item]));
  const ladder = promo.ladder.map(step => {
    const required = Object.entries(step.need).map(([key, qty]) => esc(items.get(key)?.name || key) + ' × ' + qty);
    const courses = promotionCourses(step.rank).map(courseLink);
    return `<tr><th scope="row">${esc(step.rank)} → ${esc(step.to)}</th><td>${step.points}</td><td>${required.join('<br>') || '—'}</td><td>${courses.join('<br>') || '—'}</td></tr>`;
  }).join('');
  const catalog = Object.entries(workGroups).map(([group, name]) => {
    const actions = promo.items.filter(item => item.group === group).sort((a, b) => b.points - a.points);
    return `<details class="topic"><summary>${esc(name)} · ${actions.length}</summary><div class="scroll"><table><thead><tr><th>Работа</th><th>Баллы</th></tr></thead><tbody>${actions.map(item =>
      `<tr><td>${esc(item.name)}</td><td>${item.direct ? 'Сколько выдано' : item.points}</td></tr>`).join('')}</tbody></table></div></details>`;
  }).join('');
  const dateLabel = new Intl.DateTimeFormat('ru-RU', { timeZone: 'UTC' }).format(new Date(promo.asOf));
  const note = promo.missingPoints
    ? 'Один недостающий пункт можно закрыть ' + promo.pointsPerItem + ' баллами сверх нормы.'
    : 'Все обязательные пункты нужно выполнить. Баллы их не заменяют.';
  return `<p>${esc(note)}</p><div class="scroll"><table><thead><tr><th>Ступень</th><th>Баллы</th><th>Обязательные работы</th><th>Курсы</th></tr></thead><tbody>${ladder}</tbody></table></div>
    <h3 class="study-heading">Баллы за работы</h3>${catalog}<p class="preview-note">Правила сверены ${dateLabel}. ${external(promo.source, 'Портал ГУ ВП')}</p>`;
}

function topicCard(entry) {
  const topic = reference.study.topics[entry.slug];
  if (!topic) return `<section class="card"><h3>${esc(entry.title)}</h3><p class="muted">Материал темы не опубликован в открытом репозитории.</p></section>`;
  return `<details class="topic"><summary>${esc(entry.title)} · ${topic.lectures.length}</summary><p>${external(topic.full, 'Полный текст темы')}</p>
    <ol class="lecture-list">${topic.lectures.map(lesson => {
      const label = lesson.title.replace(/^Лекция \d+[.:]\s*/i, '');
      const parts = lesson.parts.length > 1
        ? ' · ' + lesson.parts.slice(1).map((url, i) => external(url, 'Часть ' + (i + 2))).join(' · ') : '';
      return `<li>${external(lesson.parts[0], label)}${parts}</li>`;
    }).join('')}</ol></details>`;
}

function studyPage(current) {
  const study = reference.study;
  const description = 'Учебные материалы для ролевой игры RMRP. Тексты открываются в репозитории автора.';
  if (current.startsWith('course/')) {
    const course = study.courses.find(item => item.id === current.slice(7));
    if (!course) { notFound(); return; }
    main.innerHTML = heading(course.title, description) + `<p>${button('study', 'Все курсы')}</p>${course.topics.map(topicCard).join('')}`;
    return;
  }
  if (current === 'lectures') {
    const topics = Object.entries(study.topics).map(([slug, topic]) => ({ slug, title: topic.title }));
    main.innerHTML = heading('Лекции', description) + `<p>${button('study', 'Курсы')}</p>${topics.map(topicCard).join('')}`;
    return;
  }
  const courses = (list) => `<div class="grid">${list.map(course =>
    `<a class="card tile" href="#/course/${course.id}"><h3>${esc(course.title)}</h3><p>Тем: ${course.topics.length}</p></a>`).join('')}</div>`;
  main.innerHTML = heading('Учёба', description) +
    `<p>${button('lectures', 'Все лекции', true)}</p><h2>Курсы по званиям</h2>${courses(study.courses.slice(0, 5))}
    <h2>Курсы по должностям</h2>${courses(study.courses.slice(5))}
    <p class="preview-note">${external(study.source, 'Учебное содержание исходного портала')}</p>`;
}

function promo() {
  main.innerHTML = heading('Повышение', 'Ступени званий, обязательные пункты и рапорты.') +
    `<section class="card"><h2>Рапорт на повышение</h2><p>Добавьте выполненные работы и ссылки на подтверждения. Рапорт появится в очереди руководства.</p>
    <div class="actions">${button('new/promo', state.drafts.promo ? 'Продолжить черновик' : 'Создать рапорт', true)}</div></section>
    <section class="card"><h2>Нормы повышения</h2>${promotionRules()}</section>
    <section class="card"><h2>Мои рапорты</h2>${listReports('promo')}</section>`;
}

function weekly() {
  main.innerHTML = heading('Отчёты', 'Еженедельные отчёты и результаты проверки.') +
    `<section class="card"><h2>Отчёт за неделю</h2><p>Укажите период, добавьте выполненные работы и прикрепите ссылки.</p>
    <div class="actions">${button('new/weekly', state.drafts.weekly ? 'Продолжить черновик' : 'Создать отчёт', true)}</div></section>
    <section class="card"><h2>Мои отчёты</h2>${listReports('weekly')}</section>`;
}

const works = (kind) => {
  if (kind === 'promo') return reference.promo.items;
  return demo ? Object.entries(demoRate).map(([name, points]) => ({name, points})) : state.actions;
};
const points = (rows, kind) => {
  const current = kind ? new Map(works(kind).map(work => [work.name, work.direct ? 1 : work.points])) : new Map();
  return rows.reduce((sum, row) => sum + (Number(row.qty) || 0) * (row.unitPoints ?? current.get(row.work) ?? 0), 0);
};

function rowFields(kind, row = {}) {
  const list = works(kind);
  const rule = list.find(work => work.name === row.work);
  const selectOption = (item) => `<option ${row.work === item.name ? 'selected' : ''} data-direct="${item.direct ? '1' : '0'}">${esc(item.name)}</option>`;
  const legacy = row.work && !rule ? `<option selected disabled value="">${esc(row.work)} (выберите действующую работу)</option>` : '';
  const options = kind === 'promo' ? Object.entries(workGroups).map(([group, title]) =>
    `<optgroup label="${esc(title)}">${list.filter(item => item.group === group).map(selectOption).join('')}</optgroup>`).join('') : list.map(selectOption).join('');

  return `<div class="formblock entry"><div class="fieldrow">
    <label>Выполненная работа<select name="work" required><option value="">Выберите работу</option>${legacy}${options}</select></label>
    <label><span class="qty-label">${rule?.direct ? 'Баллы' : 'Кол-во'}</span><input name="qty" type="number" min="1" max="${rule?.direct ? 1000000 : 999}" step="1" value="${esc(row.qty ?? 1)}" required></label>
    <label>Ссылка на подтверждение<input name="proof" inputmode="url" type="url" maxlength="500" value="${esc(row.proof)}" placeholder="https://"></label>
  </div><div class="actions"><button class="btn small" type="button" data-remove>Убрать пункт</button></div></div>`;
}

function getRows() {
  return [...main.querySelectorAll('.entry')].map(item => ({
    work: item.querySelector('[name=work]').value,
    qty: Number(item.querySelector('[name=qty]').value),
    proof: item.querySelector('[name=proof]').value.trim()
  }));
}

function validLink(value) {
  try { return /^https?:$/.test(new URL(value).protocol); } catch { return false; }
}

function formPage(kind) {
  if (kind === 'weekly' && !demo && !state.actions.length) {
    main.innerHTML = heading(types[kind]) + empty('Справочник работ пока пуст. После настройки баллов можно будет заполнить документ.')
      + (state.access.owner ? `<div class="actions"><button class="btn primary" id="configure">Настроить справочник</button></div>` : '');
    if (state.access.owner) select('#configure').onclick = () => { state.mode = 'lead'; location.hash = '#/settings'; };
    return;
  }
  const item = state.drafts[kind] || { period: '', rows: [{}] };
  const p = state.profile;
  const completeProfile = p.name && p.staticId && p.rank;
  main.innerHTML = heading(types[kind], 'Черновик и отправка на проверку.') + `
    <form id="report-form" novalidate>
      <section class="card"><div class="row"><h2>Данные сотрудника</h2>${button('profile', completeProfile ? 'Изменить профиль' : 'Заполнить профиль')}</div>
        <dl><dt>Имя Фамилия</dt><dd>${esc(p.name || '—')}</dd><dt>Статик</dt><dd>${esc(p.staticId || '—')}</dd><dt>Звание</dt><dd>${esc(p.rank || '—')}</dd></dl></section>
      <section class="card"><h2>Выполненные работы</h2>
        <label class="formblock">Период<input required name="period" maxlength="100" placeholder="Например, 23–29 ноября" value="${esc(item.period)}"></label>
        ${demo && kind === 'weekly' ? '<p class="muted">Пример расчёта в макете. Лекция — 5 баллов, отработка — 10 баллов.</p>' : ''}
        <div id="entries">${item.rows.map(row => rowFields(kind, row)).join('')}</div>
        <div class="row"><button class="btn" type="button" id="add-entry">Добавить работу</button><strong>Баллы <output id="points">${points(item.rows, kind)}</output></strong></div></section>
      ${kind === 'promo' ? `<section class="card" id="promo-summary" aria-live="polite">${promotionSummary(item.rows, p.rank)}</section>` : ''}
      <p id="form-error" class="error" role="alert"></p><div class="actions"><button type="button" class="btn" id="draft">Сохранить черновик</button><button class="btn primary">Отправить на проверку</button></div>
    </form>`;

  const total = () => {
    const rows = getRows();
    select('#points').value = points(rows, kind);
    if (kind === 'promo') select('#promo-summary').innerHTML = promotionSummary(rows, p.rank);
  };
  const entries = select('#entries');
  const form = select('#report-form');
  entries.addEventListener('input', (event) => {
    if (event.target.name === 'work') {
      const entry = event.target.closest('.entry');
      const direct = event.target.selectedOptions[0]?.dataset.direct === '1';
      entry.querySelector('.qty-label').textContent = direct ? 'Баллы' : 'Кол-во';
      entry.querySelector('[name=qty]').max = direct ? 1000000 : 999;
    }
    total();
  });
  entries.onclick = (event) => {
    if (!event.target.matches('[data-remove]')) return;
    event.target.closest('.entry').remove();
    if (!entries.children.length) entries.innerHTML = rowFields(kind);
    total();
  };
  select('#add-entry').onclick = () => {
    if (entries.children.length >= (kind === 'promo' ? 60 : 30)) {
      notify('Достигнуто максимальное количество строк.');
      return;
    }
    entries.insertAdjacentHTML('beforeend', rowFields(kind));
    entries.lastElementChild.querySelector('select').focus();
  };
  const values = () => ({ period: form.elements.period.value.trim(), rows: getRows() });
  const submissionId = crypto.randomUUID();
  let busy = false;
  const errorElement = select('#form-error');
  select('#draft').onclick = async () => {
    if (busy) return;
    const draft = values();
    busy = true;
    try {
      if (!demo) await api('draft', { kind, ...draft });
      state.drafts[kind] = draft;
      notify(!demo || save() ? 'Черновик сохранён' : 'Черновик сохранён до закрытия страницы');
    } catch (error) {
      errorElement.textContent = error.message;
    } finally {
      busy = false;
    }
  };
  form.onsubmit = async (event) => {
    event.preventDefault();
    if (busy) return;
    const data = values();
    if (!completeProfile) {
      errorElement.textContent = 'Заполните профиль перед отправкой. Черновик можно сохранить кнопкой ниже.';
      return;
    }
    if (!form.reportValidity()) return;
    if (!data.period || data.rows.some(row => row.proof && !validLink(row.proof))) {
      errorElement.textContent = 'Укажите период и используйте ссылки с http:// или https://.';
      return;
    }
    busy = true;
    event.submitter.disabled = true;
    try {
      if (demo) {
        const record = { ...data, id: submissionId, kind, profile: { ...p }, status: 'pending', sentAt: Date.now(), reviewNote: '' };
        record.rows = record.rows.map(row => ({ ...row, unitPoints: points([{...row, qty: 1}], kind) }));
        state.reports.unshift(record);
        delete state.drafts[kind];
        log('Отправлен документ «' + types[kind] + '»');
        save();
      } else {
        await api('report', { ...data, id: submissionId, kind });
        await refresh();
      }
      location.hash = '#/record/' + submissionId;
      notify('Документ отправлен на проверку');
    } catch (error) {
      errorElement.textContent = error.message;
    } finally {
      busy = false;
      event.submitter.disabled = false;
    }
  };
}

function queue(kind) {
  main.innerHTML = heading(kind === 'promo' ? 'Рапорты на повышение' : 'Отчёты за неделю', 'Откройте документ, чтобы проверить работы и оставить решение.') +
    `<section class="card"><h2>Очередь документов</h2>${listReports(kind, true)}</section>`;
}

function recordPage(id) {
  const item = (state.mode === 'lead' && !demo ? state.queue : state.reports).find(report => report.id === id);
  if (!item) { notFound(); return; }
  const reviewing = state.mode === 'lead';
  const back = item.kind === 'promo' ? (reviewing ? 'queue' : 'promo') : (reviewing ? 'week' : 'reports');
  const rows = item.rows.map(row => `<tr><td>${esc(row.work)}${row.proof && validLink(row.proof) ? `<br><a target="_blank" rel="noopener noreferrer" href="${esc(row.proof)}">Открыть подтверждение</a>` : ''}</td><td>${row.qty}</td><td>${points([row], item.kind)}</td></tr>`).join('');
  main.innerHTML = heading(types[item.kind], item.period) + `<section class="card"><div class="row"><h2>Данные сотрудника</h2>${badge(item.status)}</div>
    <dl><dt>Имя Фамилия</dt><dd>${esc(item.profile.name)}</dd><dt>Статик</dt><dd>${esc(item.profile.staticId)}</dd><dt>Звание</dt><dd>${esc(item.profile.rank)}</dd><dt>Отправлен</dt><dd>${date(item.sentAt)}</dd></dl></section>
    <section class="card"><h2>Выполненные работы</h2><table><thead><tr><th>Работа</th><th>Кол-во</th><th>Баллы</th></tr></thead><tbody>${rows}</tbody><tfoot><tr><th colspan="2">${demo ? 'Баллы в макете' : 'Итого баллов'}</th><td>${points(item.rows, item.kind)}</td></tr></tfoot></table></section>
    ${item.reviewNote ? `<section class="card"><h2>Комментарий руководства</h2><p>${esc(item.reviewNote)}</p></section>` : ''}
    ${reviewing && item.status === 'pending' ? `<form class="card" id="review"><h2>Решение руководства</h2><label>Комментарий<textarea name="comment" rows="3" maxlength="600"></textarea></label>
      <div class="actions"><button class="btn primary" name="decision" value="accepted">Принять</button><button class="btn" name="decision" value="rejected">Отклонить</button></div></form>` : ''}
    <div class="actions">${button(back, 'К списку')}<button type="button" class="btn" id="print">Печать или PDF</button></div>`;
  select('#print').onclick = () => window.print();
  const review = select('#review');
  if (!review) return;
  review.onsubmit = async (event) => {
    event.preventDefault();
    const status = event.submitter?.value;
    if (!['accepted', 'rejected'].includes(status)) return;
    const comment = review.elements.comment.value.trim();
    for (const button of review.querySelectorAll('button')) button.disabled = true;
    try {
      if (demo) {
        item.status = status;
        item.reviewNote = comment;
        log('Решение по документу «' + types[item.kind] + '» — ' + statuses[status].toLowerCase());
        save();
      } else {
        await api('review', { id, status, comment });
        await refresh();
      }
      notify('Решение сохранено');
      recordPage(id);
    } catch (error) {
      notify(error.message);
      for (const button of review.querySelectorAll('button')) button.disabled = false;
    }
  };
}

function users() {
  if (!state.access.owner) {
    main.innerHTML = heading('Люди и роли') + empty('Назначение ролей доступно владельцу портала.');
    return;
  }
  const options = { pending: 'Ожидает назначения', staff: 'Сотрудник', lead: 'Руководство' };
  main.innerHTML = heading('Люди и роли', 'Пользователь появится здесь после первого входа.') + (state.users.length ? state.users.map(user =>
    `<form class="card role-form" data-id="${esc(user.id)}"><div class="row"><div>
      <h2>${esc(user.display_name || 'Профиль без имени')}</h2><span class="muted">${esc([user.static_id, user.rank].filter(Boolean).join(' · '))}</span></div>
      <label>Роль<select name="role">${Object.entries(options).map(([key, label]) =>
        `<option value="${key}" ${key === user.role ? 'selected' : ''}>${label}</option>`).join('')}</select></label>
      <button class="btn">Сохранить</button></div></form>`).join('') : empty('Другие пользователи ещё не входили.'));
  main.querySelectorAll('.role-form').forEach(form => {
    form.onsubmit = (event) => {
      event.preventDefault();
      update('role', { id: form.dataset.id, role: form.elements.role.value }, event.submitter, 'Роль сохранена');
    };
  });
}

async function update(endpoint, values, submit, message) {
  submit.disabled = true;
  try {
    await api(endpoint, values);
    await refresh();
    render();
    notify(message);
  } catch (error) {
    notify(error.message);
    submit.disabled = false;
  }
}

function catalogRow(row) {
  const name = row?.name || '';
  return `<form class="card catalog-form"><div class="fields"><label>Работа<input name="name" maxlength="120" required value="${esc(name)}" ${row ? 'readonly' : ''}></label>
    <label>Баллы<input name="points" type="number" min="0" max="10000" required value="${row?.points ?? ''}"></label>
    <label class="check"><input name="active" type="checkbox" ${row?.active === 0 ? '' : 'checked'}> Доступна в отчётах</label>
    </div><div class="actions"><button class="btn ${row ? '' : 'primary'}">${row ? 'Сохранить' : 'Добавить работу'}</button></div></form>`;
}

function settings() {
  if (!state.access.owner) {
    main.innerHTML = heading('Параметры') + empty('Справочник работ редактирует владелец портала.');
    return;
  }
  main.innerHTML = heading('Справочник работ', 'Добавьте согласованные виды работ и баллы для рапортов и еженедельных отчётов.')
    + catalogRow() + (state.catalog.length ? '<h2>Добавленные работы</h2>' + state.catalog.map(catalogRow).join('') : empty('Работы пока не добавлены.'));
  main.querySelectorAll('.catalog-form').forEach(form => {
    form.onsubmit = (event) => {
      event.preventDefault();
      const { name, points, active } = form.elements;
      update('catalog', { name: name.value, points: Number(points.value), active: active.checked }, event.submitter, 'Работа сохранена');
    };
  });
}

function audit() {
  if (!demo) {
    main.innerHTML = heading('Журнал', 'Документы и результаты их проверки.') + `<section class="card">${listReports('promo', true)}</section><section class="card">${listReports('weekly', true)}</section>`;
    return;
  }
  main.innerHTML = heading('Журнал', 'Отправки и решения в этом браузере.') + `<section class="card">${state.audit.length ? `<div class="scroll"><table><thead><tr><th>Действие</th><th>Дата</th></tr></thead><tbody>${state.audit.map(item => `<tr><td>${esc(item.message)}</td><td>${date(item.time)}</td></tr>`).join('')}</tbody></table></div>` : empty('Действий пока нет.')}</section>`;
}

function notFound() {
  main.innerHTML = heading('Страница не найдена') + button('', 'На главную');
}

function render() {
  reattCleanup();
  const current = route();
  navigation(current);
  const hubRoutes = ['', 'promo', 'study', 'lectures'];
  if (!hubRoutes.includes(current) && !current.startsWith('course/')) {
    location.replace('https://vp-rmrp-service-portal.knitalbum4096.chatgpt.site/#/' + current);
    return;
  }
  if (!current) {
    select('.modes').hidden = true;
    main.innerHTML = heading('Портал Военной полиции RMRP', 'Нормы повышения и учебные материалы. Для отправки рапортов, переаттестации и работы руководства откройте личный кабинет.')
      + '<div class="actions"><a class="btn primary" href="https://vp-rmrp-service-portal.knitalbum4096.chatgpt.site/">Открыть личный кабинет</a></div><br>'
      + tiles(['promo','study','lectures']);
    return;
  }
  if (current === 'profile') { profile(); return; }
  if (!demo && !state.access.staff) { home(); return; }
  if (!demo && state.mode === 'lead' && current === 'users') { users(); return; }
  if (!demo && state.mode === 'lead' && current === 'settings') { settings(); return; }
  if (current === 'reatt' || current.startsWith('reatt/') || ['access','review','bank'].includes(current)) { reattPage(current); return; }
  if (current === 'promo') { promo(); return; }
  if (current === 'study' || current === 'lectures' || current.startsWith('course/')) { studyPage(current); return; }
  if (current === 'reports') { weekly(); return; }
  if (current === 'new/promo' || current === 'new/weekly') { formPage(current.split('/')[1]); return; }
  if (current.startsWith('record/')) { recordPage(current.slice(7)); return; }
  if (current === 'forms') {
    main.innerHTML = heading('Бланки', 'Выберите документ для заполнения.') + `<section class="card"><div class="actions">${button('new/promo', types.promo, true)}${button('new/weekly', types.weekly)}</div></section>`;
    return;
  }
  if (current === 'queue' || current === 'week' || current === 'audit') {
    if (state.mode !== 'lead') {
      main.innerHTML = heading('Раздел руководства', 'Переключите режим просмотра в верхней панели.');
    } else if (current === 'audit') {
      audit();
    } else {
      queue(current === 'queue' ? 'promo' : 'weekly');
    }
    return;
  }
  if (byId[current]) {
    const [, title, description] = byId[current];
    main.innerHTML = heading(title, description) + empty('Раздел есть в навигации макета. Рабочие функции будут подключены в полной версии.');
    return;
  }
  notFound();
}

select('#menu').onclick = () => setMenu(select('#menu').getAttribute('aria-expanded') !== 'true');
document.querySelectorAll('[data-mode]').forEach(item => item.onclick = () => { setMenu(false); setMode(item.dataset.mode); });
let ready = false;
window.addEventListener('hashchange', async () => {
  if (!ready) return;
  setMenu(false);
  const next = route();
  render();
  window.scrollTo(0, 0);
  if (demo || !['queue', 'week', 'users', 'reports', 'promo'].includes(next)) return;
  try {
    await refresh();
    if (route() === next) render();
  } catch (error) {
    notify(error.message);
  }
});
async function init() {
  try {
    await Promise.all([refresh(), fetch('./reference.json').then(async response => {
      if (!response.ok) throw new Error('Не удалось загрузить учебный справочник.');
      reference = await response.json();
    })]);
    ready = true;
    render();
  } catch (error) {
    main.innerHTML = heading('Портал временно недоступен', error.message) + '<button class="btn" id="retry">Повторить</button>';
    select('#retry').onclick = init;
  }
}
init();
