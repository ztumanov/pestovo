const cms=document.querySelector('#cms');
const sectionTitles={pages:'Страницы и меню',resortInfo:'Сведения о санатории',hero:'Главный экран',rooms:'Номера',medicalPrograms:'Лечебные программы',testimonials:'Отзывы',faqs:'Вопросы и ответы',news:'Новости',images:'Изображения сайта',extraImages:'Дополнительные фотографии',videos:'Видео',services:'Услуги',gallery:'Галерея',galleryCategories:'Категории галереи',documents:'Документы'};
const captions={photos:'Дополнительные фотографии номера',
  name:'Название',fullName:'Полное название',shortName:'Краткое название',opf:'Организационная форма',agency:'Ведомство',location:'Расположение',address:'Адрес',phone:'Телефон',phoneDirect:'Прямой номер',fax:'Факс',email:'Электронная почта',inn:'ИНН',kpp:'КПП',directorName:'Руководитель',directorRole:'Должность',licence:'Лицензия',licenceDate:'Дата лицензии',workingHours:'Часы работы',climatotherapyText:'Климатотерапия',historyText:'История санатория',
  badge:'Надпись',titleFirstPart:'Заголовок',titleSecondPart:'Вторая строка',subtitle:'Подзаголовок',ctaText:'Текст кнопки',defaultBackgroundMode:'Режим фона',stats:'Показатели',value:'Значение',label:'Подпись',description:'Описание',showStats:'Показывать показатели',slides:'Слайды',type:'Тип',url:'Ссылка',
  category:'Категория',area:'Площадь',capacity:'Вместимость',beds:'Спальные места',view:'Вид',price:'Цена',amenities:'Удобства',image:'Ссылка на изображение',title:'Заголовок',shortDesc:'Краткое описание',fullDesc:'Подробное описание',indications:'Показания',procedures:'Процедуры',duration:'Продолжительность',icon:'Значок',author:'Автор',role:'Статус',city:'Город',date:'Дата',text:'Текст',content:'Содержание',rating:'Оценка',stayDate:'Период отдыха',verified:'Проверено',avatar:'Аватар',question:'Вопрос',answer:'Ответ',excerpt:'Анонс',src:'Ссылка',code:'Код',categoryLabel:'Название категории',summary:'Описание',pdfUrl:'Ссылка на PDF или DOCX',fileSize:'Размер файла',uploadDate:'Дата загрузки',originalText:'Текст документа',
  hero:'Главная',suite:'Люкс',medical:'Лечение',nature:'Природа',block:'Корпус',standardRoom:'Стандарт',deluxeRoom:'Люкс',lobby:'Холл',pool:'Бассейн',dining:'Столовая',fitness:'Спортзал',palaceDroneYoutube:'Дворец · YouTube',alternativeYaltaYoutube:'Ялта · YouTube',swallowsNestYoutube:'Ласточкино гнездо · YouTube',crimeaCoastDroneYoutube:'Побережье · YouTube',coastalNatureDirect:'Прямая ссылка на видео'
};
const operations={original:'Исходная версия',draft:'Черновик',publish:'Публикация',restore:'Восстановление',discard:'Возврат к публикации'};
let galleryOptions=[];let dirty=false, epoch=0;
window.addEventListener('beforeunload',event=>{
  if(dirty){event.preventDefault();event.returnValue='';}
});
document.querySelector('section').addEventListener('click',e=>{
  if(e.target.matches('button') && dirty && !confirm('Выйти без сохранения изменений?')) e.stopImmediatePropagation();
},true);

function editFields(root,item,shape,changed) {
  const controls={};
  if('pdfUrl' in shape){
    const status=element('p','',root);
    status.textContent=!item.pdfUrl?'Файл не прикреплён':item.pdfUrl.startsWith('/documents/')?'Старая ссылка. Проверьте наличие файла и выберите его в медиатеке.':'Документ прикреплён';
    controls.status=status;
    const hint=element('p','',root);
    controls.accessibility=()=>{
      hint.textContent=item.originalText?.trim()?'Текстовая версия заполнена. Сверьте её с файлом перед публикацией.':
        'Текстовой версии нет. Проверьте разметку PDF для экранного доступа или добавьте полный текст документа ниже. Для сканов требуется распознавание и вычитка.';
    };
    controls.accessibility();
  }
  for(const [key,model] of Object.entries(shape)){
    if(key==='id') continue;
    const title=captions[key]||key;
    if(Array.isArray(model)){
      const group=element('div','',root);
      element('h3',title,group);
      editList(group,item[key]??=[],model[0],changed);
      continue;
    }
    const label=element('label',title,root);
    const long=['description','answer','text','excerpt','content','fullDesc','summary','originalText','historyText','climatotherapyText','subtitle','shortDesc'].includes(key);
    const options=activeTool==='gallery'&&key==='category'?galleryOptions:
      key==='type'&&activeTool==='hero'?[['photo','Фотография'],['video','Видео']]:
      key==='defaultBackgroundMode'?[['all','Все слайды'],['photo','Только фотографии'],['video','Только видео']]:null;
    const input=element(options?'select':long?'textarea':'input','',label);
    if(options){
      element('option','Выберите значение',input).value='';
      for(const [id,title] of options)element('option',title,input).value=id;
      if(item[key]&&!options.some(([id])=>id===item[key]))element('option','Прежнее значение · '+item[key],input).value=item[key];
    }
    controls[key]=input; if(typeof model==='boolean'){
      input.type='checkbox';input.checked=item[key];
    }else{
      if(typeof model==='number'){input.type='number';input.min=0;input.step='any';}
      if(key==='rating'){input.min=1;input.max=5;input.step=1;}
      input.value=item[key]??'';
      if(long) input.rows=['content','originalText'].includes(key)?9:4;
    }
    if(['pdfUrl','src','url','image','avatar','coastalNatureDirect'].includes(key) ||
        ['images','extraImages'].includes(document.querySelector('#cms select')?.value)) mediaButton(root,input,key,item,controls);
    input.oninput=()=>{
      if(key==='pdfUrl') controls.status.textContent=input.value?'Ссылка изменена':'Файл не прикреплён';
      item[key]=typeof model==='boolean'?input.checked:typeof model==='number'?input.valueAsNumber:input.value;
      if(key==='originalText')controls.accessibility?.();
      changed();
    };
  }
}
function editList(root,items,model,changed){
  let search;
  if(root.parentElement===cms){
    search=element('input','',root);search.type='search';search.placeholder='Поиск по материалам раздела';
    search.oninput=()=>draw();
  }
  const list=element('div','',root);
  function draw(open=-1){
    list.replaceChildren();
    items.forEach((item,i)=>{if(search?.value&&!JSON.stringify(item).toLowerCase().includes(search.value.toLowerCase()))return;
      const obj=typeof item==='object';
      const box=element(obj?'details':'div','',list);
      if(obj){
        box.open=i===open;
        const heading=element('summary','',box);
        const update=()=>heading.textContent=(i+1)+'. '+(item.title||item.name||item.question||item.author||item.label||item.url||'Новая запись');
        update();
        editFields(box,item,model,()=>{update();changed();});
      }else{
        const input=element('input','',box);
        input.value=item;
        input.setAttribute('aria-label','Строка '+(i+1));
        input.oninput=()=>{items[i]=input.value;changed();};
      }
      const bar=element('div','',box);bar.className='tools';
      for(const [text,delta] of [['Выше',-1],['Ниже',1]]) {
        const to=i+delta;
        if(to>=0&&to<items.length) button(text,bar,()=>{
          [items[i],items[to]]=[items[to],items[i]];changed();draw(to);
        });
      }
      button('Удалить',bar,()=>{
        if(confirm('Удалить запись из редактируемой версии?')){items.splice(i,1);changed();draw();}
      });
    });
  }
  draw();
  const add=button('Добавить запись',root,()=>{
    const entry=structuredClone(model);
    if(typeof entry==='object'){
      if('id' in entry) entry.id=crypto.randomUUID();
      if('rating' in entry) entry.rating=5;
      for(const key of Object.keys(entry)) if(Array.isArray(entry[key])) entry[key]=[];
    }
    if(search)search.value='';items.push(entry);changed();draw(items.length-1);list.lastElementChild?.scrollIntoView({block:'center'});
  });
  if(search)root.insertBefore(add,list);
}

async function startContent(user){
  const turn=++epoch;
  dirty=false;
  cms.replaceChildren();
  cms.hidden=!user;
  if(!user)return;

  const picker=element('select','',cms);
  picker.hidden=true;picker.setAttribute('aria-label','Раздел сайта');
  element('option','Выберите раздел',picker).value='';
  const msg=element('div','',cms);msg.setAttribute('role','status');
  const area=element('div','',cms);
  let key='',state;
  async function load(body){
    picker.disabled=true;area.inert=true;
    msg.textContent=body?'Сохраняем…':'Загрузка…';
    try{
      const res=await fetch('/api/content.php'+(key?'?section='+key:''),body?{
        method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':csrf},body:JSON.stringify(body)
      }:{});
      if(!res.ok){
        msg.textContent=({
          401:'Сеанс истёк. Скопируйте изменения перед повторным входом.',
          403:'Нет доступа. Проверьте сеанс.',
          409:'Раздел уже изменён. Ваш текст остался в форме. Скопируйте правки перед загрузкой новой версии.',
          413:'Размер раздела превышает 1 МБ.',
          422:'Проверьте обязательные названия, форматы ссылок и числовые поля.'
        })[res.status]||'Не удалось выполнить операцию. Попробуйте ещё раз.';
        return;
      }
      const data=await res.json();
      if(turn!==epoch)return;
      msg.textContent='';
      if(!key){
        for(const section of data)element('option',sectionTitles[section],picker).value=section;
        picker.disabled=false;startDesk(data);if(!data.length)msg.textContent='Нет доступных разделов.';
        return;
      }
      if(key==='gallery'){
        const site=await (await fetch('/api/site.php',{cache:'no-store'})).json();
        if(turn!==epoch)return;
        galleryOptions=site.galleryCategories.map(c=>[c.id,c.name]);
      }
      state=data;dirty=false;
      render();
      if(body)msg.textContent=({publish:'Опубликовано',draft:'Черновик сохранён',restore:'Версия восстановлена в черновик',discard:'Открыта опубликованная версия'})[body.action];
    }catch{msg.textContent='Нет подтверждения от сервера. Проверьте соединение и актуальную версию.';}
    finally{picker.disabled=false;area.inert=false;}
  }
  function render(){
    area.replaceChildren();
    const status=element('strong',(state.draft?'Общий черновик':'Опубликовано')+' · версия '+state.revision,area);
    const change=()=>{dirty=true;status.textContent='Есть несохранённые изменения';msg.textContent='';};
    const tools=element('div','',area);tools.className='tools sticky';
    const submit=action=>load({action,revision:state.revision,data:state.data});
    button('Сохранить черновик',tools,()=>submit('draft'));
    button('Опубликовать',tools,()=>confirm('Опубликовать весь раздел «'+sectionTitles[key]+'»?')&&submit('publish'));
    button('Обновить',tools,()=>{if(!dirty||confirm('Заменить изменения версией с сервера?'))load();});
    if(state.draft)button('Отменить черновик',tools,()=>confirm('Вернуться к опубликованным данным?')&&load({action:'discard',revision:state.revision}));
    const history=element('details','',area);
    element('summary','История версий · '+state.history.length,history);
    for(const entry of state.history){
      const row=element('div','',history);row.className='member';
      element('div','#'+entry.revision+' · '+operations[entry.operation]+(entry.source_rev?' из №'+entry.source_rev:'')+' · '+entry.author+(entry.occurred>0?' · '+new Date(entry.occurred*1000).toLocaleString('ru-RU'):''),row);
      if(Number(entry.revision)!==state.revision)button('Восстановить в черновик',row,()=>confirm('Заменить текущий черновик версией №'+entry.revision+'?')&&load({action:'restore',revision:state.revision,source:Number(entry.revision)}));
    }
    if(key==='testimonials' && state.pending?.length){
      element('h3','На модерации',area);
      for(const entry of state.pending){
        const card=element('article','',area);
        element('b',entry.author+' · '+entry.rating+'/5 · '+entry.date,card);
        element('p',entry.text,card);
        button('В общий черновик',card,()=>{
          if(dirty){msg.textContent='Сначала сохраните правки.';return;}
          load({action:'draft',revision:state.revision,accept:entry.id,data:[entry,...state.data]});
        });
        button('Отклонить',card,async()=>{
          if(!confirm('Удалить поступивший отзыв?'))return;
          try{
            const r=await fetch('/api/reject-review.php',{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':csrf},body:JSON.stringify({id:entry.id})});
            if(!r.ok)throw Error();
            card.remove();
          }catch{msg.textContent='Не удалось удалить отзыв. Обновите список.';}
        });
      }
      element('h3','Материалы раздела',area);
    }
    if(key==='pages')pageEditor(area,state.data,change);else if(Array.isArray(state.data)) editList(area,state.data,state.schema[0],change);
    else editFields(area,state.data,state.schema,change);
  }
  picker.onchange=()=>{
    if(dirty&&!confirm('Перейти без сохранения?')){picker.value=key;return;}
    key=picker.value;dirty=false;area.replaceChildren();msg.textContent='';
    if(key)load();
  };
  await load();
}








