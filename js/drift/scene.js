'use strict'
function createScene(host) {
  const T=THREE
  const world=new T.Scene(),camera=new T.PerspectiveCamera(55,1,.08,540)
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'})
  renderer.setClearColor(0,0)
  let cockpit,inside=false
  function drawView(){
    renderer.render(world,camera)
    if(inside)cockpit.draw(renderer)
  }
  const sky=document.createElement('canvas')
  sky.width=2550;sky.height=1180
  host.append(sky,renderer.domElement)
  const ctx=sky.getContext('2d')
  // Use a separate crop in the mirror. The metallic reflection map below
  // contains artificial light strips which should never appear in the sky.
  const rearClouds=document.createElement('canvas')
  rearClouds.width=648;rearClouds.height=168
  const rearSky=new T.CanvasTexture(rearClouds)
  rearSky.colorSpace=T.SRGBColorSpace
  function updateRearSky(){
    rearClouds.getContext('2d').drawImage(sky,0,346,1680,435,0,0,648,168)
    rearSky.needsUpdate=true
  }
  const sun=new T.DirectionalLight(0xffe5bd,2.7)
  sun.position.set(8,7,-8)
  const ambient=new T.HemisphereLight(0xeaf4ff,0xa3a2af,2.25)
  world.add(sun,ambient)
  let seed=1
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  // Panoramas contain only distant scenery. The road, lights, moving traffic
  // and roadside geometry are drawn in world space above this horizon.
  const skies=[
    ['js/drift/atlantic.webp',0,1,.574],
    ['js/drift/day.webp',0,2,.701],
    ['js/drift/day.webp',1,2,.48],
    ['js/drift/night.webp',0,2,.647],
    ['js/drift/night.webp',1,2,.61]
  ]
  const loaded=new Map()
  const sunrise=new T.Color(0xffcf92),moonlight=new T.Color(0xadc9ff)
  function background(id) {
    const night=id>=3,[src,row,rows,water]=skies[id]
    const haze=[0xf6c385,0xb7d0d4,0xb1cde2,0x395f80,0x354264][id]
    world.fog=new T.FogExp2(haze,id===1 ? .006 : .0036)
    sun.color.copy(night?moonlight:id===0?sunrise:new T.Color(0xfff5e3))
    sun.intensity=night?1.1:3.1
    ambient.intensity=night?1.14:1.7
    sun.position.set(id===0?5:8,id===0?2.6:7,-9)
    const fallback=ctx.createLinearGradient(0,0,0,1180)
    fallback.addColorStop(0,night?'#051024':'#264a75')
    fallback.addColorStop(.46,'#'+haze.toString(16))
    fallback.addColorStop(1,night?'#0a182b':'#19476b')
    ctx.fillStyle=fallback;ctx.fillRect(0,0,2550,1180)
    updateRearSky()
    function apply(img){
      if(track.id!==id)return
      const height=img.naturalHeight/rows
      const start=row*height+2
      const y=544-water*850
      ctx.drawImage(img,0,start,img.naturalWidth,height-4,0,y,2550,850)
      if(y>0)ctx.drawImage(img,0,start,img.naturalWidth,1,0,0,2550,y+1)
      // Continue the last band of water below the camera on steep descents.
      ctx.drawImage(img,0,start+height-38,img.naturalWidth,34,0,y+849,2550,332-y)
      updateRearSky()
      const env=document.createElement('canvas')
      env.width=768;env.height=384
      const c=env.getContext('2d')
      c.drawImage(sky,0,0,2550,544,0,0,768,192)
      const floor=c.createLinearGradient(0,192,0,384)
      floor.addColorStop(0,night?'#10223d':'#2e3a45')
      floor.addColorStop(1,'#14171d')
      c.fillStyle=floor;c.fillRect(0,192,768,192)
      if(id===4){
        for(let i=0;i<50;i++){
          c.fillStyle=['#4fe8ff','#ff3558','#fff7cb','#257ccc'][i%4]
          c.fillRect(i*15,91+33*Math.sin(i),3,80)
        }
      }
      const tex=new T.CanvasTexture(env)
      tex.mapping=T.EquirectangularReflectionMapping
      tex.colorSpace=T.SRGBColorSpace
      world.environment?.dispose()
      world.environment=tex
    }
    let img=loaded.get(src)
    if(!img){
      img=new Image()
      loaded.set(src,img)
      img.src=src
    }
    if(img.complete&&img.naturalWidth)apply(img)
    else img.onload=()=>{
      if(track.id!==id)return
      apply(img)
      if(w&&h&&car)drawView()
    }
  }
  let car,ghost,ghostId,road,track,carId
  const leadIn=450 // scenery behind the start line for the reverse camera
  let points=[]
  function dispose(group) {
    if(!group)return
    world.remove(group)
    group.traverse(obj=>{
      if(obj.isInstancedMesh)obj.dispose()
      obj.geometry?.dispose()
      if(obj.material?.map!==fleet.bloom)obj.material?.map?.dispose()
      obj.material?.dispose()
    })
  }
  function point(s,x=0,y=0) {
    const i=Math.floor(s),a=points[i+leadIn],b=points[i+leadIn+1],v=s-i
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
  const fleet=createFleet(world)
  const headlampGlow=new T.SpriteMaterial({map:fleet.bloom,color:0xfff6df,transparent:true,
    depthWrite:false,blending:T.AdditiveBlending})
  const headlamps=[-1,1].map(side=>{
    const light=new T.Sprite(headlampGlow)
    light.position.set(.65*side,.565,-2.33)
    light.scale.set(3.2,1.9,1)
    return light
  })
  const wetness={value:0}
  const viewDirection={value:1}
  const sunlight={value:new T.Vector4()}
  // Project the hull and roof along the sun vector. The swept rectangles
  // are tested in road space so the shadow follows hills and turns.
  function roadShade(shader){
    shader.uniforms.lamps=lights
    shader.uniforms.trafficLamps={value:fleet.lamps}
    shader.uniforms.sunlight=sunlight
    shader.fragmentShader=`
      uniform vec4 lamps, trafficLamps[5], sunlight;
      float sweep(vec2 p, vec2 box, vec2 shift){
        p-=shift*.5;
        vec2 edge=abs(p)-box-abs(shift)*.5;
        vec2 n=normalize(vec2(-shift.y,shift.x));
        return max(max(edge.x,edge.y),abs(dot(n,p))-dot(abs(n),box));
      }
      float carShade(vec2 p,vec2 ray){
        float hood=sweep(p,vec2(.97,2.07),ray*.76);
        float roof=sweep(p+vec2(0.,.22)-ray*.76,vec2(.73,1.09),ray*.56);
        return 1.-smoothstep(-.10,.16,min(hood,roof));
      }
    `+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 road=vMapUv*14.-vec2(7.,0.);
      vec2 ray=sunlight.xy;
      mat2 rotation=mat2(sunlight.w,sunlight.z,-sunlight.z,sunlight.w);
      float shade=carShade(rotation*(road-lamps.xy),rotation*ray);
      for(int i=0;i<5;i++){
        vec2 local=road-trafficLamps[i].xy;
        if(abs(local.y)<9.)shade=max(shade,carShade(local,ray));
      }
      float rail=sign(ray.x)*road.x+6.65;
      float stripe=abs(rail-abs(ray.x)*.55)-abs(ray.x)*.12;
      shade=max(shade,.83*(1.-smoothstep(-.02,.08,stripe)));
      diffuseColor.rgb*=mix(vec3(1.),vec3(.37,.43,.54),shade);
    `)
  }
  function roadLights(shader){
    shader.uniforms.lamps=lights
    shader.uniforms.trafficLamps={value:fleet.lamps}
    shader.uniforms.wetness=wetness
    shader.uniforms.viewDirection=viewDirection
    shader.fragmentShader='uniform vec4 lamps, trafficLamps[5]; uniform float wetness, viewDirection;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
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
      float ripple=texture2D(map,vec2(vMapUv.x,vMapUv.y*2.9)).r*36.0;
      float gloss=wetness*clamp(ripple,0.12,1.7);
      float sx=roadX+0.13*sin(roadS*34.0)+.4*(ripple-.55);
      diffuseColor.rgb*=1.0+beam*vec3(3.7,4.2,4.6)+vec3(2.7,1.7,0.96)*exp(-dot(street,street)*.025);
      diffuseColor.rgb+=vec3(0.25,0.006,0.001)*tail*(.38+lamps.w)*gloss;
      vec3 reflection=vec3(0.);
      if(viewDirection<0.0){
        float strip=1.0-smoothstep(0.,.52+max(d,0.)*.048,abs(abs(sx-lamps.x)-.64));
        reflection+=vec3(.52,.59,.68)*strip*smoothstep(1.9,2.4,d)*(1.-smoothstep(2.4,10.,d));
      }
      for(int i=0;i<5;i++){
        vec4 npc=trafficLamps[i];
        float back=(npc.y-roadS)*viewDirection-2.09;
        if(back>0.0&&back<32.0){
          float mirrorX=mix(npc.x,lamps.x,clamp(back/(max(0.,(npc.y-lamps.y)*viewDirection)+7.5),0.,.87)*.55);
          float roadDist=abs(abs(sx-mirrorX)-.64);
          float falloff=1.0-smoothstep(0.0,.45+back*.059,roadDist);
          float lengthFactor=1.0-smoothstep(0.0,npc.z>0.?14.:29.,back);
          vec3 glow=npc.z>0.?npc.w*vec3(.59,.013,.003):vec3(.75,.83,1.0);
          reflection+=glow*falloff*lengthFactor*lengthFactor;
        }
      }
      float city=step(.9,wetness);
      vec3 sign=sin(roadS*.064)>0.?vec3(.005,.17,.25):vec3(.32,.007,.047);
      float lane=abs(abs(sx)-4.45);
      reflection+=sign*city*(1.0-smoothstep(0.,2.4,lane))*(.28+.18*cos(roadS*.31));
      reflection+=vec3(.26,.168,.071)*exp(-abs(sx+3.96)*1.2-street.y*street.y*.016);
      diffuseColor.rgb+=gloss*reflection;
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
    for(let s=-leadIn;s<=t.length+510;s++){
      const a=s<0?t.bend*(Math.cos(s/63)-1):Drift.heading(t,s)
      points.push({x,z,a})
      x+=Math.sin(a);z-=Math.cos(a)
    }
    const night=t.id>=3,snow=t.id===3,city=t.id===4
    wetness.value=city?1:.5
    let facade
    if(city){
      facade=new T.TextureLoader().load('js/drift/facades.webp',()=>{
        if(track===t)drawView()
      })
      facade.colorSpace=T.SRGBColorSpace
      facade.anisotropy=4
    }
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
    for(let start=20-leadIn;start<t.length+460;start+=100){
      const batch=new T.Group();road.add(batch);batch.userData.s=start
      const pos=[],colors=[],surface=[],uv=[],glows=[],glowColors=[]
      const pines=[],pineUV=[],terrain=[],terrainUV=[],blocks=[],windows=[]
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
        // Reflective chevrons on the outside of tighter bends.
        if(s>42&&s<t.length&&s%18===0){
          const curve=Drift.heading(t,s+10)-Drift.heading(t,s-10)
          if(Math.abs(curve)>.105){
            const dir=Math.sign(curve)
            const sign=(x,y)=>point(s,dir*(x-7.48),y)
            quad(sign(-.06,0),sign(.06,0),sign(.06,1.36),sign(-.06,1.36),0x777f81)
            quad(sign(-.59,1.17),sign(.59,1.17),sign(.59,2.33),sign(-.59,2.33),0x101820)
            const arrow=(x,y)=>point(s-.016,dir*(x-7.48),1.75+y)
            for(const k of [-1,1]){
              quad(arrow(-.42,k*.48),arrow(-.04,k*.48),arrow(.42,0),arrow(.04,0),0xffd75c)
            }
          }
        }
        for(const k of [-1,1]){
          const bank=k<0||t.id===2||city
          band(s,k*5.96,k*6.1,.025,0xecdfc9)
          band(s,k*6.82,k*9,-.035,snow?0xc1d5df:night?0x252b39:0x5b6150)
          if(bank&&!city) {
            mapped(terrain,terrainUV,[
              point(s,k*9,-.035),point(s+2,k*9,-.035),
              point(s+2,k*25,slope(s+2)),point(s,k*25,slope(s))
            ],s/14,(s+2)/14)
          }else if(city){
            if(k<0||s>115&&Math.sin(s*.011)>-.42)band(s,k*9,k*25,-.035,0x111c2b)
            if(k>0){
              wall(s,8.4,.08,.98,0x1a2d42,2)
              wall(s,8.36,.88,.95,0x62caff,2)
              wall(s,8.37,.25,.29,0x93857d,2)
            }
          }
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
          if(city&&s%20===0&&(k<0||s>110&&Math.sin(s*.011)>-.42)){
            const depth=11+random()*4,levels=1+Math.floor(random()**2*3)
            const tile=Math.floor(random()*4),u=tile%2*.5,v=tile<2 ? .5 : 0
            const base=Drift.height(t,s)-3
            const footprint=[point(s,k*depth),point(s+18.5,k*depth),point(s+18.5,k*(depth+12)),point(s,k*(depth+12))]
            for(let a=0;a<4;a++){
              const left=footprint[a],right=footprint[(a+1)%4]
              for(let floor=0;floor<levels;floor++){
                const low=base+floor*17
                for(const j of [0,1,2,2,3,0]){
                  const end=j===1||j===2,m=end?right:left
                  blocks.push(m.x,low+(j>=2?17:0),m.z)
                  windows.push(u+(end ? .495 : .005),v+(j>=2 ? .495 : .005))
                }
              }
            }
            const tint=[0x6ddcfa,0xffc689,0xff3567,0xffdb88][tile]
            wall(s,k*(depth-.18),3.55,3.7,tint,18.5)
            wall(s,k*(depth-.20),3.2,3.55,0x10131c,18.5)
          }
          if(bank&&!city){
            for(const row of [0,1]){
              if(random()<(row ? .2 : .4))continue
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
          const side=city&&s%48?1:-1
          const mast=(x,h)=>point(s,side*x,h)
          quad(mast(6.92,0),mast(7.09,0),mast(7.09,7.3),mast(6.92,7.3),0x3b4555)
          wall(s,7*side,0,7.3,0x1c2330,.14)
          quad(mast(7,7.17),mast(4,7.17),mast(4,7.32),mast(7,7.32),0x535660)
          quad(mast(5.3,7),mast(4,7),mast(4,7.17),mast(5.3,7.17),side===1?0xb1deff:0xffce90)
          const bulb=mast(4.46,6.95)
          glows.push(bulb.x,bulb.y,bulb.z)
          glowColors.push(...color(side===1?0xb1deff:0xffce90))
          if(city)quad(mast(6.89,2.5),mast(6.82,2.5),mast(6.82,5.5),mast(6.89,5.5),side===1?0xed4376:0x39ccee)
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
        if(params.map===texture)material.onBeforeCompile=night?roadLights:roadShade
        batch.add(new T.Mesh(geo,material))
      }
      build(pos,colors,3,'color',{vertexColors:true})
      build(surface,uv,2,'uv',{map:texture})
      if(glows.length){
        const geo=new T.BufferGeometry()
        geo.setAttribute('position',new T.Float32BufferAttribute(glows,3))
        geo.setAttribute('color',new T.Float32BufferAttribute(glowColors,3))
        batch.add(new T.Points(geo,new T.PointsMaterial({vertexColors:true,map:fleet.bloom,
          size:7.8,blending:T.AdditiveBlending,depthWrite:false,transparent:true,opacity:.84})))
      }
      if(city)build(blocks,windows,2,'uv',{map:facade})
      else{
        build(terrain,terrainUV,2,'uv',{map:grass,color:night?0x8395bb:0xffffff})
        build(pines,pineUV,2,'uv',{map:trees,alphaTest:.42,color:night?0xaabddd:0xffffff})
      }
    }
  }
  const effects=tyreEffects(world,point)
  const sparks=contactSparks(world,point)
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)')
  const touch=window.matchMedia('(any-pointer: coarse)')
  let w=0,h=0,resolution=1,slowSeconds=0,lastDraw=0
  function fitView(driving){
    const now=performance.now(),dt=(now-lastDraw)/1000
    lastDraw=now
    let scale=resolution
    if(!driving||w!==host.clientWidth||h!==host.clientHeight){
      scale=1
      slowSeconds=0
    }else if(dt<.9){
      // After sustained slow frames, reduce only the 3D buffer. The HUD and
      // buttons stay at native resolution. Restore full detail in the menu.
      slowSeconds=Math.max(0,slowSeconds+(dt>.041?dt:-2*dt))
      if(slowSeconds>1.3){
        const floor=dt>.09&&w*h>600000 ? .56 : .70
        scale=Math.min(scale,Math.max(floor,scale*.82))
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
  function render(trackId,id,r,record,view,format) {
    if(track?.id!==trackId)course(Drift.tracks[trackId])
    if(carId!==id){
      car?.remove(...headlamps)
      dispose(car);carId=id;car=makeCar(id);world.add(car)
      car.add(...headlamps)
    }
    fitView(!!r)
    const mobile=w<=h, s=r?r.s:10, rear=!!r&&view===CameraView.rear
    inside=!!r&&view===CameraView.cockpit
    car.visible=!inside
    viewDirection.value=rear?-1:1
    for(const light of headlamps)light.visible=rear
    headlampGlow.opacity=track.id>=3 ? .63 : .22
    function place(model,d,x,yaw=0,dir=1) {
      const p=point(d,x)
      model.position.set(p.x,p.y+.035,p.z)
      const pitch=Math.atan((Drift.height(track,d+1)-Drift.height(track,d-1))/2)
      model.rotation.set(pitch*dir,-p.a+yaw+(dir<0?Math.PI:0),0,'YXZ')
    }
    const yaw=r?Math.atan2(r.lateral,Math.max(9,r.v))*.65+r.slide*.59:0
    const a=Drift.heading(track,s),light=sun.position
    sunlight.value.set(-(light.x*Math.cos(a)+light.z*Math.sin(a))/light.y,
      (light.z*Math.cos(a)-light.x*Math.sin(a))/light.y,Math.sin(yaw),Math.cos(yaw))
    lights.value.set(r?.x||0,s,Math.tan(yaw),r?.braking||r?.kick?1:0)
    place(car,s,r?r.x:0,-yaw)
    car.animate(r)
    effects(r,yaw)
    sparks(reduced.matches?null:r)
    if(inside){
      cockpit??=createCockpit()
      if(cockpit.update(r,track,w/h,world.environment,reduced.matches)){
        const {glass,rearCamera}=cockpit
        const from=point(s-1.8,r.x,1.29),back=point(s-24,r.x*.74,.70)
        rearCamera.position.set(from.x,from.y,from.z)
        rearCamera.lookAt(back.x,back.y,back.z)
        for(const b of road.children){
          const d=b.userData.s-s
          b.visible=d<10&&d>-320
        }
        if(ghost)ghost.visible=false
        viewDirection.value=-1
        fleet.render(r,place,track,false,format==='street',true)
        world.background=rearSky
        try{
          renderer.setRenderTarget(glass)
          renderer.render(world,rearCamera)
        }finally{
          renderer.setRenderTarget(null)
          world.background=null
          viewDirection.value=1
        }
      }
    }
    fleet.render(r,place,track,w>=980&&resolution>.78,format==='street',rear)
    if(record&&r&&ghostId!==record.car){
      dispose(ghost)
      ghostId=record.car
      ghost=makeCar(ghostId,true)
      world.add(ghost)
    }
    if(ghost){
      ghost.visible=false
      if(record&&r&&!rear) {
        const k=Math.floor(r.frame/6),u=r.frame/6-k
        const trace=record.ghost
        if(2*k<trace.length) {
          const coord=j=>((k?trace[2*k-2+j]:0)*(1-u)+trace[2*k+j]*u)/100
          const d=coord(0)
          if(d>r.s+3.6&&d<r.s+160){place(ghost,d,coord(1));ghost.visible=true}
        }
      }
    }
    for(const b of road.children){
      const d=b.userData.s-s
      b.visible=rear?d<22&&d>-500:d<400&&d>-120
    }
    let eye,aim
    if(r){
      const grid=r.traffic?1-Drift.clamp(s/75,0,1):0
      const pull=grid*(mobile?5.2:h<=560||w<=820||touch.matches?3.65:1.25)
      eye=point(s-7.65-pull,r.x*.89-.56*r.slide,3.02+.28*pull-.012*r.accel)
      aim=point(s+14,r.x*.7+1.3*r.slide,.45)
      camera.fov=(mobile?74+grid*6:56)+r.v*.16
      if(view===CameraView.low){
        eye=point(s-5.9,r.x*.92-.26*r.slide,1.78)
        aim=point(s+16,r.x+1.7*r.slide,1.05)
        camera.fov=(mobile?82:65)+r.v*.18
      }else if(view===CameraView.hood){
        eye=point(s+.91*Math.cos(yaw),r.x+.91*Math.sin(yaw)-.22,1.15+.002*r.accel)
        aim=point(s+22,r.x+15*yaw,.48)
        camera.fov=(mobile?88:72)+r.v*.15
      }else if(inside){
        eye=point(s-.12,r.x-.34,1.17+.002*r.accel)
        aim=point(s+21,r.x-.34+10*yaw,.8)
        camera.fov=(mobile?80:62)+r.v*.10
      }else if(rear){
        eye=point(s+8.2+pull,r.x*.91+.47*r.slide,2.15+.25*pull)
        aim=point(s-14,r.x*.64,.81)
        camera.fov=(mobile?77+grid*5:57)+r.v*.13
      }
      if(!reduced.matches&&r.cooldown>.71){
        const shock=(r.cooldown-.71)/.24
        eye.y+=.11*shock*Math.sin(r.frame*1.8)
        eye.x-=.15*shock*r.impactSide
      }
    }else{
      eye=point(s-(mobile?5.1:7.25),mobile?-4.25:-6.15,1.57)
      const height=Drift.clamp(.25+(h-568)*.0035,.25,1.14)
      aim=point(s,mobile?0:-1.82,mobile?height:.87)
      camera.fov=mobile?Math.min(93,45/camera.aspect):Math.max(31,54/camera.aspect)
    }
    camera.updateProjectionMatrix()
    camera.position.set(eye.x,eye.y,eye.z)
    camera.lookAt(aim.x,aim.y,aim.z)
    const horizon=.5+(aim.y-eye.y)/(2*Math.hypot(eye.x-aim.x,eye.z-aim.z)*Math.tan(camera.fov*Math.PI/360))
    const offset=Drift.clamp(horizon,.24,.62)
    const pan=Drift.clamp((r?eye.a*16:0)+(rear?-19:mobile&&trackId===0?7.5:0),-21,21)
    sky.style.transform='translate3d('+(-50-pan)+'%,calc('+offset*h+'px - 46.1%),0)'
    drawView()
  }
  return {render}
}
