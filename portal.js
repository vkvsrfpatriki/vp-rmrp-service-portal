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
const date = (value) => new Intl.DateTimeFormat('ru-RU',{dateStyle:'medium',timeStyle:'short'}).format(new Date(value));
const route = () => location.hash.slice(2) || '';
const heading = (title, desc = '') => `<h1>${esc(title)}</h1>${desc ? `<p class="subtitle desc">${esc(desc)}</p>` : ''}`;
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


const cabinet = 'https://vp-rmrp-service-portal.knitalbum4096.chatgpt.site/';
const publicRoutes = new Set(['', 'promo', 'study', 'lectures', 'docs', 'forms']);
const hubHref = (id) => (publicRoutes.has(id) ? '' : cabinet) + '#/' + id;

function navigation(current) {
  const active = current.startsWith('course/') ? 'study' : current;
  select('#nav').innerHTML = `<a href="#/" ${active === '' ? 'aria-current="page"' : ''}>Главная</a>`
    + staff.map(([label,pages])=>`<div class="group">${esc(label)}</div>${pages.map(([id,name])=>
      `<a href="${hubHref(id)}" ${active===id?'aria-current="page"':''}>${esc(name)}</a>`).join('')}`).join('')
    + `<div class="group">Руководство</div><a href="#/management" ${active==='management'?'aria-current="page"':''}>Все разделы руководства</a>`;
  select('.profile').href = hubHref('profile');
}

function tiles(pages) {
  return `<div class="grid">${pages.map(([id,name,desc])=>
    `<a href="${hubHref(id)}" class="card tile"><h3>${esc(name)}</h3><p>${esc(desc)}</p></a>`).join('')}</div>`;
}

function notFound() {
  main.innerHTML = heading('Страница не найдена') + button('', 'На главную');
}

function render() {
  const current = route();
  navigation(current);
  if (!current) {
    main.innerHTML=heading('Портал Военной полиции RMRP','Учебные материалы, рапорты, переаттестация и работа руководства.')
      + `<div class="actions"><a class="btn primary" href="${cabinet}">Открыть личный кабинет</a>${button('management','Разделы руководства')}</div>
        <h2 class="study-heading">Разделы сотрудника</h2>${tiles(staff.flatMap(([,pages])=>pages))}`;
    return;
  }
  if (current==='management') {
    main.innerHTML=heading('Разделы руководства','Для работы в этих разделах войдите в кабинет с ролью руководства.')
      + lead.map(([group,pages])=>`<h2>${esc(group)}</h2>${tiles(pages)}`).join('');
    return;
  }
  if (current==='docs') {
    main.innerHTML=heading('База','Учебные документы и инструкции для ролевой игры RMRP.')
      + `<section class="card"><ul class="lecture-list">${Object.values(reference.study.topics).map(t=>`<li>${external(t.full,t.title)}</li>`).join('')}</ul>
      <p><a href="${cabinet}#/docs">Документы ВП в личном кабинете</a></p></section>`;
    return;
  }
  if (current==='forms') {
    main.innerHTML=heading('Бланки','Выберите документ для заполнения.')
      + `<section class="card"><div class="actions"><a class="btn primary" href="${hubHref('new/promo')}">Рапорт на повышение</a>
        <a class="btn" href="${hubHref('new/weekly')}">Еженедельный отчёт</a></div>
        <p>${external('https://reflektpro.github.io/vp-raport-offline/','Другие бланки ГУ ВП')}</p></section>`;
    return;
  }
  if (current==='promo') {
    main.innerHTML=heading('Повышение','Ступени званий, обязательные пункты и рапорты.')
      + `<section class="card"><h2>Рапорт на повышение</h2><div class="actions"><a class="btn primary" href="${hubHref('new/promo')}">Создать рапорт</a>
        <a class="btn" href="${cabinet}#/promo">Мои рапорты</a></div></section>
        <section class="card"><h2>Нормы повышения</h2>${promotionRules()}</section>`;
    return;
  }
  if (current==='study'||current==='lectures'||current.startsWith('course/')) { studyPage(current); return; }
  if (Object.hasOwn(byId,current) || ['profile','new/promo','new/weekly','payout-rules'].includes(current)) {
    location.replace(hubHref(current));
    return;
  }
  notFound();
}

function setMenu(open) {
  select('#side').classList.toggle('open',open);
  select('#menu').setAttribute('aria-expanded',String(open));
}
select('#menu').onclick=()=>setMenu(select('#menu').getAttribute('aria-expanded')!=='true');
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
