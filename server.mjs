import http from 'node:http'
import { readFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { extname } from 'node:path'
import { timingSafeEqual } from 'node:crypto'
import { check, createStore, Problem, token } from './server/model.mjs'
import { clock, dateLabel, money, printPhone, vehicles } from './public/common.js'

const host = process.env.HOST || '127.0.0.1'
const port = Number(process.env.PORT || 4173)
const isLocal = ['127.0.0.1','localhost','::1'].includes(host)
const dir = process.env.WASH_DATA || fileURLToPath(new URL('./data/', import.meta.url))
mkdirSync(dir, {recursive:true})
const sessions = new Map()
const limits = new Map()
const password = slug => process.env['WASH_OWNER_'+slug.toUpperCase().replaceAll('-','_')] || process.env.WASH_OWNER_PASSWORD
const store = createStore(dir+'/wash.sqlite',slug=>isLocal && !password(slug))
const telegramToken = slug => process.env['WASH_TELEGRAM_'+slug.toUpperCase().replaceAll('-','_')] || process.env.WASH_TELEGRAM_TOKEN
const localRequest = req => isLocal && /^(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/i.test(req.headers.host)
const demo = (req,slug) => localRequest(req) && !password(slug)
const cookie = (req,slug) => (req.headers.cookie || '').split('; ').find(s=>s.startsWith('wash_'+slug+'='))?.split('=')[1]
function owner(req, slug) {
  const s = sessions.get(cookie(req,slug))
  return demo(req,slug) || (s?.slug === slug && s.until > Date.now())
}
function limit(key, max, seconds) {
  const entry = limits.get(key)
  if (!entry || entry.until < Date.now()) limits.set(key,{n:1,until:Date.now()+seconds*1000})
  else check(++entry.n <= max,'Слишком много попыток. Попробуйте позже',429)
}
setInterval(() => {
  for (const map of [sessions,limits]) for(const [k,v] of map) if (v.until < Date.now()) map.delete(k)
},600000).unref()

async function telegram(slug, text) {
  const key = telegramToken(slug), chat = store.telegram(slug)
  check(key && chat, 'Нужны токен бота на сервере и ID чата')
  const response = await fetch('https://api.telegram.org/bot'+key+'/sendMessage',{
    method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({chat_id:chat, text}), signal:AbortSignal.timeout(7000)
  })
  check(response.ok && (await response.json()).ok,'Telegram не принял сообщение. Проверьте токен и ID чата',502)
}
function notify(slug, t, action) {
  if (!telegramToken(slug) || !store.telegram(slug)) return
  const heading = {move:'Запись перенесена',cancel:'Запись отменена',complete:'Заказ выполнен'}[action] || 'Новая запись'
  const shop = store.config(slug)
  const message = [
    shop.name+' · '+heading+' №'+t.id, dateLabel(t.date)+' в '+clock(t.start)+' · '+shop.bays[t.bay-1].name,
    vehicles[t.car]+' · '+t.items.map(i=>i.name).join(', '), money(t.price),
    t.name+' · '+printPhone(t.phone)
  ].join('\n')
  telegram(slug,message).catch(()=>console.error('Не доставлено уведомление Telegram для',slug,t.id))
}
async function request(req,res,slug,action) {
  const origin = req.headers.origin
  check(!origin || (origin!=='null' && new URL(origin).host === req.headers.host), 'Недопустимый источник запроса',403)
  check(req.headers['content-type']?.split(';')[0] === 'application/json', 'Ожидается JSON',415)
  const parts=[]
  let bytes=0
  for await (const chunk of req) {
    bytes += chunk.length
    check(bytes <= (action==='save'?2000000:32000),'Слишком большой запрос',413)
    parts.push(chunk)
  }
  let body
  try { body = JSON.parse(Buffer.concat(parts)) } catch { throw new Problem('Неверный формат данных') }
  check(body && typeof body === 'object','Нет данных')
  const shop = store.config(slug)
  const ip = req.socket.remoteAddress
  if (action==='info') return {shop, demo:demo(req,slug), now:Date.now()}
  if (action==='mine') return store.mine(slug,body.keys)
  if (action==='slots') return store.slots(slug,body,owner(req,slug))
  if (action==='book') {
    limit(slug+ip+action,30,600)
    const t = store.order(slug,body)
    notify(slug,t)
    return t
  }
  if (action==='change') {
    const t = store.change(slug,body)
    notify(slug,t,body.action)
    return t
  }
  if (action==='login') {
    if (demo(req,slug)) return {}
    limit(slug+ip+action,10,300)
    const pass = password(slug)
    check(pass,'Для входа задайте пароль владельца на сервере',403)
    const entered = Buffer.from(String(body.password))
    check(entered.length===Buffer.byteLength(pass) && timingSafeEqual(entered,Buffer.from(pass)),'Неверный пароль',401)
    const key = token()
    sessions.set(key,{slug,until:Date.now()+43200000})
    res.setHeader('Set-Cookie','wash_'+slug+'='+key+'; Path=/api/'+slug+'/; HttpOnly; SameSite=Strict; Max-Age=43200'+(origin?.startsWith('https:')?'; Secure':''))
    return {}
  }
  check(owner(req,slug),'Войдите в кабинет владельца',401)
  if (action==='logout') {
    sessions.delete(cookie(req,slug))
    res.setHeader('Set-Cookie','wash_'+slug+'=; Path=/api/'+slug+'/; HttpOnly; SameSite=Strict; Max-Age=0')
    return {}
  }
  if (action==='dashboard') return {
    shop, orders:store.orders(slug), chat:store.telegram(slug), bot:!!telegramToken(slug),
    shops:demo(req,slug)?store.shops():null, now:Date.now()
  }
  if (action==='add' || action==='edit') {
    const t = action==='add' ? store.order(slug,body,true) : store.change(slug,body,true)
    notify(slug,t,action==='edit'?body.action:undefined)
    return t
  }
  if (action==='save') return store.save(slug,body)
  if (action==='new-shop' && demo(req,slug)) {
    store.create(body.slug,body.name)
    return {}
  }
  if (action==='test-bot') {
    try { await telegram(slug,shop.name+' · Проверка уведомлений WashTime') }
    catch (e) { throw e instanceof Problem ? e : new Problem('Нет связи с Telegram',502) }
    return {}
  }
  throw new Problem('Неизвестный запрос',404)
}

const types = {'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2','.txt':'text/plain; charset=utf-8'}
export const app = http.createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'")
  res.setHeader('Cache-Control','no-store')
  try {
    const path = req.url.split('?')[0]
    const api = /^\/api\/([a-z0-9-]+)\/([a-z-]+)$/.exec(path)
    if (api && req.method==='POST') {
      const data = await request(req,res,api[1],api[2])
      res.setHeader('Content-Type','application/json; charset=utf-8')
      return res.end(JSON.stringify(data))
    }
    const cover = /^\/cover\/([a-z0-9-]+)\.jpg$/.exec(path)
    if (cover) {
      const jpg = store.cover(cover[1])
      check(jpg,'Нет обложки',404)
      res.setHeader('Content-Type','image/jpeg')
      return res.end(jpg)
    }
    const page = path==='/' || /^\/w\/[a-z0-9-]+\/?$/.test(path)
    const file = page ? '/index.html' : path
    check(/^\/(assets\/)?[a-z0-9_-]+\.[a-z0-9]+$/i.test(file) && types[extname(file)],'Страница не найдена',404)
    const data = readFileSync(new URL('./public'+file,import.meta.url))
    res.setHeader('Content-Type',types[extname(file)])
    if (file.startsWith('/assets/')) res.setHeader('Cache-Control','public, max-age=86400')
    res.end(data)
  } catch(e) {
    if (!(e instanceof Problem) && e.code!=='ENOENT') console.error(e)
    res.statusCode=e.status || (e.code==='ENOENT'?404:500)
    res.setHeader('Content-Type','application/json; charset=utf-8')
    res.end(JSON.stringify({error:e.status ? e.message : 'Запрос не выполнен'}))
  }
})
app.on('close',()=>store.close())
if (import.meta.main && process.argv[2]==='--create') {
  store.create(process.argv[3],process.argv[4])
  console.log('Создана страница /w/'+process.argv[3])
  store.close()
} else if (import.meta.main) {
  app.listen(port,host,()=>console.log('WashTime запущен на http://'+host+':'+port))
}

