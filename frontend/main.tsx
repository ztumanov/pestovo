import {createRoot} from 'react-dom/client'
import {useEffect,useState} from 'react'
import {Phone,Eye,Menu,X,Search,Mail,ArrowUp,ArrowRight} from 'lucide-react'
import '@fontsource-variable/golos-text'
import './styles.css'
import {sections,routes,href,configurePages} from './layout'
import {Pages} from './Pages'
import {Modal,phone,type Site,type Props} from './shared'

function Header({d}:Props){
  const [menu,set]=useState(false),[search,open]=useState(false),[text,query]=useState('')
  const [large,zoom]=useState(false)
  const r=d.resortInfo
  const entries=[...Array.from(routes.values(),path=>path.at(-1)!).map(s=>({id:s.id,title:s.title,target:''})),...d.documents.map((v,i)=>({target:'documents-'+i,id:'documents',title:v.title})),...d.faqs.map((v,i)=>({target:'faqs-'+i,id:'faq',title:v.question})),...d.news.map((v,i)=>({target:'news-'+i,id:'news',title:v.title})),...d.rooms.map((v,i)=>({target:'rooms-'+i,id:'rooms',title:v.name})),...d.medicalPrograms.map((v,i)=>({target:'medicalPrograms-'+i,id:'programs',title:v.title})),...d.services.map((v,i)=>({target:'services-'+i,id:'services',title:v.title}))]
  const results=entries.filter(s=>s.title.toLowerCase().includes(text.trim().toLowerCase()))
  useEffect(()=>{document.documentElement.classList.toggle('large',large)},[large])
  return <header id="top" onKeyDown={e=>{if(e.key==='Escape')set(false)}}>
    <div className="wrap mast">
      <a className="brand" href="#/"><img src="/fts-emblem.svg" alt="Эмблема ФТС России"/><span>Федеральная<br/>таможенная служба</span></a>
      <a className="mail" href={'mailto:'+r.email}><Mail/>{r.email}</a>
      <a className="phone" href={phone(r.phone)}><Phone/>{r.phone}</a>
      <button className="eye" aria-label="Увеличенный текст" aria-pressed={large} onClick={()=>zoom(!large)}><Eye/> <span>{large?'Обычный размер':'Увеличить текст'}</span></button>
      <button className="mobile" aria-label="Меню" aria-expanded={menu} onClick={()=>set(!menu)}>{menu?<X/>:<Menu/>}</button>
    </div>
    <nav aria-label="Разделы сайта" className={menu?'open':''}><div className="wrap">
      {sections.map(s=><a key={s.id} aria-current={location.hash.split('/')[1]===s.id?'page':undefined} href={href(s.id)} onClick={()=>set(false)}>{s.title}</a>)}
      <button aria-label="Поиск по сайту" onClick={()=>{open(true);set(false)}}><Search size={21}/></button>
    </div></nav>
    {search&&<Modal title="Поиск по сайту" close={()=>open(false)}>
      <input autoFocus aria-label="Поисковый запрос" placeholder="Название раздела или материала" value={text} onChange={e=>query(e.target.value)}/>
      {!results.length&&<p>Ничего не найдено</p>}
      {results.map((s,i)=><a className="result" key={i} href={href(s.id)+(s.target?'?item='+s.target:'')} onClick={()=>open(false)}>{s.title}<ArrowRight size={18}/></a>)}
    </Modal>}
  </header>
}

function App({d}:Props){
  const [hash,setHash]=useState(location.hash)
  useEffect(()=>{
    const update=()=>setHash(location.hash)
    window.addEventListener('hashchange',update)
    return ()=>window.removeEventListener('hashchange',update)
  },[])
  return <><a href="#main" className="skip" onClick={e=>{e.preventDefault();document.getElementById('main')?.focus()}}>Перейти к содержанию</a><Header d={d}/>
    <main id="main" tabIndex={-1}><Pages key={hash} hash={hash} d={d}/></main>
    <footer><div className="wrap"><b>{d.resortInfo.fullName}</b>
      <div className="row"><a href={href('sitemap')}>Карта сайта</a><a href={href('privacy')}>Политика обработки персональных данных</a><a href="/admin/">Сотрудникам</a><button onClick={()=>window.scrollTo(0,0)} aria-label="Наверх"><ArrowUp/></button></div>
    </div></footer></>
}

const root=createRoot(document.getElementById('root')!)
fetch('/api/site.php',{cache:'no-store'}).then(async r=>{
  if(!r.ok)throw Error()
  const d:Site=await r.json()
  configurePages(d.pages)
  root.render(<App d={d}/>)
}).catch(()=>root.render(<main className="wrap"><h1>Сайт временно недоступен</h1><button onClick={()=>location.reload()}>Повторить загрузку</button></main>))




