// Приложение № 3. Стабильные идентификаторы используются в ссылках и поиске.
export type Page = {entry?:Entry,id:string,title:string,children?:Page[],links?:string[],hint?:string}
function page(id:string,title:string,hint?:string,links?:string[]):Page{return {id,title,hint,links}}
export const sections:Page[]=[
 {id:'about',title:'О санатории',children:[
   {id:'info',title:'Общая информация',children:[
     page('institution','Основные сведения об учреждении',undefined,['contacts','general']),
     page('management','Руководство'),page('history','История')]},
   {id:'documents',title:'Документация',children:[
     page('general','Учредительные и общие документы'),
     page('licenses','Лицензии и стандарты'),
     page('procurement','Закупки','Здесь будут размещены документы о закупках и ссылка на сведения учреждения в ЕИС.'),
     page('privacy','Персональные данные'),
     page('forms','Бланки и порядок обращений',undefined,['appeals']),
     page('finance','Финансовые документы')]},
   {id:'integrity',title:'Противодействие коррупции',children:[
     page('acts','Нормативные правовые и иные акты'),
     page('expertise','Антикоррупционная экспертиза'),
     page('guidance','Методические материалы'),
     page('declarations','Формы документов для заполнения'),
     page('income','Сведения о доходах, расходах, имуществе и обязательствах имущественного характера','Сведения будут сгруппированы по отчётным годам.'),
     page('commission','Комиссия по противодействию коррупции'),
     page('report','Обратная связь для сообщений о фактах коррупции')]},
   page('gallery','Галерея'),page('testimonials','Отзывы'),page('jobs','Вакансии'),page('news','Новости')
 ]},
 {id:'stay',title:'Размещение',children:[
   page('rooms','Номерной фонд и условия проживания'),
   page('guests','Информация для гостей',undefined,['faq']),
   page('prices','Цены и оплата','Здесь будут опубликованы условия бронирования, цены и порядок оплаты путёвок.',['finance'])]},
 {id:'medical',title:'Лечение',links:['licenses'],children:[
   page('programs','Медицинская деятельность',undefined,['licenses']),
   page('care','Виды медицинской помощи'),
   page('doctors','Медицинские работники',undefined,['jobs']),
   page('medicines','Лекарственное обеспечение')]},
 page('food','Питание','Здесь появятся график работы столовой, перечень лечебных диет и сведения о детском питании.'),
 {id:'services',title:'Услуги',links:['finance'],children:[
   page('paid','Платные услуги','Здесь будут размещены перечень платных услуг, цены и порядок оплаты.',['finance']),
   page('leisure','Сервис и отдых')]},
 {id:'contacts',title:'Контакты',children:[
   page('directions','Контактная информация и схема проезда'),
   page('authorities','Вышестоящие и контролирующие органы'),
   {id:'appeals',title:'Обращения граждан',links:['forms'],children:[
     page('faq','Частые вопросы'),
     page('electronic','Электронное обращение','Порядок направления электронных обращений готовится к публикации. Отправка через сайт пока недоступна.'),
     page('written','Письменное обращение',undefined,['forms']),
     page('responsible','Ответственные за работу с обращениями')]}
 ]}
]
export const sitemap=page('sitemap','Карта сайта')
function paths(items:Page[],parents:Page[]=[]):Page[][]{
 return items.flatMap(p=>[[...parents,p],...paths(p.children||[],[...parents,p])])
}
export const routes=new Map(paths([...sections,sitemap]).map(path=>[path.at(-1)!.id,path]))
export function href(id:string){return '#/'+(routes.get(id)||[]).map(p=>p.id).join('/')}
export function documentPage(id:string,category:string){
 const named:Record<string,string>={
 'reception-hours':'forms','staff-privacy':'privacy','privacy-policy':'privacy','citizen-appeals':'forms','payment-details':'finance','contract-sample':'finance',
 'general-license':'licenses','medical-care-types':'care','medical-staff-list':'doctors','vital-drugs':'medicines',
 'incoming-memo':'guests','selection-procedure':'guests','daily-schedule':'guests','sanatorium-rules':'general',
 'structure-yasnayapolyana':'institution','tourism-extract':'general','minzdrav-956n':'licenses','minzdrav-956n-v2':'licenses'}
 return Object.hasOwn(named,id)?named[id]:category==='constituent'?'general':category==='finance'?'finance':'documents'
}

export type Entry={id:string,title:string,parent:string,body:string,image:string,file:string,fileTitle:string}
export function configurePages(entries:Entry[]){
 if(!entries?.length)return
 const originals=new Map([...routes].map(([key,path])=>[key,path.at(-1)!]))
 function branch(parent:string):Page[]{
   return entries.filter(row=>row.parent===parent).map(row=>{
     const list=branch(row.id)
     return {...originals.get(row.id),id:row.id,title:row.title,entry:row,children:list.length?list:undefined}
   })
 }
 sections.splice(0,sections.length,...branch(''))
 routes.clear()
 for(const path of paths([...sections,sitemap]))routes.set(path.at(-1)!.id,path)
}


