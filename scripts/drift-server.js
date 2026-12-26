'use strict'
// Standalone, same-origin host for shared accounts. Only the game assets are served.
const {createServer}=require('node:http')
const {DatabaseSync}=require('node:sqlite')
const {randomBytes,scrypt,timingSafeEqual}=require('node:crypto')
const {promisify}=require('node:util')
const {readFileSync}=require('node:fs')
const {join}=require('node:path')
const game=require('../js/drift/engine')
const root=join(__dirname,'..')
const derive=promisify(scrypt)
const token=()=>randomBytes(32).toString('hex')
const assert=(ok,msg)=>{if(!ok)throw new Error(msg)}
const ttl=30*86400000

function makeServer(filename, clock=Date.now, origin='') {
  const db=new DatabaseSync(filename)
  db.exec(`PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS users(name TEXT PRIMARY KEY COLLATE NOCASE, salt TEXT, digest BLOB, state TEXT);
    CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY, name TEXT, expires INTEGER);
    CREATE TABLE IF NOT EXISTS records(name TEXT, track INTEGER, car INTEGER, ms INTEGER, PRIMARY KEY(name,track));
    CREATE TABLE IF NOT EXISTS street_records(name TEXT, track INTEGER, car INTEGER, ms INTEGER, PRIMARY KEY(name,track));`)
  const runs=new Map(), attempts=new Map()
  const assets=['games.html',...[
    'style.css','engine.js','traffic.js','controls.js','effects.js','app.js','car.js',
    'vehicles.js','cockpit.js','scene.js','vendor/three-0.160.1.min.js','atlantic.webp',
    'day.webp','night.webp','facades.webp'
  ].map(file=>'js/drift/'+file)]
  const mime={html:'text/html; charset=utf-8',css:'text/css',js:'text/javascript',webp:'image/webp'}
  const board=mode=>mode==='street'?'street_records':'records'
  function save(name,state,record) {
    db.exec('BEGIN IMMEDIATE')
    try {
      db.prepare('UPDATE users SET state=? WHERE name=?').run(JSON.stringify(state),name)
      if(record) db.prepare('INSERT OR REPLACE INTO '+board(record.mode)+' VALUES(?,?,?,?)').run(name,record.track,record.car,record.ms)
      db.exec('COMMIT')
    } catch(e){db.exec('ROLLBACK');throw e}
  }
  const server=createServer(async(req,res)=>{
    const send=(value,status=200)=>{
      res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'})
      res.end(JSON.stringify(value))
    }
    try {
      const path=req.url.split('?')[0]
      if(!path.startsWith('/api/')) {
        const asset=path==='/'?'games.html':path.slice(1)
        if(!assets.includes(asset))return send({},404)
        let file=readFileSync(join(root,asset))
        if(asset==='games.html')file=file.toString().replace('href="index.html"','href="https://vemkos.github.io/vskbanken/"').replace('<head>', '<head><meta name="nd-server" content="1">')
        res.writeHead(200,{'Content-Type':mime[asset.split('.').pop()],'X-Content-Type-Options':'nosniff'})
        return res.end(file)
      }
      const sid=(req.headers.cookie||'').match(/(?:^|; *)nd=([a-f0-9]{64})(?:;|$)/)?.[1]||''
      const user=()=>db.prepare('SELECT u.name, state FROM sessions s JOIN users u ON u.name=s.name WHERE s.id=? AND s.expires>?').get(sid,clock())
      const view=()=>{const row=user();return {online:true,now:clock(),account:row?{name:row.name,p:JSON.parse(row.state)}:null}}
      if(req.method==='GET'&&path==='/api/me')return send(view())
      if(req.method==='GET'&&path==='/api/board') {
        const params=new URL(req.url,'http://localhost').searchParams
        const id=Number(params.get('track')),mode=params.get('mode')??'solo'
        assert(Number.isInteger(id)&&game.tracks[id],'Unknown route')
        assert(game.modes.includes(mode),'Unknown race mode')
        return send(db.prepare('SELECT name,car,ms FROM '+board(mode)+' WHERE track=? ORDER BY ms,name LIMIT 10').all(id))
      }
      assert(req.method==='POST'&&req.headers['content-type']==='application/json','Expected JSON')
      const expected=origin||'http://'+req.headers.host
      assert(req.headers.origin===expected,'Invalid origin')
      let raw=''
      // A 17-bit analogue input takes at most six decimal digits plus a comma.
      const limit=path==='/api/finish'?game.maxFrames*7+1024:4096
      for await(const chunk of req) {raw+=chunk;assert(raw.length<limit,'Run too large')}
      const data=JSON.parse(raw)
      const cookie=(s,age)=>res.setHeader('Set-Cookie','nd='+s+'; HttpOnly; SameSite=Strict; Path=/api; Max-Age='+age+(expected.startsWith('https:')?'; Secure':''))
      if(path==='/api/logout'){
        db.prepare('DELETE FROM sessions WHERE id=?').run(sid)
        cookie('',0)
        return send({ok:true})
      }
      if(path==='/api/login'||path==='/api/register') {
        const {name,password}=data
        assert(typeof name==='string'&&name.toLowerCase()!=='guest'&&/^[a-zA-Z0-9_]{3,16}$/.test(name),'Choose 3–16 letters, numbers or underscores')
        assert(typeof password==='string'&&password.length>=10&&password.length<=128,'Use 10–128 characters for your password')
        const ip=req.socket.remoteAddress
        const times=(attempts.get(ip)||[]).filter(t=>clock()-t<60000)
        assert(times.length<20,'Try again in one minute')
        attempts.set(ip,[...times,clock()])
        const old=db.prepare('SELECT name,salt,digest FROM users WHERE name=?').get(name)
        const salt=old?.salt||token()
        const hash=await derive(password,salt,64,{N:32768,r:8,p:3,maxmem:64*1024*1024})
        if(path==='/api/register') {
          assert(!old&&db.prepare('INSERT OR IGNORE INTO users VALUES(?,?,?,?)').run(name,salt,hash,JSON.stringify(game.fresh())).changes,'Name already taken')
        }else assert(old&&timingSafeEqual(old.digest,hash),'Incorrect name or password')
        const id=token()
        db.prepare('DELETE FROM sessions WHERE expires<=? OR id=?').run(clock(),sid)
        db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(id,old?.name||name,clock()+ttl)
        cookie(id,ttl/1000)
        return send({name:old?.name||name,p:JSON.parse(db.prepare('SELECT state FROM users WHERE name=?').get(name).state),now:clock()})
      }
      const row=user()
      assert(row&&data.name===row.name,'Sign in again')
      const {name}=row,p=JSON.parse(row.state)
      if(path==='/api/car') {
        game.select(p,data.car)
        save(name,p)
        return send({p})
      }
      if(path==='/api/start') {
        assert(game.canRace(p,data.track)&&p.car===data.car,'Check your car and route')
        const mode=data.mode??'solo'
        assert(game.modes.includes(mode),'Unknown race mode')
        const run={ticket:token(),track:data.track,car:p.car,mode,start:clock()}
        runs.set(name,run)
        return send({ticket:run.ticket})
      }
      if(path==='/api/finish') {
        const entry=runs.get(name)
        assert(entry&&entry.ticket===data.ticket&&clock()-entry.start<1800000,'Run expired or replaced')
        const race=game.replay(entry.track,entry.car,data.inputs,entry.mode)
        assert(clock()-entry.start+500>=race.frame*1000/game.hz,'Invalid elapsed time')
        const result=game.finish(p,race,clock())
        save(name,p,result.record?race:null)
        runs.delete(name)
        return send({result,p,now:clock()})
      }
      send({},404)
    }catch(e){
      send({error:e.code||e instanceof SyntaxError?'Request failed':e.message},400)
    }
  })
  server.on('close',()=>db.close())
  return server
}
if(require.main===module){
  const origin=process.env.DRIFT_ORIGIN||''
  const port=Number(process.env.PORT||3000)
  const host=process.env.HOST||'127.0.0.1'
  makeServer(process.env.DRIFT_DB||join(require('node:os').homedir(),'nordic.sqlite'),Date.now,origin).listen(port,host,()=>console.log('Nordic Drift listening on '+host+' port '+port))
}
module.exports={makeServer}
