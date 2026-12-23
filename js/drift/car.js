'use strict'
// Cross sections are in metres, from the front splitter to the tail.
function makeCar(id, ghost=false) {
  const T=THREE, spec=Drift.cars[id], root=new T.Group()
  const body=new T.Group()
  root.add(body)
  const paint=new T.MeshStandardMaterial({color:spec.paint,metalness:.5,roughness:.26})
  const trim=new T.MeshStandardMaterial({color:0x13191e,roughness:.42})
  const glass=new T.MeshStandardMaterial({color:0x19293b,metalness:.85,roughness:.16})
  const alloy=new T.MeshStandardMaterial({color:0x9ba7a7,metalness:.64,roughness:.36})
  const tyre=new T.MeshStandardMaterial({color:0x151619,roughness:.88})
  const light=c=>new T.MeshBasicMaterial({color:c})
  const brake=light(0xff2532), led=light(0xff9475), headlight=light(0xfff4cd)
  function mesh(shape,mat,x=0,y=0,z=0,parent=body) {
    const m=new T.Mesh(shape,mat)
    m.position.set(x,y,z)
    parent.add(m)
    return m
  }
  function box(x,y,z,w,h,d,mat,parent) {
    return mesh(new T.BoxGeometry(w,h,d),mat,x,y,z,parent)
  }
  function shell(sections,mat) {
    const pts=[],idx=[]
    let n
    sections.forEach(([z,w,base,top],i)=>{
      const h=top-base
      const ring=[[-.84,0],[-1,.22],[-.995,.66],[-.91,.93],[-.63,1],[.63,1],[.91,.93],[.995,.66],[1,.22],[.84,0]]
      n=ring.length
      for(const [a,b] of ring) pts.push(a*w,base+b*h,z)
      if(i) for(let j=0;j<n;j++) {
        const a=(i-1)*n+j,b=(i-1)*n+(j+1)%n
        idx.push(a,a+n,b,b,a+n,b+n)
      }
    })
    const end=pts.length/3-n
    for(let i=1;i<n-1;i++) idx.push(0,i,i+1,end,end+i+1,end+i)
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(pts,3))
    geo.setIndex(idx)
    geo.computeVertexNormals()
    return mesh(geo,mat)
  }
  const tall=id===1?.12:id===2?.085:0
  const tail=id===1?1.1:id===2?1.43:1.62
  shell([[-2.23,.79,.17,.54],[-2.08,.94,.14,.69],[-1.45,1.01,.16,.83],[-.96,.97,.17,.85],[0,.94,.16,.79],[.96,1.015,.16,.91],[1.5,1.035,.17,.92],[2,.985,.17,.87],[2.17,.91,.28,.81]],paint)
  shell([[-1.01,.84,.73,.82],[-.33,.759,.73,1.26+tall],[.05,.749,.74,1.32+tall],[.62,.74,.74,1.315+tall],[tail,.845,.74,.89]],glass)
  shell([[-.355,.725,1.238+tall,1.28+tall],[0,.732,1.28+tall,1.35+tall],[.58,.72,1.274+tall,1.34+tall],[.73,.7,1.24+tall,1.295+tall]],id===4?trim:paint)
  const wheels=[]
  for (const side of [-1,1]) {
    const post=box(.777*side,1.05+tall/2,-.685,.073,.065,.92,paint)
    post.rotation.x=-.587
    const rear=box(.771*side,1.065+tall/2,(tail+.61)/2,.109,.065,Math.hypot(tail-.61,.425+tall),paint)
    rear.rotation.x=Math.atan2(.425+tall,tail-.61)
    box(.76*side,1.03+tall/2,.39,.054,.5+tall,.072,trim)
    box(side*.95,.92,-.61,.29,.058,.055,trim)
    box(side*1.09,.96,-.63,.19,.104,.175,paint)
    box(side*.966,.187,0,.096,.097,2.13,trim)
    box(side*.961,.412,.7,.04,.29,.38,trim).rotation.x=.38
    box(side*.615,.585,-2.155,.57,.088,.058,headlight).rotation.x=-.52
    box(side*.61,.682,2.168,.565,.105,.044,brake)
    box(side*.61,.693,2.194,.51,.023,.009,led)
    box(side*.854,.64,2.184,.061,.094,.025,brake)
    box(side*.81,.395,2.15,.192,.036,.059,brake)
    for (const z of [-1.4,1.405]) {
      const wheel=new T.Group()
      root.add(wheel)
      wheel.position.set(side*.942,.368,z)
      wheels.push(wheel)
      function disc(rad,width,x,mat) {
        const m=mesh(new T.CylinderGeometry(rad,rad,width,28),mat,x*side,0,0,wheel)
        m.rotation.z=Math.PI/2
      }
      disc(.368,.29,0,tyre)
      disc(.29,.025,.148,alloy)
      disc(.269,.027,.15,trim)
      disc(.209,.028,.155,alloy)
      disc(.066,.05,.177,trim)
      for(let i=0;i<5;i++) box(side*.18,0,0,.035,.55,.036,trim,wheel).rotation.x=i*Math.PI/5
    }
    for (let i=0;i<2;i++) {
      const x=side*(.59+i*.162)
      mesh(new T.CylinderGeometry(.075,.075,.142,16),alloy,x,.257,2.136).rotation.x=Math.PI/2
      mesh(new T.CircleGeometry(.057,16),trim,x,.257,2.209)
    }
  }
  box(0,.228,2.099,1.75,.162,.137,trim)
  box(0,.166,-2.122,1.875,.085,.28,trim)
  box(0,.677,2.155,1.79,.15,.057,trim)
  box(0,.679,2.187,1.63,.016,.015,brake)
  box(0,.87,2.04,1.848,.041,.136,trim)
  const stop=light(0x71141b)
  box(0,.891,2.097,.54,.024,.032,stop)
  for(let i=-2;i<=2;i++)box(i*.19,.173,2.138,.018,.099,.175,trim)
  box(0,.573,2.177,.152,.023,.012,alloy)
  box(0,.543,2.177,.078,.01,.012,alloy)
  if (id>=2) {
    for(const side of [-1,1]) box(side*.61,.989,1.935,.048,.26,.107,trim)
    box(0,1.117,1.98,2.047,.046,.246,trim)
  }
  const plate=document.createElement('canvas')
  plate.width=256; plate.height=56
  const c=plate.getContext('2d')
  c.fillStyle='#e6e9db';c.fillRect(0,0,256,56)
  c.fillStyle='#17242a';c.font='bold 42px sans-serif';c.textAlign='center'
  c.fillText('ND  00'+(id+1),128,43)
  const tex=new T.CanvasTexture(plate)
  tex.colorSpace=T.SRGBColorSpace
  mesh(new T.PlaneGeometry(.49,.11),new T.MeshBasicMaterial({map:tex}),0,.464,2.178)
  const shade=document.createElement('canvas')
  shade.width=shade.height=96
  const pc=shade.getContext('2d'),g=pc.createRadialGradient(48,48,0,48,48,48)
  g.addColorStop(0,'#020711ff');g.addColorStop(.56,'#020711cf');g.addColorStop(1,'#02071100')
  pc.fillStyle=g;pc.fillRect(0,0,96,96)
  mesh(new T.PlaneGeometry(3.7,6.45),new T.MeshBasicMaterial({map:new T.CanvasTexture(shade),transparent:true,depthWrite:false}),.13,.028,.14,root).rotation.x=-Math.PI/2
  if(ghost) {
    const tint=new T.MeshBasicMaterial({color:0xb5faff,transparent:true,opacity:.15,depthWrite:false})
    root.traverse(m=>{
      if(m.material) {
        m.material.map?.dispose()
        m.material.dispose()
        m.material=tint
      }
    })
  }
  // Batch rigid parts once. Wheels and suspension still move independently.
  for(const group of [body,...wheels]){
    const batches=new Map()
    for(const part of group.children){
      if(part.material.map)continue
      if(!batches.has(part.material))batches.set(part.material,[])
      batches.get(part.material).push(part)
    }
    for(const [material,parts] of batches){
      if(parts.length===1)continue
      const positions=[],normals=[],indices=[]
      for(const part of parts){
        part.updateMatrix()
        const shape=part.geometry.applyMatrix4(part.matrix)
        const base=positions.length/3
        for(const i of shape.index.array)indices.push(base+i)
        positions.push(...shape.attributes.position.array)
        normals.push(...shape.attributes.normal.array)
        group.remove(part)
        shape.dispose()
      }
      const shape=new T.BufferGeometry()
      shape.setAttribute('position',new T.Float32BufferAttribute(positions,3))
      shape.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
      shape.setIndex(indices)
      mesh(shape,material,0,0,0,group)
    }
  }
  root.animate=(r)=>{
    const braking=r?.braking||r?.kick
    for(const w of wheels) {
      const steer=w.position.z<0&&r ? -.32*r.steer+.42*r.slide : 0
      w.rotation.set(r?-r.s/.368:0,steer,0,'YXZ')
    }
    // Pitch and roll the sprung body independently of the contact patches.
    body.rotation.x=r?r.accel*.003:0
    body.rotation.z=r?r.roll*.042:0
    body.position.y=r?.v>1?.005*Math.sin(r.s*1.43):0
    brake.color.setHex(braking?0xff4941:0xcf1424)
    led.color.setHex(braking?0xffd4ac:0xff7863)
    stop.color.setHex(braking?0xff3526:0x71141b)
  }
  return root
}
