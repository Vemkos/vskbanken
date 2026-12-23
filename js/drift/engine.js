'use strict'
// Shared fixed-step simulation. A race is determined by its track, car and input samples.
const Drift = (() => {
  const currency = { name: 'Nordic Credits', code: 'NC' }
  const cars = [
    ['Fjord S', 280, 'RWD', 0, 186, 7.4, 1, 0x05775f],
    ['Heritage 86', 320, 'RWD', 4500, 198, 7.8, 1.06, 0xde5824],
    ['Nordic RS', 420, 'AWD', 12500, 217, 8.8, 1.16, 0x4569c7],
    ['Arctic GT', 510, 'RWD', 25000, 236, 9.5, 1.12, 0xc3d1d2],
    ['Vortex R', 650, 'AWD', 45000, 259, 10.6, 1.2, 0xe7bf36]
  ].map(([name,hp,drive,price,max,power,grip,paint]) => ({name,hp,drive,price,max,power,grip,paint}))
  const tracks = [
    ['Atlantic Road','Vestlandet',1600,60,0.34,1,'Golden hour'],
    ['Fjord Valley','Sogn',2000,71,0.44,.96,'Morning mist'],
    ['Mountain Pass','Romsdal',2400,83,0.59,.94,'Alpine sun'],
    ['Arctic Night','Troms',2600,97,0.50,.78,'Winter dusk'],
    ['Midnight Run','Oslo',3000,99,0.65,.92,'City lights']
  ].map(([name,region,length,limit,bend,grip,light],id)=>({id,name,region,length,limit,bend,grip,light}))
  const clamp = (n,a,b) => Math.max(a,Math.min(n,b))
  const hz = 60
  const maxFrames = hz * 240
  function heading(t,s) {
    const u = Math.max(0,s-30)
    return t.bend * (Math.sin(u/(71-t.id*6)) + .42*Math.sin(u/(30+t.id)) - .28*Math.sin(u/116))
  }
  function height(t,s) {
    const u = s/(114-t.id*6)
    return (3+t.id*1.8)*(Math.sin(u)+.25*Math.sin(2.7*u))
  }
  function race(track,car) {
    return {track,car,frame:0,s:0,x:0,v:0,lateral:0,steer:0,hits:0,drift:0,slide:0,peak:0,cooldown:0,ghost:[]}
  }
  // Bits 1/2 steer, 4 throttle, 8 brake, 16 handbrake.
  function tick(r,mask) {
    if (r.done) return
    const t=tracks[r.track], car=cars[r.car], dt=1/hz
    const input=(mask&2?1:0)-(mask&1?1:0)
    r.steer+=(input-r.steer)*(input?.119:.18)
    const edge=Math.abs(r.x)>5.1
    const sliding=!!(mask&16) && r.v>11
    const grip=t.grip*car.grip*(sliding?.56:1)*(edge?.72:1)
    const grade=height(t,r.s+1)-height(t,r.s)
    const top=car.max/3.6
    const accel=mask&8 ? -14*grip : mask&4 ? car.power*(1-(r.v/top)**2) : -1.4
    r.v=clamp(r.v+dt*(accel-grade*9.81-(edge?6:0)-(sliding?7:0)),0,top*1.04)
    const curve=heading(t,r.s+.5)-heading(t,r.s-.5)
    const target=r.steer*Math.min(13*grip,r.v*.65) - curve*r.v*r.v*.43/grip
    r.lateral+=(target-r.lateral)*Math.min(1,dt*6.2*grip)
    r.lateral=clamp(r.lateral,-.75*r.v,.75*r.v)
    r.x+=r.lateral*dt
    r.slide+=((sliding?r.steer:0)-r.slide)*dt*7
    if (Math.abs(r.slide)>.34 && !edge && r.v>10) r.drift+=r.v*dt
    if (Math.abs(r.x)>=6) {
      r.x=Math.sign(r.x)*5.97
      r.lateral*=-.35
      if (r.cooldown<=0) {
        r.hits++
        r.v*=.61
        r.cooldown=.95
      }
    }
    r.cooldown-=dt
    r.peak=Math.max(r.peak,r.v*3.6)
    const forward=Math.sqrt(r.v*r.v-r.lateral*r.lateral)
    r.s=Math.min(t.length,r.s+forward*dt*(1-.08*Math.abs(r.slide)-.025*r.steer**2))
    r.frame++
    if (r.frame%6===0) r.ghost.push(Math.round(r.s*100),Math.round(r.x*100))
    if (r.s>=t.length || r.frame===maxFrames) {
      r.ms=Math.round(r.frame*1000/hz)+r.hits*2000
      r.won=r.s>=t.length && r.ms<=t.limit*1000
      r.done=true
    }
  }
  function replay(track,car,inputs) {
    if (!Array.isArray(inputs)||!inputs.length||inputs.length>maxFrames) throw Error('Invalid run')
    const r=race(track,car)
    for (const mask of inputs) {
      if (!Number.isInteger(mask)||mask<0||mask>31||r.done) throw Error('Invalid input')
      tick(r,mask)
    }
    if (!r.done) throw Error('Incomplete run')
    return r
  }
  const day=86400000
  function periods(now) {
    const d=new Date(now)
    const today=Math.floor(now/day)
    const week=today-(d.getUTCDay()+6)%7
    const month=Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),1)
    const daily=[
      ['Beat the target time', r=>r.won],
      ['Finish on time with at most 3 impacts',r=>r.won && r.hits<=3],
      ['Finish on time and reach 140 km/h',r=>r.won && r.peak>=140]
    ][today%3]
    const event=(name,start,end,reward,label,goal,unique,accept)=>({
      name,start,end,reward,label,goal,unique,accept
    })
    return [
      event('Daily',today*day,(today+1)*day,1500,daily[0],1,false,daily[1]),
      event('Weekly',week*day,(week+7)*day,6500,'Beat the target on 3 different routes',3,true,r=>r.won),
      event('Monthly',month,Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,1),20000,'Complete 12 runs within the target time',12,false,r=>r.won)
    ]
  }
  function fresh() {
    return {balance:0,earned:0,owned:[0],car:0,unlocked:0,runs:0,wins:0,peak:0,metres:0,drift:0,best:{},events:{}}
  }
  function select(p,id) {
    if (!Number.isInteger(id)||!cars[id]) throw Error('Unknown car')
    if (!p.owned.includes(id)) {
      if (p.balance<cars[id].price) throw Error('Not enough credits')
      p.balance-=cars[id].price
      p.owned.push(id)
    }
    p.car=id
  }
  function canRace(p,id) {
    return Number.isInteger(id)&&id>=0&&id<=p.unlocked&&!!tracks[id]
  }
  function progress(p,event) {
    const item=p.events[event.name]
    return item?.start===event.start ? item.values.length : 0
  }
  function finish(p,r,now) {
    if (!canRace(p,r.track)||!p.owned.includes(r.car)||!r.done) throw Error('Invalid result')
    const result={rewards:[],unlocked:false,record:false}
    p.runs++
    p.peak=Math.max(p.peak,Math.round(r.peak))
    p.metres+=Math.floor(r.s)
    p.drift+=Math.floor(r.drift)
    if (!r.won) return result
    p.wins++
    if (r.track===p.unlocked&&p.unlocked<tracks.length-1) {
      p.unlocked++
      result.unlocked=true
    }
    if (!p.best[r.track]||r.ms<p.best[r.track].ms) {
      p.best[r.track]={ms:r.ms,car:r.car,ghost:r.ghost}
      result.record=true
    }
    for (const e of periods(now)) {
      if (!e.accept(r)) continue
      let item=p.events[e.name]
      if (item?.start>e.start) continue
      if (!item||item.start!==e.start) item=p.events[e.name]={start:e.start,values:[]}
      if (item.values.length>=e.goal||e.unique&&item.values.includes(r.track)) continue
      item.values.push(r.track)
      if (item.values.length===e.goal) {
        p.balance+=e.reward
        p.earned+=e.reward
        result.rewards.push({name:e.name,amount:e.reward})
      }
    }
    return result
  }
  return {cars,tracks,currency,hz,maxFrames,heading,height,clamp,race,tick,replay,periods,fresh,progress,select,canRace,finish}
})()
if (typeof module!=='undefined') module.exports=Drift
