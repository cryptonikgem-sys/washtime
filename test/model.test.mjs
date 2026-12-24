import test from 'node:test'
import assert from 'node:assert/strict'
import { createStore } from '../server/model.mjs'
import { localTime, shift, epoch, cart, totals, phoneNumber, printPhone } from '../public/common.js'

const slug = 'aquadrive'
const stamp = Date.parse('2026-12-31T06:08:00Z')
function setup(t) {
  t.mock.timers.enable({apis:['Date'],now:stamp})
  const store=createStore(':memory:')
  t.after(()=>store.close())
  const shop=store.config(slug)
  const data={date:'2027-01-01',start:600,name:'Клиент',phone:'80005553535',version:shop.version,car:0,ids:['body'],minutes:30,price:900}
  const book=(values={})=>store.order(slug,{...data,...values})
  const times=(values={})=>store.slots(slug,{...data,...values})
  const save=(section,values)=>store.save(slug,{version:store.config(slug).version,section,...values})
  return {store,shop,data,book,times,save}
}
test('Переход года и время мойки не зависят от часового пояса компьютера',()=>{
  assert.equal(shift('2026-12-31',1),'2027-01-01')
  assert.deepEqual(localTime(3,stamp),{today:'2026-12-31',minute:548})
  assert.equal(epoch('2026-12-31',548,3),stamp)
  assert.deepEqual(localTime(12,Date.parse('2026-12-31T16:00:00Z')),{today:'2027-01-01',minute:240})
})
test('Начало на сетке в 15 минут, конец до закрытия, только следующие 30 дней',t=>{
  const {times,book}=setup(t)
  assert.equal(times({date:'2026-12-31'})[0],555)
  assert.equal(times().at(-1),1290)
  assert.equal(times({ids:['body','inside','wax']}).at(-1),1245)
  for(const start of [370,470,481,1305,1320]) assert.throws(()=>book({start}),/Время/)
  for(const date of ['2026-12-30','2026-12-32','2027-01-31','2027-02-29','x']) assert.throws(()=>book({date}),/дату/)
})
test('Начавшийся интервал исчезает из расписания и недоступен для записи и переноса',t=>{
  const {store,times,book}=setup(t)
  const date='2026-12-31'
  const {token}=book()
  assert.equal(times({date})[0],555)
  t.mock.timers.tick(7*60000)
  assert.equal(times({date})[0],570)
  assert.throws(()=>book({date,start:555}),/Время/)
  assert.throws(()=>store.change(slug,{action:'move',token,date,start:555}),/Время/)
  assert.equal(times()[0],480)
  t.mock.timers.tick((21*60+30-555)*60000)
  assert.deepEqual(times({date}),[])
})
test('Деморежим учитывает часы компьютера, рабочая мойка сохраняет свой часовой пояс',t=>{
  t.mock.timers.enable({apis:['Date'],now:stamp})
  t.mock.method(Date.prototype,'getTimezoneOffset',()=>-300)
  const store=createStore(':memory:',s=>s===slug)
  t.after(()=>store.close())
  store.create('moscow','Москва')
  const params={date:'2026-12-31',car:0,ids:['body']}
  assert.equal(store.slots(slug,params)[0],675)
  assert.equal(store.slots('moscow',params)[0],555)
  assert.equal(store.slots(slug,{...params,date:'2027-01-01'})[0],480)
})
test('Маска телефона работает при частичном вводе и вставке с 8 или +7',()=>{
  assert.equal(printPhone(),'+7')
  assert.equal(printPhone('+79'),'+7 (9')
  assert.equal(printPhone('+7912'),'+7 (912)')
  assert.equal(printPhone('+79123456'),'+7 (912)345-6')
  assert.equal(phoneNumber('+7 (912)345-67-8'),'')
  for (const raw of ['9123456789','89123456789','+79123456789','+7 (912) 345-67-89']){
    assert.equal(printPhone(raw),'+7 (912)345-67-89')
    assert.equal(phoneNumber(printPhone(raw)),'+79123456789')
  }
})
test('Длительность и стоимость определяются услугами и типом автомобиля',t=>{
  const {book,shop}=setup(t)
  const ids=['wax','body','inside']
  const values=totals(cart(shop.services,ids,3))
  assert.deepEqual(values,{price:3400,minutes:75})
  const saved=book({...values,ids,car:3})
  assert.equal(saved.price,3400)
  assert.equal(saved.phone,'+70005553535')
  assert.equal(saved.items.length,3)
  for(const patch of [{car:-1},{car:4},{ids:[]},{ids:['body','body']},{price:1},{minutes:15},{ids:['other']},{phone:'123'}]){
    assert.throws(()=>book(patch))
  }
})
test('Коллизии интервалов, точная граница и повторное открытие места после отмены',t=>{
  const {store,times,book}=setup(t)
  const a=book(), b=book({start:615})
  assert.equal(a.bay,1)
  assert.equal(b.bay,2)
  assert.throws(()=>book({start:600}),/занято/)
  assert(!times().includes(615))
  assert(times().includes(630))
  assert.equal(book({start:630}).bay,1)
  store.change(slug,{action:'cancel',token:a.token})
  assert(times().includes(600))
  assert.throws(()=>store.change(slug,{action:'cancel',token:a.token}),/закрыта/)
})
test('Перенос проходит атомарно, собственный интервал можно перекрыть',t=>{
  const {store,book,data}=setup(t)
  const t1=book(), t2=book()
  book({start:660})
  book({start:660})
  const move=start=>store.change(slug,{token:t1.token,action:'move',date:data.date,start})
  assert.throws(()=>move(660),/занято/)
  assert.equal(store.mine(slug,[t1.token])[0].start,600)
  assert.equal(move(615).start,615)
  assert.equal(store.mine(slug,[t2.token])[0].start,600)
})
test('Отключение бокса не удаляет его записи. Телефонный заказ учитывает выбранный бокс',t=>{
  const {shop,data,store,save,book}=setup(t)
  const t1=store.order(slug,{...data,bay:2},true)
  assert.equal(t1.bay,2)
  assert.equal(t1.source,'phone')
  shop.bays[1].active=false
  const {version}=save('bays',{bays:shop.bays})
  assert.throws(()=>store.order(slug,{...data,bay:2,start:900,version},true),/занято/)
  assert.equal(book({version}).bay,1)
  assert.equal(store.orders(slug).length,2)
  shop.bays[0].active=false
  save('bays',{bays:shop.bays})
  assert.equal(store.slots(slug,data).length,0)
})
test('Изменения прайса не пересчитывают старые заказы и не принимают устаревшие формы',t=>{
  const {store,shop,book,save}=setup(t)
  const old=book()
  shop.services[0].prices[0]=1700
  save('services',{services:shop.services})
  assert.throws(()=>book(),/Прайс/)
  assert.equal(book({price:1700,version:2}).price,1700)
  assert.equal(store.mine(slug,[old.token])[0].price,900)
  assert.throws(()=>store.save(slug,{...shop,section:'bays'}),/изменились/)
  assert.throws(()=>save('shop',{...store.config(slug),chat:'',open:675}),/перенесите/)
})
test('Завершить можно только начавшийся заказ из кабинета',t=>{
  const {store,book}=setup(t)
  const {token}=book({date:'2026-12-31',start:555})
  assert.throws(()=>store.change(slug,{token,action:'complete'},true),/не начался/)
  assert.throws(()=>store.change(slug,{token,action:'complete'}),/недоступно/)
  t.mock.timers.tick(8*60000)
  assert.throws(()=>store.change(slug,{token,action:'cancel'}),/наступило/)
  assert.equal(store.change(slug,{token,action:'complete'},true).status,'completed')
})
test('У разных моек отдельные данные и права на запись',t=>{
  const {store,book}=setup(t)
  const {token}=book()
  store.create('test','Автомойка №2')
  assert.equal(store.config('test').name,'Автомойка №2')
  assert.deepEqual(store.orders('test'),[])
  assert.deepEqual(store.mine('test',[token]),[])
  assert.throws(()=>store.change('test',{token,action:'cancel'}),/не найдена/)
  assert.equal(store.orders(slug)[0].status,'booked')
})

