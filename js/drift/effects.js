'use strict'
// A short rolling strip per rear wheel. Only the last few metres are in view.
function tyreEffects(world,point){
  const T=THREE
  const marks=new T.BufferGeometry()
  const segments=48,coordinates=new T.BufferAttribute(new Float32Array(segments*2*6*3),3)
  coordinates.setUsage(T.DynamicDrawUsage)
  marks.setAttribute('position',coordinates)
  const streaks=new T.Mesh(marks,new T.MeshBasicMaterial({
    color:0x0b1117,transparent:true,opacity:.66,depthWrite:false,side:T.DoubleSide
  }))
  streaks.frustumCulled=false
  world.add(streaks)

  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=96
  const ctx=canvas.getContext('2d')
  for(let i=0;i<35;i++){
    const x=48+Math.sin(i*1.61)*i*.62,y=48+Math.cos(i*.47)*i*.62
    const radius=25-i*.35
    const gradient=ctx.createRadialGradient(x,y,0,x,y,radius)
    gradient.addColorStop(0,'#f8faff44')
    gradient.addColorStop(1,'#dce6ef00')
    ctx.fillStyle=gradient
    ctx.fillRect(0,0,96,96)
  }
  const texture=new T.CanvasTexture(canvas)
  const clouds=Array.from({length:22},()=>{
    const cloud=new T.Sprite(new T.SpriteMaterial({map:texture,depthWrite:false}))
    cloud.visible=false
    world.add(cloud)
    return cloud
  })
  let run,last,previous,head,count,emitted
  function clear(){
    previous=null
    head=count=0
    last=emitted=-10
    for(const cloud of clouds)cloud.visible=false
    marks.setDrawRange(0,0)
  }
  clear()
  return (r,yaw)=>{
    if(r!==run){clear();run=r}
    if(!r||last===r.frame)return
    const dt=(r.frame-last)/Drift.hz
    last=r.frame
    for(const cloud of clouds)if(cloud.visible){
      const age=(r.frame-cloud.userData.frame)/Drift.hz
      if(age>.64){cloud.visible=false;continue}
      cloud.position.y+=dt*.62
      cloud.position.x+=dt*cloud.userData.side*.66
      cloud.scale.setScalar(.83+age*3)
      cloud.material.opacity=cloud.userData.alpha*(1-age/.64)
    }
    if(!r.drifting){previous=null;return}
    const tyre=(x,above)=>point(r.s-1.4*Math.cos(yaw)-x*Math.sin(yaw),
      r.x+x*Math.cos(yaw)-1.4*Math.sin(yaw),above)
    const pair=[-1,1].map(side=>[tyre(side*.94-.128,.034),tyre(side*.94+.128,.034)])
    if(previous&&dt<.25){
      let i=head*12
      for(let j=0;j<2;j++){
        const [a,b]=previous[j],[c,d]=pair[j]
        for(const p of [a,b,c,c,b,d])coordinates.setXYZ(i++,p.x,p.y,p.z)
      }
      head=(head+1)%segments
      count=Math.min(segments,count+1)
      marks.setDrawRange(0,count*12)
      coordinates.needsUpdate=true
    }
    previous=pair
    if(r.frame-emitted<3)return
    emitted=r.frame
    for(const side of [-1,1]){
      const cloud=clouds.find(c=>!c.visible)
      if(!cloud)break
      const p=tyre(side*.98,.24)
      cloud.visible=true
      cloud.position.set(p.x,p.y,p.z)
      cloud.material.rotation=r.frame*.38
      cloud.material.opacity=.45*Math.abs(r.slide)
      cloud.userData={side,frame:r.frame,alpha:cloud.material.opacity}
      cloud.scale.setScalar(.83)
    }
  }
}

// Build once after a user gesture. Engine pitch follows crank speed, even on shifts.
function drivingAudio(){
  const ctx=new AudioContext()
  // Filter the full mix at the windscreen. The exhaust pulse is strongest
  // at the firing frequency, with a quieter component an octave below it.
  const cabin=ctx.createBiquadFilter()
  cabin.type='lowpass'
  cabin.frequency.value=15000
  cabin.Q.value=-4
  cabin.connect(ctx.destination)
  const motor=ctx.createOscillator(),engineLevel=ctx.createGain(),filter=ctx.createBiquadFilter()
  const harmonics=new Float32Array([0,.52,1,.28,.51,.16,.31,.11,.23,.06,.16,.08,.13,.05,.09,.04,.07,.03,.04])
  const wave=ctx.createPeriodicWave(new Float32Array(harmonics.length),harmonics)
  motor.setPeriodicWave(wave)
  filter.type='lowpass'
  engineLevel.gain.value=0
  motor.connect(filter).connect(engineLevel).connect(cabin)
  motor.start()
  const noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate)
  const samples=noise.getChannelData(0)
  for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
  const source=ctx.createBufferSource()
  source.buffer=noise
  source.loop=true
  function layer(q){
    const band=ctx.createBiquadFilter(),level=ctx.createGain()
    band.type='bandpass'
    band.Q.value=q
    level.gain.value=0
    source.connect(band).connect(level).connect(cabin)
    return {band,level}
  }
  const wind=layer(.65),tyre=layer(11),impact=layer(.54)
  const induction=layer(1.7),shift=layer(.89),road=layer(1.25)
  impact.band.frequency.value=154
  shift.band.frequency.value=175
  // Two distinct engines and one passing-air source per side. Reuse the nodes
  // even on long runs instead of creating a new audio graph at every encounter.
  const motors=[0,1].map(()=>{
    const osc=ctx.createOscillator(),pan=ctx.createStereoPanner(),level=ctx.createGain()
    osc.setPeriodicWave(wave)
    level.gain.value=0
    osc.connect(level).connect(pan).connect(cabin)
    osc.start()
    return {osc,pan,level}
  })
  const air=[-1,1].map(side=>{
    const pan=ctx.createStereoPanner(),rush=layer(1.45)
    pan.pan.value=side*.81
    rush.level.disconnect()
    rush.level.connect(pan).connect(cabin)
    return rush
  })
  source.start()
  return {
    resume:()=>ctx.resume(),
    update(r,inside=false){
      const change=(param,value)=>param.setTargetAtTime(value,ctx.currentTime,.045)
      const gain=(node,value)=>change(node.gain,r?value:0)
      const exterior=inside ? .56 : 1
      if(r){
        const cylinders=[4,4,5,6,8][r.car]
        const firing=r.rpm*cylinders/120
        change(cabin.frequency,inside?1750:15000)
        change(motor.frequency,firing*.5)
        change(filter.frequency,(290+r.throttle*755+firing*1.8)*(inside ? .77 : 1))
        change(induction.band.frequency,145+firing*1.42)
        change(road.band.frequency,95+3.2*r.v)
        change(wind.band.frequency,320+6.3*r.v)
        change(tyre.band.frequency,890+6*r.v+125*Math.abs(r.slide))
      }
      const power=r?r.throttle*(r.shift>0 ? .49 : 1):0
      const speed=r?.v||0
      const scrub=r?Drift.clamp((Math.max(r.load,Math.abs(r.roll))-.8)*3,0,1):0
      gain(engineLevel,.04+.092*power)
      gain(induction.level,.012+power*.093)
      gain(shift.level,r ? .21*(r.shift/.16)**3 : 0)
      gain(road.level,.00077*speed*(inside?1.4:1))
      gain(wind.level,exterior*.000019*speed**2)
      gain(tyre.level,exterior*(r?.drifting ? .38*Math.abs(r.slide) : .13*scrub*Math.min(1,speed/22)))
      gain(impact.level,r?.cooldown>.62 ? .48*((r.cooldown-.62)/.33)**3:0)
      const volume=[0,0],pitch=[0,0]
      if(r?.traffic){
        for(const c of r.traffic.cars){
          const dx=c.x-r.x,dz=c.s-r.s,dist=Math.hypot(dx,dz)
          const closing=(r.v-c.v*c.dir)*dz/Math.max(1,dist)
          const doppler=343/(343-Drift.clamp(closing,-90,90))
          const side=dx>0?1:0
          const whoosh=Math.min(1,Math.abs(r.v-c.v*c.dir)/55)/(1+(dist/6)**2)
          if(whoosh>volume[side]){volume[side]=whoosh;pitch[side]=doppler}
          if(c.id<2){
            const other=motors[c.id]
            const hz=(c.id===0?73:56)+c.v*2.4+(c.v%12)*5
            change(other.osc.frequency,.5*hz*doppler)
            change(other.pan.pan,Drift.clamp(dx/Math.max(4,dist),-1,1))
            gain(other.level,exterior*(c.braking ? .018 : .063)/(1+(dist/11)**2))
          }
        }
      }else for(const other of motors)gain(other.level,0)
      for(let i=0;i<2;i++){
        change(air[i].band.frequency,235+pitch[i]*528)
        gain(air[i].level,exterior*volume[i]*.32)
      }
    }
  }
}

// Ballistic sparks keep their world positions as the chase camera moves on.
function contactSparks(world,point){
  const T=THREE,n=30
  const geometry=new T.BufferGeometry()
  const coords=new T.BufferAttribute(new Float32Array(n*6),3).setUsage(T.DynamicDrawUsage)
  const colors=new T.BufferAttribute(new Float32Array(n*6),3)
  for(let i=0;i<n;i++){
    colors.setXYZ(i*2,1,.15,.015)
    colors.setXYZ(i*2+1,1,.85,.4)
  }
  geometry.setAttribute('position',coords)
  geometry.setAttribute('color',colors)
  const lines=new T.LineSegments(geometry,new T.LineBasicMaterial({
    vertexColors:true,transparent:true,blending:T.AdditiveBlending,depthWrite:false
  }))
  lines.frustumCulled=false
  lines.visible=false
  world.add(lines)
  let previous,from,start,speed,side,hit
  return r=>{
    if(previous!==r){previous=r;hit=0;from=null}
    lines.visible=false
    if(!r)return
    if(r.hits!==hit){
      hit=r.hits
      start=r.frame
      speed=r.v
      side=r.impactSide||1
      from=point(r.s+.7,r.x+side*.89,.54)
    }
    const age=(r.frame-start)/Drift.hz
    if(!from||age>.43)return
    lines.visible=true
    lines.material.opacity=1-age/.43
    for(let i=0;i<n;i++){
      const vx=-side*(2+5*Math.cos(i*12.41)),vy=1+3*Math.sin(i*3.93)
      const vz=speed*(.12+.47*Math.sin(i*2.3))
      for(let j=0;j<2;j++){
        const t=age+j*.018
        coords.setXYZ(i*2+j,from.x+t*(vx*Math.cos(from.a)+vz*Math.sin(from.a)),
          from.y+t*(vy-4.905*t),from.z+t*(vx*Math.sin(from.a)-vz*Math.cos(from.a)))
      }
    }
    coords.needsUpdate=true
  }
}
