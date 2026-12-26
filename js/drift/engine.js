'use strict'
// Shared fixed-step simulation. A race is determined by its track, car and input samples.
const Drift = (() => {
  const traffic=typeof module!=='undefined'?require('./traffic'):RoadTraffic
  const currency = { name: 'Nordic Credits', code: 'NC' }
  const cars = [
    ['Fjord S', 280, 'RWD', 0, 186, 7.4, 1, 0x05775f],
    ['Heritage 86', 320, 'RWD', 4500, 198, 7.8, 1.06, 0xde5824],
    ['Nordic RS', 420, 'AWD', 12500, 217, 8.8, 1.16, 0x4569c7],
    ['Arctic GT', 510, 'RWD', 25000, 236, 9.5, 1.12, 0xc3d1d2],
    ['Vortex R', 650, 'AWD', 45000, 259, 10.6, 1.2, 0xe7bf36]
  ].map(([name,hp,drive,price,max,power,grip,paint]) => ({name,hp,drive,price,max,power,grip,paint}))
  const tracks = [
    ['Atlantic Road','Vestlandet',1600,60,.30,97,47,1,'Golden hour'],
    ['Fjord Valley','Sogn',2000,71,.35,91,45,.96,'Morning mist'],
    ['Mountain Pass','Romsdal',2400,83,.41,84,39,.94,'Alpine sun'],
    ['Arctic Night','Troms',2600,97,.36,92,42,.78,'Winter dusk'],
    ['Midnight Run','Oslo',3000,99,.45,78,40,.92,'City lights']
  ].map(([name,region,length,limit,bend,longArc,shortArc,grip,light],id)=>
    ({id,name,region,length,limit,bend,longArc,shortArc,grip,light}))
  const clamp = (n,a,b) => Math.max(a,Math.min(n,b))
  const hz = 60
  const maxFrames = hz * 240
  function heading(t,s) {
    // Ease into the first corner. The tangent and its derivative are both
    // continuous when the three cars leave the straight.
    const d=Math.max(0,s-30)
    const u=d<24?d*d/48:d-12
    return t.bend*(Math.sin(u/t.longArc)+.34*Math.sin(u/t.shortArc)-.24*Math.sin(u/161))
  }
  function height(t,s) {
    const u = s/(114-t.id*6)
    return (3+t.id*1.8)*(Math.sin(u)+.25*Math.sin(2.7*u))
  }
  // Look ahead along the actual route. At each sample v² = lateral grip /
  // curvature gives the corner speed. Work back along the braking distance
  // to find how fast the car can be going now. No traffic or player position
  // feeds into the opposition's cornering limits.
  const bendMaps=new WeakMap()
  function cornerPlan(t,s,dir,v,grip,decel,reaction){
    if(!bendMaps.has(t)){
      const bends=new Float64Array(Math.ceil(t.length/5)+1)
      for(let i=0;i<bends.length;i++){
        const at=5*i
        bends[i]=(heading(t,at+5)-heading(t,at-5))/10
      }
      bendMaps.set(t,bends)
    }
    const bends=bendMaps.get(t),start=Math.round(s/5)
    const range=Math.min(300,Math.max(50,v*reaction+v*v/(2*decel)))
    let limit=Infinity,apex=start
    for(let d=0;d<=range;d+=10){
      const bend=bends[start+dir*d/5]
      if(!bend)continue
      const target=grip/Math.abs(bend)
      const allowed=target+2*decel*Math.max(0,d-v*reaction)
      if(allowed<limit){
        limit=allowed
        apex=start+dir*d/5
      }
    }
    return {speed:Math.sqrt(limit),apex}
  }
  function advise(r,t,grip){
    const ahead=cornerPlan(t,r.s,1,r.v,11.1*grip,7.4*grip,.55)
    if(r.brakeCue){
      if(r.v*3.6<=r.cornerSpeed+1||r.s>r.cornerEnd)r.brakeCue=false
      return
    }
    if(r.s<r.cornerEnd||r.v<=ahead.speed+1.15)return
    // Find the tightest point of this bend. Keep a stable target until it
    // has been reached instead of flashing a new number every few metres.
    const bends=bendMaps.get(t)
    let i=ahead.apex
    while(Math.abs(bends[i+1])>Math.abs(bends[i]))i++
    r.cornerSpeed=5*Math.floor(Math.sqrt(11.1*grip/Math.abs(bends[i]))*3.6/5)
    r.cornerSide=Math.sign(bends[i])
    r.cornerEnd=i*5+12
    r.brakeCue=true
  }
  const driftSpeed=25 // km/h
  const ratios=[.26,.409,.57,.726,.88,1.045] // fraction of top speed at the rev limiter
  const modes=['street','solo']
  const records=(p,mode)=>mode==='street'?(p.streetBest||{}):p.best
  function race(track,car,mode='solo') {
    if(!modes.includes(mode))throw Error('Unknown race mode')
    return {
      mode,traffic:mode==='street'?traffic.create(tracks[track]):null,
      id:-1,dir:1,half:2.2,impact:'',impactSide:0,
      track,car,frame:0,s:0,x:0,v:0,lateral:0,steer:0,hits:0,peak:0,cooldown:0,ghost:[],
      gear:1,rpm:900,shift:0,throttle:0,braking:false,brake:0,accel:0,roll:0,load:0,
      brakeCue:false,cornerSpeed:0,cornerSide:0,cornerEnd:0,
      drift:0,slide:0,kick:0,pulse:0,drifting:false
    }
  }
  function transmission(r,speed,dt){
    // Shift hysteresis prevents bouncing between gears when lifting mid-corner.
    r.shift=Math.max(0,r.shift-dt)
    if(!r.shift){
      if(r.gear<ratios.length && speed>ratios[r.gear-1]*.965){
        r.gear++
        r.shift=.16
      }else if(r.gear>1 && speed<ratios[r.gear-2]*.81){
        r.gear--
        r.shift=.13
      }
    }
    const revs=7200*speed/ratios[r.gear-1]+Math.abs(r.slide)*550*r.throttle
    r.rpm+=(clamp(revs,900+1200*r.throttle,7200)-r.rpm)*dt*14
  }
  // Keep the five original switches (left, right, gas, brake, drift) in the
  // low bits. Two optional six-bit fields carry partial steering and pedal
  // travel. Zero means full travel when a switch is set. Digital runs are
  // unchanged and the replay server sees exactly what the driver sampled.
  function analog(mask,steer,gas,brake){
    const level=n=>Math.round(clamp(n,0,1)*64)
    const turn=level(Math.abs(steer)),stop=level(brake),go=level(gas)
    if(!(mask&3)&&turn)mask|=(steer<0?1:2)|((turn&63)<<5)
    if(stop&&!(mask&8))mask=(mask&~4)|8|((stop&63)<<11)
    else if(go&&!(mask&12))mask|=4|((go&63)<<11)
    return mask
  }
  const travel=field=>((field&63)||64)/64
  function validInput(mask){
    if(!Number.isInteger(mask)||mask<0||mask>0x1ffff)return false
    const turn=mask&3,pedal=mask&12
    if(((mask>>5)&63)&&turn!==1&&turn!==2)return false
    return !(mask>>11)||pedal===4||pedal===8
  }
  function tick(r,mask) {
    if (r.done) return
    const t=tracks[r.track], car=cars[r.car], dt=1/hz
    const input=((mask&2?1:0)-(mask&1?1:0))*travel(mask>>5)
    // With digital keys, a brief high-speed tap should adjust the line
    // without throwing the whole car across a lane.
    const steerRate=input?clamp(.155-r.v*.0011,.09,.15):.19
    r.steer+=(input-r.steer)*steerRate
    const edge=Math.abs(r.x)>5.1
    const grip=t.grip*car.grip*(edge ? .76 : 1)
    const grade=height(t,r.s+1)-height(t,r.s)
    const curve=heading(t,r.s+.5)-heading(t,r.s-.5)
    const top=car.max/3.6
    r.braking=!!(mask&8)
    r.brake=r.braking?travel(mask>>11):0
    const gas=(mask&4)&&!r.braking?travel(mask>>11):0
    r.throttle+=(gas-r.throttle)*(gas ? .21 : .48)
    transmission(r,r.v/top,dt)

    // A tap initiates oversteer, then rear traction returns progressively.
    // Two-thumb assist uses the approaching bend if steering is already released.
    const handbrake=(!!(mask&16)||r.pulse>0)&&!r.braking&&r.cooldown<=0&&r.v*3.6>=(r.kick?18:driftSpeed)
    if(handbrake&&!r.kick){
      const bend=heading(t,r.s+Math.max(20,r.v))-heading(t,r.s)
      r.kick=Math.sign(input)||Math.sign(Math.abs(r.steer)>.15?r.steer:bend)||Math.sign(-r.x)||1
      r.pulse=Math.round(.16*hz)
    }
    r.pulse=handbrake?Math.max(0,r.pulse-1):0
    if(!handbrake)r.kick=0
    const counter=r.steer*r.slide<-.08
    const slipTarget=r.kick*(counter ? .55 : 1)*Math.min(1,.58+r.v/48)
    const recovery=(counter?9:4.3)*grip*(car.drive==='AWD'?1.16:1)
    r.slide+=(slipTarget-r.slide)*dt*(handbrake?11:recovery)
    const slip=Math.abs(r.slide)

    // Tyres have a shared budget for cornering and acceleration. Estimate the
    // lateral demand from v²/r. Excess demand scrubs speed and pushes the car
    // wide, while leaving the driver in charge of the brakes.
    const demand=curve*Math.max(0,r.v*r.v-r.lateral*r.lateral)
    const load=Math.abs(demand)/(10.8*grip)
    r.load+=(load-r.load)*dt*10
    const reserve=Math.sqrt(Math.max(0,1-(load*.94)**2))
    const scrub=Math.min(7,Math.max(0,load-1)*5.8)
    const drive=gas?Math.min(car.power*r.throttle,9.8*grip*reserve)*(1-(r.v/top)**2)*(r.shift>0 ? .42 : 1):0
    const coast=.9+.00095*r.v*r.v
    const braking=11.7*grip*(.67+.33*reserve)
    const longitudinal=r.braking?-braking*r.brake-coast*(1-r.brake):gas?drive-coast*(1-gas):-coast
    const drag=scrub+(edge?4:0)+(handbrake?5:0)+slip*2.4+r.steer**2*r.v*.022
    const before=r.v
    r.v=clamp(r.v+(longitudinal-drag-grade*9.81)*dt,0,top*1.025)
    if(!gas&&before===0)r.v=0
    r.accel+=((r.v-before)/dt-r.accel)*dt*8

    // Road-relative motion. Limit the rate at which the tyres change direction.
    // A sliding rear axle carries momentum while the nose rotates into the turn.
    const authority=Math.min((11.7-.052*r.v)*grip,r.v*.42)
    const turn=authority*(r.steer*(1-.45*slip)+.32*r.slide)
    const outward=demand*.39/grip
    const response=(turn-outward-r.lateral)*5.6*grip*(1-.52*slip)
    // The road turns underneath the car. Clamp total lateral acceleration
    // in world space before converting back to road-relative motion.
    const limit=13.2*grip*(1-.3*slip)
    const lateralForce=clamp(response+demand,-limit,limit)
    r.lateral=clamp(r.lateral+(lateralForce-demand)*dt,-.7*r.v,.7*r.v)
    r.x+=r.lateral*dt
    r.roll+=(lateralForce/limit-r.roll)*dt*7
    r.drifting=slip>.18&&!edge&&r.v>5&&r.cooldown<=0
    if(r.drifting)r.drift+=r.v*dt
    const rail=r.traffic?5.55-.62*slip:6
    if (Math.abs(r.x)>=rail) {
      r.x=Math.sign(r.x)*(rail-.03)
      r.lateral*=-.35
      r.slide=0
      r.kick=r.pulse=0
      r.drifting=false
      if (r.cooldown<=0) {
        r.hits++
        r.impact='Barrier'
        r.impactSide=Math.sign(r.x)
        r.v*=.61
        r.cooldown=.95
      }
    }
    r.cooldown=Math.max(0,r.cooldown-dt)
    r.peak=Math.max(r.peak,r.v*3.6)
    const forward=Math.sqrt(Math.max(0,r.v*r.v-r.lateral*r.lateral))
    const previous=r.s
    r.s+=forward*dt*(1-.08*Math.abs(r.slide))
    if(r.traffic)traffic.step(r,t,heading,dt,cornerPlan,previous)
    r.s=Math.min(t.length,r.s)
    if(r.frame%6===0)advise(r,t,t.grip*car.grip)
    r.frame++
    if (!r.traffic&&r.frame%6===0) r.ghost.push(Math.round(r.s*100),Math.round(r.x*100))
    if (r.s>=t.length || r.frame===maxFrames) {
      r.ms=Math.round(r.frame*1000/hz)+r.hits*2000
      r.won=r.s>=t.length && r.ms<=t.limit*1000
      r.done=true
    }
  }
  function replay(track,car,inputs,mode='solo') {
    if (!Array.isArray(inputs)||!inputs.length||inputs.length>maxFrames) throw Error('Invalid run')
    const r=race(track,car,mode)
    for (const mask of inputs) {
      if (!validInput(mask)||r.done) throw Error('Invalid input')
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
    return {balance:0,earned:0,owned:[0],car:0,unlocked:0,runs:0,wins:0,peak:0,metres:0,drift:0,best:{},streetBest:{},firsts:0,passes:0,events:{}}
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
    if(r.traffic){
      p.passes=(p.passes||0)+r.traffic.passes
      if(r.s>=tracks[r.track].length&&r.traffic.place===1)p.firsts=(p.firsts||0)+1
    }
    if (!r.won) return result
    p.wins++
    if (r.track===p.unlocked&&p.unlocked<tracks.length-1) {
      p.unlocked++
      result.unlocked=true
    }
    if(r.traffic)p.streetBest??={}
    const times=records(p,r.mode)
    if (!times[r.track]||r.ms<times[r.track].ms) {
      times[r.track]={ms:r.ms,car:r.car,ghost:r.ghost}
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
  return {cars,tracks,currency,modes,records,driftSpeed,hz,maxFrames,heading,height,clamp,race,analog,tick,replay,periods,fresh,progress,select,canRace,finish}
})()
if (typeof module!=='undefined') module.exports=Drift
