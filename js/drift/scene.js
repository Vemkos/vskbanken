'use strict'
function createScene(host) {
  const T=THREE
  const world=new T.Scene(),camera=new T.PerspectiveCamera(55,1,.08,540)
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'})
  renderer.setClearColor(0,0)
  const sky=document.createElement('canvas')
  sky.width=3000;sky.height=1080
  host.append(sky,renderer.domElement)
  const ctx=sky.getContext('2d')
  const sun=new T.DirectionalLight(0xffe5bd,2.7)
  sun.position.set(8,7,-8)
  const ambient=new T.HemisphereLight(0xeaf4ff,0xa3a2af,2.25)
  world.add(sun,ambient)
  const sunset=['#f6a068','#f4c28f','#ffdeaa','#8c93c1','#ff8980']
  let seed=1
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  function background(id) {
    const night=id>=3
    const horizon=sunset[id]
    const g=ctx.createLinearGradient(0,0,0,670)
    g.addColorStop(0,night?'#070f25':id===2?'#2b6486':'#314d70')
    g.addColorStop(.47,night?'#30497a':'#95b4c0')
    g.addColorStop(.82,horizon)
    g.addColorStop(1,'#ffe5be')
    ctx.fillStyle=g;ctx.fillRect(0,0,3000,1080)
    if(night) for(let j=0;j<500;j++){
      ctx.fillStyle='rgba(230,248,255,'+random()+')'
      ctx.fillRect(random()*3000,random()*400,2,2)
    }
    for(let j=0;j<150;j++){
      const x=random()*3000,y=100+random()*380
      ctx.fillStyle=night?'#96d8ff0a':'#ffd3ae27'
      ctx.beginPath();ctx.ellipse(x,y,30+random()*210,1+random()*4,-.06,0,7);ctx.fill()
    }
    if(id===3) for(let x=0;x<3000;x+=2) {
      const y=220+72*Math.sin(x*.006)+31*Math.cos(x*.012)
      const a=ctx.createLinearGradient(x,y-180,x,y+38)
      a.addColorStop(0,'#45ffed00');a.addColorStop(.78,'#45ffed77');a.addColorStop(1,'#45ffed00')
      ctx.fillStyle=a;ctx.fillRect(x,y-180,2,224)
    }
    const sx=1830,sy=414
    const glow=ctx.createRadialGradient(sx,sy,16,sx,sy,370)
    glow.addColorStop(0,night?'#eaefffdd':'#ffefa0ff')
    glow.addColorStop(.26,night?'#adcfff35':'#ffbc796d')
    glow.addColorStop(1,'#ffaf7100')
    ctx.fillStyle=glow;ctx.fillRect(0,0,3000,1080)
    ctx.fillStyle=night?'#d2e9ff':'#fffadb'
    ctx.beginPath();ctx.arc(sx,sy,night?20:37,0,7);ctx.fill()
    // Layered ridges with rock faces, snow lines and atmospheric haze.
    for(let layer=0;layer<5;layer++) {
      const phase=random()*7, profile=[]
      const base=496+layer*30
      for(let x=0;x<=3000;x++) {
        const d=Math.min(1,Math.abs(x-sx)/405)
        let h=(125+layer*8)*d
        for(let j=0;j<8;j++) h+=Math.sin(x*.009*2**j+phase*j+phase)*(10+d*65)*.49**j
        profile.push(base-h)
      }
      const shade=ctx.createLinearGradient(0,base-165,0,660)
      const rock=['#83798c','#67687d','#435369','#324a59','#173441'][layer]
      shade.addColorStop(0,rock);shade.addColorStop(1,night?'#23283f':'#bd9e92')
      ctx.fillStyle=shade
      ctx.beginPath();ctx.moveTo(0,1080)
      for(let x=0;x<3000;x++)ctx.lineTo(x,profile[x])
      ctx.lineTo(3000,1080);ctx.closePath();ctx.fill()
      for(let x=0;x<2996;x+=3) {
        const h=profile[x],rise=profile[x+3]-h
        ctx.fillStyle=rise*(sx-x)>0?'#ffca9d1b':'#061e381c'
        ctx.beginPath();ctx.moveTo(x,h);ctx.lineTo(x+4,h+rise);ctx.lineTo(x+9+random()*16,h+52+random()*75);ctx.fill()
        if(layer<3 && h<base-155+random()*21) {
          ctx.fillStyle=night?'#adcdfa58':'#fff3e1a0'
          ctx.beginPath();ctx.moveTo(x,h);ctx.lineTo(x+4,h+rise);ctx.lineTo(x+random()*22,h+random()*38);ctx.fill()
        }
      }
    }
    // Mirror the actual ridgeline. A horizontal ripple grows with viewing angle.
    const waterline=498
    const water=ctx.createLinearGradient(0,waterline,0,995)
    water.addColorStop(0,night?'#414e70':'#9eb1bb')
    water.addColorStop(.33,night?'#192c4c':'#497388')
    water.addColorStop(1,night?'#111b37':'#213c53')
    ctx.fillStyle=water
    ctx.fillRect(0,waterline,3000,1080-waterline)
    const reflection=document.createElement('canvas')
    reflection.width=sky.width
    reflection.height=waterline
    reflection.getContext('2d').drawImage(sky,0,0)
    ctx.globalAlpha=.54
    for(let y=0;y<415;y+=2){
      const offset=(random()-.5)*(.15*y+2)
      ctx.drawImage(reflection,0,waterline-y-2,3000,2,offset,waterline+y,3000,2)
    }
    ctx.globalAlpha=1
    for(let i=0;i<14500;i++){
      const y=420*random()**2,x=random()*3000
      ctx.fillStyle=Math.abs(x-sx)<(32+y*.38)*random()?(night?'#f8faff77':'#fff5ca99'):i%2?'#061e342e':'#e2f4ff38'
      ctx.fillRect(x,waterline+y,2+random()*(9+y*.16),.5+y*.005)
    }
    if(night){ctx.fillStyle='#08183354';ctx.fillRect(0,0,3000,1080)}
    world.fog=new T.FogExp2(night?0x485174:id===1?0xbcc1bc:0xcfae9a,id===1?.006:.004)
    sun.intensity=night?.9:2.55
    ambient.intensity=night?1.55:2.15
  }
  // A lightweight sky reflection for the paint, windscreen and alloy.
  const env=document.createElement('canvas')
  env.width=512;env.height=256
  const ec=env.getContext('2d'),eg=ec.createLinearGradient(0,0,0,256)
  for(const [n,c] of [[0,'#658bb2'],[.33,'#fafaff'],[.45,'#ffd6a3'],[.5,'#363754'],[.6,'#1c2838'],[1,'#778797']])eg.addColorStop(n,c)
  ec.fillStyle=eg;ec.fillRect(0,0,512,256)
  ec.fillStyle='#ffffff';ec.fillRect(30,12,80,98);ec.fillRect(220,45,14,101)
  const tex=new T.CanvasTexture(env)
  tex.mapping=T.EquirectangularReflectionMapping
  tex.colorSpace=T.SRGBColorSpace
  world.environment=tex
  let car,ghost,ghostId,road,track,carId
  let points=[]
  function dispose(group) {
    if(!group)return
    world.remove(group)
    group.traverse(obj=>{
      obj.geometry?.dispose()
      obj.material?.map?.dispose()
      obj.material?.dispose()
    })
  }
  function point(s,x=0,y=0) {
    const i=Math.floor(s),a=points[i+50],b=points[i+51],v=s-i
    const ang=a.a+(b.a-a.a)*v
    return {x:a.x+(b.x-a.x)*v+Math.cos(ang)*x,y:Drift.height(track,s)+y,z:a.z+(b.z-a.z)*v+Math.sin(ang)*x,a:ang}
  }
  // Atlas of four conifers, generated once per route. Crossed planes keep the
  // needle silhouettes from disappearing as the camera passes each tree.
  function conifers(snow){
    const canvas=document.createElement('canvas')
    canvas.width=1024;canvas.height=512
    const c=canvas.getContext('2d')
    for(let n=0;n<4;n++){
      c.save()
      c.translate(n*256+128,0)
      const palette=[
        ['#101f20','#173433','#224540','#3a5948','#738360'],
        ['#0d1f21','#1c3437','#21403b','#345249','#5f7462'],
        ['#0f241f','#1b3932','#284538','#475e42','#8a9058'],
        ['#14272c','#1a3032','#284743','#425c53','#768565']
      ][n]
      c.fillStyle=snow?'#182536':'#342d28'
      c.beginPath()
      c.moveTo(-5,512);c.lineTo(0,12);c.lineTo(5,512);c.fill()
      const length=440-random()*85
      for(let i=100;i>0;i--){
        const level=i/100,y=7+length*level
        const span=(10+106*level**.74)*(.45+.55*random())
        const side=random()>.5?1:-1
        const rise=level*42-18+random()*24
        for(const k of [side,-side]){
          const width=span*(.55+.45*random())
          const lit=k>0?1:0
          const branch=y+random()*8
          c.fillStyle=palette[lit]
          c.beginPath()
          c.moveTo(0,branch-9)
          c.lineTo(k*width,branch+rise)
          c.lineTo(0,branch+22)
          c.fill()
          // Smaller branches end in uneven drooping sprays.
          for(let j=0;j<24;j++){
            const u=j/24,x=k*width*u,h=branch+u*rise
            const size=(.5+random())*(19-10*u)
            const tone=lit+Math.floor(random()*3)
            c.fillStyle=palette[tone]
            c.beginPath()
            c.moveTo(x,h-5)
            c.lineTo(x+k*(5+random()*13),h+size)
            c.lineTo(x+k*1,h+size*.7)
            c.lineTo(x-k*6,h+size*1.13)
            c.fill()
            c.fillStyle=snow?(lit?'#c8d4e0':'#809ab6'):palette[tone+1]
            c.beginPath()
            c.moveTo(x-4,h);c.lineTo(x+2,h-8*random());c.lineTo(x+k*10,h+size*.5)
            c.fill()
          }
        }
      }
      c.restore()
    }
    const map=new T.CanvasTexture(canvas)
    map.colorSpace=T.SRGBColorSpace
    return map
  }
  function hillside(snow){
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=256
    const c=canvas.getContext('2d')
    c.fillStyle=snow?'#afc3d6':'#48513a'
    c.fillRect(0,0,256,256)
    for(const scale of [52,19,5,1]){
      for(let i=0;i<45000/(scale*scale);i++){
        c.fillStyle=random()<.5?(snow?'#ffffff2a':'#c0aa6526'):'#07182b3c'
        c.fillRect(random()*256,random()*256,scale*(.5+random()),scale*(.3+random()))
      }
    }
    const g=c.createLinearGradient(0,0,0,256)
    g.addColorStop(0,'#081a26aa');g.addColorStop(.88,'#11252073');g.addColorStop(1,'#bba96e22')
    c.fillStyle=g;c.fillRect(0,0,256,256)
    const map=new T.CanvasTexture(canvas)
    map.colorSpace=T.SRGBColorSpace
    map.wrapS=T.RepeatWrapping
    return map
  }
  // Surface UVs encode road coordinates in metres. Project lights into that
  // space to follow hills without a pair of full-scene shadow maps on phones.
  const lights={value:new T.Vector4()}
  function roadLights(shader){
    shader.uniforms.lamps=lights
    shader.fragmentShader='uniform vec4 lamps;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      float roadX=vMapUv.x*14.0-7.0;
      float roadS=vMapUv.y*14.0;
      float d=roadS-lamps.y;
      float side=abs(roadX-lamps.x-d*lamps.z);
      float beam=1.0-smoothstep(0.23,1.0,abs(side-0.7)/(0.8+max(0.0,d)*0.36));
      beam*=smoothstep(1.8,5.0,d)*(1.0-smoothstep(6.0,42.0,d));
      float tail=1.0-smoothstep(0.0,1.35,abs(side-0.67));
      tail*=smoothstep(-5.2,-2.2,d)*(1.0-smoothstep(-2.2,-1.6,d));
      vec2 street=vec2(roadX+4.0,mod(roadS+12.0,24.0)-12.0);
      diffuseColor.rgb*=1.0+beam*vec3(4.1,4.7,4.9)+vec3(2.3,1.6,0.6)*exp(-dot(street,street)*0.027);
      diffuseColor.rgb+=vec3(0.048,0.002,0.001)*tail*(0.25+lamps.w);
    `)
  }
  function course(t) {
    track=t
    seed=671+t.id*71
    background(t.id)
    dispose(road)
    road=new T.Group();world.add(road)
    points=[]
    let x=0,z=0
    for(let s=-50;s<=t.length+510;s++){
      const a=Drift.heading(t,s)
      points.push({x,z,a})
      x+=Math.sin(a);z-=Math.cos(a)
    }
    const night=t.id>=3,snow=t.id===3,city=t.id===4
    const trees=city?null:conifers(snow),grass=city?null:hillside(snow)
    const slope=s=>5.4+2.6*Math.sin(s*.038)+.82*Math.sin(s*.22)
    const asphalt=document.createElement('canvas')
    asphalt.width=asphalt.height=512
    const c=asphalt.getContext('2d')
    c.fillStyle=night?'#232637':'#41444c';c.fillRect(0,0,512,512)
    for(let i=0;i<55000;i++) {
      c.fillStyle=random()>.5?'#ffffff18':'#0000002e'
      c.fillRect(random()*512,random()*512,1.6,1.6)
    }
    for(let i=0;i<700;i++){
      c.fillStyle='#090c1905'
      c.fillRect([98,166,341,410][i%4]+random()*33,random()*512,2,240)
    }
    const verge=c.createLinearGradient(0,0,512,0)
    for(const offset of [0,1]){
      verge.addColorStop(offset,'#060c17c9')
      verge.addColorStop(offset ? .89 : .11,'#05071400')
    }
    c.fillStyle=verge;c.fillRect(0,0,512,512)
    const texture=new T.CanvasTexture(asphalt)
    texture.wrapT=T.RepeatWrapping;texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4
    const cache=new Map()
    function color(v){
      if(!cache.has(v)) cache.set(v,new T.Color(v).toArray())
      return cache.get(v)
    }
    for(let start=-30;start<t.length+460;start+=100){
      const batch=new T.Group();road.add(batch);batch.userData.s=start
      const pos=[],colors=[],surface=[],uv=[]
      const pines=[],pineUV=[],terrain=[],terrainUV=[]
      function mapped(vertices,coords,corners,u0,u1){
        for(const i of [0,1,2,2,3,0]){
          const p=corners[i]
          vertices.push(p.x,p.y,p.z)
          coords.push(i===0||i===3?u0:u1,i>=2?1:0)
        }
      }
      function tri(a,b,d,col){
        pos.push(a.x,a.y,a.z,b.x,b.y,b.z,d.x,d.y,d.z)
        const rgb=color(col);colors.push(...rgb,...rgb,...rgb)
      }
      function quad(a,b,d,e,col){tri(a,b,d,col);tri(d,e,a,col)}
      function band(s,l,r,h,col,len=2,h2=h){
        quad(point(s,l,h),point(s,r,h2),point(s+len,r,h2),point(s+len,l,h),col)
      }
      function wall(s,w,h,k,col,len){
        quad(point(s,w,h),point(s+len,w,h),point(s+len,w,k),point(s,w,k),col)
      }
      for(let s=start;s<start+100;s+=2){
        for(const [ds,f] of [[0,0],[0,1],[2,1],[2,1],[2,0],[0,0]]) {
          const p=point(s+ds,14*f-7)
          surface.push(p.x,p.y,p.z);uv.push(f,(s+ds)/14)
        }
        if(s%8===0)band(s,-.07,.07,.025,0xe6b453,3.5)
        for(const k of [-1,1]){
          const bank=k<0||t.id===2||city
          band(s,k*5.96,k*6.1,.025,0xecdfc9)
          band(s,k*6.82,k*9,-.035,snow?0xc1d5df:night?0x252b39:0x5b6150)
          if(bank&&!city) {
            mapped(terrain,terrainUV,[
              point(s,k*9,-.035),point(s+2,k*9,-.035),
              point(s+2,k*25,slope(s+2)),point(s,k*25,slope(s))
            ],s/14,(s+2)/14)
          }else if(city)band(s,k*9,k*25,-.035,0x222e39)
          else{
            const bottom=d=>point(d,k*16,-6-t.id*3-Drift.height(t,d))
            quad(point(s,k*9,-.035),point(s+2,k*9,-.035),bottom(s+2),bottom(s),night?0x26384b:0x404c46)
          }
          if(s%4===0){
            wall(s,k*6.65,.42,.68,night?0x415063:0x80858a,4)
            wall(s,k*6.63,.48,.535,night?0x182837:0x505760,4)
            wall(s,k*6.63,.57,.62,night?0x64759e:0xbabcb7,4)
            band(s,k*6.57,k*6.76,.68,night?0x958e91:0xd6c7ad,4)
            wall(s,k*6.72,0,.68,0x363d46,.18)
          }
          if(s%14===0){
            wall(s,k*6.59,.58,1.09,0xf7f1e1,.135)
            quad(point(s,k*6.48,.88),point(s,k*6.7,.88),point(s,k*6.7,1.02),point(s,k*6.48,1.02),0xff582a)
          }
          if(city&&s%12===0) {
            const d=11+random()*3, h=8+random()*28
            wall(s,k*d,0,h,0x172438,10)
            quad(point(s,k*d),point(s,k*(d+8)),point(s,k*(d+8),h),point(s,k*d,h),0x25344d)
            for(let y=3;y<h-1;y+=2.8)for(let n=0;n<4;n++)if(random()<.6)wall(s+n*2.4,k*(d-.08),y,y+.94,random()<.5?0xf5b673:0x76b3c9,1.35)
          }
          if(bank&&!city){
            for(const row of [0,1]){
              if(random()<(row?.2:.4))continue
              const d=10+row*7+random()*6,h=5+row*3+random()*9
              const root=point(s,k*d,(d-9)*slope(s)/16-.50)
              const index=Math.floor(random()*4)
              const width=h*(.18+.092*random())
              for(const side of [-1,1]){
                const angle=side*.64
                const v=(n,y)=>({x:root.x+n*Math.cos(angle)*width,y:root.y+y,z:root.z+n*Math.sin(angle)*width})
                mapped(pines,pineUV,[v(-1,0),v(1,0),v(1,h),v(-1,h)],index/4+.002,(index+1)/4-.002)
              }
            }
          }
        }
        if((city||snow)&&s%24===0){
          wall(s,-6.9,0,7,0x111c2b,.2)
          quad(point(s,-7,7),point(s,-4,7),point(s,-4,7.19),point(s,-7,7.19),0xffc586)
        }
        if(s===t.length||s===Math.round(t.length/4)*Math.round(s/(t.length/4))&&s>0&&s<t.length) {
          for(let k of [-1,1]) {
            quad(point(s,k*6.05,0),point(s,k*6.47,0),point(s,k*6.47,6),point(s,k*6.05,6),0xdcff51)
          }
          for(let i=0;i<24;i++) for(let j=0;j<2;j++){
            const x=-6.48+i*.54,h=5+j*.54
            const col=(i+j)%2?0x10171f:0xf5f6e8
            quad(point(s,x,h),point(s,x+.54,h),point(s,x+.54,h+.54),point(s,x,h+.54),col)
            if(s===t.length) band(s+j*.54,x,x+.54,.036,col,.54)
          }
        }
      }
      function build(vertices,attribute,size,name,params){
        const geo=new T.BufferGeometry()
        geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
        geo.setAttribute(name,new T.Float32BufferAttribute(attribute,size))
        const material=new T.MeshBasicMaterial({side:T.DoubleSide,...params})
        if(night&&params.map===texture)material.onBeforeCompile=roadLights
        batch.add(new T.Mesh(geo,material))
      }
      build(pos,colors,3,'color',{vertexColors:true})
      build(surface,uv,2,'uv',{map:texture})
      if(!city){
        build(terrain,terrainUV,2,'uv',{map:grass,color:night?0x8395bb:0xffffff})
        build(pines,pineUV,2,'uv',{map:trees,alphaTest:.42,color:night?0xaabddd:0xffffff})
      }
    }
  }
  const effects=tyreEffects(world,point)
  let w=0,h=0,resolution=1,slowSeconds=0,lastDraw=0
  function fitView(driving){
    const now=performance.now(),dt=(now-lastDraw)/1000
    lastDraw=now
    let scale=resolution
    if(!driving||w!==host.clientWidth||h!==host.clientHeight){
      scale=1
      slowSeconds=0
    }else if(dt<.25){
      // After sustained slow frames, reduce only the 3D buffer. The HUD and
      // buttons stay at native resolution. Restore full detail in the menu.
      slowSeconds=Math.max(0,slowSeconds+(dt>.041?dt:-2*dt))
      if(slowSeconds>1.3){
        scale=Math.max(.70,scale*.82)
        slowSeconds=0
      }
    }
    if(scale===resolution&&w===host.clientWidth&&h===host.clientHeight)return
    resolution=scale
    w=host.clientWidth
    h=host.clientHeight
    renderer.setPixelRatio(resolution*Math.min(window.devicePixelRatio,1.5,Math.sqrt(2100000/(w*h))))
    renderer.setSize(w,h,false)
    camera.aspect=w/h
  }
  function render(trackId,id,r,record,angle=0) {
    if(track?.id!==trackId)course(Drift.tracks[trackId])
    if(carId!==id){
      dispose(car);carId=id;car=makeCar(id);world.add(car)
    }
    fitView(!!r)
    const mobile=w/h<1, s=r?r.s:10
    function place(model,d,x,yaw=0) {
      const p=point(d,x)
      model.position.set(p.x,p.y+.035,p.z)
      const pitch=Math.atan((Drift.height(track,d+1)-Drift.height(track,d-1))/2)
      model.rotation.set(pitch,-p.a+yaw,0,'YXZ')
    }
    const yaw=r?Math.atan2(r.lateral,Math.max(9,r.v))*.65+r.slide*.59:-angle
    lights.value.set(r?.x||0,s,Math.tan(yaw),r?.braking||r?.kick?1:0)
    place(car,s,r?r.x:0,-yaw)
    car.animate(r)
    effects(r,yaw)
    if(record&&r&&ghostId!==record.car){
      dispose(ghost)
      ghostId=record.car
      ghost=makeCar(ghostId,true)
      world.add(ghost)
    }
    if(ghost){
      ghost.visible=false
      if(record&&r) {
        const k=Math.floor(r.frame/6),u=r.frame/6-k
        const trace=record.ghost
        if(2*k<trace.length) {
          const coord=j=>((k?trace[2*k-2+j]:0)*(1-u)+trace[2*k+j]*u)/100
          const d=coord(0)
          if(d>r.s+3.6&&d<r.s+160){place(ghost,d,coord(1));ghost.visible=true}
        }
      }
    }
    for(const b of road.children)b.visible=b.userData.s<s+400&&b.userData.s>s-120
    let eye,aim
    if(r){
      eye=point(s-7.6,r.x*.87-.56*r.slide,3.12-.012*r.accel)
      aim=point(s+14,r.x*.7+1.3*r.slide,.3)
      camera.fov=(mobile?74:57)+r.v*.13
      if(r.cooldown>.78)eye.y+=.08*Math.sin(r.frame*2)
    }else{
      eye=point(s-(mobile?5.1:7.25),mobile?-4.25:-6.15,1.57)
      aim=point(s,mobile?0:-1.49,mobile?1.14:.87)
      camera.fov=mobile?Math.min(93,45/camera.aspect):Math.max(31,49/camera.aspect)
    }
    camera.updateProjectionMatrix()
    camera.position.set(eye.x,eye.y,eye.z)
    camera.lookAt(aim.x,aim.y,aim.z)
    const horizon=.5+(aim.y-eye.y)/(2*Math.hypot(eye.x-aim.x,eye.z-aim.z)*Math.tan(camera.fov*Math.PI/360))
    const offset=Drift.clamp(horizon-.46,-.19,.165)
    sky.style.transform='translate3d('+(-50-(r?eye.a*14:0))+'%,'+offset*h+'px,0)'
    renderer.render(world,camera)
  }
  return {render}
}
