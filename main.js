import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { PointerLockControls } from 'three/examples/jsm/controls/PointerLockControls.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

// ---------------- Scene / Renderer ----------------
const canvas = document.getElementById("game");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(window.devicePixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;

const scene = new THREE.Scene();

// HDRI sky/background
new RGBELoader()
  .load('https://cdn.jsdelivr.net/gh/mrdoob/three.js@r165/examples/textures/equirectangular/royal_esplanade_1k.hdr',
    (tex) => {
      tex.mapping = THREE.EquirectangularReflectionMapping;
      scene.background = tex;
      scene.environment = tex;
    });

// Camera - Third Person View
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(0, 2.5, 6); // Behind and higher than character

// Lights
scene.add(new THREE.HemisphereLight(0xffffff, 0x444444, 0.8));
const sun = new THREE.DirectionalLight(0xffffff, 1.2);
sun.position.set(10, 20, 10);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
scene.add(sun);

// ---------------- Floor ----------------
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(100, 100),
  new THREE.MeshStandardMaterial({ color: 0x6aa84f })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// ---------------- Pointer Lock Controls ----------------
const controls = new PointerLockControls(camera, document.body);
let isLocked = false;
let mouseX = 0;
let mouseY = 0;

controls.addEventListener('lock', () => {
  isLocked = true;
  document.getElementById('startScreen').style.display = 'none';
});

controls.addEventListener('unlock', () => {
  isLocked = false;
  document.getElementById('startScreen').style.display = 'flex';
});

document.getElementById('startBtn').onclick = () => {
  controls.lock();
  startBackgroundMusic();
};

// Mouse movement for camera rotation
document.addEventListener('mousemove', (event) => {
  if (isLocked) {
    mouseX += event.movementX * 0.002;
    mouseY += event.movementY * 0.002;
    
    // Clamp vertical rotation
    mouseY = Math.max(-Math.PI/3, Math.min(Math.PI/3, mouseY));
    
    // Update camera angles
    cameraAngleY = mouseX;
    cameraAngleX = mouseY;
  }
});

// Sound toggle button
document.getElementById('soundBtn').onclick = () => {
  soundEnabled = !soundEnabled;
  document.getElementById('soundBtn').textContent = soundEnabled ? '🔊' : '🔇';
  if (soundEnabled) {
    startBackgroundMusic();
  }
};

// Save/Load buttons
document.getElementById('saveBtn').onclick = () => saveGame();
document.getElementById('loadBtn').onclick = () => loadGame();
document.getElementById('clearBtn').onclick = () => clearSave();

// Try to load saved game on startup (moved to end of file)

// Orbit fallback (camera free when unlock)
const orbit = new OrbitControls(camera, renderer.domElement);

// ---------------- Player Character ----------------
const player = new THREE.Object3D();
player.position.set(0, 0, 0);
scene.add(player);

let character, mixer, idleAction, walkAction, jumpAction;
const loader = new GLTFLoader();

// Character model with Idle, Walk, and Jump animations
loader.load(
  '/models/character.glb',
  (gltf) => {
    character = gltf.scene;
    character.traverse((o) => { 
      if (o.isMesh) { 
        o.castShadow = true; 
        o.receiveShadow = true; 
      } 
    });
    character.scale.set(0.2, 0.2, 0.2); // Balanced character size
    player.add(character);

    // Setup animation mixer
    mixer = new THREE.AnimationMixer(character);
    
    // Find animations by name or index
    const animations = gltf.animations;
    idleAction = mixer.clipAction(animations.find(clip => clip.name.toLowerCase().includes('idle')) || animations[0]);
    walkAction = mixer.clipAction(animations.find(clip => clip.name.toLowerCase().includes('walk') || clip.name.toLowerCase().includes('run')) || animations[1]);
    jumpAction = mixer.clipAction(animations.find(clip => clip.name.toLowerCase().includes('jump')) || animations[2]);
    
    // Configure animations
    idleAction.setLoop(THREE.LoopRepeat);
    walkAction.setLoop(THREE.LoopRepeat);
    jumpAction.setLoop(THREE.LoopOnce);
    
    // Start with idle
    idleAction.play();
    
    // Show controls instruction
    showControlsInstruction();
  },
  undefined,
  (error) => {
    console.error('Error loading character:', error);
  }
);

// Collider
const playerCollider = new THREE.Mesh(
  new THREE.CapsuleGeometry(1.2, 3.0, 4, 8), // Much larger collider for 3x bigger character
  new THREE.MeshBasicMaterial({ visible: false })
);
playerCollider.position.y = 1.5;
player.add(playerCollider);

// ---------------- Environment Objects ----------------
function createTree(x, z, height = 3) {
  const treeGroup = new THREE.Group();
  
  // Trunk
  const trunkGeometry = new THREE.CylinderGeometry(0.3, 0.5, height * 0.6, 8);
  const trunkMaterial = new THREE.MeshLambertMaterial({ color: 0x8B4513 });
  const trunk = new THREE.Mesh(trunkGeometry, trunkMaterial);
  trunk.position.y = height * 0.3;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  treeGroup.add(trunk);
  
  // Leaves
  const leavesGeometry = new THREE.SphereGeometry(height * 0.8, 8, 6);
  const leavesMaterial = new THREE.MeshLambertMaterial({ color: 0x228B22 });
  const leaves = new THREE.Mesh(leavesGeometry, leavesMaterial);
  leaves.position.y = height * 0.8;
  leaves.castShadow = true;
  leaves.receiveShadow = true;
  treeGroup.add(leaves);
  
  treeGroup.position.set(x, 0, z);
  scene.add(treeGroup);
  return treeGroup;
}

function createRiver(x, z, length = 20) {
  const riverGroup = new THREE.Group();
  
  // River water
  const riverGeometry = new THREE.PlaneGeometry(length, 2, 32, 8);
  const riverMaterial = new THREE.MeshLambertMaterial({ 
    color: 0x4169E1,
    transparent: true,
    opacity: 0.8
  });
  const river = new THREE.Mesh(riverGeometry, riverMaterial);
  river.rotation.x = -Math.PI / 2;
  river.position.y = 0.1;
  river.receiveShadow = true;
  riverGroup.add(river);
  
  // River banks
  const bankGeometry = new THREE.PlaneGeometry(length + 2, 1, 16, 4);
  const bankMaterial = new THREE.MeshLambertMaterial({ color: 0x8FBC8F });
  const leftBank = new THREE.Mesh(bankGeometry, bankMaterial);
  leftBank.rotation.x = -Math.PI / 2;
  leftBank.position.set(0, 0, -1.5);
  leftBank.receiveShadow = true;
  riverGroup.add(leftBank);
  
  const rightBank = new THREE.Mesh(bankGeometry, bankMaterial);
  rightBank.rotation.x = -Math.PI / 2;
  rightBank.position.set(0, 0, 1.5);
  rightBank.receiveShadow = true;
  riverGroup.add(rightBank);
  
  riverGroup.position.set(x, 0, z);
  scene.add(riverGroup);
  return riverGroup;
}

function createMushroom(x, z) {
  const mushroomGroup = new THREE.Group();
  
  // Stem
  const stemGeometry = new THREE.CylinderGeometry(0.1, 0.15, 0.4, 8);
  const stemMaterial = new THREE.MeshLambertMaterial({ color: 0xF5DEB3 });
  const stem = new THREE.Mesh(stemGeometry, stemMaterial);
  stem.position.y = 0.2;
  stem.castShadow = true;
  stem.receiveShadow = true;
  mushroomGroup.add(stem);
  
  // Cap
  const capGeometry = new THREE.SphereGeometry(0.3, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2);
  const capMaterial = new THREE.MeshLambertMaterial({ 
    color: new THREE.Color().setHSL(Math.random(), 0.8, 0.6) 
  });
  const cap = new THREE.Mesh(capGeometry, capMaterial);
  cap.position.y = 0.5;
  cap.castShadow = true;
  cap.receiveShadow = true;
  mushroomGroup.add(cap);
  
  // Spots
  for (let i = 0; i < 3; i++) {
    const spotGeometry = new THREE.SphereGeometry(0.05, 6, 4);
    const spotMaterial = new THREE.MeshLambertMaterial({ color: 0xFFFFFF });
    const spot = new THREE.Mesh(spotGeometry, spotMaterial);
    spot.position.set(
      (Math.random() - 0.5) * 0.4,
      0.5 + Math.random() * 0.1,
      (Math.random() - 0.5) * 0.4
    );
    mushroomGroup.add(spot);
  }
  
  mushroomGroup.position.set(x, 0, z);
  scene.add(mushroomGroup);
  return mushroomGroup;
}

function createBird(x, z, height = 5) {
  const birdGroup = new THREE.Group();
  
  // Body
  const bodyGeometry = new THREE.SphereGeometry(0.2, 8, 6);
  const bodyMaterial = new THREE.MeshLambertMaterial({ 
    color: new THREE.Color().setHSL(Math.random(), 0.8, 0.6) 
  });
  const body = new THREE.Mesh(bodyGeometry, bodyMaterial);
  body.scale.set(1, 0.7, 1.5);
  body.castShadow = true;
  birdGroup.add(body);
  
  // Wings
  const wingGeometry = new THREE.SphereGeometry(0.15, 6, 4);
  const wingMaterial = new THREE.MeshLambertMaterial({ color: 0x2F4F4F });
  const leftWing = new THREE.Mesh(wingGeometry, wingMaterial);
  leftWing.position.set(-0.3, 0, 0);
  leftWing.rotation.z = Math.PI / 4;
  leftWing.scale.set(0.5, 0.3, 1.5);
  leftWing.userData.isWing = true;
  birdGroup.add(leftWing);
  
  const rightWing = new THREE.Mesh(wingGeometry, wingMaterial);
  rightWing.position.set(0.3, 0, 0);
  rightWing.rotation.z = -Math.PI / 4;
  rightWing.scale.set(0.5, 0.3, 1.5);
  rightWing.userData.isWing = true;
  birdGroup.add(rightWing);
  
  // Beak
  const beakGeometry = new THREE.ConeGeometry(0.05, 0.2, 6);
  const beakMaterial = new THREE.MeshLambertMaterial({ color: 0xFFD700 });
  const beak = new THREE.Mesh(beakGeometry, beakMaterial);
  beak.position.set(0, 0, 0.3);
  beak.rotation.x = Math.PI / 2;
  birdGroup.add(beak);
  
  birdGroup.position.set(x, height, z);
  birdGroup.rotation.y = Math.random() * Math.PI * 2;
  birdGroup.userData.type = 'bird';
  scene.add(birdGroup);
  birds.push(birdGroup);
  return birdGroup;
}

function createCloud(x, z, height = 15) {
  const cloudGroup = new THREE.Group();
  
  // Main cloud body
  const cloudGeometry = new THREE.SphereGeometry(2, 8, 6);
  const cloudMaterial = new THREE.MeshLambertMaterial({ 
    color: 0xFFFFFF,
    transparent: true,
    opacity: 0.8
  });
  
  // Create multiple spheres for fluffy cloud
  for (let i = 0; i < 5; i++) {
    const cloud = new THREE.Mesh(cloudGeometry, cloudMaterial);
    cloud.position.set(
      (Math.random() - 0.5) * 3,
      (Math.random() - 0.5) * 1,
      (Math.random() - 0.5) * 3
    );
    cloud.scale.setScalar(0.5 + Math.random() * 0.5);
    cloudGroup.add(cloud);
  }
  
  cloudGroup.position.set(x, height, z);
  cloudGroup.userData.type = 'cloud';
  scene.add(cloudGroup);
  clouds.push(cloudGroup);
  return cloudGroup;
}

function createRock(x, z) {
  const rockGeometry = new THREE.DodecahedronGeometry(0.8 + Math.random() * 0.4, 0);
  const rockMaterial = new THREE.MeshLambertMaterial({ color: 0x696969 });
  const rock = new THREE.Mesh(rockGeometry, rockMaterial);
  rock.position.set(x, 0.4, z);
  rock.rotation.set(
    Math.random() * Math.PI,
    Math.random() * Math.PI,
    Math.random() * Math.PI
  );
  rock.castShadow = true;
  rock.receiveShadow = true;
  scene.add(rock);
  return rock;
}

function createFlower(x, z) {
  const flowerGroup = new THREE.Group();
  
  // Stem
  const stemGeometry = new THREE.CylinderGeometry(0.02, 0.02, 0.3, 6);
  const stemMaterial = new THREE.MeshLambertMaterial({ color: 0x228B22 });
  const stem = new THREE.Mesh(stemGeometry, stemMaterial);
  stem.position.y = 0.15;
  flowerGroup.add(stem);
  
  // Flower head
  const flowerGeometry = new THREE.SphereGeometry(0.1, 6, 4);
  const flowerMaterial = new THREE.MeshLambertMaterial({ 
    color: new THREE.Color().setHSL(Math.random(), 0.8, 0.6) 
  });
  const flower = new THREE.Mesh(flowerGeometry, flowerMaterial);
  flower.position.y = 0.3;
  flowerGroup.add(flower);
  
  flowerGroup.position.set(x, 0, z);
  scene.add(flowerGroup);
  return flowerGroup;
}

// Create dynamic environment
function createEnvironment() {
  // Create rivers
  createRiver(0, -30, 40);
  createRiver(30, 0, 30);
  createRiver(-25, 25, 35);
  
  // Create clouds
  for (let i = 0; i < 8; i++) {
    const x = (Math.random() - 0.5) * 100;
    const z = (Math.random() - 0.5) * 100;
    const height = 12 + Math.random() * 8;
    createCloud(x, z, height);
  }
  
  // Create birds
  for (let i = 0; i < 12; i++) {
    const x = (Math.random() - 0.5) * 80;
    const z = (Math.random() - 0.5) * 80;
    const height = 4 + Math.random() * 6;
    createBird(x, z, height);
  }
  
  // Create trees
  for (let i = 0; i < 25; i++) {
    const x = (Math.random() - 0.5) * 80;
    const z = (Math.random() - 0.5) * 80;
    const distance = Math.sqrt(x * x + z * z);
    
    // Avoid placing objects too close to center
    if (distance > 5) {
      const height = 2 + Math.random() * 4;
      createTree(x, z, height);
    }
  }
  
  // Create rocks
  for (let i = 0; i < 15; i++) {
    const x = (Math.random() - 0.5) * 80;
    const z = (Math.random() - 0.5) * 80;
    const distance = Math.sqrt(x * x + z * z);
    
    if (distance > 3) {
      createRock(x, z);
    }
  }
  
  // Create mushrooms
  for (let i = 0; i < 20; i++) {
    const x = (Math.random() - 0.5) * 60;
    const z = (Math.random() - 0.5) * 60;
    const distance = Math.sqrt(x * x + z * z);
    
    if (distance > 4) {
      createMushroom(x, z);
    }
  }
  
  // Create flowers
  for (let i = 0; i < 30; i++) {
    const x = (Math.random() - 0.5) * 70;
    const z = (Math.random() - 0.5) * 70;
    const distance = Math.sqrt(x * x + z * z);
    
    if (distance > 2) {
      createFlower(x, z);
    }
  }
}

// ---------------- Animated Environment ----------------
let birds = [];
let clouds = [];

// Initialize environment
createEnvironment();

// Collect all birds and clouds for animation
scene.traverse((object) => {
  if (object.userData && object.userData.type === 'bird') {
    birds.push(object);
  }
  if (object.userData && object.userData.type === 'cloud') {
    clouds.push(object);
  }
});

// Animate birds
function animateBirds() {
  birds.forEach((bird, index) => {
    if (bird) {
      // Gentle floating motion
      bird.position.y += Math.sin(Date.now() * 0.001 + index) * 0.01;
      bird.rotation.y += 0.01;
      
      // Wing flapping
      const wingFlap = Math.sin(Date.now() * 0.01 + index) * 0.1;
      bird.children.forEach((child) => {
        if (child.userData && child.userData.isWing) {
          child.rotation.x = wingFlap;
        }
      });
    }
  });
}

// Animate clouds
function animateClouds() {
  clouds.forEach((cloud, index) => {
    if (cloud) {
      // Slow drift
      cloud.position.x += Math.sin(Date.now() * 0.0005 + index) * 0.005;
      cloud.position.z += Math.cos(Date.now() * 0.0003 + index) * 0.003;
    }
  });
}

// ---------------- Vocabulary objects ----------------
const vocabGroup = new THREE.Group();
scene.add(vocabGroup);

// Vocabulary with different difficulty levels
const vocabularyData = {
  easy: [
    { word: "apple", pos: new THREE.Vector3(5, 0.5, -2), color: 0x4CAF50, points: 10 },
    { word: "cat", pos: new THREE.Vector3(-6, 0.5, 4), color: 0x4CAF50, points: 10 },
    { word: "book", pos: new THREE.Vector3(2, 0.5, 7), color: 0x4CAF50, points: 10 },
    { word: "chair", pos: new THREE.Vector3(-3, 0.5, -8), color: 0x4CAF50, points: 10 },
    { word: "dog", pos: new THREE.Vector3(-10, 0.5, -6), color: 0x4CAF50, points: 10 },
    { word: "house", pos: new THREE.Vector3(12, 0.5, -5), color: 0x4CAF50, points: 10 }
  ],
  medium: [
    { word: "beautiful", pos: new THREE.Vector3(8, 0.5, 8), color: 0xFF9800, points: 20 },
    { word: "adventure", pos: new THREE.Vector3(-8, 0.5, -8), color: 0xFF9800, points: 20 },
    { word: "mystery", pos: new THREE.Vector3(15, 0.5, 2), color: 0xFF9800, points: 20 },
    { word: "fantastic", pos: new THREE.Vector3(-12, 0.5, 10), color: 0xFF9800, points: 20 },
    { word: "wonderful", pos: new THREE.Vector3(18, 0.5, -10), color: 0xFF9800, points: 20 }
  ],
  hard: [
    { word: "extraordinary", pos: new THREE.Vector3(-15, 0.5, 15), color: 0xF44336, points: 30 },
    { word: "sophisticated", pos: new THREE.Vector3(20, 0.5, 15), color: 0xF44336, points: 30 },
    { word: "magnificent", pos: new THREE.Vector3(-20, 0.5, -15), color: 0xF44336, points: 30 },
    { word: "phenomenal", pos: new THREE.Vector3(25, 0.5, -20), color: 0xF44336, points: 30 }
  ]
};

// Create vocabulary objects based on difficulty
function createVocabularyObjects() {
  const allWords = [...vocabularyData.easy, ...vocabularyData.medium, ...vocabularyData.hard];
  
  allWords.forEach(v => {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.7, 32, 32),
      new THREE.MeshStandardMaterial({ color: v.color })
    );
    mesh.position.copy(v.pos);
    mesh.userData.word = v.word;
    mesh.userData.difficulty = v.color === 0x4CAF50 ? 'easy' : v.color === 0xFF9800 ? 'medium' : 'hard';
    mesh.userData.points = v.points;
    mesh.userData.collected = false;
    mesh.castShadow = true;
    mesh.userData.box = new THREE.Box3().setFromObject(mesh);
    vocabGroup.add(mesh);
  });
  
  return allWords.length;
}

const totalWords = createVocabularyObjects();
document.getElementById('total').textContent = totalWords;

// ---------------- Scoring System ----------------
let score = 0;
let level = 1;
let wordsPerLevel = 3;
let experience = 0;
let experienceToNextLevel = 30;
const scoreEl = document.getElementById("score");
const levelEl = document.getElementById("level");
const expEl = document.getElementById("experience");

// ---------------- HUD ----------------
const wordBox = document.getElementById("wordBox");
let activeWord = null;
let collectedCount = 0;
const collectedEl = document.getElementById("collected");

// Experience system
function addExperience(amount) {
  experience += amount;
  if (expEl) expEl.textContent = `${experience}/${experienceToNextLevel}`;
  
  if (experience >= experienceToNextLevel) {
    levelUp();
  }
}

function levelUp() {
  level++;
  experience -= experienceToNextLevel;
  experienceToNextLevel = Math.floor(experienceToNextLevel * 1.5); // Increase requirement
  
  levelEl.textContent = level;
  if (expEl) expEl.textContent = `${experience}/${experienceToNextLevel}`;
  
  showLevelUpMessage();
  generateNewWords();
  
  // Increase difficulty
  wordsPerLevel = Math.min(wordsPerLevel + 1, 8);
}

// ---------------- Mini-map ----------------
const miniMap = document.getElementById("miniMap");
const mapCanvas = document.createElement("canvas");
mapCanvas.width = 150;
mapCanvas.height = 110;
mapCanvas.style.width = "100%";
mapCanvas.style.height = "100%";
miniMap.appendChild(mapCanvas);
const mapCtx = mapCanvas.getContext("2d");

// ---------------- Quiz System ----------------
const quizData = [
  {
    word: "apple",
    question: "What is the color of an apple?",
    options: ["Red", "Blue", "Green", "Yellow"],
    correct: 0
  },
  {
    word: "cat",
    question: "What sound does a cat make?",
    options: ["Woof", "Meow", "Moo", "Quack"],
    correct: 1
  },
  {
    word: "book",
    question: "Where do you read books?",
    options: ["In the kitchen", "In the library", "In the bathroom", "In the garage"],
    correct: 1
  },
  {
    word: "chair",
    question: "What do you sit on?",
    options: ["Table", "Chair", "Bed", "Floor"],
    correct: 1
  },
  {
    word: "school",
    question: "Where do children go to learn?",
    options: ["Hospital", "School", "Mall", "Park"],
    correct: 1
  },
  {
    word: "dog",
    question: "What is a dog's best friend?",
    options: ["Cat", "Human", "Bird", "Fish"],
    correct: 1
  }
];

let currentQuiz = null;
let quizAnswered = false;

// ---------------- Audio System ----------------
const audioContext = new (window.AudioContext || window.webkitAudioContext)();
let backgroundMusic = null;
let soundEnabled = true;

// Create audio elements
function createAudioElement(src) {
  const audio = new Audio();
  audio.src = src;
  audio.loop = false;
  audio.volume = 0.5;
  return audio;
}

// Sound effects using Web Audio API
function playSound(frequency, duration, type = 'sine') {
  if (!soundEnabled) return;
  
  const oscillator = audioContext.createOscillator();
  const gainNode = audioContext.createGain();
  
  oscillator.connect(gainNode);
  gainNode.connect(audioContext.destination);
  
  oscillator.frequency.setValueAtTime(frequency, audioContext.currentTime);
  oscillator.type = type;
  
  gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
  gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + duration);
  
  oscillator.start(audioContext.currentTime);
  oscillator.stop(audioContext.currentTime + duration);
}

function playCollectionSound() {
  // Play a pleasant collection sound
  playSound(523.25, 0.2, 'sine'); // C5
  setTimeout(() => playSound(659.25, 0.2, 'sine'), 100); // E5
  setTimeout(() => playSound(783.99, 0.3, 'sine'), 200); // G5
}

function playLevelUpSound() {
  // Play a triumphant level up sound
  playSound(523.25, 0.3, 'sine'); // C5
  setTimeout(() => playSound(659.25, 0.3, 'sine'), 150); // E5
  setTimeout(() => playSound(783.99, 0.3, 'sine'), 300); // G5
  setTimeout(() => playSound(1046.50, 0.5, 'sine'), 450); // C6
}

function playQuizCorrectSound() {
  playSound(659.25, 0.2, 'sine'); // E5
  setTimeout(() => playSound(783.99, 0.2, 'sine'), 100); // G5
  setTimeout(() => playSound(1046.50, 0.3, 'sine'), 200); // C6
}

function playQuizWrongSound() {
  playSound(200, 0.5, 'sawtooth'); // Low frequency for wrong answer
}

// Background music (simple generated melody)
function startBackgroundMusic() {
  if (!soundEnabled) return;
  
  const melody = [523.25, 587.33, 659.25, 698.46, 783.99, 698.46, 659.25, 587.33]; // C major scale
  
  function playMelody() {
    melody.forEach((note, index) => {
      setTimeout(() => {
        if (soundEnabled) {
          playSound(note, 0.5, 'sine');
        }
      }, index * 600);
    });
  }
  
  playMelody();
  setInterval(playMelody, 10000); // Repeat every 10 seconds
}

// ---------------- Save System ----------------
function saveGame() {
  const gameData = {
    score: score,
    level: level,
    collectedCount: collectedCount,
    collectedWords: vocabGroup.children
      .filter(mesh => mesh.userData.collected)
      .map(mesh => mesh.userData.word),
    playerPosition: {
      x: player.position.x,
      y: player.position.y,
      z: player.position.z
    },
    timestamp: Date.now()
  };
  
  localStorage.setItem('languageQuestSave', JSON.stringify(gameData));
  console.log('Game saved!');
}

function loadGame() {
  const savedData = localStorage.getItem('languageQuestSave');
  if (!savedData) return false;
  
  try {
    const gameData = JSON.parse(savedData);
    
    // Restore game state
    score = gameData.score || 0;
    level = gameData.level || 1;
    collectedCount = gameData.collectedCount || 0;
    
    // Update UI
    scoreEl.textContent = score;
    levelEl.textContent = level;
    collectedEl.textContent = collectedCount;
    
    // Mark collected words
    if (gameData.collectedWords) {
      vocabGroup.children.forEach(mesh => {
        if (gameData.collectedWords.includes(mesh.userData.word)) {
          mesh.userData.collected = true;
          mesh.visible = false;
        }
      });
    }
    
    // Restore player position
    if (gameData.playerPosition) {
      player.position.set(
        gameData.playerPosition.x,
        gameData.playerPosition.y,
        gameData.playerPosition.z
      );
    }
    
    console.log('Game loaded!');
    return true;
  } catch (error) {
    console.error('Error loading game:', error);
    return false;
  }
}

function clearSave() {
  localStorage.removeItem('languageQuestSave');
  console.log('Save cleared!');
}

// ---------------- Achievement System ----------------
const achievements = [
  { id: 'first_word', name: 'First Steps', description: 'Collect your first word', icon: '🌟', unlocked: false },
  { id: 'level_5', name: 'Rising Star', description: 'Reach level 5', icon: '⭐', unlocked: false },
  { id: 'score_100', name: 'Century', description: 'Score 100 points', icon: '💯', unlocked: false },
  { id: 'quiz_master', name: 'Quiz Master', description: 'Answer 5 quizzes correctly', icon: '🧠', unlocked: false },
  { id: 'explorer', name: 'Explorer', description: 'Collect 10 words', icon: '🗺️', unlocked: false },
  { id: 'perfectionist', name: 'Perfectionist', description: 'Answer 3 quizzes in a row correctly', icon: '🎯', unlocked: false }
];

let correctQuizStreak = 0;
let totalCorrectQuizzes = 0;

function checkAchievements() {
  achievements.forEach(achievement => {
    if (achievement.unlocked) return;
    
    let shouldUnlock = false;
    
    switch (achievement.id) {
      case 'first_word':
        shouldUnlock = collectedCount >= 1;
        break;
      case 'level_5':
        shouldUnlock = level >= 5;
        break;
      case 'score_100':
        shouldUnlock = score >= 100;
        break;
      case 'quiz_master':
        shouldUnlock = totalCorrectQuizzes >= 5;
        break;
      case 'explorer':
        shouldUnlock = collectedCount >= 10;
        break;
      case 'perfectionist':
        shouldUnlock = correctQuizStreak >= 3;
        break;
    }
    
    if (shouldUnlock) {
      unlockAchievement(achievement);
    }
  });
}

function unlockAchievement(achievement) {
  achievement.unlocked = true;
  showAchievementNotification(achievement);
  playAchievementSound();
}

function showAchievementNotification(achievement) {
  const notification = document.createElement("div");
  notification.style.cssText = `
    position: fixed;
    top: 20px;
    right: 20px;
    background: linear-gradient(45deg, #ffd700, #ffed4e);
    color: #333;
    padding: 15px 20px;
    border-radius: 10px;
    font-size: 16px;
    font-weight: bold;
    z-index: 1000;
    box-shadow: 0 4px 15px rgba(0,0,0,0.3);
    animation: slideIn 0.5s ease-out;
    max-width: 300px;
  `;
  notification.innerHTML = `
    <div style="display: flex; align-items: center; gap: 10px;">
      <span style="font-size: 24px;">${achievement.icon}</span>
      <div>
        <div style="font-size: 18px;">Achievement Unlocked!</div>
        <div style="font-size: 14px; font-weight: normal;">${achievement.name}</div>
        <div style="font-size: 12px; font-weight: normal; opacity: 0.8;">${achievement.description}</div>
      </div>
    </div>
  `;
  
  document.body.appendChild(notification);
  
  setTimeout(() => {
    notification.style.animation = 'slideOut 0.5s ease-in forwards';
    setTimeout(() => {
      if (document.body.contains(notification)) {
        document.body.removeChild(notification);
      }
    }, 500);
  }, 3000);
}

function playAchievementSound() {
  // Play a special achievement sound
  playSound(523.25, 0.2, 'sine'); // C5
  setTimeout(() => playSound(659.25, 0.2, 'sine'), 100); // E5
  setTimeout(() => playSound(783.99, 0.2, 'sine'), 200); // G5
  setTimeout(() => playSound(1046.50, 0.3, 'sine'), 300); // C6
  setTimeout(() => playSound(1318.51, 0.4, 'sine'), 400); // E6
}

function speakWord(w) {
  const u = new SpeechSynthesisUtterance(w);
  u.lang = "en-US";
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
}
function showWordUI(w) {
  activeWord = w;
  const quiz = quizData.find(q => q.word === w);
  
  if (quiz && !quizAnswered) {
    showQuiz(quiz);
  } else {
    wordBox.innerHTML = `<strong>${w}</strong><br>
      <button id="playBtn">Phát âm</button>
      <button id="collectBtn">Thu thập</button>`;
    wordBox.style.display = "block";
    document.getElementById("playBtn").onclick = () => speakWord(w);
    document.getElementById("collectBtn").onclick = () => collectWord(w);
  }
}

function showQuiz(quiz) {
  currentQuiz = quiz;
  quizAnswered = false;
  
  wordBox.innerHTML = `
    <div style="margin-bottom: 10px;">
      <strong>Quiz: ${quiz.word}</strong>
    </div>
    <div style="margin-bottom: 10px;">${quiz.question}</div>
    <div style="display: flex; flex-direction: column; gap: 5px;">
      ${quiz.options.map((option, index) => 
        `<button class="quiz-option" data-index="${index}" style="padding: 8px; text-align: left; border: 1px solid #ccc; border-radius: 4px; background: white; cursor: pointer;">${option}</button>`
      ).join('')}
    </div>
  `;
  wordBox.style.display = "block";
  
  // Add event listeners to quiz options
  wordBox.querySelectorAll('.quiz-option').forEach(btn => {
    btn.onclick = () => answerQuiz(parseInt(btn.dataset.index));
  });
}

function answerQuiz(selectedIndex) {
  if (quizAnswered) return;
  
  quizAnswered = true;
  const isCorrect = selectedIndex === currentQuiz.correct;
  
  // Play sound based on answer
  if (isCorrect) {
    playQuizCorrectSound();
    score += 20; // Bonus points for correct quiz answer
    addExperience(25); // More experience for correct quiz
    scoreEl.textContent = score;
    totalCorrectQuizzes++;
    correctQuizStreak++;
  } else {
    playQuizWrongSound();
    correctQuizStreak = 0;
  }
  
  // Check achievements
  checkAchievements();
  
  // Show result
  const options = wordBox.querySelectorAll('.quiz-option');
  options.forEach((btn, index) => {
    if (index === currentQuiz.correct) {
      btn.style.background = '#4CAF50';
      btn.style.color = 'white';
    } else if (index === selectedIndex && !isCorrect) {
      btn.style.background = '#f44336';
      btn.style.color = 'white';
    }
    btn.disabled = true;
  });
  
  // Show collect button after quiz
  setTimeout(() => {
    wordBox.innerHTML += `
      <div style="margin-top: 10px;">
        <button id="collectBtn" style="padding: 8px 16px; background: #2196F3; color: white; border: none; border-radius: 4px; cursor: pointer;">
          ${isCorrect ? 'Thu thập (+20 điểm)' : 'Thu thập'}
        </button>
      </div>
    `;
    document.getElementById("collectBtn").onclick = () => collectWord(currentQuiz.word);
  }, 1000);
}
function hideWordUI() { wordBox.style.display = "none"; activeWord = null; }

// ---------------- Movement ----------------
const move = { forward: false, back: false, left: false, right: false, jump: false };
const speed = 5;
const rotationSpeed = 0.05;
let isJumping = false;
let jumpVelocity = 0;
const gravity = -0.02;
const jumpPower = 0.3;

// Show controls instruction
function showControlsInstruction() {
  const instruction = document.createElement("div");
  instruction.id = "controlsInstruction";
  instruction.style.cssText = `
    position: fixed;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    background: rgba(0, 0, 0, 0.8);
    color: white;
    padding: 20px 30px;
    border-radius: 10px;
    font-size: 18px;
    font-weight: bold;
    z-index: 1000;
    text-align: center;
    animation: fadeInOut 3s ease-out forwards;
  `;
  instruction.innerHTML = `
    <div>🎮 Điều khiển nhân vật</div>
    <div style="margin-top: 10px; font-size: 14px; font-weight: normal;">
      W/A/S/D: Di chuyển<br>
      Space: Nhảy<br>
      Chuột: Xoay camera<br>
      Q/E: Zoom camera<br>
      R: Reset camera
    </div>
  `;
  document.body.appendChild(instruction);
  
  setTimeout(() => {
    if (document.body.contains(instruction)) {
      document.body.removeChild(instruction);
    }
  }, 3000);
}
window.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (k === 'w') move.forward = true;
  if (k === 's') move.back = true;
  if (k === 'a') move.left = true;
  if (k === 'd') move.right = true;
  if (k === ' ' && !isJumping) { // Space to jump
    move.jump = true;
    isJumping = true;
    jumpVelocity = jumpPower;
  }
  if (k === 'e' && activeWord) speakWord(activeWord);
  
  // Camera controls
  if (k === 'q') { // Zoom in
    cameraDistance = Math.max(2, cameraDistance - 0.5);
  }
  if (k === 'e' && !activeWord) { // Zoom out (only if not interacting with word)
    cameraDistance = Math.min(15, cameraDistance + 0.5);
  }
  if (k === 'r') { // Reset camera
    cameraDistance = 6;
    cameraHeight = 2.5;
    cameraAngleX = 0;
    cameraAngleY = 0;
  }
});
window.addEventListener('keyup', e => {
  const k = e.key.toLowerCase();
  if (k === 'w') move.forward = false;
  if (k === 's') move.back = false;
  if (k === 'a') move.left = false;
  if (k === 'd') move.right = false;
  if (k === ' ') move.jump = false;
});

// ---------------- Collision ----------------
function checkCollisions() {
  const pBox = new THREE.Box3().setFromObject(playerCollider);
  let found = null;
  for (const m of vocabGroup.children) {
    if (m.userData.collected) continue;
    m.userData.box.setFromObject(m);
    if (pBox.intersectsBox(m.userData.box)) { found = m; break; }
  }
  if (found) showWordUI(found.userData.word);
  else hideWordUI();
}

function collectWord(w) {
  for (const m of vocabGroup.children) {
    if (m.userData.word === w && !m.userData.collected) {
      m.userData.collected = true;
      collectedCount++;
      
      // Award points based on difficulty
      const points = m.userData.points;
      score += points;
      addExperience(points * 1.5); // More experience for harder words
      
      collectedEl.textContent = collectedCount;
      scoreEl.textContent = score;
      m.visible = false;
      hideWordUI();
      
      // Show difficulty-based message
      showCollectionMessage(m.userData.difficulty, points);
      
      // Visual effect and sound
      createCollectionEffect(m.position, `+${points}`);
      playCollectionSound();
      
      // Check achievements
      checkAchievements();
      break;
    }
  }
}

function showCollectionMessage(difficulty, points) {
  const difficultyNames = {
    easy: 'Dễ',
    medium: 'Trung bình', 
    hard: 'Khó'
  };
  
  const message = document.createElement("div");
  message.style.cssText = `
    position: fixed;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    background: rgba(0, 0, 0, 0.8);
    color: white;
    padding: 15px 25px;
    border-radius: 10px;
    font-size: 18px;
    font-weight: bold;
    z-index: 1000;
    animation: fadeInOut 2s ease-out forwards;
  `;
  message.textContent = `+${points} điểm (${difficultyNames[difficulty]})`;
  document.body.appendChild(message);
  
  setTimeout(() => {
    if (document.body.contains(message)) {
      document.body.removeChild(message);
    }
  }, 2000);
}

function showLevelUpMessage() {
  playLevelUpSound();
  
  const message = document.createElement("div");
  message.style.cssText = `
    position: fixed;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    background: linear-gradient(45deg, #ff6b6b, #4ecdc4);
    color: white;
    padding: 20px 40px;
    border-radius: 15px;
    font-size: 24px;
    font-weight: bold;
    z-index: 1000;
    animation: levelUp 2s ease-out forwards;
  `;
  message.textContent = `Level ${level}!`;
  document.body.appendChild(message);
  
  setTimeout(() => {
    document.body.removeChild(message);
  }, 2000);
}

function createCollectionEffect(position, text = "+10") {
  const particleCount = 30;
  const particles = [];
  const colors = [0xffd700, 0xff6b6b, 0x4ecdc4, 0x45b7d1, 0x96ceb4];
  
  for (let i = 0; i < particleCount; i++) {
    const particle = new THREE.Mesh(
      new THREE.SphereGeometry(0.05 + Math.random() * 0.1, 8, 8),
      new THREE.MeshBasicMaterial({ 
        color: colors[Math.floor(Math.random() * colors.length)],
        transparent: true,
        opacity: 0.8
      })
    );
    particle.position.copy(position);
    particle.velocity = new THREE.Vector3(
      (Math.random() - 0.5) * 6,
      Math.random() * 4 + 2,
      (Math.random() - 0.5) * 6
    );
    particle.rotationSpeed = new THREE.Vector3(
      Math.random() * 0.2,
      Math.random() * 0.2,
      Math.random() * 0.2
    );
    particles.push(particle);
    scene.add(particle);
  }
  
  // Add floating text effect
  createFloatingText(position, text);
  
  const animateParticles = () => {
    particles.forEach((particle, index) => {
      particle.position.add(particle.velocity.clone().multiplyScalar(0.016));
      particle.rotation.add(particle.rotationSpeed);
      particle.velocity.y -= 0.15;
      particle.material.opacity -= 0.015;
      particle.scale.multiplyScalar(0.98);
      
      if (particle.material.opacity <= 0 || particle.scale.x <= 0.1) {
        scene.remove(particle);
        particles.splice(index, 1);
      }
    });
    
    if (particles.length > 0) {
      requestAnimationFrame(animateParticles);
    }
  };
  animateParticles();
}

function createFloatingText(position, text) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  
  // Create gradient text
  const gradient = ctx.createLinearGradient(0, 0, 0, 64);
  gradient.addColorStop(0, '#ffd700');
  gradient.addColorStop(1, '#ff6b6b');
  
  ctx.fillStyle = gradient;
  ctx.font = 'bold 32px Arial';
  ctx.textAlign = 'center';
  ctx.fillText(text, 128, 40);
  
  const texture = new THREE.CanvasTexture(canvas);
  const material = new THREE.SpriteMaterial({ 
    map: texture,
    transparent: true,
    opacity: 1
  });
  const sprite = new THREE.Sprite(material);
  sprite.position.copy(position);
  sprite.position.y += 2;
  sprite.scale.set(2, 0.5, 1);
  scene.add(sprite);
  
  // Animate floating text
  const animateText = () => {
    sprite.position.y += 0.05;
    sprite.material.opacity -= 0.02;
    
    if (sprite.material.opacity <= 0) {
      scene.remove(sprite);
    } else {
      requestAnimationFrame(animateText);
    }
  };
  animateText();
}

function generateNewWords() {
  const newWords = [
    { word: "house", pos: new THREE.Vector3(12, 0.5, -5) },
    { word: "car", pos: new THREE.Vector3(-8, 0.5, 8) },
    { word: "tree", pos: new THREE.Vector3(15, 0.5, 2) },
    { word: "water", pos: new THREE.Vector3(-12, 0.5, -3) },
    { word: "food", pos: new THREE.Vector3(7, 0.5, 12) },
    { word: "friend", pos: new THREE.Vector3(-15, 0.5, 7) }
  ];
  
  newWords.forEach(v => {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.7, 32, 32),
      new THREE.MeshStandardMaterial({ color: 0x00ff00 })
    );
    mesh.position.copy(v.pos);
    mesh.userData.word = v.word;
    mesh.userData.collected = false;
    mesh.castShadow = true;
    mesh.userData.box = new THREE.Box3().setFromObject(mesh);
    vocabGroup.add(mesh);
  });
  
  document.getElementById('total').textContent = vocabulary.length + newWords.length;
}

// ---------------- Third Person Camera ----------------
let cameraDistance = 6; // Adjustable camera distance
let cameraHeight = 2.5; // Adjustable camera height - behind and higher than character
const cameraTarget = new THREE.Vector3();
let cameraAngleX = 0;
let cameraAngleY = 0;

function updateThirdPersonCamera() {
  if (!character) return;
  
  // Get character rotation
  const characterRotation = player.rotation.y;
  
  // Calculate camera position relative to character
  const offset = new THREE.Vector3(0, cameraHeight, cameraDistance);
  offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), characterRotation + cameraAngleY);
  
  // Add vertical offset based on mouse Y (reduced range)
  offset.y += Math.sin(cameraAngleX) * 0.5;
  
  // Smooth camera following
  const targetPosition = player.position.clone().add(offset);
  camera.position.lerp(targetPosition, 0.15); // Faster following
  
  // Look at character with vertical offset
  cameraTarget.copy(player.position);
  cameraTarget.y += 2.0 + Math.sin(cameraAngleX) * 0.5; // Look at character's chest level (adjusted for larger character)
  camera.lookAt(cameraTarget);
}

// ---------------- Loop ----------------
const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = clock.getDelta();

  if (isLocked) {
    orbit.enabled = false;
    
    // Handle jumping
    if (isJumping) {
      jumpVelocity += gravity;
      player.position.y += jumpVelocity;
      
      if (player.position.y <= 0) {
        player.position.y = 0;
        isJumping = false;
        jumpVelocity = 0;
      }
    }
    
    // Movement and rotation
    const dir = new THREE.Vector3();
    
    if (move.forward) {
      dir.z -= 1;
    }
    if (move.back) {
      dir.z += 1;
    }
    if (move.left) {
      player.rotation.y += rotationSpeed;
    }
    if (move.right) {
      player.rotation.y -= rotationSpeed;
    }
    
    // Apply movement
    if (dir.lengthSq() > 0) {
      dir.normalize();
      dir.applyQuaternion(player.quaternion);
      player.position.addScaledVector(dir, speed * dt);
    }
    
    // Animation blending
    if (mixer) {
      const isMoving = move.forward || move.back;
      const isJumpingNow = isJumping;
      
      if (isJumpingNow && jumpAction) {
        if (!jumpAction.isRunning()) {
          idleAction.fadeOut(0.1);
          walkAction.fadeOut(0.1);
          jumpAction.reset().fadeIn(0.1).play();
        }
      } else if (isMoving && walkAction) {
        if (!walkAction.isRunning()) {
          idleAction.fadeOut(0.2);
          jumpAction.fadeOut(0.2);
          walkAction.reset().fadeIn(0.2).play();
        }
      } else if (idleAction) {
        if (!idleAction.isRunning()) {
          walkAction.fadeOut(0.2);
          jumpAction.fadeOut(0.2);
          idleAction.reset().fadeIn(0.2).play();
        }
      }
    }
    
    // Update third person camera
    updateThirdPersonCamera();
  } else {
    orbit.enabled = true;
  }

  if (mixer) mixer.update(dt);
  checkCollisions();
  updateMiniMap();
  
  // Animate environment
  animateBirds();
  animateClouds();
  
  // Auto-save every 30 seconds
  if (Math.floor(clock.getElapsedTime()) % 30 === 0) {
    saveGame();
  }
  
  renderer.render(scene, camera);
}

function updateMiniMap() {
  mapCtx.clearRect(0, 0, mapCanvas.width, mapCanvas.height);
  
  // Draw background
  mapCtx.fillStyle = "rgba(255, 255, 255, 0.8)";
  mapCtx.fillRect(0, 0, mapCanvas.width, mapCanvas.height);
  
  // Draw grid
  mapCtx.strokeStyle = "rgba(0, 0, 0, 0.2)";
  mapCtx.lineWidth = 1;
  for (let i = 0; i <= 10; i++) {
    const x = (i / 10) * mapCanvas.width;
    const y = (i / 10) * mapCanvas.height;
    mapCtx.beginPath();
    mapCtx.moveTo(x, 0);
    mapCtx.lineTo(x, mapCanvas.height);
    mapCtx.moveTo(0, y);
    mapCtx.lineTo(mapCanvas.width, y);
    mapCtx.stroke();
  }
  
  // Draw player position
  const playerX = ((player.position.x + 50) / 100) * mapCanvas.width;
  const playerZ = ((player.position.z + 50) / 100) * mapCanvas.height;
  mapCtx.fillStyle = "#0066ff";
  mapCtx.beginPath();
  mapCtx.arc(playerX, playerZ, 4, 0, Math.PI * 2);
  mapCtx.fill();
  
  // Draw vocabulary items
  vocabGroup.children.forEach(mesh => {
    if (!mesh.userData.collected) {
      const wordX = ((mesh.position.x + 50) / 100) * mapCanvas.width;
      const wordZ = ((mesh.position.z + 50) / 100) * mapCanvas.height;
      mapCtx.fillStyle = mesh.material.color.getHexString() === "ff5555" ? "#ff5555" : "#00ff00";
      mapCtx.beginPath();
      mapCtx.arc(wordX, wordZ, 3, 0, Math.PI * 2);
      mapCtx.fill();
    }
  });
  
  // Draw compass
  mapCtx.strokeStyle = "#333";
  mapCtx.lineWidth = 2;
  mapCtx.beginPath();
  mapCtx.moveTo(mapCanvas.width - 20, 10);
  mapCtx.lineTo(mapCanvas.width - 10, 20);
  mapCtx.moveTo(mapCanvas.width - 20, 10);
  mapCtx.lineTo(mapCanvas.width - 30, 20);
  mapCtx.stroke();
  
  mapCtx.fillStyle = "#333";
  mapCtx.font = "10px Arial";
  mapCtx.fillText("N", mapCanvas.width - 15, 8);
}
animate();

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Try to load saved game on startup (after all variables are declared)
window.addEventListener('load', () => {
  if (loadGame()) {
    console.log('Previous game loaded successfully!');
  }
});
