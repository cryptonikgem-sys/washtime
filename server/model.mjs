import { DatabaseSync } from 'node:sqlite'
import { randomBytes } from 'node:crypto'
import { accents, bookingTime, cart, horizon, icons, localTime, phoneNumber, shift, step, totals, validDate, vehicles } from '../public/common.js'

export class Problem extends Error {
  constructor(message, status = 400) {
    super(message)
    this.status = status
  }
}
export function check(value, message, status) {
  if (!value) throw new Problem(message, status)
}
export const token = () => randomBytes(24).toString('base64url')
const label = (v, max, min = 1) => typeof v === 'string' && v.trim().length >= min && v.trim().length <= max
const int = (v, min, max) => Number.isInteger(v) && v >= min && v <= max
const idOk = s => typeof s === 'string' && /^[a-z0-9-]{1,48}$/.test(s)
const onGrid = m => int(m, 0, 1440) && m % step === 0

function defaults(name) {
  return {
    name: name || 'AquaDrive', address: 'Москва, ул. Автозаводская, 23', phone: '+74951234567',
    open: 480, close: 1320, offset: 3, accent: accents[0], version: 1, cover: '',
    bays: [{id:1, name:'Бокс 1', active:true}, {id:2, name:'Бокс 2', active:true}],
    services: [
      {id:'body', icon:'wash', name:'Мойка кузова', description:'Бесконтактная мойка, коврики и сушка', prices:[900,1100,1300,1500], minutes:30},
      {id:'inside', icon:'vacuum', name:'Уборка салона', description:'Пылесос, влажная уборка и очистка стёкол', prices:[700,900,1100,1200], minutes:30},
      {id:'wax', icon:'Sparkles', name:'Покрытие воском', description:'Блеск и защита лакокрасочного покрытия', prices:[400,500,600,700], minutes:15},
      {id:'tires', icon:'wheel', name:'Чернение шин', description:'Обработка четырёх колёс защитным составом', prices:[300,350,400,400], minutes:15},
      {id:'rain', icon:'ShieldCheck', name:'Антидождь', description:'Водоотталкивающее покрытие лобового стекла', prices:[600,700,800,900], minutes:15}
    ]
  }
}

function validateServices(services) {
  check(Array.isArray(services) && int(services.length,1,50), 'В прайсе должно быть от 1 до 50 услуг')
  check(new Set(services.map(i => i?.id)).size === services.length, 'Услуга уже есть в списке')
  return services.map(s => {
    check(s && idOk(s.id) && icons.includes(s.icon) && label(s.name,55) && label(s.description,120,0), 'Проверьте название и описание услуги')
    check(onGrid(s.minutes) && int(s.minutes,15,480), 'Укажите длительность от 15 минут до 8 часов')
    check(Array.isArray(s.prices) && s.prices.length === vehicles.length && s.prices.every(p => int(p,0,1000000)), 'Проверьте цены для всех автомобилей')
    return {id:s.id, name:s.name.trim(), description:s.description.trim(), icon:s.icon, minutes:s.minutes, prices:s.prices}
  })
}
function activeDay(shop, date, demo) {
  const {today, minute} = bookingTime(shop.offset, demo)
  check(validDate(date) && date >= today && date <= shift(today, horizon), 'Выберите дату в следующие 30 дней')
  return today === date ? minute + 1 : 0
}

export function createStore(file, isDemo = () => false) {
  const db = new DatabaseSync(file)
  db.exec(`
    PRAGMA foreign_keys=ON;
    PRAGMA busy_timeout=5000;
    PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS shops (
      slug TEXT PRIMARY KEY, config TEXT NOT NULL, image BLOB, telegram TEXT DEFAULT ''
    );
    CREATE TABLE IF NOT EXISTS tickets (
      id INTEGER PRIMARY KEY, slug TEXT NOT NULL REFERENCES shops(slug), token TEXT UNIQUE NOT NULL,
      date TEXT NOT NULL, start INTEGER NOT NULL, minutes INTEGER NOT NULL, bay INTEGER NOT NULL,
      status TEXT NOT NULL, source TEXT NOT NULL, name TEXT NOT NULL, phone TEXT NOT NULL,
      car INTEGER NOT NULL, items TEXT NOT NULL, price INTEGER NOT NULL, created INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS agenda ON tickets(slug,date,bay,start);
  `)
  const run = (sql, ...args) => db.prepare(sql).run(...args)
  const get = (sql, ...args) => db.prepare(sql).get(...args)
  const all = (sql, ...args) => db.prepare(sql).all(...args)
  function transaction(fn) {
    db.exec('BEGIN IMMEDIATE')
    try {
      const result = fn()
      db.exec('COMMIT')
      return result
    } catch (e) {
      db.exec('ROLLBACK')
      throw e
    }
  }
  function create(slug, name) {
    check(idOk(slug) && slug.length >= 2 && label(name,40), 'Проверьте название и адрес ссылки')
    check(!get('SELECT slug FROM shops WHERE slug=?', slug), 'Ссылка уже занята',409)
    run('INSERT INTO shops(slug,config) VALUES(?,?)', slug, JSON.stringify(defaults(name.trim())))
  }
  if (!get("SELECT slug FROM shops WHERE slug='aquadrive'")) create('aquadrive','AquaDrive')
  function config(slug) {
    const row = get('SELECT config FROM shops WHERE slug=?',slug)
    check(row, 'Автомойка не найдена',404)
    return JSON.parse(row.config)
  }
  const telegram = slug => get('SELECT telegram FROM shops WHERE slug=?',slug).telegram
  function save(slug, body) {
    return transaction(() => {
      const c = config(slug)
      check(body.version === c.version,'Настройки изменились. Обновите страницу',409)
      if (body.section === 'services') c.services = validateServices(body.services)
      else if (body.section === 'bays') {
        const {bays} = body
        check(Array.isArray(bays) && int(bays.length,1,20) && bays.every((b,i) => b && b.id === i+1 && label(b.name,22) && typeof b.active === 'boolean'), 'Проверьте список боксов')
        check(bays.length >= c.bays.length, 'Бокс можно временно отключить')
        check(new Set(bays.map(b => b.name.trim())).size === bays.length, 'Названия боксов совпадают')
        c.bays = bays.map(b => ({id:b.id, name:b.name.trim(), active:b.active}))
      } else if (body.section === 'shop') {
        const {name,address,phone,open,close,offset,accent,image,chat} = body
        check(label(name,40) && label(address,110) && phoneNumber(phone), 'Укажите название, адрес и телефон')
        check(onGrid(open) && onGrid(close) && close>open && int(offset,2,12), 'Проверьте часы работы и часовой пояс')
        check(accents.includes(accent), 'Выберите основной цвет')
        check(typeof chat === 'string' && (!chat || /^-?\d{1,20}$/.test(chat)), 'Проверьте ID чата')
        if (open !== c.open || close !== c.close || offset !== c.offset) {
          const {today,minute} = localTime(c.offset)
          const conflict = get(`SELECT id FROM tickets WHERE slug=? AND status='booked'
            AND (date>? OR (date=? AND start+minutes>?)) AND (start<? OR start+minutes>? OR ?<>?) LIMIT 1`,
            slug,today,today,minute,open,close,c.offset,offset)
          check(!conflict, 'Сначала перенесите записи вне нового графика. Смена часового пояса возможна без будущих записей',409)
        }
        if (image !== undefined) {
          check(image === '' || (typeof image === 'string' && image.startsWith('/9j/') && image.length < 1900000),'Загрузите изображение меньшего размера')
          run('UPDATE shops SET image=? WHERE slug=?', image ? Buffer.from(image,'base64') : null,slug)
          c.cover = image ? '/cover/'+slug+'.jpg?v='+(c.version+1) : ''
        }
        run('UPDATE shops SET telegram=? WHERE slug=?',chat,slug)
        Object.assign(c,{name:name.trim(),address:address.trim(),phone:phoneNumber(phone),open,close,offset,accent})
      } else throw new Problem('Выберите раздел')
      c.version++
      run('UPDATE shops SET config=? WHERE slug=?',JSON.stringify(c),slug)
      return c
    })
  }
  const unpack = t => t && {...t,items:JSON.parse(t.items)}
  function ticket(slug, key) {
    check(typeof key === 'string' && key.length === 32, 'Запись не найдена',404)
    const result = unpack(get('SELECT * FROM tickets WHERE slug=? AND token=?',slug,key))
    check(result,'Запись не найдена',404)
    return result
  }
  function mine(slug, keys) {
    check(Array.isArray(keys) && keys.length <= 100 && keys.every(k=>typeof k === 'string' && k.length===32), 'Проверьте ссылки на записи')
    if (!keys.length) return []
    return all('SELECT * FROM tickets WHERE slug=? AND token IN ('+keys.map(()=>'?').join(',')+') ORDER BY date,start', slug,...keys).map(unpack)
  }
  function quote(c,body) {
    check(int(body.car,0,vehicles.length-1) && Array.isArray(body.ids) && body.ids.length, 'Выберите автомобиль и услуги')
    const items = cart(c.services,body.ids,body.car)
    check(items.length === body.ids.length,'Прайс изменился. Обновите страницу',409)
    return {...totals(items),items}
  }
  function available(slug, c, date, minutes, exclude = 0, bay = 0) {
    const earliest = Math.max(c.open, activeDay(c,date,isDemo(slug)))
    const busy = all("SELECT start,minutes,bay FROM tickets WHERE slug=? AND date=? AND status<>'cancelled' AND id<>?", slug,date,exclude)
    const bays = c.bays.filter(b => b.active && (!bay || bay === b.id))
    const slots = []
    for (let t = Math.ceil(earliest/step)*step; t + minutes <= c.close; t+=step) {
      const free = bays.filter(b=>!busy.some(o=>o.bay===b.id && o.start<t+minutes && o.start+o.minutes>t))
      if (free.length) slots.push({start:t, bay:free[0].id})
    }
    return slots
  }
  function slots(slug, body, owner) {
    const c = config(slug)
    const old = body.token ? ticket(slug,body.token) : undefined
    const minutes = old?.minutes ?? quote(c,body).minutes
    return available(slug,c,body.date,minutes,old?.id,owner ? body.bay : 0).map(t=>t.start)
  }
  function order(slug, body, owner = false) {
    // Read the current price and hold a write lock through the final capacity check.
    return transaction(() => {
      const c = config(slug)
      const {price,minutes,items} = quote(c,body)
      check(body.price===price && body.minutes===minutes && c.version===body.version, 'Прайс или расписание изменились. Обновите страницу',409)
      const {date,start,car,name,phone} = body
      check(label(name,60,2) && phoneNumber(phone),'Укажите имя и телефон в формате +7 (999)123-45-67')
      const free = available(slug,c,date,minutes,0,owner?body.bay:0).find(s=>s.start===start)
      check(free,'Время уже занято. Выберите другое',409)
      const key = token()
      run(`INSERT INTO tickets (slug,token,date,start,minutes,bay,status,source,name,phone,car,items,price,created)
        VALUES(?,?,?,?,?,?,'booked',?,?,?,?,?,?,?)`,
        slug,key,date,start,minutes,free.bay,owner?'phone':'online',name.trim(),phoneNumber(phone),car,JSON.stringify(items),price,Date.now())
      return ticket(slug,key)
    })
  }
  function change(slug,body,owner = false) {
    return transaction(() => {
      const c = config(slug)
      const t = ticket(slug,body.token)
      const {today,minute} = localTime(c.offset)
      const future = t.date>today || (t.date===today && t.start>minute)
      check(t.status==='booked','Запись уже закрыта',409)
      check(owner || future,'Время записи уже наступило. Позвоните на мойку',409)
      if (body.action === 'move') {
        const free = available(slug,c,body.date,t.minutes,t.id,owner?body.bay:0).find(s=>s.start===body.start)
        check(free,'Время уже занято. Выберите другое',409)
        run('UPDATE tickets SET date=?,start=?,bay=? WHERE id=?',body.date,body.start,free.bay,t.id)
      } else {
        check(body.action === 'cancel' || (owner && body.action === 'complete'), 'Действие недоступно')
        if (body.action === 'complete') check(!future,'Заказ ещё не начался')
        run('UPDATE tickets SET status=? WHERE id=?',body.action==='cancel'?'cancelled':'completed',t.id)
      }
      return ticket(slug,body.token)
    })
  }
  return {create,config,order,change,mine,slots,save,telegram,
    cover: slug => get('SELECT image FROM shops WHERE slug=?',slug)?.image,
    shops: () => all('SELECT slug,config FROM shops ORDER BY slug').map(s=>({slug:s.slug,name:JSON.parse(s.config).name})),
    orders: slug => all('SELECT * FROM tickets WHERE slug=? ORDER BY date DESC,start DESC',slug).map(unpack),
    close: () => db.close()
  }
}

