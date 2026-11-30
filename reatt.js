'use strict';

const reattLabels = { active:'Начата', pending:'На проверке', passed:'Сдана', failed:'Не сдана' };
let reattCleanup = () => {};
const reattCall = (path, data) => api('reatt/' + path, data);
const reattFormAction = async (form, action, success, reload) => {
  const submit = form.querySelector('[type="submit"],button');
  if (submit.disabled) return;
  submit.disabled = true;
  try { const result=await action(); notify(typeof result==='string' ? result : success); if (reload) await reload(); }
  catch (error) { notify(error.message); }
  finally { submit.disabled = false; }
};
const reattSummary = (item) => `<span class="status ${item.status === 'pending' ? 'pending' : item.status === 'failed' ? 'rejected' : ''}">${reattLabels[item.status]}</span>${item.score === null ? '' : ` · ${item.score}/${item.maximum} баллов`}`;

async function reattPage(current) {
  const admin = !['reatt'].includes(current) && !current.startsWith('reatt/attempt/');
  if (demo) {
    main.innerHTML = heading('Переаттестация') + empty('Выдача доступа и проверка доступны в рабочем портале.') + '<a href="/#/reatt">Рабочий портал</a>';
    return;
  }
  if (admin && (!state.access.lead || state.mode !== 'lead')) {
    main.innerHTML = heading('Переаттестация') + empty('Раздел доступен руководству. Откройте режим «Руководство».');
    return;
  }

  main.innerHTML = heading('Переаттестация') + '<p class="muted">Загрузка…</p>';
  try {
    if (current.startsWith('reatt/')) {
      const data = await reattCall(current.slice(6));
      if (current !== route()) return;
      if (admin) reattReview(data);
      else reattAttempt(data);
    } else {
      const data = await reattCall(admin ? 'admin' : 'state');
      if (current !== route()) return;
      if (admin) reattAdminPage(data, current);
      else reattStaffPage(data);
    }
  } catch (error) {
    if (current === route()) main.innerHTML = heading('Переаттестация') + empty(error.message);
  }
}

function reattStaffPage(data) {
  const types = new Map(data.types.map(item=>[item.key,item]));
  const running = new Map(data.attempts.filter(item=>item.status==='active').map(item=>[item.kind,item]));
  main.innerHTML = heading('Переаттестация', 'Руководство выдаёт доступ к тестам.') +
    (data.grants.length ? data.grants.map(grant=>{
      const type = types.get(grant.kind);
      const active = running.get(type.key);
      const used = grant.limit === null ? 'Без лимита попыток' : `Попыток использовано ${grant.used} из ${grant.limit}`;
      const expires = grant.expires === null ? 'Доступ бессрочный' : 'Доступ до ' + date(grant.expires);
      return `<section class="card"><h2>${esc(type.title)}</h2><p>${esc(type.topic)} · ${type.count} заданий · ${type.minutes} мин</p>
        <p class="muted">${used} · ${esc(expires)}</p>
        ${active ? button('reatt/attempt/'+active.id,'Продолжить',true) : `<form class="reatt-start" data-id="${grant.id}"><button class="btn primary" ${grant.limit !== null && grant.used >= grant.limit ? 'disabled' : ''}>Начать тест</button></form>`}</section>`;
    }).join('') : empty('Действующих назначений пока нет.')) +
    `<section class="card"><h2>Мои попытки</h2>${data.attempts.length ? data.attempts.map(item=>
      `<div class="row formblock"><div><a href="#/reatt/attempt/${item.id}">${esc(types.get(item.kind)?.title)}</a><br><span class="muted">${date(item.startedAt)}</span></div><div>${reattSummary(item)}</div></div>`
    ).join('') : empty('Попыток пока нет.')}</section>`;
  main.querySelectorAll('.reatt-start').forEach(form => form.onsubmit = async (event) => {
    event.preventDefault();
    await reattFormAction(form, async () => {
      const result = await reattCall('start',{grant:form.dataset.id});
      location.hash = '#/reatt/attempt/' + result.id;
    }, 'Попытка открыта');
  });
}

function reattAttempt({item,config}) {
  const profile = heading(config.title,'Переаттестация');
  if (item.status !== 'active') {
    main.innerHTML = profile + `<section class="card"><h2>Результат</h2><p>${reattSummary(item)}</p>${item.note ? `<p>${esc(item.note)}</p>` : ''}${button('reatt','Мои попытки')}</section>`;
    return;
  }
  main.innerHTML = profile + `<p class="card"><strong>Осталось <span id="reatt-clock"></span></strong><br><span class="muted" id="reatt-saved" role="status"></span></p>
    <form id="reatt-attempt">${item.questions.map((q,index)=>{
      const previous=item.answers[q.id];
      const content=q.type==='case'
        ? `<label>Ответ<textarea name="q-${index}" maxlength="4000" rows="5">${esc(previous)}</textarea></label>`
        : q.options.map((value,i)=>`<label class="check"><input type="${q.type==='single'?'radio':'checkbox'}" name="q-${index}" value="${i}" ${previous?.includes(i)?'checked':''}>${esc(value)}</label>`).join('');
      return `<fieldset class="card"><legend>${index+1}. ${esc(q.prompt)}</legend>${q.reference ? `<p class="muted">${esc(q.reference)}</p>` : ''}${content}</fieldset>`;
    }).join('')}<div class="actions"><button type="submit" class="btn primary">Сдать работу</button>${button('reatt','К списку')}</div></form>`;
  const form=select('#reatt-attempt');
  const clock=select('#reatt-clock');
  const saved=select('#reatt-saved');
  let delay;
  let interval;
  let busy=false;
  let changed=false;
  let closed=false;
  let queued=Promise.resolve();
  const collect = () => {
    const values=new FormData(form);
    return Object.fromEntries(item.questions.map((q,index)=>{
      const name='q-'+index;
      return [q.id,q.type==='case' ? values.get(name) : values.getAll(name).map(Number)];
    }));
  };
  const autosave=()=>{
    clearTimeout(delay);
    if (!changed || busy) return queued;
    const answers=collect();
    changed=false;
    queued=queued.then(async()=>{
      try {
        const result=await reattCall('save',{id:item.id,answers});
        if (closed) return;
        if (result.status && result.status!=='active') {
          reattCleanup();
          reattAttempt({item:result,config});
          return;
        }
        saved.textContent='Ответы сохранены';
      } catch {
        if (!closed) {
          changed=true;
          saved.textContent='Не удалось сохранить ответы. Повторим при следующем изменении.';
        }
      }
    });
    return queued;
  };
  const submit=async()=>{
    if (busy || closed) return;
    busy=true;
    clearTimeout(delay);
    const submitButton=form.querySelector('button[type=submit]');
    submitButton.disabled=true;
    try {
      await queued;
      if (closed) return;
      const result=await reattCall('submit',{id:item.id,answers:collect()});
      if (closed) return;
      reattCleanup();
      reattAttempt({item:result,config});
    } catch (error) { if (!closed) notify(error.message); }
    finally { busy=false; if (!closed) submitButton.disabled=false; }
  };
  const tick=()=>{
    const remaining=Math.max(0,Math.ceil((item.deadline-Date.now())/1000));
    clock.textContent=`${Math.floor(remaining/60)}:${String(remaining%60).padStart(2,'0')}`;
    if (!remaining) { clearInterval(interval); submit(); }
  };
  form.oninput=()=>{
    changed=true;
    saved.textContent='Сохранение…';
    clearTimeout(delay);
    delay=setTimeout(autosave,500);
  };
  form.onsubmit=event=>{event.preventDefault(); submit();};
  reattCleanup=()=>{
    clearTimeout(delay);
    clearInterval(interval);
    if (changed && !busy) autosave();
    closed=true;
    reattCleanup=()=>{};
  };
  interval=setInterval(tick,1000);
  tick();
}

function reattImportRows(parsed) {
  const rows=Array.isArray(parsed) ? parsed : parsed?.questions;
  if (!Array.isArray(rows) || !rows.length) throw new Error('В файле нет вопросов.');
  if (parsed.format !== 'vp-exam-questions/1') return {questions:rows,skipped:0};
  const keys={simple:'simple',medium:'medium',full:'full',vp:'full_vp',cases_int:'cases_int',cases_gen:'cases'};
  const questions=rows.filter(row=>row?.active!==false && Object.hasOwn(keys,row.base) &&
    (['cases_int','cases_gen'].includes(row.base) ? row.type==='case' : ['single','multi'].includes(row.type)) &&
    !row.media && !row.options?.some(option=>option.media)).map(row=>{
    const item={kind:keys[row.base],type:row.type,prompt:row.text,points:row.points,topic:row.category,
      reference:row.source_ref || ''};
    if (row.type==='case') {
      item.criteria=Array.isArray(row.criteria) ? row.criteria.map(criterion=>
        [criterion.text || criterion.label || criterion.name, typeof criterion.points==='number' ? criterion.points+' б.' : ''].filter(Boolean).join(' · ')
      ).join('\n') : row.criteria;
      if (!item.criteria?.trim()) item.criteria=row.reference || '';
    } else {
      item.options=row.options?.map(option=>option.text);
      item.correct=row.options?.flatMap((option,index)=>option.correct?[index]:[]);
    }
    return item;
  });
  if (!questions.length) throw new Error('В экспорте нет активных вопросов поддерживаемых типов.');
  return {questions,skipped:rows.length-questions.length};
}

async function reattImportFile(parsed) {
  const {questions,skipped}=reattImportRows(parsed);
  let processed=0;
  try {
    for (let i=0;i<questions.length;i+=25) {
      const rows=questions.slice(i,i+25);
      await reattCall('import',{questions:rows});
      processed+=rows.length;
    }
  } catch (error) {
    throw new Error(processed ? 'Обработано '+processed+' вопросов. '+error.message : error.message);
  }
  return 'Обработано '+processed+' вопросов'+(skipped?' · пропущено '+skipped:'');
}

function reattAdminPage(data,current) {
  const options = data.types.map(item=>`<option value="${item.key}">${esc(item.title)}</option>`).join('');
  const types = new Map(data.types.map(item=>[item.key,item]));
  const reload = () => reattPage(current);
  if (current==='review') {
    main.innerHTML=heading('Проверка переаттестаций') + (data.queue.length ? data.queue.map(item=>
      `<section class="card row"><div><h2>${esc(item.display_name || 'Сотрудник')} · ${esc(types.get(item.kind)?.title)}</h2><p>${reattSummary(item)}</p></div>
        ${button('reatt/review/'+item.id,item.status==='pending'?'Проверить':'Посмотреть')}</section>`
    ).join('') : empty('Работ пока нет.'));
    return;
  }
  if (current==='bank') {
    main.innerHTML=heading('Банк переаттестации','Для вариантов с автопроверкой нужна половина вопросов с одним ответом и половина с несколькими.') +
      `<section class="card"><div class="scroll"><table><thead><tr><th>Вид</th><th>В попытке</th><th>В банке</th></tr></thead><tbody>${data.types.map(t=>{
        const bank=data.bank.filter(row=>row.kind===t.key);
        return `<tr><th scope="row">${esc(t.title)}</th><td>${t.count}</td><td>${bank.length ? bank.map(row=>`${esc(({single:'Один ответ',multi:'Несколько',case:'Кейсы'})[row.type])}: ${row.count}`).join(' · ') : 'Пусто'}</td></tr>`;
      }).join('')}</tbody></table></div></section>` +
      (state.access.owner ? `<form class="card" id="reatt-import"><h2>Импорт вопросов</h2><label>Файл JSON<input name="file" type="file" accept=".json,application/json" required></label>
      <details class="topic"><summary>Формат импорта</summary>
      <p>Массив объектов с полями kind, type, prompt и points. Для single и multi нужны options и correct (индексы от 0), для case — criteria.</p>
      <p>Виды kind: simple, medium, full, full_vp, cases_int, cases. Поддерживается экспорт банка vp-exam-questions/1. Вопросы с изображениями и другие типы при импорте пропускаются.</p></details><button class="btn primary">Загрузить вопросы</button></form>` : '');
    const form=select('#reatt-import');
    if (form) form.onsubmit=event=>{
      event.preventDefault();
      reattFormAction(form,async()=>{
        const file=form.elements.file.files[0];
        if (!file || file.size>12000000) throw new Error('Выберите JSON-файл размером до 12 МБ.');
        let parsed;
        try {parsed=JSON.parse(await file.text());} catch {throw new Error('В файле некорректный JSON.');}
        return reattImportFile(parsed);
      },'Вопросы загружены',reload);
    };
    return;
  }
  main.innerHTML=heading('Доступ к переаттестации','Выдайте сотруднику доступ к нужному виду теста.') +
    (data.members.length ? `<form class="card" id="reatt-grant"><div class="fields"><label>Сотрудник<select name="member" required>${data.members.map(m=>
      `<option value="${esc(m.id)}">${esc(m.display_name || 'Профиль без имени')}${m.static_id?' · '+esc(m.static_id):''}</option>`).join('')}</select></label>
      <label>Вид теста<select name="kind" required>${options}</select></label>
      <label>Доступ до (местное время)<input name="expires" type="datetime-local"></label>
      <label>Попыток<input name="limit" type="number" min="1" max="100" placeholder="Без лимита"></label></div>
      <div class="actions"><button class="btn primary">Выдать доступ</button></div></form>` : empty('Выдача станет доступна, когда появится сотрудник с назначенной ролью.')) +
    `<section class="card"><h2>История выдачи</h2>${data.grants.length ? data.grants.map(g=>{
      const ended=g.expires_at!==null && g.expires_at<=Date.now();
      return `<div class="row formblock"><div><strong>${esc(g.display_name || 'Профиль без имени')} · ${esc(types.get(g.kind)?.title)}</strong>
      <p class="muted">${g.revoked_at ? 'Доступ отозван' : g.expires_at===null ? 'Бессрочно' : (ended?'Истёк ':'До ')+date(g.expires_at)} · попыток ${g.used}/${g.max_attempts ?? '∞'}</p></div>
      ${!g.revoked_at && !ended ? `<form class="reatt-revoke" data-id="${g.id}"><button class="btn small">Отозвать</button></form>` : ''}</div>`;
    }).join('') : empty('Доступы ещё не выдавались.')}</section>`;
  const form=select('#reatt-grant');
  if (form) form.onsubmit=event=>{
    event.preventDefault();
    const values=Object.fromEntries(new FormData(form));
    reattFormAction(form,()=>reattCall('grant',{member:values.member,kind:values.kind,
      expires:values.expires?new Date(values.expires).getTime():null,limit:values.limit?Number(values.limit):null}),'Доступ выдан',reload);
  };
  main.querySelectorAll('.reatt-revoke').forEach(form=>form.onsubmit=event=>{
    event.preventDefault();
    reattFormAction(form,()=>reattCall('revoke',{id:form.dataset.id}),'Доступ отозван',reload);
  });
}

function reattReview({item,config,member}) {
  const pending=item.status==='pending';
  main.innerHTML=heading(config.title,member || 'Проверка переаттестации') + `<p>${reattSummary(item)}</p>
    <form id="reatt-review">${item.questions.map((q,index)=>{
      const answer=item.answers[q.id];
      const response=q.type==='case' ? esc(answer || 'Ответ отсутствует') : esc((answer || []).map(i=>q.options[i]).join(', ') || 'Ответ отсутствует');
      return `<section class="card"><h2>${index+1}. ${esc(q.prompt)}</h2><p class="reatt-answer">${response}</p>
      ${q.criteria ? `<p class="muted reatt-answer">${esc(q.criteria)}</p>` : ''}
      ${pending ? `<label>Баллы из ${q.points}<input name="grade-${index}" type="number" min="0" max="${q.points}" required></label>` :
        item.grades ? `<p>Баллы: ${item.grades[q.id]}/${q.points}</p>` : ''}</section>`;
    }).join('')}${pending ? `<section class="card"><label>Комментарий<textarea name="note" maxlength="1000" rows="3"></textarea></label>
      <div class="actions"><button class="btn primary">Сохранить результат</button></div></section>` : item.note ? `<p>${esc(item.note)}</p>` : ''}</form>
    ${button('review','К очереди')}`;
  if (!pending) return;
  const form=select('#reatt-review');
  form.onsubmit=event=>{
    event.preventDefault();
    const values=new FormData(form);
    const grades=Object.fromEntries(item.questions.map((q,index)=>[q.id,Number(values.get('grade-'+index))]));
    reattFormAction(form,()=>reattCall('grade',{id:item.id,grades,note:values.get('note')}),'Результат сохранён',()=>reattPage(route()));
  };
}
