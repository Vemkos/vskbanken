const test=require('node:test')
const assert=require('node:assert/strict')
const D=require('../js/drift/engine')
const {blindSpots}=require('../js/drift/traffic')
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

test('analogue steering, gas and brake keep full-travel keyboard parity',()=>{
  assert.equal(D.analog(0,-1,1,0),5)
  assert.equal(D.analog(0,1,0,1),10)
  assert.equal(D.analog(1,1,0,0),1)
  assert.equal(D.analog(4,0,1,1),8)
  assert.equal(D.analog(8,0,1,0),8)
  const partial=D.race(0,0),full=D.race(0,0)
  hold(partial,D.analog(0,.25,.5,0),90)
  hold(full,4,90)
  assert.ok(partial.v>0&&partial.v<full.v)
  assert.ok(Math.abs(partial.steer-.25)<.001)
  assert.ok(Math.abs(partial.throttle-.5)<.001)
  const light=structuredClone(full),coast=structuredClone(full)
  hold(coast,0,16)
  hold(light,D.analog(4,0,0,.25),16)
  hold(full,8,16)
  assert.ok(light.braking&&light.brake===.25)
  assert.ok(full.v<light.v&&light.v<coast.v)
  for(const invalid of [-1,1.1,32,35,2048,2060,0x20004]){
    assert.throws(()=>D.replay(0,0,[invalid]),/Invalid input/)
  }
})

function analogRun(){
  const r=D.race(0,0,'street'),inputs=[]
  while(!r.done){
    const steering=D.clamp(-.42*(r.x+.31*r.lateral),-1,1)
    const input=D.analog(0,steering,.91,r.brakeCue ? .75 : 0)
    D.tick(r,input)
    inputs.push(input)
  }
  return {r,inputs}
}

test('partial stick and trigger travel reproduce the full race and traffic',()=>{
  const {r,inputs}=analogRun()
  assert.ok(r.won)
  assert.ok(inputs.some(input=>input>100000))
  assert.deepEqual(D.replay(0,0,inputs,'street'),r)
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

test('street grid and overtakes replay on all five routes',()=>{
  const p=D.fresh()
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
    assert.deepEqual(D.replay(t.id,0,inputs,'street'),r)
    assert.equal(D.finish(p,r,sunday).record,true)
    assert.equal(p.streetBest[t.id].ms,r.ms)
    assert.equal(p.best[t.id],undefined)
  }
  assert.ok(p.passes>0)
  assert.equal(p.unlocked,4)
  assert.throws(()=>D.race(0,0,'bogus'))
})

test('brake cues use the road ahead, improve the line and never apply the pedal',()=>{
  for(const t of D.tracks){
    const r=D.race(t.id,0,'street'),inputs=[]
    let cues=0,m=4
    while(!r.done){
      if(r.frame%6===0){
        const x=r.x+.31*r.lateral
        m=(r.brakeCue?8:4)|(x>.3?1:x<-.3?2:0)
      }
      const old=r.brakeCue
      D.tick(r,m)
      inputs.push(m)
      if(!old&&r.brakeCue){
        cues++
        assert.ok(r.cornerSpeed>0&&r.cornerSpeed<r.v*3.6&&r.cornerEnd>r.s)
        assert.ok([-1,1].includes(r.cornerSide))
        assert.equal(r.braking,false)
      }
    }
    assert.ok(cues>0&&r.won,t.name)
    assert.deepEqual(D.replay(t.id,0,inputs,'street'),r)
    if(t.id===4)assert.ok(r.hits<drive(t.id,6,'street').r.hits)
  }
})

test('the player and rivals can win on different fractions of the same tick',()=>{
  for(const first of [true,false]){
    const r=D.race(0,0,'street')
    const rival=r.traffic.cars[0],finish=D.tracks[0].length
    r.s=finish-(first ? .06 : .42)
    rival.s=finish-.24
    r.v=rival.v=35
    D.tick(r,4)
    assert.ok(r.done&&rival.finish>0&&rival.finish<1)
    assert.equal(r.traffic.place,first?1:2)
    assert.equal(r.s,finish)
  }
})

test('commuters signal before passing and yield when a racer is closing',()=>{
  for(const blocked of [true,false]){
    const r=D.race(0,0,'street')
    const [a,b,passer,lead]=r.traffic.cars
    Object.assign(passer,{s:200,x:3.4,v:24,cruise:24,model:'estate'})
    Object.assign(lead,{s:226,x:3.4,v:15,cruise:15})
    r.traffic.cars=[a,b,passer,lead]
    r.s=blocked?158:0
    r.v=blocked?36:0
    D.tick(r,0)
    assert.equal(passer.signal,blocked?0:-1)
    assert.ok(passer.x>3)
    if(blocked){
      assert.equal(passer.passing,null)
    }else{
      hold(r,0,95)
      assert.ok(passer.x<2.1&&passer.passing===lead.id)
      hold(r,0,9*D.hz)
      assert.ok(passer.s>lead.s+11&&passer.x>2.9)
    }
  }
})

test('blind spot lamps distinguish passing traffic, closing speed and side',()=>{
  assert.equal(blindSpots(D.race(1,0,'solo')),0)
  const r=D.race(0,0,'street')
  const [right,left]=r.traffic.cars
  assert.equal(blindSpots(r),3)
  right.s=5
  assert.equal(blindSpots(r),1)
  left.s=-14
  assert.equal(blindSpots(r),0)
  left.v=20
  assert.equal(blindSpots(r),1)
  left.dir=-1
  right.s=-5
  assert.equal(blindSpots(r),2)
  right.x=r.x
  assert.equal(blindSpots(r),0)
})

test('overtaken cars remain in range until they leave the rear camera',()=>{
  const r=D.race(1,0,'street'),car=r.traffic.cars[2]
  r.s=car.s+200
  D.tick(r,0)
  assert.ok(r.traffic.cars.includes(car))
  r.s=car.s+350
  D.tick(r,0)
  assert.ok(!r.traffic.cars.includes(car))
})

test('a finished rival still brakes for traffic beyond the line',()=>{
  const r=D.race(0,0,'street'),[a,b,lead]=r.traffic.cars
  const finish=D.tracks[0].length
  Object.assign(a,{s:finish+3,v:37,x:3.4,finish:1})
  Object.assign(lead,{s:finish+35,v:16,x:3.4,cruise:16})
  r.traffic.cars=[a,b,lead]
  for(let i=0;i<140;i++){
    D.tick(r,8)
    assert.ok(Math.abs(a.s-lead.s)>=a.half+lead.half-.01||Math.abs(a.x-lead.x)>1.95)
    assert.equal(a.finish,1)
  }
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
  const {r,inputs}=analogRun()
  now+=60000
  await request('finish',{name,ticket,inputs:[0x20000]},400)
  const stored=await request('finish',{name,ticket,inputs,mode:'solo'})
  assert.equal(stored.p.streetBest[0].ms,r.ms)
  assert.equal(stored.p.best[0].ms,slow.p.best[0].ms)
  assert.deepEqual(await request('board?track=0&mode=street'),[{name,car:0,ms:r.ms}])
  assert.equal((await request('board?track=0&mode=solo')).length,2)
})
