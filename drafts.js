'use strict';

const draftKey = 'vp-rmrp.pages.drafts.v1';
const draftNames = {promo:'Рапорт на повышение',weekly:'Еженедельный отчёт'};
const draftLimits = {promo:60,weekly:30};

function draftStore() {
  try {
    const value=JSON.parse(localStorage.getItem(draftKey)||'{}');
    return {profile:value.profile||{},reports:value.reports||{}};
  } catch { return {profile:{},reports:{}}; }
}

function storeDrafts(value) {
  try { localStorage.setItem(draftKey,JSON.stringify(value)); return true; }
  catch { return false; }
}

function draftLine(item={}) {
  const groups=Object.entries(workGroups).map(([key,title])=>
    `<optgroup label="${esc(title)}">${reference.promo.items.filter(item=>item.group===key).map(work=>
      `<option value="${esc(work.name)}" ${item.work===work.name?'selected':''}>${esc(work.name)}</option>`
    ).join('')}</optgroup>`).join('');
  const direct=reference.promo.items.find(work=>work.name===item.work)?.direct;
  return `<div class="draft-line"><div class="draft-fields">
    <label>Работа<select name="work" required><option value="">Выберите работу</option>${groups}</select></label>
    <label><span class="quantity-label">${direct?'Баллы':'Количество'}</span><input type="number" name="quantity" value="${esc(item.qty??1)}" min="1" max="${direct?1000000:999}" step="1" required></label>
    <label>Подтверждение<input type="url" name="proof" inputmode="url" maxlength="500" value="${esc(item.proof||'')}" placeholder="https://"></label>
    </div><button type="button" class="btn draft-remove" data-remove-line>Удалить строку</button></div>`;
}

function draftPoints(rows) {
  const rates=new Map(reference.promo.items.map(w=>[w.name,w.direct?1:w.points]));
  return rows.reduce((sum,row)=>sum+(rates.get(row.work)||0)*(Number(row.qty)||0),0);
}

function draftProgress(rows,rank) {
  const step=reference.promo.ladder.find(item=>item.rank===rank);
  if (!step) return '<p class="muted">Выберите звание, чтобы увидеть требования.</p>';
  const names=new Map(reference.promo.items.map(work=>[work.key,work.name]));
  const quantities=new Map();
  for(const row of rows) quantities.set(row.work,(quantities.get(row.work)||0)+(Number(row.qty)||0));
  const total=draftPoints(rows);
  const missing=Math.max(0,step.points-total);
  const criteria=Object.entries(step.need).map(([id,wanted])=>{
    const title=names.get(id)||id;
    const count=quantities.get(title)||0;
    return `<li><span>${esc(title)}</span><strong class="${count>=wanted?'complete':''}">${count} / ${wanted}</strong></li>`;
  });
  const courses=promotionCourses(rank);
  return `<h3>${esc(step.rank)} → ${esc(step.to)}</h3><p>${total} из ${step.points} баллов${missing?' · осталось '+missing:''}</p>
    ${criteria.length?`<ul class="draft-criteria">${criteria.join('')}</ul>`:''}
    ${courses.length?`<p class="muted">Учёба: ${courses.map(courseLink).join(', ')}</p>`:''}`;
}

function draftProof(link) {
  try { return /^https?:$/.test(new URL(link).protocol); } catch { return false; }
}

function downloadDraft(kind,report) {
  const content={format:'vp-rmrp-draft/1',kind,period:report.period,rows:report.rows};
  const url=URL.createObjectURL(new Blob([JSON.stringify(content,null,2)],{type:'application/json'}));
  const link=document.createElement('a');
  link.href=url;
  link.download=kind==='promo'?'raport-vp.json':'otchet-vp.json';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}

function renderDraftPreview(kind,report,profile) {
  const rows=report.rows.map(row=>`<tr><th scope="row">${esc(row.work)}</th><td>${row.qty}</td><td>${row.proof?external(row.proof,'Подтверждение'):'—'}</td></tr>`).join('');
  const summary=kind==='promo' ? `<p><strong>Баллы: ${draftPoints(report.rows)}</strong></p>` : '';
  main.innerHTML=heading(draftNames[kind],report.period) +
    `<section class="card"><h2>Данные сотрудника</h2><p>${esc(profile.name||'Имя не указано')} · ${esc(profile.staticId||'Без статика')} · ${esc(profile.rank||'Без звания')}</p></section>
    <section class="card"><h2>Выполненные работы</h2><div class="scroll"><table><thead><tr><th>Работа</th><th>Кол-во / баллы</th><th>Доказательство</th></tr></thead><tbody>${rows}</tbody></table></div>${summary}</section>
    <div class="actions"><button type="button" class="btn" id="edit-draft">Вернуться к черновику</button>
      <button type="button" class="btn" id="print-draft">Печать / PDF</button>
      <button type="button" class="btn" id="save-draft-file">Скачать для отправки</button>
      ${button(loginPath('new/'+kind),'Открыть отправку',true)}</div>`;
  select('#edit-draft').onclick=()=>renderDraft(kind,{report,profile});
  select('#print-draft').onclick=()=>window.print();
  select('#save-draft-file').onclick=()=>downloadDraft(kind,report);
}

function renderDraft(kind,preview) {
  const saved=draftStore();
  const profile=preview?.profile||saved.profile;
  const entry=preview?.report||saved.reports[kind]||{period:'',rows:[{}]};
  const ranks=[...new Set(reference.promo.ladder.flatMap(step=>[step.rank,step.to]))];
  const namedRank=ranks.map(rank=>`<option ${profile.rank===rank?'selected':''}>${esc(rank)}</option>`).join('');
  main.innerHTML=heading(draftNames[kind],'Заполните и проверьте черновик перед отправкой.') +
    `<form id="github-draft" novalidate>
      <section class="card"><h2>Данные сотрудника</h2><div class="draft-fields draft-identity">
        <label>Имя Фамилия<input name="author" maxlength="80" value="${esc(profile.name||'')}" autocomplete="name"></label>
        <label>Статик<input name="staticId" maxlength="32" value="${esc(profile.staticId||'')}"></label>
        <label>Звание<select name="rank"><option value="">Выберите звание</option>${namedRank}</select></label>
      </div></section>
      <section class="card"><h2>Выполненные работы</h2><label class="draft-period">Период<input name="period" maxlength="100" value="${esc(entry.period)}" placeholder="Например, 23–29 ноября" required></label>
        ${kind==='weekly'?'<p class="muted">Работы и баллы за неделю сверяются при отправке в рабочем кабинете.</p>':''}
        <div id="draft-lines">${entry.rows.map(draftLine).join('')}</div>
        <div class="actions"><button type="button" class="btn" id="add-draft-line">Добавить работу</button></div>
      </section>
      ${kind==='promo'?`<section class="card"><h2>Требования к повышению</h2><div id="draft-progress">${draftProgress(entry.rows,profile.rank)}</div></section>`:''}
      <p id="draft-result" class="muted" role="status"></p>
      <div class="actions"><button type="button" class="btn" id="save-draft">Сохранить черновик</button>
        <button class="btn primary" type="submit">Предпросмотр</button></div>
      <p class="draft-note muted">Черновик хранится в этом браузере. Для отправки скачайте его из предпросмотра и загрузите в рабочем кабинете.</p>
    </form>`;

  const form=select('#github-draft');
  const entries=select('#draft-lines');
  const status=select('#draft-result');
  const values=()=>({
    period:form.elements.period.value.trim(),
    rows:[...entries.children].map(row=>({
      work:row.querySelector('[name=work]').value,
      qty:Number(row.querySelector('[name=quantity]').value),
      proof:row.querySelector('[name=proof]').value.trim()
    }))
  });
  const author=()=>({name:form.elements.author.value.trim(),staticId:form.elements.staticId.value.trim(),rank:form.elements.rank.value});
  const update=()=>{if(kind==='promo') select('#draft-progress').innerHTML=draftProgress(values().rows,author().rank);};
  const save=()=>{
    const reports={...draftStore().reports,[kind]:values()};
    const persisted=storeDrafts({profile:author(),reports});
    status.textContent=persisted?'Черновик сохранён в браузере.':'Сохранение в этом браузере недоступно.';
    return persisted;
  };
  form.addEventListener('input',event=>{
    if(event.target.name==='work'){
      const row=event.target.closest('.draft-line');
      const direct=reference.promo.items.find(work=>work.name===event.target.value)?.direct;
      row.querySelector('[name=quantity]').max=direct?1000000:999;
      row.querySelector('.quantity-label').textContent=direct?'Баллы':'Количество';
    }
    if(['work','quantity','rank'].includes(event.target.name)) update();
  });
  entries.addEventListener('click',event=>{
    const remove=event.target.closest('[data-remove-line]');
    if(!remove) return;
    remove.closest('.draft-line').remove();
    if(!entries.children.length) entries.innerHTML=draftLine();
    update();
  });
  select('#add-draft-line').onclick=()=>{
    if(entries.children.length>=draftLimits[kind]) { status.textContent='Достигнут лимит строк.'; return; }
    entries.insertAdjacentHTML('beforeend',draftLine());
    entries.lastElementChild.querySelector('select').focus();
  };
  select('#save-draft').onclick=save;
  form.onsubmit=event=>{
    event.preventDefault();
    if(!form.reportValidity()) return;
    const report=values();
    if(!report.period||report.rows.some(row=>row.proof&&!draftProof(row.proof))) {
      status.textContent='Укажите период и используйте ссылки с http:// или https://.';
      return;
    }
    const profile=author();
    save();
    renderDraftPreview(kind,report,profile);
    window.scrollTo(0,0);
  };
}
