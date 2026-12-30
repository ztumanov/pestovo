const copies=document.querySelector('#backups');
let backupBusy=false;
async function backupRequest(action,id,confirmText,file){
  if(backupBusy)return;
  backupBusy=true;
  const owner=viewer;
  const status=copies.querySelector('[role=status]');
  status.textContent=({create:'Создаём и проверяем архив…',restore:'Создаём страховочную копию и восстанавливаем сайт…',verify:'Проверяем содержимое…',import:'Загружаем и проверяем архив…',delete:'Удаляем архив…'})[action]||'Загружаем список…';
  copies.querySelectorAll('button,input').forEach(el=>el.disabled=true);
  try{
    const options={cache:'no-store'};
    if(action){
      options.method='POST';
      options.headers={'X-CSRF-Token':csrf};
      if(file){
        options.body=new FormData();
        options.body.set('archive',file);
      }else{
        options.headers['Content-Type']='application/json';
        options.body=JSON.stringify({action,id,confirm:confirmText});
      }
    }
    const response=await fetch('/api/backups.php',options);
    if(owner!==viewer)return;
    if(!response.ok)throw Error(({401:'Войдите в кабинет заново.',403:'Нет доступа или сеанс устарел.',409:'Этот архив уже есть в списке.',413:'Архив превышает лимит загрузки сервера.',422:'Архив повреждён или подписан другим ключом. Восстановление не выполнено.',507:'Недостаточно места для операции. Проверьте лимит копий и свободное место на хостинге.',423:'Сайт занят. Повторите операцию через несколько секунд.'})[response.status]||'Сервер не подтвердил операцию. Обновите список и проверьте свободное место и журнал сервера.');
    const data=await response.json();
    if(data.restored){
      alert('Сайт восстановлен. Страховочная копия сохранена. Все сеансы завершены, войдите заново.');
      location.reload();return;
    }
    status.textContent=data.message||'';
    const list=copies.querySelector('.copyList');
    list.replaceChildren();
    element('h3','Архивы · '+data.items.length+' · '+bytesLabel(data.items.reduce((n,x)=>n+x.size,0)),list);
    if(!data.items.length)element('p','Пока нет сохранённых копий.',list);
    for(const entry of data.items){
      const card=element('article','',list);
      const date=new Date(entry.created*1000).toLocaleString('ru-RU');
      element('b',date+' · '+(entry.invalid?'Ошибка архива':entry.type==='automatic'?'Перед восстановлением':'Ручная копия'),card);
      element('div',bytesLabel(entry.size)+' · '+entry.id.slice(0,8)+(entry.invalid?'':' · '+entry.author+' · Файлов в медиатеке: '+entry.counts.media_files+' · Версий: '+entry.counts.content_history+' · Отзывов в очереди: '+entry.counts.review_queue),card);
      const tools=element('div','',card);tools.className='tools';
      if(!entry.invalid){
        const link=element('a','Скачать ZIP',tools);
        link.href='/api/backups.php?download='+entry.id;
        link.download='';
        button('Проверить',tools,()=>backupRequest('verify',entry.id));
        button('Восстановить',tools,()=>{
          const answer=prompt('Вернуть сайт к состоянию на '+date+'? Текущие материалы, файлы и очередь отзывов будут заменены. Перед этим создастся страховочная копия. Все сотрудники выйдут из системы. Введите ВОССТАНОВИТЬ для подтверждения.');
          if(answer==='ВОССТАНОВИТЬ')backupRequest('restore',entry.id,answer);
          else if(answer!==null)status.textContent='Подтверждение не совпало. Восстановление отменено.';
        });
      }
      button('Удалить',tools,()=>{
        if(confirm('Удалить архив от '+date+' с сервера? Отменить удаление нельзя.'))backupRequest('delete',entry.id);
      });
    }
    if(data.quota)element('p','Архивы занимают '+(data.used/1e9).toFixed(2)+' из '+(data.quota/1e9).toFixed(1)+' ГБ.',list);
    element('p','Лимит загрузки PHP: '+data.limit+'. Для крупных копий используйте список на сервере.',list);
  }catch(e){status.textContent=e.message;}
  finally{backupBusy=false;copies.querySelectorAll('button,input').forEach(el=>el.disabled=false);}
}
function startBackups(){
  copies.replaceChildren();
  element('h2','Материалы и файлы сайта',copies);
  element('p','Восстанавливаются страницы, настройки, публикации, черновики, история, очередь отзывов и медиатека. Учётные записи, права сотрудников и журнал сохраняются. Код приложения входит в ZIP для ручного развёртывания.',copies);
  const bar=element('div','',copies);bar.className='tools';
  button('Создать копию',bar,()=>backupRequest('create'));
  const input=element('input','',copies);input.type='file';input.accept='.zip';input.hidden=true;
  button('Загрузить ZIP',bar,()=>input.click());
  input.onchange=()=>{const file=input.files[0];input.value='';if(file)backupRequest('import',null,null,file);};
  button('Обновить',bar,()=>backupRequest());
  element('p','Загрузка добавляет архив в список без изменения сайта. Принимаются только копии с ключом этой установки. ZIP содержит неопубликованные данные и не зашифрован. Храните его в защищённом месте.',copies);
  element('strong','',copies).setAttribute('role','status');
  element('div','',copies).className='copyList';
  backupRequest();
}
