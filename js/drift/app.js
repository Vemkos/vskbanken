'use strict'
;(() => {
  const $=id=>document.getElementById(id)
  const {cars,tracks,currency}=Drift
  const money=n=>n.toLocaleString('en-US')+' '+currency.code
  const time=ms=>Math.floor(ms/60000)+':'+((ms%60000)/1000).toFixed(3).padStart(6,'0')
  const dialog=$('panel'), online=!!document.querySelector('[name=nd-server]')
  const storageKey='vskbank.drift.v1'
  let store={},persistent=true
  function read(){
    if(!persistent)return store
    try {store=JSON.parse(localStorage.getItem(storageKey)||'{}')||{}}
    catch {persistent=false}
    return store
  }
  function write(){
    if(persistent)try {localStorage.setItem(storageKey,JSON.stringify(store))}
    catch {persistent=false}
    if(!persistent)notice('Browser storage unavailable. Progress lasts for this tab only.')
  }
  function local(name){
    const key='user:'+name.toLowerCase()
    return store[key]??={name,p:Drift.fresh()}
  }
  const validName=name=>typeof name==='string'&&/^[a-z0-9_]{3,16}$/i.test(name)
  read()
  let account=local(online||!validName(store.active)?'Guest':store.active)
  let p=account.p,route=p.unlocked,remote=false,offset=0,active='',scene,toastTimer
  const formats={street:'Street race',solo:'Time trial'}
  let format='street'
  let r=null,mode='menu',ticket=null,frames=[],clockStart,last,acc=0,sound=false
  const dateNow=()=>Date.now()+offset
  function notice(text){
    $('toast').textContent=text
    $('toast').hidden=false
    clearTimeout(toastTimer)
    toastTimer=setTimeout(()=>$('toast').hidden=true,3400)
  }
  async function api(path,body){
    const response=await fetch('/api/'+path,{cache:'no-store',signal:AbortSignal.timeout(11000),
      ...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})})
    const data=await response.json()
    if(!response.ok) throw Error(data.error||'Unable to save')
    if(data.now)offset=data.now-Date.now()
    return data
  }
  function use(user,isRemote){
    account=user
    remote=isRemote
    p=user.p
    route=p.unlocked
    home()
  }
  async function mutate(action,params){
    if(remote){
      const data=await api(action,{...params,name:account.name})
      p=account.p=data.p
      return data.result
    }
    function commit(){
      read()
      account=local(account.name)
      p=account.p
      let result
      if(action==='finish') result=Drift.finish(p,r,Date.now())
      else Drift.select(p,params.car)
      write()
      return result
    }
    return navigator.locks? navigator.locks.request(storageKey,commit):commit()
  }
  function showScene(){
    if(!scene)return
    const driving=r&&mode!=='menu'
    $('hud').classList.toggle('cockpit',!!driving&&camera.view===CameraView.cockpit)
    scene.render(route,driving?r.car:p.car,driving?r:null,format==='solo'?p.best[route]:null,camera.view,format)
  }
  function home(){
    $('wallet').textContent=money(p.balance)
    $('profile').textContent=account.name
    $('saveState').textContent=!persistent&&!remote?'Session only':remote?'Online profile':'Local profile'
    const t=tracks[route],best=Drift.records(p,format)[route],locked=!Drift.canRace(p,route)
    $('formatLabel').textContent='Norway  /  '+formats[format]
    document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===format)))
    $('stage').textContent='Route 0'+(route+1)+' / 0'+tracks.length
    $('weather').textContent=t.light
    $('routeName').textContent=t.name
    $('routeDetails').innerHTML='<span>'+(t.length/1000).toFixed(1)+' km</span><span>Target <b>'+time(t.limit*1000)+'</b></span><span>Best <b>'+(best?time(best.ms):'—')+'</b></span>'
    $('start').disabled=locked||!scene
    $('start').textContent=locked?'Locked':!scene?'3D unavailable':'Start run'
    $('unlock').textContent=!scene?'Enable WebGL 2 in your browser to drive.':locked?'Beat the target on '+tracks[route-1].name+' to unlock.':format==='street'?'2 rivals · Two-way traffic · Beat the target to qualify.':best?'Personal ghost enabled':'Clear road · Beat the target to qualify.'
    const car=cars[p.car]
    $('carInfo').innerHTML='<small>'+car.hp+' HP &nbsp; / &nbsp; '+car.drive+'</small><b>'+car.name+' →</b>'
    showScene()
  }
  function panel(name,title,html,closable=true){
    active=name
    dialog.innerHTML='<div class="row"><div><small>Nordic Drift &nbsp; / &nbsp; '+money(p.balance)+'</small><h2>'+title+'</h2></div>'+
      (closable?'<button class="close" aria-label="Close" data-do="close">×</button>':'')+'</div>'+html
    if(!dialog.open)dialog.showModal()
    dialog.scrollTop=0
  }
  function close(){
    active=''
    dialog.close()
  }
  function choices(){
    return tracks.map((t,i)=>'<option value="'+i+'" '+(route===i?'selected':'')+'>'+t.name+'</option>').join('')
  }
  const btn=(action,label,primary=false)=>'<button data-do="'+action+'" '+(primary?'class="primary"':'')+'>'+label+'</button>'
  function garage(){
    panel('Garage','Garage','<p>Earn '+currency.name+' through challenges. Every route can be cleared in the starter car.</p>'+
      cars.map((car,i)=>{
        const owned=p.owned.includes(i),equipped=i===p.car
        return '<div class="card row"><div><h3><i class="paint" style="background:#'+car.paint.toString(16).padStart(6,'0')+'"></i>'+car.name+'</h3><small>'+car.hp+' HP · '+car.drive+' · '+car.max+' km/h</small></div>'+
          '<button data-car="'+i+'" '+(equipped||!owned&&p.balance<car.price?'disabled':'')+'>'+(equipped?'Equipped':owned?'Drive':(p.balance>=car.price?'Buy · ':'')+money(car.price))+'</button></div>'
      }).join('')+'<div class="actions">'+btn('Challenges','View challenges')+'</div>')
  }
  function challenges(){
    const now=dateNow()
    panel('Challenges','Challenges','<p>Complete a timed run to make progress. Each reward is credited once per period at the finish. Reset times use UTC.</p>'+
      Drift.periods(now).map(e=>{
        const value=Drift.progress(p,e),done=value===e.goal
        const stamp=new Date(e.end).toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'UTC'})
        return '<div class="card"><div class="row"><h3>'+e.name+'</h3><small>'+(done?'✓ Earned ':'+ ')+money(e.reward)+'</small></div><p>'+e.label+'</p><div class="track"><i style="width:'+100*value/e.goal+'%"></i></div><div class="row"><b>'+value+' / '+e.goal+'</b><span>Resets '+stamp+' · 00:00</span></div></div>'
      }).join('')+'<div class="actions">'+btn('Garage','Garage')+btn('close','Choose route',true)+'</div>')
  }
  async function board(id=route,kind=format) {
    panel('Leaderboard','Fastest drivers','<p>'+(online?'Online accounts · ':'Profiles on this browser · ')+'Best qualifying time per driver, including impact penalties.</p><div class="row"><select id="rankMode" aria-label="Leaderboard mode">'+Drift.modes.map(m=>'<option value="'+m+'">'+formats[m]+'</option>').join('')+'</select><select id="rankRoute" aria-label="Leaderboard route">'+choices()+'</select></div><div id="rows">Loading…</div>')
    const sel=$('rankRoute')
    sel.value=id
    $('rankMode').value=kind
    $('rankMode').onchange=()=>board(id,$('rankMode').value)
    sel.onchange=()=>board(Number(sel.value),kind)
    try{
      read()
      const entries=online? await api('board?track='+id+'&mode='+kind) : Object.entries(store)
        .filter(([key,v])=>key.startsWith('user:')&&v.p&&Drift.records(v.p,kind)[id])
        .map(([,v])=>({name:v.name,...Drift.records(v.p,kind)[id]})).sort((a,b)=>a.ms-b.ms).slice(0,10)
      if($('rankRoute')!==sel)return
      $('rows').innerHTML=entries.length?'<table><thead><tr><th>#</th><th>Driver</th><th>Car</th><th>Time</th></tr></thead><tbody>'+
        entries.filter(e=>validName(e.name)).map((e,i)=>'<tr><td>'+(i+1)+'</td><td>'+e.name+'</td><td>'+cars[e.car].name+'</td><td class="value">'+time(e.ms)+'</td></tr>').join('')+'</tbody></table>':'<p>No times yet. Set the first record.</p>'
    }catch{if($('rankRoute')===sel)$('rows').textContent='Scores unavailable. Try again later.'}
  }
  function profile(){
    const cleared=Object.keys({...p.best,...p.streetBest}).length
    const items=[['Starts',p.runs],['Qualified',p.wins],['Routes cleared',cleared+' / 5'],['Top speed',p.peak+' km/h'],['Distance',(p.metres/1000).toFixed(1)+' km'],['Drifting',p.drift+' m'],['Cars',p.owned.length+' / 5'],['Earned',money(p.earned)],['Wallet',money(p.balance)],['Race wins',p.firsts||0],['Overtakes',p.passes||0]]
    const records=Drift.modes.map(m=>{
      const rows=Object.entries(Drift.records(p,m)).map(([id,b])=>'<tr><td>'+tracks[id].name+'</td><td>'+cars[b.car].name+'</td><td>'+time(b.ms)+'</td></tr>').join('')
      return rows?'<h3>'+formats[m]+'</h3><table><tbody>'+rows+'</tbody></table>':''
    }).join('')
    read()
    local('Guest')
    const users=Object.keys(store).filter(k=>k.startsWith('user:')).map(k=>store[k].name).filter(validName)
    const logged=remote||!online
    panel('Profile',validName(account.name)?account.name:'Guest','<p>'+(remote?'Signed in. Your name and qualifying times appear on the shared leaderboard.':
      !persistent?'Storage disabled. Local progress lasts for this tab only.':online?'Guest results stay on this device. Create an account to save online. New accounts start from zero.':
      'Local profiles share this browser and have no passwords. Clearing site data removes them. New drivers start from zero.')+'</p>'+
      '<div class="stats">'+items.map(([k,v])=>'<div><small>'+k+'</small><b>'+v+'</b></div>').join('')+'</div>'+
      records+
      (remote?'<div class="actions">'+btn('logout','Sign out')+'</div>':
        (!online?'<label>Switch local profile<select id="switch">'+users.map(n=>'<option '+(n===account.name?'selected':'')+'>'+n+'</option>').join('')+'</select></label>':'')+
        '<form id="driver"><label>Driver name<input name="name" required minlength="3" maxlength="16" autocomplete="username" pattern="[a-zA-Z0-9_]{3,16}" placeholder="Letters, numbers or _"></label>'+
        (!logged?'<label>Password<input type="password" minlength="10" maxlength="128" required name="password" autocomplete="current-password" placeholder="At least 10 characters"></label><p>Online names and times are public.</p>':'')+
        '<div class="actions"><button class="primary" value="register">Create '+(online?'account':'local profile')+'</button>'+(online?'<button value="login">Sign in</button>':'')+'</div></form>')+'<p class="error" role="alert"></p>')
    function switchTo(name){
      store.active=name
      const user=local(name)
      write()
      use(user,false)
      close()
    }
    if($('switch'))$('switch').onchange=e=>switchTo(e.target.value)
    if($('driver'))$('driver').onsubmit=async e=>{
      e.preventDefault()
      const form=e.target,fields=Object.fromEntries(new FormData(form))
      const action=e.submitter?.value||'register'
      await guarded(async()=>{
        if(!validName(fields.name)||fields.name.toLowerCase()==='guest')throw Error('Choose another name.')
        if(online){
          const user=await api(action,fields)
          use(user,true);close()
        }else{
          read()
          if(store['user:'+fields.name.toLowerCase()])throw Error('That name already exists.')
          switchTo(fields.name)
        }
      })
    }
  }
  function help(){
    panel('Help','How to drive','<p>Hold Gas, ↑ or W to launch. Lift to coast. Beat the target time to unlock the next stage in either mode.</p><p>In Street race, beat Iris (orange) and Axel (blue) across the line. Watch for oncoming headlights. Impacts cost two seconds on the clock. Time trial has a clear road and a separate leaderboard.</p><table>'+
      [['Gas','↑ or W'],['Steer','← → or A D'],['Brake','↓ or S'],['Drift','Space'],['Camera','C or tap camera'],['Look back','Hold V or hold camera'],['Pause / resume','Esc or P'],['Restart','R']].map(([a,b])=>'<tr><td>'+a+'</td><td>'+b+'</td></tr>').join('')+
      '</table><p>Cycle through Chase, Low chase, Hood and Cockpit. The cockpit mirror shows traffic behind you. Amber lights above the vents warn of cars in your blind spots.</p>'+
      '<p>An amber arrow suggests a speed for the next bend. Brake before turning, then ease back onto the gas.</p>'+
      '<h3>Gamepad</h3><p>Press a button to connect a standard gamepad. Use the left stick to steer, RT for gas, LT for brake and A to drift. Tap Y to change camera or hold RB to look back. Choose routes with the D-pad. Press Menu to start, pause or resume.</p>'+
      '<h3>Drifting</h3><p>On a touchscreen, steer with your left thumb. Slide your right thumb from Gas to Drift above '+Drift.driftSpeed+' km/h to kick the rear out. Steer into a bend to choose a direction, then countersteer and return to Gas to straighten up.</p><p>Complete challenges for '+currency.name+'. Your finish time determines which period counts.</p>')
  }
  let busy=false
  async function guarded(fn){
    if(busy)return
    busy=true
    try{await fn()}
    catch(e){
      const out=dialog.querySelector('.error')
      if(dialog.open&&out)out.textContent=e.message
      else if(dialog.open){
        const msg=document.createElement('p')
        msg.className='error';msg.textContent=e.message;dialog.append(msg)
      }else notice(e.message)
    }finally{busy=false}
  }
  let audio
  function audioInit(){
    if(!sound)return
    try{
      audio??=drivingAudio()
      audio.resume()
    }catch{
      sound=false
      notice('Sound unavailable in this browser.')
    }
  }
  function engine(enabled){audio?.update(enabled&&sound?r:null,camera.view===CameraView.cockpit)}
  const controls=drivingControls($('hud'))
  const camera=cameraControls($('camera'),showScene)
  const keyHints=$('keys').textContent
  const pad=gamepadControls({
    driving:()=>mode==='run'||mode==='count',
    camera,pause,
    hint:on=>{$('keys').textContent=on?'Stick Steer · RT Gas · LT Brake · A Drift · Y Camera · RB Look back · Menu Pause':keyHints},
    choose:n=>{if(mode==='menu'&&!dialog.open)choose(n)},
    toggle(){
      if(busy)return
      if(mode==='paused')resume()
      else if(mode==='run'||mode==='count')pause()
      else if(mode==='menu'&&!dialog.open)$('start').click()
      else if(active==='Result'&&dialog.querySelector('[data-do=retry]'))menu()
    }
  })
  const speedLabel=$('speed').querySelector('b')
  const revBar=$('tach').firstElementChild
  function menu(){
    mode='menu';r=null;controls.clear();camera.clear();close();engine(false)
    $('hud').hidden=true;$('lobby').hidden=false
    home()
  }
  async function begin(){
    if(!scene||!Drift.canRace(p,route))return
    audioInit()
    if(remote){
      const start=await api('start',{name:account.name,track:route,car:p.car,mode:format})
      ticket=start.ticket
    }
    controls.clear();camera.clear();pad.clear();close()
    r=Drift.race(route,p.car,format);frames=[]
    for(const id of ['position','leaderOne','leaderTwo','passes'])$(id).hidden=!r.traffic
    mode='count';clockStart=performance.now();acc=0
    $('lobby').hidden=true;$('hud').hidden=false
    $('routeLabel').textContent=tracks[route].name
    $('limit').textContent=time(tracks[route].limit*1000)
    $('count').textContent='3'
    $('feedback').textContent=''
    window.scrollTo(0,0)
    hud()
    showScene()
    animation=requestAnimationFrame(loop)
  }
  let animation
  function pause(){
    if(mode!=='run'&&mode!=='count')return
    cancelAnimationFrame(animation)
    controls.clear();camera.clear();pad.clear();engine(false);mode='paused'
    panel('Paused','Paused','<p>'+tracks[route].name+' · '+cars[p.car].name+'</p><div class="actions">'+btn('resume','Resume',true)+btn('retry','Restart')+btn('menu','Exit run')+'</div>',false)
  }
  function resume(){
    close()
    mode='run';last=performance.now()
    $('count').textContent=''
    animation=requestAnimationFrame(loop)
  }
  function hud(){
    $('clock').textContent=time(Math.round(1000*r.frame/Drift.hz)+r.hits*2000)
    speedLabel.textContent=Math.round(r.v*3.6)
    $('gear').textContent=r.gear
    revBar.style.transform='scaleX('+r.rpm/7200+')'
    $('tach').classList.toggle('high',r.rpm>6300)
    const length=tracks[route].length
    $('progress').style.width=(r.s/length*100)+'%'
    if(r.traffic){
      const {cars,place,passes}=r.traffic
      $('place').textContent=r.frame?place+'/3':'–/3'
      $('passes').textContent=passes+' passed'
      $('leaderOne').style.left=Drift.clamp(cars[0].s/length*100,0,100)+'%'
      $('leaderTwo').style.left=Drift.clamp(cars[1].s/length*100,0,100)+'%'
    }
    let message=''
    if(r.cooldown>0)message=r.impact+'  +2 s'
    else if(r.brakeCue)message=(r.cornerSide<0?'Left':'Right')+' · Slow to '+r.cornerSpeed+' km/h'
    else if(r.braking)message='Braking'
    else if(r.drifting)message='Drift · '+Math.floor(r.drift)+' m'
    else if(controls.mask&16||pad.drifting)message='Drift from '+Drift.driftSpeed+' km/h'
    else if(r.v<.1&&mode==='run')message=pad.connected?'Hold RT or W to drive':$('touch').offsetWidth?'Hold Gas to drive':'Hold ↑ or W to drive'
    $('hud').classList.toggle('advisory',r.brakeCue&&r.cooldown<=0)
    $('feedback').classList.toggle('left',r.cornerSide<0)
    $('feedback').textContent=message
  }
  function loop(now){
    if(mode==='count'){
      const lead=Math.ceil((clockStart+2300-now)/770)
      $('count').textContent=lead>0?lead:''
      if(lead<=0){mode='run';last=now}
    }
    if(mode==='run'){
      acc+=Math.min(.25,Math.max(0,(now-last)/1000))
      last=now
      while(acc>=1/Drift.hz&&!r.done){
        const mask=pad.sample(controls.sample())
        // First throttle input starts the clock. Keep every sample after launch.
        if(r.frame||(mask&4)){
          frames.push(mask)
          Drift.tick(r,mask)
        }
        acc-=1/Drift.hz
      }
      engine(true)
      hud()
      if(r.frame)showScene()
      if(r.done){
        mode='finish';engine(false);controls.clear();camera.clear()
        saveRun()
        return
      }
    }
    if(mode==='count'||mode==='run')animation=requestAnimationFrame(loop)
  }
  function streetResult(track){
    if(!r.traffic)return ''
    const {place,passes,contacts,cars,finish}=r.traffic
    const finished=r.s>=track.length
    const position=finished?['','1st','2nd','3rd'][place]+' of 3':'Did not finish'
    const count=(n,label)=>n+' '+label+(n===1?'':'s')
    // Keep gaps factual at the moment we cross. Trailing rivals do not yet
    // have a finish time, so show the remaining distance for those cars.
    const order=(a,b)=>a.finish&&b.finish?a.finish-b.finish:b.s-a.s
    const margins=finished?cars.slice(0,2).sort(order).map(c=>{
      const gap=c.finish&&Math.abs(finish-c.finish)<1?'photo finish':c.finish?
        ((finish-c.finish)/Drift.hz).toFixed(2)+' s ahead':Math.ceil(track.length-c.s)+' m behind'
      return '<span class="rival'+c.id+'">'+RoadTraffic.rivals[c.id].name+' · '+gap+'</span>'
    }).join(''):''
    return '<div class="finishLine"><strong>'+position+'</strong> · '+count(passes,'overtake')+' · '+
      count(contacts,'traffic impact')+(margins?'<div class="margins">'+margins+'</div>':'')+'</div>'
  }
  async function saveRun(){
    panel('Saving','Saving run…','',false)
    let outcome
    try{outcome=await mutate('finish',{ticket,inputs:frames})}
    catch(e){
      panel('Result','Run not saved','<p class="error"></p><div class="actions">'+btn('save','Try saving again')+btn('menu','Exit')+'</div>',false)
      dialog.querySelector('.error').textContent=e.message
      return
    }
    const title=r.won?(outcome.record?'Personal best':'Route cleared'):'Target missed'
    const next=r.won&&route<tracks.length-1
    const track=tracks[route]
    const rewards=outcome.rewards.map(e=>'<div class="card row"><b>'+e.name+' completed</b><b class="value">+ '+money(e.amount)+'</b></div>').join('')
    panel('Result',title,'<p>'+formats[format]+' · '+track.name+' · '+cars[r.car].name+'</p>'+streetResult(track)+'<div class="stats"><div><small>Total time</small><b>'+time(r.ms)+'</b></div><div><small>Penalty</small><b>+'+r.hits*2+' s</b></div><div><small>Top speed</small><b>'+Math.round(r.peak)+' km/h</b></div></div>'+
      '<p>'+(outcome.unlocked?tracks[p.unlocked].name+' unlocked.':r.won&&route===4?'All five routes cleared!':r.won?'Target beaten.':'Finish in '+time(track.limit*1000)+' including penalties. Brake before tight bends.')+'</p>'+rewards+
      '<div class="actions">'+(next?btn('next','Next route',true):'')+btn('retry','Retry',!next)+btn('menu','Menu')+'</div>',false)
  }
  const tabs={Garage:garage,Challenges:challenges,Profile:profile,Leaderboard:board,Drive:menu}
  document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{if(!busy)tabs[b.dataset.tab]()})
  dialog.onclick=e=>{
    const el=e.target.closest('button')
    if(!el||busy)return
    if(el.dataset.car!=null){
      const id=Number(el.dataset.car),c=cars[id]
      if(p.owned.includes(id))return guarded(async()=>{await mutate('car',{car:id});menu()})
      panel('Buy','Buy '+c.name+'?','<p>Spend '+money(c.price)+' and keep '+money(p.balance-c.price)+' in your wallet.</p><div class="actions">'+btn('buy'+id,'Buy & drive',true)+btn('Garage','Cancel')+'</div>')
      return
    }
    const action=el.dataset.do
    if(!action)return
    if(action.startsWith('buy'))return guarded(async()=>{await mutate('car',{car:Number(action.slice(3))});menu()})
    const doAction={...tabs,close,resume,menu,save:saveRun,retry:begin,
      next:()=>{route++;menu()},
      logout:async()=>{await api('logout',{});read();use(local('Guest'),false);close()}}
    guarded(doAction[action])
  }
  dialog.oncancel=e=>{
    e.preventDefault()
    if(busy)return
    if(mode==='paused')resume()
    else if(mode==='menu')close()
    else if(active==='Result')menu()
  }
  function choose(n){if(!busy){route=(route+n+tracks.length)%tracks.length;home()}}
  $('prev').onclick=()=>choose(-1)
  $('next').onclick=()=>choose(1)
  $('start').onclick=()=>guarded(begin)
  document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{
    if(busy||format===b.dataset.mode)return
    format=b.dataset.mode
    home()
  })
  $('pause').onclick=pause
  $('help').onclick=help
  $('sound').onclick=()=>{sound=!sound;audioInit();$('sound').textContent='Sound '+(sound?'on':'off')}
  $('fullscreen').hidden=!document.fullscreenEnabled
  $('fullscreen').onclick=()=>guarded(()=>document.fullscreenElement?document.exitFullscreen():$('game').requestFullscreen())
  addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||busy)return
    if(mode==='paused'&&e.code==='KeyP'){if(!e.repeat)resume();return}
    if(!['run','count'].includes(mode))return
    controls.key(e,true)
    if(e.repeat)return
    if(e.code==='Escape'||e.code==='KeyP'){e.preventDefault();pause()}
    if(e.code==='KeyR'){pause();guarded(begin)}
    if(e.code==='KeyC')camera.cycle()
    if(e.code==='KeyV')camera.look(true)
  })
  addEventListener('keyup',e=>{
    controls.key(e,false)
    if(e.code==='KeyV')camera.look(false)
  })
  addEventListener('pagehide',pause)
  addEventListener('blur',pause)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
  addEventListener('resize',showScene)
  addEventListener('storage',e=>{
    if(e.key===storageKey&&!remote&&mode==='menu'&&!busy){read();use(local(account.name),false);close()}
  })
  setInterval(()=>{if(active==='Challenges'&&dialog.open)challenges()},60000)
  try{scene=createScene($('view'))}catch(error){console.warn(error)}
  home()
  if(online)guarded(async()=>{
    const state=await api('me')
    if(state.account)use(state.account,true)
  })
})()
