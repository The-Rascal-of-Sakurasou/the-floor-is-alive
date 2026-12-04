(()=>{
'use strict';
const $=id=>document.getElementById(id);
const canvas=$('game-canvas'),ctx=canvas.getContext('2d');
const ui={distance:$('distance'),score:$('score'),best:$('best'),hearts:$('hearts'),coins:$('coins'),combo:$('combo'),mood:$('mood'),start:$('start-screen'),pause:$('pause-screen'),over:$('game-over-screen'),dialogue:$('dialogue-text'),banner:$('event-banner')};
const day=new Date(),dayKey='floorDaily_'+day.getFullYear()+'-'+(day.getMonth()+1)+'-'+day.getDate();
const target=250+((Math.floor(Date.now()/86400000))%4)*50;
$('daily-goal').textContent=target+'m 到達';
$('daily-status').textContent=localStorage.getItem(dayKey)==='yes'?'本日の目標は達成済み。':'達成すると今日の記録に残る。';
let W=innerWidth,H=innerHeight,dpr=1;
function resize(){W=innerWidth;H=innerHeight;dpr=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);canvas.style.width=W+'px';canvas.style.height=H+'px';ctx.setTransform(dpr,0,0,dpr,0,0);}
addEventListener('resize',resize);resize();
const laneX=[-1,0,1],rows=[];
let state='ready',distance=0,score=0,best=Number(localStorage.getItem('floorBest')||0),coins=0,lives=3,combo=0,bestCombo=0;
let lane=1,playerX=0,jumpY=0,jumpV=0,invuln=0,shield=false,speed=17,elapsed=0,eventIn=8,reverseUntil=0,mood='ご機嫌',last=0,shake=0;
let laneUse=[0,0,0],dailyDone=localStorage.getItem(dayKey)==='yes';
let particles=[],flash=0,runCoins=0,streak=0;
ui.best.textContent=best+'m';
function say(text){ui.dialogue.textContent=text;}
function banner(text,ms=1800){ui.banner.textContent=text;ui.banner.hidden=false;clearTimeout(banner.timer);banner.timer=setTimeout(()=>ui.banner.hidden=true,ms);}
function rnd(a,b){return a+Math.random()*(b-a);}
function makeRow(z,safe=false){
 const row={z,items:[],done:false};
 if(!safe){
  const n=Math.random()<Math.min(.68,.25+distance/1300)?2:1;
  let choices=[0,1,2];
  const memory=laneUse.reduce((a,b)=>a+b,0),fav=laneUse.indexOf(Math.max(...laneUse));
  if(memory>20&&Math.random()<.48){choices.splice(choices.indexOf(fav),1);choices.unshift(fav);}
  for(let i=0;i<n;i++){
   const l=choices[i],roll=Math.random();
   row.items.push({lane:l,type:roll<.38?'hole':roll<.76?'crate':'bar'});
  }
  const safeLanes=[0,1,2].filter(l=>!row.items.some(x=>x.lane===l));
  const coinLane=safeLanes.length?safeLanes[Math.floor(Math.random()*safeLanes.length)]:Math.floor(Math.random()*3);
  if(Math.random()<.82)row.items.push({lane:coinLane,type:'coin',height:.8});
  if(Math.random()<.12){const bait=choices[0];row.items.push({lane:bait,type:'coin',height:1.35});}
 }
 return row;
}
function reset(){
 distance=0;score=0;coins=0;lives=3;combo=0;bestCombo=0;lane=1;playerX=0;jumpY=0;jumpV=0;invuln=0;shield=false;speed=17;elapsed=0;eventIn=8;reverseUntil=0;shake=0;laneUse=[0,0,0];particles=[];flash=0;runCoins=0;streak=0;
 rows.length=0;for(let i=0;i<18;i++)rows.push(makeRow(14+i*5,i<3));
 updateHud();ui.banner.hidden=true;
}
function start(){reset();state='playing';ui.start.hidden=true;ui.pause.hidden=true;ui.over.hidden=true;$('pause-button').hidden=false;say('「あ、来た来た。今日は長く遊ぼうね。」');}
function pause(){if(state!=='playing')return;state='paused';ui.pause.hidden=false;$('pause-button').hidden=true;}
function resume(){if(state!=='paused')return;state='playing';ui.pause.hidden=true;$('pause-button').hidden=false;last=performance.now();}
function updateHud(){ui.distance.textContent=Math.floor(distance)+'m';ui.score.textContent=Math.floor(score).toLocaleString();ui.hearts.textContent='♥ '.repeat(lives).trim()||'—';ui.coins.textContent=coins;ui.combo.textContent='×'+combo;ui.mood.textContent=mood;}
function finish(reason){
 if(state!=='playing')return;state='over';const m=Math.floor(distance);
 if(m>best){best=m;localStorage.setItem('floorBest',String(best));ui.best.textContent=best+'m';}
 if(distance>=target){localStorage.setItem(dayKey,'yes');$('daily-status').textContent='本日の目標達成済み。';}
 $('result-distance').textContent=m+'m';$('result-score').textContent=Math.floor(score).toLocaleString();$('result-coins').textContent=coins;$('result-combo').textContent=bestCombo;
 $('mission-result').textContent=distance>=target?'本日の挑戦状クリア。床は不満そうだ。':'本日の目標 '+target+'m（あと '+Math.max(0,target-m)+'m）';
 $('floor-final-line').textContent=reason||['「床の勝ち。異論は認めません。」','「今のは床のせいにしていいよ。」','「また来てね。次は本気出す。」','「その動き、覚えたからね。」'][Math.floor(Math.random()*4)];
 ui.over.hidden=false;$('pause-button').hidden=true;
}
function move(d){if(state!=='playing')return;if(performance.now()<reverseUntil)d=-d;lane=Math.max(0,Math.min(2,lane+d));}
function jump(){if(state!=='playing'||jumpY>0)return;jumpV=10.7;say('「ジャンプ？ そう来たか。」');}
function damage(text){if(invuln>0)return;if(shield){shield=false;invuln=1;say('「えっ、バリア持ってたの？」');return;}lives--;combo=0;invuln=1.25;shake=.28;flash=.25;say(text);if(lives<=0)finish('「あれ、もう終わり？ まだ準備運動なのに。」');updateHud();}
function collect(x,y){coins++;runCoins++;score+=60+Math.min(combo,15)*5;particles.push({x,y,life:.7,color:'#f3bd3d'});say(['「それ、床の貯金だったんだけど。」','「コイン返して。」','「拾うのは上手いね。」'][coins%3]);if(coins%5===0){shield=true;banner('シールド獲得！ 次のミスを1回防ぐ');}updateHud();}
function resolve(row){
 if(row.done)return;row.done=true;
 const danger=row.items.find(o=>o.lane===lane&&['hole','crate','bar'].includes(o.type));
 if(danger){if(danger.type==='hole'&&jumpY<.42)damage('「そこ、床がないって言ったっけ？」');else if(danger.type==='crate')damage('「正面から来るとは思わなかった？」');else if(danger.type==='bar'&&jumpY>1.05)damage('「高く飛びすぎ。頭上も見てね。」');else{combo++;bestCombo=Math.max(bestCombo,combo);score+=18+Math.min(combo,20)*3;}}
 else{combo++;bestCombo=Math.max(bestCombo,combo);score+=18+Math.min(combo,20)*3;}
 if(combo&&combo%5===0)say('「'+combo+'連続成功。調子に乗ってるね。」');
 const coin=row.items.find(o=>o.lane===lane&&o.type==='coin');
 if(coin&&jumpY>coin.height-.45){coin.type='taken';collect(W/2+laneX[lane]*W*.16,H*.48-jumpY*40);}
 updateHud();
}
function tick(dt){
 if(state==='playing'){
  elapsed+=dt;laneUse[lane]+=dt;speed=Math.min(29,17+elapsed*.22+Math.max(0,distance-300)*.002);distance+=speed*dt*.72;score+=speed*dt*.7;
  playerX+=(laneX[lane]-playerX)*Math.min(1,dt*13);jumpV-=25*dt;jumpY+=jumpV*dt;if(jumpY<0){jumpY=0;jumpV=0;}
  if(invuln>0)invuln-=dt;if(shake>0)shake=Math.max(0,shake-dt);if(flash>0)flash-=dt;
  rows.forEach(r=>{r.z-=speed*dt;if(r.z<.9&&r.z>-.5&&!r.done)resolve(r);});
  while(rows.length&&rows[0].z< -4){rows.shift();const far=rows[rows.length-1].z;rows.push(makeRow(far+5));}
  eventIn-=dt;if(eventIn<=0){const roll=Math.random();if(elapsed>12&&roll<.4){reverseUntil=performance.now()+1800;mood='ご乱心';banner('床の気まぐれ：左右操作が反転！');say('「左右、ちょっと交換しておきました。」');}else if(roll<.72){mood='不機嫌';banner('床が不機嫌になった。次の配置に注意！');say('「今日はちょっと意地悪するね。」');}else{mood='上機嫌';say('「安全な道？ あると思う？」');}eventIn=rnd(10,17);}
  if(elapsed>20&&Math.random()<dt*.025){const lines=['「さっきのルート、覚えてるよ。」','「そこに行くと思った。」','「床にも都合があるんです。」','「今のところ、いい感じ。悔しい。」'];say(lines[Math.floor(Math.random()*lines.length)]);}
  updateHud();
 }
}
function poly(points,fill,stroke){ctx.beginPath();ctx.moveTo(points[0][0],points[0][1]);for(let i=1;i<points.length;i++)ctx.lineTo(points[i][0],points[i][1]);ctx.closePath();ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=2;ctx.stroke();}}
function rounded(x,y,w,h,r,color){ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();}
function draw(){
 ctx.clearRect(0,0,W,H);ctx.fillStyle='#fff';ctx.fillRect(0,0,W,H);
 const horizon=H*.24,base=H*.94,center=W*.5,roadTop=W*.105,roadBottom=Math.min(W*.43,H*.68);
 // distant scenery and horizon
 ctx.fillStyle='#f3f7f6';ctx.fillRect(0,horizon,W,base-horizon);
 for(let i=0;i<12;i++){let x=(i*137+((distance*2)%137))%W;ctx.fillStyle=i%2?'#dfeae7':'#e8efed';ctx.fillRect(x,horizon-30,3,30);}
 // track silhouette
 poly([[center-roadTop,horizon],[center+roadTop,horizon],[center+roadBottom,base],[center-roadBottom,base]],'#34465c');
 // track shoulders
 poly([[center-roadTop-5,horizon],[center-roadTop,horizon],[center-roadBottom,base],[center-roadBottom-12,base]],'#9edfd2');
 poly([[center+roadTop,horizon],[center+roadTop+5,horizon],[center+roadBottom+12,base],[center+roadBottom,base]],'#9edfd2');
 // lane dividers dashed, perspective
 for(let laneN=1;laneN<=2;laneN++){const t=laneN/3,xTop=center-roadTop+roadTop*2*t,xBot=center-roadBottom+roadBottom*2*t;for(let k=0;k<12;k++){const p=(k/12+((distance*.018)%1))%1;const y=horizon+(base-horizon)*p*p;const x=xTop+(xBot-xTop)*p;const ww=1+p*3;ctx.fillStyle='#8e9baa';ctx.fillRect(x-ww/2,y,ww,Math.max(2,p*13));}}
 // speed lines
 for(let i=0;i<18;i++){const p=((i/18+distance*.013)%1);const y=horizon+(base-horizon)*p*p;ctx.strokeStyle='#d6e3e0';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(center-roadBottom*(.8+p*.2),y);ctx.lineTo(center-roadBottom*(.8+p*.2)-12*p,y+4+p*8);ctx.stroke();}
 // objects rows
 rows.forEach(row=>{if(row.z< -2||row.z>42)return;const p=1/(1+row.z*.095),y=horizon+(base-horizon)*p,scale=.18+p*.9;row.items.forEach(o=>{const x=center+laneX[o.lane]*roadBottom*.66*p;const s=scale;
  if(o.type==='hole'){ctx.fillStyle='#182435';ctx.beginPath();ctx.ellipse(x,y+4*s,22*s,8*s,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#8fe0d3';ctx.lineWidth=2*s;ctx.stroke();}
  if(o.type==='crate'){rounded(x-14*s,y-27*s,28*s,29*s,4*s,'#ee7862');ctx.strokeStyle='#9d423d';ctx.lineWidth=2*s;ctx.strokeRect(x-9*s,y-21*s,18*s,17*s);}
  if(o.type==='bar'){ctx.fillStyle='#d69b2f';ctx.fillRect(x-22*s,y-19*s,44*s,6*s);ctx.fillStyle='#f4c75d';ctx.fillRect(x-22*s,y-22*s,44*s,3*s);}
  if(o.type==='coin'){ctx.fillStyle='#d99c23';ctx.beginPath();ctx.arc(x,y-18*s,7*s,0,Math.PI*2);ctx.fill();ctx.fillStyle='#ffe18a';ctx.beginPath();ctx.arc(x,y-18*s,4*s,0,Math.PI*2);ctx.fill();}
 });});
 // player shadow and runner
 const px=center+playerX*roadBottom*.66,py=base-H*.075-jumpY*H*.075,ps=Math.min(1.5,W/600);
 ctx.fillStyle='#17212e25';ctx.beginPath();ctx.ellipse(px,base-H*.05,20*ps,7*ps,0,0,Math.PI*2);ctx.fill();
 if(invuln<=0||Math.floor(invuln*12)%2===0){
  ctx.save();ctx.translate(px,py);ctx.scale(ps,ps);
  if(shield){ctx.strokeStyle='#56aef2';ctx.lineWidth=4;ctx.beginPath();ctx.arc(0,-14,31,0,Math.PI*2);ctx.stroke();}
  rounded(-13,-43,26,34,7,'#8fe0d3');rounded(-10,-62,20,21,8,'#b5eee5');rounded(-9,-54,18,6,3,'#24364a');rounded(-15,-12,11,8,3,'#26384b');rounded(4,-12,11,8,3,'#26384b');
  ctx.restore();
 }
 particles.forEach(p=>{ctx.globalAlpha=Math.max(0,p.life);ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(p.x+rnd(-1,1),p.y-25*(1-p.life),4,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;});
 if(flash>0){ctx.fillStyle='rgba(235,85,85,'+(flash*.45)+')';ctx.fillRect(0,0,W,H);}
}
function frame(now){const dt=Math.min(.04,(now-last)/1000||0);last=now;tick(dt);draw();requestAnimationFrame(frame);}
function key(e){const k=e.key.toLowerCase();if(['arrowleft','arrowright','arrowup',' ','a','d','w','p','escape'].includes(k))e.preventDefault();if(k==='p'||k==='escape'){if(state==='playing')pause();else if(state==='paused')resume();return;}if(k==='arrowleft'||k==='a')move(-1);if(k==='arrowright'||k==='d')move(1);if(k==='arrowup'||k===' '||k==='w')jump();}
addEventListener('keydown',key);
$('start-button').addEventListener('click',start);$('retry-button').addEventListener('click',start);
$('pause-button').addEventListener('click',pause);$('resume-button').addEventListener('click',resume);$('pause-retry-button').addEventListener('click',start);
$('left-button').addEventListener('pointerdown',e=>{e.preventDefault();move(-1);});$('right-button').addEventListener('pointerdown',e=>{e.preventDefault();move(1);});$('jump-button').addEventListener('pointerdown',e=>{e.preventDefault();jump();});
addEventListener('error',()=>{$('fatal-error').hidden=false;});
ui.start.hidden=false;$('pause-button').hidden=true;updateHud();requestAnimationFrame(frame);
})();