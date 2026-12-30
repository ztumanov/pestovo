import {useEffect,useRef} from 'react'
import {ArrowRight,ArrowUpRight,Users,Scan,Phone,Clock,Mail,MapPin,MessagesSquare,CalendarDays,MessageCircleQuestion,ChevronRight} from 'lucide-react'
import {Feedback,Review} from './Feedback'
import {Hero,Facts} from './Hero'
import {useReading} from './Reading'
import {href} from './layout'
import {phone,Photo,ResortMap,type Props} from './shared'
import './home.css'
import './resort.css'
import {Gallery} from './Gallery'
import {Weather} from './Weather'

function latest<T extends {date:string}>(items:T[]){
  const time=(v:T)=>Date.parse(v.date.split('.').reverse().join('-'))||0
  return [...items].sort((a,b)=>time(b)-time(a)).slice(0,3)
}
function Heading({title,to,label}:{title:string,to:string,label:string}){
  return <div className="homeHeading"><h2>{title}</h2><a href={href(to)}>{label}<ArrowRight size={18}/></a></div>
}
export function Home({d}:Props){
  const home=useRef<HTMLDivElement>(null)
  const reading=useReading()
  useEffect(()=>{
    const reduce=matchMedia('(prefers-reduced-motion: reduce)')
    if(reading||reduce.matches||!('IntersectionObserver' in window))return
    const reveal=new IntersectionObserver(entries=>{
      for(const entry of entries)if(entry.isIntersecting){
        const node=entry.target
        if(!reduce.matches)node.animate([{opacity:.55,transform:'translateY(14px)'},{opacity:1,transform:'none'}],{duration:480,easing:'ease-out'})
        reveal.unobserve(node)
      }
    },{rootMargin:'0px 0px -24px'})
    home.current?.querySelectorAll('section>.wrap, .facts>.wrap, .roomGrid>a, .story').forEach(node=>reveal.observe(node))
    return ()=>reveal.disconnect()
  },[reading])
  const r=d.resortInfo
  const address=encodeURIComponent(r.address)
  return <div ref={home} className="home"><Hero d={d}/>
    <section className="bulletin"><div className="wrap newsLayout">
      <div><Heading title="Новости санатория" to="news" label="Все новости"/>
        {latest(d.news).map(n=><a className="story" href={href('news')+'?item=news-'+d.news.indexOf(n)} key={n.id}>
          <Photo src={n.image} fallback={d.images.block}/>
          <div><time><CalendarDays size={16}/>{n.date}</time><h3>{n.title}</h3><p>{n.excerpt}</p><b>Читать новость <ArrowRight size={17}/></b></div></a>)}
        {!d.news.length&&<p>Публикаций пока нет.</p>}
      </div>
      <div className="quick"><h2>Гостям санатория</h2>
        <a href={href('directions')}><MapPin/>Как добраться<ChevronRight/></a>
        <a href={href('faq')}><MessageCircleQuestion/>Частые вопросы<ChevronRight/></a>
        <a href={href('appeals')}><MessagesSquare/>Обращения граждан<ChevronRight/></a>
      </div>
    </div></section>
    <section className="dark"><div className="wrap treatment">
      <div><h2>Лечение в санатории</h2>
      {d.medicalPrograms.slice(0,4).map((p,i)=><a key={p.id} href={href('programs')+'?item=medicalPrograms-'+i}>{p.title}<ArrowUpRight size={19}/></a>)}
      <a className="link" href={href('medical')}>Все направления лечения <ArrowRight size={17}/></a></div>
      <Photo src={d.images.medical} alt="Медицинское отделение"/>
    </div></section>
    <Facts d={d}/>
    <section className="sand"><div className="wrap">
      <Heading title="Номера санатория" to="stay" label="Условия размещения"/>
      <div className="roomGrid">{d.rooms.slice(0,4).map((room,i)=><a key={room.id} href={href('rooms')+'?item=rooms-'+i}>
        <div className="roomPhoto"><Photo src={room.image} alt={room.name}/></div>
        <div className="roomBody"><h3>{room.name}</h3>
        <div className="spec"><span><Scan/>{room.area} м²</span><span><Users/>{room.capacity}</span></div>
        <b>Подробнее о номере <ArrowRight size={18}/></b></div>
      </a>)}</div>
    </div></section>
    <section><div className="wrap">
      <Heading title="Фотогалерея" to="gallery" label="Вся галерея"/>
      <Gallery d={d} preview/>
    </div></section>
    <Weather/>
    <section><div className="wrap">
      <div className="guestGrid"><div><Heading title="Отзывы гостей" to="testimonials" label="Все отзывы"/>
        {latest(d.testimonials).map(t=><Review key={t.id} t={t}/>)}
        {!d.testimonials.length&&<p>Оставьте первый отзыв о санатории.</p>}
      </div><Feedback/></div>
    </div></section>
    <section className="sand"><div className="wrap">
      <Heading title="Как нас найти" to="contacts" label="Все контакты"/>
      <div className="location"><div className="addressCard">
        <p><MapPin/>{r.address}</p><p><Phone/><a href={phone(r.phone)}>{r.phone}</a></p>
        <p><Mail/><a href={'mailto:'+r.email}>{r.email}</a></p><p><Clock/>{r.workingHours}</p>
        <a className="link" href={'https://yandex.ru/maps/?text='+address} target="_blank" rel="noreferrer">Открыть в Яндекс Картах <ArrowUpRight size={17}/></a>
      </div>
      <ResortMap address={r.address}/>
      </div>
    </div></section>
  </div>
}

