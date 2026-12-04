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
    const gapLane = Math.floor(Math.random()*3);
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
player.position.set(0,0,0);
scene.add(player);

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
let lastTime=0, quoteTimer=0, runTime=0, floorMood=0, reverseUntil=0;
let best=Number(localStorage.getItem('floorAliveBest')||0);
bestEl.textContent=best+' m';
const clock = new THREE.Clock();

function say(line){
  dialogueEl.textContent=line;
  dialogueEl.style.opacity='1';
}
function begin(){
  runDistance=0; speed=17; targetLane=1; velocityY=0; grounded=true;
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
  resultDistance.textContent=score+' m';
  finalLine.textContent=reason || gameOverQuotes[Math.floor(Math.random()*gameOverQuotes.length)];
  gameOverScreen.classList.remove('hidden');
  say('「また挑戦してもいいよ。勝てるとは言ってないけど。」');
}
function moveLane(direction){
  if(state!=='playing') return;
  const reversed=performance.now()<reverseUntil;
  targetLane=THREE.MathUtils.clamp(targetLane+(reversed?-direction:direction),0,2);
}
function jump(){
  if(state==='playing'&&grounded){velocityY=10.5;grounded=false;}
}
function onKey(e){
  if(['ArrowLeft','ArrowRight','ArrowUp',' ','a','d','A','D','w','W'].includes(e.key)) e.preventDefault();
  if(e.key==='ArrowLeft'||e.key.toLowerCase()==='a') moveLane(-1);
  if(e.key==='ArrowRight'||e.key.toLowerCase()==='d') moveLane(1);
  if(e.key==='ArrowUp'||e.key===' '||e.key.toLowerCase()==='w') jump();
}
addEventListener('keydown',onKey);
document.querySelector('#left-button').addEventListener('pointerdown',()=>moveLane(-1));
document.querySelector('#right-button').addEventListener('pointerdown',()=>moveLane(1));
document.querySelector('#jump-button').addEventListener('pointerdown',jump);
startButton.addEventListener('click',begin);
retryButton.addEventListener('click',begin);

function update(dt){
  if(state==='playing'){
    runTime+=dt;
    speed=Math.min(27,17+runTime*.22);
    runDistance+=speed*dt*.72;
    distanceEl.textContent=Math.floor(runDistance)+' m';
    player.position.x=THREE.MathUtils.damp(player.position.x,laneX[targetLane],12,dt);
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
      if(Math.abs(row.group.position.z)<.72){
        const lane=targetLane;
        const tilePresent=row.tiles[lane*2].visible;
        if(!tilePresent && player.position.y<.55){endGame('「そこ、床がないって言ったっけ？」');}
        if(row.obstacles[lane].visible && player.position.y<1.05){endGame('「正面から来るとは思わなかった？」');}
      }
    });
    sideLights.forEach(post=>{post.position.z+=speed*dt;if(post.position.z>9)post.position.z-=110;});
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
  }
  camera.position.x=THREE.MathUtils.damp(camera.position.x,player.position.x*.18,2.5,dt);
  camera.lookAt(player.position.x*.12,.15,-12);
  body.rotation.x=grounded?Math.sin(runTime*speed*.55)*.06:0;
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
