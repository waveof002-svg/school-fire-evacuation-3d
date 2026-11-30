import * as THREE from 'three';
import { SoundEngine } from './audio.js';
import { buildSchoolWorld } from './world.js';
import { createHazardEffects } from './effects.js';
import { PlayerController } from './player.js';
import { HudManager } from './hud.js';
import { initializeLeaderboard, saveLeaderboardScore } from './leaderboard.js';

const container = document.getElementById('canvas-container');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb);
scene.fog = new THREE.FogExp2(0x94a3b8, 0.008);

const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.1, 160);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
container.appendChild(renderer.domElement);

// Lighting
const hemiLight = new THREE.HemisphereLight(0xf8fafc, 0x475569, 0.85);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfffbeb, 1.35);
sunLight.position.set(18, 32, 26);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(1024, 1024);
sunLight.shadow.camera.near = 2;
sunLight.shadow.camera.far = 90;
sunLight.shadow.camera.left = -35;
sunLight.shadow.camera.right = 35;
sunLight.shadow.camera.top = 35;
sunLight.shadow.camera.bottom = -35;
scene.add(sunLight);

// Interior ceiling fill lights for clear visibility
[
  [5, 7.6, -6, 0xfff7ed, 8, 16],      // Classroom 2-3
  [2, 7.6, 0, 0xf8fafc, 6, 15],       // 2F Hallway East
  [-8, 7.6, 0, 0xf8fafc, 6, 15],      // 2F Hallway West
  [-22.5, 5.2, 0, 0xf0fdf4, 6, 12],   // Stairwell
  [-6, 3.6, 0, 0xf8fafc, 7, 16],      // 1F Lobby
].forEach(([lx, ly, lz, color, intensity, dist]) => {
  const pt = new THREE.PointLight(color, intensity, dist, 1.4);
  pt.position.set(lx, ly, lz);
  scene.add(pt);
});

const sound = new SoundEngine();
const hud = new HudManager();

let selectedMode = 'practice';
let gameState = 'MENU'; // MENU | PLAYING | PAUSED | RESULT
let world = buildSchoolWorld(scene, selectedMode);
let effects = createHazardEffects(scene, selectedMode);

const player = new PlayerController(camera, renderer.domElement, world, effects, sound, {
  showAlert: (msg, type) => hud.showAlert(msg, type),
  onStatusChange: () => hud.updateStatusChips(player),
  onComplete: () => finishDrill(true),
  onFail: (reason) => finishDrill(false, reason),
});

// UI Elements
const startScreen = document.getElementById('start-screen');
const hudEl = document.getElementById('hud');
const pauseScreen = document.getElementById('pause-screen');
const resultScreen = document.getElementById('result-screen');
const btnMute = document.getElementById('btn-mute');
const btnGuide = document.getElementById('btn-guide');

initializeLeaderboard();

function startDrill() {
  const nameInput = document.getElementById('student-name');
  const studentName = (nameInput?.value || '').trim().slice(0, 16);
  if (!studentName) { document.getElementById('student-name-error').textContent = '이름 또는 별명을 입력해 주세요.'; nameInput?.focus(); return; }
  localStorage.setItem('school-fire-evacuation-student-name', studentName);
  document.getElementById('student-name-error').textContent = '';
  startScreen.classList.add('hidden');
  pauseScreen.classList.add('hidden');
  resultScreen.classList.add('hidden');
  hudEl.classList.remove('hidden');

  world.resetInteractiveState();
  effects.setMode(selectedMode);
  world.guideArrows.visible = selectedMode === 'practice';
  btnGuide.classList.toggle('off', !world.guideArrows.visible);

  player.reset(selectedMode);
  player.active = true;
  gameState = 'PLAYING';

  hud.updateStatusChips(player);
  hud.showAlert('🚨 화재 경보 발령! 손수건(M)과 낮은 자세(C)를 활용해 운동장으로 대피하세요!', 'danger', 5500);

  sound.ensureContext();
  sound.startAlarm();
}

function pauseDrill() {
  if (gameState !== 'PLAYING') return;
  gameState = 'PAUSED';
  player.active = false;
  document.exitPointerLock?.();
  pauseScreen.classList.remove('hidden');
}

function resumeDrill() {
  if (gameState !== 'PAUSED') return;
  pauseScreen.classList.add('hidden');
  player.active = true;
  gameState = 'PLAYING';
}

function finishDrill(success, reason = '') {
  gameState = 'RESULT';
  player.active = false;
  document.exitPointerLock?.();

  if (success) {
    sound.playFinishFanfare();
  } else {
    sound.stopAlarm();
    sound.playWarning();
  }

  hudEl.classList.add('hidden');
  hud.showResult(player, success, reason);
  const finalScore = success ? Math.round(player.score) : Math.min(40, Math.round(player.score * 0.4));
  const grade = finalScore >= 90 ? 'S' : finalScore >= 75 ? 'A' : finalScore >= 55 ? 'B' : 'C';
  document.getElementById('result-rank').textContent = '완주 기록을 확인하는 중…';
  if (success) saveLeaderboardScore({ score: finalScore, durationMs: Math.round(player.stats.elapsed * 1000), grade, mode: selectedMode });
  else document.getElementById('score-submit-status').textContent = '완주한 기록만 순위표에 저장됩니다.';
}

function returnToMenu() {
  gameState = 'MENU';
  player.active = false;
  sound.stopAlarm();
  document.exitPointerLock?.();
  hudEl.classList.add('hidden');
  pauseScreen.classList.add('hidden');
  resultScreen.classList.add('hidden');
  startScreen.classList.remove('hidden');
}

// Mode selection buttons
document.querySelectorAll('.mode-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.mode-btn').forEach((b) => b.classList.remove('selected'));
    btn.classList.add('selected');
    selectedMode = btn.dataset.mode;
  });
});

document.getElementById('btn-start').addEventListener('click', startDrill);
document.getElementById('btn-resume').addEventListener('click', resumeDrill);
document.getElementById('btn-restart-pause').addEventListener('click', startDrill);
document.getElementById('btn-menu-pause').addEventListener('click', returnToMenu);
document.getElementById('btn-retry').addEventListener('click', startDrill);
document.getElementById('btn-to-menu').addEventListener('click', returnToMenu);
document.getElementById('btn-pause').addEventListener('click', pauseDrill);

btnMute.addEventListener('click', () => {
  const nextMuted = !sound.muted;
  sound.setMuted(nextMuted);
  if (!nextMuted && gameState === 'PLAYING') {
    sound.startAlarm();
  }
  btnMute.textContent = nextMuted ? '🔇 음소거' : '🔊 경보음';
  btnMute.classList.toggle('off', nextMuted);
});

btnGuide.addEventListener('click', () => {
  world.guideArrows.visible = !world.guideArrows.visible;
  btnGuide.classList.toggle('off', !world.guideArrows.visible);
});

// Quick action buttons & clickable prompt
document.getElementById('btn-act-crouch').addEventListener('click', () => player.toggleCrouch());
document.getElementById('btn-act-mask').addEventListener('click', () => player.toggleMask());
document.getElementById('btn-act-interact').addEventListener('click', () => player.tryInteract());
document.getElementById('interact-prompt').addEventListener('click', () => player.tryInteract());

// Keyboard shortcuts for Pause / Guide
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyP') {
    if (gameState === 'PLAYING') pauseDrill();
    else if (gameState === 'PAUSED') resumeDrill();
  } else if (e.code === 'KeyH' && gameState === 'PLAYING') {
    world.guideArrows.visible = !world.guideArrows.visible;
    btnGuide.classList.toggle('off', !world.guideArrows.visible);
  }
});

// Handle window resize
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Main Render Loop
const clock = new THREE.Clock();
let totalElapsed = 0;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  totalElapsed += dt;

  effects.update(totalElapsed);

  if (gameState === 'PLAYING') {
    world.updateWorld(dt, totalElapsed);
    const frameInfo = player.update(dt);
    hud.update(player, frameInfo);
  } else if (gameState === 'MENU') {
    // Gentle preview camera orbit outside the school building when in menu
    camera.position.set(Math.sin(totalElapsed * 0.18) * 10 - 2, 7.5, 22);
    camera.lookAt(-2, 3.0, 2);
  }

  renderer.render(scene, camera);
}

animate();
