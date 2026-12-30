import {spawn,execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {existsSync,mkdtempSync,rmSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
if(existsSync('hosting.local.php')) throw Error('Run tests only in a local workspace without hosting.local.php');
const dir=mkdtempSync(resolve('var/auth-test-'));
const env={...process.env,SITE_MEDIA_DIR:dir+"/media",SITE_SESSION_DIR:dir+'/sessions',SITE_DSN:'sqlite:'+dir+'/test.db'};
const php=resolve('.runtime/php/php.exe');
const args=['-n','-d','extension_dir='+resolve('.runtime/php/ext'),'-d','extension=pdo_sqlite','-d','extension=gd','-d','extension=fileinfo','-d','extension=zip','-d','memory_limit=256M','-d','upload_max_filesize=100M','-d','post_max_size=102M'];
const password=randomBytes(24).toString('hex'),login='testuser';
const staff=action=>execFileSync(php,[...args,'backend/staff.php',action,login],{env,input:password});
const url='http://127.0.0.1:18786';
let server;
try {
  staff('create');
  for(const script of ['import','content-init','media-init'])execFileSync(php,[...args,'backend/'+script+'.php'],{env});
  server=spawn(php,[...args,'-S','127.0.0.1:18786','-t','public'],{env,windowsHide:true,stdio:'ignore'});
  await delay(500);
  assert.equal(server.exitCode,null);
  assert.equal((await fetch(url+'/admin/')).status,200);
  const credentials={action:'login',login,password};
  async function send(client,body,expected=200) {
    const r=await fetch(url+'/api/auth.php',{method:body?'POST':'GET',headers:{
      Cookie:client.cookie||'','Content-Type':'application/json','X-CSRF-Token':client.csrf||''
    },body:body && JSON.stringify(body)});
    const cookie=r.headers.get('set-cookie');
    if(cookie){
      assert.match(cookie,/HttpOnly/i);
      assert.match(cookie,/SameSite=Strict/i);
      client.cookie=cookie.split(';')[0];
    }
    const data=await r.json();
    assert.equal(r.status,expected);
    if(data.csrf) client.csrf=data.csrf;
    client.profile=data.profile; return data.login;
  }
  const a={},b={};
  assert.equal(await send(a),null);
  await send({cookie:a.cookie},credentials,403);
  const before=a.cookie;
  assert.equal(await send(a,credentials),login);
  assert.notEqual(before,a.cookie);
  async function manage(client,body,expected=200) {
    const r=await fetch(url+'/api/staff.php',{method:body?'POST':'GET',headers:{
      Cookie:client.cookie||'','Content-Type':'application/json','X-CSRF-Token':client.csrf||''
    },body:body && JSON.stringify(body)});
    const result=await r.json();
    assert.equal(r.status,expected);
    assert(!JSON.stringify(result).includes(password));
    assert(!JSON.stringify(result).includes('digest'));
    return result;
  }
  await manage({},null,401);
  const create={login:'writer',action:'create',password,role:'editor',rights:['news']};
  await manage({cookie:a.cookie},create,403);
  await manage(a,{...create,rights:['staff']},400);
  const first=await manage(a,create);
  await manage(a,create,409);
  const access={login:'writer',action:'update',version:1,role:'moderator',rights:['reviews']};
  await manage(a,{...access,login,blocked:true},403);
  const writer={}, other={...credentials,login:'writer'};
  await send(writer);
  await send(writer,other);
  assert.deepEqual(writer.profile.rights,['news']);
  async function content(c,key='',body,expected=200){
    const r=await fetch(url+'/api/content.php?section='+key,{method:body?'POST':'GET',headers:{
      Cookie:c.cookie||'','Content-Type':'application/json','X-CSRF-Token':c.csrf||''
    },body:body && JSON.stringify(body)});
    const result=await r.json();
    assert.equal(r.status,expected,key+' '+body?.action+' '+r.status);
    return result;
  }
  const published=async()=>await (await fetch(url+'/api/site.php')).json();
  const original=await published();
  async function checkCache(path){
    const first=await fetch(url+path);
    const tag=first.headers.get('etag');
    assert(tag);
    await first.arrayBuffer();
    const next=await fetch(url+path,{headers:{'If-None-Match':tag}});
    assert.equal(next.status,304);
    return tag;
  }
  await checkCache('/api/site.php');
  await content({},'news',null,401);
  assert.deepEqual(await content(writer),['news']);
  await content(writer,'rooms',null,403);
  await content(writer,'rooms',{action:'publish'},403);
  await content({cookie:a.cookie},'news',{action:'publish'},403);
  const keys=await content(a);
  assert.equal(keys.length,15);
  for(const key of keys){
    const first=await content(a,key);
    assert.deepEqual(first.data,original[key]);
    await content(a,key,{revision:1,action:'draft',data:first.data});
  }
  const tree=structuredClone(original.pages);
  tree[0].parent=tree[1].id;
  await content(a,'pages',{action:'publish',revision:2,data:tree},422);
  await content(a,'pages',{action:'publish',revision:2,data:tree.slice(1)},422);
  await content(writer,'pages',null,403);
  const changed=structuredClone(original.news);
  changed[0].title='Материал к публикации';
  const save={revision:2,action:'draft',data:changed};
  await content(writer,'news',{...save,data:[{...changed[0],password:'bad'}]},422);
  await content(writer,'news',{...save,data:[{...changed[0],image:'javascript:bad'}]},422);
  const draft=await content(writer,'news',save);
  assert.equal(draft.draft,true);
  assert.equal(draft.history[0].author,'writer');
  assert.deepEqual(await published(),original);
  await content(a,'news',save,409);
  await content(a,'news',{...save,revision:3,action:'publish'});
  assert.deepEqual(await published(),{...original,news:changed});
  const restored=await content(writer,'news',{action:'restore',revision:4,source:1});
  assert.deepEqual(restored.data,original.news);
  assert.equal(restored.draft,true);
  assert.deepEqual((await published()).news,changed);
  const dropped=await content(a,'news',{revision:5,action:'discard'});
  assert.equal(dropped.draft,false);
  assert.deepEqual(dropped.data,changed);
  async function media(client,action,file,name,info={},expected=200){
    const body=new FormData();
    body.set('action',action);
    if(file) body.set('file',new Blob([file]),name);
    for(const [k,v] of Object.entries(info)) body.set(k,v);
    const r=await fetch(url+'/api/media.php',{method:'POST',headers:{Cookie:client.cookie,'X-CSRF-Token':client.csrf||''},body});
    assert.equal(r.status,expected,action+' '+name+' '+r.status);
    return r.json();
  }
  const listing=async()=>await (await fetch(url+'/api/media.php',{headers:{Cookie:a.cookie}})).json();
  const pdf='%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF';
  await media(writer,'upload',pdf,'test.pdf',{},403);
  await media({cookie:a.cookie},'upload',pdf,'test.pdf',{},403);
  await media(a,'upload','not a pdf','test.pdf',{},422);
  await media(a,'upload','bad','test.php',{},422);
  const photo=await media(a,'upload',readFileSync('pestovo-main/public/images/pestovo_beach_1779780925661.png'),'фото.jpg');
  const thumb=await fetch(url+photo.url+'&thumb=1',{headers:{Cookie:a.cookie}});
  assert.equal(thumb.headers.get('content-type'),'image/webp');
  assert.equal(Buffer.from(await thumb.arrayBuffer()).toString('ascii',8,12),'WEBP');
  await media(a,'delete',null,null,{id:photo.id,version:1});
  execFileSync(php,[...args,'-r',`$z=new ZipArchive();$z->open($argv[1],ZipArchive::CREATE);$z->addFromString('[Content_Types].xml','<Types>wordprocessingml.document.main+xml</Types>');$z->addFromString('word/document.xml','<document/>');$z->close();`,dir+'/test.docx'],{env});
  await media(a,'upload',readFileSync(dir+'/test.docx'),'test.docx');
  const doc=await media(a,'upload',pdf,'test.pdf');
  const target={id:doc.id,version:1};
  const docs=structuredClone(original.documents);
  docs[0].pdfUrl=doc.url;
  await content(a,'documents',{action:'draft',revision:2,data:docs});
  assert.notEqual((await fetch(url+doc.url)).status,200);
  await media(a,'delete',null,null,target,409);
  await content(a,'documents',{action:'publish',revision:3,data:docs});
  assert.equal(await (await fetch(url+doc.url)).text(),pdf);
  const previousTag=await checkCache(doc.url);
  const range=await fetch(url+doc.url,{headers:{Range:'bytes=0-3'}});
  assert.equal(range.status,206);
  assert.equal(await range.text(),'%PDF');
  const replacement=await media(a,'replace',pdf+'\n','new.pdf',target);
  assert.equal(replacement.url,doc.url);
  assert.notEqual(await checkCache(doc.url),previousTag);
  assert.equal(await (await fetch(url+doc.url)).text(),pdf+'\n');
  await media(a,'replace',pdf,'again.pdf',target,409);
  await content(a,'documents',{action:'publish',revision:4,data:original.documents});
  await media(a,'delete',null,null,{...target,version:2},409);
  assert.equal((await listing()).items.length,2);
  assert.notEqual((await fetch(url+doc.url)).status,200);
  console.log('OK: media permissions, validation, WebP, DOCX, PDF, ranges, draft isolation, replacement, history protection');
  const guest={author:'Гость',text:'Отзыв из временной базы',rating:5,consent:true};
  async function submitReview(body){
    return (await fetch(url+'/api/reviews.php',{method:'POST',headers:{'Content-Type':'application/json','X-Site-Form':'review'},body:JSON.stringify(body)})).status;
  }
  assert.equal(await submitReview({...guest,consent:false}),422);
  assert.equal(await submitReview(guest),201);
  const queue=await content(a,'testimonials');
  assert.equal(queue.pending.length,1);
  assert.deepEqual((await published()).testimonials,original.testimonials);
  const approved=[queue.pending[0],...queue.data];
  const reviewed=await content(a,'testimonials',{revision:2,action:'draft',accept:queue.pending[0].id,data:approved});
  assert.equal(reviewed.pending.length,0);
  assert.deepEqual((await published()).testimonials,original.testimonials);
  await content(a,'testimonials',{revision:3,action:'publish',data:approved});
  assert.deepEqual((await published()).testimonials,approved);
  assert.equal(await submitReview(guest),201);
  const pending=(await content(a,'testimonials')).pending[0];
  const reject=async c=>(await fetch(url+'/api/reject-review.php',{method:'POST',headers:{Cookie:c.cookie,'Content-Type':'application/json','X-CSRF-Token':c.csrf},body:JSON.stringify({id:pending.id})})).status;
  assert.equal(await reject(writer),403);
  assert.equal(await reject(a),200);
  assert.equal((await content(a,'testimonials')).pending.length,0);
  assert.equal(await submitReview(guest),201);
  assert.equal(await submitReview(guest),429);
  console.log('OK: reviews, consent, moderation, publish, rejection, throttling');
  console.log('OK: 15 sections, rights, validation, draft privacy, conflicts, publish, restore, discard');
  await manage(writer,null,403);
  await manage(writer,{...access,role:'admin'},403);
  await manage(a,access);
  await manage(a,access,409);
  assert.equal(await send(writer),null);
  await send(writer,other);
  assert.equal(writer.profile.role,'moderator');
  await manage(writer,null,403);
  await manage(a,{...access,version:2,blocked:true});
  assert.equal(await send(writer),null);
  await send(writer,other,401);
  await manage(a,{...access,version:3,blocked:false});
  await send(writer,other);
  await manage(a,{...access,version:4,action:'revoke'});
  assert.equal(await send(writer),null);
  const final=await manage(a,{...access,version:5,action:'reset',password:password+'x'});
  await send(writer,other,401);
  await send(writer,{...other,password:password+'x'});
  assert.equal(final.events.length-first.events.length,5);
  console.log('OK: roles, custom rights, self-protection, conflict, block, unblock, revoke, reset, audit');
  await send(b);
  await send(b,credentials);
  await send(a,{action:'logoutAll'});
  assert.equal(await send(b),null);
  await send(a,credentials);
  const old={...a};
  await send(a,{action:'logout'});
  assert.equal(await send(old),null);
  await send(a,credentials);
  for(const key of ['active','started']) {
    const file=dir+'/sessions/sess_'+a.cookie.split('=')[1];
    const raw=readFileSync(file,'utf8');
    writeFileSync(file,raw.replace(new RegExp(key+'[|]i:[0-9]+;'),key+'|i:1;'));
    assert.equal(await send(a),null);
    await send(a,credentials);
  }
  staff('reset');
  assert.equal(await send(a),null);
  for(let i=0;i<5;i++) await send(a,{...credentials,password:'wrong'},401);
  await send(a,credentials,429);
  console.log('OK: HTTP login, cookie rotation, CSRF, logout, global revoke, password reset, rate limit');
} finally {
  if(server && server.exitCode===null) {server.kill();await new Promise(r=>server.once('exit',r))}
  rmSync(dir,{recursive:true,maxRetries:3});
}
