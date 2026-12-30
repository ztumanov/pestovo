import {chromium} from 'playwright-core'
import {spawn} from 'node:child_process'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import axe from 'axe-core'
const php=spawn(resolve('.runtime/php/php.exe'),['-n','-d','extension_dir='+resolve('.runtime/php/ext'),'-d','extension=pdo_sqlite','-S','127.0.0.1:18849','-t','public'],{windowsHide:true,stdio:'ignore'})
let browser
try{
 browser=await chromium.launch({channel:'chrome'})
 const p=await browser.newPage({viewport:{width:1280,height:950},reducedMotion:'reduce'})
 const issues=[]
 p.on('pageerror',e=>issues.push(e.message))
 await p.route(/^https:/,route=>route.abort())
 const five=Array(5).fill(20)
 await p.route('https://api.open-meteo.com/**',r=>r.fulfill({json:{
   current:{time:'2026-07-12T10:00',temperature_2m:20,is_day:1,weather_code:0,relative_humidity_2m:68,wind_speed_10m:6,apparent_temperature:22},
   hourly:{time:['2026-07-12T10:00']},
   daily:{time:five.map((_,i)=>'2026-07-'+(12+i)),weather_code:five,temperature_2m_max:five,temperature_2m_min:five}
 }}))
 await p.addInitScript({content:axe.source})
 const url='http://127.0.0.1:18849/'
 p.setDefaultTimeout(5000)
 await p.goto(url)
 await p.waitForSelector('h1')
 const check=async label=>{
   const results=await p.evaluate(async()=> (await window.axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})).violations.map(v=>[v.id,v.nodes.slice(0,6).map(n=>n.target.join(' ')),v.nodes[0].failureSummary]))
   if(results.length)issues.push([label,results])
 }
 const widths=async label=>{
   const problems=await p.evaluate(()=>[...document.querySelectorAll('body *')].filter(e=>e.clientWidth>0&&e.scrollWidth>e.clientWidth+3&&e.getBoundingClientRect().width>0&&!e.matches('input,textarea,select,svg,svg *,img,video,.skip')&&!e.closest('dialog:not([open])')).map(e=>[e.tagName,e.className,e.scrollWidth-e.clientWidth]).slice(-5))
   if(problems.length)issues.push([label,problems])
 }
 await p.locator('.forecast').waitFor()
 await check('home')
 await p.keyboard.press('Tab')
 assert(await p.locator('.skip').evaluate(e=>e===document.activeElement))
 await p.keyboard.press('Enter')
 assert(await p.locator('main').evaluate(e=>e===document.activeElement))
 await p.locator('.eye').press('Enter')
 await p.locator('#reading-title:focus').waitFor()
 const select=text=>p.getByRole('button',{name:text,exact:true}).click()
 await p.screenshot({path:'var/reading.png'})
 await check('panel')
 await select('С засечками')
 await select('200%')
 await select('Большие')
 await select('Жёлтый на чёрном')
 await p.setViewportSize({width:320,height:900})
 await widths('panel 320')
 await select('Только подписи')
 await p.keyboard.press('Escape')
 assert(await p.locator('.eye:focus').count())
 await p.reload()
 await p.waitForSelector('html[data-size="4"][data-palette="4"] h1')
 await check('contrast')
 await p.locator('.eye').click()
 await select('Цветные')
 await p.keyboard.press('Escape')
 await p.locator('.albumGrid button').first().click()
 await widths('gallery modal')
 await p.keyboard.press('Escape')
 await p.locator('.mobile').click()
 await widths('menu')
 await p.locator('.disclose').first().click()
 await widths('submenu')
 await p.keyboard.press('Escape')
 await p.keyboard.press('Escape')
 await p.locator('.feedback .cta').click()
 await p.locator('[name=rating]:focus').waitFor()
 assert(await p.locator('[role=alert]').innerText())
 await p.goto(url+'#/sitemap')
 await p.locator('main h1:focus').waitFor()
 const list=await p.locator('.tree a').evaluateAll(nodes=>nodes.map(a=>a.hash))
 for(const width of [320,768,1440]){
   await p.setViewportSize({width,height:900})
   for(const path of ['#/',...list]){
     const old=await p.locator('main h1').elementHandle()
     await p.evaluate(hash=>location.hash=hash,path)
     await old.waitForElementState('hidden')
     await p.waitForSelector('main h1')
     await widths(width+path)
   }
   console.log(width,list.length,'routes plus home')
 }
 await p.locator('.eye').click()
 await select('Обычная версия')
 await p.waitForSelector('html:not(.reading)')
 for(const path of list){
   await p.goto(url+path)
   await p.waitForSelector("main h1:focus")
   await check(path)
 }
 console.log(JSON.stringify(issues.slice(0,10)))
 console.log('Issues:',issues.length)
 assert.equal(issues.length,0)
}finally{await browser?.close();php.kill()}
