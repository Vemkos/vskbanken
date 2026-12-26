'use strict'
const CameraView=Object.freeze({chase:0,low:1,hood:2,cockpit:3,rear:4})
// Looking back is momentary. Keep the selected driving view, even if the
// browser cancels a touch or the driver pauses while looking behind.
function cameraControls(button,refresh){
  const labels=['Chase','Low chase','Hood','Cockpit']
  const rearButtons=new Set()
  let selected=CameraView.chase,held=false,pointer=null,timer
  function update(){
    const rear=rearButtons.size>0||held
    button.setAttribute('aria-pressed',String(rear))
    button.title=rear?'Rear view':labels[selected]+' · Change camera (C) · Hold to look back (V)'
    button.setAttribute('aria-label',button.title)
    refresh()
  }
  function cycle(){selected=(selected+1)%labels.length;update()}
  function clear(){
    clearTimeout(timer)
    pointer=null
    const changed=held||rearButtons.size
    rearButtons.clear()
    held=false
    if(changed)update()
  }
  button.addEventListener('pointerdown',e=>{
    if(e.button!==0||pointer!==null)return
    e.preventDefault()
    pointer=e.pointerId
    try{button.setPointerCapture(pointer)}catch{}
    timer=setTimeout(()=>{held=true;update()},280)
  })
  function release(e){
    if(e.pointerId!==pointer)return
    clearTimeout(timer)
    pointer=null
    if(held){held=false;update()}
    else if(e.type==='pointerup'&&button.contains(document.elementFromPoint(e.clientX,e.clientY)))cycle()
  }
  window.addEventListener('pointerup',release,true)
  window.addEventListener('pointercancel',release,true)
  button.addEventListener('lostpointercapture',release)
  button.addEventListener('click',e=>{if(!e.detail)cycle()})
  return {
    clear,cycle,
    look(down,source='keyboard'){
      if(rearButtons.has(source)===down)return
      if(down)rearButtons.add(source)
      else rearButtons.delete(source)
      update()
    },
    get view(){return rearButtons.size||held?CameraView.rear:selected}
  }
}

// Poll standard-mapped controllers only while one is connected. Steering
// and triggers are quantised by the same engine that validates the replay.
function gamepadControls({driving,camera,toggle,choose,pause,hint}){
  const last=new Uint8Array(16)
  const dead=(n,zone)=>Math.max(0,(n-zone)/(1-zone))
  let frame,slot=null,steer=0,gas=0,brake=0,drift=false,tap=false,used=false
  function clear(){
    steer=gas=brake=0
    drift=tap=used=false
    camera.look(false,'pad')
  }
  function disconnect(){
    if(slot===null)return
    slot=null
    last.fill(0)
    if(used&&driving())pause()
    clear()
    hint(false)
  }
  function schedule(){
    if(!frame&&!document.hidden&&navigator.getGamepads)frame=requestAnimationFrame(poll)
  }
  function poll(){
    frame=null
    let pads
    // An embedded browser may disable the Gamepad API.
    try{pads=navigator.getGamepads()}catch{disconnect();return}
    if(slot!==null&&!pads[slot]?.connected)disconnect()
    if(slot===null){
      const pad=Array.from(pads).find(p=>p?.connected&&p.mapping==='standard')
      if(!pad)return
      slot=pad.index
      hint(true)
    }
    const pad=pads[slot]
    schedule()
    const held=i=>!!pad.buttons[i]?.pressed
    const pressed=i=>{
      const down=held(i),edge=down&&!last[i]
      last[i]=down
      return edge
    }
    const slide=pressed(0),cycle=pressed(3),menu=pressed(9),left=pressed(14),right=pressed(15)
    if(!document.hasFocus()||document.hidden){clear();return}
    if(menu)toggle()
    if(!driving()){
      clear()
      if(left||right)choose(left?-1:1)
      return
    }
    if(cycle)camera.cycle()
    camera.look(held(5),'pad')
    const axis=pad.axes[0]||0
    const x=dead(Math.abs(axis),.14)
    steer=Math.sign(axis)*x*(.54+.46*x)
    gas=dead(pad.buttons[7]?.value||0,.05)
    brake=dead(pad.buttons[6]?.value||0,.05)
    drift=held(0)
    if(slide)tap=true
    if(steer||gas||brake||drift||held(5)||cycle)used=true
  }
  window.addEventListener('gamepadconnected',schedule)
  window.addEventListener('gamepaddisconnected',e=>{if(e.gamepad.index===slot)disconnect()})
  document.addEventListener('visibilitychange',schedule)
  schedule()
  return {
    clear,
    get connected(){return slot!==null},
    get drifting(){return drift},
    sample(bits){
      if(slot===null)return bits
      const input=Drift.analog(bits|(drift||tap?16:0),steer,gas,brake)
      tap=false
      return input
    }
  }
}

// One source per finger or physical key. Releasing one must not cancel the others.
function drivingControls(hud) {
  const pad=hud.querySelector('#touch')
  const buttons=[...pad.querySelectorAll('button[data-bit]')]
  const keys={ArrowLeft:1,KeyA:1,ArrowRight:2,KeyD:2,ArrowUp:4,KeyW:4,ArrowDown:8,KeyS:8,Space:16}
  const held=new Map(), pointers=new Map()
  let mask=0,driftTap=false

  function refresh(){
    mask=0
    for(const bit of held.values())mask|=bit
    for(const b of buttons)b.classList.toggle('on',!!(mask&Number(b.dataset.bit)))
  }
  function set(id,bit){
    if(held.get(id)===bit)return
    if(bit===16)driftTap=true
    if(bit)held.set(id,bit)
    else held.delete(id)
    refresh()
  }
  function release(id){
    if(!pointers.delete(id))return
    set(id,0)
  }
  function clear(){
    pointers.clear()
    held.clear()
    driftTap=false
    refresh()
  }
  // iOS can show a text callout even when the parent has user-select: none.
  // Only suppress native interactions in the race, leaving forms and menus alone.
  for(const type of ['contextmenu','selectstart','dragstart']){
    hud.addEventListener(type,e=>e.preventDefault())
  }
  pad.addEventListener('touchstart',e=>e.preventDefault(),{passive:false})
  pad.addEventListener('pointerdown',e=>{
    const button=e.target.closest('button[data-bit]')
    if(!button||e.button!==0||hud.hidden)return
    e.preventDefault()
    pointers.set(e.pointerId,{button,type:e.pointerType})
    set(e.pointerId,Number(button.dataset.bit))
    // Window listeners also cover releases outside the pad when capture is unavailable.
    try{button.setPointerCapture(e.pointerId)}catch{}
  })
  window.addEventListener('pointermove',e=>{
    const p=pointers.get(e.pointerId)
    if(!p)return
    if(e.pointerType==='mouse'&&!(e.buttons&1))return release(e.pointerId)
    // A captured move still targets the first button. Hit-test the actual finger
    // so one thumb can roll from gas to brake or drift, or leave the controls.
    const hit=document.elementFromPoint(e.clientX,e.clientY)?.closest('button[data-bit]')
    set(e.pointerId,hit&&pad.contains(hit)?Number(hit.dataset.bit):0)
  },true)
  for(const type of ['pointerup','pointercancel','lostpointercapture']){
    window.addEventListener(type,e=>{
      if(type==='lostpointercapture'&&pointers.get(e.pointerId)?.button!==e.target)return
      release(e.pointerId)
    },true)
  }
  // Some mobile browsers only report a touch cancellation after a system gesture.
  function releaseTouches(e){
    if(e.touches.length)return
    for(const [id,p] of pointers)if(p.type==='touch')release(id)
  }
  window.addEventListener('touchend',releaseTouches,true)
  window.addEventListener('touchcancel',releaseTouches,true)
  window.addEventListener('blur',clear)
  window.addEventListener('pagehide',clear)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clear()})
  return {
    get mask(){return mask},
    // Retain a short tap between rendered frames without latching steering or gas.
    sample(){
      const bits=mask|(driftTap?16:0)
      driftTap=false
      return bits
    },
    key(e,down){
      if(!keys[e.code])return
      if(down)e.preventDefault()
      if(!e.repeat)set(e.code,down?keys[e.code]:0)
    },
    clear
  }
}
