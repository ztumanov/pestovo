import type fields from '../backend/fields.json'
import {useLayoutEffect,useRef,useState, type ReactNode} from 'react'
import {X,ArrowUpRight} from 'lucide-react'
export type Site = typeof fields
export type Props = {d:Site}
export const local=(url?:string|null)=>Boolean(url?.startsWith('/')&&!url.startsWith('//')&&!url.includes('\\'))
export const safe=(url?:string|null)=>local(url)||/^https:\/\//i.test(url||'')
export function Photo({src,alt='',fallback}:{src?:string,alt?:string,fallback?:string}){
  const [failed,set]=useState(false)
  const url=failed||!local(src)?fallback:src
  return url&&local(url)?<img src={url} alt={alt} loading="lazy" onError={()=>set(true)}/>:null
}
export function Modal({title,close,children}:{title:string,close:()=>void,children:ReactNode}){
  const ref=useRef<HTMLDialogElement>(null)
  useLayoutEffect(()=>{const el=ref.current!;el.showModal();return ()=>el.close()},[])
  return <dialog aria-label={title} ref={ref} onCancel={close} onClick={e=>{if(e.target===ref.current)close()}}>
    <article><button className="cross" aria-label="Закрыть" onClick={close}><X/></button>
      <h2>{title}</h2>{children}</article></dialog>
}
export function More({title,label='Подробнее',children}:{title:string,label?:string,children:ReactNode}){
  const [open,set]=useState(false)
  return <><button aria-label={label+" — "+title} className="link" onClick={()=>set(true)}>{label}<ArrowUpRight size={18}/></button>
  {open&&<Modal title={title} close={()=>set(false)}>{children}</Modal>}</>
}
export function ResortMap({address}:{address:string}){
  return <iframe title="Санаторий «Ясная Поляна» на Яндекс Картах" src={'https://yandex.ru/map-widget/v1/?text='+encodeURIComponent(address)+'&z=16'} loading="lazy" referrerPolicy="no-referrer" allowFullScreen/>
}
export function phone(number:string){return 'tel:'+number.replace(/[^0-9+]/g,'')}
