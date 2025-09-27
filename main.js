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

// Camera
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(0, 1.6, 5);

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

// Try to load saved game on startup
window.addEventListener('load', () => {
  if (loadGame()) {
    console.log('Previous game loaded successfully!');
  }
});

// Orbit fallback (camera free when unlock)
const orbit = new OrbitControls(camera, renderer.domElement);

// ---------------- Player Character ----------------
const player = new THREE.Object3D();
player.position.set(0, 0, 0);
scene.add(player);

let character, mixer, walkAction, idleAction;
const loader = new GLTFLoader();

// Mixamo model với 2 animation (Idle + Walk)
// => export từ Mixamo: “Walking” + “Idle”, merge vào 1 glb hoặc tách clip
loader.load(
  '/models/character.glb', // tự thay bằng đường dẫn model của bạn
  (gltf) => {
    character = gltf.scene;
    character.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
character.scale.set(0.01, 0.01, 0.01);
    player.add(character);

    mixer = new THREE.AnimationMixer(character);
    // giả định file glb có 2 clip: Idle (0) và Walk (1)
    idleAction = mixer.clipAction(gltf.animations[0]);
    walkAction = mixer.clipAction(gltf.animations[1]);
    idleAction.play();
  }
);

// Collider
const playerCollider = new THREE.Mesh(
  new THREE.CapsuleGeometry(0.4, 1.0, 4, 8),
  new THREE.MeshBasicMaterial({ visible: false })
);
playerCollider.position.y = 1.0;
player.add(playerCollider);

// ---------------- Trees / Environment props ----------------
const envLoader = new GLTFLoader();
function addTree(x, z) {
  envLoader.load(
    '',
    (g) => {
      const tree = g.scene;
      tree.position.set(x, 0, z);
      tree.scale.set(2, 2, 2);
      tree.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
      scene.add(tree);
    }
  );
}
for (let i = 0; i < 15; i++) {
  addTree((Math.random() - 0.5) * 60, (Math.random() - 0.5) * 60);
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

// ---------------- HUD ----------------
const wordBox = document.getElementById("wordBox");
let activeWord = null;
let collectedCount = 0;
const collectedEl = document.getElementById("collected");

// ---------------- Scoring System ----------------
let score = 0;
let level = 1;
let wordsPerLevel = 3;
let experience = 0;
let experienceToNextLevel = 30;
const scoreEl = document.getElementById("score");
const levelEl = document.getElementById("level");
const expEl = document.getElementById("experience");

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
const move = { forward:false, back:false, left:false, right:false };
const speed = 5;
window.addEventListener('keydown', e=>{
  const k = e.key.toLowerCase();
  if (k==='w') move.forward = true;
  if (k==='s') move.back = true;
  if (k==='a') move.left = true;
  if (k==='d') move.right = true;
  if (k==='e' && activeWord) speakWord(activeWord);
});
window.addEventListener('keyup', e=>{
  const k = e.key.toLowerCase();
  if (k==='w') move.forward = false;
  if (k==='s') move.back = false;
  if (k==='a') move.left = false;
  if (k==='d') move.right = false;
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

function createCollectionEffect(position) {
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
  createFloatingText(position, "+10");
  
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

// ---------------- Loop ----------------
const clock = new THREE.Clock();
const headOffset = new THREE.Vector3(0,1.6,0);
function animate() {
  requestAnimationFrame(animate);
  const dt = clock.getDelta();

  if (isLocked) {
    orbit.enabled = false;
    const dir = new THREE.Vector3();
    const forward = new THREE.Vector3();
    camera.getWorldDirection(forward);
    forward.y = 0;
    if (move.forward) dir.add(forward);
    if (move.back) dir.add(forward.clone().negate());
    const side = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0,1,0)).normalize();
    if (move.left) dir.add(side.negate());
    if (move.right) dir.add(side);
    if (dir.lengthSq()>0) {
      dir.normalize();
      player.position.addScaledVector(dir, speed*dt);
      player.position.y = 0;
      if (walkAction && !walkAction.isRunning()) {
        idleAction.fadeOut(0.2);
        walkAction.reset().fadeIn(0.2).play();
      }
    } else if (walkAction && walkAction.isRunning()) {
      walkAction.fadeOut(0.2);
      idleAction.reset().fadeIn(0.2).play();
    }
    camera.position.copy(player.position).add(headOffset);
  } else {
    orbit.enabled = true;
  }

  if (mixer) mixer.update(dt);
  checkCollisions();
  updateMiniMap();
  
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
