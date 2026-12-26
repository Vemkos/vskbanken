'use strict'
// All distances are in metres along (s) or across (x) the road. This module
// also runs in the replay server. No wall clock, frame rate or random input.
const RoadTraffic=(()=>{
  const clamp=(v,min,max)=>Math.max(min,Math.min(max,v))
  const rivals=[
    {name:'Iris',model:'gt',paint:0xff5a1f,side:1,power:8.25,cruise:46.5,corner:10.7},
    {name:'Axel',model:'sport',paint:0x3868ea,side:-1,power:6.65,cruise:44,corner:9.5}
  ]
  const models=['estate','saloon','van','hatch','saloon','estate']
  const paints=[0xabc2d1,0x631426,0x144953,0xe8e4d8,0x56668a,0x363f45,0xdcb37c,0x812b16]
  const size={estate:2.34,van:2.55,hatch:1.98,gt:2.24,sport:2.16,saloon:2.23}
  const choose=(state,n)=>{
    state.seed=(Math.imul(state.seed,1664525)+1013904223)>>>0
    return Math.floor(state.seed/4294967296*n)
  }
  function vehicle(id,s,x,v,dir,model,paint){
    return {id,s,x,v,dir,model,paint,half:size[model],cruise:v,lateral:0,ax:0,braking:false,
      target:x,signal:0,passing:null,moveAt:0,contact:false,passed:false,finish:0}
  }
  function spawn(state,s,dir){
    const model=models[choose(state,models.length)]
    const speed=(model==='van'?15:18)+choose(state,8)
    const lane=3.22+choose(state,5)*.11
    const paint=paints[choose(state,paints.length)]
    state.cars.push(vehicle(state.next++,s,dir*lane,speed,dir,model,paint))
  }
  function create(track){
    const state={cars:[],next:2,seed:9741+track.id*107,place:1,passes:0,contacts:0}
    for(const [i,driver] of rivals.entries()){
      const car=vehicle(i,0,3.25*driver.side,0,1,driver.model,driver.paint)
      car.cruise=driver.cruise+track.id*1.3
      state.cars.push(car)
    }
    // The same grid and traffic schedule on every attempt at a route.
    for(let s=58;s<track.length;){
      spawn(state,s,1)
      s+=track.id===0?105+choose(state,100):62+choose(state,145)-(track.id===4?12:0)
    }
    for(let s=216;s<track.length+360;s+=150+choose(state,135)-(track.id===4?52:0))spawn(state,s,-1)
    return state
  }

  // Which side of the player has a vehicle just outside the mirror? A fast
  // car coming up from behind needs more advance notice than a slower car.
  function blindSpots(r){
    if(!r.traffic)return 0
    let sides=0
    for(const c of r.traffic.cars){
      const dx=c.x-r.x,ds=c.s-r.s
      if(c.dir<0||Math.abs(dx)<1.1||Math.abs(dx)>4.5)continue
      const behind=5+c.half+clamp(.72*(c.v-r.v),0,13)
      if(ds>=-behind&&ds<c.half+1.6)sides|=dx<0?1:2
    }
    return sides
  }

  // Score possible paths against time to contact. A bias for the current line
  // avoids oscillating between two equally good overtaking gaps.
  const lines=[-3.45,-2.35,-1.4,0,1.4,2.35,3.45]
  function racingLine(c,near,curve){
    const driver=rivals[c.id]
    const ideal=clamp(2.6+curve*170,-2.8,3.5)
    const start=clamp((75-c.s)/52,0,1)
    const desired=ideal*(1-start)+driver.side*3.25*start
    let best=Infinity,target=c.target
    for(const x of lines){
      let score=Math.abs(x-desired)*.84+Math.abs(x-c.x)*.39+Math.abs(x-c.target)*.53
      for(const o of near){
        const delta=o.s-c.s, closing=c.v-o.v*o.dir
        if(delta< -10&&closing>=0)continue
        const horizon=closing>0?clamp(delta/closing,0,1.6):0
        const offset=o.x+clamp(o.lateral*horizon,-.65,.65)
        const separation=Math.abs(offset-x)
        if(separation>2.8)continue
        const gap=delta>0?delta-Math.max(0,closing)*1.55:-delta-Math.max(0,-closing)*.75
        if(gap>19)continue
        const pressure=clamp((20-gap)/18,0,1)
        score+=pressure*(separation<2.16?14+(2.16-separation)*5:(2.8-separation)*4)
      }
      if(score<best){best=score;target=x}
    }
    // A free lane across another car is not reachable while side by side.
    // Reserve room for both cars during the lane change, including reaction time.
    for(const o of near){
      if(o.id>=2||Math.abs(o.s-c.s)>8+Math.abs(c.v-o.v)*.4)continue
      const dx=c.x-o.x
      if(Math.abs(dx)<.45)continue
      const room=2.29+Math.max(0,Math.sign(dx)*o.lateral)*.12
      target=dx>0?Math.max(target,o.x+room):Math.min(target,o.x-room)
    }
    return clamp(target,-5.15,5.15)
  }

  // A quicker commuter can use the inner part of the wide right lane to
  // pass a slower vehicle. Reserve the gap, signal and check it again before
  // moving. Stay on this side of the centre line and yield to the racers.
  function pass(c,all,near,track,heading,frame){
    if(c.passing!==null&&frame>=c.moveAt){
      const lead=near.find(o=>o.id===c.passing)
      if(!lead||c.s>lead.s+11)c.passing=null
      return
    }
    if(frame%12||c.model==='van'||c.s>track.length-110)return
    let lead
    for(const o of near){
      if(o.dir===1&&o.s>c.s&&(!lead||o.s<lead.s))lead=o
    }
    if(!lead||lead.id<2||lead.passing!==null||lead.cruise>c.cruise-3||lead.s-c.s>38||
      lead.x<3||c.x<2.9||Math.abs(heading(track,c.s+80)-heading(track,c.s))>.40){
      c.passing=null
      return
    }
    for(const o of all){
      if(o===c||o===lead)continue
      const gap=o.s-c.s
      const closing=Math.max(0,o.v-c.v)
      const racer=o.id<2&&gap>-(28+closing*2.75)&&gap<65
      const occupied=gap> -14&&gap<65&&(o.passing!=null||Math.abs(o.x-.95)<2.45)
      if(racer||occupied){c.passing=null;return}
    }
    if(c.passing!==lead.id){
      c.passing=lead.id
      c.moveAt=frame+30
    }
  }
  function drive(c,others,track,heading,dt,frame,cornerPlan){
    const driver=rivals[c.id],dir=c.dir
    const near=[]
    for(const o of others){
      if(o===c)continue
      const gap=(o.s-c.s)*dir
      if(gap> -45&&gap<160)near.push(o)
    }
    // Plan at 10 Hz. Drivers allow for response time and begin braking on
    // the approach, including when two corners follow in quick succession.
    if(frame%6===0||c.pace===undefined){
      const corner=(driver?driver.corner+track.id*.18:3.35)*track.grip
      const plan=cornerPlan(track,c.s,dir,c.v,corner,(driver?7.8:3.8)*track.grip,.76)
      c.pace=Math.min(c.cruise,plan.speed)
      if(driver){
        const ahead=c.s+Math.max(12,c.v*.72)
        const curve=(heading(track,ahead+10)-heading(track,ahead-10))/20
        c.target=racingLine(c,near,curve)
      }
    }
    let goal=c.pace
    let evasive=false
    if(!driver){
      // Ordinary traffic keeps right, giving an overtaking car extra room.
      let shoulder=0
      for(const o of near){
        if(o.id>=2)continue
        const gap=(o.s-c.s)*dir
        if(gap> -45&&gap<90&&dir*o.x>.55){
          shoulder=Math.max(shoulder,clamp((85-Math.abs(gap))/52,0,1))
        }
      }
      c.target=dir*(3.38+.17*Math.sin(c.s*.021+c.id)+shoulder*1.19)
      if(dir===1){
        pass(c,others,near,track,heading,frame)
        if(c.passing!==null&&frame>=c.moveAt)c.target=.99
      }
      if(dir===-1){
        const player=others[0],gap=c.s-player.s
        if(gap> -6&&gap<Math.max(35,1.45*(c.v+player.v))&&player.x< -1.1){
          // Leave an escape route when a driver is pinned against the rail.
          if(!c.evade)c.evade=player.x< -2.75?1:-1
          c.target=c.evade>0?Math.min(-.19,player.x+2.52):-5.12
          evasive=true
        }else c.evade=0
      }
    }
    const change=c.target-c.x
    c.signal=c.passing!==null&&frame<c.moveAt?-1:Math.abs(change)>1.1?Math.sign(change):0
    const maxSide=driver||evasive?4.5:1.7
    const steering=clamp(change*2,-maxSide,maxSide)
    c.lateral+=clamp(steering-c.lateral,-8*dt,8*dt)
    c.lateral=clamp(c.lateral,-c.v*.41,c.v*.41)
    c.x=clamp(c.x+c.lateral*dt,-5.18,5.18)
    // Anticipate the nearest slower vehicle, including a stopped player.
    for(const o of near){
      const gap=(o.s-c.s)*dir
      if(gap<=0||Math.abs(o.x-c.x)>2.22)continue
      const following=o.dir===dir
      if(!following&&gap>42)continue
      const headway=driver ? .21 : c.passing===o.id ? .35 : .8
      const safe=following?(driver?6:7)+c.v*headway:6
      const lead=following?o.v:0
      goal=Math.min(goal,Math.max(0,lead+(gap-safe)*(driver?1.05:.8)))
    }
    const power=driver?driver.power*(1-.62*(c.v/c.cruise)**2):2.25
    const a=clamp((goal-c.v)*1.65,driver?-11.2:-7.1,power)
    c.ax+=(a-c.ax)*dt*9
    // Give the brake lights a little hysteresis so a driver matching the
    // speed of traffic doesn't flash them every time the gap changes.
    if(c.ax<-.95)c.release=frame+14
    c.braking=c.ax<-.95||c.braking&&(c.ax<-.38||frame<c.release)
    c.v=Math.max(0,c.v+c.ax*dt)
    c.s+=c.v*dir*dt
  }

  // Resolve bumper contact longitudinally and sideswipes laterally. A single
  // sustained scrape must never generate a penalty every simulation frame.
  function contact(a,b,r){
    const ds=b.s-a.s,dx=b.x-a.x
    const depth=a.half+b.half-Math.abs(ds)
    const clearance=1.98+(a===r ? .62*Math.abs(r.slide) : 0)
    const width=clearance-Math.abs(dx)
    if(depth<=0||width<=0){
      if(a===r&&(depth<-.8||width<-.32))b.contact=false
      return
    }
    const rear=a.dir===b.dir&&depth<width&&Math.abs(ds)>2.1
    const trailing=ds*a.dir>0?a:b,front=trailing===a?b:a
    const bump=rear?trailing.v-front.v:Math.abs(a.lateral-b.lateral)
    const atFault=rear?trailing===r:b.dir<0||a.lateral*Math.sign(dx)>.1||ds>3.7
    const charge=a===r&&!b.contact&&!r.cooldown&&r.v>1&&atFault
    if(rear){
      const buffer=a.half+b.half+.012
      trailing.s=Math.max(trailing===r?0:-Infinity,front.s-buffer*trailing.dir)
      trailing.v=Math.min(trailing.v,front.v*.98)
    }else{
      const sign=dx>=0?1:-1
      const max=a===r?5.54-.62*Math.abs(r.slide):5.45
      // At a head-on impact, separate bumpers first and deflect over several
      // steps rather than teleporting a whole vehicle sideways in one tick.
      const headOn=a.dir!==b.dir&&a.dir*ds>2.1&&width>.18
      if(headOn){
        b.s=a.s+a.dir*(a.half+b.half-.001)
        b.v*=.56
      }
      const push=headOn ? .18 : width+.012
      const from=a.x
      a.x=clamp(a.x-sign*push*(a===r&&atFault ? .55 : .5),-max,max)
      b.x=clamp(b.x+sign*(push-Math.abs(a.x-from)),-5.45,5.45)
      const separation=Math.min(clearance,Math.abs(dx)+push)
      if(Math.abs(b.x-a.x)<separation){
        a.x=clamp(b.x-separation*sign,-max,max)
        b.x=a.x+separation*sign
      }
      if(sign*a.lateral>0)a.lateral*=-.28
      if(sign*b.lateral<0)b.lateral*=-.28
    }
    if(a!==r)return
    b.contact=true
    if(!charge)return
    r.hits++
    r.traffic.contacts++
    r.impact='Traffic'
    r.impactSide=Math.sign(dx)
    r.cooldown=.95
    r.v*=b.dir<0 ? .44 : rear ? .88 : clamp(.93-.018*bump,.7,.91)
    r.kick=r.pulse=0
    r.slide*=.2
    r.drifting=false
  }

  function step(r,track,heading,dt,cornerPlan,previous){
    const state=r.traffic,cars=state.cars
    const all=[r,...cars]
    // Record the fraction of a simulation step at which each car crossed.
    // Clamping the player's distance first would award every close tie to a rival.
    const crossing=(start,end)=>r.frame+(track.length-start)/(end-start)
    let incoming=r.s
    for(const c of cars){
      if(c.id<2)c.previous=c.s
      drive(c,all,track,heading,dt,r.frame,cornerPlan)
      if(c.dir<0)incoming=Math.max(incoming,c.s)
    }
    for(let i=0;i<cars.length;i++){
      const c=cars[i]
      for(let j=i+1;j<cars.length;j++){
        const b=cars[j]
        if(Math.abs(b.s-c.s)<5.3)contact(c,b,r)
      }
      contact(r,c,r)
      if(c.id<2&&!c.finish&&c.s>=track.length)c.finish=crossing(c.previous,c.s)
      if(c.id>=2&&c.dir===1&&!c.passed&&r.s>c.s+5){
        c.passed=true
        state.passes++
      }
    }
    if(r.s>=track.length)state.finish=crossing(previous,r.s)
    const ahead=c=>c.finish?(!state.finish||c.finish<state.finish):c.s>r.s
    state.place=1+Number(ahead(cars[0]))+Number(ahead(cars[1]))
    // The long rear view draws 315 m. Keep cars until they are outside
    // both that view and the mirror. Never recycle a rival.
    for(let i=cars.length-1;i>=2;i--){
      if(cars[i].s<r.s-330||cars[i].s>track.length+710)cars.splice(i,1)
    }
    if(incoming-r.s<320)spawn(state,incoming+160+choose(state,122),-1)
  }
  return {create,step,rivals,blindSpots}
})()
if(typeof module!=='undefined')module.exports=RoadTraffic
