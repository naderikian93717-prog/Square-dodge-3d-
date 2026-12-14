import * as THREE from 'three';
import './style.css';

const canvas = document.querySelector('#game-canvas');
const scoreEl = document.querySelector('#score');
const bestEl = document.querySelector('#best');
const overlay = document.querySelector('#overlay');
const overlayTitle = document.querySelector('#overlay-title');
const overlayText = document.querySelector('#overlay-text');
const mainBtn = document.querySelector('#main-btn');
const resultLine = document.querySelector('#result-line');
const pauseBtn = document.querySelector('#pause-btn');
const toast = document.querySelector('#toast');
const fa = n => Math.floor(n).toLocaleString('fa-IR');

let best = Number(localStorage.getItem('squareDodge3DBest') || 0);
bestEl.textContent = fa(best);
let state = 'menu';
let score = 0;
let elapsed = 0;
let spawnClock = 0;
let speed = 13;
let targetLane = 0;
let pointerStart = null;
let toastTimer;
const lanes = [-2.65, 0, 2.65];
const obstacles = [];
const particles = [];

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x070b16);
scene.fog = new THREE.Fog(0x070b16, 20, 67);
const camera = new THREE.PerspectiveCamera(54, innerWidth / innerHeight, 0.1, 120);
camera.position.set(0, 8.8, 14.8);
camera.lookAt(0, 0, -4);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.8));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;
renderer.outputColorSpace = THREE.SRGBColorSpace;

scene.add(new THREE.HemisphereLight(0x9cbcff, 0x101522, 1.25));
const keyLight = new THREE.DirectionalLight(0xd8f4ff, 2.3);
keyLight.position.set(-5, 12, 8); keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024); keyLight.shadow.camera.left = -12; keyLight.shadow.camera.right = 12; keyLight.shadow.camera.top = 18; keyLight.shadow.camera.bottom = -18;
scene.add(keyLight);
const cyanLight = new THREE.PointLight(0x35efd0, 30, 25); cyanLight.position.set(-6, 4, -5); scene.add(cyanLight);
const redLight = new THREE.PointLight(0xff285f, 18, 22); redLight.position.set(6, 3, -18); scene.add(redLight);

const floor = new THREE.Mesh(new THREE.PlaneGeometry(13, 100), new THREE.MeshStandardMaterial({ color: 0x111c2c, metalness: .48, roughness: .55 }));
floor.rotation.x = -Math.PI / 2; floor.position.set(0, -.12, -20); floor.receiveShadow = true; scene.add(floor);
const grid = new THREE.GridHelper(13, 26, 0x287a82, 0x1b3548); grid.position.set(0, -.105, -20); grid.scale.z = 5; scene.add(grid);
for (const x of [-4.25, 4.25]) {
  const rail = new THREE.Mesh(new THREE.BoxGeometry(.09, .16, 90), new THREE.MeshStandardMaterial({ color: 0x1c5060, emissive: 0x0b5963, emissiveIntensity: 1.5, metalness: .5, roughness: .3 }));
  rail.position.set(x, .05, -20); scene.add(rail);
}
for (const x of [-1.33, 1.33]) {
  const line = new THREE.Mesh(new THREE.BoxGeometry(.025, .018, 90), new THREE.MeshBasicMaterial({ color: 0x4a9aa7, transparent: true, opacity: .46 }));
  line.position.set(x, -.015, -20); scene.add(line);
}

const player = new THREE.Group();
const body = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.05, 1.05), new THREE.MeshStandardMaterial({ color: 0x63f5d2, metalness: .34, roughness: .2, emissive: 0x0d665c, emissiveIntensity: .65 }));
body.castShadow = true; body.receiveShadow = true; player.add(body);
const edge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.058, 1.058, 1.058)), new THREE.LineBasicMaterial({ color: 0xd8fff5 })); player.add(edge);
const ring = new THREE.Mesh(new THREE.TorusGeometry(.92, .025, 8, 48), new THREE.MeshBasicMaterial({ color: 0x46efd0, transparent: true, opacity: .7 }));
ring.rotation.x = Math.PI / 2; ring.position.y = -.48; player.add(ring);
player.position.set(0, .72, 7); scene.add(player);

const starGeo = new THREE.BufferGeometry();
const starCount = 260; const starPositions = new Float32Array(starCount * 3);
for (let i=0;i<starCount;i++) { starPositions[i*3]=(Math.random()-.5)*70; starPositions[i*3+1]=Math.random()*25+1; starPositions[i*3+2]=-Math.random()*90+12; }
starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions,3));
const stars = new THREE.Points(starGeo,new THREE.PointsMaterial({color:0x9bbdff,size:.075,transparent:true,opacity:.75})); scene.add(stars);

const obstacleGeo = new THREE.BoxGeometry(1.25, 1.25, 1.25);
const obstacleMaterials = [
  new THREE.MeshStandardMaterial({color:0xff315f,emissive:0x8e082a,emissiveIntensity:1.05,metalness:.25,roughness:.24}),
  new THREE.MeshStandardMaterial({color:0xff6a4a,emissive:0x8c210e,emissiveIntensity:.9,metalness:.28,roughness:.26})
];
function spawnObstacle() {
  const lane = Math.floor(Math.random()*3);
  const mesh = new THREE.Mesh(obstacleGeo, obstacleMaterials[Math.random()>.8?1:0]);
  mesh.position.set(lanes[lane], .73, -34);
  mesh.rotation.set(Math.random()*.4, Math.random()*Math.PI, Math.random()*.4);
  mesh.castShadow = true; mesh.receiveShadow = true;
  const glow = new THREE.PointLight(0xff2456, 4, 4); glow.position.set(0,0,0); mesh.add(glow);
  scene.add(mesh); obstacles.push({mesh,lane,passed:false,spin:(Math.random()-.5)*1.8});
}
function clearObstacles(){ for(const o of obstacles) scene.remove(o.mesh); obstacles.length=0; }
function makeBurst(position) {
  const geo = new THREE.BufferGeometry(); const count=38; const arr=new Float32Array(count*3); const velocity=[];
  for(let i=0;i<count;i++){arr[i*3]=position.x;arr[i*3+1]=position.y;arr[i*3+2]=position.z;velocity.push(new THREE.Vector3((Math.random()-.5)*8,Math.random()*7,(Math.random()-.5)*8));}
  geo.setAttribute('position',new THREE.BufferAttribute(arr,3));
  const points=new THREE.Points(geo,new THREE.PointsMaterial({color:0x5fffe0,size:.12,transparent:true,opacity:1}));scene.add(points);particles.push({points,velocity,life:1});
}
function updateParticles(dt){
  for(let i=particles.length-1;i>=0;i--){const p=particles[i];p.life-=dt;const a=p.points.geometry.attributes.position;for(let j=0;j<p.velocity.length;j++){const v=p.velocity[j];a.array[j*3]+=v.x*dt;a.array[j*3+1]+=v.y*dt;a.array[j*3+2]+=v.z*dt;v.y-=8*dt;}a.needsUpdate=true;p.points.material.opacity=Math.max(0,p.life);if(p.life<=0){scene.remove(p.points);p.points.geometry.dispose();particles.splice(i,1);}}
}
function setScore(v){score=v;scoreEl.textContent=fa(score);}
function move(dir){if(state!=='playing')return;targetLane=THREE.MathUtils.clamp(targetLane+dir,-1,1);}
function resetGame(){clearObstacles();setScore(0);elapsed=0;spawnClock=.65;speed=13;targetLane=0;player.position.x=0;player.rotation.set(0,0,0);player.visible=true;}
function startGame(){resetGame();state='playing';overlay.classList.add('hidden');pauseBtn.style.visibility='visible';}
function endGame(){if(state!=='playing')return;state='over';makeBurst(player.position.clone());player.visible=false;if(score>best){best=score;localStorage.setItem('squareDodge3DBest',String(best));bestEl.textContent=fa(best);}
  overlayTitle.innerHTML='GAME <em>OVER</em>';overlayText.textContent=`امتیازت ${fa(score)} شد! یک بار دیگر تلاش کن و رکوردت را بشکن.`;mainBtn.innerHTML='دوباره بازی کن <span>↻</span>';resultLine.textContent=`رکورد تو: ${fa(best)}  ·  ساخته‌شده توسط NK`;overlay.classList.remove('hidden');pauseBtn.style.visibility='hidden';}
function pauseGame(){if(state==='playing'){state='paused';overlayTitle.innerHTML='بازی <em>متوقف شد</em>';overlayText.textContent='هر وقت آماده‌ای، ادامه بده و رکوردت را بهتر کن.';mainBtn.innerHTML='ادامه بازی <span>←</span>';resultLine.textContent=`امتیاز فعلی: ${fa(score)}`;overlay.classList.remove('hidden');}else if(state==='paused'){state='playing';overlay.classList.add('hidden');}}
function showToast(t){toast.textContent=t;toast.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.remove('show'),1100);}

mainBtn.addEventListener('click',()=>{if(state==='paused')pauseGame();else startGame();});
pauseBtn.addEventListener('click',pauseGame);
document.querySelector('#left-btn').addEventListener('pointerdown',e=>{e.preventDefault();move(-1);});
document.querySelector('#right-btn').addEventListener('pointerdown',e=>{e.preventDefault();move(1);});
window.addEventListener('keydown',e=>{if(['ArrowLeft','a','A'].includes(e.key))move(-1);if(['ArrowRight','d','D'].includes(e.key))move(1);if(e.key==='Escape'||e.key===' '){e.preventDefault();pauseGame();}});
canvas.addEventListener('pointerdown',e=>{pointerStart={x:e.clientX,y:e.clientY};});
canvas.addEventListener('pointerup',e=>{if(!pointerStart)return;const dx=e.clientX-pointerStart.x;const dy=e.clientY-pointerStart.y;if(Math.abs(dx)>25&&Math.abs(dx)>Math.abs(dy))move(dx>0?1:-1);pointerStart=null;});
canvas.addEventListener('pointercancel',()=>pointerStart=null);

const clock=new THREE.Clock();
function animate(){requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.035);const t=clock.elapsedTime;
  player.rotation.y=Math.sin(t*1.6)*.075;ring.rotation.z+=dt*.7;stars.rotation.y+=dt*.003;updateParticles(dt);
  if(state==='playing'){
    elapsed+=dt;speed=Math.min(25,13+elapsed*.19);spawnClock-=dt;
    if(spawnClock<=0){spawnObstacle();spawnClock=Math.max(.48,1.12-elapsed*.006)*(0.82+Math.random()*.32);}
    player.position.x=THREE.MathUtils.damp(player.position.x,lanes[targetLane+1],13,dt);
    player.rotation.z=THREE.MathUtils.damp(player.rotation.z,-(lanes[targetLane+1]-player.position.x)*.07,8,dt);
    for(let i=obstacles.length-1;i>=0;i--){const o=obstacles[i];o.mesh.position.z+=speed*dt;o.mesh.rotation.x+=dt*o.spin;o.mesh.rotation.y+=dt*(.7+Math.abs(o.spin));
      if(!o.passed&&o.mesh.position.z>player.position.z+.7){o.passed=true;setScore(score+1);}
      if(Math.abs(o.mesh.position.z-player.position.z)<1.02&&Math.abs(o.mesh.position.x-player.position.x)<1.08){endGame();break;}
      if(o.mesh.position.z>13){scene.remove(o.mesh);obstacles.splice(i,1);}
    }
    cyanLight.intensity=28+Math.sin(t*3)*6;
  }
  renderer.render(scene,camera);
}
animate();
window.addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.8));});

state='menu';pauseBtn.style.visibility='hidden';
