// 小小西游公开版 API：Cloudflare Pages Functions + D1（binding: DB）
// 共享大厅，无房间号。身份：client_id 私密 + token 哈希校验；大厅只公开 public_id。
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
   id INTEGER PRIMARY KEY AUTOINCREMENT,client_id TEXT,nickname TEXT,text TEXT,log_json TEXT,created_at INTEGER)` )]);
 for(const col of ["token_hash TEXT","public_id TEXT","last_battle_at INTEGER DEFAULT 0","last_feedback_at INTEGER DEFAULT 0"]){
  try{await db.prepare(`ALTER TABLE players ADD COLUMN ${col}`).run();}catch(e){}
 }
}
const clamp=(v,max)=>Math.max(0,Math.min(max,Math.floor(Number(v)||0)));
async function sha(s){
 const h=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s));
 return [...new Uint8Array(h)].map(x=>x.toString(16).padStart(2,"0")).join("");
}
const pubId=()=>"p"+crypto.randomUUID().replace(/-/g,"").slice(0,16);
async function lobby(db){
 const ps=await db.prepare(`SELECT public_id AS id,nickname,defense_json,power,tower,stage,wins,boss_damage
  FROM players WHERE public_id IS NOT NULL ORDER BY power DESC LIMIT 200`).all();
 const bs=await db.prepare(`SELECT attacker_name,defender_name,win,created_at FROM battles
  ORDER BY id DESC LIMIT 30`).all();
 return{players:ps.results,battles:bs.results};
}
// 校验身份：老账号首次带 token 来访时绑定（TOFU），之后必须匹配
async function auth(db,cid,token){
 if(!cid||!token||token.length<16)return null;
 const me=await db.prepare(`SELECT * FROM players WHERE client_id=?`).bind(cid).first();
 if(!me)return{me:null};
 const h=await sha(token);
 if(me.token_hash&&me.token_hash!==h)return null;
 if(!me.token_hash||!me.public_id){
  const pid=me.public_id||pubId();
  await db.prepare(`UPDATE players SET token_hash=?,public_id=? WHERE client_id=?`).bind(h,pid,cid).run();
  me.token_hash=h;me.public_id=pid;
 }
 return{me};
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
 const token=String(b.token||"").slice(0,128);
 if(path==="feedback"){
  const a=await auth(db,cid,token);
  if(!a||!a.me)return J({ok:false,error:"auth"},401);
  if(now-(a.me.last_feedback_at||0)<60000)return J({ok:false,error:"too fast"},429);
  await db.prepare(`UPDATE players SET last_feedback_at=? WHERE client_id=?`).bind(now,cid).run();
  await db.prepare(`INSERT INTO feedbacks(client_id,nickname,text,log_json,created_at)VALUES(?,?,?,?,?)`)
   .bind(cid,String(b.nickname||"").slice(0,24),String(b.text||"").slice(0,2000),
    JSON.stringify((b.log||[]).slice(-50)),now).run();
  return J({ok:true});
 }
 if(!cid)return J({ok:false,error:"clientId"},400);
 const a=await auth(db,cid,token);
 if(!a)return J({ok:false,error:"auth"},401);
 if(path==="join"){
  const nick=String(b.nickname||"无名修行者").slice(0,12);
  const st=b.state||{};
  if(!a.me){
   const pid=pubId();
   await db.prepare(`INSERT INTO players(client_id,nickname,state_json,defense_json,power,tower,stage,wins,created_at,updated_at,token_hash,public_id)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`)
    .bind(cid,nick,JSON.stringify(st).slice(0,200000),JSON.stringify(b.defense||[]),
     clamp(b.power,500000),clamp(st.tower,10000),clamp(st.stage,50),clamp(st.wins,100000),now,now,await sha(token),pid).run();
   return J({ok:true,existed:false,publicId:pid,lobby:await lobby(db)});
  }
  await db.prepare(`UPDATE players SET nickname=?,updated_at=? WHERE client_id=?`).bind(nick,now,cid).run();
  return J({ok:true,existed:true,publicId:a.me.public_id,lobby:await lobby(db)});
 }
 if(!a.me)return J({ok:false,error:"not joined"},404);
 if(path==="sync"){
  const st=b.state||{};
  await db.prepare(`UPDATE players SET nickname=?,state_json=?,defense_json=?,power=?,tower=?,stage=?,wins=?,updated_at=? WHERE client_id=?`)
   .bind(String(st.nickname||"").slice(0,12),JSON.stringify(st).slice(0,200000),
    JSON.stringify(b.defense||[]),clamp(b.power,500000),clamp(st.tower,10000),
    clamp(st.stage,50),clamp(st.wins,100000),now,cid).run();
  return J({ok:true});
 }
 if(path==="battle"){
  if(now-(a.me.last_battle_at||0)<5000)return J({ok:false,error:"too fast"},429);
  const df=await db.prepare(`SELECT nickname,client_id FROM players WHERE public_id=?`).bind(String(b.defenderId||"")).first();
  if(!df||df.client_id===cid)return J({ok:false,error:"defender"},400);
  await db.prepare(`UPDATE players SET last_battle_at=? WHERE client_id=?`).bind(now,cid).run();
  await db.prepare(`INSERT INTO battles(attacker_id,defender_id,attacker_name,defender_name,win,replay_json,created_at)VALUES(?,?,?,?,?,?,?)`)
   .bind(cid,String(b.defenderId||""),a.me.nickname,df.nickname,b.win?1:0,
    JSON.stringify(b.replay||{}).slice(0,20000),now).run();
  if(b.win)await db.prepare(`UPDATE players SET wins=wins+1 WHERE client_id=?`).bind(cid).run();
  return J({ok:true});
 }
 if(path==="boss"){
  const week=clamp(b.week,100000);
  const cap=Math.max(10000,(a.me.power||0)*100);
  const dmg=clamp(b.damage,cap);
  if(a.me.boss_week!==week)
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
