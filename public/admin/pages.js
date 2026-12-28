let newPageRequested=false,selectedPage='';
function pageEditor(root,rows,change){
  const toolbar=element('div','',root);toolbar.className='tools';
  button('Создать страницу',toolbar,()=>create(''));
  const search=element('input','',toolbar);search.type='search';search.placeholder='Найти страницу';
  const columns=element('div','',root);columns.className='pageColumns';
  const tree=element('div','',columns),editor=element('div','',columns);
  tree.className='treePanel';
  function get(id){return rows.find(r=>r.id===id);}
  function ancestors(item){
    const chain=[];
    while(item){chain.unshift(item);item=get(item.parent);}
    return chain;
  }
  function create(parent){
    const id='page-'+crypto.randomUUID();
    rows.push({id,parent,title:'Новая страница',body:'',image:'',file:'',fileTitle:''});
    change();select(id);
    const input=editor.querySelector('input');input.focus();input.select();
  }
  function draw(){
    tree.replaceChildren();
    function branch(parent,depth){
      for(const row of rows.filter(r=>r.parent===parent)){
        if(row.title.toLowerCase().includes(search.value.toLowerCase())){
          const b=button(row.title||'Без названия',tree,()=>select(row.id));
          b.style.paddingLeft=(12+depth*15)+'px';
          b.classList.toggle('selected',row.id===selectedPage);
          if(!depth)b.classList.add('top');
        }
        branch(row.id,depth+1);
      }
    }
    branch('',0);
    if(!tree.children.length)element('p','Страницы не найдены',tree);
  }
  search.oninput=draw;
  function select(id){
    selectedPage=id;draw();editor.replaceChildren();
    tree.querySelector('.selected')?.scrollIntoView({block:'nearest'});
    const row=get(id);
    if(!row)return;
    const custom=id.startsWith('page-');
    function field(label,key,long=false){
      const input=element(long?'textarea':'input','',element('label',label,editor));input.value=row[key];
      if(long)input.rows=9;
      if(key==='title')input.maxLength=140;
      input.oninput=()=>{row[key]=input.value;change();if(key==='title')draw();};
    }
    field('Название страницы','title');
    const parent=element('select','',element('label','Расположение',editor));
    element('option','Верхнее меню',parent).value='';
    const children=rows.filter(x=>ancestors(x).includes(row));
    const height=Math.max(...children.map(x=>ancestors(x).length))-ancestors(row).length+1;
    for(const other of rows){
      const path=ancestors(other);
      if(!path.includes(row)&&path.length+height<=5)element('option',path.map(x=>x.title).join(' → '),parent).value=other.id;
    }
    parent.value=row.parent;
    parent.onchange=()=>{row.parent=parent.value;change();select(id);};
    const tools=element('div','',editor);tools.className='tools';
    const siblings=rows.filter(x=>x.parent===row.parent);
    for(const [text,step] of [['Выше',-1],['Ниже',1]]){
      const target=siblings[siblings.indexOf(row)+step];
      if(target)button(text,tools,()=>{
        const a=rows.indexOf(row),b=rows.indexOf(target);
        [rows[a],rows[b]]=[rows[b],rows[a]];change();select(id);
      });
    }
    if(ancestors(row).length<5)button('Добавить подраздел',tools,()=>create(id));
    if(custom&&children.length===1)button('Удалить страницу',tools,()=>{
      if(confirm('Удалить страницу из редактируемой структуры?')){
        rows.splice(rows.indexOf(row),1);change();select(row.parent||rows[0].id);
      }
    });
    const related={about:'resortInfo',institution:'resortInfo',history:'resortInfo',management:'resortInfo',directions:'resortInfo',contacts:'resortInfo',rooms:'rooms',stay:'rooms',news:'news',faq:'faqs',programs:'medicalPrograms',medical:'medicalPrograms',gallery:'gallery',services:'services',leisure:'services',food:'services',testimonials:'testimonials'};
    const source=related[id]||(!custom?'documents':null);
    if(source&&rail.querySelector('[data-tool="'+source+'"]'))button('Редактировать материалы → '+sectionTitles[source],editor,()=>showTool(source));
    field(custom?'Текст страницы':'Вводный текст перед основными материалами','body',true);
    function attachment(key,type,title,right){
      const block=element('div','',editor);
      const drawFile=()=>{
        block.replaceChildren();
        if(row[key]){
          if(type==='image')element('img','',block).src=row[key];
          else {const link=element('a','Скачать прикреплённый документ',block);link.href=row[key];}
        }
        const actions=element('div','',block);actions.className='tools';
        if(viewer.rights.includes(right))button((row[key]?'Заменить ':'Выбрать ')+title,actions,()=>openLibrary(type,file=>{
          row[key]=file.url;change();drawFile();
        }));
        if(row[key])button('Убрать со страницы',actions,()=>{row[key]='';change();drawFile();});
      };
      drawFile();
    }
    attachment('image','image','обложку','media');
    attachment('file','doc','документ','documents');
    field('Подпись ссылки на документ','fileTitle');
    button('Предпросмотр изменений',editor,()=>{
      const dialog=element('dialog','',editor);
      button('Закрыть',dialog,()=>dialog.close());
      element('h2',row.title,dialog);
      if(row.image)element('img','',dialog).src=row.image;
      element('p',row.body,dialog).style.whiteSpace='pre-line';
      if(row.file)element('a',row.fileTitle||'Скачать документ',dialog).href=row.file;
      dialog.onclose=()=>dialog.remove();dialog.showModal();
    });
    element('p','Сохранение и публикация применяются ко всей структуре страниц. Материалы разделов сохраняются отдельно.',editor);
  }
  if(newPageRequested){newPageRequested=false;create('');}
  else select(get(selectedPage)?.id||rows[0].id);
}
