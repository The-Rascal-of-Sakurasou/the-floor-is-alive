import * as THREE from 'three';

const $ = (s) => document.querySelector(s);
const container=$('#game-container'), distanceEl=$('#distance'), scoreEl=$('#score'), bestEl=$('#best');
const heartsEl=$('#hearts'), coinsEl=$('#coins'), comboEl=$('#combo'), dialogueEl=$('#floor-dialogue');
const startScreen=$('#start-screen'), pauseScreen=$('#pause-screen'), overScreen=$('#game-over-screen');
const warningEl=$('#warning');
const dailyGoalEl=$('#daily-goal');
const today=new Date();
const dayKey=[today.getFullYear(),String(today.getMonth()+1).padStart(2,'0'),String(today.getDate()).padStart(2,'0')].join('-');
const dailyTarget=250+(Math.floor(today.getTime()/86400000)%4)*50;
const dailyKey='floorAliveDaily_'+dayKey;
let dailyDone=localStorage.getItem(dailyKey)==='done';
dailyGoalEl.textContent='本日の目標：'+dailyTarget+'m 到達'+(dailyDone?'　✓ 達成済み':'　／　達成すると記録に残る');

const scene=new THREE.Scene();
scene.background=new THREE.Color(0xffffff);
scene.fog=new THREE.Fog(0xffffff,25,100);
const camera=new THREE.PerspectiveCamera(58,innerWidth/innerHeight,.1,140);
camera.position.set(0,5.3,10); camera.lookAt(0,.2,-13);
const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.8)); renderer.setSize(innerWidth,innerHeight);
renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=1.18;
container.appendChild(renderer.domElement);
scene.add(new THREE.HemisphereLight(0xd9eaff,0x30394c,2.0));
const sun=new THREE.DirectionalLight(0xffffff,3.0);sun.position.set(-5,12,7);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);scene.add(sun);
const glow=new THREE.PointLight(0x69dcca,18,48);glow.position.set(4,4,-18);scene.add(glow);

const mat={
 floor:new THREE.MeshStandardMaterial({color:0x39475d,roughness:.78}),
 floor2:new THREE.MeshStandardMaterial({color:0x4b5c73,roughness:.72}),
 trim:new THREE.MeshStandardMaterial({color:0x8fe0d3,emissive:0x145e55,emissiveIntensity:.45}),
 player:new THREE.MeshStandardMaterial({color:0x8fe0d3,roughness:.4,metalness:.08}),
 visor:new THREE.MeshStandardMaterial({color:0x172536,roughness:.55}),
 block:new THREE.MeshStandardMaterial({color:0xf07862,roughness:.48}),
 bar:new THREE.MeshStandardMaterial({color:0xf2b84b,roughness:.5}),
 warning:new THREE.MeshStandardMaterial({color:0xffd36a,emissive:0x805000,emissiveIntensity:.6}),
 coin:new THREE.MeshStandardMaterial({color:0xffd34f,metalness:.7,roughness:.25,emissive:0x694400,emissiveIntensity:.25})
};
const laneX=[-2.5,0,2.5], rowSpacing=5, rows=[], rowCount=20;
const ground=new THREE.Group();scene.add(ground);
const tileGeo=new THREE.BoxGeometry(2.36,.38,4.78);
const edgeGeo=new THREE.BoxGeometry(2.38,.06,4.8);
const blockGeo=new THREE.BoxGeometry(1.28,1.45,1.0);
const barGeo=new THREE.BoxGeometry(1.85,.22,.24);
const coinGeo=new THREE.TorusGeometry(.28,.09,8,18);
const player=new THREE.Group();scene.add(player);
const body=new THREE.Mesh(new THREE.BoxGeometry(.72,1.05,.62),mat.player);body.position.y=.62;body.castShadow=true;player.add(body);
const head=new THREE.Mesh(new THREE.SphereGeometry(.32,18,14),mat.player);head.position.y=1.35;head.castShadow=true;player.add(head);
const visor=new THREE.Mesh(new THREE.BoxGeometry(.42,.12,.04),mat.visor);visor.position.set(0,1.38,-.29);player.add(visor);
const feet=new THREE.Mesh(new THREE.BoxGeometry(.78,.18,.68),mat.visor);feet.position.y=.12;player.add(feet);
const shieldRing=new THREE.Mesh(new THREE.TorusGeometry(.78,.055,8,36),new THREE.MeshStandardMaterial({color:0x55b9ff,emissive:0x145a9b,emissiveIntensity:.7}));shieldRing.rotation.x=Math.PI/2;shieldRing.position.y=.72;shieldRing.visible=false;player.add(shieldRing);

const laneMemory=JSON.parse(localStorage.getItem('floorAliveLaneMemory')||'[0,0,0]');
let laneRun=[0,0,0];
let runDistance=0,runTime=0,speed=16.5,targetLane=1,velocityY=0,grounded=true;
let lives=3,coins=0,score=0,combo=0,bestCombo=0,invulnerable=0;
let state='ready',quoteTimer=0,eventTimer=9,reverseUntil=0,shake=0,runSeed=0;
let collectedThisRun=0,nearMisses=0,rowsPassed=0,hasShield=false;
let best=Number(localStorage.getItem('floorAliveBest')||0);
let totalCoins=Number(localStorage.getItem('floorAliveCoins')||0);
bestEl.textContent=best+' m';
let rngState=1;
function random(){rngState=(rngState*1664525+1013904223)>>>0;return rngState/4294967296;}
function resetRandom(){rngState=(Date.now()^Math.floor(Math.random()*0xffffffff))>>>0;}
function say(t){dialogueEl.textContent=t;dialogueEl.style.opacity='1';}
function sound(freq=520,duration=.07,type='sine'){
 try{const ctx=new (window.AudioContext||window.webkitAudioContext)();const osc=ctx.createOscillator(),gain=ctx.createGain();osc.type=type;osc.frequency.value=freq;gain.gain.setValueAtTime(.055,ctx.currentTime);gain.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+duration);osc.connect(gain);gain.connect(ctx.destination);osc.start();osc.stop(ctx.currentTime+duration);osc.onended=()=>ctx.close();}catch(e){}
}
function makeRow(z){
 const group=new THREE.Group();group.position.z=z;ground.add(group);
 const tiles=[],edges=[],hazards=[],coinsMeshes=[];
 for(let lane=0;lane<3;lane++){
  const tile=new THREE.Mesh(tileGeo,random()>.5?mat.floor:mat.floor2);tile.position.set(laneX[lane],-.25,0);tile.receiveShadow=true;group.add(tile);tiles.push(tile);
  const edge=new THREE.Mesh(edgeGeo,mat.trim);edge.position.set(laneX[lane],-.045,0);group.add(edge);edges.push(edge);
  const block=new THREE.Mesh(blockGeo,mat.block);block.position.set(laneX[lane],.72,0);block.castShadow=true;block.visible=false;group.add(block);
  const bar=new THREE.Mesh(barGeo,mat.bar);bar.position.set(laneX[lane],1.02,0);bar.castShadow=true;bar.visible=false;group.add(bar);
  const coin=new THREE.Mesh(coinGeo,mat.coin);coin.position.set(laneX[lane],1.0,-.3);coin.rotation.y=Math.PI/2;coin.visible=false;group.add(coin);
  hazards.push({block,bar,type:'none'});coinsMeshes.push(coin);
 }
 const row={group,tiles,edges,hazards,coinsMeshes,resolved:false,pattern:'clear'};
 configureRow(row,true);rows.push(row);return row;
}
function configureRow(row,safeStart=false){
 row.resolved=false;row.pattern='clear';
 row.tiles.forEach((t)=>t.visible=true);
 row.edges.forEach(e=>e.visible=true);
 row.hazards.forEach(h=>{h.block.visible=false;h.bar.visible=false;h.type='none';});
 row.coinsMeshes.forEach(c=>{c.visible=false;c.position.y=1.0;});
 if(safeStart)return;
 const difficulty=Math.min(.72,runDistance/850);
 const hazardCount=random()<.18+difficulty*.48?2:1;
 const lanes=[0,1,2].sort(()=>random()-.5);
 const memoryTotal=laneMemory.reduce((a,b)=>a+b,0);
 const favoriteLane=laneMemory.indexOf(Math.max(...laneMemory));
 if(memoryTotal>12&&random()<Math.min(.58,.18+laneMemory[favoriteLane]/memoryTotal*.55)){lanes.splice(lanes.indexOf(favoriteLane),1);lanes.unshift(favoriteLane);}
 const chosen=lanes.slice(0,hazardCount);
 chosen.forEach((lane,index)=>{
  const h=row.hazards[lane];
  const roll=random();
  if(roll<.36){h.type='gap';row.tiles[lane].visible=false;row.edges[lane].visible=false;}
  else if(roll<.72){h.type='block';h.block.visible=true;}
  else {h.type='bar';h.bar.visible=true;}
 });
 row.pattern=chosen.map(l=>row.hazards[l].type).join('-');
 const available=[0,1,2].filter(l=>row.hazards[l].type==='none');
 const coinLane=available.length?available[Math.floor(random()*available.length)]:Math.floor(random()*3);
 if(random()<.76){
  const coin=row.coinsMeshes[coinLane];coin.visible=true;
  if(row.hazards[coinLane].type==='gap')coin.position.y=1.65;
 }
 // Rare bait: a coin floats above a risky tile, but it remains physically collectible.
 if(random()<.13){
  const bait=chosen[Math.floor(random()*chosen.length)];
  row.coinsMeshes[bait].visible=true;row.coinsMeshes[bait].position.y=1.65;
 }
}
for(let i=0;i<rowCount;i++)makeRow(-i*rowSpacing-3);

const scenery=[];
for(let i=0;i<24;i++){
 const g=new THREE.Group();
 const pole=new THREE.Mesh(new THREE.BoxGeometry(.12,2.6,.12),mat.visor);pole.position.y=1.2;
 const lamp=new THREE.Mesh(new THREE.SphereGeometry(.13,10,8),mat.trim);lamp.position.y=2.5;g.add(pole,lamp);
 g.position.set(i%2===0?-5.2:5.2,0,-Math.floor(i/2)*10-4);scene.add(g);scenery.push(g);
}
function hud(){
 distanceEl.textContent=Math.floor(runDistance)+' m';scoreEl.textContent=Math.floor(score).toLocaleString();
 heartsEl.textContent='♥ '.repeat(lives).trim()||'—';coinsEl.textContent=coins;comboEl.textContent='x'+combo;
}
function resetRun(){
 resetRandom();laneRun=[0,0,0];runDistance=0;runTime=0;speed=16.5;targetLane=1;velocityY=0;grounded=true;
 lives=3;coins=0;score=0;combo=0;bestCombo=0;invulnerable=0;collectedThisRun=0;nearMisses=0;rowsPassed=0;hasShield=false;
 quoteTimer=2.8;eventTimer=10;reverseUntil=0;shake=0;
 player.position.set(0,0,0);player.visible=true;
 rows.forEach((r,i)=>{r.group.position.z=-i*rowSpacing-3;configureRow(r,i<4);});
 scenery.forEach((p,i)=>p.position.z=-Math.floor(i/2)*10-4);
 hud();warningEl.classList.add('hidden');
}
function start(){resetRun();state='playing';startScreen.classList.add('hidden');pauseScreen.classList.add('hidden');overScreen.classList.add('hidden');$('#pause-button').classList.remove('hidden');say('「あ、来た来た。今日は長く遊ぼうね。」');}
function pause(){if(state!=='playing')return;state='paused';pauseScreen.classList.remove('hidden');}
function resume(){if(state!=='paused')return;state='playing';pauseScreen.classList.add('hidden');}
function finish(reason){
 if(state!=='playing')return;state='over';
 const meters=Math.floor(runDistance);
 for(let i=0;i<3;i++)laneMemory[i]+=laneRun[i];
 localStorage.setItem('floorAliveLaneMemory',JSON.stringify(laneMemory));
 if(meters>best){best=meters;localStorage.setItem('floorAliveBest',String(best));bestEl.textContent=best+' m';}
 totalCoins+=coins;localStorage.setItem('floorAliveCoins',String(totalCoins));
 const missionWon=runDistance>=dailyTarget;
 if(missionWon&&!dailyDone){dailyDone=true;localStorage.setItem(dailyKey,'done');dailyGoalEl.textContent='本日の目標：'+dailyTarget+'m 到達　✓ 達成済み';}
 $('#result-distance').textContent=meters+' m';$('#result-score').textContent=Math.floor(score).toLocaleString();
 $('#result-coins').textContent=coins;$('#result-combo').textContent=bestCombo;
 $('#mission-result').textContent=missionWon?'本日の目標達成！ 床は少し悔しそうだ。': '本日の目標：'+dailyTarget+'m（あと'+Math.max(0,dailyTarget-meters)+'m）';
 $('#floor-final-line').textContent=reason||['「床の勝ち。異論は認めません。」','「今の、床のせいにしていいよ。」','「また来てね。次はもっと本気出す。」','「その記録、覚えておくから。」'][Math.floor(Math.random()*4)];
 overScreen.classList.remove('hidden');$('#pause-button').classList.add('hidden');warningEl.classList.add('hidden');
}
function move(dir){
 if(state!=='playing')return;
 const d=performance.now()<reverseUntil?-dir:dir;
 targetLane=THREE.MathUtils.clamp(targetLane+d,0,2);
}
function jump(){
 if(state!=='playing'||!grounded)return;
 velocityY=10.6;grounded=false;sound(300,.08,'triangle');
}
function hit(reason){
 if(invulnerable>0)return;
 if(hasShield){hasShield=false;invulnerable=1.1;say('「バリア？ そんなの聞いてない。」');sound(180,.18,'sawtooth');return;}
 lives--;combo=0;invulnerable=1.25;shake=.28;sound(120,.22,'sawtooth');say(reason);
 if(lives<=0)finish('「あれ、もう終わり？ まだ準備運動なのに。」');
 hud();
}
function onKey(e){
 const k=e.key.toLowerCase();
 if(['arrowleft','arrowright','arrowup',' ','a','d','w'].includes(k))e.preventDefault();
 if(k==='p'||k==='escape'){if(state==='playing')pause();else if(state==='paused')resume();return;}
 if(k==='arrowleft'||k==='a')move(-1);
 if(k==='arrowright'||k==='d')move(1);
 if(k==='arrowup'||k===' '||k==='w')jump();
}
addEventListener('keydown',onKey);
$('#left-button').addEventListener('pointerdown',()=>move(-1));
$('#right-button').addEventListener('pointerdown',()=>move(1));
$('#jump-button').addEventListener('pointerdown',jump);
$('#start-button').addEventListener('click',start);
$('#retry-button').addEventListener('click',start);
$('#pause-button').addEventListener('click',pause);
$('#resume-button').addEventListener('click',resume);
$('#pause-retry-button').addEventListener('click',start);

function processRow(row){
 if(row.resolved||Math.abs(row.group.position.z)>.58)return;
 row.resolved=true;rowsPassed++;
 const lane=targetLane,h=row.hazards[lane],y=player.position.y;
 if(h.type==='gap'&&y<.58){hit('「そこ、床がないって言ったっけ？」');}
 else if(h.type==='block'){hit('「正面から来るとは思わなかった？」');}
 else if(h.type==='bar'&&y<1.18){hit('「くぐるのは反則。ジャンプしてね。」');}
 else{
  combo++;bestCombo=Math.max(bestCombo,combo);
  const bonus=10+Math.min(combo,20)*2;score+=bonus;
  if(combo>1&&combo%5===0){say('「連続成功 '+combo+' 回。ちょっと調子いいじゃん。」');sound(700,.1);}
  else if(random()<.14)say('「……今のは、まあ上手だった。」');
  if(h.type!=='none')nearMisses++;
 }
 const coin=row.coinsMeshes[lane];
 if(coin.visible&&y>=(coin.position.y-.85)&&y<coin.position.y+1.1){
  coin.visible=false;coins++;collectedThisRun++;score+=50+Math.min(combo,15)*5;
  sound(850,.09,'sine');say(['「それ、床の貯金だったんだけど。」','「コイン返して。」','「拾うのは上手いね。」'][coins%3]);
  if(coins%5===0){hasShield=true;say('「5枚目。……変なもの拾ったね。」');}
 }
 hud();
}
function update(dt){
 if(state==='playing'){
  runTime+=dt;laneRun[targetLane]+=dt;speed=Math.min(28,16.5+runTime*.19+Math.max(0,runDistance-300)*.002);
  runDistance+=speed*dt*.72;score+=speed*dt*.72;
  if(invulnerable>0){invulnerable=Math.max(0,invulnerable-dt);player.visible=Math.floor(invulnerable*12)%2===0;}
  else player.visible=true;
  player.position.x=THREE.MathUtils.damp(player.position.x,laneX[targetLane],13,dt);
  velocityY-=25*dt;player.position.y+=velocityY*dt;
  if(player.position.y<=0){player.position.y=0;velocityY=0;grounded=true;}
  body.rotation.x=grounded?Math.sin(runTime*speed*.55)*.055:-.12;
  shieldRing.visible=hasShield;shieldRing.rotation.z+=dt*1.8;
  player.rotation.z=THREE.MathUtils.damp(player.rotation.z,(laneX[targetLane]-player.position.x)*-.12,9,dt);
  rows.forEach(row=>{
   row.group.position.z+=speed*dt;
   row.coinsMeshes.forEach(c=>{if(c.visible)c.rotation.z+=dt*2.8;});
   processRow(row);
   if(row.group.position.z>7){row.group.position.z-=rowCount*rowSpacing;configureRow(row);}
  });
  scenery.forEach(p=>{p.position.z+=speed*dt;if(p.position.z>9)p.position.z-=120;});
  eventTimer-=dt;
  if(eventTimer<=0){
   if(runTime>14&&Math.random()<.42){
    reverseUntil=performance.now()+1600;warningEl.textContent='床の気まぐれ：左右反転！';warningEl.classList.remove('hidden');
    say('「ちょっとだけ左右を交換しまーす。」');setTimeout(()=>warningEl.classList.add('hidden'),1500);
   }else{
    const lines=['「次の分岐、ちゃんと見てる？」','「安全地帯？ そんなものは気分次第。」','「最近、避け方が読めてきたよ。」','「急がなくていいよ。床は逃げないから。」'];
    say(lines[Math.floor(Math.random()*lines.length)]);
   }
   eventTimer=11+Math.random()*8;
  }
  quoteTimer-=dt;if(quoteTimer<=0){if(random()<.45)say(['「あ、そこ行くんだ。」','「そのルート好きだね。」','「床にも心の準備が必要です。」','「今のところ、いい感じ。」'][Math.floor(random()*4)]);quoteTimer=5+random()*5;}
  hud();distanceEl.textContent=Math.floor(runDistance)+' m';
 }
 if(shake>0){shake=Math.max(0,shake-dt);camera.position.x+=(Math.random()-.5)*shake*1.8;}
 const camX=player.position.x*.18;
 camera.position.x=THREE.MathUtils.damp(camera.position.x,camX,2.5,dt);
 camera.lookAt(player.position.x*.12,.2,-13);
 head.rotation.y=Math.sin(runTime*2)*.06;
}
const clock=new THREE.Clock();
function animate(){requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.04);update(dt);renderer.render(scene,camera);}
animate();
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});
