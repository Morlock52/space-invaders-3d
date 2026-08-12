import * as THREE from 'three';

const canvas = document.getElementById('c');
const scoreEl = document.getElementById('score');
const livesEl = document.getElementById('lives');
const waveEl = document.getElementById('wave');
const overlay = document.getElementById('overlay');
const statusEl = document.getElementById('status');
const startBtn = document.getElementById('startBtn');

const STATE = { MENU: 'menu', PLAY: 'play', PAUSE: 'pause', WIN: 'win', LOSE: 'lose' };
let state = STATE.MENU;

const keys = new Set();
window.addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (e.code === 'KeyP' && (state === STATE.PLAY || state === STATE.PAUSE)) {
    state = state === STATE.PLAY ? STATE.PAUSE : STATE.PLAY;
    overlay.classList.toggle('visible', state === STATE.PAUSE);
    statusEl.textContent = state === STATE.PAUSE ? 'Paused' : '';
    if (state === STATE.PAUSE) startBtn.textContent = 'Resume';
  }
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
});
window.addEventListener('keyup', (e) => keys.delete(e.code));

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x02040a, 0.035);
scene.background = new THREE.Color(0x02040a);

const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 200);
camera.position.set(0, 14, 18);
camera.lookAt(0, 0, -2);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;

const hemi = new THREE.HemisphereLight(0x88aaff, 0x080820, 0.7);
scene.add(hemi);
const key = new THREE.DirectionalLight(0xffffff, 1.1);
key.position.set(6, 18, 8);
key.castShadow = true;
key.shadow.mapSize.set(1024, 1024);
scene.add(key);
const rim = new THREE.PointLight(0x44ffaa, 0.8, 40);
rim.position.set(-8, 6, -6);
scene.add(rim);

// Starfield
{
  const count = 900;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 80;
    positions[i * 3 + 1] = Math.random() * 40 - 5;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 80 - 10;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({ color: 0xaaccff, size: 0.06, sizeAttenuation: true });
  scene.add(new THREE.Points(geo, mat));
}

// Arena floor / grid
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(40, 40),
  new THREE.MeshStandardMaterial({ color: 0x0a1220, metalness: 0.2, roughness: 0.9 })
);
floor.rotation.x = -Math.PI / 2;
floor.position.y = -0.05;
floor.receiveShadow = true;
scene.add(floor);

const grid = new THREE.GridHelper(40, 40, 0x224466, 0x112233);
grid.position.y = 0.01;
scene.add(grid);

function makePlayer() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.ConeGeometry(0.55, 1.4, 4),
    new THREE.MeshStandardMaterial({ color: 0x66ffcc, emissive: 0x113322, metalness: 0.4, roughness: 0.35 })
  );
  body.rotation.x = Math.PI / 2;
  body.castShadow = true;
  g.add(body);
  const wing = new THREE.Mesh(
    new THREE.BoxGeometry(1.8, 0.12, 0.5),
    new THREE.MeshStandardMaterial({ color: 0x3388ff, metalness: 0.5, roughness: 0.4 })
  );
  wing.position.z = 0.15;
  wing.castShadow = true;
  g.add(wing);
  g.position.set(0, 0.4, 8);
  scene.add(g);
  return g;
}

function makeInvader(type, color) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.25, metalness: 0.3, roughness: 0.45 });
  if (type === 0) {
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.55, 0.7), mat);
    head.castShadow = true;
    g.add(head);
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.1), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    eyeL.position.set(-0.22, 0.08, 0.36);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.22;
    g.add(eyeL, eyeR);
  } else if (type === 1) {
    const body = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0), mat);
    body.castShadow = true;
    g.add(body);
  } else {
    const body = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45, 0), mat);
    body.castShadow = true;
    g.add(body);
  }
  return g;
}

function makeShield(x) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0x44aa66, emissive: 0x113311, metalness: 0.2, roughness: 0.7 });
  const blocks = [];
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 5; col++) {
      if (row === 0 && (col === 0 || col === 4)) continue;
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.35, 0.4), mat.clone());
      b.position.set((col - 2) * 0.48, row * 0.38 + 0.2, 0);
      b.castShadow = true;
      b.receiveShadow = true;
      b.userData.hp = 3;
      g.add(b);
      blocks.push(b);
    }
  }
  g.position.set(x, 0, 4.5);
  scene.add(g);
  return { group: g, blocks };
}

let player, invaders, playerBullets, enemyBullets, shields;
let score = 0, lives = 3, wave = 1;
let invDir = 1, invSpeed = 1.6, invDrop = 0.55, shootCooldown = 0, enemyShootTimer = 0;
let invaderBounds = { minX: -8, maxX: 8 };
const clock = new THREE.Clock();

function clearGroup(obj) {
  if (!obj) return;
  scene.remove(obj);
  obj.traverse((c) => {
    if (c.geometry) c.geometry.dispose();
    if (c.material) {
      if (Array.isArray(c.material)) c.material.forEach((m) => m.dispose());
      else c.material.dispose();
    }
  });
}

function resetWorld(keepScore = false) {
  clearGroup(player);
  if (invaders) {
    invaders.forEach((inv) => clearGroup(inv.mesh));
  }
  if (playerBullets) playerBullets.forEach((b) => clearGroup(b.mesh));
  if (enemyBullets) enemyBullets.forEach((b) => clearGroup(b.mesh));
  if (shields) shields.forEach((s) => clearGroup(s.group));

  if (!keepScore) {
    score = 0;
    lives = 3;
    wave = 1;
  }
  invDir = 1;
  invSpeed = 1.4 + (wave - 1) * 0.25;
  shootCooldown = 0;
  enemyShootTimer = 1.2;

  player = makePlayer();
  playerBullets = [];
  enemyBullets = [];
  shields = [-6, -2, 2, 6].map(makeShield);
  spawnInvaders();
  syncHud();
}

function spawnInvaders() {
  invaders = [];
  const cols = 9;
  const rows = 4;
  const colors = [0xff5577, 0xffaa33, 0x66aaff, 0xbb66ff];
  const startZ = -6;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const type = r % 3;
      const mesh = makeInvader(type, colors[r % colors.length]);
      const x = (c - (cols - 1) / 2) * 1.5;
      const z = startZ - r * 1.35;
      mesh.position.set(x, 0.55, z);
      scene.add(mesh);
      invaders.push({
        mesh,
        alive: true,
        points: (rows - r) * 10,
        bobPhase: Math.random() * Math.PI * 2,
      });
    }
  }
}

function syncHud() {
  scoreEl.textContent = String(score);
  livesEl.textContent = String(lives);
  waveEl.textContent = String(wave);
}

function firePlayerBullet() {
  if (shootCooldown > 0) return;
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.08, 0.55, 8),
    new THREE.MeshBasicMaterial({ color: 0x88ffee })
  );
  mesh.rotation.x = Math.PI / 2;
  mesh.position.copy(player.position);
  mesh.position.y = 0.6;
  mesh.position.z -= 0.9;
  scene.add(mesh);
  playerBullets.push({ mesh, vz: -22 });
  shootCooldown = 0.28;
}

function fireEnemy(from) {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0xff4466 })
  );
  mesh.position.copy(from.mesh.position);
  mesh.position.y = 0.5;
  scene.add(mesh);
  enemyBullets.push({ mesh, vz: 10 + wave });
}

function aabbHit(a, b, ax = 0.4, az = 0.4, bx = 0.4, bz = 0.4) {
  return Math.abs(a.x - b.x) < ax + bx && Math.abs(a.z - b.z) < az + bz;
}

function damageShields(point, radius = 0.35) {
  for (const shield of shields) {
    for (let i = shield.blocks.length - 1; i >= 0; i--) {
      const block = shield.blocks[i];
      if (!block.visible) continue;
      const wp = new THREE.Vector3();
      block.getWorldPosition(wp);
      if (wp.distanceTo(point) < radius + 0.25) {
        block.userData.hp -= 1;
        block.material.opacity = block.userData.hp / 3;
        block.material.transparent = true;
        if (block.userData.hp <= 0) {
          block.visible = false;
        }
        return true;
      }
    }
  }
  return false;
}

function showEnd(win) {
  state = win ? STATE.WIN : STATE.LOSE;
  overlay.classList.add('visible');
  startBtn.textContent = 'Play Again';
  statusEl.textContent = win ? `Wave ${wave} cleared — score ${score}` : `Game over — score ${score}`;
}

function nextWave() {
  wave += 1;
  resetWorld(true);
  syncHud();
}

function update(dt) {
  if (state !== STATE.PLAY) return;

  const speed = 10;
  if (keys.has('ArrowLeft') || keys.has('KeyA')) player.position.x -= speed * dt;
  if (keys.has('ArrowRight') || keys.has('KeyD')) player.position.x += speed * dt;
  player.position.x = THREE.MathUtils.clamp(player.position.x, -9.5, 9.5);
  player.rotation.z = THREE.MathUtils.damp(player.rotation.z, -(keys.has('ArrowRight') || keys.has('KeyD') ? 0.25 : 0) + (keys.has('ArrowLeft') || keys.has('KeyA') ? 0.25 : 0), 8, dt);

  shootCooldown = Math.max(0, shootCooldown - dt);
  if (keys.has('Space')) firePlayerBullet();

  // Invader movement
  let hitEdge = false;
  let minX = Infinity, maxX = -Infinity;
  const alive = invaders.filter((i) => i.alive);
  for (const inv of alive) {
    inv.mesh.position.x += invDir * invSpeed * dt;
    inv.mesh.position.y = 0.55 + Math.sin(performance.now() * 0.004 + inv.bobPhase) * 0.08;
    inv.mesh.rotation.y += dt * 1.2;
    minX = Math.min(minX, inv.mesh.position.x);
    maxX = Math.max(maxX, inv.mesh.position.x);
    if (inv.mesh.position.z > player.position.z - 1.2) {
      showEnd(false);
      return;
    }
  }
  if (alive.length && (maxX > 9.2 || minX < -9.2)) hitEdge = true;
  if (hitEdge) {
    invDir *= -1;
    for (const inv of alive) inv.mesh.position.z += invDrop;
  }

  enemyShootTimer -= dt;
  if (enemyShootTimer <= 0 && alive.length) {
    const shooter = alive[Math.floor(Math.random() * alive.length)];
    fireEnemy(shooter);
    enemyShootTimer = Math.max(0.45, 1.35 - wave * 0.08);
  }

  // Player bullets
  for (let i = playerBullets.length - 1; i >= 0; i--) {
    const b = playerBullets[i];
    b.mesh.position.z += b.vz * dt;
    if (b.mesh.position.z < -14) {
      clearGroup(b.mesh);
      playerBullets.splice(i, 1);
      continue;
    }
    if (damageShields(b.mesh.position, 0.3)) {
      clearGroup(b.mesh);
      playerBullets.splice(i, 1);
      continue;
    }
    for (const inv of invaders) {
      if (!inv.alive) continue;
      if (aabbHit(b.mesh.position, inv.mesh.position, 0.2, 0.35, 0.5, 0.45)) {
        inv.alive = false;
        inv.mesh.visible = false;
        score += inv.points;
        syncHud();
        clearGroup(b.mesh);
        playerBullets.splice(i, 1);
        break;
      }
    }
  }

  // Enemy bullets
  for (let i = enemyBullets.length - 1; i >= 0; i--) {
    const b = enemyBullets[i];
    b.mesh.position.z += b.vz * dt;
    if (b.mesh.position.z > 12) {
      clearGroup(b.mesh);
      enemyBullets.splice(i, 1);
      continue;
    }
    if (damageShields(b.mesh.position, 0.3)) {
      clearGroup(b.mesh);
      enemyBullets.splice(i, 1);
      continue;
    }
    if (aabbHit(b.mesh.position, player.position, 0.2, 0.2, 0.7, 0.55)) {
      clearGroup(b.mesh);
      enemyBullets.splice(i, 1);
      lives -= 1;
      syncHud();
      player.position.x = 0;
      if (lives <= 0) {
        showEnd(false);
        return;
      }
    }
  }

  if (invaders.every((i) => !i.alive)) {
    if (wave >= 5) showEnd(true);
    else nextWave();
  }

  // Gentle camera follow
  camera.position.x = THREE.MathUtils.damp(camera.position.x, player.position.x * 0.15, 3, dt);
  camera.lookAt(player.position.x * 0.1, 0.5, 0);
}

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
}
window.addEventListener('resize', resize);
resize();

function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  update(dt);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

startBtn.addEventListener('click', () => {
  if (state === STATE.PAUSE) {
    state = STATE.PLAY;
    overlay.classList.remove('visible');
    statusEl.textContent = '';
    startBtn.textContent = 'Start Game';
    return;
  }
  resetWorld(false);
  state = STATE.PLAY;
  overlay.classList.remove('visible');
  statusEl.textContent = '';
  startBtn.textContent = 'Start Game';
});

// Idle preview invaders on menu
resetWorld(false);
state = STATE.MENU;
