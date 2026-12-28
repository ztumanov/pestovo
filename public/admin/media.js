const library=document.querySelector('#library');
const bytesLabel=n=>new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2}).format(n/1048576)+' МБ';
const canMedia=()=>viewer?.rights.some(r=>['media','documents'].includes(r));
function mediaButton(root,input,key,item,controls){
  const doc=key==='pdfUrl';

  if(!viewer.rights.includes(doc?'documents':'media'))return;
  const video=()=>key==='coastalNatureDirect'||(key==='url'&&item.type==='video');
  if(!doc){
    const preview=element('img','',root);preview.alt='';preview.className='fileThumb';preview.loading='lazy';
    const refresh=()=>{
      preview.hidden=video()||!/^\/api\/file\.php\?id=[a-f0-9]{32}$/.test(input.value);
      if(!preview.hidden)preview.src=input.value+'&thumb=1';
    };
    input.addEventListener('input',refresh);
    controls.type?.addEventListener('change',refresh);refresh();
  }
  button('Выбрать из медиатеки',root,()=>openLibrary(doc?'doc':video()?'video':'image',file=>{
    input.value=file.url;
    input.dispatchEvent(new Event('input'));
    if(doc){
      for(const [field,value] of Object.entries({fileSize:bytesLabel(file.size),uploadDate:new Date(file.updated*1000).toLocaleDateString('ru-RU')})){
        controls[field].value=value;
        controls[field].dispatchEvent(new Event('input'));
      }
      controls.status.textContent='Выбран файл «'+file.name+'»';
    }
  }));
}
function setupLibrary(){
  if(library.open)library.close();
  library.replaceChildren();
  document.querySelector('#openLibrary').hidden=!canMedia();
}
document.querySelector('#openLibrary').onclick=()=>openLibrary();
function openLibrary(mode='',choose=null){
  library.replaceChildren();
  const top=element('div','',library);top.className='row';
  element('h2','Медиатека',top);
  button('Закрыть',top,()=>library.close());
  const usage=element('div','',library);
  const meter=element('progress','',library);
  meter.setAttribute('aria-label','Занято в медиатеке');
  const formats={image:'.jpg,.jpeg,.png,.webp',doc:'.pdf,.docx',video:'.mp4,.webm'};
  const types=Object.keys(formats).filter(k=>viewer.rights.includes(k==='doc'?'documents':'media')&&(!mode||mode===k));
  const drop=element('label','Перетащите файлы сюда или выберите с компьютера',library);
  drop.className='drop';
  const picker=element('input','',drop);
  picker.type='file';picker.multiple=true;picker.accept=types.map(k=>formats[k]).join(',');
  element('div','Фото до 12 МБ и 16 Мп · документы до 20 МБ · видео до 100 МБ',drop);
  const filters=element('div','',library);filters.className='row';
  const search=element('input','',filters);search.type='search';search.placeholder='Поиск по названию';
  const filter=element('select','',filters);filter.setAttribute('aria-label','Тип файла');
  element('option','Все форматы',filter).value='';
  for(const key of types)element('option',({doc:'Документы',image:'Изображения',video:'Видео'})[key],filter).value=key;
  const message=element('div','',library);message.setAttribute('role','status');
  const grid=element('div','',library);grid.className='mediaGrid';
  let items=[],busy=false;
  async function refresh(){
    const r=await fetch('/api/media.php');
    if(!r.ok)throw Error('Не удалось получить список. Проверьте права и сеанс.');
    const data=await r.json();items=data.items;
    meter.max=data.quota;meter.value=data.total;
    usage.textContent='Занято '+bytesLabel(data.total)+' из '+bytesLabel(data.quota)+' · доступно файлов '+items.length;
    draw();
  }
  async function submit(files,old=null){
    if(busy||!files.length)return;
    busy=true;picker.disabled=true;grid.inert=true;
    const errors=[];
    let done=0;
    for(const file of files){
      message.textContent='Обработка '+(done+errors.length+1)+' из '+files.length;
      const body=new FormData();
      body.set('action',file?(old?'replace':'upload'):'delete');
      if(file)body.set('file',file);
      if(old){body.set('id',old.id);body.set('version',old.version);}
      try{
        const r=await fetch('/api/media.php',{method:'POST',headers:{'X-CSRF-Token':csrf},body});
        if(!r.ok)throw Error(({401:'Сеанс истёк',403:'Нет доступа',409:'Файл используется или уже изменён',413:'Превышен размер файла',422:'Проверьте формат, содержимое и разрешение',507:'Исчерпан лимит медиатеки'})[r.status]||'Ошибка сервера');
        done++;
      }catch(e){errors.push((file||old).name+' — '+e.message);}
    }
    try{await refresh();}catch(e){errors.push(e.message);}
    message.textContent='Выполнено: '+done+'. '+errors.join(' · ');
    picker.value='';picker.disabled=false;grid.inert=false;busy=false;
  }
  function draw(){
    grid.replaceChildren();
    for(const file of items){
      const type=file.kind==='webp'?'image':['pdf','docx'].includes(file.kind)?'doc':'video';
      if(!types.includes(type)||filter.value&&filter.value!==type||!file.name.toLowerCase().includes(search.value.toLowerCase()))continue;
      const card=element('article','',grid);
      if(type==='image'){
        const img=element('img','',card);img.alt='';img.loading='lazy';img.src=file.url+'&thumb=1&v='+file.version;
      }else element('b',file.kind.toUpperCase(),card);
      element('strong',file.name,card);
      element('div',bytesLabel(file.size)+' · '+file.author,card);
      element('div',file.published?'Опубликован':file.used.length?'В черновиках или истории':'Не используется',card);
      if(file.used.length)element('div',file.used.map(k=>sectionTitles[k]).join(', '),card);
      const link=element('a',type==='doc'?'Скачать':'Открыть',card);link.href=file.url;link.target='_blank';link.rel='noopener';
      if(choose)button('Выбрать',card,()=>{choose(file);library.close();});
      button('Копировать ссылку',card,async()=>{
        try{await navigator.clipboard.writeText(location.origin+file.url);message.textContent='Ссылка скопирована';}
        catch{message.textContent=location.origin+file.url;}
      });
      if(!file.used.length||viewer.role==='admin')button('Заменить',card,()=>{
        const replacement=document.createElement('input');replacement.type='file';
        replacement.accept=type==='image'?formats.image:'.'+file.kind;
        replacement.onchange=()=>{
          if(replacement.files.length&&confirm('Заменить файл по той же ссылке во всех версиях? Старое содержимое будет удалено.'))submit([...replacement.files],file);
        };
        replacement.click();
      });
      if(!file.used.length)button('Удалить',card,()=>{if(confirm('Удалить файл «'+file.name+'»?'))submit([null],file);});
    }
    if(!grid.children.length)element('p','Файлы не найдены',grid);
  }
  search.oninput=filter.onchange=draw;
  picker.onchange=()=>submit([...picker.files]);
  drop.ondragover=e=>{e.preventDefault();drop.classList.add('over');};
  drop.ondragleave=()=>drop.classList.remove('over');
  drop.ondrop=e=>{e.preventDefault();drop.classList.remove('over');submit([...e.dataTransfer.files]);};
  library.showModal();
  refresh().catch(e=>message.textContent=e.message);
}


