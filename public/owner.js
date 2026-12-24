import {accents,cart,clock,dateLabel,duration,horizon,icons,money,phoneNumber,printPhone,shift,totals,vehicles} from './common.js'
import {$,actions,api,app,applyTheme,appointmentInfo,bayName,baySelect,bookingNow,btn,cap,clockRange,confirmDialog,contacts,empty,esc,field,forms,future,getPicker,here,ibtn,icon,initPicker,modal,moveDialog,options,phoneField,pickerContainer,publicLink,refreshPicker,showModal as modalOrder,slug,state,toast} from './ui.js'

const tabs = {
  calendar:['CalendarDays','Календарь'],bays:['Warehouse','Боксы'],prices:['Tag','Прайс-лист'],
  clients:['Users','Клиенты'],stats:['ChartNoAxesCombined','Статистика'],settings:['Settings','Настройки']
}
let dash, tab, day, period=7, query='', cover, loadId=0
const workshop=()=>state.shop
const orders=()=>dash.orders
const order=id=>orders().find(t=>t.id===Number(id))
const heading=(title,extra='')=>`<div class="split subhead"><h2>${title}</h2>${extra}</div>`
const submit=(text='Сохранить')=>`<button type="submit" class="btn primary">${text}</button>`
const actionsRow=(text)=>`<div class="dialog-actions">${btn('close','Отмена')}${submit(text)}</div>`
const source=t=>t.source==='phone'?'Телефон':'Онлайн'
const status=t=>t.status==='completed'?'Выполнена':t.status==='cancelled'?'Отменена':future(t)?'Запланирована':'Ожидает закрытия'
const sum=(list,prop)=>list.reduce((v,o)=>v+o[prop],0)
const revenue=list=>sum(list.filter(t=>t.status==='completed'),'price')
const shopURL=slug=>'/w/'+slug+'#owner'
const newOrder=()=>btn('manual',icon('Plus',19)+'Добавить запись','primary')

export async function ownerPage(key) {
  tab=Object.hasOwn(tabs,key)?key:'calendar'
  day??=here().today
  const serial=++loadId
  try {
    const data=await api('dashboard')
    if(!location.hash.startsWith('#owner') || serial!==loadId) return
    dash=data
    state.shop=dash.shop
    state.skew=dash.now-Date.now()
    applyTheme()
    paint()
  } catch(e) {
    if(e.status!==401) throw e
    dash=null
    if(!location.hash.startsWith('#owner') || serial!==loadId) return
    app.innerHTML=`<form class="panel login stack" id="login"><span class="tile">${icon('Store',26)}</span>
      <h2>Кабинет владельца</h2><p class="muted">${esc(state.shop.name)}</p>
      ${field('Пароль','password','','type="password" required autocomplete="current-password"')}
      ${submit('Войти')}<p class="error" role="alert"></p></form>`
  }
}
// Keep a reception desk calendar up to date without disturbing edits or horizontal scrolling.
async function syncCalendar(){
  const visible=()=>!document.hidden && !modal.open && tab==='calendar' && $('.timeline') && location.hash.startsWith('#owner')
  if(!visible()) return
  const serial=loadId
  try {
    const data=await api('dashboard')
    if(serial!==loadId || !visible()) return
    const left=$('.timeline').scrollLeft
    dash=data
    state.shop=dash.shop
    state.skew=dash.now-Date.now()
    applyTheme()
    $('#work').innerHTML=calendar()
    $('.timeline').scrollLeft=left
  } catch(e) {
    if(e.status===401 && visible()) await ownerPage(tab)
  }
}
setInterval(syncCalendar,30000)
document.addEventListener('visibilitychange',syncCalendar)
forms.login=async data=>{await api('login',data);await ownerPage(tab)}
actions.logout=async()=>{await api('logout');dash=null;location.hash='book'}
actions.reload=async()=>{await ownerPage(tab);toast('Расписание обновлено')}
function paint() {
  const panel={calendar,bays,prices,clients,stats,settings}[tab]
  app.innerHTML=`<div class="admin page">
    <div class="split admin-heading"><div><h1>${esc(workshop().name)}</h1><p class="muted">Кабинет владельца</p></div>
      <div class="row">${ibtn('share','QrCode','Ссылка и QR-код','','secondary')}${newOrder()}${state.demo?'':ibtn('logout','LogOut','Выйти','','secondary')}</div>
    </div>
    <nav class="tabs" aria-label="Разделы кабинета">${Object.entries(tabs).map(([k,[ic,title]])=>`<a href="#owner/${k}" class="${k===tab?'active':''}">${icon(ic,19)}${title}</a>`).join('')}</nav>
    <div id="work">${panel()}</div>
    <p class="error" role="alert"></p>
  </div>`
  const active=$('.tabs .active')
  active.parentElement.scrollLeft=Math.max(0,active.offsetLeft-active.parentElement.offsetWidth/2+active.offsetWidth/2)
  if(tab==='calendar') scrollTimeline()
}
async function save(data) {
  await api('save',{version:workshop().version,...data})
  modal.close()
  await ownerPage(tab)
  toast('Изменения сохранены')
}
function orderRow(t,withDate=false) {
  return `<button class="order-row" data-do="order" data-value="${t.id}">
    <span><strong>${withDate?dateLabel(t.date):clockRange(t)}</strong><small>${withDate?clockRange(t):bayName(t)}</small></span>
    <span><strong>${esc(t.name)}</strong><small>${printPhone(t.phone)}</small></span>
    <span class="service-list"><strong>${vehicles[t.car]} · ${source(t)}</strong><small>${t.items.map(i=>esc(i.name)).join(', ')}</small></span>
    <span class="tag ${t.status}">${status(t)}</span>
    <strong>${money(t.price)}</strong>${icon('ChevronRight',18)}
  </button>`
}
function calendar(){
  const {today}=here()
  const monday=shift(day,-((new Date(day+'T00:00:00Z').getUTCDay()+6)%7))
  const list=orders().filter(t=>t.date===day).sort((a,b)=>a.start-b.start)
  const current=list.filter(t=>t.status!=='cancelled')
  const month=cap(dateLabel(day,{month:'long',year:'numeric'}).replace(' г.',''))
  return `<div class="stack panels">
    <div class="panel">
      <div class="split date-head">
        <div class="row"><h2>${month}</h2><label class="picker-button btn plain icon-btn">${icon('CalendarDays')}<input type="date" id="jump" min="2000-01-01" max="2099-12-31" aria-label="Перейти к дате" value="${day}"></label></div>
        <div class="row">${ibtn('reload','RefreshCw','Обновить расписание')}${btn('jump','Сегодня','secondary',today)}${ibtn('jump','ChevronLeft','Предыдущая неделя',shift(day,-7))}${ibtn('jump','ChevronRight','Следующая неделя',shift(day,7))}</div>
      </div>
      <div class="week">${Array.from({length:7},(_,i)=>{
        const d=shift(monday,i)
        const n=orders().filter(t=>t.date===d && t.status!=='cancelled').length
        return btn('jump',`<span>${cap(dateLabel(d,{weekday:'short'}))}</span><b>${Number(d.slice(-2))}</b>${n?'<i>'+n+'</i>':''}`,(d===day?'primary':'plain')+(d===today?' today':''),d)
      }).join('')}</div>
      ${timeline(current)}
    </div>
    <div class="panel">
      ${heading('Записи на '+dateLabel(day),'<span class="muted">'+current.length+' · '+money(sum(current,'price'))+'</span>')}
      ${list.length?list.map(t=>orderRow(t)).join(''):empty('CalendarPlus','На этот день записей нет',day<today?'Выберите другой день в календаре.':'Нажмите на свободное время в расписании, чтобы добавить заказ по телефону.')}
    </div>
  </div>`
}
function timeline(list){
  const c=workshop(),{today,minute}=here()
  const cutoff=bookingNow()
  const base=Math.floor(c.open/60)*60,end=Math.ceil(c.close/60)*60
  const count=(end-base)/60, pct=m=>((m-base)/(end-base)*100)+'%'
  const hours=Array.from({length:count},(_,i)=>base+i*60)
  return `<div class="timeline"><div class="tracks" style="--hours:${count}">
    <div class="track"><span>Боксы</span><div class="hours">${hours.map(m=>'<span>'+clock(m)+'</span>').join('')}</div></div>
    ${c.bays.map(b=>{
      const assigned=list.filter(t=>t.bay===b.id)
      return `<div class="track">
        <span class="bay-label"><i class="dot ${b.active?'on':''}"></i>${esc(b.name)}</span>
        <div class="segments">
          ${hours.flatMap(m=>[m,m+30]).map(m=>{
            const start=Math.max(m,c.open)
            const inactive=!b.active || day<cutoff.today || day>shift(cutoff.today,horizon) || day===cutoff.today && start<=cutoff.minute || start>=m+30 || start>=c.close
            return `<button type="button" class="free" aria-label="${esc(b.name)} в ${clock(start)}" data-do="manual" data-value="${b.id}-${start}" ${inactive?'disabled':''}>${icon('Plus',15)}</button>`
          }).join('')}
          ${assigned.map(t=>`<button class="block ${t.status}" title="${clockRange(t)} · ${esc(t.name)}" aria-label="${clockRange(t)} · ${esc(t.name)}" style="left:${pct(t.start)};width:${t.minutes/(end-base)*100}%" data-do="order" data-value="${t.id}">${t.name?esc(t.name[0]):''}</button>`).join('')}
          ${day===today && minute>=base && minute<end?`<i class="needle" style="left:${pct(minute)}"></i>`:''}
        </div></div>`
    }).join('')}
  </div></div>
  <div class="legend"><span><i></i>Свободно</span><span><i></i>Запись</span><span><i></i>Выполнено</span><span><i></i>Недоступно</span></div>`
}
function scrollTimeline() {
  const t=$('.timeline'),c=workshop()
  if(t && day===here().today) t.scrollLeft=(here().minute-c.open)/(c.close-c.open)*(t.scrollWidth-120)-t.clientWidth*.35
}
actions.jump=d=>{day=d;$('#work').innerHTML=calendar();scrollTimeline()}
document.addEventListener('change',e=>{
  if(e.target.id==='jump' && e.target.value && e.target.validity.valid) actions.jump(e.target.value)
  if(e.target.id==='shopSwitch' && e.target.value) location.assign(shopURL(e.target.value))
})
async function refreshOrders(t) {
  day=t.date
  if(tab==='calendar') await ownerPage(tab)
  else location.hash='owner/calendar'
}
actions.order=id=>{
  const t=order(id), booked=t.status==='booked'
  const html=`<div class="split"><span class="muted">${source(t)}</span><span class="tag ${t.status}">${status(t)}</span></div>
    ${appointmentInfo(t)}
    <div class="stack">
      ${booked && !future(t)?btn('complete',icon('Check',18)+'Завершить заказ','primary',t.id):''}
      ${booked?`<div class="row even">${btn('owner-move','Перенести','secondary',t.id)}${btn('owner-cancel','Отменить','secondary red',t.id)}</div>`:''}
      <a class="btn secondary" href="tel:${t.phone}">${icon('Phone',18)}Позвонить клиенту</a>
      ${btn('copy',icon('Link',18)+'Ссылка для клиента','plain accent',publicLink+'#booking/'+t.token)}
    </div>`
  modalOrder('Заказ №'+t.id,html)
}
actions['owner-move']=id=>moveDialog(order(id),true,refreshOrders)
actions['owner-cancel']=id=>confirmDialog('Отменить запись?',esc(order(id).name)+' · '+dateLabel(order(id).date)+' в '+clock(order(id).start),'Отменить запись',async()=>{
  await api('edit',{token:order(id).token,action:'cancel'})
  await ownerPage(tab)
  toast('Запись отменена')
})
actions.complete=async id=>{
  await api('edit',{action:'complete',token:order(id).token})
  modal.close()
  await ownerPage(tab)
  toast('Заказ завершён. Выручка учтена')
}

function manualCart(){
  const form=$('#manual')
  const ids=new FormData(form).getAll('service')
  const car=Number(form.elements.car.value)
  return {car,ids,...totals(cart(workshop().services,ids,car))}
}
function manualSummary() {
  const p=getPicker(), form=$('#manual')
  if(!form) return
  const {price,minutes}=manualCart()
  $('button[type=submit]',form).disabled=!minutes || p.start===null
  $('#manual-sum').textContent=money(price)+' · '+duration(minutes)+(p.start===null?'':' · '+clock(p.start))
}
function manual(value='',client={}) {
  const c=workshop(), [bay,start]=value?value.split('-').map(Number):[0,null]
  const car=client.car??0
  modalOrder('Запись по телефону',`<form id="manual">
    <div class="stack">
      ${contacts(client)}
      <div class="fields"><label class="field">Тип автомобиля<select name="car">${options(vehicles.map((v,i)=>[i,v]),car)}</select></label>${baySelect(bay)}</div>
      <div class="pick-services">${c.services.map((s,i)=>`<label class="split"><span class="row"><input type="checkbox" name="service" value="${s.id}" ${i===0?'checked':''}>${esc(s.name)}</span><strong data-price>${money(s.prices[car])}</strong></label>`).join('')}</div>
    </div>
    ${pickerContainer}
    <div class="split manual-foot"><strong id="manual-sum"></strong>${submit('Добавить запись')}</div>
  </form>`,true)
  const params=manualCart()
  const {today}=bookingNow()
  const date=tab==='calendar' && day>=today && day<=shift(today,horizon)?day:today
  initPicker({date,start,bay,params,update:manualSummary})
  $('#manual').addEventListener('change',e=>{
    if(!['service','car'].includes(e.target.name)) return
    const values=manualCart()
    document.querySelectorAll('[data-price]').forEach((el,i)=>el.textContent=money(c.services[i].prices[values.car]))
    getPicker().params=values
    refreshPicker()
  })
}
actions.manual=v=>manual(v)
forms.manual=async data=>{
  const {date,start,bay}=getPicker()
  if(start===null) throw new Error('Выберите время')
  try {
    const t=await api('add',{name:data.name,phone:data.phone,date,start,bay,...manualCart(),version:workshop().version})
    modal.close()
    await refreshOrders(t)
    toast('Запись добавлена')
  }catch(e){if(e.status===409) await refreshPicker();throw e}
}

function bays(){
  const {today,minute}=here()
  const c=workshop()
  return `<section class="panel">
    ${heading('Моечные боксы',c.bays.length<20?btn('bay-edit',icon('Plus',17)+'Добавить бокс','primary'):'')}
    <p class="muted">Отключённый бокс не принимает новые заказы. Действующие записи сохраняются.</p>
    <div class="box-grid">${c.bays.map(b=>{
      const list=orders().filter(t=>t.bay===b.id && t.date===today && t.status==='booked').reverse()
      const current=list.find(t=>t.start<=minute && t.start+t.minutes>minute)
      const next=list.find(t=>t.start>minute)
      const status=!b.active?'Отключён':current?'Занят до '+clock(current.start+current.minutes):(minute>=c.open&&minute<c.close?'Свободен':'Вне смены')
      return `<article class="box-card">
        <div class="split"><h3 class="row">${icon('Warehouse',22)}${esc(b.name)}</h3>${ibtn('bay-edit','PencilLine','Переименовать',b.id)}</div>
        <p class="row"><i class="dot ${b.active?(current?'busy':'on'):''}"></i>${status}</p>
        <small>${next?'Следующая запись в '+clock(next.start):'На сегодня больше нет записей'}</small>
        ${btn('bay-toggle',b.active?'Отключить бокс':'Включить бокс','secondary',b.id)}
      </article>`
    }).join('')}</div></section>`
}
actions['bay-toggle']=id=>{
  const b=workshop().bays[id-1]
  const update=()=>save({section:'bays',bays:workshop().bays.map(v=>v===b?{...v,active:!v.active}:v)})
  if(!b.active) return update()
  confirmDialog('Отключить бокс?',esc(b.name)+' перестанет принимать новые заказы. Действующие записи останутся в календаре.','Отключить',update)
}
actions['bay-edit']=id=>{
  const list=workshop().bays,b=list[id-1] || {id:list.length+1,active:true,name:'Бокс '+(list.length+1)}
  modalOrder(id?'Название бокса':'Новый бокс',`<form id="bay-form">${field('Название','name',b.name,'required maxlength="22"')}${actionsRow()}</form>`)
  forms['bay-form']=({name})=>{
    const bays=[...list]
    bays[b.id-1]={...b,name}
    return save({section:'bays',bays})
  }
}
function prices(){
  const list=workshop().services
  return `<div class="panel">
    ${heading('Прайс-лист',btn('price-edit',icon('Plus',17)+'Добавить услугу','primary'))}
    <p class="muted">Изменения применятся к новым записям. Цены указаны в рублях.</p>
    <div class="table-wrap price-table"><table><thead><tr><th>Услуга</th><th>Время</th>${vehicles.map(v=>'<th>'+v+'</th>').join('')}<th></th></tr></thead>
    <tbody>${list.map(i=>`<tr>
      <td><button class="row" data-do="price-edit" data-value="${i.id}"><span class="tile">${icon(i.icon,23)}</span><strong>${esc(i.name)}</strong></button></td>
      <td>${duration(i.minutes)}</td>${i.prices.map((p,n)=>'<td data-kind="'+vehicles[n]+'">'+money(p)+'</td>').join('')}
      <td><div class="row">${ibtn('price-edit','PencilLine','Изменить услугу',i.id)}${list.length>1?ibtn('price-delete','Trash2','Удалить услугу',i.id,'plain red'):''}</div></td>
    </tr>`).join('')}</tbody></table></div></div>`
}
actions['price-delete']=id=>confirmDialog('Удалить услугу?','Оформленные записи сохранятся.','Удалить',()=>save({section:'services',services:workshop().services.filter(s=>s.id!==id)}))
actions['price-edit']=id=>{
  const list=workshop().services
  const item=list.find(s=>s.id===id) || {name:'',description:'',minutes:30,icon:'Sparkles',prices:[0,0,0,0]}
  modalOrder(id?'Редактировать услугу':'Новая услуга',`<form id="price-form">
    <div class="stack">
      ${field('Название','name',item.name,'required maxlength="55"')}
      ${field('Описание','description',item.description,'maxlength="120"')}
      <label class="field">Длительность<select name="minutes">${options(Array.from({length:32},(_,i)=>[(i+1)*15,duration((i+1)*15)]),item.minutes)}</select></label>
      <div class="icon-grid">${icons.map(i=>`<label class="tile"><input aria-label="${i}" type="radio" name="icon" value="${i}" ${item.icon===i?'checked':''}>${icon(i,23)}</label>`).join('')}</div>
      <div class="fields">${vehicles.map((v,i)=>field(v+', ₽','price'+i,item.prices[i],'type="number" min="0" max="1000000" required')).join('')}</div>
    </div>${actionsRow()}</form>`)
  forms['price-form']=data=>{
    const value={id:id || 's'+Date.now(),name:data.name,description:data.description,minutes:Number(data.minutes),icon:data.icon,prices:vehicles.map((_,i)=>Number(data['price'+i]))}
    const services=id?list.map(s=>s.id===id?value:s):[...list,value]
    return save({section:'services',services})
  }
}

function clientRows(){
  const grouped=new Map()
  for(const t of orders()){
    if(!grouped.has(t.phone)) grouped.set(t.phone,[])
    grouped.get(t.phone).push(t)
  }
  const q=query.toLowerCase().trim(),digits=q.replace(/\D/g,'')
  const rows=[...grouped.values()].filter(list=>list.some(t=>t.name.toLowerCase().includes(q) || digits && t.phone.includes(digits)))
  if(!rows.length) return empty('Users',q?'Никого не нашли':'Пока нет клиентов',q?'Попробуйте другое имя или номер.':'Здесь появятся контакты и история заказов после первой записи.')
  return rows.map(list=>{
    const t=list[0], done=list.filter(t=>t.status==='completed')
    return `<button class="client-row" data-do="client" data-value="${t.id}">
      <span class="row"><i class="avatar">${esc(t.name[0].toUpperCase())}</i><span><strong>${esc(t.name)}</strong><small>${printPhone(t.phone)}</small></span></span>
      <span><small>Визитов</small><strong>${done.length}</strong></span>
      <span><small>Последний визит</small><strong>${done.length?dateLabel(done[0].date):'—'}</strong></span>
      <span><small>Выручка</small><strong>${money(revenue(list))}</strong></span>${icon('ChevronRight')}
    </button>`
  }).join('')
}
function clients() {
  return `<div class="panel">${heading('Клиенты',`<label class="search row">${icon('Search',19)}<input type="search" value="${esc(query)}" placeholder="Имя или телефон" id="search"></label>`)}
    <div id="client-rows">${clientRows()}</div></div>`
}
document.addEventListener('input',e=>{if(e.target.id==='search'){query=e.target.value;$('#client-rows').innerHTML=clientRows()}})
actions.client=id=>{
  const t=order(id),list=orders().filter(o=>o.phone===t.phone)
  modalOrder(esc(t.name),`<div class="split"><a class="accent" href="tel:${t.phone}">${printPhone(t.phone)}</a>${btn('repeat','Записать','primary',id)}</div>
    <hr><h3>История заказов</h3>${list.map(o=>orderRow(o,true)).join('')}`,true)
}
actions.repeat=id=>manual('',order(id))
const metric=(ic,name,value)=>`<div class="metric panel"><div class="row">${icon(ic,19)}${name}</div><b>${value}</b></div>`
function stats(){
  const c=workshop(),today=here().today
  const days=Array.from({length:period},(_,i)=>shift(today,i-period+1))
  const list=orders().filter(t=>t.date>=days[0] && t.date<=today && t.status!=='cancelled')
  const done=list.filter(t=>t.status==='completed')
  const capacity=(c.close-c.open)*c.bays.filter(b=>b.active).length
  const load=(list,n=1)=>capacity?Math.min(100,Math.round(sum(list,'minutes')/(capacity*n)*100))+'%':'—'
  const chart=days.map(d=>{
    const range=list.filter(t=>t.date===d)
    return {d,total:revenue(range),busy:load(range),n:range.length}
  })
  const max=Math.max(1,...chart.map(v=>v.total))
  return `<div class="stack panels">
    ${heading('Статистика',`<div class="row filter">${[1,7,30].map(n=>btn('period',n===1?'Сегодня':n+' дней',period===n?'primary':'secondary',n)).join('')}</div>`)}
    <div class="metrics">
      ${metric('Wallet','Выручка',money(revenue(done)))}
      ${metric('CalendarCheck','Выполнено',done.length)}
      ${metric('ReceiptText','Средний чек',money(done.length?Math.round(revenue(done)/done.length):0))}
      ${metric('Gauge','Загрузка',load(list,period))}
    </div>
    <div class="panel">
      ${heading('Выручка по дням','<span class="muted">'+dateLabel(days[0])+(period>1?' – '+dateLabel(today):'')+'</span>')}
      <div class="chart">${chart.map(({d,total,busy,n})=>`<button class="bar" title="${dateLabel(d)} · ${money(total)} · загрузка ${busy} · записей ${n}" data-do="day-report" data-value="${d}">
        ${period<=7?'<b>'+money(total)+'</b>':''}<i style="height:${total/max*155+3}px"></i><small>${Number(d.slice(-2))}</small>
      </button>`).join('')}</div>
      <p class="muted">Выручка учитывает только выполненные заказы. Загрузка показывает долю забронированных минут по текущему графику и числу активных боксов, включая записи до конца сегодняшнего дня.</p>
    </div>
    <div class="panel">${heading('Услуги')}
    ${done.length?'<div class="table-wrap"><table><thead><tr><th>Название</th><th>Количество</th><th>Выручка</th></tr></thead><tbody>'+
      Object.entries(Object.groupBy(done.flatMap(t=>t.items),i=>i.name)).map(([title,items])=>'<tr><td>'+esc(title)+'</td><td>'+items.length+'</td><td>'+money(sum(items,'price'))+'</td></tr>').join('')+
      '</tbody></table></div>':'<p class="muted">За выбранный период ещё нет выполненных заказов.</p>'}</div>
  </div>`
}
actions.period=n=>{period=Number(n);$('#work').innerHTML=stats()}
actions['day-report']=d=>{day=d;location.hash='owner/calendar'}
function settings(){
  const c=workshop()
  const hours=Array.from({length:97},(_,i)=>[i*15,clock(i*15)])
  cover=undefined
  return `<div class="settings-grid">
    <form class="panel stack" id="settings">
      <h2>Оформление и контакты</h2>
      <div class="cover" id="preview"><img src="${c.cover || '/assets/wash.webp'}" alt="Обложка"></div>
      <div class="row"><label class="btn secondary upload">${icon('Download',16)}Загрузить фото<input type="file" id="upload" accept="image/jpeg,image/png,image/webp"></label>${btn('reset-photo','Сбросить','plain')}</div>
      <div class="field">Основной цвет<div class="row palette">${accents.map((a,i)=>`<label style="background:${a}"><input type="radio" name="accent" value="${a}" aria-label="Цвет ${i+1}" ${c.accent===a?'checked':''}>${icon('Check',18)}</label>`).join('')}</div></div>
      ${field('Название автомойки','name',c.name,'required maxlength="40"')}
      ${field('Адрес','address',c.address,'required maxlength="110"')}
      <div class="fields">
        ${phoneField(c.phone)}
        <label class="field">Часовой пояс<select name="offset">${options(Array.from({length:11},(_,i)=>[i+2,'UTC+'+(i+2)]),c.offset)}</select></label>
        <label class="field">Открытие каждый день<select name="open">${options(hours.slice(0,-1),c.open)}</select></label>
        <label class="field">Закрытие<select name="close">${options(hours.slice(1),c.close)}</select></label>
      </div>
      <hr><h3 class="row">${icon('Send')}Уведомления в Telegram</h3>
      <p class="muted">${dash.bot?'Токен подключён. Укажите ID чата, сохраните настройки и отправьте тестовое сообщение.':'Укажите токен бота в переменной WASH_TELEGRAM_TOKEN на сервере и перезапустите приложение. Здесь понадобится только ID чата.'}</p>
      ${field('ID чата','chat',dash.chat,'placeholder="Например, -100123456789" inputmode="text"')}
      <small>При подключении в этот чат будут отправляться данные заказа, имя и телефон клиента. Оставьте поле пустым, чтобы отключить уведомления.</small>
      ${dash.bot && dash.chat?btn('test-bot','Проверить отправку'):''}
      <p class="error" role="alert"></p>
      ${submit('Сохранить настройки')}
    </form>
    <div class="stack panels"><div class="panel stack"><h2>Ссылка для записи</h2>
      <p class="muted break">${esc(publicLink)}</p>
      ${btn('copy',icon('Copy',18)+'Скопировать ссылку','primary',publicLink)}
      ${btn('share',icon('QrCode',18)+'Показать QR-код')}
      <small>Добавьте ссылку в Яндекс Карты, 2ГИС и соцсети. QR-код можно распечатать для клиентов.</small>
    </div>
    ${dash.shops?`<div class="panel stack"><h2>Мои автомойки</h2>
      <label class="field">Выбрать мойку<select id="shopSwitch">${options(dash.shops.map(s=>[s.slug,s.name]),slug)}</select></label>
      ${btn('new-shop',icon('Plus',17)+'Добавить мойку')}
      <small>Локальный режим. Перед публикацией задайте пароль владельца для каждой мойки.</small></div>`:''}</div>
  </div>`
}
actions['reset-photo']=()=>{cover='';$('#preview img').src='/assets/wash.webp';$('#upload').value=''}
document.addEventListener('change',async e=>{
  if(e.target.id!=='upload') return
  const file=e.target.files[0]
  if(!file) return
  const button=$('#settings button[type=submit]')
  button.disabled=true
  try {
    if(!['image/jpeg','image/webp','image/png'].includes(file.type) || file.size>12000000) throw new Error()
    const img=await createImageBitmap(file)
    const canvas=document.createElement('canvas'), scale=Math.min(1,2100/img.width,1450/img.height)
    canvas.width=img.width*scale
    canvas.height=img.height*scale
    canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height)
    img.close()
    const url=canvas.toDataURL('image/jpeg',.84)
    if(url.length>=1900000) throw new Error()
    $('#preview img').src=url
    cover=url.split(',')[1]
  } catch {toast('Выберите фото JPG, PNG или WebP меньшего размера')}
  finally {button.disabled=false}
})
forms.settings=async data=>{
  if(!phoneNumber(data.phone)) throw new Error('Проверьте телефон')
  await save({section:'shop',...data,open:Number(data.open),close:Number(data.close),offset:Number(data.offset),chat:data.chat.trim(),image:cover})
}
actions['test-bot']=()=>confirmDialog('Проверить отправку?','Тестовое сообщение будет отправлено в сохранённый чат '+esc(dash.chat)+'.','Отправить',async()=>{
  await api('test-bot')
  toast('Сообщение отправлено')
},false)
actions['new-shop']=()=>modalOrder('Новая автомойка',`<form id="new-shop">
  <div class="stack">${field('Название','name','','required maxlength="40"')}
    ${field('Адрес ссылки после /w/','slug','','required pattern="[a-z0-9\\-]{2,48}" maxlength="48" placeholder="north-wash"')}
    <small>Используйте строчные латинские буквы, цифры и дефисы. У новой мойки будут свои цены, календарь и оформление.</small>
  </div>${actionsRow('Создать')}</form>`)
forms['new-shop']=async data=>{await api('new-shop',data);location.assign('/w/'+data.slug+'#owner/settings')}


