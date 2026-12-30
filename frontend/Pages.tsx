import {useEffect} from 'react'
import {ArrowRight,FileClock,Download,UserRound} from 'lucide-react'
import {sections,routes,href,documentPage,type Page} from './layout'
import {Medical,Rooms,News,FAQ,Documents,Contacts,Services,Gallery,Reviews} from './Sections'
import {phone,type Props} from './shared'
import {Home} from './Home'

import {Links,Tree,PageHeading,SectionMenu} from './PageLayout'
function Pending({hint}:{hint?:string}){
 return <div className="pending"><FileClock size={25}/><div><b>Информация готовится к публикации</b>{hint&&<p>{hint}</p>}</div></div>
}
function Body({p,d}:{p:Page}&Props){
 const r=d.resortInfo
 const docs=d.documents.filter(x=>documentPage(x.id,x.category)===p.id)
 const pending=p.entry?.body||p.entry?.file||p.entry?.image||p.children?null:<Pending hint={p.hint}/>
 const collection=(list=docs)=>list.length?<Documents d={{...d,documents:list}}/>:pending
 switch(p.id){
  case 'sitemap':return <div className="tree"><Tree items={sections}/></div>
  case 'info':case 'about':return null
  case 'institution':return <><dl className="registry">
    <div><dt>Полное наименование</dt><dd>{r.fullName}</dd></div>
    <div><dt>Краткое наименование</dt><dd>{r.shortName}</dd></div>
    <div><dt>ИНН / КПП</dt><dd>{r.inn} / {r.kpp}</dd></div>
    <div><dt>Адрес</dt><dd>{r.address}</dd></div>
    <div><dt>Режим работы</dt><dd>{r.workingHours}</dd></div>
    <div><dt>Связаться</dt><dd><a href={phone(r.phone)}>{r.phone}</a><br/><a href={'mailto:'+r.email}>{r.email}</a></dd></div>
  </dl>{docs.length>0&&collection()}</>
  case 'management':return r.directorName?<div className="director"><UserRound size={36}/><div><h2>{r.directorName}</h2><p>{r.directorRole}</p></div></div>:<Pending/>
  case 'history':return r.historyText?<p className="historyCopy">{r.historyText}</p>:<Pending/>
  case 'documents':return <><h2>Все документы</h2>{collection(d.documents)}</>
  case 'gallery':return <Gallery d={d}/>
  case 'testimonials':return <Reviews d={d}/>
  case 'news':return <News d={d}/>
  case 'rooms':case 'stay':return <Rooms d={d}/>
  case 'medical':case 'programs':return <Medical d={d}/>
  case 'food':return <><Services d={{...d,services:d.services.filter(s=>s.category==='dining')}}/>{pending}</>
  case 'services':return <Services d={d}/>
  case 'leisure':return <Services d={{...d,services:d.services.filter(s=>!['medical','dining'].includes(s.category))}}/>
  case 'contacts':case 'directions':return <Contacts d={d}/>
  case 'faq':return <FAQ d={d}/>
  case 'appeals':case 'integrity':return null
  default:return collection()
 }
}
export function Pages({d,hash}:Props&{hash:string}){
 const [route,anchor]=hash.slice(1).split('?')
 const id=route.split('/').at(-1)||''
 const path=routes.get(id)
 const current=path?.at(-1)
 useEffect(()=>{
   document.title=current?current.title+' — '+d.resortInfo.name:d.resortInfo.name
   const target=new URLSearchParams(anchor).get('item')
   const el=target?document.getElementById(target):null
   if(el instanceof HTMLDetailsElement)el.open=true
   if(target){
     const focus=el?.querySelector<HTMLElement>('summary,button')??el??document.querySelector<HTMLElement>('main h1')
     if(focus){if(focus.tabIndex<0)focus.tabIndex=-1;focus.focus({preventScroll:true})}
   }
   if(el instanceof HTMLElement && el.tagName==='ARTICLE')el.querySelector('button')?.click()
   if(el)el.scrollIntoView({behavior:'instant'})
   else window.scrollTo({top:0,behavior:'instant'})
 },[hash,d,current,anchor])
 if(!current||!path)return <Home d={d}/>
 const parent=path.at(-2)
 const related=current.links?.filter(key=>routes.has(key))
 return <div className="inside">
   <PageHeading path={path} d={d}/>
   <div className={'wrap pageBody'+(parent?' withSide':'')}>
     {parent&&<SectionMenu parent={parent} current={current}/>}
     <section className="visible" aria-label={current.title} id={current.id}>
       {['info','about'].includes(current.id)&&<p className="institutionName">{d.resortInfo.fullName}</p>}
       {current.entry&&<div className="pageCopy">
         {current.entry.image&&<img src={current.entry.image} alt={current.title}/>}
         {current.entry.body&&<p>{current.entry.body}</p>}
         {current.entry.file&&<a href={current.entry.file} className="link"><Download size={18}/>{current.entry.fileTitle||'Скачать документ'}</a>}
       </div>}
       {current.children&&<Links items={current.children}/>}
       <Body p={current} d={d}/>
       {!!related?.length&&<div className="related">{related.map(key=><a key={key} className="link" href={href(key)}>{routes.get(key)!.at(-1)!.title}<ArrowRight size={16}/></a>)}</div>}
     </section>
   </div>
 </div>
}



