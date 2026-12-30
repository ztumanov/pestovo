import {useState} from 'react'
import {ArrowRight,MapPin,Phone,Mail,Clock,FileText,Download,Search,CalendarDays,Scan,Users,BedDouble,Stethoscope,Utensils,Trees,Waves,HeartPulse,MessageCircleQuestion,Dumbbell} from 'lucide-react'
import {Feedback,Review} from './Feedback'
import {Photo,More,ResortMap,local,safe,phone,type Props} from './shared'
export function About({d}:Props){
  const r=d.resortInfo
  const cut=r.historyText.indexOf('. ')
  return <div className="split"><div><p>{cut>0?r.historyText.slice(0,cut+1):r.historyText}</p>
    <More title="Сведения об учреждении" label="История и реквизиты"><p>{r.fullName}</p><p>{r.historyText}</p>
    <p>{r.directorRole} · {r.directorName}</p><p>ИНН {r.inn} · КПП {r.kpp}</p><p>Лицензия № {r.licence} от {r.licenceDate}</p></More>
    </div><Photo src={d.images.block} alt="Территория санатория"/></div>
}
export function Medical({d}:Props){
  return <div className="programLayout"><div className="department"><Photo src={d.images.medical} alt="Медицинское отделение"/>
    <More title="Медицинское отделение" label="Об отделении"><p>{d.resortInfo.climatotherapyText}</p></More>
    </div><div className="programList"><h2>Направления лечения</h2>
    {d.medicalPrograms.map((p,i)=><details id={'medicalPrograms-'+i} key={p.id}><summary><Stethoscope size={21}/>{p.title}</summary>
      <p>{p.shortDesc}</p><More title={p.title}><Photo src={p.image} alt={p.title}/><p>{p.fullDesc}</p><p>{p.duration}</p>
        <h3>Показания</h3><ul>{p.indications.map((x,i)=><li key={i}>{x}</li>)}</ul>
        <h3>Процедуры</h3><ul>{p.procedures.map((x,i)=><li key={i}>{x}</li>)}</ul></More>
    </details>)}
  </div></div>
}
export function Rooms({d}:Props){
  return <div className="cards rooms">{d.rooms.map((r,i)=><article id={'rooms-'+i} key={r.id}>
    <Photo src={r.image} fallback={r.id==='lux'?d.extraImages.deluxeRoom:d.extraImages.standardRoom} alt={r.name}/>
    <div className="roomInfo"><h2 className="card-title">{r.name}</h2>
    <div className="roomSpecs"><span><Scan size={19}/>{r.area} м²</span><span><Users size={19}/>{r.capacity}</span>{r.beds&&<span><BedDouble size={19}/>{r.beds}</span>}</div>
    <More title={r.name} label="Подробнее о номере"><Photo src={r.image} alt={r.name}/>{r.photos?.map((photo,j)=><div key={j} className="roomDetail"><Photo src={photo.image} alt={r.name}/></div>)}<p>{r.description}</p><p>{r.beds} · {r.view}</p>
      <ul>{r.amenities.map((a,i)=><li key={i}>{a}</li>)}</ul>{r.price>0&&<b>{r.price.toLocaleString('ru-RU')} ₽</b>}</More></div>
  </article>)}</div>
}
export function Services({d}:Props){
  return <div className="serviceList">{d.services.map((s,i)=>{
    const Icon=s.category==='sport'&&/бассейн/i.test(s.title)?Waves:({medical:Stethoscope,nature:Trees,leisure:Waves,dining:Utensils,sport:Dumbbell}[s.category]||HeartPulse)
    return <article id={'services-'+i} key={s.id}>
      <Photo src={s.image} alt={s.title}/>
      <div><Icon aria-hidden size={27}/><h2 className="card-title">{s.title}</h2><p>{s.description}</p></div>
    </article>
  })}</div>
}
export function News({d}:Props){
  return <>{!d.news.length&&<p>Публикаций пока нет.</p>}{d.news.map((n,i)=><article id={'news-'+i} className="split news" key={n.id}>
    <Photo src={n.image} fallback={d.images.block}/><div><time><CalendarDays size={16}/>{n.date}</time><h2 className="card-title">{n.title}</h2><p>{n.excerpt}</p>
    <More title={n.title} label="Читать новость"><time>{n.date}</time><p>{n.content}</p></More></div>
  </article>)}</>
}
export {Gallery} from './Gallery'
export function Documents({d}:Props){
  const [text,set]=useState(''),[group,filter]=useState(''),[limit,show]=useState(location.hash.includes('?item=documents-')?d.documents.length:6)
  const docs=d.documents.filter(p=>(!group||group===p.categoryLabel)&&[p.title,p.code,p.summary].join(' ').toLowerCase().includes(text.trim().toLowerCase()))
  return <div className="documentList"><div className="docFilters"><label><Search size={20}/><input type="search" aria-label="Поиск документов" placeholder="Поиск по названию или номеру" value={text} onChange={e=>{set(e.target.value);show(6)}}/></label>
    <select aria-label="Категория документов" value={group} onChange={e=>{filter(e.target.value);show(6)}}><option value="">Все категории</option>
    {[...new Set(d.documents.map(p=>p.categoryLabel))].filter(Boolean).map(g=><option key={g}>{g}</option>)}</select></div>
    <p role="status">{docs.length?`Найдено документов — ${docs.length}`:"Документы не найдены"}</p>
    {docs.slice(0,limit).map(doc=>{
      const file=doc.pdfUrl
      const available=safe(file)&&(!local(file)||file.startsWith('/api/file.php?id='))
      return <details id={'documents-'+d.documents.indexOf(doc)} key={doc.id}><summary><FileText size={22}/><span>{doc.title}{doc.categoryLabel&&<small>{doc.categoryLabel}</small>}</span></summary>
        <div className="documentBody">{doc.code&&<b>{doc.code}</b>}<p>{doc.summary}</p>{doc.originalText?.trim()&&<More title={doc.title} label="Читать текст документа"><p>{doc.originalText}</p></More>}
        {available?<a className="link" href={file} aria-label={"Скачать файл — "+doc.title}><Download size={18}/>Скачать файл</a>:<small>Файл не прикреплён</small>}</div>
      </details>})}
    {docs.length>limit&&<button className="link" onClick={()=>show(limit+8)}>Показать ещё · {docs.length-limit} <ArrowRight size={18}/></button>}
    {!docs.length&&!!(text||group)&&<button className="link" onClick={()=>{set('');filter('');show(6)}}>Сбросить фильтры</button>}</div>
}
export function Reviews({d}:Props){
  return <div className="reviewList"><div>
    {d.testimonials.map(t=><Review key={t.id} t={t} showCity/>)}
    {!d.testimonials.length&&<p>Оставьте первый отзыв о санатории.</p>}
    </div><Feedback/></div>
}
export function FAQ({d}:Props){
  return <>{d.faqs.map((q,i)=><details id={'faqs-'+i} key={q.id}><summary><MessageCircleQuestion size={21}/>{q.question}</summary><p>{q.answer}</p></details>)}</>
}
export function Contacts({d}:Props){
  const r=d.resortInfo
  return <div className="contactLayout"><div className="contacts"><div><h2>Адрес и режим работы</h2>
    <p><MapPin/>{r.address}</p><a className="link" href={'https://yandex.ru/maps/?text='+encodeURIComponent(r.address)} target="_blank" rel="noreferrer">Показать на карте <ArrowRight size={18}/></a>
    <p><Clock/>{r.workingHours}</p></div><div><h2>Телефоны и почта</h2>
    <p><Phone/><a href={phone(r.phone)}>{r.phone}</a></p>
    {r.phoneDirect!==r.phone&&<p><Phone/><a href={phone(r.phoneDirect)}>{r.phoneDirect}</a></p>}
    <p><Mail/><a href={'mailto:'+r.email}>{r.email}</a></p>{r.fax&&<p>Факс · {r.fax}</p>}
  </div></div><ResortMap address={r.address}/></div>
}
