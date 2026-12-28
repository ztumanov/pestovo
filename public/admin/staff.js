const workspace = document.querySelector('#workspace');
const roles = {admin:'Администратор',editor:'Редактор',moderator:'Модератор'};
const labels = {pages:'Страницы и меню',news:'Новости',documents:'Документы',rooms:'Номера',medical:'Лечение',
  services:'Услуги',media:'Медиатека',reviews:'Отзывы',settings:'Настройки сайта'};
const actions = {backup:'Создание копии',backupImport:'Загрузка копии',backupDelete:'Удаление копии',restore:'Восстановление сайта',create:'Создание',update:'Изменение доступа',revoke:'Завершение сеансов',reset:'Смена пароля'};
let viewer, directory;
function element(tag,text,parent) {
  const item=document.createElement(tag);
  item.textContent=text;
  parent.append(item);
  return item;
}
function button(text,parent,handler) {
  const item=element('button',text,parent);
  item.type='button';
  item.onclick=handler;
  return item;
}
function rightsText(rights) {
  return rights.map(key=>labels[key]).join(', ') || 'Нет разрешений';
}
function showWorkspace(profile) {
  copies.replaceChildren();copies.hidden=true;viewer=profile;
  document.querySelector('#signin').hidden=!!profile;
  desk.hidden=!profile;
  document.querySelector('main').classList.toggle('wide',!!profile);
  workspace.replaceChildren();workspace.hidden=true;overview.replaceChildren();rail.replaceChildren();
  dirty=false;setupLibrary();startContent(profile);
}
async function loadStaff(body) {
  const owner=viewer;
  const message=document.querySelector('#staffMessage');
  message.textContent='';
  try {
    const res=await fetch('/api/staff.php',body ? {method:'POST',
      headers:{'Content-Type':'application/json','X-CSRF-Token':csrf},body:JSON.stringify(body)} : {});
    if (owner!==viewer) return;
    if ([401,403].includes(res.status)) { location.reload(); return; }
    if (!res.ok) {
      message.textContent=res.status===409 ? 'Логин занят или запись изменена. Обновите список.' :
        res.status===400 ? 'Проверьте логин, права и длину пароля.' : 'Сервис временно недоступен.';
      return;
    }
    directory=await res.json();
    if (owner!==viewer) return;
    renderStaff();
    if(body) message.textContent='Сохранено · '+body.login;
  } catch { message.textContent='Проверьте соединение и обновите список.'; }
}
function renderStaff() {
  workspace.replaceChildren();
  const bar=element('div','',workspace);
  bar.className='row';
  element('h2','Сотрудники · '+directory.users.length,bar);
  button('Обновить',bar,()=>loadStaff());
  button('Добавить сотрудника',bar,()=>editStaff());
  const slot=element('div','',workspace);
  slot.id='editor';
  for(const user of directory.users) {
    const row=element('div','',workspace);
    row.className='row member';
    const info=element('div','',row);
    element('strong',user.login+(viewer.login===user.login?' · вы':''),info);
    element('div',(roles[user.role] || 'Ожидает назначения')+(user.blocked?' · Заблокирован':''),info);
    if(user.login!==viewer.login) button('Управление',row,()=>editStaff(user));
  }
  const log=element('details','',workspace);
  element('summary','Журнал доступа · последние 100 событий',log);
  for(const event of directory.events) {
    const d=JSON.parse(event.details);
    const line=element('div','',log);
    line.className='member';
    element('strong',actions[event.operation]+' · '+event.subject,line);
    element('div',new Date(event.occurred*1000).toLocaleString('ru-RU')+' · '+event.actor,line);
    if(d.role) element('div',roles[d.role]+(d.blocked?' · Заблокирован':'')+' · '+rightsText(d.rights),line);
  }
}
function editStaff(user) {
  const slot=document.querySelector('#editor');
  slot.replaceChildren();
  const f=element('form','',slot);
  f.method='post';
  element('h3',user ? 'Доступ · '+user.login : 'Новый сотрудник',f);
  function input(label,type,value='') {
    const l=element('label',label,f);
    const i=element('input','',l);
    i.type=type;
    i.value=value;
    return i;
  }
  const name=input('Логин · латинские буквы, цифры, точка, дефис, подчёркивание','text',user?.login);
  name.pattern='[a-zA-Z0-9][a-zA-Z0-9._\\-]{2,47}';
  name.required=true;
  name.disabled=!!user;
  const role=element('select','',element('label','Роль',f));
  for (const key of ['editor','moderator','admin']) element('option',roles[key],role).value=key;
  role.value=user?.role in roles ? user.role : 'editor';
  const permissions=element('fieldset','',f);
  function draw(selected) {
    permissions.replaceChildren();
    element('legend','Разрешённые разделы',permissions);
    for(const key of directory.roles.admin) {
      const l=element('label','',permissions);
      const c=element('input','',l);
      c.type='checkbox'; c.value=key; c.checked=selected.includes(key);
      c.disabled=role.value==='admin';
      l.append(labels[key]);
    }
    if(role.value==='admin') element('p','Полный доступ, включая управление сотрудниками.',permissions);
  }
  draw(user?.rights ?? directory.roles.editor);
  role.onchange=()=>draw(directory.roles[role.value]);
  const blocked=input('Заблокировать вход ','checkbox');
  blocked.checked=!!user?.blocked;
  const target={login:user?.login,version:user?.version};
  if(user) {
    element('p','Сохранение завершит все сеансы сотрудника.',f);
    button('Завершить сеансы',f,()=>confirm('Завершить все сеансы '+user.login+'?') && loadStaff({...target,action:'revoke'}));
  }
  const pass=input('Новый пароль · от 15 символов до 72 байт UTF-8','password');
  pass.autocomplete='new-password'; pass.required=!user;
  if(user) button('Сменить только пароль',f,()=>{
    if(pass.value && confirm('Сменить пароль и завершить сеансы?')) loadStaff({...target,action:'reset',password:pass.value});
  });
  const save=element('button',user?'Сохранить права и статус':'Создать',f);
  save.type='submit';
  button('Отмена',f,()=>slot.replaceChildren());
  f.onsubmit=e=>{
    e.preventDefault();
    if(user && pass.value) { alert('Для смены пароля нажмите «Сменить только пароль» или очистите поле.'); return; }
    if(role.value==='admin' && !confirm('Предоставить полный доступ к управлению сайтом?')) return;
    loadStaff({action:user?'update':'create',login:name.value.toLowerCase(),version:user?.version,
      password:user?undefined:pass.value,role:role.value,blocked:blocked.checked,
      rights:[...permissions.querySelectorAll(':checked')].map(c=>c.value)});
  };
  slot.scrollIntoView({block:'start'});
}





