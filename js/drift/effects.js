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
  const motor=ctx.createOscillator(),engineLevel=ctx.createGain(),filter=ctx.createBiquadFilter()
  const harmonics=new Float32Array([0,1,.46,.24,.19,.12,.18,.11,.08,.03,.03])
  motor.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(harmonics.length),harmonics))
  filter.type='lowpass'
  engineLevel.gain.value=0
  motor.connect(filter).connect(engineLevel).connect(ctx.destination)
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
    source.connect(band).connect(level).connect(ctx.destination)
    return {band,level}
  }
  const wind=layer(.65),tyre=layer(11)
  source.start()
  return {
    resume:()=>ctx.resume(),
    update(r){
      const change=(param,value)=>param.setTargetAtTime(value,ctx.currentTime,.045)
      const gain=(node,value)=>change(node.gain,r?value:0)
      if(r){
        const cylinders=[4,4,5,6,8][r.car]
        change(motor.frequency,r.rpm*cylinders/120)
        change(filter.frequency,270+r.throttle*660+r.rpm*.056)
        change(wind.band.frequency,320+5*r.v)
        change(tyre.band.frequency,890+6*r.v+125*Math.abs(r.slide))
      }
      gain(engineLevel,.03+.084*(r?.throttle||0))
      gain(wind.level,.0011*(r?.v||0))
      gain(tyre.level,r?.drifting?.35*Math.abs(r.slide):0)
    }
  }
}
