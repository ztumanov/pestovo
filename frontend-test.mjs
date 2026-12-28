import {chromium} from 'playwright-core'
import {spawn} from 'node:child_process'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const php=spawn(resolve('.runtime/php/php.exe'),['-n','-d','extension_dir='+resolve('.runtime/php/ext'),'-d','extension=pdo_sqlite','-S','127.0.0.1:18846','-t','public'],{windowsHide:true,stdio:'ignore'})
let browser
try{
 browser=await chromium.launch({channel:'chrome',headless:true})
 for(const width of [1440,390,768,1024]){
 const page=await browser.newPage({deviceScaleFactor:width===1440?0.55:1,viewport:{width,height:width===390?844:900},reducedMotion:width===1024?'no-preference':'reduce'})
 const issues=[]
 page.on('pageerror',err=>issues.push(err.message))
 page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('ERR_FAILED'))issues.push(m.text())})
 await page.route(/^https:/,route=>route.abort())
 page.setDefaultTimeout(4500)
 await page.goto('http://127.0.0.1:18846/')
 await page.locator('h1').waitFor()
 await page.evaluate(()=>document.fonts.ready)
 if(width===1024) await page.waitForTimeout(1100)
 await page.screenshot({path:'var/home-'+width+'.png'})
 assert.equal(await page.locator('nav a').count(),6)
 await page.locator('.climate [role=status] button').waitFor()
 assert.equal(await page.locator('.albumGrid button').count(),6)
 await page.locator('.expandAlbum').click()
 assert.equal(await page.locator('.albumGrid button').count(),9)
 await page.locator('.albumFilters button').nth(1).click()
 assert.equal(await page.locator('.albumGrid button').count(),3)
 assert(await page.locator('.scene img').evaluate(img=>img.naturalWidth>0))
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 if(width===1440||width===390){
   await page.evaluate(async()=>{for(const img of document.images)img.loading='eager';await Promise.all([...document.images].map(img=>img.decode().catch(()=>{})))})
   await page.screenshot({path:'var/full-'+width+'.png',fullPage:true})
   await page.locator('.roomGrid a').first().click()
   await page.locator('dialog .cross').click()
   await page.goBack()
   await page.locator('.story').first().click()
   await page.locator('dialog .cross').click()
   await page.goBack()
   await page.route('**/api/reviews.php',route=>route.fulfill({status:201,json:{accepted:true}}))
   await page.locator('.feedback input[name=author]').fill('Гость')
   await page.locator('.feedback textarea').fill('Отзыв для проверки интерфейса')
   await page.locator('.feedback input[type=radio]').last().check()
   await page.locator('.agree input').check()
   await page.locator('.feedback button').click()
   await page.getByText('Спасибо за отзыв!').waitFor()
 }
 await page.locator('.controls button').nth(1).click()
 assert((await page.locator('.controls span').innerText()).startsWith('02'))
 if(width<961) await page.locator('button.mobile').click()
 await page.locator('nav button').click()
 await page.locator('dialog input').fill('лиценз')
 await page.keyboard.press('Escape')
 if(width<961) await page.locator('button.mobile').click()
 await page.locator('nav button').click()
 const title=(await (await page.request.get('http://127.0.0.1:18846/api/site.php')).json()).documents.at(-1).title
 await page.locator('dialog input').fill(title)
 await page.locator('dialog .result').first().click()
 await page.locator('#documents details[open]').first().waitFor()
 async function visit(path){
   await page.evaluate(h=>location.hash=h,path)
   await page.locator('section#'+path.split('/').at(-1)).waitFor({state:'attached'})
 }
 await visit('#/sitemap')
 const list=await page.locator('.tree a').evaluateAll(nodes=>nodes.map(a=>a.hash))
 assert(list.length>=40)
 if(width===1440||width===390){
   await page.screenshot({path:'var/map-'+width+'.png',fullPage:true})
   for(const path of list){
     await visit(path)
     assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),path)
     assert.equal(await page.locator('main h1').count(),1)
     for(const link of await page.locator('.related a').evaluateAll(nodes=>nodes.map(a=>a.hash)))assert(list.includes(link))
   }
   console.log(list.length,'routes')
 }
 await visit('#/stay/rooms')
 await page.locator('#rooms .link').first().click()
 await page.locator('dialog .cross').click()
 await visit('#/about/gallery')
 await page.locator('.photos button').first().click()
 await page.keyboard.press('ArrowRight')
 await page.keyboard.press('Escape')
 await visit('#/about/documents')
 await page.locator('#documents input').fill('неизвестныйдокумент')
 await page.getByText('Документы не найдены').waitFor()
 await visit('#/contacts/appeals/faq')
 await page.locator('#faq summary').first().click()
 assert.equal(await page.locator('#faq details[open]').count(),1)
 await page.locator('.eye').click()
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 console.log(width,issues)
 assert.deepEqual(issues,[])
 await page.close()
 }
}finally{await browser?.close();php.kill()}






