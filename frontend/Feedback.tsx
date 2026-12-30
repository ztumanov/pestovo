import {useState,type FormEvent} from 'react'
import {Star,CheckCircle2,ArrowRight} from 'lucide-react'
import {href} from './layout'
import type {Site} from './shared'

export function Review({t,showCity=false}:{t:Site['testimonials'][number],showCity?:boolean}){
  return <article className="guest">
      <div><strong><span className="initial" aria-hidden>{t.author.trim().slice(0,1)}</span>{t.author}</strong><time>{t.date}</time></div>
      {showCity&&t.city&&<small>{t.city}</small>}
      <span role="img" aria-label={t.rating+' из 5'}>{[1,2,3,4,5].map(n=><Star size={16} aria-hidden key={n} fill={n<=t.rating?'currentColor':'none'}/>)}</span>
      <p>{t.text||t.content}</p>
    </article>
}

export function Feedback(){
  const [rating,rate]=useState(0),[busy,wait]=useState(false),[done,finish]=useState(false),[error,notify]=useState('')
  async function send(e:FormEvent<HTMLFormElement>){
    e.preventDefault()
    if(busy)return
    const form=e.currentTarget
    form.querySelectorAll('[aria-invalid]').forEach(field=>{field.removeAttribute('aria-invalid');field.removeAttribute('aria-describedby')})
    const values=new FormData(form)
    const issue=!rating?['rating','Выберите оценку от 1 до 5.']:
      !String(values.get('author')||'').trim()?['author','Укажите имя или псевдоним.']:
      String(values.get('text')||'').trim().length<10?['text','Напишите отзыв длиной не менее 10 символов.']:
      !values.has('consent')?['consent','Для отправки подтвердите согласие на обработку данных.']:null
    if(issue){
      notify(issue[1])
      const field=form.querySelector<HTMLInputElement>('[name='+issue[0]+']')
      field?.setAttribute('aria-invalid','true')
      field?.setAttribute('aria-describedby','review-error')
      field?.focus()
      return
    }
    wait(true);notify('')
    try{
      const response=await fetch('/api/reviews.php',{method:'POST',headers:{'Content-Type':'application/json','X-Site-Form':'review'},
        body:JSON.stringify({author:values.get('author'),text:values.get('text'),rating,consent:values.has('consent')})})
      if(response.status===201&&(await response.json()).accepted)finish(true)
      else notify(response.status===429?'Слишком много попыток. Попробуйте через 15 минут.':response.status===422?'Проверьте имя и текст отзыва. Нужно не менее 10 символов.':'Отзыв не отправлен. Попробуйте позже.')
    }catch{notify('Не удалось подтвердить отправку. Проверьте соединение.')}
    finally{wait(false)}
  }
  return <div className="feedback" id="feedback">{done?<div role="status" tabIndex={-1} ref={node=>{node?.focus()}}><CheckCircle2 size={38}/><h3>Спасибо за отзыв!</h3><p>Он поступил на модерацию. После проверки сотрудник сможет опубликовать его на сайте.</p></div>:
    <form noValidate onSubmit={send}><h3>Оставить отзыв</h3>
      <fieldset><legend>Ваша оценка</legend>{[1,2,3,4,5].map(n=><label data-score={n} key={n}><input type="radio" name="rating" value={n} aria-label={n+' из 5'} required checked={rating===n} onChange={()=>rate(n)}/><Star size={26} fill={rating>=n?'currentColor':'none'}/></label>)}</fieldset><span className="score" role="status">{rating?rating+" из 5":"Оценка не выбрана"}</span>
      <label>Имя или псевдоним<input name="author" maxLength={60} required placeholder="Как вас представить?"/></label>
      <label>Ваш отзыв (от 10 до 2000 символов)<textarea name="text" rows={4} minLength={10} maxLength={2000} required placeholder="Что вам запомнилось в санатории?"/></label>
      <small>Не указывайте контакты, сведения о здоровье и данные других людей.</small>
      <label className="agree"><input type="checkbox" name="consent" required/><span>Соглашаюсь на обработку данных и публикацию имени, оценки и текста отзыва. <a target="_blank" rel="noopener" href={href('privacy')}>Политика обработки данных</a></span></label>
      <p id="review-error" role="alert">{error}</p>
      <button className="cta" disabled={busy}>{busy?'Отправляем…':'Отправить на модерацию'}<ArrowRight size={18}/></button>
    </form>}</div>
}
