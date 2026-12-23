const test=require('node:test')
const assert=require('node:assert/strict')
const D=require('../js/drift/engine')
const {makeServer}=require('../scripts/drift-server')
const sunday=Date.UTC(2026,4,31,23,59,59)

function hold(r,mask,frames) {
  for(let i=0;i<frames;i++)D.tick(r,mask)
}

test('manual throttle, coasting, braking and downshifts',()=>{
  const r=D.race(0,0)
  hold(r,0,60)
  assert.equal(r.s,0)
  assert.equal(r.v,0)
  hold(r,4,180)
  assert.ok(r.v>15 && r.gear>1)
  const coast=structuredClone(r),brake=structuredClone(r)
  hold(coast,0,30)
  hold(brake,4|8,30)
  assert.ok(brake.braking && brake.v<coast.v && coast.v<r.v)
  hold(brake,8,150)
  assert.equal(brake.v,0)
  assert.equal(brake.gear,1)
  hold(brake,0,60)
  assert.equal(brake.v,0)
})

test('one drift tap breaks traction at speed and steering sets the direction',()=>{
  const idle=D.race(0,0)
  hold(idle,4|16,30)
  assert.equal(idle.drift,0)
  for(const steer of [0,1,2]){
    const r=D.race(0,0)
    hold(r,4,120)
    D.tick(r,16|steer)
    hold(r,0,9)
    assert.equal(r.drifting,true)
    assert.ok(r.drift>1 && Math.abs(r.slide)>.5)
    if(steer)assert.equal(Math.sign(r.slide),steer===1?-1:1)
    const counter=structuredClone(r)
    hold(counter,r.slide>0?1:2,12)
    hold(r,0,12)
    assert.ok(Math.abs(counter.slide)<Math.abs(r.slide))
    hold(r,0,48)
    assert.ok(!r.drifting && Math.abs(r.slide)<.02)
    const metres=r.drift
    hold(r,0,30)
    assert.equal(r.drift,metres)
  }
})

test('real pedal releases and drift impulses are preserved in replay',()=>{
  const r=D.race(1,0),inputs=[]
  while(!r.done){
    const input=r.frame<120?4:r.frame===120?18:r.frame<150?0:r.frame<185?8:4
    inputs.push(input)
    D.tick(r,input)
    for(const value of [r.v,r.s,r.lateral,r.rpm,r.slide])assert.ok(Number.isFinite(value))
  }
  assert.ok(r.drift>0)
  assert.deepEqual(D.replay(1,0,inputs),r)
})

function drive(track,interval=6) {
  const r=D.race(track,0),inputs=[]
  let mask=4
  while(!r.done){
    const x=r.x+.31*r.lateral
    if(interval&&r.frame%interval===0)mask=4|(x>.3?1:x<-.3?2:0)
    D.tick(r,mask)
    inputs.push(mask)
  }
  return {r,inputs}
}

test('starter car can beat every stage in sequence, steering matters',()=>{
  const p=D.fresh()
  assert.deepEqual(p.owned,[0])
  assert.throws(()=>D.select(p,1))
  assert.throws(()=>D.finish(p,drive(1).r,sunday))
  for(const t of D.tracks){
    assert.equal(p.unlocked,t.id)
    const failed=drive(t.id,0).r
    assert.equal(failed.won,false)
    D.finish(p,failed,sunday)
    assert.equal(p.unlocked,t.id)
    assert.equal(p.best[t.id],undefined)
    const {r,inputs}=drive(t.id)
    assert.equal(r.won,true)
    assert.deepEqual(D.replay(t.id,0,inputs),r)
    assert.equal(D.finish(p,r,sunday).record,true)
    assert.equal(p.best[t.id].ms,r.ms)
  }
  assert.equal(p.wins,5)
  assert.equal(p.runs,10)
  assert.equal(p.unlocked,4)
})

test('credits are awarded once per period, weekly routes are unique, purchases persist',()=>{
  const p=D.fresh()
  const clear=id=>D.finish(p,drive(id).r,sunday)
  clear(0)
  for(let i=0;i<9;i++)clear(0)
  assert.equal(p.balance,1500)
  clear(1)
  assert.equal(p.balance,1500)
  clear(2)
  clear(2)
  assert.equal(p.balance,28000)
  D.select(p,3)
  D.select(p,0)
  D.select(p,3)
  assert.equal(p.balance,3000)
  assert.equal(p.earned,28000)
  assert.throws(()=>D.select(p,1))
  for(const e of D.periods(sunday)){
    assert.equal(D.progress(p,e),e.goal)
    assert.equal(e.end,sunday+1000)
  }
  for(const e of D.periods(sunday+1000))assert.equal(D.progress(p,e),0)
  D.finish(p,drive(0).r,sunday+1000)
  assert.equal(p.balance,4500)
})

test('server ranks verified runs, keeps accounts separate and rejects reused tickets',async t=>{
  let now=sunday-3600000
  const server=makeServer(':memory:',()=>now)
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  t.after(()=>server.close())
  const origin='http://127.0.0.1:'+server.address().port
  const page=await (await fetch(origin+'/games.html')).text()
  assert.ok(page.includes('nd-server'))
  for(const [,asset] of page.matchAll(/(?:href|src)="(js\/drift\/[^"]+)"/g)){
    const file=await fetch(origin+'/'+asset)
    assert.equal(file.status,200,asset)
    await file.arrayBuffer()
  }
  let cookie=''
  async function request(path,data,status=200){
    const response=await fetch(origin+'/api/'+path,{
      method:data?'POST':'GET',headers:{cookie,origin,'Content-Type':'application/json'},body:JSON.stringify(data)
    })
    const value=await response.json()
    assert.equal(response.status,status,JSON.stringify(value).slice(0,100))
    if(response.headers.has('set-cookie'))cookie=response.headers.get('set-cookie').split(';')[0]
    return value
  }
  const password='example test only'
  await request('register',{name:'GUEST',password},400)
  for(const name of ['Slow','Fast']){
    const {p}=await request('register',{name,password})
    assert.deepEqual(p,D.fresh())
    await request('start',{name,track:1,car:0},400)
    await request('car',{name,car:1},400)
    const {ticket}=await request('start',{name,track:0,car:0})
    const {inputs,r}=drive(0,name==='Slow'?12:1)
    const run={name,ticket,inputs}
    await request('finish',run,400)
    now+=60000
    await request('finish',{...run,inputs:[4]},400)
    await request('finish',{...run,inputs:[...inputs,4]},400)
    const saved=await request('finish',run)
    assert.equal(saved.p.best[0].ms,r.ms)
    await request('finish',run,400)
    await request('logout',{})
    assert.equal((await request('me')).account,null)
  }
  assert.deepEqual((await request('board?track=0')).map(e=>e.name),['Fast','Slow'])
  assert.deepEqual(await request('board?track=1'),[])
  await request('login',{name:'Slow',password:'wrong password'},400)
  const slow=await request('login',{name:'slow',password})
  assert.equal(slow.p.unlocked,1)
  assert.equal(slow.p.balance,1500)
  assert.equal((await request('me')).account.name,'Slow')
})
