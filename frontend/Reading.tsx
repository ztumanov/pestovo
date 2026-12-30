import {createContext,useContext,useLayoutEffect,useRef,useState,type ReactNode} from 'react'
import {Eye,Check,RotateCcw,X} from 'lucide-react'

const choices={
  size:['Размер текста','100%','125%','150%','175%','200%'],
  palette:['Цвета','Чёрный на белом','Белый на чёрном','Синий на голубом','Коричневый на бежевом','Жёлтый на чёрном'],
  font:['Шрифт','Без засечек','С засечками'],
  spacing:['Интервалы','Обычные','Увеличенные','Большие'],
  pictures:['Фотографии','Цветные','Чёрно-белые','Только подписи']
}
type Key=keyof typeof choices
const defaults={size:1,palette:0,font:0,spacing:0,pictures:0}
const key='yp.reading.v1'
function load(){
  const prefs={...defaults}
  try {
    const saved=JSON.parse(localStorage.getItem(key)||'null')
    if(!saved)return null
    for(const k of Object.keys(prefs) as Key[]){
      if(Number.isInteger(saved[k])&&saved[k]>=0&&saved[k]<choices[k].length-1)prefs[k]=saved[k]
    }
    return prefs
  } catch {return null}
}
function useSettings(){
  const [prefs,set]=useState(load)
  const [open,show]=useState(false)
  useLayoutEffect(()=>{
    const root=document.documentElement
    root.classList.toggle('reading',!!prefs)
    for(const k of Object.keys(defaults) as Key[]){
      if(prefs)root.dataset[k]=String(prefs[k])
      else delete root.dataset[k]
    }
    try {if(prefs)localStorage.setItem(key,JSON.stringify(prefs));else localStorage.removeItem(key)}catch{/* storage can be disabled */}
  },[prefs])
  return {prefs,set,open,show}
}
const Context=createContext<ReturnType<typeof useSettings>|null>(null)
export function Reading({children}:{children:ReactNode}){
  return <Context.Provider value={useSettings()}>{children}</Context.Provider>
}
export function useReading(){return !!useContext(Context)?.prefs}
export function ReadingButton(){
  const {prefs,set,open,show}=useContext(Context)!
  return <button id="reading-toggle" className="eye" aria-expanded={open} aria-controls="reading-panel"
    onClick={()=>{if(!prefs)set(defaults);show(!open)}}><Eye aria-hidden/><span>{prefs?'Настройки чтения':'Версия для слабовидящих'}</span></button>
}
export function ReadingPanel(){
  const {prefs,set,open,show}=useContext(Context)!
  const title=useRef<HTMLHeadingElement>(null)
  useLayoutEffect(()=>{if(open)title.current?.focus()},[open])
  function close(exit=false){
    show(false)
    if(exit)set(null)
    document.getElementById('reading-toggle')?.focus()
  }
  return <section id="reading-panel" hidden={!open} aria-labelledby="reading-title" onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();close()}}}>
    <div className="wrap">
      <div className="reading-actions"><h2 id="reading-title" tabIndex={-1} ref={title}>Настройки чтения</h2>
      <button onClick={()=>close(true)}>Обычная версия</button><button onClick={()=>close()}><X aria-hidden/>Свернуть</button></div>
      {prefs&&(Object.keys(choices) as Key[]).map(k=><fieldset key={k}><legend>{choices[k][0]}</legend>
        <div>{choices[k].slice(1).map((text,i)=><button key={text} aria-pressed={prefs[k]===i} onClick={()=>set({...prefs,[k]:i})}>
          {prefs[k]===i&&<Check size={18} aria-hidden/>}{text}</button>)}</div></fieldset>)}
      <div className="reading-actions"><button onClick={()=>set(defaults)}><RotateCcw aria-hidden/>Сбросить настройки</button>
        <button onClick={()=>{show(false);document.getElementById('main')?.focus()}}>К содержанию сайта</button></div>
    </div>
  </section>
}
