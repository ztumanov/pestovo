import {useEffect} from 'react'
import {ArrowRight,ChevronRight,FileClock} from 'lucide-react'
import {sections,routes,href,documentPage,type Page} from './layout'
import {Medical,Rooms,News,FAQ,Documents,Contacts,Services,Gallery,Reviews} from './Sections'
import {type Props} from './shared'
import {Home} from './Home'

function Links({items}:{items:Page[]}){
 return <div className="pageLinks">{items.map(p=><a key={p.id} href={href(p.id)}>{p.title}<ArrowRight size={18}/></a>)}</div>
}
function Tree({items}:{items:Page[]}){
 return <ul>{items.map(p=><li key={p.id}><a href={href(p.id)}>{p.title}</a>{p.children&&<Tree items={p.children}/>}</li>)}</ul>
}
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
  case 'info':case 'about':return <p>{r.fullName}</p>
  case 'institution':return <><p>{r.fullName}</p><p>{r.shortName}</p><p>ИНН {r.inn} · КПП {r.kpp}</p><p>{r.address}</p><p>{r.workingHours}</p><p>{r.phone} · {r.email}</p>{docs.length>0&&collection()}</>
  case 'management':return r.directorName?<><h3>{r.directorName}</h3><p>{r.directorRole}</p></>:<Pending/>
  case 'history':return r.historyText?<p>{r.historyText}</p>:<Pending/>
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
   if(el instanceof HTMLElement && el.tagName==='ARTICLE')el.querySelector('button')?.click()
   if(el)el.scrollIntoView({behavior:'instant'})
   else window.scrollTo({top:0,behavior:'instant'})
 },[hash,d,current,anchor])
 if(!current||!path)return <Home d={d}/>
 const parent=path.at(-2)
 return <div className="wrap inside">
   <div className="crumbs"><a href="#/">Главная</a>{path.slice(0,-1).map(p=><a key={p.id} href={href(p.id)}><ChevronRight size={15}/>{p.title}</a>)}<ChevronRight size={15}/><span>{current.title}</span></div>
   <div className={parent?'withSide':''}>
     {parent&&<aside><a href={href(parent.id)}>{parent.title}</a>{parent.children?.map(p=><a key={p.id} aria-current={p===current?'page':undefined} href={href(p.id)}>{p.title}</a>)}</aside>}
     <section className="visible" id={current.id}><h1>{current.title}</h1>
       {current.entry&&<div className="pageCopy">
         {current.entry.image&&<img src={current.entry.image} alt={current.title}/>}
         {current.entry.body&&<p>{current.entry.body}</p>}
         {current.entry.file&&<a href={current.entry.file} className="link">{current.entry.fileTitle||'Скачать документ'}</a>}
       </div>}
       {current.children&&<Links items={current.children}/>}
       {current.links&&<div className="related">{current.links.map(key=><a key={key} className="link" href={href(key)}>{routes.get(key)!.at(-1)!.title}<ArrowRight size={16}/></a>)}</div>}
       <Body p={current} d={d}/>
     </section>
   </div>
 </div>
}



