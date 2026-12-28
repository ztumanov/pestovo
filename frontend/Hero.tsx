import {useState,useEffect,useRef} from 'react'
import {ArrowRight,ChevronLeft,ChevronRight,Pause,Play,Landmark,ScrollText,Stethoscope,Waves,MapPin} from 'lucide-react'
import {local,type Props} from './shared'
export function Hero({d}:Props){
  const h=d.hero
  const slides=h.slides.filter(s=>local(s.url)&&(!['photo','video'].includes(h.defaultBackgroundMode)||s.type===h.defaultBackgroundMode))
  if(!slides.length)slides.push({id:'hero',type:'photo',url:d.images.hero})
  const [index,set]=useState(0)
  const [pause,toggle]=useState(matchMedia('(prefers-reduced-motion: reduce)').matches)
  const film=useRef<HTMLVideoElement>(null)
  function move(step:number){set(i=>(i+step+slides.length)%slides.length)}
  useEffect(()=>{
    if(pause){film.current?.pause();return}
    film.current?.play().catch(()=>{})
    if(slides.length<2)return
    const handle=setTimeout(()=>move(1),9000)
    return ()=>clearTimeout(handle)
  },[pause,index])
  const s=slides[index]
  const icons=[Landmark,ScrollText,Stethoscope,Waves]
  const title=h.titleFirstPart.replace(/^санаторий\s*/i,'').replace(/^«ЯСНАЯ ПОЛЯНА»$/,'«Ясная Поляна»')
  return <>
    <div className="hero">
      <div className="scene" key={s.id}>
        {s.type==='video'?<video src={s.url} muted loop playsInline ref={film} poster={d.images.hero}/>:<img src={s.url} alt="" fetchPriority="high"/>}
      </div>
      <div className="wrap intro">
        <div className="kicker"><MapPin size={17}/>{h.titleSecondPart}</div>
        <h1>{/^санаторий/i.test(h.titleFirstPart)&&<>Санаторий<br/></>}{title}</h1>
        <p>{h.subtitle}</p>
        <a className="cta" href="#/about">О санатории <ArrowRight size={19}/></a>
        <div className="controls">
          {slides.length>1&&<><button aria-label="Предыдущий слайд" onClick={()=>move(-1)}><ChevronLeft/></button>
          <span>{String(index+1).padStart(2,'0')} <i/> {String(slides.length).padStart(2,'0')}</span>
          <button aria-label="Следующий слайд" onClick={()=>move(1)}><ChevronRight/></button></>}
          {(slides.length>1||s.type==='video')&&<button aria-label={pause?'Продолжить показ':'Остановить показ'} onClick={()=>toggle(!pause)}>{pause?<Play size={16}/>:<Pause size={16}/>}</button>}
        </div>
      </div>
    </div>
    {h.showStats&&<div className="facts"><div className="wrap">
      {h.stats.map((item,i)=>{const Icon=icons[i%icons.length];return <div key={i} title={item.description}><Icon size={34} strokeWidth={1.45}/><div><b>{item.value}</b><small>{item.label}</small></div></div>})}
    </div></div>}
  </>
}

