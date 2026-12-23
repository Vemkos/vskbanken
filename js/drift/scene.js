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
      const base=488+layer*29
      for(let x=0;x<=3000;x++) {
        const d=Math.min(1,Math.abs(x-sx)/405)
        let h=(125+layer*8)*d
        for(let j=0;j<8;j++) h+=Math.sin(x*.013*2**j+phase*j+phase)*(10+d*62)*.56**j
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
        ctx.fillStyle=rise*(sx-x)>0?'#ffca9d27':'#061e3821'
        ctx.beginPath();ctx.moveTo(x,h);ctx.lineTo(x+4,h+rise);ctx.lineTo(x+30+random()*28,h+55+random()*100);ctx.fill()
        if(layer<3 && h<base-155+random()*21) {
          ctx.fillStyle=night?'#adcdfa58':'#fff3e1a0'
          ctx.beginPath();ctx.moveTo(x,h);ctx.lineTo(x+4,h+rise);ctx.lineTo(x+random()*22,h+random()*38);ctx.fill()
        }
      }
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
        const shore=6+3*Math.sin(s*.038)
        for(const k of [-1,1]){
          const bank=k<0||t.id===2||city
          band(s,k*5.96,k*6.1,.025,0xecdfc9)
          band(s,k*6.82,k*9,-.035,snow?0xc1d5df:night?0x252b39:0x5b6150)
          band(s,k*9,k*25,-.035,bank?(snow?0x869ab5:night?0x283041:0x3d5348):0x576979,2,bank?shore:-6)
          if(!bank)band(s,k*25,k*99,-6,night?0x354561:0x687f8c,2,-7)
          if(s%4===0){
            wall(s,k*6.65,.42,.68,night?0x415063:0x80858a,4)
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
          if(bank&&!city&&random()<.77){
            const d=10+random()*9, h=4+random()*10
            const root=point(s,k*d,(d-9)*shore/16-.65)
            const v=(a,y,b)=>({x:root.x+a,y:root.y+y,z:root.z+b})
            quad(v(-.14,0,0),v(.14,0,0),v(.14,h*.42,0),v(-.14,h*.42,0),0x392e30)
            for(let row=0;row<3;row++) {
              const w=h*(.215-.038*row),y=h*(.2+.185*row)
              const tip=v(0,y+h*.45,0)
              const leaf=j=>v(Math.cos(j*Math.PI/3)*w,y,Math.sin(j*Math.PI/3)*w)
              for(let j=0;j<6;j++)tri(leaf(j),leaf(j+1),tip,snow&&row>0?[0x899eba,0xb5ccdc][j%2]:[0x163836,0x1f4540,0x102a2b][(j+row)%3])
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
        batch.add(new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide,...params})))
      }
      build(pos,colors,3,'color',{vertexColors:true})
      build(surface,uv,2,'uv',{map:texture})
    }
  }
  let w=0,h=0
  function render(trackId,id,r,record,angle=0) {
    if(track?.id!==trackId)course(Drift.tracks[trackId])
    if(carId!==id){
      dispose(car);carId=id;car=makeCar(id);world.add(car)
    }
    if(w!==host.clientWidth||h!==host.clientHeight){
      w=host.clientWidth;h=host.clientHeight
      renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.5,Math.sqrt(2100000/(w*h))))
      renderer.setSize(w,h,false)
      camera.aspect=w/h
    }
    const mobile=w/h<1, s=r?r.s:10
    function place(model,d,x,yaw=0) {
      const p=point(d,x)
      model.position.set(p.x,p.y+.035,p.z)
      const pitch=Math.atan((Drift.height(track,d+1)-Drift.height(track,d-1))/2)
      model.rotation.set(pitch,-p.a+yaw,0,'YXZ')
    }
    place(car,s,r?r.x:0,r?-.38*r.slide-.009*r.lateral:angle)
    if(r) {
      car.rotation.z=-r.steer*.04*Math.min(1,r.v/22)
      car.animate(r)
    }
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
      eye=point(s-7.6,r.x*.86,3.12)
      aim=point(s+14,r.x*.7,.3)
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
    sky.style.transform='translateX('+(-50-(r?eye.a*14:0))+'%)'
    renderer.render(world,camera)
  }
  return {render}
}
