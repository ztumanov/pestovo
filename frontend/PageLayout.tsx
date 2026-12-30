import {useState,useRef} from 'react'
import {ArrowRight,ArrowUpRight,ChevronRight,ChevronDown,House,Files,FileText,FolderOpen,Landmark,ShieldCheck,Images,MessagesSquare,BriefcaseBusiness,Newspaper,BedDouble,CalendarCheck,Wallet,Stethoscope,HeartPulse,Users,Pill,ReceiptText,Trees,Route,Building2,Send,History,UserRound,ScrollText,ClipboardList,MessageCircleQuestion,Mail,Phone,Utensils,MapPin,BookOpen,LayoutList,type LucideIcon} from 'lucide-react'
import {href,type Page} from './layout'
import {local,type Site} from './shared'
import {useReading} from './Reading'

const icons:Record<string,LucideIcon>={
  about:Landmark,stay:BedDouble,medical:Stethoscope,food:Utensils,services:Trees,contacts:MapPin,
  info:Landmark,documents:Files,integrity:ShieldCheck,gallery:Images,testimonials:MessagesSquare,
  jobs:BriefcaseBusiness,news:Newspaper,rooms:BedDouble,guests:CalendarCheck,prices:Wallet,
  programs:Stethoscope,care:HeartPulse,doctors:Users,medicines:Pill,paid:ReceiptText,leisure:Trees,
  directions:Route,authorities:Building2,appeals:Send,institution:Landmark,management:UserRound,
  history:History,general:FolderOpen,licenses:ScrollText,procurement:BriefcaseBusiness,privacy:ShieldCheck,
  forms:ClipboardList,finance:Wallet,faq:MessageCircleQuestion,electronic:Send,written:Mail,responsible:Phone,
  acts:BookOpen,commission:Users,report:MessagesSquare
}
export function PageIcon({id}:{id:string}){
  const Icon=icons[id]||FileText
  return <span className="pageIcon" aria-hidden><Icon strokeWidth={1.7} size={23}/></span>
}
export function PageHeading({path,d}:{path:Page[],d:Site}){
  const current=path.at(-1)!
  const photo=path[0].id==='about'?d.images.block:d.images.nature
  const reading=useReading()
  return <div className="pageBanner">
    {!reading&&local(photo)&&<img src={photo} alt="" decoding="async"/>}
    <div className="wrap">
      <div className="crumbs" role="navigation" aria-label="Хлебные крошки">
        <a href="#/"><House size={16}/>Главная</a>
        {path.slice(0,-1).map(p=><a key={p.id} href={href(p.id)}><ChevronRight size={14}/>{p.title}</a>)}
        {current.title.length<=38&&<><ChevronRight size={14}/><span aria-current="page">{current.title}</span></>}
      </div>
      <h1 className={current.title.length>38?'extended':''}>{current.title}</h1>
    </div>
  </div>
}
export function SectionMenu({parent,current}:{parent:Page,current:Page}){
  const [open,setOpen]=useState(false)
  const toggle=useRef<HTMLButtonElement>(null)
  return <aside className="sectionMenu" aria-label={'Навигация по разделу «'+parent.title+'»'}
    onKeyDown={e=>{if(e.key==='Escape'&&open){setOpen(false);toggle.current?.focus()}}}>
    <button ref={toggle} aria-expanded={open} aria-controls="section-items" onClick={()=>setOpen(!open)}>
      <LayoutList size={20}/>Меню раздела<ChevronDown size={18}/>
    </button>
    <div id="section-items" className={open?'expanded':''}>
      <a href={href(parent.id)}>{parent.title}<ArrowUpRight size={18}/></a>
      {parent.children?.map(p=><a key={p.id} href={href(p.id)} aria-current={p===current?'page':undefined}
        onClick={()=>setOpen(false)}>{p.title}{p===current&&<ChevronRight size={17}/>}</a>)}
    </div>
  </aside>
}
export function Links({items}:{items:Page[]}){
  return <div className="pageLinks">{items.map(p=><a key={p.id} href={href(p.id)}>
    <PageIcon id={p.id}/><span>{p.title}</span><ArrowRight size={18}/>
  </a>)}</div>
}
export function Tree({items,top=true}:{items:Page[],top?:boolean}){
  return <ul>{items.map(p=><li key={p.id}><a href={href(p.id)}>{top&&<PageIcon id={p.id}/>}{p.title}</a>
    {p.children&&<Tree items={p.children} top={false}/>}</li>)}</ul>
}
