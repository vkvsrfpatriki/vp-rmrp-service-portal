'use strict';

const sections = {reports:'Отчёты за неделю',top:'Топ сотрудников'};
const cabinet = 'https://vp-rmrp-service-portal.knitalbum4096.chatgpt.site/';
const select = (selector) => document.querySelector(selector);
const main = select('#main');
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]);
const heading = (title, desc = '') => `<header class="page-heading"><h1>${esc(title)}</h1>${desc ? `<p class="subtitle">${esc(desc)}</p>` : ''}</header>`;
const button = (path, label, primary = false) => `<a class="btn${primary ? ' primary' : ''}" href="#/${path}">${esc(label)}</a>`;
const external = (url, label) => `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`;
const workGroups = { main:'Основная отчётность', extra:'Дополнительная отчётность', gu:'Работа ГУ ВП' };
const loginPath = (path) => 'login/' + path;
let reference;

function renderLogin(path) {
  const section = path === 'top' ? 'top' : 'reports';
  const fromDraft = path === 'new/weekly';
  main.innerHTML = heading(sections[section]) + `<section class="card access-card">
    <h2>Рабочий кабинет</h2>
    <p class="muted">${fromDraft ? 'В форме нажмите «Загрузить черновик» и выберите скачанный JSON.' : 'Войдите, чтобы просмотреть данные раздела.'}</p>
    <div class="actions"><a class="btn primary" href="${cabinet}#/${path}" target="_blank" rel="noopener noreferrer">Открыть кабинет</a>
      ${button(fromDraft ? 'new/weekly' : section,'Вернуться в раздел')}</div>
    </section>`;
}

async function renderWeeklyDraft() {
  main.innerHTML = heading(sections.reports) + '<p class="muted">Загрузка черновика…</p>';
  try {
    if (!reference) {
      const response = await fetch('./reference.json');
      if (!response.ok) throw new Error('Справочник недоступен');
      reference = await response.json();
    }
    if (location.hash === '#/new/weekly') renderDraft('weekly');
  } catch {
    if (location.hash === '#/new/weekly') main.innerHTML = heading(sections.reports) + '<p>Не удалось загрузить список работ. Обновите страницу и попробуйте ещё раз.</p>';
  }
}

function render() {
  const requested = location.hash.startsWith('#/') ? location.hash.slice(2) : '';
  const routes = ['reports','top','new/weekly','login/reports','login/new/weekly','login/top'];
  const current = routes.includes(requested) ? requested : 'reports';
  if (current !== requested) history.replaceState(null,'','#/' + current);
  const activeSection = current === 'top' || current === 'login/top' ? 'top' : 'reports';
  select('#nav').innerHTML = Object.entries(sections).map(([id,label]) =>
    `<a href="#/${id}" ${activeSection === id ? 'aria-current="page"' : ''}><span>${esc(label)}</span></a>`).join('');

  if (current.startsWith('login/')) { renderLogin(current.slice(6)); return; }
  if (current === 'new/weekly') { renderWeeklyDraft(); return; }
  if (current === 'top') {
    main.innerHTML = heading(sections.top,'Рейтинг по баллам из принятых еженедельных отчётов.')
      + `<section class="card"><p>Текущая и прошлая недели доступны в рабочем кабинете.</p>
         <div class="actions">${button(loginPath('top'),'Посмотреть рейтинг',true)}</div></section>`;
    return;
  }
  main.innerHTML = heading(sections.reports,'Заполните черновик или войдите в кабинет для отправки и проверки отчётов.')
    + `<section class="card"><div class="actions">${button('new/weekly','Заполнить отчёт',true)}
       ${button(loginPath('reports'),'Войти в кабинет')}</div></section>`;
}

function setMenu(open) {
  select('#side').classList.toggle('open',open);
  select('#menu').setAttribute('aria-expanded',String(open));
}
select('#menu').onclick = () => setMenu(select('#menu').getAttribute('aria-expanded') !== 'true');
select('#side').addEventListener('click',event => { if (event.target.closest('a')) setMenu(false); });
document.addEventListener('keydown',event => {
  if (event.key === 'Escape' && select('#menu').getAttribute('aria-expanded') === 'true') {
    setMenu(false);
    select('#menu').focus();
  }
});
select('.skip-link').addEventListener('click',event => { event.preventDefault(); main.focus(); });
window.addEventListener('hashchange',() => {
  setMenu(false);
  render();
  window.scrollTo(0,0);
});
render();
