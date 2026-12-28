import {useState,type FormEvent} from 'react'
import {ArrowRight,ArrowUpRight,Users,Scan,Star,Phone,Clock,Mail,MapPin,FileText,CalendarDays,MessageCircleQuestion,ChevronRight,CheckCircle2} from 'lucide-react'
import {Hero} from './Hero'
import {href} from './layout'
import {phone,Photo,type Props} from './shared'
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
function Feedback(){
  const [rating,rate]=useState(0),[busy,wait]=useState(false),[done,finish]=useState(false),[error,notify]=useState('')
  async function send(e:FormEvent<HTMLFormElement>){
    e.preventDefault()
    if(busy)return
    const values=new FormData(e.currentTarget)
    wait(true);notify('')
    try{
      const response=await fetch('/api/reviews.php',{method:'POST',headers:{'Content-Type':'application/json','X-Site-Form':'review'},
        body:JSON.stringify({author:values.get('author'),text:values.get('text'),rating,consent:values.has('consent')})})
      if(response.status===201&&(await response.json()).accepted)finish(true)
      else notify(response.status===429?'Слишком много попыток. Попробуйте через 15 минут.':response.status===422?'Проверьте имя и текст отзыва. Нужно не менее 10 символов.':'Отзыв не отправлен. Попробуйте позже.')
    }catch{notify('Не удалось подтвердить отправку. Проверьте соединение.')}
    finally{wait(false)}
  }
  return <div className="feedback" id="feedback">{done?<div role="status"><CheckCircle2 size={38}/><h3>Спасибо за отзыв!</h3><p>Он поступил на модерацию. После проверки сотрудник сможет опубликовать его на сайте.</p></div>:
    <form onSubmit={send}><h3>Оставить отзыв</h3>
      <fieldset><legend>Ваша оценка</legend>{[1,2,3,4,5].map(n=><label key={n}><input type="radio" name="rating" value={n} aria-label={n+' из 5'} required checked={rating===n} onChange={()=>rate(n)}/><Star size={26} fill={rating>=n?'currentColor':'none'}/></label>)}</fieldset>
      <label>Имя или псевдоним<input name="author" maxLength={60} required placeholder="Как вас представить?"/></label>
      <label>Ваш отзыв<textarea name="text" rows={4} minLength={10} maxLength={2000} required placeholder="Что вам запомнилось в санатории?"/></label>
      <small>Не указывайте контакты, сведения о здоровье и данные других людей.</small>
      <label className="agree"><input type="checkbox" name="consent" required/><span>Соглашаюсь на обработку данных и публикацию имени, оценки и текста отзыва. <a target="_blank" rel="noopener" href={href('privacy')}>Политика обработки данных</a></span></label>
      {error&&<p role="alert">{error}</p>}
      <button className="cta" disabled={busy}>{busy?'Отправляем…':'Отправить на модерацию'}<ArrowRight size={18}/></button>
    </form>}</div>
}
export function Home({d}:Props){
  const r=d.resortInfo
  const address=encodeURIComponent(r.address)
  return <div className="home"><Hero d={d}/>
    <section><div className="wrap">
      <Heading title="Новости санатория" to="news" label="Все новости"/>
      <div className="newsLayout"><div>
        {latest(d.news).map(n=><a className="story" href={href('news')+'?item=news-'+d.news.indexOf(n)} key={n.id}>
          <Photo src={n.image} fallback={d.images.block}/>
          <div><time>{n.date}</time><h3>{n.title}</h3><p>{n.excerpt}</p><b>Читать новость <ArrowRight size={17}/></b></div></a>)}
        {!d.news.length&&<p>Публикаций пока нет.</p>}
      </div>
      <div className="quick"><h3>Гостям санатория</h3>
        <a href={href('guests')}><CalendarDays/>Подготовка к заезду<ChevronRight/></a>
        <a href={href('documents')}><FileText/>Документация<ChevronRight/></a>
        <a href={href('faq')}><MessageCircleQuestion/>Частые вопросы<ChevronRight/></a>
      </div></div>
    </div></section>
    <section className="dark"><div className="wrap treatment">
      <div><h2>Лечение в санатории</h2>
      {d.medicalPrograms.slice(0,4).map((p,i)=><a key={p.id} href={href('programs')+'?item=medicalPrograms-'+i}>{p.title}<ArrowUpRight size={19}/></a>)}
      <a className="link" href={href('medical')}>Все направления лечения <ArrowRight size={17}/></a></div>
      <Photo src={d.images.medical} alt="Медицинское отделение"/>
    </div></section>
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
        {latest(d.testimonials).map(t=><article className="guest" key={t.id}>
          <div><strong>{t.author}</strong><time>{t.date}</time></div>
          <span aria-label={t.rating+' из 5'}>{[1,2,3,4,5].map(n=><Star size={16} aria-hidden key={n} fill={n<=t.rating?'currentColor':'none'}/>)}</span>
          <p>{t.text||t.content}</p>
        </article>)}
        {!d.testimonials.length&&<p>Оставьте первый отзыв о санатории.</p>}
      </div><Feedback/></div>
    </div></section>
    <section className="sand"><div className="wrap">
      <Heading title="Как нас найти" to="contacts" label="Все контакты"/>
      <div className="location"><div>
        <p><MapPin/>{r.address}</p><p><Phone/><a href={phone(r.phone)}>{r.phone}</a></p>
        <p><Mail/><a href={'mailto:'+r.email}>{r.email}</a></p><p><Clock/>{r.workingHours}</p>
        <a className="link" href={'https://yandex.ru/maps/?text='+address} target="_blank" rel="noreferrer">Открыть в Яндекс Картах <ArrowUpRight size={17}/></a>
      </div>
      <iframe title="Санаторий «Ясная Поляна» на Яндекс Картах" src={'https://yandex.ru/map-widget/v1/?text='+address+'&z=16'} loading="lazy" referrerPolicy="no-referrer" allowFullScreen/>
      </div>
    </div></section>
  </div>
}

