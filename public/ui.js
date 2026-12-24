import {bookingTime, clock, dateLabel, duration, horizon, localTime, money, phoneNumber, printPhone, shift, vehicles} from './common.js'

export const $ = (s, el=document) => el.querySelector(s)
export const app = $('#app'), modal = $('#modal')
export const slug = location.pathname.split('/')[2] || 'aquadrive'
export const publicLink = location.origin + '/w/' + slug
export const state = {shop:null, keys:[], car:0, ids:[], demo:false, skew:0}
export const actions = {}, forms = {}
export const esc = s => String(s ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
export const cap = s => s[0].toUpperCase()+s.slice(1)
export const now = () => Date.now()+state.skew
export const here = () => localTime(state.shop.offset,now())
export const bookingNow = () => bookingTime(state.shop.offset,state.demo,now())
export const future = t => t.status==='booked' && (t.date > here().today || t.date===here().today && t.start>here().minute)
export const fullDay = day => dateLabel(day,{day:'numeric',month:'long',weekday:'short'})
export const bayName = t => esc(state.shop.bays[t.bay-1]?.name || 'Бокс '+t.bay)
export const clockRange = t => clock(t.start)+' – '+clock(t.start+t.minutes)
const custom = {
  wash:'<path d="M3 13l1.5-1.6L6 8h12l1.5 3.4L21 13v6H3zM4 19v2m16-2v2M6 15h1.5M16.5 15H18M5 11.5h14M3 10h1m16 0h1M12 2v3M7 3l1 2m9-2-1 2"/>',
  vacuum:'<path d="M5 18V8a4 4 0 1 1 8 0v4M2 21h7l-1-3H3zM11 18v-3a3 3 0 0 1 3-3h3c3 0 5 3 5 6v1h-2M15 19h-4M14.5 15h2"/><circle cx="17.5" cy="19" r="2.5"/>',
  wheel:'<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6.5"/><path d="M12 6v6l6-2m-6 2 3.5 5m-3.5-5-3.5 5m3.5-5-6-2"/>'
}
export function icon(name, size=20) {
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">${custom[name] || '<use href="/assets/icons.svg#'+name+'"/>'}</svg>`
}
export const btn = (act, text, cls='secondary', value='', attr='') => `<button type="button" class="btn ${cls}" data-do="${act}" data-value="${esc(value)}" ${attr}>${text}</button>`
export const ibtn = (act,ic,title,value='',cls='plain',attr='') => btn(act,icon(ic),cls+' icon-btn',value,`aria-label="${esc(title)}" title="${esc(title)}" ${attr}`)
export const sectionTitle = (n,title) => `<h2 class="step"><span>${n}</span>${title}</h2>`
export const options = (values,selected) => values.map(([v,title])=>`<option value="${esc(v)}" ${v==selected?'selected':''}>${esc(title)}</option>`).join('')
export const field = (label,name,value='',attr='') => `<label class="field">${label}<input name="${name}" value="${esc(value)}" ${attr}></label>`
export const empty = (ic,title,copy,button='')=>`<div class="empty"><span class="tile">${icon(ic,30)}</span><h2>${title}</h2><p>${copy}</p>${button}</div>`
export const phoneField = value => field('Телефон','phone',printPhone(value),
  String.raw`type="tel" inputmode="tel" autocomplete="tel" required pattern="\+7 \(\d{3}\)\d{3}-\d{2}-\d{2}" title="+7 (999)123-45-67"`)
export const contacts = (t={}) => `<div class="fields">${field('Имя','name',t.name,'placeholder="Как к вам обращаться" required minlength="2" maxlength="60" autocomplete="given-name"')}${phoneField(t.phone)}</div>`

let toastTimer
export function toast(message) {
  const box = $('#toast')
  if(modal.open) modal.append(box)
  box.textContent = message
  box.classList.add('visible')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(()=>box.classList.remove('visible'),3600)
}
export async function api(action, data={}) {
  let res
  try {
    res = await fetch('/api/'+slug+'/'+action,{method:'POST', headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
  } catch {throw new Error('Нет связи с сервером. Проверьте подключение')}
  const result = await res.json()
  if(!res.ok) throw Object.assign(new Error(result.error),{status:res.status})
  return result
}
export function fail(error) {
  const box = modal.open ? $('.error',modal) : $('.error',app)
  if (box) {
    box.textContent=error.message
    box.scrollIntoView({block:'nearest'})
  } else toast(error.message)
}
export function showModal(title,html,wide=false) {
  if($('#toast',modal)) document.body.append($('#toast',modal))
  modal.className=wide?'wide':''
  modal.innerHTML=`<div class="modal-head split"><h2>${title}</h2>${ibtn('close','X','Закрыть')}</div><div class="modal-body">${html}<p class="error" role="alert"></p></div>`
  if(!modal.open) modal.showModal()
  modal.scrollTop=0
}
actions.close = () => modal.close()
modal.addEventListener('click',e=>{ if(e.target===modal && (e.clientX<modal.getBoundingClientRect().left || e.clientX>modal.getBoundingClientRect().right || e.clientY<modal.getBoundingClientRect().top || e.clientY>modal.getBoundingClientRect().bottom)) modal.close() })
modal.addEventListener('close',()=>{
  if (!modal.open) {
    if($('#toast',modal)) document.body.append($('#toast',modal))
    modal.replaceChildren()
  }
})
async function run(fn,el) {
  if(!fn || el?.dataset.busy) return
  if (el) el.dataset.busy='1'
  try { await fn() } catch(e) {fail(e)}
  finally { if(el) delete el.dataset.busy }
}
document.addEventListener('click',e=>{
  const b=e.target.closest('button[data-do]')
  if(b && !b.disabled) run(()=>actions[b.dataset.do](b.dataset.value,b),b)
})
document.addEventListener('submit',e=>{
  e.preventDefault()
  const form=e.target
  if(forms[form.id]) run(()=>forms[form.id](Object.fromEntries(new FormData(form)),form),form)
})
// Keep the caret next to the edited digit even when punctuation changes.
document.addEventListener('beforeinput',e=>{
  const el=e.target
  if(el.type!=='tel') return
  const start=Math.max(2,el.selectionStart), end=Math.max(start,el.selectionEnd)
  let a=start,b=end
  if(a===b && e.inputType==='deleteContentBackward'){
    while(a>2 && !/\d/.test(el.value[a-1])) a--
    if(a===2) return e.preventDefault()
    a--
  } else if(a===b && e.inputType==='deleteContentForward'){
    while(b<el.value.length && !/\d/.test(el.value[b])) b++
    if(b<el.value.length) b++
  }
  if(a!==el.selectionStart || b!==el.selectionEnd) el.setSelectionRange(a,b)
})
document.addEventListener('paste',e=>{
  const el=e.target
  if(el.type!=='tel') return
  const number=phoneNumber(e.clipboardData?.getData('text'))
  if(!number) return
  e.preventDefault()
  el.value=number
  el.dispatchEvent(new Event('input',{bubbles:true}))
})
document.addEventListener('input',e=>{
  const el=e.target
  if(el.type!=='tel') return
  const raw=el.value, tail=raw.slice(el.selectionStart).replace(/\D/g,'').length
  el.value=printPhone(raw.replace(/^\+7\s*\+7?/, '+7'))
  let cursor=el.value.length
  for(let n=tail;n>0 && cursor>2;){
    if(/\d/.test(el.value[--cursor])) n--
  }
  el.setSelectionRange(cursor,cursor)
  el.setCustomValidity(phoneNumber(el.value)?'':'Введите 10 цифр после +7')
},true)
export function applyTheme() {
  const shop = state.shop
  document.documentElement.style.setProperty('--blue', shop.accent)
  document.title=shop.name+' — WashTime'
}
export function header(page) {
  const owner=page==='owner', mine=['mine','booking','done'].includes(page)
  $('#header').innerHTML=`<div class="wrap header-inner">
    <a class="brand" href="#book" aria-label="WashTime, записаться"><span></span>WashTime</a>
    <nav aria-label="Основное меню">
      <a class="${!owner && !mine?'active':''}" href="#book">Онлайн-запись</a>
      <a class="${mine?'active':''}" href="#mine">Мои записи</a>
    </nav>
    <a class="owner-link btn secondary ${owner?'selected':''}" href="#owner">${icon('Store',18)}<span>Кабинет владельца</span></a>
  </div>`
  $('#footer').innerHTML=`<span>© ${new Date(now()).getFullYear()} WashTime</span><a href="tel:${state.shop.phone}">${icon('Phone',16)} ${printPhone(state.shop.phone)}</a>`
}
export function hero() {
  const c=state.shop, {minute}=here()
  const open=minute>=c.open && minute<c.close
  return `<section class="hero">
    <img class="banner" src="${c.cover || '/assets/wash.webp'}" alt="" fetchpriority="high">
    <div class="hero-info">
      <span class="chip glass ${open?'open':''}" title="Ежедневно ${clock(c.open)} – ${clock(c.close)}"><i></i>${open?'Открыто до '+clock(c.close):'Закрыто до '+clock(c.open)}</span>
      <h1>${esc(c.name)}</h1>
      <div class="hero-line"><a target="_blank" rel="noopener noreferrer" href="https://yandex.ru/maps/?text=${encodeURIComponent(c.address)}">${icon('MapPin',19)}${esc(c.address)}</a>
      <a href="tel:${c.phone}">${icon('Phone',17)}${printPhone(c.phone)}</a></div>
    </div>
    ${ibtn('share','Share2','Поделиться ссылкой','','glass')}
  </section>`
}
export function download(url,name) {
  const a = document.createElement('a')
  a.href = url
  a.download=name
  a.click()
}
actions.copy = async value => {
  try {await navigator.clipboard.writeText(value)}
  catch {
    const field = document.createElement('textarea')
    field.value=value
    ;(modal.open?modal:document.body).append(field)
    field.select()
    const done=document.execCommand('copy')
    field.remove()
    if (!done) return showModal('Ссылка',`<input value="${esc(value)}" readonly>`)
  }
  toast('Ссылка скопирована')
}
actions.share = async () => {
  const {qrcode} = await import('./assets/qrcode.mjs')
  const qr=qrcode(0,'M')
  qr.addData(publicLink)
  qr.make()
  const url=qr.createDataURL(8,32)
  showModal('Поделиться ссылкой',`<div class="center">
    <img class="qr" src="${url}" alt="QR-код для записи"><h3>${esc(state.shop.name)}</h3>
    <p class="muted break">${esc(publicLink)}</p>
    ${['127.0.0.1','localhost','[::1]'].includes(location.hostname)?'<p class="hint">Локальная ссылка откроется только на этом компьютере. После публикации QR-код будет вести на ваш домен.</p>':''}
    <div class="stack">${btn('copy',icon('Copy',18)+'Скопировать ссылку','primary',publicLink)}
    ${btn('qr',icon('Download',18)+'Скачать QR-код','secondary',url)}</div></div>`)
}
actions.qr = value => download(value,slug+'.gif')

export function appointmentInfo(t) {
  return `<div class="slip">
    <div class="detail">${icon('CalendarDays')}<strong>${cap(fullDay(t.date))} · ${clockRange(t)}</strong></div>
    <div class="detail">${icon('MapPin')}${esc(state.shop.address)}</div>
    <div class="detail">${icon('CarFront')}${vehicles[t.car]} · ${bayName(t)}</div>
    <div class="detail">${icon('UserRound')}${esc(t.name)} · ${printPhone(t.phone)}</div>
    <hr>${t.items.map(i=>`<div class="split"><span>${esc(i.name)}</span><strong>${money(i.price)}</strong></div>`).join('')}
    <div class="split"><span>${duration(t.minutes)}</span><h2>${money(t.price)}</h2></div>
  </div>`
}

export const pickerContainer = '<div id="picker"></div>'
let picker, expiryTimer
export function initPicker(opts) {
  const {today}=bookingNow()
  picker={date:today, first:today, start:null, bay:0, ...opts}
  if(picker.date<today || picker.date>shift(today,horizon)) picker.date=today
  picker.first=picker.date
  return refreshPicker()
}
export const getPicker = () => picker
function updateExpiredTimes(){
  clearTimeout(expiryTimer)
  const p=picker, target=$('#picker')
  if(!p || !target || document.hidden) return
  const {today,minute}=bookingNow()
  if(p.today!==today || p.date===today && p.earliest<=minute) {
    if (p.start!==null && (p.date<today || p.date===today && p.start<=minute)) {
      p.start=null
      toast('Выбранное время уже прошло. Выберите другое.')
    }
    return refreshPicker()
  }
  // Wake at the next minute boundary, also when the tab is restored after sleep.
  expiryTimer=setTimeout(updateExpiredTimes,60000-now()%60000+25)
}
document.addEventListener('visibilitychange',updateExpiredTimes)
window.addEventListener('pageshow',updateExpiredTimes)
export async function refreshPicker(){
  const p=picker, target=$('#picker')
  if(!target) return
  clearTimeout(expiryTimer)
  const serial=p.serial=(p.serial || 0)+1
  const {today}=bookingNow(), last=shift(today,horizon)
  p.today=today
  p.earliest=Infinity
  if(p.date<today){p.date=today;p.start=null}
  if(p.first<today) p.first=today
  const days=target.offsetWidth<510?4:6
  if(p.date<p.first || p.date>=shift(p.first,days)) p.first=p.date
  if(shift(p.first,days-1)>last) p.first=shift(last,1-days)
  const month = cap(dateLabel(p.date,{month:'long',year:'numeric'}).replace(' г.',''))
  const prev = ibtn('week','ChevronLeft','Предыдущие дни',-days,'plain',p.first<=today?'disabled':'')
  const next = ibtn('week','ChevronRight','Следующие дни',days,'plain',shift(p.first,days)>last?'disabled':'')
  const selected = p.start
  p.start=null
  target.innerHTML=`<div class="split"><h3>${month}</h3><div class="row arrows">${prev}${next}</div></div>
    <div class="dates">${Array.from({length:days},(_,i)=>{
      const d=shift(p.first,i)
      return btn('date',`<span>${d===today?'Сегодня':d===shift(today,1)?'Завтра':cap(dateLabel(d,{weekday:'short'}))}</span><b>${dateLabel(d,{day:'numeric',month:'short'}).replace('.','')}</b>`,d===p.date?'selected':'secondary',d)
    }).join('')}</div>
    <div class="split"><h3>Свободное время</h3><small>UTC+${state.shop.offset}</small></div>
    <div class="slots"><p class="muted">Проверяем расписание…</p></div>`
  p.update?.()
  const slots=$('.slots',target)
  try {
    const available=await api('slots',{...p.params,date:p.date,bay:p.bay})
    if(p!==picker || p.serial!==serial) return
    const current=bookingNow()
    if(current.today!==today) return refreshPicker()
    const times=available.filter(n=>p.date>today || n>current.minute)
    p.earliest=times[0]??Infinity
    if(times.includes(selected)) p.start=selected
    slots.innerHTML=times.length ? [[0,720,'Утро'],[720,1080,'День'],[1080,1440,'Вечер']].map(([a,b,label])=>{
      const list=times.filter(n=>n>=a && n<b)
      return list.length?`<small>${label}</small><div class="time-grid">${list.map(n=>btn('slot',clock(n),n===p.start?'selected':'secondary',n)).join('')}</div>`:''
    }).join(''):'<p class="hint">Нет свободного времени. Выберите другой день или измените набор услуг.</p>'
    p.update?.()
  } catch(e) {slots.innerHTML='<p class="hint">'+esc(e.message)+'</p>'}
  if(p===picker && p.serial===serial) updateExpiredTimes()
}
actions.week = n => {
  let d=shift(picker.first,Number(n))
  if (d<bookingNow().today) d=bookingNow().today
  picker.first=d
  return actions.date(d)
}
actions.date = d => {picker.date=d;picker.start=null;return refreshPicker()}
actions.slot = (n,el) => {
  const {today,minute}=bookingNow()
  if(picker.date<today || picker.date===today && Number(n)<=minute) return updateExpiredTimes()
  picker.start=Number(n)
  $('#picker .slots .selected')?.classList.replace('selected','secondary')
  el.classList.replace('secondary','selected')
  picker.update?.()
}
export function moveDialog(t, owner, after) {
  showModal('Перенести запись',`<p class="muted">Сейчас · ${esc(fullDay(t.date))} в ${clock(t.start)} · ${bayName(t)}</p>
    ${owner?baySelect():''}${pickerContainer}
    <button class="btn primary full" data-do="move-save" disabled>Сохранить изменения</button>`,true)
  const save=$('[data-do="move-save"]',modal)
  actions['move-save']=async()=>{
    const {date,start,bay}=picker
    try {
      const updated=await api(owner?'edit':'change',{action:'move',date,start,bay,token:t.token})
      modal.close()
      await after(updated)
      toast('Запись перенесена')
    } catch (e){await refreshPicker();throw e}
  }
  return initPicker({date:t.date,params:{token:t.token},update:()=>{save.disabled=picker.start===null || (picker.start===t.start && picker.date===t.date && (!picker.bay || picker.bay===t.bay))}})
}
export function baySelect(selected=0) {
  return `<label class="field">Бокс<select name="bay" id="bay">${options([[0,'Любой свободный'],...state.shop.bays.filter(b=>b.active).map(b=>[b.id,b.name])],selected)}</select></label>`
}
document.addEventListener('change',e=>{if(e.target.id==='bay'){picker.bay=Number(e.target.value);refreshPicker()}})
export function confirmDialog(title,message,caption,fn,danger=true) {
  showModal(title,`<p>${message}</p><div class="dialog-actions">${btn('close','Назад')}${btn('confirm',caption,danger?'danger':'primary')}</div>`)
  actions.confirm=async()=>{await fn(); modal.close()}
}

