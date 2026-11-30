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
    ['payouts', 'Таблицы выплат', 'Ведомость и правила начисления премий'],
    ['audit', 'Журнал', 'История действий на портале'],
    ['settings', 'Параметры', 'Настройки портала и правил']
  ]]
];

const byId = Object.fromEntries([...staff, ...lead].flatMap(([, pages]) => pages.map(page => [page[0], page])));
const select = (selector) => document.querySelector(selector);
const main = select('#main');
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]);
const route = () => location.hash.slice(2) || '';
const heading = (title, desc = '') => `<header class="page-heading"><h1>${esc(title)}</h1>${desc ? `<p class="subtitle">${esc(desc)}</p>` : ''}</header>`;
const button = (url, label, primary = false) => `<a class="btn${primary ? ' primary' : ''}" href="#/${url}">${esc(label)}</a>`;
const empty = (message) => `<p class="empty">${esc(message)}</p>`;
let reference;
const courseLink = (course) => `<a href="#/course/${course.id}">${esc(course.title)}</a>`;
const external = (url, label) => `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`;
const workGroups = { main: 'Основная отчётность', extra: 'Дополнительная отчётность', gu: 'Работа ГУ ВП' };

function promotionCourses(rank) {
  const { all, by_rank: byRank } = reference.promo.courses;
  const ids = new Set([...all, ...(byRank[rank] || [])].map(String));
  return reference.study.courses.filter(course => ids.has(course.id));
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
    <h3 class="study-heading">Баллы за работы</h3>${catalog}<p class="preview-note">Правила сверены ${dateLabel}. ${external(promo.source, 'Правила в исходном проекте')}</p>`;
}

function topicCard(entry) {
  const topic = reference.study.topics[entry.slug];
  if (!topic) return `<section class="card"><h3>${esc(entry.title)}</h3><p class="muted">Материал темы не опубликован в открытом репозитории.</p></section>`;
  return `<details class="topic"><summary>${esc(entry.title)} · ${topic.lectures.length}</summary><p>${external(topic.full, 'Полный текст на GitHub')}</p>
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


const cabinet = 'https://vp-rmrp-service-portal.knitalbum4096.chatgpt.site/';
const hubHref = (id) => '#/' + id;
const accountPages = {
  profile: ['Мой профиль', 'Имя, статик и звание для автозаполнения документов.'],
  'new/promo': ['Рапорт на повышение', 'Работы, подтверждения и расчёт баллов для подачи рапорта.'],
  'new/weekly': ['Еженедельный отчёт', 'Отчёт за неделю с подтверждениями выполненных работ.'],
  'my-promo': ['Мои рапорты', 'Отправленные рапорты, статусы и комментарии проверяющего.'],
  'payout-rules': ['Правила выплат', 'Ставки и правила для премирования.']
};
const cabinetRoute = (id) => id==='my-promo' ? 'promo' : id;
const accountPage = (id) => Object.hasOwn(accountPages,id) ? accountPages[id] :
  Object.hasOwn(byId,id) ? byId[id].slice(1) : null;
const loginPath = (id) => id ? 'login/'+id : 'login';

const iconPaths = {
  home: '<path d="m3 10 9-7 9 7v10H3z"/><path d="M9 20v-6h6v6"/>',
  study: '<path d="M12 5.5C9 3.7 5.5 3.5 3 4.6v14.1c3-1 6.3-.7 9 1.1 2.7-1.8 6-2.1 9-1.1V4.6c-2.5-1.1-6-.9-9 .9zM12 5.5v14.3"/>',
  lectures: '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8m-6-13 5 2.5-5 2.5z"/>',
  reatt: '<rect x="5" y="5" width="14" height="16" rx="2"/><path d="M9 5V3h6v2m-6 8 2 2 4-4"/>',
  promo: '<path d="m4 17 8-5 8 5M4 11l8-5 8 5"/>',
  reports: '<path d="M6 3h9l4 4v14H6zM14 3v5h5M9 12h7m-7 4h7"/>',
  forms: '<path d="M8 3h9l3 3v13H8zM5 6H4v15h13m-6-10h6m-6 4h6"/>',
  premiums: '<circle cx="12" cy="12" r="8"/><path d="M9 9h4a1.5 1.5 0 0 1 0 3H9m0-3v7m0-1h5"/>',
  docs: '<path d="M3 6h7l2 2h9v11H3zM3 9h18"/>',
  management: '<path d="M12 3 20 6v6c0 4-3 7-8 9-5-2-8-5-8-9V6zM9 12l2 2 4-4"/>',
  profile: '<circle cx="12" cy="8" r="3"/><path d="M5 20v-2a7 5 0 0 1 14 0v2"/>',
  chart: '<path d="M4 20h16M6 16v-4m6 4V6m6 10V9"/>'
};
const leaderIcons = {queue:'reports',week:'reports',violations:'reatt',staff:'profile',people:'profile',users:'profile',
  review:'reatt',courses:'study','edit-lectures':'lectures',exams:'forms',bank:'docs',access:'management',
  analytics:'chart',laws:'docs',bases:'docs',media:'lectures',budget:'premiums',payouts:'premiums',audit:'reports',settings:'management'};

function icon(id) {
  return `<svg aria-hidden="true" class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${iconPaths[id] || iconPaths[leaderIcons[id]] || iconPaths.docs}</svg>`;
}

function navigation(current) {
  const active = current.startsWith('course/') ? 'study' : current;
  const navLink = (id,name,href=hubHref(id)) => `<a href="${href}" ${active===id?'aria-current="page"':''}>${icon(id || 'home')}<span>${esc(name)}</span></a>`;
  select('#nav').innerHTML = navLink('','Главная')
    + staff.map(([label,pages])=>`<div class="group">${esc(label)}</div>${pages.map(([id,name])=>navLink(id,name)).join('')}`).join('')
    + `<div class="group">Руководство</div>${navLink('management','Разделы руководства','#/management')}`;
  select('.profile').innerHTML = icon('profile')+'<span>Мой профиль</span>';
  if (current==='profile') select('.profile').setAttribute('aria-current','page');
  else select('.profile').removeAttribute('aria-current');
}

function tiles(pages) {
  return `<div class="grid">${pages.map(([id,name,desc])=>
    `<a href="${hubHref(id)}" class="card tile"><span class="tile-icon">${icon(id)}</span><h3>${esc(name)}</h3><p>${esc(desc)}</p></a>`).join('')}</div>`;
}

function notFound() {
  main.innerHTML = heading('Страница не найдена') + button('', 'На главную');
}

function renderAccount(id, page) {
  const [title, description] = page;
  main.innerHTML = heading(title,description) +
    `<section class="card access-card"><span class="tile-icon">${icon(id)}</span>
    <h2>Требуется вход</h2>
    <p class="muted">Данные этого раздела доступны в рабочем кабинете.</p>
    <div class="actions">${button(loginPath(id),'Перейти ко входу',true)}</div></section>`;
}

function renderLogin(current) {
  const selected = current==='login' ? '' : current.slice(6);
  const page = selected ? accountPage(selected) : null;
  if (selected && !page && selected!=='docs') { notFound(); return; }
  const label = page?.[0] || (selected==='docs' ? 'Документы ВП' : '');
  const destination = cabinet + (selected ? '#/'+cabinetRoute(selected) : '');
  const upload = selected==='new/promo'||selected==='new/weekly';
  main.innerHTML = heading('Личный кабинет',label) +
    `<section class="card access-card"><span class="tile-icon">${icon('profile')}</span>
    <h2>Вход через ChatGPT</h2>
    <p class="muted">Рабочий кабинет откроется в отдельной вкладке.${upload ? ' В форме нажмите «Загрузить черновик» и выберите скачанный JSON.' : ''}</p>
    <div class="actions"><a class="btn primary" href="${destination}" target="_blank" rel="noopener noreferrer">Открыть вход</a>
      ${button(selected || '', 'Вернуться на портал')}</div></section>`;
}

function render() {
  const current = route();
  navigation(current);
  if (!current) {
    main.innerHTML=`<section class="portal-hero" aria-labelledby="portal-title">
      <div class="hero-content"><p class="hero-label">Служебный портал RMRP</p>
      <h1 id="portal-title">Военная<br>полиция</h1>
      <p class="hero-copy">Курсы, переаттестация и рапорты сотрудников.</p>
      <div class="actions">${button('new/promo','Создать рапорт',true)}
        ${button('reports','Отчёт за неделю')}</div></div>
      </section>
      <section class="dashboard-section" aria-labelledby="staff-title">
      <div class="section-heading"><h2 id="staff-title">Разделы сотрудника</h2><a class="text-link" href="#/management">Руководство</a></div>
      ${tiles(staff.flatMap(([,pages])=>pages))}
      </section>`;

    return;
  }
  if (current==='management') {
    main.innerHTML=heading('Разделы руководства','Для работы в этих разделах войдите в кабинет с ролью руководства.')
      + lead.map(([group,pages])=>`<section class="dashboard-section"><h2>${esc(group)}</h2>${tiles(pages)}</section>`).join('');
    return;
  }
  if (current==='docs') {
    main.innerHTML=heading('База','Учебные документы и инструкции для ролевой игры RMRP.')
      + `<section class="card"><ul class="lecture-list">${Object.entries(reference.study.topics).map(([slug,t])=>`<li><a href="#/document/${slug}">${esc(t.title)}</a></li>`).join('')}</ul>
      <p><a href="#/login/docs">Документы ВП в личном кабинете</a></p></section>`;
    return;
  }
  if (current.startsWith('document/')) {
    const slug=current.slice(9);
    if (!Object.hasOwn(reference.study.topics,slug)) { notFound(); return; }
    const topic=reference.study.topics[slug];
    main.innerHTML=heading(topic.title,'Учебный материал RMRP')
      + button('docs','Все документы') + `<section class="study-heading">${topicCard({slug,title:topic.title})}</section>`;
    select('.topic').open=true;
    return;
  }
  if (current==='new/promo'||current==='new/weekly') { renderDraft(current.slice(4)); return; }
  if (current==='reports') {
    main.innerHTML=heading('Еженедельные отчёты','Подготовьте отчёт за неделю или откройте историю отправок.')
      + `<section class="card"><div class="actions">${button('new/weekly','Заполнить отчёт',true)}
        ${button(loginPath('reports'),'История отчётов')}</div></section>`;
    return;
  }
  if (current==='forms') {
    main.innerHTML=heading('Бланки','Выберите документ для заполнения.')
      + `<section class="card"><div class="actions"><a class="btn primary" href="${hubHref('new/promo')}">Рапорт на повышение</a>
        <a class="btn" href="${hubHref('new/weekly')}">Еженедельный отчёт</a></div>
        </section>`;
    return;
  }
  if (current==='promo') {
    main.innerHTML=heading('Повышение','Ступени званий, обязательные пункты и рапорты.')
      + `<section class="card"><h2>Рапорт на повышение</h2><div class="actions"><a class="btn primary" href="${hubHref('new/promo')}">Создать рапорт</a>
        <a class="btn" href="#/my-promo">Мои рапорты</a></div></section>
        <section class="card"><h2>Нормы повышения</h2>${promotionRules()}</section>`;
    return;
  }
  if (current==='study'||current==='lectures'||current.startsWith('course/')) { studyPage(current); return; }
  if (current==='login'||current.startsWith('login/')) { renderLogin(current); return; }
  const page=accountPage(current);
  if (page) { renderAccount(current,page); return; }
  notFound();
}

function setMenu(open) {
  select('#side').classList.toggle('open',open);
  select('#menu').setAttribute('aria-expanded',String(open));
}
select('#menu').onclick=()=>setMenu(select('#menu').getAttribute('aria-expanded')!=='true');
select('#side').addEventListener('click',event=>{
  if (event.target.closest('a')) setMenu(false);
});
document.addEventListener('keydown',event=>{
  if (event.key==='Escape' && select('#menu').getAttribute('aria-expanded')==='true') {
    setMenu(false);
    select('#menu').focus();
  }
});
select('.skip-link').addEventListener('click',event=>{
  event.preventDefault();
  main.focus();
});
window.addEventListener('hashchange',()=>{
  if (!reference) return;
  setMenu(false);
  render();
  window.scrollTo(0,0);
});

fetch('./reference.json').then(async response=>{
  if (!response.ok) throw new Error();
  reference=await response.json();
  render();
}).catch(()=>{
  main.innerHTML=heading('Не удалось загрузить портал')+'<p>Обновите страницу и попробуйте ещё раз.</p>';
});
