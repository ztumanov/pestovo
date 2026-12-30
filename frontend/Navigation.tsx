import {useEffect,useRef,useState} from 'react'
import {ArrowRight,ArrowUp,ChevronDown,Search,Phone,Mail} from 'lucide-react'
import {sections,href} from './layout'
import {phone,type Props} from './shared'

export function Navigation({menu,close,search}:{menu:boolean,close:()=>void,search:()=>void}){
  const [active,setActive]=useState('')
  const nav=useRef<HTMLElement>(null)
  useEffect(()=>{
    if(!active&&!menu)return
    const outside=(e:Event)=>{
      const el=e.target as HTMLElement
      if(!nav.current?.contains(el)&&!el.closest('.mobile,dialog')){setActive('');close()}
    }
    const reset=()=>{setActive('');close()}
    document.addEventListener('pointerdown',outside)
    window.addEventListener('hashchange',reset)
    return ()=>{document.removeEventListener('pointerdown',outside);window.removeEventListener('hashchange',reset)}
  },[active,menu,close])
  useEffect(()=>setActive(''),[menu])
  return <nav ref={nav} onBlur={e=>{
    if(menu&&e.relatedTarget&&!e.currentTarget.contains(e.relatedTarget)&&!e.relatedTarget.closest('dialog,.mobile'))close()
  }} id="navigation" aria-label="Разделы сайта" className={menu?'open':''}
    onKeyDown={e=>{
      if(e.key==='Escape'&&active){
        e.stopPropagation()
        nav.current?.querySelector<HTMLButtonElement>('[aria-expanded=true]')?.focus()
        setActive('')
      }
    }}>
    <div className="wrap">
      {sections.map(s=><div className="navItem" key={s.id}
        onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget)&&active===s.id)setActive('')}}>
        <a aria-current={location.hash.split('/')[1]===s.id?'page':undefined} href={href(s.id)} onClick={()=>{setActive('');close()}}>{s.title}</a>
        {!!s.children?.length&&<>
          <button className="disclose" aria-expanded={active===s.id} aria-label={'Подразделы — '+s.title}
            onClick={()=>setActive(active===s.id?'':s.id)}><ChevronDown size={16}/></button>
          {active===s.id&&<div className="subnav">{s.children.map(child=>
            <a key={child.id} href={href(child.id)} onClick={()=>{setActive('');close()}}>{child.title}<ArrowRight size={16}/></a>)}</div>}
        </>}
      </div>)}
      <button className="siteSearch" aria-label="Поиск по сайту" onClick={()=>{setActive('');search()}}><Search size={20}/>Поиск</button>
    </div>
  </nav>
}

export function Footer({d}:Props){
  const r=d.resortInfo
  return <footer><div className="wrap">
    <div className="footTop">
      <div className="footMark"><img src="/fts-emblem.svg" alt=""/><b>{r.fullName}</b></div>
      <div className="footLinks">{sections.map(s=><a href={href(s.id)} key={s.id}>{s.title}</a>)}</div>
      <div className="footContact">
        <a href={phone(r.phone)}><Phone size={18}/>{r.phone}</a>
        <a href={'mailto:'+r.email}><Mail size={18}/>{r.email}</a>
      </div>
    </div>
    <div className="row"><a href={href('sitemap')}>Карта сайта</a><a href={href('privacy')}>Политика обработки персональных данных</a><a href="/admin/">Сотрудникам</a>
      <button onClick={()=>{document.getElementById('top')?.focus();window.scrollTo(0,0)}}>Наверх<ArrowUp size={18}/></button>
    </div>
  </div></footer>
}
