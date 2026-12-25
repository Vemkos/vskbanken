'use strict'
// Looking back is momentary. Keep the selected driving view, even if the
// browser cancels a touch or the driver pauses while looking behind.
function cameraControls(button,refresh){
  const labels=['Chase','Low chase','Hood']
  let selected=0,key=false,held=false,pointer=null,timer
  function update(){
    const rear=key||held
    button.setAttribute('aria-pressed',String(rear))
    button.title=rear?'Rear view':labels[selected]+' · Change camera (C) · Hold to look back (V)'
    refresh()
  }
  function cycle(){selected=(selected+1)%labels.length;update()}
  function clear(){
    clearTimeout(timer)
    pointer=null
    const changed=held||key
    held=key=false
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
    look(down){if(key!==down){key=down;update()}},
    get view(){return key||held?3:selected}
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
