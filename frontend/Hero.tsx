import {useState,useEffect,useRef} from 'react'
import {ArrowRight,ChevronLeft,ChevronRight,Pause,Play,Landmark,ScrollText,Stethoscope,Waves,MapPin,CalendarCheck,Files,BedDouble,ArrowUpRight,Route} from 'lucide-react'
import {local,type Props} from './shared'
import {useReading} from './Reading'
import {href} from './layout'

const shortcuts=[
  ['guests','Подготовка к заезду',CalendarCheck],
  ['rooms','Номерной фонд',BedDouble],
  ['programs','Лечение и процедуры',Stethoscope],
  ['documents','Документы',Files]
] as const

export function Hero({d}:Props){
  const reading=useReading()
  const h=d.hero
  const slides=h.slides.filter(s=>local(s.url)&&(!['photo','video'].includes(h.defaultBackgroundMode)||s.type===h.defaultBackgroundMode))
  if(!slides.length)slides.push({id:'hero',type:'photo',url:d.images.hero})
  // Avoid repeating the first news photo when a landscape is available in the slideshow.
  const nature=slides.findIndex(s=>s.url===d.images.nature)
  if(nature>0&&slides[0].url===d.images.block)slides.unshift(...slides.splice(nature,1))
  const [index,set]=useState(0)
  const [pause,toggle]=useState(matchMedia('(prefers-reduced-motion: reduce)').matches)
  const film=useRef<HTMLVideoElement>(null)
  function move(step:number){set(i=>(i+step+slides.length)%slides.length)}
  useEffect(()=>{
    const motion=matchMedia('(prefers-reduced-motion: reduce)')
    const update=()=>{if(motion.matches)toggle(true)}
    motion.addEventListener('change',update)
    return ()=>motion.removeEventListener('change',update)
  },[])
  useEffect(()=>{
    if(pause||reading){film.current?.pause();return}
    film.current?.play().catch(()=>{})
    if(slides.length<2)return
    const handle=setTimeout(()=>move(1),9000)
    return ()=>clearTimeout(handle)
  },[pause,index,reading,slides.length])
  const s=slides[index]
  const title=h.titleFirstPart.replace(/^санаторий\s*/i,'').replace(/^«ЯСНАЯ ПОЛЯНА»$/,'«Ясная Поляна»')
  return <>
    <div className="hero">
      <div aria-hidden="true" className={'scene'+(pause?' stopped':'')} key={s.id}>
        {s.type==='video'?<video src={s.url} muted loop playsInline ref={film} poster={d.images.hero}/>:<img src={s.url} alt="" fetchPriority="high"/>}
      </div>
      <div className="wrap intro">
        <div className="kicker"><MapPin size={17}/>{h.titleSecondPart}</div>
        <h1>{/^санаторий/i.test(h.titleFirstPart)&&<>Санаторий<br/></>}{title}</h1>
        <p>{h.subtitle}</p>
        <div className="heroLinks">
          <a className="cta" href={href('about')}>О санатории <ArrowRight size={19}/></a>
          <a className="way" href={href('directions')}><Route size={19}/>Как добраться</a>
        </div>
        <div className="controls" hidden={reading} role="group" aria-label="Фотографии санатория">
          {slides.length>1&&<><button aria-label="Предыдущий слайд" onClick={()=>move(-1)}><ChevronLeft/></button>
          <span>{String(index+1).padStart(2,'0')} <i/> {String(slides.length).padStart(2,'0')}</span>
          <button aria-label="Следующий слайд" onClick={()=>move(1)}><ChevronRight/></button></>}
          {(slides.length>1||s.type==='video')&&<button aria-label={pause?'Продолжить показ':'Остановить показ'} onClick={()=>toggle(!pause)}>{pause?<Play size={16}/>:<Pause size={16}/>}</button>}
        </div>
      </div>
    </div>
    <div className="shortcuts wrap" role="navigation" aria-label="Быстрые переходы">
      {shortcuts.map(([id,text,Icon])=><a href={href(id)} key={id}><span><Icon strokeWidth={1.6} size={27}/></span>{text}<ArrowUpRight size={18}/></a>)}
    </div>
  </>
}

function Stat({value}:{value:string}){
  const ref=useRef<HTMLSpanElement>(null)
  const reading=useReading()
  useEffect(()=>{
    const node=ref.current!
    const parts=/^(\d{1,5})(\s+[^\d]*)?$/.exec(value)
    if(!parts||reading||matchMedia('(prefers-reduced-motion: reduce)').matches||!('IntersectionObserver' in window))return
    let frame=0
    const observer=new IntersectionObserver(([entry])=>{
      if(!entry.isIntersecting)return
      observer.disconnect()
      const start=performance.now()
      const tick=(now:number)=>{
        const t=Math.min(1,Math.max(0,(now-start)/650))
        node.textContent=Math.round(+parts[1]*(1-(1-t)**3))+(parts[2]||'')
        if(t<1)frame=requestAnimationFrame(tick)
      }
      frame=requestAnimationFrame(tick)
    })
    observer.observe(node)
    return ()=>{observer.disconnect();cancelAnimationFrame(frame);node.textContent=value}
  },[reading,value])
  return <b><span ref={ref} aria-hidden>{value}</span><span className="assist">{value}</span></b>
}

export function Facts({d}:Props){
  const icons=[Landmark,ScrollText,Stethoscope,Waves]
  return d.hero.showStats&&<div className="facts"><div className="wrap">
    {d.hero.stats.map((item,i)=>{const Icon=icons[i%icons.length];return <div key={i} title={item.description}><Icon size={34} strokeWidth={1.45}/><div><Stat value={item.value}/><small>{item.label}</small></div></div>})}
  </div></div>
}
