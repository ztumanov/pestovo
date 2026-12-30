import {spawn,execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {existsSync,mkdtempSync,rmSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
if(existsSync('hosting.local.php')) throw Error('Run tests only in a local workspace without hosting.local.php');
const dir=mkdtempSync(resolve('var/auth-test-'));
const env={...process.env,SITE_BACKUP_DIR:dir+"/backups",SITE_MEDIA_DIR:dir+"/media",SITE_SESSION_DIR:dir+'/sessions',SITE_DSN:'sqlite:'+dir+'/test.db'};
const php=resolve('.runtime/php/php.exe');
const args=['-n','-d','extension_dir='+resolve('.runtime/php/ext'),'-d','extension=pdo_sqlite','-d','extension=gd','-d','extension=fileinfo','-d','extension=zip','-d','memory_limit=256M','-d','upload_max_filesize=100M','-d','post_max_size=102M'];
const password=randomBytes(24).toString('hex'),login='testuser';
const staff=action=>execFileSync(php,[...args,'backend/staff.php',action,login],{env,input:password});
const url='http://127.0.0.1:18789';
import {chromium} from 'playwright-core';let server,browser;
try {
  staff('create');
  for(const script of ['import','content-init','media-init'])execFileSync(php,[...args,'backend/'+script+'.php'],{env});
  server=spawn(php,[...args,'-S','127.0.0.1:18789','-t','public'],{env,windowsHide:true,stdio:'ignore'});
  await delay(500);
  assert.equal(server.exitCode,null);
  assert.equal((await fetch(url+'/admin/')).status,200);
  browser=await chromium.launch({channel:'chrome'})
  const p=await browser.newPage({viewport:{width:1380,height:940},deviceScaleFactor:0.75})
  p.setDefaultTimeout(4000)
  p.on('response',r=>{if(r.status()>=400)console.log(r.url(),r.status())})
  const errors=[]; p.on('pageerror',e=>errors.push(e.message))
  p.on('dialog',d=>d.accept(d.type()==='prompt'?'ВОССТАНОВИТЬ':undefined))
  await p.goto(url+'/admin/')
  const at=s=>p.locator(s)
  const click=name=>p.getByRole('button',{name,exact:true}).first().click()
  await at('[name=login]').fill(login)
  await at('[name=password]').fill(password)
  await click('Войти')
  await at('.stats').waitFor()
  assert.equal(await at('#desk').evaluate(el=>getComputedStyle(el).display),'grid')
  await p.screenshot({path:'var/admin-home.png'})
  await click('Создать страницу')
  const ed='.pageColumns>div:last-child '
  await at(ed+'input').first().fill('Тестовая страница')
  await at(ed+'select').selectOption('about')
  await at(ed+'textarea').fill('Новый материал')
  await click('Предпросмотр изменений')
  await click('Закрыть')
  await click('Сохранить черновик')
  await p.getByText('Черновик сохранён',{exact:true}).waitFor()
  const site=async()=>await (await p.request.get(url+'/api/site.php')).json()
  assert.equal((await site()).pages.length,45)
  await click('Опубликовать')
  await p.getByText('Опубликовано',{exact:true}).waitFor()
  const added=(await site()).pages.at(-1)
  assert.equal(added.title,'Тестовая страница')
  const pub=await browser.newPage()
  await pub.goto(url+'/#/about/'+added.id)
  await pub.getByText('Новый материал',{exact:true}).waitFor({timeout:3000})
  await pub.close()
  await click('Удалить страницу')
  await click('Опубликовать')
  await p.getByText('Опубликовано',{exact:true}).waitFor()
  assert.equal((await site()).pages.length,45)
  await p.screenshot({path:'var/admin-pages.png'})
  await click('Медиатека')
  await at('#library input[type=file]').setInputFiles({name:'photo.jpg',mimeType:'image/jpeg',buffer:readFileSync('pestovo-main/public/images/pestovo_beach_1779780925661.png')})
  await at('#library article').first().waitFor()
  await click('Закрыть')
  await p.request.post(url+'/api/reviews.php',{headers:{'X-Site-Form':'review'},data:{author:'Гость',text:'Отзыв из временной базы',rating:5,consent:true}})
  await click('Отзывы')
  await click('В общий черновик')
  await p.getByText('Черновик сохранён',{exact:true}).waitFor()
  await click('Опубликовать')
  await p.getByText('Опубликовано',{exact:true}).waitFor()
  assert.equal((await site()).testimonials[0].author,'Гость')
  await click('Галерея')
  await at('#cms details').nth(1).locator('summary').click()
  assert.equal(await at('#cms details').nth(1).locator('select option').count(),5)
  await click('Сотрудники и роли')
  await click('Добавить сотрудника')
  await click('Обзор')
  await at('.stats').waitFor()
  await click('Резервные копии')
  await click('Создать копию')
  await at('.copyList article').waitFor()
  await click('Проверить')
  await p.getByText('Подпись и содержимое архива проверены.').waitFor()
  const download=p.waitForEvent('download')
  await p.getByText('Скачать ZIP').click()
  const zip=dir+'/export.zip'
  await (await download).saveAs(zip)
  await click('Удалить')
  await at('.copyList article').waitFor({state:'detached'})
  await at('#backups input').setInputFiles(zip)
  await at('.copyList article').waitFor()
  await p.screenshot({path:'var/admin-backups.png'})
  const getMedia=async()=>await (await p.request.get(url+'/api/media.php')).json()
  const file=(await getMedia()).items[0]
  const bytes=await (await p.request.get(url+file.url)).body()
  assert(bytes.length>100)
  const csrf=(await (await p.request.get(url+'/api/auth.php')).json()).csrf
  const headers={'X-CSRF-Token':csrf}
  assert.equal((await p.request.post(url+'/api/media.php',{headers,multipart:{action:'delete',id:file.id,version:'1'}})).status(),200)
  assert.equal((await getMedia()).items.length,0)
  const originalSite=await site()
  const changedInfo={...originalSite.resortInfo,name:'После резервного копирования'}
  assert.equal((await p.request.post(url+'/api/content.php?section=resortInfo',{headers,data:{action:'publish',revision:1,data:changedInfo}})).status(),200)
  assert.equal((await site()).resortInfo.name,changedInfo.name)
  const invalid=await p.request.post(url+'/api/backups.php',{headers,multipart:{archive:{name:'bad.zip',mimeType:'application/zip',buffer:Buffer.from('bad')}}})
  assert.equal(invalid.status(),422)
  assert.equal((await p.request.post(url+'/api/backups.php',{data:{action:'create'}})).status(),403)
  await click('Восстановить')
  await at('[name=login]').waitFor()
  await at('[name=login]').fill(login)
  await at('[name=password]').fill(password)
  await click('Войти')
  await at('.stats').waitFor()
  assert.equal((await getMedia()).items.length,1)
  assert.deepEqual(await (await p.request.get(url+file.url)).body(),bytes)
  assert.deepEqual(await site(),originalSite)
  const copies=await (await p.request.get(url+'/api/backups.php')).json()
  assert.equal(copies.items.length,2)
  assert(copies.items.some(x=>x.type==='automatic'))
  console.log('OK: backup, verify, download, delete, upload, invalid archive, CSRF, rollback, safety copy')
  await p.setViewportSize({width:390,height:844})
  await click('Меню')
  await click('Страницы и меню')
  await at('.treePanel').waitFor()
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  console.log('OK: login, draft, publish, public page, removal, files, reviews, staff, mobile')
  assert.deepEqual(errors,[])
  const fresh={...env,SITE_DSN:'sqlite:'+dir+'/fresh.db',SITE_MEDIA_DIR:dir+'/fresh-media'}
  const restore=()=>execFileSync(php,[...args,'backend/first-restore.php',copies.items.find(x=>x.type==='manual').id],{env:fresh,stdio:'pipe'})
  restore()
  const inspect=code=>execFileSync(php,[...args,'-r',"require 'backend/backup.php'; $db=database(); "+code],{env:fresh})
  const verify=()=>{
    assert.deepEqual(JSON.parse(inspect('echo encodeData(publishedData($db));')),originalSite)
    assert.deepEqual(inspect("readfile(mediaDir().'/'.$db->query('SELECT storage_key FROM media_files')->fetchColumn());"),bytes)
    assert.equal(inspect("echo $db->query('SELECT COUNT(*) FROM staff')->fetchColumn();").toString(),'0')
  }
  verify()
  assert.throws(restore)
  verify()
  console.log('OK: clean install, media integrity, no transferred accounts, second install refused')
}finally{
  await browser?.close()
  if(server&&server.exitCode===null){server.kill();await new Promise(r=>server.once('exit',r))}
  rmSync(dir,{recursive:true,maxRetries:3})
}
