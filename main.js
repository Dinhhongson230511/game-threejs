import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { PointerLockControls } from 'three/examples/jsm/controls/PointerLockControls.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

// ------------------------ Scene / Camera / Renderer ------------------------
const canvas = document.getElementById("game");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(window.devicePixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;

const scene = new THREE.Scene();
// soft sky gradient background via large sphere (simple)
scene.background = new THREE.Color(0x87ceeb);
const skyGeo = new THREE.SphereGeometry(200, 32, 32);
const skyMat = new THREE.MeshBasicMaterial({ color: 0x87ceeb, side: THREE.BackSide });
const sky = new THREE.Mesh(skyGeo, skyMat);
scene.add(sky);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(0, 1.6, 5);

// ------------------------ LIGHTS ------------------------
const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 0.9);
scene.add(hemi);

const sun = new THREE.DirectionalLight(0xffffff, 1.0);
sun.position.set(5, 10, 7);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -25;
sun.shadow.camera.right = 25;
sun.shadow.camera.top = 25;
sun.shadow.camera.bottom = -25;
scene.add(sun);

// ------------------------ FLOOR & ENV ------------------------
const floorMat = new THREE.MeshPhongMaterial({ color: 0x6aa84f });
const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), floorMat);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

// Simple environment: some boxes / props
const props = new THREE.Group();
for (let i = 0; i < 10; i++) {
  const b = new THREE.Mesh(
    new THREE.BoxGeometry(1 + Math.random() * 2, 0.6 + Math.random() * 1.5, 1 + Math.random() * 2),
    new THREE.MeshPhongMaterial({ color: 0x8b5a2b })
  );
  b.position.set((Math.random() - 0.5) * 30, (b.geometry.parameters.height / 2), (Math.random() - 0.5) * 30);
  b.castShadow = true;
  b.receiveShadow = true;
  props.add(b);
}
scene.add(props);

// ------------------------ PLAYER CHARACTER ------------------------
let player = new THREE.Object3D(); // root that moves
player.position.set(0, 0, 0);
scene.add(player);

let characterMesh = null;
let mixer = null; // for character animation if provided

// Try to load a simple GLB character. If fail, fallback to cube.
const loader = new GLTFLoader();
// public sample model (may be subject to CORS); fallback handled
const MODEL_URL = "https://cdn.jsdelivr.net/gh/mrdoob/three.js@master/examples/models/gltf/RobotExpressive/RobotExpressive.glb";

loader.load(
  MODEL_URL,
  (gltf) => {
    characterMesh = gltf.scene;
    characterMesh.traverse((c) => {
      if (c.isMesh) {
        c.castShadow = true;
        c.receiveShadow = true;
      }
    });
    characterMesh.scale.set(0.7, 0.7, 0.7);
    characterMesh.position.y = 0;
    player.add(characterMesh);
    if (gltf.animations && gltf.animations.length) {
      mixer = new THREE.AnimationMixer(characterMesh);
      const idle = mixer.clipAction(gltf.animations[0]);
      idle.play();
    }
  },
  undefined,
  (err) => {
    console.warn("Không load được model GLB, dùng khối lập phương thay thế.", err);
    characterMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.8, 1.6, 0.6),
      new THREE.MeshStandardMaterial({ color: 0x00ff66 })
    );
    characterMesh.position.y = 0.8;
    characterMesh.castShadow = true;
    player.add(characterMesh);
  }
);

// invisible collider for player (center point)
const playerCollider = new THREE.Mesh(
  new THREE.SphereGeometry(0.6, 8, 8),
  new THREE.MeshBasicMaterial({ visible: false })
);
playerCollider.position.set(0, 0.8, 0);
player.add(playerCollider);

// ------------------------ VOCAB OBJECTS ------------------------
const vocabGroup = new THREE.Group();
const vocabulary = [
  { word: "apple", pos: new THREE.Vector3(5, 0.5, -2) },
  { word: "cat", pos: new THREE.Vector3(-6, 0.5, 4) },
  { word: "book", pos: new THREE.Vector3(2, 0.5, 7) },
  { word: "chair", pos: new THREE.Vector3(-3, 0.5, -8) },
  { word: "school", pos: new THREE.Vector3(9, 0.5, 3) },
  { word: "dog", pos: new THREE.Vector3(-10, 0.5, -6) },
];

for (let i = 0; i < vocabulary.length; i++) {
  const v = vocabulary[i];
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.6, 24, 24),
    new THREE.MeshPhongMaterial({ color: 0xff4444 })
  );
  mesh.position.copy(v.pos);
  mesh.userData.word = v.word;
  mesh.userData.collected = false;
  mesh.castShadow = true;

  // add a floating label as sprite (canvas texture)
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = "#000";
  ctx.font = "24px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(v.word, 128, 40);
  const tex = new THREE.CanvasTexture(canvas);
  const spriteMat = new THREE.SpriteMaterial({ map: tex });
  const sprite = new THREE.Sprite(spriteMat);
  sprite.scale.set(2.4, 0.6, 1);
  sprite.position.set(0, 1.05, 0);
  mesh.add(sprite);

  vocabGroup.add(mesh);
}
scene.add(vocabGroup);

// update HUD total
document.getElementById("total").textContent = vocabulary.length;

// ------------------------ CAMERA CONTROLS (Pointer Lock) ------------------------
const controls = new PointerLockControls(camera, document.body);
// DON'T scene.add(controls) or scene.add(controls.getObject()) — not needed
let isLocked = false;

controls.addEventListener("lock", () => {
  isLocked = true;
  document.getElementById("startScreen").style.display = "none";
});
controls.addEventListener("unlock", () => {
  isLocked = false;
  document.getElementById("startScreen").style.display = "flex";
});

// For debug: alternative orbit control when unlocked
const orbit = new OrbitControls(camera, renderer.domElement);
orbit.enabled = true;
orbit.target.set(0, 1.4, 0);
orbit.update();

// movement state
const move = { forward: false, backward: false, left: false, right: false };
const speed = 5.0; // units per second

window.addEventListener("keydown", (e) => {
  const k = e.key.toLowerCase();
  if (k === "w") move.forward = true;
  if (k === "s") move.backward = true;
  if (k === "a") move.left = true;
  if (k === "d") move.right = true;
  if (k === "e") speakCurrent();
});
window.addEventListener("keyup", (e) => {
  const k = e.key.toLowerCase();
  if (k === "w") move.forward = false;
  if (k === "s") move.backward = false;
  if (k === "a") move.left = false;
  if (k === "d") move.right = false;
});

// ------------------------ HUD / UI ------------------------
const wordBox = document.getElementById("wordBox");
let activeWord = null;
let collectedCount = 0;
const collectedEl = document.getElementById("collected");

function showWordUI(word) {
  activeWord = word;
  wordBox.innerHTML = `<strong>${word}</strong><br/><button id="playBtn">Phát âm</button> <button id="collectBtn">Thu thập</button>`;
  wordBox.style.display = "block";
  document.getElementById("playBtn").onclick = () => speakWord(word);
  document.getElementById("collectBtn").onclick = () => collectWord(word);
}
function hideWordUI() {
  activeWord = null;
  wordBox.style.display = "none";
}
function speakWord(word) {
  const msg = new SpeechSynthesisUtterance(word);
  msg.lang = "en-US";
  speechSynthesis.cancel();
  speechSynthesis.speak(msg);
}
function speakCurrent() {
  if (activeWord) speakWord(activeWord);
}

// ------------------------ Simple shrink animation queue (no external lib) ------------------------
const shrinkQueue = []; // { mesh, startTime, duration, startScale }

function startShrink(mesh, duration = 500) {
  shrinkQueue.push({
    mesh,
    startTime: performance.now(),
    duration,
    startScale: mesh.scale.clone()
  });
}

// ------------------------ Collision detection ------------------------
function checkCollisions() {
  const pPos = new THREE.Vector3();
  playerCollider.getWorldPosition(pPos);
  let found = null;
  for (const mesh of vocabGroup.children) {
    if (mesh.userData.collected) continue;
    const dist = pPos.distanceTo(mesh.position);
    if (dist < 1.2) { found = mesh; break; }
  }
  if (found) showWordUI(found.userData.word);
  else hideWordUI();
}

// ------------------------ Mini-map (declare before animate) ------------------------
const mini = document.getElementById("miniMap");
function updateMiniMap() {
  const p = player.position;
  mini.innerHTML = `<b>Mini-map</b><br/>X: ${p.x.toFixed(1)} Z: ${p.z.toFixed(1)}<br/>Thu thập: ${collectedCount}/${vocabulary.length}`;
}

// ------------------------ Main loop ------------------------
const clock = new THREE.Clock();
const headOffset = new THREE.Vector3(0, 1.6, 0); // where camera should be relative to player

function animate() {
  requestAnimationFrame(animate);
  const delta = clock.getDelta();

  // movement
  if (isLocked) {
    orbit.enabled = false;
    const dir = new THREE.Vector3();
    const forward = new THREE.Vector3();

    // use camera direction (world) for movement direction — stable across versions
    camera.getWorldDirection(forward); // points where camera is looking
    // forward is a unit vector; move on XZ plane
    if (move.forward) dir.add(forward);
    if (move.backward) dir.add(forward.clone().negate());
    if (move.left) {
      const left = new THREE.Vector3().crossVectors(new THREE.Vector3(0,1,0), forward).normalize();
      dir.add(left);
    }
    if (move.right) {
      const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0,1,0)).normalize();
      dir.add(right);
    }
    if (dir.lengthSq() > 0) {
      dir.y = 0; dir.normalize();
      player.position.addScaledVector(dir, speed * delta);
      player.position.y = 0;
    }

    // place camera at player's head position (camera rotation is controlled by PointerLockControls)
    const camTarget = new THREE.Vector3().copy(player.position).add(headOffset);
    camera.position.copy(camTarget);
  } else {
    orbit.enabled = true;
  }

  if (mixer) mixer.update(delta);

  // update shrink animations
  const now = performance.now();
  for (let i = shrinkQueue.length - 1; i >= 0; i--) {
    const item = shrinkQueue[i];
    const t = Math.min(1, (now - item.startTime) / item.duration);
    const s = 1 - t; // linear from 1 -> 0
    item.mesh.scale.set(item.startScale.x * s, item.startScale.y * s, item.startScale.z * s);
    if (t >= 1) {
      item.mesh.visible = false;
      shrinkQueue.splice(i, 1);
    }
  }

  checkCollisions();
  updateMiniMap();

  renderer.render(scene, camera);
}
animate();

// ------------------------ Collect logic using shrinkQueue ------------------------
function collectWord(word) {
  for (const m of vocabGroup.children) {
    if (m.userData.word === word && !m.userData.collected) {
      m.userData.collected = true;
      startShrink(m, 500);
      collectedCount++;
      collectedEl.textContent = collectedCount;
      hideWordUI();
      break;
    }
  }
}

// ------------------------ Start / Pointer Lock handlers ------------------------
document.getElementById("startBtn").onclick = () => {
  document.getElementById("startScreen").style.display = "none";
  controls.lock();
//   setTimeout(()=> {
//     renderer.domElement.focus();
//     alert('Nhấn chuột vào màn hình để khóa chuột (pointer lock). Nhấn Esc để thoát.');
//   }, 100);
};

// document.addEventListener("click", (ev) => {
//   // request lock only when user has removed start screen (user gesture)
//   if (document.getElementById("startScreen").style.display === "none" && !isLocked) {
//     controls.lock();
//   }
// });

// Debug toggle
let debugBoxes = false;
document.getElementById("debugBtn").onclick = () => {
  debugBoxes = !debugBoxes;
  for (const m of vocabGroup.children) {
    if (debugBoxes) {
      const g = new THREE.WireframeGeometry(new THREE.SphereGeometry(0.7, 8, 8));
      const line = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xffff00 }));
      line.name = "__debug";
      m.add(line);
    } else {
      const child = m.getObjectByName("__debug");
      if (child) m.remove(child);
      m.children.forEach((c) => { if (c.name === "__debug") m.remove(c); });
    }
  }
};

// responsive
window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// helpers
window.addEventListener('mousedown', ()=> window.focus());
window.addEventListener('contextmenu', (e)=> e.preventDefault());
