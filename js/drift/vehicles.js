'use strict'
// Traffic has its own body profiles and very few draw calls. Dimensions follow
// the same metre scale as the road, the player's car and the collision boxes.
function commuter(model) {
  const T=THREE,root=new T.Group()
  const [length,width,roof,belt,back,wheel]={
    saloon:[4.46,1.81,1.45,.90,1.49,.332],
    hatch:[3.96,1.78,1.5,.88,1.82,.316],
    estate:[4.68,1.87,1.57,.96,2.2,.35],
    van:[5.10,1.97,2.32,1.16,2.43,.376]
  }[model]
  const L=length/2,W=width/2,van=model==='van',sedan=model==='saloon'
  const paint=new T.MeshStandardMaterial({metalness:.52,roughness:.29})
  const trim=new T.MeshStandardMaterial({vertexColors:true,metalness:.52,roughness:.41})
  const led=new T.MeshBasicMaterial({vertexColors:true})
  const dark=0x111820,glass=0x203040,chrome=0xb1bdc4
  const batches=new Map()
  function add(shape,material,color,x=0,y=0,z=0,rx=0,ry=0,rz=0){
    const batch=batches.get(material)||{pos:[],normal:[],rgb:[],idx:[]}
    batches.set(material,batch)
    shape.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z)
    const offset=batch.pos.length/3
    for(const i of shape.index.array)batch.idx.push(i+offset)
    batch.pos.push(...shape.attributes.position.array)
    batch.normal.push(...shape.attributes.normal.array)
    if(material.vertexColors){
      const rgb=new T.Color(color).toArray()
      for(let i=0;i<shape.attributes.position.count;i++)batch.rgb.push(...rgb)
    }
    shape.dispose()
  }
  const box=(m,col,x,y,z,w,h,d,rx,ry,rz)=>add(new T.BoxGeometry(w,h,d),m,col,x,y,z,rx,ry,rz)
  function shell(body,m,col){
    const pos=[],idx=[]
    const ring=[[-.88,0],[-.98,.1],[-1,.55],[-.98,.78],[-.9,.96],[-.69,1],[.69,1],[.9,.96],[.98,.78],[1,.55],[.98,.1],[.88,0]]
    const n=ring.length
    for(const [z,w,base,top] of body){
      const first=pos.length/3
      for(const [u,v] of ring)pos.push(u*w,base+v*(top-base),z)
      if(first)for(let i=0;i<n;i++){
        const a=first+i,b=first+(i+1)%n
        idx.push(a-n,a,b-n,b-n,a,b)
      }
    }
    const end=pos.length/3-n
    for(let i=1;i<n-1;i++)idx.push(0,i,i+1,end,end+i+1,end+i)
    const shape=new T.BufferGeometry()
    shape.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    shape.setIndex(idx);shape.computeVertexNormals()
    add(shape,m,col)
  }
  shell([[-L,W*.88,.21,belt*.76],[-L+.19,W,.16,belt*.87],[-L+.72,W,.16,belt*.98],
    [-.78,W,.17,belt],[.35,W*.98,.16,belt],[L-.65,W,.16,belt*1.06],
    [L-.16,W,.18,belt*1.04],[L,W*.92,.22,belt*.92]],paint)
  const front=van?-1.62:-1.16,topFront=van?-.94:-.38,topRear=sedan ? .65 : back-.29
  shell([[front,W*.92,belt*.89,belt],[topFront,W*.85,belt*.88,roof-.05],
    [0,W*.86,belt*.88,roof],[topRear,W*.86,belt*.88,roof-.05],
    [back,W*.96,belt*.9,belt*1.04]],trim,glass)
  shell([[topFront-.07,W*.82,roof-.09,roof-.02],[0,W*.82,roof-.04,roof+.02],
    [topRear+.1,W*.83,roof-.11,roof-.012]],paint)
  if(van){
    box(paint,0,0,(belt+roof)/2-.04,.91,1.83,roof-belt+.01,3.20)
    box(trim,dark,0,1.55,L-.04,.02,1.3,.016)
    box(trim,glass,0,1.71,L-.03,1.42,.6,.035)
  }
  const axle=L-(van ? .85 : .78)
  root.userData.roll=makeWheels(root,wheel,W-.073,axle,5,true)
  for(const side of [-1,1]){
    // Windscreen pillars and quarter lights.
    for(const [z,top] of [[front,topFront],[back,topRear]]){
      const h=roof-belt-.055
      box(paint,0,side*W*.80,belt+h/2,(z+top)*.5,.082,Math.hypot(h,top-z),.10,Math.atan2(top-z,h))
    }
    box(trim,dark,side*W*.85,(belt+roof)/2,van?-.66:.24,.055,roof-belt-.03,.09)
    box(paint,0,side*(W+.04),belt+.13,-.86,.2,.1,.21)
    box(trim,chrome,side*W*.986,belt-.133,.05,.026,.037,.22)
    box(trim,dark,side*W,.188,.03,.044,.105,2.3)
    if(model==='estate')box(trim,chrome,side*.57,roof+.062,.65,.052,.05,1.85)
    const x=side*W*.68
    box(trim,dark,x,belt*.65,-L+.025,W*.55,.17,.109)
    box(led,0xfff5df,x,belt*.68,-L-.036,W*.46,.061,.02)
    box(led,0xfff2cf,x*1.2,belt*.61,-L-.034,.07,.072,.02)
    box(trim,dark,x,belt*.75,L-.025,W*.54,.19,.092)
    box(led,0xff2925,x,belt*.78,L+.029,W*.5,.072,.024)
    box(led,0xe30d18,x*1.25,belt*.68,L+.027,.081,.15,.023)
    box(led,0xfe3a29,x*1.12,.33,L+.018,.19,.026,.02)
  }
  box(trim,dark,0,belt*.47,-L-.005,.94,belt*.32,.037)
  for(const dir of [-1,1]){
    box(trim,dark,0,.24,dir*(L-.03),width*.91,.108,.145)
    box(trim,0xe1e7dc,0,.465,dir*(L+.038),.46,.106,.016)
  }
  for(const [material,b] of batches){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(b.pos,3))
    geo.setAttribute('normal',new T.Float32BufferAttribute(b.normal,3))
    if(material.vertexColors)geo.setAttribute('color',new T.Float32BufferAttribute(b.rgb,3))
    geo.setIndex(b.idx)
    root.add(new T.Mesh(geo,material))
  }
  root.userData.paint=paint
  root.userData.lightHeight=belt*.75
  return root
}

// Keep only as many models as the busiest visible stretch uses, then reuse them.
function createFleet(world){
  const T=THREE,pool=[],lamps=Array.from({length:5},()=>new T.Vector4(0,-999,0,0))
  function texture(shadow){
    const c=document.createElement('canvas')
    c.width=c.height=128
    const ctx=c.getContext('2d')
    const g=ctx.createRadialGradient(64,64,0,64,64,64)
    const levels=shadow?[[0,1],[.53,.94],[.85,.20],[1,0]]:[[0,1],[.05,.84],[.23,.25],[.56,.062],[1,0]]
    for(const [rad,a] of levels)g.addColorStop(rad,'rgba(255,255,255,'+a+')')
    ctx.fillStyle=g;ctx.fillRect(0,0,128,128)
    if(!shadow){
      const line=ctx.createLinearGradient(0,0,128,0)
      line.addColorStop(0,'#ffffff00');line.addColorStop(.5,'#ffffffaa');line.addColorStop(1,'#ffffff00')
      ctx.fillStyle=line;ctx.fillRect(0,63,128,2)
    }
    return new T.CanvasTexture(c)
  }
  const bloom=texture(false),shadow=texture(true)
  const contact=new T.MeshBasicMaterial({map:shadow,color:0x05080f,transparent:true,depthWrite:false})
  const material=new T.SpriteMaterial({map:bloom,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
  function allocate(c){
    const rival=c.id<2, model=rival?makeCar(c.id?2:4,false,c.id):commuter(c.model)
    if(!rival){
      const shade=new T.Mesh(new T.PlaneGeometry(3.36,c.half*2+1.7),contact)
      shade.rotation.x=-Math.PI/2;shade.position.y=.02;model.add(shade)
    }
    const glow=material.clone()
    const flares=[new T.Sprite(glow),new T.Sprite(glow)]
    const indicator=new T.Sprite(material.clone())
    indicator.material.color.setHex(0xff9414)
    indicator.scale.set(1.28,.77,1)
    model.add(...flares,indicator)
    world.add(model)
    const entry={type:c.model,model,glow,flares,indicator}
    pool.push(entry)
    return entry
  }
  function draw(c,distance,place,night,frame,front){
    const entry=pool.find(e=>!e.model.visible&&e.type===c.model)||allocate(c)
    const {model,glow,flares,indicator}=entry
    model.visible=true
    if(model.userData.paint)model.userData.paint.color.setHex(c.paint)
    const yaw=Math.atan2(c.lateral,Math.max(5,c.v))*c.dir
    place(model,c.s,c.x,-yaw,c.dir)
    if(c.id<2)model.animate({s:c.s,v:c.v,steer:yaw,roll:-yaw,slide:0,accel:c.ax,braking:c.braking})
    else if(distance<60)model.userData.roll(c.s*c.dir,-yaw*.23)
    const brightness=(night?1:.48)*(front&&c.dir>0 ? .55 : front?1:c.braking?1.3:.59)
    glow.color.setHex(front?0xffefc7:0xff1826)
    glow.opacity=brightness
    for(const [i,f] of flares.entries()){
      f.visible=distance<140
      if(!f.visible)continue
      f.position.set((i?1:-1)*.64,model.userData.lightHeight||(front ? .59 : .68),front?-c.half-.12:c.half+.12)
      const radius=(front?1.85:1.36)*(night?1.38:.85)*(1+Math.max(0,distance)*.014)
      f.scale.set(radius*1.6,radius,1)
    }
    const phase=frame+c.id*11
    if(c.id<2)model.userData.indicate(c.signal,phase)
    indicator.visible=!!c.signal&&distance<80&&phase%42<20
    if(indicator.visible)indicator.position.set(c.dir*c.signal*.78,front ? .55 : model.userData.lightHeight||.38,front?-c.half-.14:c.half+.14)
  }
  function render(r,place,track,detail,street,rear){
    for(const entry of pool)entry.model.visible=false
    for(const lamp of lamps)lamp.y=-999
    if(!street)return
    const cars=r?r.traffic.cars:preview
    const s=r?r.s:10
    const sign=rear?-1:1
    const visible=cars.filter(c=>{
      const distance=sign*(c.s-s)
      return distance>-6&&distance<(detail?315:215)&&c.s<track.length+420
    })
    visible.sort((a,b)=>sign*(a.s-b.s))
    let i=0
    for(const c of visible){
      const distance=sign*(c.s-s)
      if(r&&distance< -2&&Math.abs(c.x-r.x)<1.6)continue
      draw(c,distance,place,track.id>=3,r?.frame||0,c.dir*sign<0)
      if(i<lamps.length&&distance<110)lamps[i++].set(c.x,c.s,c.dir*sign,c.braking?1:.38)
    }
  }
  const preview=RoadTraffic.rivals.map((r,id)=>({...r,id,s:id?24:16.9,x:id?2.9:2.02,v:0,ax:0,lateral:0,dir:1,half:2.2}))
  return {render,lamps,bloom}
}
