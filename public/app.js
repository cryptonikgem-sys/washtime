import {cart,clock,dateLabel,duration,epoch,money,phoneNumber,printPhone,totals,vehicles} from './common.js'
import {$,actions,api,app,applyTheme,appointmentInfo,bayName,btn,cap,confirmDialog,contacts,download,empty,esc,forms,fullDay,future,getPicker,header,hero,icon,initPicker,modal,moveDialog,now,pickerContainer,publicLink,refreshPicker,sectionTitle,slug,state,toast} from './ui.js'

const storageKey='washtime-'+slug
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(storageKey+key)) ?? fallback}catch{return fallback}}
const persist=(key,data)=>{try{localStorage.setItem(storageKey+key,JSON.stringify(data))}catch{}}
state.keys=read('-keys',[])
const remember=t=>{
  state.keys=[t.token,...read('-keys',state.keys).filter(k=>k!==t.token)].slice(0,100)
  persist('-keys',state.keys)
}
let current, routeId=0
const link=t=>publicLink+'#booking/'+t.token
const items=()=>cart(state.shop.services,state.ids,state.car)
const quote=()=>totals(items())
const stepLink=(label,href='#book')=>`<a href="${href}" class="back">${icon('ArrowLeft',18)}${label}</a>`
const carCards=()=>`<div class="cars">${vehicles.map((v,i)=>`<button type="button" class="car ${i===state.car?'chosen':''}" aria-pressed="${i===state.car}" data-do="car" data-value="${i}">
  <img src="/assets/car${i}.webp" alt="" width="444" height="251"><span>${v}</span>
  ${i===state.car?'<i class="tick">'+icon('Check',13)+'</i>':''}</button>`).join('')}</div>`
const services=()=>state.shop.services.map(s=>{
  const selected=state.ids.includes(s.id)
  return `<button class="service ${selected?'chosen':''}" type="button" aria-pressed="${selected}" data-do="service" data-value="${s.id}">
    <span class="tile">${icon(s.icon,26)}</span>
    <span class="service-body"><strong>${esc(s.name)}</strong><span>${esc(s.description)}</span></span>
    <span class="service-cost"><strong>${money(s.prices[state.car])}</strong><small>${icon('Clock3',14)}${duration(s.minutes)}</small></span>
    <span class="toggle">${icon(selected?'Check':'Plus',18)}</span>
  </button>`
}).join('')
function summary(time=false) {
  const {price,minutes}=quote(), p=time?getPicker():null
  const canBook=p && p.start!==null
  const over=minutes>state.shop.close-state.shop.open
  const text=time?'Подтвердить запись':'Выбрать дату и время'
  const mainAction=(cls='')=>`<button class="btn primary full ${cls}" ${time?'type="submit" form="customer"':'data-do="next"'} ${!minutes || over || (time && !canBook)?'disabled':''}>${text}${icon(time?'Check':'ArrowRight',20)}</button>`
  return `<div class="panel order-summary">
    <div class="split summary-title"><h2>Ваша запись</h2>${time?'<a href="#book" class="accent small-link">Изменить</a>':''}</div>
    <div class="summary-car">${icon('CarFront',22)}${vehicles[state.car]}</div>
    ${items().map(i=>`<div class="split item"><span>${esc(i.name)}</span><strong>${money(i.price)}</strong></div>`).join('') || '<p class="muted">Выберите хотя бы одну услугу</p>'}
    <hr>
    ${p?`<div class="split length"><span>${icon('CalendarDays',18)}Дата и время</span><strong>${canBook?dateLabel(p.date)+' в '+clock(p.start):'Не выбрано'}</strong></div>`:''}
    <div class="split length"><span>${icon('Clock3',18)}Длительность</span><strong>${minutes?duration(minutes):'—'}</strong></div>
    <div class="split total"><b>Итого</b><strong>${money(price)}</strong></div>
    ${over?'<p class="error">Услуги не помещаются в рабочий день. Уберите часть услуг.</p>':''}
    ${mainAction()}
    <div class="reassure">${icon('ShieldCheck',17)}Без регистрации и предоплаты</div>
  </div>
  <div class="mobile-bar"><div><b>${money(price)}</b><small>${minutes?duration(minutes):'Нет услуг'}</small></div>${mainAction()}</div>`
}
function book() {
  app.innerHTML=hero()+`<div class="booking-layout">
    <div class="stack panels">
      <section class="panel choose-car">${sectionTitle(1,'Тип автомобиля')}<div id="cars">${carCards()}</div></section>
      <section class="panel choose-services">${sectionTitle(2,'Выберите услуги')}<div id="services">${services()}</div></section>
    </div>
    <aside id="summary" aria-live="polite">${summary()}</aside>
  </div>`
}
function refresh(el) {
  $('#cars').innerHTML=carCards()
  $('#services').innerHTML=services()
  $('#summary').innerHTML=summary()
  if(el) $(`[data-do="${el.dataset.do}"][data-value="${el.dataset.value}"]`)?.focus({preventScroll:true})
}
actions.car=(n,el)=>{state.car=Number(n);refresh(el)}
actions.service=(id,el)=>{
  state.ids=state.ids.includes(id)?state.ids.filter(i=>i!==id):[...state.ids,id]
  refresh(el)
}
actions.next=()=>{location.hash='time'}
function timePage(){
  if(!state.ids.length) return location.replace('#book')
  app.innerHTML=stepLink('К выбору услуг')+`<div class="booking-layout">
    <div class="stack panels">
      <section class="panel">${sectionTitle(3,'Дата и время')}${pickerContainer}</section>
      <form class="panel" id="customer">${sectionTitle(4,'Ваши контакты')}${contacts(state.contact)}
        <p class="muted">Телефон нужен, чтобы мойка могла связаться с вами по поводу записи.</p>
        <p class="error" role="alert"></p>
      </form>
    </div><aside id="summary"></aside></div>`
  const form=$('#customer')
  form.addEventListener('input',()=>{state.contact=Object.fromEntries(new FormData(form))})
  return initPicker({params:{car:state.car,ids:state.ids},update:()=>{
    if($('#customer')) $('#summary').innerHTML=summary(true)
  }})
}
forms.customer=async data=>{
  const {date,start}=getPicker()
  if(start===null) throw new Error('Выберите свободное время')
  if(!phoneNumber(data.phone)) throw new Error('Проверьте номер телефона. Пример +7 (999)123-45-67')
  try {
    const t=await api('book',{...data,car:state.car,ids:state.ids,...quote(),date,start,version:state.shop.version})
    remember(t)
    state.contact=undefined
    location.replace('#done/'+t.token)
  } catch(e) {
    if(e.status===409) await refreshPicker()
    throw e
  }
}

const status=t=>t.status==='completed'?'Выполнена':t.status==='cancelled'?'Отменена':future(t)?'Подтверждена':'Время наступило'
const tag=t=>`<span class="tag ${t.status}">${status(t)}</span>`
async function mine(id) {
  state.keys=read('-keys',state.keys)
  const tickets=await api('mine',{keys:state.keys})
  if(id!==routeId) return
  const cards=list=>list.map(t=>`<a class="ticket panel" href="#booking/${t.token}">
    <div class="split"><h3>${cap(fullDay(t.date))} · ${clock(t.start)}</h3>${tag(t)}</div>
    <p>${esc(state.shop.name)} · ${bayName(t)} · ${vehicles[t.car]}</p>
    <p class="muted">${t.items.map(i=>esc(i.name)).join(', ')}</p>
    <div class="split"><strong>${money(t.price)}</strong><span class="accent row">Подробнее${icon('ChevronRight',18)}</span></div>
  </a>`).join('')
  const upcoming=tickets.filter(future),history=tickets.filter(t=>!future(t)).reverse()
  app.innerHTML=`<div class="narrow page">
    <div class="split"><h1>Мои записи</h1><a href="#book" class="btn primary">${icon('Plus',18)}Записаться</a></div>
    <p class="muted">Записи в ${esc(state.shop.name)}, сохранённые в этом браузере</p>
    <div class="stack">${!tickets.length?`<div class="panel">${empty('CalendarDays','Здесь пока нет записей','Оформите запись или откройте личную ссылку на этом устройстве.','<a class="btn primary" href="#book">Выбрать услуги</a>')}</div>`:cards(upcoming)}
    ${history.length?'<h2>История</h2>'+cards(history):''}</div></div>`
  checkReminders(tickets)
}
async function detail(key,done,id) {
  const [t]=await api('mine',{keys:[key]})
  if(id!==routeId) return
  if(!t) throw new Error('Запись не найдена. Проверьте личную ссылку')
  remember(t)
  current=t
  const active=future(t)
  app.innerHTML=`<div class="narrow record">
    ${stepLink('Мои записи','#mine')}
    <section class="panel">
      <div class="center">
        ${active?'<span class="success">'+icon('Check',32)+'</span>':''}
        <h1>${active ? (done?'Вы записаны!':'Запись подтверждена'):'Запись №'+t.id}</h1>
        <p class="muted">${esc(state.shop.name)} · ${active?'Запись №'+t.id:status(t)}</p>
      </div>
      ${appointmentInfo(t)}
      ${active?`<div class="stack">
        ${btn('calendar',icon('CalendarPlus',18)+'Добавить в календарь','primary')}
        <div class="hint reminder">${icon('Bell',19)}<div>Откройте скачанный файл в календаре для напоминания ${alarm(t).label}. При переносе или отмене обновите событие в календаре.</div></div>
        <div class="row even">${btn('move',icon('CalendarClock',18)+'Перенести')}${btn('cancel','Отменить','secondary red')}</div>
        ${btn('copy',icon('Link',17)+'Скопировать личную ссылку','plain accent',link(t))}
        <small class="center">По личной ссылке можно изменить или отменить запись. Храните её в секрете.</small>
      </div>`:'<a class="btn primary full" href="#book">Записаться снова</a>'}
    </section>
  </div>`
}
const updated=t=>{if(location.hash.startsWith('#done/')) location.replace('#booking/'+t.token); else return route(false)}
actions.move=()=>moveDialog(current,false,updated)
actions.cancel=()=>confirmDialog('Отменить запись?',`Мойка ${dateLabel(current.date)} в ${clock(current.start)} будет отменена. Это время смогут занять другие клиенты.`,'Отменить запись',async()=>{
  const t=await api('change',{action:'cancel',token:current.token})
  await updated(t)
  toast('Запись отменена')
})
function alarm(t){
  const remaining=(epoch(t.date,t.start,state.shop.offset)-now())/60000
  if(remaining>=60) return {trigger:'-PT1H',label:'за час до мойки'}
  if(remaining>=15) return {trigger:'-PT15M',label:'за 15 минут до мойки'}
  return {trigger:'PT0M',label:'в момент начала мойки'}
}
actions.calendar=()=>{
  const t=current, c=state.shop
  const stamp=ms=>new Date(ms).toISOString().replaceAll(/[-:]/g,'').split('.')[0]+'Z'
  const clean=s=>s.replaceAll('\\','\\\\').replaceAll('\n','\\n').replaceAll('\r','').replace(/[,;]/g,'\\$&')
  const start=epoch(t.date,t.start,c.offset)
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//WashTime//Appointments RU//RU','CALSCALE:GREGORIAN','BEGIN:VEVENT',
    'UID:'+slug+'-'+t.id+'@'+location.hostname,'DTSTAMP:'+stamp(now()),'DTSTART:'+stamp(start),'DTEND:'+stamp(start+t.minutes*60000),
    'SUMMARY:'+clean('Мойка · '+c.name),'LOCATION:'+clean(c.address),'DESCRIPTION:'+clean(t.items.map(i=>i.name).join(', ')+' · '+money(t.price)+' · '+printPhone(c.phone)),
    'BEGIN:VALARM','ACTION:DISPLAY','TRIGGER:'+alarm(t).trigger,'DESCRIPTION:Запись на мойку','END:VALARM','END:VEVENT','END:VCALENDAR']
  const url=URL.createObjectURL(new Blob([lines.join('\r\n')+'\r\n'],{type:'text/calendar;charset=utf-8'}))
  download(url,'WashTime-'+t.date+'.ics')
  setTimeout(()=>URL.revokeObjectURL(url),2000)
}
function checkReminders(tickets) {
  for(const t of tickets.filter(future)) {
    const remaining = epoch(t.date,t.start,state.shop.offset)-now()
    const seen='-reminder'+t.id
    if(remaining>0 && remaining<=3600000 && read(seen)!==t.date+t.start) {
      persist(seen,t.date+t.start)
      toast('Скоро мойка · '+state.shop.name+' в '+clock(t.start))
    }
  }
}
async function reminders() {
  if(!state.keys.length || document.hidden || !state.shop) return
  try {checkReminders(await api('mine',{keys:state.keys.slice(0,30)}))}catch{}
}
async function route(scroll=true) {
  const id=++routeId
  if(modal.open) modal.close()
  const [page,key]=location.hash.slice(1).split('/')
  header(page)
  if(scroll) scrollTo(0,0)
  document.body.classList.toggle('has-booking',!page || page==='book' || page==='time')
  try {
    if(page==='owner') {
      const {ownerPage}=await import('./owner.js')
      if(routeId===id) await ownerPage(key)
    } else if (page==='mine') await mine(id)
    else if (page==='booking' || page==='done') await detail(key,page==='done',id)
    else if (page==='time') await timePage()
    else {
      if(state.returning) {
        const {shop}=await api('info')
        if(id!==routeId) return
        setShop(shop)
      }
      book()
    }
    state.returning=true
  } catch(e) {
    if(routeId===id) app.innerHTML=`<div class="panel page">${empty('CircleAlert','Не удалось открыть страницу',esc(e.message),'<a class="btn secondary" href="#book">К записи</a>')}</div>`
  }
}
function setShop(shop) {
  state.shop=shop
  state.ids=state.ids.filter(id=>shop.services.some(s=>s.id===id))
  if (!state.ids.length) state.ids=[shop.services[0].id]
  applyTheme()
}
async function init() {
  const {shop,demo,now:serverTime}=await api('info')
  state.demo=demo
  state.skew=serverTime-Date.now()
  setShop(shop)
  addEventListener('hashchange',()=>route())
  await route()
  reminders()
  setInterval(reminders,60000)
  document.addEventListener('visibilitychange',reminders)
}
init().catch(e=>{app.innerHTML=`<div class="panel page">${empty('CircleAlert',esc(e.message),'Проверьте ссылку и подключение к серверу.','<a class="btn primary" href="/">На главную</a>')}</div>`})

