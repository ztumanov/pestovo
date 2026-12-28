import {useEffect,useState} from 'react'
import {ArrowLeft,ArrowRight,MapPin,Phone,Mail,Clock,FileText,Download,Search,Maximize2} from 'lucide-react'
import {Photo,More,Modal,local,safe,phone,type Props} from './shared'
export function About({d}:Props){
  const r=d.resortInfo
  const cut=r.historyText.indexOf('. ')
  return <div className="split"><div><p>{cut>0?r.historyText.slice(0,cut+1):r.historyText}</p>
    <More title="Сведения об учреждении" label="История и реквизиты"><p>{r.fullName}</p><p>{r.historyText}</p>
    <p>{r.directorRole} · {r.directorName}</p><p>ИНН {r.inn} · КПП {r.kpp}</p><p>Лицензия № {r.licence} от {r.licenceDate}</p></More>
    </div><Photo src={d.images.block} alt="Территория санатория"/></div>
}
export function Medical({d}:Props){
  return <div className="split"><Photo src={d.images.medical} alt="Медицинское отделение"/><div>
    {d.medicalPrograms.map((p,i)=><details id={'medicalPrograms-'+i} key={p.id}><summary>{p.title}</summary>
      <p>{p.shortDesc}</p><More title={p.title}><Photo src={p.image}/><p>{p.fullDesc}</p><p>{p.duration}</p>
        <h3>Показания</h3><ul>{p.indications.map((x,i)=><li key={i}>{x}</li>)}</ul>
        <h3>Процедуры</h3><ul>{p.procedures.map((x,i)=><li key={i}>{x}</li>)}</ul></More>
    </details>)}
    <More title="Медицинское отделение" label="Об отделении"><p>{d.resortInfo.climatotherapyText}</p></More>
  </div></div>
}
export function Rooms({d}:Props){
  return <div className="cards rooms">{d.rooms.map((r,i)=><article id={'rooms-'+i} key={r.id}>
    <Photo src={r.image} fallback={r.id==='lux'?d.extraImages.deluxeRoom:d.extraImages.standardRoom} alt={r.name}/>
    <h3>{r.name}</h3><p>{r.area} м² · {r.capacity}</p>
    <More title={r.name}><Photo src={r.image}/>{r.photos?.map((photo,j)=><div key={j} className="roomDetail"><Photo src={photo.image} alt={r.name}/></div>)}<p>{r.description}</p><p>{r.beds} · {r.view}</p>
      <ul>{r.amenities.map((a,i)=><li key={i}>{a}</li>)}</ul>{r.price>0&&<b>{r.price.toLocaleString('ru-RU')} ₽</b>}</More>
  </article>)}</div>
}
export function Services({d}:Props){
  return <div className="cards">{d.services.map((s,i)=><article id={'services-'+i} key={s.id}><Photo src={s.image}/><h3>{s.title}</h3><p>{s.description}</p></article>)}</div>
}
export function News({d}:Props){
  return <>{d.news.map((n,i)=><article id={'news-'+i} className="split news" key={n.id}>
    <Photo src={n.image} fallback={d.images.block}/><div><time>{n.date}</time><h3>{n.title}</h3><p>{n.excerpt}</p>
    <More title={n.title} label="Читать новость"><time>{n.date}</time><p>{n.content}</p></More></div>
  </article>)}</>
}
export {Gallery} from './Gallery'
export function Documents({d}:Props){
  const [text,set]=useState(''),[group,filter]=useState(''),[limit,show]=useState(location.hash.includes('?item=documents-')?d.documents.length:6)
  useEffect(()=>{
    function reset(event:Event){
      const title=(event as CustomEvent<string>).detail
      set(title==='Документы'?'':title);filter('');show(d.documents.length)
    }
    window.addEventListener('document-search',reset)
    return ()=>window.removeEventListener('document-search',reset)
  },[d])
  const docs=d.documents.filter(p=>(!group||group===p.categoryLabel)&&[p.title,p.code,p.summary].join(' ').toLowerCase().includes(text.trim().toLowerCase()))
  return <><div className="docFilters"><label><Search size={20}/><input aria-label="Поиск документов" placeholder="Поиск по названию или номеру" value={text} onChange={e=>{set(e.target.value);show(6)}}/></label>
    <select aria-label="Категория документов" value={group} onChange={e=>{filter(e.target.value);show(6)}}><option value="">Все категории</option>
    {[...new Set(d.documents.map(p=>p.categoryLabel))].filter(Boolean).map(g=><option key={g}>{g}</option>)}</select></div>
    {!docs.length&&<p>Документы не найдены</p>}
    {docs.slice(0,limit).map(doc=>{
      const file=doc.pdfUrl
      const available=safe(file)&&(!local(file)||file.startsWith('/api/file.php?id='))
      return <details id={'documents-'+d.documents.indexOf(doc)} key={doc.id}><summary><FileText size={22}/>{doc.title}</summary>
        <p>{doc.summary}</p>{doc.originalText&&<More title={doc.title} label="Текст документа"><p>{doc.originalText}</p></More>}
        {available?<a className="link" href={file}><Download size={18}/>Скачать файл</a>:<small>Файл не прикреплён</small>}
      </details>})}
    {docs.length>limit&&<button className="link" onClick={()=>show(limit+8)}>Показать ещё · {docs.length-limit} <ArrowRight size={18}/></button>}</>
}
export function Reviews({d}:Props){
  return <div className="cards">{d.testimonials.map(t=><article key={t.id}><b>{t.author}</b><small>{t.city} · {t.date}</small><p>{t.text||t.content}</p></article>)}</div>
}
export function FAQ({d}:Props){
  return <>{d.faqs.map((q,i)=><details id={'faqs-'+i} key={q.id}><summary>{q.question}</summary><p>{q.answer}</p></details>)}</>
}
export function Contacts({d}:Props){
  const r=d.resortInfo
  return <div className="split contacts"><div>
    <p><MapPin/>{r.address}</p><a className="link" href={'https://yandex.ru/maps/?text='+encodeURIComponent(r.address)} target="_blank" rel="noreferrer">Показать на карте <ArrowRight size={18}/></a>
    <p><Clock/>{r.workingHours}</p></div><div>
    <p><Phone/><a href={phone(r.phone)}>{r.phone}</a></p>
    {r.phoneDirect!==r.phone&&<p><Phone/><a href={phone(r.phoneDirect)}>{r.phoneDirect}</a></p>}
    <p><Mail/><a href={'mailto:'+r.email}>{r.email}</a></p><p>Факс · {r.fax}</p>
  </div></div>
}




