export function formatTime(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const tenths = Math.floor((seconds * 10) % 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

export class HudManager {
  constructor() {
    this.elFloorBadge = document.getElementById('floor-badge');
    this.elMinimapFloor = document.getElementById('minimap-floor');
    this.elTimer = document.getElementById('timer-value');
    this.elHealthBar = document.getElementById('health-bar');
    this.elHealthVal = document.getElementById('health-value');
    this.elLiveScore = document.getElementById('live-score');

    this.elAlertBanner = document.getElementById('alert-banner');
    this.elAlertText = document.getElementById('alert-text');
    this.elAlertIcon = document.getElementById('alert-icon');
    this.alertTimeout = null;

    this.elInteractPrompt = document.getElementById('interact-prompt');
    this.elInteractText = document.getElementById('interact-text');

    this.elStatusCrouch = document.getElementById('status-crouch');
    this.elStatusMask = document.getElementById('status-mask');
    this.elBtnCrouch = document.getElementById('btn-act-crouch');
    this.elBtnMask = document.getElementById('btn-act-mask');
    this.elTowelOverlay = document.getElementById('handkerchief-overlay');

    this.elSmokeOverlay = document.getElementById('smoke-overlay');
    this.elHeatOverlay = document.getElementById('heat-overlay');
    this.elCrouchVignette = document.getElementById('crouch-vignette');

    this.stepTowel = document.getElementById('step-towel');
    this.stepClassroom = document.getElementById('step-classroom');
    this.stepSmoke = document.getElementById('step-smoke');
    this.stepStairs = document.getElementById('step-stairs');
    this.stepYard = document.getElementById('step-yard');

    this.minimapCanvas = document.getElementById('minimap-canvas');
    this.minimapCtx = this.minimapCanvas.getContext('2d');
  }

  showAlert(message, type = 'danger', duration = 4200) {
    this.elAlertText.textContent = message;
    this.elAlertBanner.className = `alert-banner ${type === 'danger' ? '' : type}`;
    this.elAlertIcon.textContent = type === 'success' ? '✅' : type === 'info' ? 'ℹ️' : '⚠️';
    this.elAlertBanner.classList.remove('hidden');

    if (this.alertTimeout) clearTimeout(this.alertTimeout);
    this.alertTimeout = window.setTimeout(() => {
      this.elAlertBanner.classList.add('hidden');
    }, duration);
  }

  setStepDone(el, done, text) {
    if (done) {
      el.classList.add('done');
      el.innerHTML = `✅ ${text}`;
    } else {
      el.classList.remove('done');
      el.innerHTML = `⬜ ${text}`;
    }
  }

  updateStatusChips(player) {
    if (player.isCrouching) {
      this.elStatusCrouch.classList.add('active-green');
      this.elStatusCrouch.innerHTML = `<span class="chip-icon">🙇</span><span class="chip-label">자세: 낮은 자세 ✓ <small>[C]</small></span>`;
      this.elBtnCrouch.classList.add('active');
      this.elCrouchVignette.style.opacity = '1';
    } else {
      this.elStatusCrouch.classList.remove('active-green');
      this.elStatusCrouch.innerHTML = `<span class="chip-icon">🧍</span><span class="chip-label">자세: 서 있음 <small>[C]</small></span>`;
      this.elBtnCrouch.classList.remove('active');
      this.elCrouchVignette.style.opacity = '0';
    }

    if (player.isMaskActive) {
      this.elStatusMask.classList.add('active-green');
      const label = player.hasWetTowel ? '젖은 손수건 ✓' : '코·입 가림 ✓';
      this.elStatusMask.innerHTML = `<span class="chip-icon">😷</span><span class="chip-label">${label} <small>[M]</small></span>`;
      this.elBtnMask.classList.add('active');
      this.elTowelOverlay.classList.remove('hidden');
    } else {
      this.elStatusMask.classList.remove('active-green');
      this.elStatusMask.innerHTML = `<span class="chip-icon">💨</span><span class="chip-label">코·입: 노출 <small>[M]</small></span>`;
      this.elBtnMask.classList.remove('active');
      this.elTowelOverlay.classList.add('hidden');
    }
  }

  update(player, frameInfo) {
    if (!frameInfo) return;
    const { zone, smokeDensity, heatDanger, nearestInteractable } = frameInfo;

    this.elFloorBadge.textContent = zone.floor;
    this.elMinimapFloor.textContent = zone.minimapFloor;
    this.elTimer.textContent = formatTime(player.stats.elapsed);

    const hp = Math.round(player.health);
    this.elHealthVal.textContent = `${hp}%`;
    this.elHealthBar.style.width = `${hp}%`;
    if (hp > 60) {
      this.elHealthBar.style.background = 'linear-gradient(90deg, #22c55e, #4ade80)';
    } else if (hp > 30) {
      this.elHealthBar.style.background = 'linear-gradient(90deg, #eab308, #facc15)';
    } else {
      this.elHealthBar.style.background = 'linear-gradient(90deg, #ef4444, #f87171)';
    }

    this.elLiveScore.textContent = Math.round(player.score);

    // Overlays
    this.elSmokeOverlay.style.opacity = String(Math.min(0.88, smokeDensity * 0.9));
    this.elHeatOverlay.style.opacity = String(Math.min(0.85, heatDanger * 0.9));

    // Interaction Prompt
    if (nearestInteractable) {
      this.elInteractText.textContent = nearestInteractable.label;
      this.elInteractPrompt.classList.remove('hidden');
    } else {
      this.elInteractPrompt.classList.add('hidden');
    }

    // Checklist
    this.setStepDone(this.stepTowel, player.isMaskActive || player.stats.pickedWetTowel, '손수건으로 코·입 가리기 <small>(M 또는 E)</small>');
    this.setStepDone(this.stepClassroom, player.stats.enteredHallway, '교실 문 열고 복도로 대피');
    this.setStepDone(this.stepSmoke, player.stats.passedSmokeSafely, '연기 구간 낮은 자세 통과 <small>(C 키)</small>');
    this.setStepDone(this.stepStairs, player.stats.reachedStairs, '비상계단으로 1층 내려가기');
    this.setStepDone(this.stepYard, player.stats.reachedYard, '운동장 대피 집결지 도착');

    this.drawMinimap(player, zone);
  }

  drawMinimap(player, zone) {
    const ctx = this.minimapCtx;
    const w = this.minimapCanvas.width;
    const h = this.minimapCanvas.height;
    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = '#0b1220';
    ctx.fillRect(0, 0, w, h);

    const isUpper = player.pos.y >= 2.2;
    // Map X (-26 .. +19) -> canvas X (8 .. 172)
    // Map Z: if upper floor (-12 .. +4), if lower/yard (-4 .. +34)
    const mapX = (x) => ((x + 26) / 45) * (w - 16) + 8;

    if (isUpper) {
      const mapZ = (z) => ((z + 11) / 15) * (h - 16) + 8;

      // Classroom 2-3
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 1.5;
      ctx.fillRect(mapX(0), mapZ(-10), mapX(10) - mapX(0), mapZ(-2) - mapZ(-10));
      ctx.strokeRect(mapX(0), mapZ(-10), mapX(10) - mapX(0), mapZ(-2) - mapZ(-10));

      // 2F Hallway
      ctx.fillStyle = '#334155';
      ctx.fillRect(mapX(-16.5), mapZ(-2), mapX(18) - mapX(-16.5), mapZ(2) - mapZ(-2));

      // Stairwell
      ctx.fillStyle = '#15803d';
      ctx.fillRect(mapX(-24.5), mapZ(-2.2), mapX(-16.5) - mapX(-24.5), mapZ(2.2) - mapZ(-2.2));

      // Fire hazard east
      ctx.fillStyle = 'rgba(239, 68, 68, 0.7)';
      ctx.fillRect(mapX(11.5), mapZ(-2), mapX(18) - mapX(11.5), mapZ(2) - mapZ(-2));

      // Elevator warning dot
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(mapX(-3.2), mapZ(-2.3), 8, 4);

      // Labels
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '10px sans-serif';
      ctx.fillText('2-3반', mapX(3.5), mapZ(-6));
      ctx.fillStyle = '#86efac';
      ctx.fillText('계단', mapX(-23.2), mapZ(0.4));
      ctx.fillStyle = '#fca5a5';
      ctx.fillText('화재', mapX(12.5), mapZ(0.4));

      this.drawPlayerMarker(ctx, mapX(player.pos.x), mapZ(player.pos.z), player.yaw);
    } else {
      // 1F + Schoolyard view
      const mapZ = (z) => ((z + 4) / 36) * (h - 12) + 6;

      // Schoolyard grass
      ctx.fillStyle = '#14532d';
      ctx.fillRect(4, mapZ(2), w - 8, mapZ(31) - mapZ(2));

      // Building footprint
      ctx.fillStyle = '#334155';
      ctx.fillRect(mapX(-24.5), mapZ(-2.2), mapX(18) - mapX(-24.5), mapZ(2.2) - mapZ(-2.2));

      // Stairwell
      ctx.fillStyle = '#1e3a8a';
      ctx.fillRect(mapX(-24.5), mapZ(-2.2), mapX(-16.5) - mapX(-24.5), mapZ(2.2) - mapZ(-2.2));

      // Main Exit
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(mapX(-4.5), mapZ(1.6), mapX(-0.5) - mapX(-4.5), 4);

      // Assembly Target Circle
      const ax = mapX(4);
      const az = mapZ(25);
      ctx.beginPath();
      ctx.arc(ax, az, 8, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(34, 197, 94, 0.4)';
      ctx.fill();
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#bbf7d0';
      ctx.font = '9px sans-serif';
      ctx.fillText('집결지', ax - 14, az - 11);

      this.drawPlayerMarker(ctx, mapX(player.pos.x), mapZ(player.pos.z), player.yaw);
    }
  }

  drawPlayerMarker(ctx, px, py, yaw) {
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-yaw);
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(4.5, 5);
    ctx.lineTo(0, 2.5);
    ctx.lineTo(-4.5, 5);
    ctx.closePath();
    ctx.fillStyle = '#38bdf8';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  }

  showResult(player, success, failReason = '') {
    const screen = document.getElementById('result-screen');
    const gradeEl = document.getElementById('result-grade');
    const titleEl = document.getElementById('result-title');
    const subEl = document.getElementById('result-subtitle');
    const scoreEl = document.getElementById('res-score');
    const timeEl = document.getElementById('res-time');
    const healthEl = document.getElementById('res-health');
    const evalList = document.getElementById('eval-list');

    const finalScore = success ? Math.round(player.score) : Math.min(40, Math.round(player.score * 0.4));
    let grade = 'C';
    let gradeClass = 'grade-c';
    if (success) {
      if (finalScore >= 90) { grade = 'S'; gradeClass = ''; }
      else if (finalScore >= 75) { grade = 'A'; gradeClass = 'grade-a'; }
      else if (finalScore >= 55) { grade = 'B'; gradeClass = 'grade-b'; }
    }

    gradeEl.textContent = grade;
    gradeEl.className = `grade-badge ${gradeClass}`;
    titleEl.textContent = success ? '안전하게 대피 완료!' : '대피 훈련 실패';
    subEl.textContent = success
      ? '운동장 2학년 3반 대피 집결지에 무사히 도착했습니다.'
      : failReason;

    scoreEl.textContent = `${finalScore}점`;
    timeEl.textContent = formatTime(player.stats.elapsed);
    healthEl.textContent = `${Math.round(player.health)}%`;

    const items = [
      {
        label: '연기 구간 낮은 자세 유지 (C 키)',
        status: player.stats.smokeStandingSec < 1.5 ? 'pass' : player.stats.smokeStandingSec < 4 ? 'warn' : 'fail',
        badge: player.stats.smokeStandingSec < 1.5 ? '우수' : `${player.stats.smokeStandingSec.toFixed(1)}초 서서 이동`,
      },
      {
        label: '손수건으로 코·입 가리기 (M / 젖은 손수건)',
        status: player.stats.pickedWetTowel ? 'pass' : player.stats.smokeUnmaskedSec < 1.5 ? 'pass' : 'warn',
        badge: player.stats.pickedWetTowel ? '젖은 손수건 착용 (+보너스)' : player.stats.smokeUnmaskedSec < 1.5 ? '착용 완료' : '미착용 구간 발생',
      },
      {
        label: '엘리베이터 탑승 금지 준수',
        status: !player.stats.usedElevatorTrap ? 'pass' : 'fail',
        badge: !player.stats.usedElevatorTrap ? '준수함 (비상계단 이용)' : '엘리베이터 호출 시도 (-20점)',
      },
      {
        label: '비상계단 질서 보행 (뛰지 않기)',
        status: !player.stats.ranOnStairs ? 'pass' : 'warn',
        badge: !player.stats.ranOnStairs ? '안전 보행' : '계단에서 뜀 (-10점)',
      },
      {
        label: '화재 발신기 확인 / 화재 지점 회피',
        status: player.stats.heatPenaltyCount === 0 ? 'pass' : 'warn',
        badge: `${player.stats.activatedAlarm ? '발신기 작동(+5) · ' : ''}${player.stats.heatPenaltyCount === 0 ? '화염 회피 성공' : '화염 근접 주의'}`,
      },
    ];

    evalList.innerHTML = items.map((item) => `
      <li class="${item.status}">
        <span>${item.label}</span>
        <strong>${item.badge}</strong>
      </li>
    `).join('');

    screen.classList.remove('hidden');
  }
}
