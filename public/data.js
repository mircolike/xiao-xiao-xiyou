// 小小西游公开版数据：76护法（金36/紫26/蓝14，人9/魔17/仙24/兽26）
const HERO_RAW=[
["rulai","如来佛祖","金","仙"],["kongque","孔雀明王","金","兽"],["wukong","孙悟空","金","兽"],["tangseng","唐僧","金","人"],
["xuanyuan","轩辕黄帝","金","人"],["fuxi","伏羲","金","人"],["shennong","神农","金","人"],["tongtian","通天教主","金","仙"],
["yuanshi","元始天尊","金","仙"],["laojun","太上老君","金","仙"],["yudi","玉皇大帝","金","仙"],["wangmu","王母娘娘","金","仙"],
["xiwangmu","西王母","金","仙"],["donghua","东华帝君","金","仙"],["puti","菩提祖师","金","仙"],["randeng","燃灯古佛","金","仙"],
["guanyin","观音菩萨","金","仙"],["erlang","二郎神","金","仙"],["nezha","哪吒","金","仙"],["zhenyuan","镇元大仙","金","仙"],
["taiyi","太乙真人","金","仙"],["kongzi","孔子","金","人"],["xiangyu","项羽","金","人"],["qinglong","青龙","金","兽"],
["baihu","白虎","金","兽"],["zhuque","朱雀","金","兽"],["xuanwu","玄武","金","兽"],["qilin","麒麟","金","兽"],
["dapeng","大鹏金翅雕","金","兽"],["jiuling","九灵元圣","金","兽"],["qingshi","青狮王","金","魔"],["baixiang","白象王","金","魔"],
["liuer","六耳猕猴","金","兽"],["niumowang","牛魔王","金","魔"],["huangmei","黄眉大王","金","魔"],["baiyan","百眼魔君","金","魔"],
["bajie","猪八戒","紫","兽"],["shaseng","沙僧","紫","魔"],["bailong","白龙马","紫","兽"],["honghaier","红孩儿","紫","魔"],
["tieshan","铁扇公主","紫","魔"],["baigu","白骨精","紫","魔"],["change","嫦娥","紫","仙"],["heixiong","黑熊精","紫","兽"],
["zhizhu","盘丝大仙","紫","魔"],["huatuo","华佗","紫","人"],["sunsimiao","孙思邈","紫","人"],["lijing","李靖","紫","仙"],
["bixia","碧霞元君","紫","仙"],["leigong","雷公","紫","仙"],["dianmu","电母","紫","仙"],["longwang","龙王","紫","兽"],
["saitaisui","赛太岁","紫","魔"],["linggan","灵感大王","紫","魔"],["jinjiao","金角大王","紫","魔"],["yinjiao","银角大王","紫","魔"],
["xiezijing","蝎子精","紫","魔"],["nvguowang","女儿国国王","紫","人"],["nanjixianweng","南极仙翁","紫","仙"],["fulushou","福禄寿","紫","仙"],
["bifang","毕方","紫","兽"],["yingzhao","英招","紫","兽"],
["xiaozuanfeng","小钻风","蓝","兽"],["benbo","奔波儿灞","蓝","兽"],["babo","灞波儿奔","蓝","兽"],["tudigong","土地公","蓝","仙"],
["shanshen","山神","蓝","仙"],["lingxuzi","凌虚子","蓝","兽"],["baiyixiu","白衣秀士","蓝","兽"],["yutu","玉兔精","蓝","兽"],
["xinxian","杏仙","蓝","魔"],["shujing","树精","蓝","魔"],["yumian","玉面狐狸","蓝","兽"],["huli","虎力大仙","蓝","兽"],
["luli","鹿力大仙","蓝","兽"],["yangli","羊力大仙","蓝","兽"]];
const PASSIVES=["暴击","吸血","护盾","回血","反伤","战意","闪避","斩杀","全队攻","全队血","减伤","加速"];
const ROLES=["攻","防","法","辅"];
const SPELLS=["疯魔乱棍","大日如来真经","明王火焰咒","狮吼魔功","八九玄功","论语","道德经","如意棍法","夺命三斧","霸王枪法","罡盾击","五雷轰顶","三昧真火","定身咒","回春术","金刚罩","天魔解体","袖里乾坤","三尖两刃","混天绫","乾坤圈","玉净瓶","芭蕉扇","幌金绳","紫金葫芦","人种袋","金钵盂","紧箍咒","七十二变","筋斗云","法天象地","三头六臂","呼风唤雨","撒豆成兵"].map((n,i)=>({id:"s"+i,name:n,type:["单体","群体","治疗","护盾","增攻","降攻","眩晕","吸血"][i%8],power:120+(i*37)%260,cost:100}));
const HEROES=HERO_RAW.map((h,i)=>{
 const qm={蓝:1,紫:1.35,金:1.8}[h[2]];
 const role=ROLES[i%4];
 const base={hp:role==="防"?1500:role==="辅"?950:1150,atk:role==="攻"?165:role==="法"?150:115,def:role==="防"?70:42,spd:78+(i*13)%55};
 return{id:h[0],name:h[1],quality:h[2],faction:h[3],role,passive:PASSIVES[i%12],
  hp:Math.round(base.hp*qm),atk:Math.round(base.atk*qm),def:Math.round(base.def*qm),spd:base.spd,
  spell:SPELLS[i%SPELLS.length].id,img:(window.HERO_IMG||{})[h[0]]||""};
});
const HERO_MAP=Object.fromEntries(HEROES.map(h=>[h.id,h]));
const SPELL_MAP=Object.fromEntries(SPELLS.map(s=>[s.id,s]));
// 缘分：相邻配对38条 + 本命法术缘12条
const FATES=[];
for(let i=0;i<38;i++){const a=HEROES[(i*2)%76],b=HEROES[(i*2+7)%76];if(a.id!==b.id)FATES.push({a:a.id,b:b.id,name:a.name+"·"+b.name,atk:6,hp:6});}
const CHAPTERS=[["花果山","liuer"],["高老庄","bajie"],["流沙河","shaseng"],["白骨岭","baigu"],["火焰山","niumowang"]];
const BOSS_ROT=["jiuling","dapeng","qingshi","baixiang","huangmei","baiyan","liuer","niumowang"];
const EQUIPS=[];
["武器","防具","法宝"].forEach((slot,si)=>["蓝","紫","金"].forEach((q,qi)=>EQUIPS.push({id:"e"+si+qi,slot,quality:q,name:q+"·"+slot,atk:si===0?20+qi*25:0,hp:si===1?180+qi*220:0,def:si!==0?8+qi*10:0})));
