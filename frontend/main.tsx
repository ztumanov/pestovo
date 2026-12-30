import {createRoot} from 'react-dom/client'
import {useEffect,useState,useRef} from 'react'
import {Phone,Menu,X,Mail,ArrowRight} from 'lucide-react'
import '@fontsource-variable/golos-text'
import './styles.css'
import {routes,href,configurePages} from './layout'
import {Pages} from './Pages'
import {Modal,phone,type Site,type Props} from './shared'

import {Reading,ReadingButton,ReadingPanel} from './Reading'
import '@fontsource-variable/source-serif-4'
import {Navigation,Footer} from './Navigation'
import './reading.css'
import './portal.css'
import './inside.css'

function Header({d}:Props){
  const [menu,set]=useState(false),[search,open]=useState(false),[text,query]=useState('')
  const r=d.resortInfo
  const header=useRef<HTMLElement>(null)
  useEffect(()=>{
    const el=header.current!
    const mast=el.querySelector<HTMLElement>('.mast')!
    let height=0
    const onScroll=()=>el.classList.toggle('scrolled',window.scrollY>height)
    const measure=()=>{
      height=mast.offsetHeight
      el.style.setProperty('--mast-offset',-height+'px')
      onScroll()
    }
    const observer=new ResizeObserver(measure)
    observer.observe(mast)
    measure()
    window.addEventListener('scroll',onScroll,{passive:true})
    return ()=>{observer.disconnect();window.removeEventListener('scroll',onScroll)}
  },[])
  const entries=[...Array.from(routes.values(),path=>path.at(-1)!).map(s=>({id:s.id,title:s.title,target:''})),...d.documents.map((v,i)=>({target:'documents-'+i,id:'documents',title:v.title})),...d.faqs.map((v,i)=>({target:'faqs-'+i,id:'faq',title:v.question})),...d.news.map((v,i)=>({target:'news-'+i,id:'news',title:v.title})),...d.rooms.map((v,i)=>({target:'rooms-'+i,id:'rooms',title:v.name})),...d.medicalPrograms.map((v,i)=>({target:'medicalPrograms-'+i,id:'programs',title:v.title})),...d.services.map((v,i)=>({target:'services-'+i,id:'services',title:v.title}))]
  const results=entries.filter(s=>s.title.toLowerCase().includes(text.trim().toLowerCase()))
  return <header ref={header} tabIndex={-1} id="top" onKeyDown={e=>{if(e.key==='Escape'&&menu){set(false);document.querySelector<HTMLButtonElement>('.mobile')?.focus()}}}>
    <div className="wrap mast">
      <a aria-label="Федеральная таможенная служба — главная" className="brand" href="#/"><img src="/fts-emblem.svg" alt="Эмблема ФТС России"/><span>Федеральная<br/>таможенная служба</span></a>
      <a className="mail" href={'mailto:'+r.email}><Mail/>{r.email}</a>
      <a className="phone" href={phone(r.phone)}><Phone/>{r.phone}</a>
      <ReadingButton/>
      <button className="mobile" aria-controls="navigation" aria-label="Меню" aria-expanded={menu} onClick={()=>set(!menu)}>{menu?<X/>:<Menu/>}</button>
    </div>
    <ReadingPanel/>
    <Navigation menu={menu} close={()=>set(false)} search={()=>open(true)}/>
    {search&&<Modal title="Поиск по сайту" close={()=>open(false)}>
      <input autoFocus aria-label="Поисковый запрос" placeholder="Название раздела или материала" value={text} onChange={e=>query(e.target.value)}/>
      <p role="status">{results.length?`Найдено материалов — ${results.length}`:"Ничего не найдено"}</p>
      {results.map((s,i)=><a className="result" key={i} href={href(s.id)+(s.target?'?item='+s.target:'')} onClick={()=>{open(false);set(false)}}>{s.title}<ArrowRight size={18}/></a>)}
    </Modal>}
  </header>
}

function App({d}:Props){
  const [hash,setHash]=useState(location.hash)
  const previous=useRef(hash)
  useEffect(()=>{
    if(previous.current!==hash&&!hash.includes('?item=')){
      const heading=document.querySelector<HTMLElement>('main h1')
      if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true})}
    }
    previous.current=hash
  },[hash])
  useEffect(()=>{
    const update=()=>setHash(location.hash)
    window.addEventListener('hashchange',update)
    return ()=>window.removeEventListener('hashchange',update)
  },[])
  return <><a href="#main" className="skip" onClick={e=>{e.preventDefault();document.getElementById('main')?.focus()}}>Перейти к содержанию</a><Header d={d}/>
    <main id="main" tabIndex={-1}><Pages key={hash} hash={hash} d={d}/></main>
    <Footer d={d}/></>
}

const root=createRoot(document.getElementById('root')!)
fetch('/api/site.php',{cache:'no-cache'}).then(async r=>{
  if(!r.ok)throw Error()
  const d:Site=await r.json()
  configurePages(d.pages)
  root.render(<Reading><App d={d}/></Reading>)
}).catch(()=>root.render(<main className="wrap"><h1>Сайт временно недоступен</h1><button onClick={()=>location.reload()}>Повторить загрузку</button></main>))
