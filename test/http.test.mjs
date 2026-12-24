import test from 'node:test'
import { once } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import {localTime,shift} from '../public/common.js'

test('HTTP — вход, одновременное бронирование последнего бокса и закрытие сессии',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'washtime-test-'))
  process.env.WASH_DATA=dir
  process.env.WASH_OWNER_AQUADRIVE='test-pass'
  process.env.WASH_TELEGRAM_AQUADRIVE=''
  const {app}=await import('../server.mjs')
  app.listen(0,'127.0.0.1')
  await once(app,'listening')
  t.after(async()=>{
    await new Promise(resolve=>app.close(resolve))
    rmSync(dir,{recursive:true,force:true})
  })
  const url='http://127.0.0.1:'+app.address().port
  const post=async(path,data={},cookie='',origin=url)=>{
    const response=await fetch(url+'/api/aquadrive/'+path,{method:'POST',headers:{'Content-Type':'application/json', cookie, origin},body:JSON.stringify(data)})
    return {code:response.status, data:await response.json(), cookie:response.headers.get('set-cookie')?.split(';')[0]}
  }
  assert.equal((await post('dashboard')).code,401)
  assert.equal((await post('add')).code,401)
  assert.equal((await post('save')).code,401)
  const {shop,demo}= (await post('info')).data
  assert.equal(demo,false)
  assert.equal(shop.telegram,undefined)
  const login=await post('login',{password:'test-pass'})
  assert.equal(login.code,200)
  const {cookie}=login
  assert.equal((await post('dashboard',{},cookie,'https://other.invalid')).code,403)
  const bays=shop.bays
  bays[1].active=false
  const config=await post('save',{version:shop.version,section:'bays',bays},cookie)
  assert.equal(config.code,200)
  const order={date:shift(localTime(shop.offset).today,1),start:600,name:'Тест',phone:'80005553535',version:config.data.version,car:0,ids:['body'],minutes:30,price:900}
  const responses=await Promise.all([post('book',order),post('book',order)])
  assert.deepEqual(responses.map(r=>r.code).sort(),[200,409])
  const ticket=responses.find(r=>r.code===200).data
  assert.equal((await post('dashboard',{},cookie)).data.orders.length,1)
  assert.equal((await post('mine',{keys:[]})).data.length,0)
  assert.equal((await post('mine',{keys:[ticket.token]})).data[0].id,ticket.id)
  assert.equal((await post('logout',{},cookie)).code,200)
  assert.equal((await post('dashboard',{},cookie)).code,401)
})

