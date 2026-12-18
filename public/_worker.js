// 小小西游公开版 API：Cloudflare Pages Functions + D1（binding: DB）
// 共享大厅，无房间号。客户端权威（朋友小圈子），数值做上限钳制。
const J=(o,s=200)=>new Response(JSON.stringify(o),{status:s,headers:{"content-type":"application/json"}});
async function ensure(db){
 await db.batch([
  db.prepare(`CREATE TABLE IF NOT EXISTS players(
   client_id TEXT PRIMARY KEY,nickname TEXT,room_code TEXT DEFAULT 'LOBBY',
   state_json TEXT,defense_json TEXT,power INTEGER DEFAULT 0,tower INTEGER DEFAULT 1,
   stage INTEGER DEFAULT 1,wins INTEGER DEFAULT 0,boss_week INTEGER DEFAULT 0,
   boss_damage INTEGER DEFAULT 0,created_at INTEGER,updated_at INTEGER)`),
  db.prepare(`CREATE TABLE IF NOT EXISTS battles(
   id INTEGER PRIMARY KEY AUTOINCREMENT,attacker_id TEXT,defender_id TEXT,
   attacker_name TEXT,defender_name TEXT,win INTEGER,replay_json TEXT,created_at INTEGER)`),
  db.prepare(`CREATE TABLE IF NOT EXISTS feedbacks(
   id INTEGER PRIMARY KEY AUTOINCREMENT,client_id TEXT,nickname TEXT,text TEXT,log_json TEXT,created_at INTEGER)`)]);
}
const clamp=(v,max)=>Math.max(0,Math.min(max,Math.floor(Number(v)||0)));
async function lobby(db){
 const ps=await db.prepare(`SELECT client_id,nickname,defense_json,power,tower,stage,wins,boss_damage
  FROM players ORDER BY power DESC LIMIT 200`).all();
 const bs=await db.prepare(`SELECT attacker_name,defender_name,win,created_at FROM battles
  ORDER BY id DESC LIMIT 30`).all();
 return{players:ps.results,battles:bs.results};
}
async function handleApi(request,env,params){
 const db=env.DB;
 if(!db)return J({ok:false,error:"D1 binding DB missing"},500);
 await ensure(db);
 const path=(params.path||[]).join("/");
 const now=Date.now();
 if(request.method==="GET"&&path==="room"){
  return J({ok:true,...await lobby(db)});
 }
 if(request.method!=="POST")return J({ok:false,error:"method"},405);
 let b={};try{b=await request.json();}catch(e){}
 const cid=String(b.clientId||"").slice(0,64);
 if(path==="feedback"){
  await db.prepare(`INSERT INTO feedbacks(client_id,nickname,text,log_json,created_at)VALUES(?,?,?,?,?)`)
   .bind(cid,String(b.nickname||"").slice(0,24),String(b.text||"").slice(0,2000),
    JSON.stringify((b.log||[]).slice(-50)),now).run();
  return J({ok:true});
 }
 if(!cid)return J({ok:false,error:"clientId"},400);
 if(path==="join"){
  const nick=String(b.nickname||"无名修行者").slice(0,12);
  const ex=await db.prepare(`SELECT client_id FROM players WHERE client_id=?`).bind(cid).first();
  const st=b.state||{};
  await db.prepare(`INSERT INTO players(client_id,nickname,state_json,defense_json,power,tower,stage,wins,created_at,updated_at)
   VALUES(?,?,?,?,?,?,?,?,?,?)
   ON CONFLICT(client_id)DO UPDATE SET nickname=excluded.nickname,updated_at=excluded.updated_at`)
   .bind(cid,nick,JSON.stringify(st).slice(0,200000),JSON.stringify(b.defense||[]),
    clamp(b.power,10000000),clamp(st.tower,100000),clamp(st.stage,50),clamp(st.wins,1000000),now,now).run();
  return J({ok:true,existed:!!ex,lobby:await lobby(db)});
 }
 if(path==="sync"){
  const st=b.state||{};
  await db.prepare(`UPDATE players SET nickname=?,state_json=?,defense_json=?,power=?,tower=?,stage=?,wins=?,updated_at=? WHERE client_id=?`)
   .bind(String(st.nickname||"").slice(0,12),JSON.stringify(st).slice(0,200000),
    JSON.stringify(b.defense||[]),clamp(b.power,10000000),clamp(st.tower,100000),
    clamp(st.stage,50),clamp(st.wins,1000000),now,cid).run();
  return J({ok:true});
 }
 if(path==="battle"){
  const me=await db.prepare(`SELECT nickname FROM players WHERE client_id=?`).bind(cid).first();
  const df=await db.prepare(`SELECT nickname FROM players WHERE client_id=?`).bind(String(b.defenderId||"")).first();
  await db.prepare(`INSERT INTO battles(attacker_id,defender_id,attacker_name,defender_name,win,replay_json,created_at)VALUES(?,?,?,?,?,?,?)`)
   .bind(cid,String(b.defenderId||""),me?me.nickname:"?",df?df.nickname:"?",b.win?1:0,
    JSON.stringify(b.replay||{}).slice(0,20000),now).run();
  if(b.win)await db.prepare(`UPDATE players SET wins=wins+1 WHERE client_id=?`).bind(cid).run();
  return J({ok:true});
 }
 if(path==="boss"){
  const week=clamp(b.week,100000),dmg=clamp(b.damage,100000000);
  const me=await db.prepare(`SELECT boss_week FROM players WHERE client_id=?`).bind(cid).first();
  if(me&&me.boss_week!==week)
   await db.prepare(`UPDATE players SET boss_week=?,boss_damage=? WHERE client_id=?`).bind(week,dmg,cid).run();
  else
   await db.prepare(`UPDATE players SET boss_week=?,boss_damage=boss_damage+? WHERE client_id=?`).bind(week,dmg,cid).run();
  return J({ok:true});
 }
 return J({ok:false,error:"not found"},404);
}

export default{async fetch(request,env){
 const url=new URL(request.url);
 if(url.pathname.startsWith("/api/")){
   const parts=url.pathname.slice(5).split("/").filter(Boolean);
   return handleApi(request,env,{path:parts});
 }
 return env.ASSETS.fetch(request);
}};
