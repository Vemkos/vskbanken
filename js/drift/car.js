'use strict'
// One instanced draw per vehicle. Each tyre turns about its own axle, with
// separate steering on the front pair. A metre of travel sets the rotation.
function makeWheels(parent,radius,offset,axle,spokes=5,compact=false){
  const T=THREE,pos=[],normals=[],colors=[],indices=[]
  function part(shape,color,x,angle=0){
    shape.rotateX(angle).translate(x,0,0)
    const rgb=new T.Color(color).toArray()
    for(const i of shape.index.array)indices.push(pos.length/3+i)
    for(let i=0;i<shape.attributes.position.count;i++)colors.push(...rgb)
    pos.push(...shape.attributes.position.array)
    normals.push(...shape.attributes.normal.array)
    shape.dispose()
  }
  const alloy=0xa8b2b7,black=0x10161e
  function disc(rad,width,x,color){
    part(new T.CylinderGeometry(rad,rad,width,compact?16:28).rotateZ(Math.PI/2),color,x)
  }
  const edge=compact ? .119 : .145
  disc(radius,edge*2,0,0x121316)
  disc(radius*.79,.025,edge+.003,alloy)
  disc(radius*.73,.027,edge+.005,black)
  if(!compact)disc(radius*.53,.028,edge+.01,alloy)
  disc(radius*.18,.05,edge+.032,black)
  disc(radius*.09,.025,edge+.052,alloy)
  for(let i=0;i<spokes;i++){
    const angle=i*Math.PI/spokes
    if(!compact)part(new T.BoxGeometry(.032,radius*1.5,.055),black,edge+.035,angle)
    part(new T.BoxGeometry(.014,radius*1.46,compact ? .028 : .015),alloy,edge+.052,angle+.045)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setIndex(indices)
  const material=new T.MeshStandardMaterial({vertexColors:true,metalness:.42,roughness:.48})
  const wheels=new T.InstancedMesh(geo,material,4)
  wheels.instanceMatrix.setUsage(T.DynamicDrawUsage)
  parent.add(wheels)
  const matrix=new T.Matrix4(),rotation=new T.Euler()
  function roll(distance,steering){
    for(let i=0;i<4;i++){
      const side=i%2?1:-1
      const turn=(side<0?Math.PI:0)+(i<2?steering:0)
      rotation.set(-side*distance/radius,turn,0,'YXZ')
      matrix.makeRotationFromEuler(rotation).setPosition(offset*side,radius,i<2?-axle:axle)
      wheels.setMatrixAt(i,matrix)
    }
    wheels.instanceMatrix.needsUpdate=true
  }
  roll(0,0)
  return roll
}

// Cross sections are in metres, from the front splitter to the tail.
function makeCar(id, ghost=false,driver=-1) {
  const T=THREE, spec=Drift.cars[id], root=new T.Group()
  const rival=RoadTraffic.rivals[driver]
  const body=new T.Group()
  root.add(body)
  const paint=new T.MeshStandardMaterial({color:rival?.paint??spec.paint,metalness:.48,roughness:.23})
  const trim=new T.MeshStandardMaterial({color:0x10161e,roughness:.32,metalness:.34})
  const glass=new T.MeshStandardMaterial({color:0x434f61,metalness:.9,roughness:.09,envMapIntensity:1.36})
  const alloy=new T.MeshStandardMaterial({color:0x9ba7a7,metalness:.64,roughness:.36})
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
      const half=[[.84,0],[.965,.09],[.995,.22],[1,.50],[.992,.68],[.97,.83],[.93,.918],[.84,.976],[.66,.995],[.38,1]]
      const ring=[...half.map(([x,y])=>[-x,y]),...half.reverse()]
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
  const round=id===1||id===2,carbon=id===4
  const tall=[0,.12,.085,-.016,-.079][id],tail=[1.62,1.12,1.32,1.58,1.76][id]
  const stripe=new T.MeshStandardMaterial({color:round?0xe5e8ef:0x15171b,roughness:.36,metalness:.18})
  const signal=[light(0x942227),light(0x942227)]
  shell([[-2.23,.79,.17,.54],[-2.15,.90,.15,.655],[-2.08,.94,.14,.69],[-1.68,1.001,.15,.795],
    [-1.45,1.017,.16,.83],[-.96,.976,.17,.85],[0,.94,.16,.79],[.61,.968,.16,.845],[.96,1.015,.16,.905],
    [1.45,1.04,.17,.93],[1.83,1.011,.17,.903],[2,.985,.17,.87],[2.135,.943,.241,.835],[2.17,.91,.28,.81]],paint)
  shell([[-1.01,.84,.73,.82],[-.33,.759,.73,1.26+tall],[.05,.749,.74,1.32+tall],[.62,.74,.74,1.315+tall],[tail,.845,.74,.89]],glass)
  shell([[-.355,.725,1.238+tall,1.28+tall],[0,.732,1.28+tall,1.35+tall],[.58,.72,1.274+tall,1.34+tall],[.73,.7,1.24+tall,1.295+tall]],carbon?trim:paint)
  if(carbon)for(let i=0;i<5;i++){
    const u=i/5
    box(0,1.21-u*.32,.81+u*.91,1.38+.09*u,.025,.114,trim).rotation.x=.29
  }
  function seam(points,radius,mat){
    const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
    mesh(new T.TubeGeometry(path,12,radius,5,false),mat)
  }
  const roll=makeWheels(root,.368,.942,1.402,carbon?7:round?4:5)
  for (const side of [-1,1]) {
    const post=box(.777*side,1.05+tall/2,-.685,.073,.065,.92,paint)
    post.rotation.x=-.587
    const rear=box(.771*side,1.065+tall/2,(tail+.61)/2,.109,.065,Math.hypot(tail-.61,.425+tall),paint)
    rear.rotation.x=Math.atan2(.425+tall,tail-.61)
    box(.76*side,1.03+tall/2,.39,.054,.5+tall,.072,trim)
    box(side*.95,.92,-.61,.29,.058,.055,trim)
    box(side*1.09,.96,-.63,.19,.104,.175,paint)
    box(side*.966,.187,0,.096,.097,2.13,trim)
    box(side*.966,.198,0,.106,.032,2.14,paint)
    box(side*.955,.679,.27,.035,.025,.212,alloy)
    seam([[side*.952,.76,.43],[side*.962,.55,.47],[side*.957,.26,.38],[side*.956,.23,-.44],[side*.975,.25,-.85],[side*.975,.77,-.88]],.008,trim)
    for(let i=0;i<4;i++)box(side*(.97+.009*i),.44,.67+i*.061,.026,.247,.036,trim).rotation.x=.38
    // Separate lamp housings, projector lenses and low side intakes.
    box(side*.609,.543,-2.202,.588,.143,.062,trim).rotation.x=-.44
    if(round){
      for(const x of [.545,.755]){
        mesh(new T.CircleGeometry(.055,16),headlight,side*x,.545,-2.248).rotation.y=Math.PI
        mesh(new T.TorusGeometry(.063,.008,4,20),alloy,side*x,.545,-2.246)
      }
    }else{
      box(side*.606,.582,-2.231,.536,.029,.021,headlight).rotation.z=.068*side
      box(side*.791,.537,-2.248,.182,.046,.018,headlight)
      box(side*.871,.548,-2.248,.027,.107,.02,headlight).rotation.z=-side*.24
      for(let j=0;j<3;j++)box(side*(.399+j*.082),.518,-2.255,.046,.038,.012,alloy)
    }
    box(side*.697,.324,-2.222,.297,.186,.067,trim).rotation.z=side*.06
    for(let i=0;i<3;i++)box(side*.698,.266+i*.056,-2.259,.269,.012,.019,carbon?paint:trim).rotation.x=-.35
    box(side*.822,.337,-2.259,.017,.122,.012,alloy)
    box(side*.552,.313,-2.258,.046,.258,.042,paint).rotation.z=side*.34
    seam([[side*.398,.829,-.976],[side*.481,.819,-1.426],[side*.518,.785,-1.68],[side*.452,.661,-2.095]],.007,trim)
    if(carbon||id===2)for(let i=0;i<3;i++){
      box(side*.381,.813-i*.012,-1.54-.084*i,.183,.021,.037,trim).rotation.x=-.16
    }
    if(round){
      for(const x of [.508,.766]){
        mesh(new T.CircleGeometry(.118,28),trim,x*side,.681,2.19)
        mesh(new T.TorusGeometry(.082,.025,7,28),brake,x*side,.681,2.197)
        mesh(new T.TorusGeometry(.092,.007,6,28),led,x*side,.681,2.217)
      }
    }else if(carbon){
      for(let i=0;i<3;i++){
        const x=(.47+i*.145)*side
        box(x,.663,2.198,.099,.133,.018,brake).rotation.z=-side*.37
        box(x,.663,2.211,.029,.116,.012,led).rotation.z=-side*.37
      }
    }else{
      box(side*.616,.694,2.194,.54,.073,.024,brake)
      box(side*.61,.715,2.213,.52,.012,.009,led)
      box(side*.847,.66,2.194,.075,.083,.025,brake).rotation.z=-side*.41
      for(let i=0;i<8;i++)box(side*(.401+i*.052),.669,2.212,.013,.025,.012,led).rotation.z=-side*.25
    }
    box(side*.771,.388,2.153,.222,.029,.072,signal[side>0?1:0])
    if(rival){
      box(.135*side,1.352+tall,.29,.194,.007,.586,stripe).rotation.x=.017
      box(.135*side,.769,-1.619,.194,.009,.948,stripe).rotation.x=-.185
      box(.135*side,.873,1.989,.194,.018,.269,stripe).rotation.x=.181
      box(.135*side,.773,2.17,.194,.098,.01,stripe)
    }
    for (const z of [-1.4,1.405]) {
      mesh(new T.TorusGeometry(.391,.036,8,28,Math.PI),paint,side*1.054,.363,z).rotation.y=Math.PI/2
      mesh(new T.TorusGeometry(.391,.017,6,28,Math.PI),trim,side*1.082,.351,z).rotation.y=Math.PI/2
    }
    for (let i=0;i<(round?1:2);i++) {
      const x=side*((carbon ? .19 : round ? .735 : .59)+i*.162)
      mesh(new T.CylinderGeometry(.075,.075,.142,16),alloy,x,.257,2.136).rotation.x=Math.PI/2
      mesh(new T.CircleGeometry(.057,16),trim,x,.257,2.209)
    }
  }
  box(0,.228,2.099,1.75,.162,.137,trim)
  box(0,.148,-2.122,1.9,.067,.367,trim)
  box(0,.173,-2.303,1.82,.018,.02,paint)
  box(0,.325,-2.236,1.034,.236,.054,trim)
  box(0,.512,-2.23,.685,.074,.023,trim)
  box(0,.521,-2.248,.123,.022,.015,alloy)
  for(let i=0;i<5;i++)box(0,.224+i*.043,-2.27,.96-.025*i,.011,.018,trim).rotation.x=-.48
  box(0,.677,2.155,1.79,round ? .214 : .171,.057,trim)
  if(!round)box(0,.685,2.187,1.63,.016,.015,brake)
  for(let i=0;i<6;i++)box(0,.273+i*.021,2.178,carbon?1.69:1.006,.012,.014,trim)
  for(const side of [-1,1])box(side*.847,.47,2.144,.129,.095,.026,trim).rotation.y=side*.3
  box(0,.87,2.04,1.848,.041,.136,trim)
  const stop=light(0x71141b)
  box(0,.891,2.097,.54,.024,.032,stop)
  for(let i=-2;i<=2;i++)box(i*.19,.173,2.138,.018,.099,.175,trim)
  box(0,.573,2.177,.152,.023,.012,alloy)
  box(0,.543,2.177,.078,.01,.012,alloy)
  if (id===2||id===3) {
    for(const side of [-1,1]) box(side*.61,.989,1.935,.048,.26,.107,trim)
    box(0,1.117,1.98,2.047,.046,.246,trim)
    for(const side of [-1,1])box(side*1.012,1.12,1.986,.026,.137,.298,paint)
  }else if(carbon){
    box(0,.926,2.025,1.934,.051,.22,trim).rotation.x=-.115
  }
  const plate=document.createElement('canvas')
  plate.width=256; plate.height=56
  const c=plate.getContext('2d')
  c.fillStyle='#e6e9db';c.fillRect(0,0,256,56)
  c.fillStyle='#17242a';c.font='bold 42px sans-serif';c.textAlign='center'
  c.fillText(rival?rival.name.toUpperCase()+'  0'+(driver+1):'ND  00'+(id+1),128,43)
  const tex=new T.CanvasTexture(plate)
  tex.colorSpace=T.SRGBColorSpace
  const registration=new T.MeshBasicMaterial({map:tex})
  mesh(new T.PlaneGeometry(.49,.11),registration,0,.464,2.178)
  mesh(new T.PlaneGeometry(.447,.098),registration,0,.354,-2.285).rotation.y=Math.PI
  const shade=document.createElement('canvas')
  shade.width=shade.height=96
  const pc=shade.getContext('2d'),g=pc.createRadialGradient(48,48,0,48,48,48)
  g.addColorStop(0,'#000208ff');g.addColorStop(.64,'#000209f1');g.addColorStop(1,'#02071100')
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
  function batch(group){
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
  batch(body)
  root.userData.indicate=(direction,phase)=>{
    for(let i=0;i<2;i++)signal[i].color.setHex(direction===2*i-1&&phase%42<20?0xffb339:0x941e29)
  }
  root.animate=(r)=>{
    const braking=r?.braking||r?.kick
    if(r)roll(r.s,-.32*r.steer+.42*r.slide)
    else roll(0,0)
    // Pitch and roll the sprung body independently of the contact patches.
    body.rotation.x=r?r.accel*.003:0
    body.rotation.z=r?r.roll*.042:0
    body.position.y=r?.v>1 ? .005*Math.sin(r.s*1.43):0
    brake.color.setHex(braking?0xff4941:0xcf1424)
    led.color.setHex(braking?0xffd4ac:0xff7863)
    stop.color.setHex(braking?0xff3526:0x71141b)
  }
  return root
}
