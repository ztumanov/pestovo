import {useState,useEffect} from 'react'
import {Sun,Moon,CloudSun,CloudMoon,Cloud,CloudFog,CloudRain,CloudSnow,CloudLightning,Wind,Droplets,Waves,RefreshCw} from 'lucide-react'
import {useReading} from './Reading'
const place='latitude=44.4361&longitude=34.1139&timezone=Europe%2FMoscow'
const metrics='temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day'
const air='https://api.open-meteo.com/v1/forecast?'+place+'&forecast_days=5&wind_speed_unit=ms&current='+metrics+'&hourly='+metrics+'&daily=weather_code,temperature_2m_max,temperature_2m_min'
const sea='https://marine-api.open-meteo.com/v1/marine?'+place+'&current=sea_surface_temperature&cell_selection=sea'
type Sample={temperature_2m:number,apparent_temperature:number,relative_humidity_2m:number,wind_speed_10m:number,weather_code:number,is_day:number}
type Series<T>={[K in keyof T]:T[K][]}&{time:string[]}
type Forecast={current:Sample&{time:string},hourly:Series<Sample>,daily:Series<{temperature_2m_max:number,temperature_2m_min:number,weather_code:number}>}
function condition(code:number,day=1){
  if(code===0)return [day?Sun:Moon,'Ясно'] as const
  if(code<=2)return [day?CloudSun:CloudMoon,'Переменная облачность'] as const
  if(code===3)return [Cloud,'Пасмурно'] as const
  if(code<=48)return [CloudFog,'Туман'] as const
  if(code>=95)return [CloudLightning,'Гроза'] as const
  if((code>=71&&code<=77)||code===85||code===86)return [CloudSnow,'Снег'] as const
  return [CloudRain,'Осадки'] as const
}
const degrees=(n:number)=>Number.isFinite(n)?Math.round(n)+'°':'—'
export function Weather(){
  const reading=useReading()
  const [automatic,toggle]=useState(!matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [data,set]=useState<Forecast>(),[water,setWater]=useState<number>()
  const [slot,pick]=useState(0),[attempt,retry]=useState(0),[error,fail]=useState(false)
  useEffect(()=>{
    const controller=new AbortController()
    const timeout=setTimeout(()=>controller.abort(),12000)
    let active=true
    fail(false);setWater(undefined)
    async function read(url:string){
      const res=await fetch(url,{signal:controller.signal,credentials:'omit'})
      if(!res.ok)throw Error()
      return res.json()
    }
    read(air).then((f:Forecast)=>{
      if(!Number.isFinite(f.current?.temperature_2m)||!f.daily?.time?.length||!f.hourly?.time?.length)throw Error()
      if(active)set(f)
    }).catch(()=>{if(active){set(undefined);fail(true)}})
    read(sea).then(v=>{if(active&&Number.isFinite(v.current?.sea_surface_temperature))setWater(v.current.sea_surface_temperature)}).catch(()=>{})
    return ()=>{active=false;controller.abort();clearTimeout(timeout)}
  },[attempt])
  useEffect(()=>{
    if(!automatic||reading)return
    const refresh=setTimeout(()=>retry(n=>n+1),1800000)
    return ()=>clearTimeout(refresh)
  },[automatic,reading,attempt])
  const hour=[0,8,14,20][slot]
  const at=data?.hourly.time.findIndex(t=>t.endsWith('T'+String(hour).padStart(2,'0')+':00'))??-1
  const sample=data&&slot&&at>=0?Object.fromEntries(Object.entries(data.hourly).map(([k,v])=>[k,v[at]])) as Sample:data?.current
  const [Icon,description]=condition(sample?.weather_code??0,sample?.is_day)
  return <section className="climate dark"><div className="wrap">
    <div className="homeHeading"><h2>Погода в Гаспре</h2>
      {data&&<div className="periods">{['Сейчас','Утро','День','Вечер'].map((name,i)=><button key={name} onClick={()=>pick(i)} aria-pressed={slot===i}>{name}</button>)}</div>}
    </div>
    {data&&sample?<><div className="weatherGrid" aria-live="polite">
      <div key={slot} className="current"><Icon size={54} strokeWidth={1.4}/><div><b>{degrees(sample.temperature_2m)}</b><div>{description}</div>
      <small>Ощущается как {degrees(sample.apparent_temperature)} · {slot?String(hour).padStart(2,'0')+':00':data.current.time.slice(11,16)} МСК</small></div></div>
      <div className="readings"><div><Wind/>Ветер <b>{sample.wind_speed_10m} м/с</b></div><div><Droplets/>Влажность <b>{sample.relative_humidity_2m}%</b></div>
      {water!==undefined&&<div><Waves/>Море сейчас <b>{degrees(water)}</b></div>}</div>
      <div className="forecast">{data.daily.time.map((day,i)=>{
        const [Symbol,name]=condition(data.daily.weather_code[i])
        return <div key={day} title={name}><span>{i===0?'Сегодня':new Date(day+'T12:00').toLocaleDateString('ru-RU',{weekday:'short',day:'numeric'})}</span>
          <Symbol role="img" size={26} aria-label={name}/><b>{degrees(data.daily.temperature_2m_max[i])}</b><span>{degrees(data.daily.temperature_2m_min[i])}</span></div>
      })}</div>
    </div><small>Прогноз на пять дней · <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a></small><div className="weather-actions">{!reading&&<label><input type="checkbox" checked={automatic} onChange={e=>toggle(e.target.checked)}/> Обновлять каждые 30 минут</label>}<button onClick={()=>retry(n=>n+1)}><RefreshCw size={17}/>Обновить прогноз</button></div></>:
    error?<div role="status">Прогноз временно недоступен. <button onClick={()=>retry(n=>n+1)}><RefreshCw size={17}/>Повторить</button></div>:<div role="status">Загружаем прогноз…</div>}
  </div></section>
}
