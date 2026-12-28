import {useEffect,useRef,useState} from 'react'
import {ChevronLeft,ChevronRight,Maximize2,X,Images} from 'lucide-react'
import {safe,type Props} from './shared'
export function Gallery({d,preview=false}:Props&{preview?:boolean}){
  const [cat,filter]=useState(''),[expanded,expand]=useState(false),[index,set]=useState(-1)
  const [broken,fail]=useState<string[]>([])
  const dialog=useRef<HTMLDialogElement>(null)
  const touch=useRef(0)
  const all=d.gallery.filter(p=>safe(p.src))
  const photos=all.filter(p=>!cat||p.category===cat)
  const current=photos[index],limit=preview?6:9
  const label=(id:string)=>d.galleryCategories.find(c=>c.id===id)?.name
  const move=(step:number)=>set(i=>(i+step+photos.length)%photos.length)
  useEffect(()=>{
    const el=dialog.current
    if(index>=0&&!el?.open)el?.showModal()
    if(index<0)el?.close()
  },[index])
  return <div className="album">
    <div className="albumFilters">{[{id:'',name:'Все фотографии'},...d.galleryCategories].map(c=>
      <button key={c.id} aria-pressed={cat===c.id} onClick={()=>{filter(c.id);expand(false)}}>{c.name}
        <span>{c.id?all.filter(p=>p.category===c.id).length:all.length}</span></button>)}</div>
    {!photos.length&&<p>В этой категории пока нет фотографий.</p>}
    <div className="photos albumGrid" key={cat}>{photos.slice(0,expanded?undefined:limit).map((p,i)=>
      <button key={p.id} onClick={()=>set(i)} aria-label={p.title}>
        {broken.includes(p.src)?<div className="missing"><Images/>Фото недоступно</div>:
        <img loading="lazy" src={p.src} alt="" onError={()=>fail(old=>[...old,p.src])}/>}
        <Maximize2 size={18}/><div className="caption"><small>{label(p.category)}</small>{p.title}</div>
      </button>)}</div>
    {photos.length>limit&&<button className="expandAlbum" onClick={()=>expand(!expanded)}>{expanded?'Свернуть галерею':'Показать ещё · '+(photos.length-limit)}</button>}
    <dialog ref={dialog} className="lightbox" aria-label="Просмотр фотографий" onCancel={()=>set(-1)}
      onClick={e=>{if(e.target===dialog.current)set(-1)}}
      onKeyDown={e=>{if(e.key==='ArrowRight')move(1);if(e.key==='ArrowLeft')move(-1)}}>
      {current&&<article>
        <button className="cross" aria-label="Закрыть" onClick={()=>set(-1)}><X/></button>
        <div className="frame" onTouchStart={e=>touch.current=e.touches[0].clientX} onTouchEnd={e=>{
          const dx=e.changedTouches[0].clientX-touch.current
          if(Math.abs(dx)>55)move(dx<0?1:-1)
        }}>
          {broken.includes(current.src)?'Фотография временно недоступна':<img key={current.id} src={current.src} alt={current.title} onError={()=>fail(old=>[...old,current.src])}/>}
        </div>
        <div className="photoNav"><button aria-label="Предыдущая фотография" onClick={()=>move(-1)}><ChevronLeft/></button>
          <div aria-live="polite"><small>{label(current.category)} · {index+1} / {photos.length}</small>{current.title}</div>
          <button aria-label="Следующая фотография" onClick={()=>move(1)}><ChevronRight/></button></div>
      </article>}
    </dialog>
    {!preview&&safe(d.videos.coastalNatureDirect)&&<details><summary>Видео побережья</summary><video controls preload="none" src={d.videos.coastalNatureDirect}/></details>}
  </div>
}
