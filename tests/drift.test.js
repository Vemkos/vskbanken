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

function drive(track,interval=6,mode='solo',car=0) {
  const r=D.race(track,car,mode),inputs=[]
  let mask=4
  while(!r.done){
    const x=r.x+.31*r.lateral
    if(interval&&r.frame%interval===0)mask=4|(x>.3?1:x<-.3?2:0)
    D.tick(r,mask)
    inputs.push(mask)
  }
  return {r,inputs}
}

test('street grid, overtakes, braking and car contacts replay on all five routes',()=>{
  const p=D.fresh()
  let contactCount=0
  for(const t of D.tracks){
    const cars=D.race(t.id,0,'street').traffic.cars
    assert.deepEqual(cars.slice(0,2).map(c=>c.s),[0,0])
    assert.ok(cars.some(c=>c.dir===-1))
    const {r,inputs}=drive(t.id,6,'street')
    assert.equal(r.won,true,t.name)
    assert.ok(r.traffic.passes>0)
    assert.ok(r.traffic.place>=1&&r.traffic.place<=3)
    assert.ok(r.hits>=r.traffic.contacts)
    assert.equal(r.ms,Math.round(1000*r.frame/D.hz)+r.hits*2000)
    contactCount+=r.traffic.contacts
    assert.deepEqual(D.replay(t.id,0,inputs,'street'),r)
    assert.equal(D.finish(p,r,sunday).record,true)
    assert.equal(p.streetBest[t.id].ms,r.ms)
    assert.equal(p.best[t.id],undefined)
  }
  assert.ok(contactCount>0)
  assert.ok(p.passes>0)
  assert.equal(p.unlocked,4)
  assert.throws(()=>D.race(0,0,'bogus'))
})

test('one sustained bumper contact costs two seconds and the following car slows',()=>{
  const r=D.race(0,0,'street'),leader=r.traffic.cars[2]
  leader.s=r.half+leader.half+.07
  leader.x=0
  leader.v=5
  r.v=25
  D.tick(r,4)
  assert.equal(r.impact,'Traffic')
  assert.ok(r.v<leader.v && leader.contact)
  assert.ok(leader.s-r.s>=leader.half+r.half)
  hold(r,4,70)
  assert.equal(r.traffic.contacts,1)
  assert.equal(r.hits,1)
  r.s=D.tracks[0].length-.01
  D.tick(r,4)
  assert.equal(r.ms,Math.round(1000*r.frame/D.hz)+2000)
})

test('a driver hit from behind receives no penalty',()=>{
  const r=D.race(0,0,'street'),follower=r.traffic.cars[0]
  r.s=24
  r.v=10
  follower.x=0
  follower.s=r.s-r.half-follower.half-.01
  follower.v=28
  D.tick(r,4)
  assert.equal(r.hits,0)
  assert.ok(follower.contact && follower.v<=r.v)
  assert.ok(r.s-follower.s>=r.half+follower.half)
})

test('old profiles keep solo records, cars and credits when joining a street race',()=>{
  const p=D.fresh()
  D.finish(p,drive(0).r,sunday)
  delete p.streetBest
  delete p.firsts
  delete p.passes
  const old=structuredClone(p)
  assert.deepEqual(D.records(p,'street'),{})
  const {r}=drive(0,6,'street')
  D.finish(p,r,sunday)
  assert.deepEqual(p.best,old.best)
  assert.equal(p.balance,old.balance)
  assert.deepEqual(p.owned,old.owned)
  assert.equal(p.passes,r.traffic.passes)
  assert.equal(p.streetBest[0].ms,r.ms)
})

test('NPCs finish ahead of a stopped driver and stay inside the road',()=>{
  const r=D.race(1,4,'street')
  let previous=-100
  for(let i=0;i<6000;i++){
    const last=r.hits
    D.tick(r,i<275?4:8)
    if(last!==r.hits){
      assert.ok(i-previous>50)
      previous=i
    }
    assert.ok(Math.abs(r.x)<=5.55)
    for(const c of r.traffic.cars){
      assert.ok(Math.abs(c.x)<=5.46&&c.v>=0&&Number.isFinite(c.s))
    }
  }
  assert.equal(r.traffic.place,3)
  assert.ok(r.traffic.cars[0].finish>0&&r.traffic.cars[1].finish>0)
  assert.ok(!r.traffic.cars.some(c=>c.v<.05&&c.s-r.s>30))
})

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
  for(const asset of ['atlantic','day','night','facades']){
    const texture=await fetch(origin+'/js/drift/'+asset+'.webp')
    assert.equal(texture.status,200)
    assert.equal(texture.headers.get('content-type'),'image/webp')
    const bytes=Buffer.from(await texture.arrayBuffer())
    assert.equal(bytes.toString('ascii',8,12),'WEBP')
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
  const name='Slow'
  await request('start',{name,track:0,car:0,mode:'unknown'},400)
  const {ticket}=await request('start',{name,track:0,car:0,mode:'street'})
  const {r,inputs}=drive(0,6,'street')
  now+=60000
  const stored=await request('finish',{name,ticket,inputs,mode:'solo'})
  assert.equal(stored.p.streetBest[0].ms,r.ms)
  assert.equal(stored.p.best[0].ms,slow.p.best[0].ms)
  assert.deepEqual(await request('board?track=0&mode=street'),[{name,car:0,ms:r.ms}])
  assert.equal((await request('board?track=0&mode=solo')).length,2)
})
