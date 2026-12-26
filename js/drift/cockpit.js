'use strict'
// Driver's eye coordinates, in metres. The interior gets a short clipping
// range so the moving wheel, gauge glass and dashboard can sit close together.
function createCockpit(){
  const T=THREE,interior=new T.Scene(),eye=new T.PerspectiveCamera(60,1,.035,4)
  const shell=new T.Group(),wheel=new T.Group(),mount=new T.Group(),mirror=new T.Group()
  interior.add(shell)
  shell.add(mount,mirror)
  mount.add(wheel)
  const light=new T.HemisphereLight(0xf1f6ff,0x657895,1.2)
  const key=new T.DirectionalLight(0xffd7aa,2.4)
  key.position.set(-3,7,-2)
  interior.add(light,key)

  const solid=(color,metalness,roughness)=>new T.MeshStandardMaterial({color,metalness,roughness})
  const lit=color=>new T.MeshBasicMaterial({color})
  const rubber=solid(0x10151b,.06,.75),vinyl=solid(0x222932,.12,.57)
  const hide=solid(0x262d34,.07,.72),recess=solid(0x06090c,.04,.62)
  const satin=solid(0x737e89,.69,.34),silver=solid(0xc0c6cc,.78,.22)
  const trim=solid(0x343c45,.58,.37),accent=lit(0xdcff52),backlight=lit(0xb5ced5)
  const paint=solid(0x157e71,.59,.15)
  paint.envMapIntensity=1.35
  function mesh(parent,geo,m,x,y,z){
    const obj=new T.Mesh(geo,m)
    obj.position.set(x,y,z)
    parent.add(obj)
    return obj
  }
  const box=(p,m,x,y,z,w,h,d)=>mesh(p,new T.BoxGeometry(w,h,d),m,x,y,z)
  function rounded(p,m,x,y,z,w,h,d,r){
    const l=-w/2,b=-h/2,t=h/2,a=w/2,path=new T.Shape()
    path.moveTo(l+r,b)
    path.lineTo(a-r,b);path.quadraticCurveTo(a,b,a,b+r)
    path.lineTo(a,t-r);path.quadraticCurveTo(a,t,a-r,t)
    path.lineTo(l+r,t);path.quadraticCurveTo(l,t,l,t-r)
    path.lineTo(l,b+r);path.quadraticCurveTo(l,b,l+r,b)
    const shape=new T.ExtrudeGeometry(path,{depth:d,curveSegments:4,bevelEnabled:false})
    return mesh(p,shape,m,x,y,z-d/2)
  }
  function line(p,m,points,radius){
    const path=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)))
    mesh(p,new T.TubeGeometry(path,Math.max(4,5*points.length),radius,8),m,0,0,0)
  }

  // A crowned bonnet with two pressed ridges and curved shut lines.
  function bonnet(x,t){
    const u=Math.abs(x)
    const ridge=.037*Math.exp(-((u-.78)**2)/.013)
    const y=-.231-.012*t-.045*t*t-.02*u*u-.052*u**10+ridge
    return [.28+x*(.98-.086*t),y,-1.04-t*(1.21-.17*u**4)]
  }
  const skin=new T.PlaneGeometry(2,1,72,16)
  for(let i=0;i<17;i++)for(let j=0;j<73;j++){
    skin.attributes.position.setXYZ(i*73+j,...bonnet(j/36-1,1-i/16))
  }
  skin.computeVertexNormals()
  mesh(shell,skin,paint,0,0,0)
  // The top pad wraps down past the vents and around the column. Keep a
  // recessed opening between the steering rim and the bottom of the LCD.
  box(shell,vinyl,.24,-.39,-1.02,1.9,.395,.30)
  box(shell,rubber,.24,-.478,-.72,1.9,.33,.24)
  box(shell,recess,.28,-.205,-1.105,1.86,.028,.135)
  const roof=new T.Group()
  const warnings=[]
  shell.add(roof)
  box(roof,rubber,.20,.38,-.58,2.1,.13,.22).rotation.x=.10
  box(roof,vinyl,.20,.46,-.58,2.1,.12,.23).rotation.x=.11
  for(const side of [-1,1]){
    const seam=Array.from({length:10},(_,i)=>bonnet(side*.68,i/9))
    line(shell,recess,seam,.0024)
    line(shell,rubber,[[.28+side*.69,-.194,-1.132],[.28+side*.34,-.188,-1.14],[.28,-.19,-1.13]],.007)
    const dash=new T.Group()
    shell.add(dash)
    dash.position.set(side*.235,0,-.715)
    dash.rotation.y=side*-.11
    rounded(dash,vinyl,.48*side,-.283,-.13,.96,.188,.235,.032)
    rounded(dash,rubber,.477*side,-.366,-.076,.96,.19,.152,.029)
    for(const [m,y,r] of [[satin,-.288,.008],[trim,-.294,.009],[accent,-.305,.0013]]){
      line(dash,m,[[0,y-.012,.009],[side*.16,y,.009],[side*.39,y+.025,.011],[side*.9,y+.036,.03]],r)
    }
    for(let i=0;i<34;i++)box(dash,backlight,side*(.022+i*.014),-.20,-.0115,.006,.0007,.0009)
    batch(dash)
    // The side lamps are set in the dash so they remain in view on narrow
    // phones, where neither outside mirror fits in the driver's field of view.
    const lamp=new T.Group(),amber=lit(0xffbf47)
    shell.add(lamp)
    lamp.position.set(side*.292,-.18,-.731)
    rounded(lamp,recess,0,0,0,.069,.036,.015,.01)
    rounded(lamp,amber,-side*.012,0,.008,.018,.027,.003,.004)
    box(lamp,recess,-side*.012,.002,.01,.014,.012,.002)
    for(let i=0;i<2;i++){
      const x=side*(.005+i*.01)
      line(lamp,amber,[[x,-.008,.01],[x+side*.005,0,.01],[x,.008,.01]],.0019)
    }
    batch(lamp)
    warnings.push(amber)
    const x=side<0?-.51:.92
    // Extend the door below the side window even on ultrawide displays.
    box(shell,rubber,x,-.51,-.52,.176,.62,.85)
    line(shell,vinyl,[[x,-.178,-.893],[x,-.17,-.74],[x,-.149,-.48],[x,-.123,-.12]],.035)
    line(shell,silver,[[x-side*.06,-.17,-.86],[x-side*.06,-.18,-.63],[x-side*.06,-.16,-.33]],.004)
    for(const [m,dx,r] of [[recess,0,.06],[vinyl,.018,.055],[satin,-.039,.003]]){
      line(shell,m,[[x+side*dx,-.38,-1.04],[x+side*dx,-.11,-.927],
        [x*.96+side*dx,.176,-.61],[x*.86+side*dx,.36,-.394]],r)
    }
    const vent=side*.333
    rounded(shell,satin,vent,-.244,-.715,.147,.072,.012,.021)
    rounded(shell,recess,vent,-.244,-.706,.141,.065,.012,.017)
    for(let i=-2;i<=2;i++)box(shell,trim,vent,-.244+i*.010,-.696,.129,.003,.014).rotation.x=-.31
    rounded(shell,silver,vent,-.244,-.686,.036,.008,.008,.003)
  }
  const visor=[[-.255,-.242,-.764],[-.232,-.171,-.79],[-.16,-.145,-.819],[0,-.143,-.82],[.16,-.145,-.819],[.232,-.171,-.79],[.255,-.242,-.764]]
  line(shell,vinyl,visor,.022)
  line(shell,trim,visor.map(([x,y,z])=>[x,y+.004,z+.022]),.0028)
  rounded(shell,recess,0,-.244,-.845,.456,.187,.052,.046)
  rounded(shell,satin,0,-.237,-.814,.397,.147,.013,.022)
  rounded(shell,recess,0,-.237,-.805,.392,.143,.009,.021)

  // The wheel rotates around the column. Paddles stay on the column.
  mount.position.set(0,-.288,-.555)
  mount.rotation.x=-.17
  for(const side of [-1,1]){
    rounded(mount,satin,side*.123,.029,-.061,.038,.137,.012,.015).rotation.z=-side*.22
    box(mount,backlight,side*.111,.074,-.051,.014,.002,.003)
    if(side===1)box(mount,backlight,.111,.074,-.051,.002,.014,.003)
    const arm=box(mount,rubber,side*.149,.014,-.098,.155,.021,.023)
    arm.rotation.z=side*.08
    rounded(mount,trim,side*.209,.019,-.094,.065,.029,.036,.011)
    for(let j=0;j<4;j++)box(mount,backlight,side*(.188+j*.007),.019,-.075,.0015,.014,.0015)
  }
  function ring(m,rad,thick,z=0,start=0,arc=Math.PI*2,edges=80){
    mesh(wheel,new T.TorusGeometry(rad,thick,12,edges,arc),m,0,0,z).rotation.z=start
  }
  ring(hide,.19,.0225)
  ring(trim,.174,.003,.016)
  ring(accent,.19,.0233,0,Math.PI/2-.035,.07,5)
  for(let i=0;i<78;i++){
    const a=i*Math.PI/39
    box(wheel,trim,.182*Math.cos(a),.182*Math.sin(a),.021,.0011,.008,.0014).rotation.z=a
  }
  for(const side of [-1,1]){
    ring(rubber,.186,.026,0,(side<0?Math.PI:0)-.5,1,22)
    for(let j=0;j<4;j++)ring(vinyl,.187,.0263,0,(side<0?Math.PI:0)-.26+j*.145,.024,3)
    rounded(wheel,satin,side*.112,-.006,.001,.153,.058,.026,.014).rotation.z=side*.07
    rounded(wheel,rubber,side*.114,-.006,.012,.137,.049,.018,.014).rotation.z=side*.07
    for(let i=0;i<3;i++){
      const x=side*(.091+i*.026)
      rounded(wheel,trim,x,-.004,.022,.022,.025,.005,.004)
      box(wheel,backlight,x,-.004,.025,.010,.0015,.002)
    }
    box(wheel,backlight,side*.091,-.004,.025,.0015,.010,.002)
    line(wheel,satin,[[side*.061,-.026,.016],[side*.03,-.078,.011],[side*.015,-.17,.003]],.012)
  }
  rounded(wheel,hide,0,0,.012,.155,.127,.046,.049)
  rounded(wheel,rubber,0,.002,.038,.145,.116,.011,.047)
  ring(silver,.040,.0025,.046)
  for(let i=-1;i<=1;i++)box(wheel,accent,i*.015,0,.047,.008,.033,.002).rotation.z=-.39

  // A single draw per material for each rigid assembly.
  function batch(parent){
    const groups=new Map()
    for(const part of parent.children){
      if(!part.isMesh)continue
      if(!groups.has(part.material))groups.set(part.material,[])
      groups.get(part.material).push(part)
    }
    for(const [m,parts] of groups){
      if(parts.length<2)continue
      const pos=[],normal=[],index=[]
      for(const part of parts){
        part.updateMatrix()
        const g=part.geometry.applyMatrix4(part.matrix)
        const start=pos.length/3
        if(g.index)for(const n of g.index.array)index.push(n+start)
        else for(let i=0;i<g.attributes.position.count;i++)index.push(start+i)
        pos.push(...g.attributes.position.array)
        normal.push(...g.attributes.normal.array)
        g.dispose()
        parent.remove(part)
      }
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
      g.setAttribute('normal',new T.Float32BufferAttribute(normal,3))
      g.setIndex(index)
      mesh(parent,g,m,0,0,0)
    }
  }
  for(const group of [shell,mount,wheel])batch(group)
  const panel=document.createElement('canvas')
  panel.width=896;panel.height=288
  const ctx=panel.getContext('2d'),lcd=new T.CanvasTexture(panel)
  lcd.colorSpace=T.SRGBColorSpace
  lcd.generateMipmaps=false
  lcd.minFilter=T.LinearFilter
  mesh(shell,new T.PlaneGeometry(.367,.122),new T.MeshBasicMaterial({map:lcd}),0,-.237,-.798)

  // A live, laterally reversed render target. The housing is outside the
  // road scene, so the mirror can never recursively draw itself.
  const glass=new T.WebGLRenderTarget(432,112,{depthBuffer:true})
  glass.texture.repeat.x=-1
  glass.texture.offset.x=1
  const rearCamera=new T.PerspectiveCamera(25,432/112,.16,310)
  rounded(mirror,recess,0,0,0,.301,.091,.024,.017)
  rounded(mirror,trim,0,0,.012,.294,.084,.006,.014)
  box(mirror,rubber,0,.201,-.008,.025,.35,.02)
  mesh(mirror,new T.PlaneGeometry(.28,.073),new T.MeshBasicMaterial({map:glass.texture}),0,0,.016)

  function gauge(r){
    const stroke=(color,width,radius,from,to)=>{
      ctx.lineWidth=width
      ctx.strokeStyle=color
      ctx.beginPath()
      ctx.arc(181,167,radius,from,to)
      ctx.stroke()
    }
    const label=(value,x,y,px,color='#ffffff')=>{
      ctx.font='bold '+px+'px Arial'
      ctx.textAlign='center'
      ctx.fillStyle=color
      ctx.fillText(value,x,y)
    }
    const lime='#dcff52',grey='#95adb8'
    ctx.fillStyle='#040c11';ctx.fillRect(0,0,panel.width,panel.height)
    const from=.84*Math.PI,arc=1.32*Math.PI
    stroke('#25363e',19,130,from,from+arc)
    stroke('#d53440',19,130,from+arc*.88,from+arc)
    stroke(r.rpm>6300?'#ff7967':lime,18,130,from,from+arc*r.rpm/7200)
    for(let i=0;i<29;i++)stroke('#07151e',21,130,from+arc*i/28,from+arc*i/28+.011)
    label(Math.round(r.rpm/50)*50,181,172,65)
    label('RPM',181,209,29,grey)
    label(Math.round(r.v*3.6),450,183,151)
    label('KM/H',450,238,34,grey)
    label('GEAR',697,73,31,grey)
    label(r.gear,697,184,108,lime)
    for(const [x,value,color] of [[795,r.throttle,lime],[823,r.brake,'#ff806c']]){
      ctx.fillStyle='#24313b';ctx.fillRect(x,52,16,141)
      ctx.fillStyle=color;ctx.fillRect(x,193-141*value,16,141*value)
    }
    label(r.drifting?'DRIFT':r.braking?'BRAKE':Drift.cars[r.car].drive,721,242,31,r.braking?'#ff9673':grey)
    lcd.needsUpdate=true
  }

  let run,painted=-1,reflected=-1
  function update(r,track,aspect,environment,reduce){
    if(run!==r){run=r;painted=reflected=-1}
    const night=track.id>=3
    const size=Math.min(1,Math.max(.48,aspect/.77))
    eye.aspect=aspect
    eye.fov=2*Math.atan(Math.tan(Math.PI/6)/size)*180/Math.PI
    eye.updateProjectionMatrix()
    const span=1.155*.64/size
    const scale=Math.min(1,span*aspect*(aspect<1?1.28:.77))
    mirror.scale.setScalar(scale)
    const mirrorHeight=aspect<1 ? .206 : .248
    mirror.position.set(Math.min(.38,span*aspect*(aspect<1 ? .45 : .4)-scale*.15),mirrorHeight*span,-.64)
    roof.position.y=.31*(1/size-1)
    shell.rotation.z=reduce?0:r.roll*.016
    shell.position.y=reduce?0:r.accel*.00065
    wheel.rotation.z=-r.steer*1.08+r.slide*.81
    paint.color.setHex(Drift.cars[r.car].paint)
    const sides=RoadTraffic.blindSpots(r)
    for(let i=0;i<2;i++)warnings[i].color.setHex(sides&(1<<i)?0xffbf47:0x222c34)
    light.intensity=night ? .9 : 1.62
    key.color.setHex(night?0x89bfff:track.id===0?0xffdbaf:0xfff6ec)
    key.intensity=night?1.3+.7*Math.cos(r.s*.26):2.7
    interior.environment=environment
    if(painted!==r.frame){
      gauge(r)
      painted=r.frame
    }
    if(reflected<0||r.frame-reflected>=(aspect<1?6:4)){
      reflected=r.frame
      return true
    }
    return false
  }
  function draw(renderer){
    renderer.autoClear=false
    renderer.clearDepth()
    renderer.render(interior,eye)
    renderer.autoClear=true
  }
  return {update,draw,rearCamera,glass}
}
