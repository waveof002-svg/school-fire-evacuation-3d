import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.0.1/firebase-app.js';
import { getAuth, onAuthStateChanged, signInAnonymously } from 'https://www.gstatic.com/firebasejs/11.0.1/firebase-auth.js';
import { getDatabase, onValue, ref, set } from 'https://www.gstatic.com/firebasejs/11.0.1/firebase-database.js';

const firebaseConfig = {
  apiKey: 'AIzaSyDD6M_zhmhemrZ5m2AdAOejTXhzOXkEp74',
  authDomain: 'school-fire-leaderboard.firebaseapp.com',
  databaseURL: 'https://school-fire-leaderboard-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'school-fire-leaderboard',
  storageBucket: 'school-fire-leaderboard.firebasestorage.app',
  messagingSenderId: '593889934661',
  appId: '1:593889934661:web:96b38956d2d03f2410d22c',
};

const NAME_KEY = 'school-fire-evacuation-student-name';
let auth;
let database;
let userId = null;
let bestScores = [];
let activeName = '';

function cleanName(value) {
  return String(value || '').normalize('NFKC').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 16);
}

function setText(id, message) {
  const element = document.getElementById(id);
  if (element) element.textContent = message;
}

function bestRecordForName(records) {
  const byName = new Map();
  Object.entries(records || {}).forEach(([uid, record]) => {
    if (!record || typeof record !== 'object') return;
    const name = cleanName(record.name);
    const score = Number(record.score);
    const durationMs = Number(record.durationMs);
    if (!name || !Number.isFinite(score) || !Number.isFinite(durationMs)) return;
    const candidate = { uid, name, score, durationMs, createdAt: Number(record.createdAt) || 0 };
    const key = name.toLocaleLowerCase('ko-KR');
    const prior = byName.get(key);
    if (!prior || candidate.score > prior.score || (candidate.score === prior.score && candidate.durationMs < prior.durationMs)) byName.set(key, candidate);
  });
  return [...byName.values()].sort((a, b) => b.score - a.score || a.durationMs - b.durationMs || a.createdAt - b.createdAt);
}

function formatDuration(ms) {
  const seconds = ms / 1000;
  return String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(Math.floor(seconds % 60)).padStart(2, '0') + '.' + Math.floor((seconds * 10) % 10);
}

function renderLeaderboard(raw) {
  bestScores = bestRecordForName(raw);
  const list = document.getElementById('leaderboard-list');
  if (list) {
    list.replaceChildren();
    if (!bestScores.length) {
      const empty = document.createElement('li');
      empty.className = 'leaderboard-empty';
      empty.textContent = '아직 기록이 없습니다. 첫 번째 기록을 만들어 보세요!';
      list.appendChild(empty);
    } else {
      bestScores.slice(0, 10).forEach((entry, index) => {
        const row = document.createElement('li'); row.className = 'leaderboard-row';
        const rank = document.createElement('span'); rank.className = 'leaderboard-rank'; rank.textContent = String(index + 1);
        const name = document.createElement('span'); name.className = 'leaderboard-name'; name.textContent = entry.name;
        const result = document.createElement('span'); result.className = 'leaderboard-result'; result.textContent = entry.score + '점 · ' + formatDuration(entry.durationMs);
        row.append(rank, name, result); list.appendChild(row);
      });
    }
  }
  const normalized = cleanName(activeName).toLocaleLowerCase('ko-KR');
  const rankIndex = bestScores.findIndex((entry) => entry.name.toLocaleLowerCase('ko-KR') === normalized);
  setText('result-rank', rankIndex >= 0 ? '현재 순위: ' + (rankIndex + 1) + '위' : '완주 기록을 저장하면 순위가 표시됩니다.');
}

export function initializeLeaderboard() {
  const nameInput = document.getElementById('student-name');
  if (nameInput) {
    nameInput.value = localStorage.getItem(NAME_KEY) || '';
    activeName = cleanName(nameInput.value);
    nameInput.addEventListener('input', () => { activeName = cleanName(nameInput.value); localStorage.setItem(NAME_KEY, activeName); setText('student-name-error', ''); renderCachedRank(); });
  }
  try {
    const app = initializeApp(firebaseConfig); auth = getAuth(app); database = getDatabase(app);
    setText('leaderboard-status', '온라인 연결 중…');
    onAuthStateChanged(auth, (user) => {
      if (!user) { signInAnonymously(auth).catch((error) => { console.error('Firebase 익명 인증 실패:', error); setText('leaderboard-status', '온라인 연결 실패 · 새로고침해 주세요'); setText('score-submit-status', '온라인 저장을 사용할 수 없습니다.'); }); return; }
      userId = user.uid;
      onValue(ref(database, 'scores'), (snapshot) => { renderLeaderboard(snapshot.val() || {}); setText('leaderboard-status', '실시간 연결됨'); }, (error) => { console.error('리더보드 읽기 실패:', error); setText('leaderboard-status', '순위표를 불러오지 못했습니다'); });
    });
  } catch (error) { console.error('Firebase 초기화 실패:', error); setText('leaderboard-status', '온라인 설정 오류'); }
}

function renderCachedRank() {
  const list = document.getElementById('leaderboard-list');
  if (!list || list.children.length === 0) return;
  const normalized = cleanName(activeName).toLocaleLowerCase('ko-KR');
  const rankIndex = bestScores.findIndex((entry) => entry.name.toLocaleLowerCase('ko-KR') === normalized);
  setText('result-rank', rankIndex >= 0 ? '현재 순위: ' + (rankIndex + 1) + '위' : '완주 기록을 저장하면 순위가 표시됩니다.');
}

export async function saveLeaderboardScore({ score, durationMs, grade, mode }) {
  const name = cleanName(localStorage.getItem(NAME_KEY));
  if (!name) { setText('score-submit-status', '이름 또는 별명을 입력한 뒤 다시 훈련해 주세요.'); return; }
  if (!userId || !database) { setText('score-submit-status', '온라인 연결을 기다리는 중입니다. 기록은 아직 저장되지 않았습니다.'); return; }
  const record = { name, score, durationMs, grade, mode, createdAt: Date.now() };
  const existing = bestScores.find((entry) => entry.uid === userId);
  if (existing && (existing.score > score || (existing.score === score && existing.durationMs <= durationMs))) { setText('score-submit-status', '기존 개인 최고 기록을 유지했습니다.'); return; }
  setText('score-submit-status', '실시간 순위표에 기록 저장 중…');
  try { await set(ref(database, 'scores/' + userId), record); activeName = name; setText('score-submit-status', '온라인 순위표에 기록을 저장했습니다.'); }
  catch (error) { console.error('점수 저장 실패:', error); setText('score-submit-status', '저장하지 못했습니다. 연결 상태를 확인해 주세요.'); }
}
