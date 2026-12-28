const desk=document.querySelector('#desk'),rail=document.querySelector('#rail'),overview=document.querySelector('#overview');
const deskTitle=document.querySelector('#deskTitle');
let activeTool='home';
const groups=[
 ['Сайт',['pages','hero','resortInfo','news','faqs']],
 ['Отдых и лечение',['rooms','medicalPrograms','services']],
 ['Файлы и публикации',['documents','gallery','galleryCategories','images','extraImages','videos']],
 ['Обратная связь',['testimonials']]
];
function showTool(key){
  const picker=cms.querySelector('select');
  if(backupBusy)return;const editing=!['home','staff','backups'].includes(key);
  if(picker?.disabled)return;
  if(editing&&!Array.from(picker.options).some(o=>o.value===key))return;
  if(dirty&&key!==activeTool&&!confirm('Покинуть раздел без сохранения правок?'))return;
  if(key!==activeTool){
    dirty=false;
    if(picker){picker.value=editing?key:'';picker.dispatchEvent(new Event('change'));}
  }
  activeTool=key;
  deskTitle.textContent=sectionTitles[key]|| (key==='home'?'Обзор':key==='backups'?'Резервные копии':'Сотрудники и доступ');
  copies.hidden=key!=='backups';if(!copies.hidden)startBackups();
  cms.hidden=!editing;
  overview.hidden=key!=='home';
  workspace.hidden=key!=='staff';
  document.querySelector('#staffMessage').hidden=workspace.hidden;
  if(key==='staff')loadStaff();
  if(key==='home')refreshDesk();
  rail.querySelectorAll('button').forEach(b=>b.classList.toggle('selected',b.dataset.tool===key));
  rail.classList.remove('opened');
  window.scrollTo(0,0);
}
function startDesk(keys){
  rail.replaceChildren();
  activeTool='home';
  function entry(key,title){
    const b=button(title,rail,()=>showTool(key));b.dataset.tool=key;
  }
  entry('home','Обзор');
  if(canMedia())button('Медиатека',rail,()=>{rail.classList.remove('opened');openLibrary();});
  for(const [caption,group] of groups){
    const allowed=group.filter(k=>keys.includes(k));
    if(!allowed.length)continue;
    element('small',caption,rail);
    for(const key of allowed)entry(key,sectionTitles[key]);
  }
  if(viewer.role==='admin'){
    element('small','Управление',rail);entry('staff','Сотрудники и роли');entry('backups','Резервные копии');
  }
  showTool('home');
}
async function refreshDesk(){
  const owner=viewer;
  overview.replaceChildren();
  try{
    const r=await fetch('/api/dashboard.php');
    if(!r.ok)throw Error();
    const data=await r.json();
    if(owner!==viewer||activeTool!=='home')return;
    overview.replaceChildren();
    const list=Object.entries(data.items);
    const stats=element('div','',overview);stats.className='stats';
    for(const [key,title,n] of [['pages','Страницы',data.items.pages?.count],['news','Новости',data.items.news?.count],['documents','Документы',data.items.documents?.count],['testimonials','На модерации',data.pending]]){
      if(n==null)continue;
      const b=button('',stats,()=>showTool(key));
      element('span',title,b);element('strong',n,b);
    }
    const bar=element('div','',overview);bar.className='tools';
    if(data.items.pages)button('Создать страницу',bar,()=>{newPageRequested=true;showTool('pages');});
    if(canMedia())button('Загрузить файлы',bar,()=>openLibrary());
    button('Обновить',bar,refreshDesk);
    const drafts=list.filter(([,v])=>v.draft);
    element('h3','Черновики · '+drafts.length,overview);
    if(!drafts.length)element('p','Нет черновиков, ожидающих публикации.',overview);
    function line([key,v]){
      const row=button('',overview,()=>showTool(key));row.className='deskLine';
      element('b',sectionTitles[key],row);
      element('span',[v.author,new Date(v.time*1000).toLocaleString('ru-RU')].join(' · '),row);
    }
    drafts.forEach(line);
    element('h3','Последние публикации',overview);
    const recent=list.filter(([,v])=>v.time&&!v.draft).slice(0,6);
    recent.forEach(line);
    if(!recent.length)element('p','Здесь появятся обновления после публикации материалов.',overview);
    if(!list.length)element('p','Обратитесь к администратору для назначения прав.',overview);
  }catch{overview.textContent='Не удалось загрузить обзор. Проверьте подключение и сеанс.';}
}
document.querySelector('#toggleRail').onclick=()=>rail.classList.toggle('opened');

