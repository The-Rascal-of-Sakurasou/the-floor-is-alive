import * as THREE from 'three';

const container = document.querySelector('#game-container');
const distanceEl = document.querySelector('#distance');
const bestEl = document.querySelector('#best');
const dialogueEl = document.querySelector('#floor-dialogue');
const startScreen = document.querySelector('#start-screen');
const gameOverScreen = document.querySelector('#game-over-screen');
const resultDistance = document.querySelector('#result-distance');
const finalLine = document.querySelector('#floor-final-line');
const startButton = document.querySelector('#start-button');
const retryButton = document.querySelector('#retry-button');
const versusButton = document.querySelector('#versus-button');

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xffffff);
scene.fog = new THREE.Fog(0xffffff, 22, 90);
const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.1, 130);
camera.position.set(0, 5.2, 9.5);
camera.lookAt(0, 0, -12);

const renderer = new THREE.WebGLRenderer({antialias:true, alpha:false});
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.25;
container.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xb8d8ff, 0x273044, 2.0));
const keyLight = new THREE.DirectionalLight(0xffffff, 3.1);
keyLight.position.set(-5, 12, 7);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024,1024);
scene.add(keyLight);
const rimLight = new THREE.PointLight(0x65d9cb, 22, 45);
rimLight.position.set(5,4,-15);
scene.add(rimLight);

const materials = {
  floor: new THREE.MeshStandardMaterial({color:0x39475d, roughness:.72, metalness:.12}),
  floorAlt: new THREE.MeshStandardMaterial({color:0x46566e, roughness:.65, metalness:.1}),
  edge: new THREE.MeshStandardMaterial({color:0x9de7dc, emissive:0x1d6d64, emissiveIntensity:.7}),
  obstacle: new THREE.MeshStandardMaterial({color:0xf07862, roughness:.5}),
  player: new THREE.MeshStandardMaterial({color:0x9de7dc, roughness:.42, metalness:.12}),
  dark: new THREE.MeshStandardMaterial({color:0x1b2535, roughness:.7})
};

const ground = new THREE.Group();
scene.add(ground);
const rows = [];
const laneX = [-2.5,0,2.5];
const rowSpacing = 5;
const tileGeo = new THREE.BoxGeometry(2.36,.38,4.78);
const obstacleGeo = new THREE.BoxGeometry(1.25,1.45,1.1);

function makeRow(z){
  const group = new THREE.Group();
  group.position.z = z;
  const tiles = [];
  const obstacles = [];
  for(let lane=0;lane<3;lane++){
    const tile = new THREE.Mesh(tileGeo, Math.random()>.5?materials.floor:materials.floorAlt);
    tile.position.set(laneX[lane],-.25,0);
    tile.receiveShadow = true;
    group.add(tile);
    tiles.push(tile);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(2.38,.06,4.8),materials.edge);
    trim.position.set(laneX[lane],-.045,0);
    group.add(trim);
    tiles.push(trim);
    const obstacle = new THREE.Mesh(obstacleGeo,materials.obstacle);
    obstacle.position.set(laneX[lane],.72,0);
    obstacle.castShadow = true;
    obstacle.visible = false;
    group.add(obstacle);
    obstacles.push(obstacle);
  }
  ground.add(group);
  const row = {group,tiles,obstacles};
  configureRow(row,true);
  return row;
}
let runDistance = 0;

function configureRow(row,initial=false){
  row.tiles.forEach((mesh)=>mesh.visible=true);
  row.obstacles.forEach((mesh)=>mesh.visible=false);
  const difficulty = Math.min(0.42, runDistance/650);
  if(!initial && Math.random()<.16+difficulty*.35){
    const favoriteLane=laneMemory.indexOf(Math.max(...laneMemory));
    const gapLane = Math.random()<(Math.min(.62,Math.max(...laneMemory)/(laneMemory.reduce((a,b)=>a+b,0)||1)+.18))?favoriteLane:Math.floor(Math.random()*3);
    row.tiles[gapLane*2].visible=false;
    row.tiles[gapLane*2+1].visible=false;
  }
  if(!initial && Math.random()<.27+difficulty*.3){
    const lane = Math.floor(Math.random()*3);
    if(row.tiles[lane*2].visible) row.obstacles[lane].visible=true;
  }
  if(!initial && Math.random()<.08){
    const lane = Math.floor(Math.random()*3);
    if(row.tiles[lane*2].visible) row.obstacles[lane].visible=true;
  }
}

for(let i=0;i<18;i++) rows.push(makeRow(-i*rowSpacing-2));

const player = new THREE.Group();
const body = new THREE.Mesh(new THREE.BoxGeometry(.72,1.12,.62),materials.player);
body.position.y=.65;
body.castShadow=true;
player.add(body);
const head = new THREE.Mesh(new THREE.SphereGeometry(.32,18,14),materials.player);
head.position.y=1.42;
head.castShadow=true;
player.add(head);
const visor = new THREE.Mesh(new THREE.BoxGeometry(.42,.12,.04),materials.dark);
visor.position.set(0,1.45,-.29);
player.add(visor);
player.position.set(0,0,0); player2.position.set(0,0,1.35);
scene.add(player);

const player2 = new THREE.Group();
const p2Body = new THREE.Mesh(new THREE.BoxGeometry(.72,1.12,.62),new THREE.MeshStandardMaterial({color:0xf07862,roughness:.42}));
p2Body.position.y=.65; p2Body.castShadow=true; player2.add(p2Body);
const p2Head = new THREE.Mesh(new THREE.SphereGeometry(.32,18,14),p2Body.material);
p2Head.position.y=1.42; p2Head.castShadow=true; player2.add(p2Head);
const p2Visor = new THREE.Mesh(new THREE.BoxGeometry(.42,.12,.04),materials.dark);
p2Visor.position.set(0,1.45,-.29); player2.add(p2Visor);
player2.position.set(0,0,1.35); player2.visible=false; scene.add(player2);
const p1Tag=document.createElement('div'); p1Tag.className='player-tag hidden'; p1Tag.textContent='P1'; container.parentElement.appendChild(p1Tag);
const p2Tag=document.createElement('div'); p2Tag.className='player-tag p2 hidden'; p2Tag.textContent='P2'; container.parentElement.appendChild(p2Tag);

const sideLights = [];
for(let i=0;i<22;i++){
  const post = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.BoxGeometry(.12,2.8,.12),materials.dark);
  pole.position.y=1.2;
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(.18,.18,.18),materials.edge);
  lamp.position.y=2.55;
  post.add(pole,lamp);
  post.position.set(i%2===0?-5.2:5.2,0,-Math.floor(i/2)*10-4);
  scene.add(post); sideLights.push(post);
}

const quotes = [
  '「あ、来た来た。」','「そっち行くんだ。へえ。」','「また同じ避け方？」',
  '「今のは見えてたよね？」','「ちょっと床の気持ちも考えて。」',
  '「そこ、安全だと思った？」','「計画通り。たぶん。」',
  '「えっ、なんで避けたの？」','「今日は機嫌がいいと思った？」',
  '「床にも都合があるんです。」','「はい、模様替えしまーす。」',
  '「あれ、今のは手加減。」','「まだ帰らないの？」'
];
const gameOverQuotes = ['「いい運動になった？」','「床の勝ち。異論は認めません。」','「また来てね。来なくてもいいけど。」','「今のは床のせいじゃないよね？」'];
let state='ready', speed=17, targetLane=1, velocityY=0, grounded=true;
let gameMode='solo', p2Lane=1, p2VelocityY=0, p2Grounded=true, p1Alive=true, p2Alive=true;
let laneMemory=JSON.parse(localStorage.getItem('floorAliveLaneMemory')||'[0,0,0]');
let jumpMemory=Number(localStorage.getItem('floorAliveJumpMemory')||0), runs=Number(localStorage.getItem('floorAliveRuns')||0), nearMisses=0, combo=0, floorEventTimer=8, floorEvent='';
let lastTime=0, quoteTimer=0, runTime=0, floorMood=0, reverseUntil=0;
let best=Number(localStorage.getItem('floorAliveBest')||0);
bestEl.textContent=best+' m';
const clock = new THREE.Clock();

function say(line){
  dialogueEl.textContent=line;
  dialogueEl.style.opacity='1';
}
function begin(mode='solo'){
  gameMode=mode; p1Alive=true; p2Alive=true; p2Lane=1; p2VelocityY=0; p2Grounded=true;
  player2.visible=mode==='versus'; p1Tag.classList.toggle('hidden',mode!=='versus'); p2Tag.classList.toggle('hidden',mode!=='versus');
  runDistance=0; speed=17; targetLane=1; velocityY=0; grounded=true;
  nearMisses=0; combo=0; floorEventTimer=7; floorEvent='';
  runs++; localStorage.setItem('floorAliveRuns',String(runs));
  runTime=0; quoteTimer=3; floorMood=0; reverseUntil=0;
  player.position.set(0,0,0);
  rows.forEach((row,i)=>{row.group.position.z=-i*rowSpacing-2;configureRow(row,i<3);});
  startScreen.classList.add('hidden');
  gameOverScreen.classList.add('hidden');
  dialogueEl.style.display='block';
  say('「準備できた？ こっちはできてる。」');
  state='playing';
}
function endGame(reason){
  if(state!=='playing') return;
  state='over';
  const score=Math.floor(runDistance);
  if(score>best){best=score;localStorage.setItem('floorAliveBest',String(best));bestEl.textContent=best+' m';}
  localStorage.setItem('floorAliveLaneMemory',JSON.stringify(laneMemory));
  const achievements=JSON.parse(localStorage.getItem('floorAliveAchievements')||'[]');
  if(runs===1&&!achievements.includes('first-run'))achievements.push('first-run');
  if(score>=100&&!achievements.includes('100m'))achievements.push('100m');
  if(gameMode==='versus'&&((p1Alive&&!p2Alive)||(!p1Alive&&p2Alive))&&!achievements.includes('versus-win'))achievements.push('versus-win');
  localStorage.setItem('floorAliveAchievements',JSON.stringify(achievements));
  const missionTarget=120+(runs%3)*40;
  if(score>=missionTarget)reason=(reason||'')+'　【本日の目標 '+missionTarget+'m 達成】';
  jumpMemory+=Math.max(0,Math.round(runTime/8));localStorage.setItem('floorAliveJumpMemory',String(jumpMemory));
  resultDistance.textContent=score+' m';
  finalLine.textContent=(gameMode==='versus'?(p1Alive?'P1の勝利！':'P2の勝利！')+'　':'')+(reason || gameOverQuotes[Math.floor(Math.random()*gameOverQuotes.length)]);
  gameOverScreen.classList.remove('hidden');
  say('「また挑戦してもいいよ。勝てるとは言ってないけど。」');
}
function moveLane(direction,playerNo=1){
  if(state!=='playing') return;
  const reversed=performance.now()<reverseUntil;
  const d=reversed?-direction:direction;
  if(playerNo===2){if(p2Alive)p2Lane=THREE.MathUtils.clamp(p2Lane+d,0,2);}
  else if(p1Alive)targetLane=THREE.MathUtils.clamp(targetLane+d,0,2);
}
function jump(playerNo=1){
  if(state!=='playing') return;
  if(playerNo===2&&p2Alive&&p2Grounded){p2VelocityY=10.5;p2Grounded=false;}
  else if(playerNo===1&&p1Alive&&grounded){velocityY=10.5;grounded=false;}
}
function onKey(e){
  if(['ArrowLeft','ArrowRight','ArrowUp',' ','a','d','A','D','w','W'].includes(e.key)) e.preventDefault();
  if(gameMode==='versus'){
    if(e.key==='ArrowLeft')moveLane(-1,2); if(e.key==='ArrowRight')moveLane(1,2); if(e.key==='ArrowUp'||e.key===' ')jump(2);
    if(e.key.toLowerCase()==='a')moveLane(-1,1); if(e.key.toLowerCase()==='d')moveLane(1,1); if(e.key.toLowerCase()==='w')jump(1);
  }else{
    if(e.key==='ArrowLeft'||e.key.toLowerCase()==='a')moveLane(-1);
    if(e.key==='ArrowRight'||e.key.toLowerCase()==='d')moveLane(1);
    if(e.key==='ArrowUp'||e.key===' '||e.key.toLowerCase()==='w')jump();
  }
}
addEventListener('keydown',onKey);
document.querySelector('#left-button').addEventListener('pointerdown',()=>moveLane(-1));
document.querySelector('#right-button').addEventListener('pointerdown',()=>moveLane(1));
document.querySelector('#jump-button').addEventListener('pointerdown',jump);
startButton.addEventListener('click',()=>begin('solo'));
versusButton.addEventListener('click',()=>begin('versus'));
retryButton.addEventListener('click',()=>begin(gameMode));

function update(dt){
  if(state==='playing'){
    runTime+=dt;
    speed=Math.min(27,17+runTime*.22);
    runDistance+=speed*dt*.72;
    distanceEl.textContent=Math.floor(runDistance)+' m';
    player.position.x=THREE.MathUtils.damp(player.position.x,laneX[targetLane],12,dt);
    if(p1Alive)laneMemory[targetLane]++;
    if(gameMode==='versus'&&p2Alive){player2.position.x=THREE.MathUtils.damp(player2.position.x,laneX[p2Lane],12,dt);p2VelocityY-=25*dt;player2.position.y+=p2VelocityY*dt;if(player2.position.y<=0){player2.position.y=0;p2VelocityY=0;p2Grounded=true;}laneMemory[p2Lane]++;}
    velocityY-=25*dt;
    player.position.y+=velocityY*dt;
    if(player.position.y<=0){player.position.y=0;velocityY=0;grounded=true;}
    player.rotation.z=THREE.MathUtils.damp(player.rotation.z,(laneX[targetLane]-player.position.x)*-.12,9,dt);
    rows.forEach(row=>{
      row.group.position.z+=speed*dt;
      if(row.group.position.z>7){
        row.group.position.z-=rows.length*rowSpacing;
        configureRow(row);
      }
      const checkRunner=(lane,y,alive,offset=0)=>{if(!alive||Math.abs(row.group.position.z-offset)>=.72)return null; if(!row.tiles[lane*2].visible&&y<.55)return '「そこ、床がないって言ったっけ？」';if(row.obstacles[lane].visible&&y<1.05)return '「正面から来るとは思わなかった？」';return null;};
      const hit1=checkRunner(targetLane,player.position.y,p1Alive,0);
      if(hit1){p1Alive=false;combo=0;if(gameMode==='solo')endGame(hit1);}
      if(gameMode==='versus'){
        const hit2=checkRunner(p2Lane,player2.position.y,p2Alive,1.35);
        if(hit2)p2Alive=false;
        if(!p1Alive&&!p2Alive)endGame('床「二人とも、仲良く転んだね。」');
        else if(!p1Alive||!p2Alive){say(!p1Alive?'「P1脱落。P2、調子に乗らないでね。」':'「P2脱落。P1、まだ油断しないで。」');}
      }
    });
    sideLights.forEach(post=>{post.position.z+=speed*dt;if(post.position.z>9)post.position.z-=110;});
    floorEventTimer-=dt;
    if(floorEventTimer<=0){
      const events=['「この先、床の機嫌が悪いです。」','「さっき安全だった場所、まだ安全だと思う？」','「ちょっとだけルールを変えました。」'];
      floorEvent=events[Math.floor(Math.random()*events.length)];say(floorEvent);floorEventTimer=12+Math.random()*9;
      if(runTime>12&&Math.random()<.35){reverseUntil=performance.now()+1500;say('「左右、ちょっと借りるね。」');}
    }
    quoteTimer-=dt;
    if(quoteTimer<=0){
      say(quotes[Math.floor(Math.random()*quotes.length)]);
      quoteTimer=4.5+Math.random()*4;
      if(runTime>18&&Math.random()<.16){
        reverseUntil=performance.now()+1800;
        say('「あ、ごめん。左右の感覚が逆になった。」');
      }
    }
    floorMood=Math.min(100,floorMood+dt*1.2);
    if(gameMode==='versus'){p1Tag.textContent=p1Alive?'P1':'P1 OUT';p2Tag.textContent=p2Alive?'P2':'P2 OUT';}
    if(runDistance>0&&Math.floor(runDistance)%100===0&&Math.floor(runDistance)!==Math.floor(runDistance-speed*dt*.72))say('「'+Math.floor(runDistance)+'m。まだ帰らないの？」');
  }
  camera.position.x=THREE.MathUtils.damp(camera.position.x,player.position.x*.18,2.5,dt);
  camera.lookAt(player.position.x*.12,.15,-12);
  body.rotation.x=grounded?Math.sin(runTime*speed*.55)*.06:0;
  p2Body.rotation.x=p2Grounded?Math.sin(runTime*speed*.55)*.06:0;
  head.rotation.y=Math.sin(runTime*2)*.06;
}

function animate(){
  requestAnimationFrame(animate);
  const dt=Math.min(clock.getDelta(),.04);
  update(dt);
  renderer.render(scene,camera);
}
animate();

addEventListener('resize',()=>{
  camera.aspect=innerWidth/innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth,innerHeight);
});
