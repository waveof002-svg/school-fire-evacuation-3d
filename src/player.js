import * as THREE from 'three';

export class PlayerController {
  constructor(camera, domElement, world, effects, sound, callbacks) {
    this.camera = camera;
    this.domElement = domElement;
    this.world = world;
    this.effects = effects;
    this.sound = sound;
    this.callbacks = callbacks;

    this.keys = new Set();
    this.isDragging = false;
    this.lastMouse = { x: 0, y: 0 };
    this.active = false;
    this.mode = 'practice';

    this.reset();
    this.bindEvents();
  }

  reset(mode = 'practice') {
    this.mode = mode;
    // Spawn in Classroom 2-3 (between desks, facing front door & chalkboard awareness)
    this.pos = new THREE.Vector3(5.6, 4.0, -6.2);
    this.yaw = Math.PI * 0.78; // Facing South-West toward classroom front door & wet towel station
    this.pitch = -0.05;

    this.isCrouching = false;
    this.isMaskActive = false;
    this.hasWetTowel = false;
    this.eyeHeight = 1.65;
    this.health = 100;
    this.score = 100;

    // Safety evaluation stats
    this.stats = {
      elapsed: 0,
      pickedWetTowel: false,
      activatedAlarm: false,
      enteredHallway: false,
      passedSmokeSafely: false,
      reachedStairs: false,
      reachedYard: false,
      usedElevatorTrap: false,
      ranOnStairs: false,
      smokeStandingSec: 0,
      smokeUnmaskedSec: 0,
      heatPenaltyCount: 0,
      stairRunWarnCooldown: 0,
      heatWarnCooldown: 0,
      smokeWarnCooldown: 0,
    };

    this.syncCamera();
  }

  bindEvents() {
    window.addEventListener('keydown', (e) => {
      if (!this.active) return;
      const code = e.code;
      this.keys.add(code);

      if (code === 'KeyC' || code === 'KeyX') {
        this.toggleCrouch();
      } else if (code === 'KeyM' || code === 'KeyQ') {
        this.toggleMask();
      } else if (code === 'KeyE') {
        this.tryInteract();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    // Pointer lock on canvas click
    this.domElement.addEventListener('click', () => {
      if (!this.active) return;
      if (document.pointerLockElement !== this.domElement) {
        this.domElement.requestPointerLock?.();
      }
    });

    document.addEventListener('mousemove', (e) => {
      if (!this.active) return;
      if (document.pointerLockElement === this.domElement) {
        this.yaw -= e.movementX * 0.0022;
        this.pitch = THREE.MathUtils.clamp(
          this.pitch - e.movementY * 0.0022,
          -Math.PI * 0.45,
          Math.PI * 0.45
        );
      } else if (this.isDragging) {
        const dx = e.clientX - this.lastMouse.x;
        const dy = e.clientY - this.lastMouse.y;
        this.lastMouse = { x: e.clientX, y: e.clientY };
        this.yaw -= dx * 0.004;
        this.pitch = THREE.MathUtils.clamp(
          this.pitch - dy * 0.004,
          -Math.PI * 0.45,
          Math.PI * 0.45
        );
      }
    });

    this.domElement.addEventListener('mousedown', (e) => {
      if (!this.active) return;
      this.isDragging = true;
      this.lastMouse = { x: e.clientX, y: e.clientY };
    });

    window.addEventListener('mouseup', () => {
      this.isDragging = false;
    });
  }

  toggleCrouch() {
    this.isCrouching = !this.isCrouching;
    this.callbacks.onStatusChange?.();
  }

  toggleMask() {
    this.isMaskActive = !this.isMaskActive;
    this.callbacks.onStatusChange?.();
  }

  getNearestInteractable() {
    const eyePos = new THREE.Vector3(this.pos.x, this.pos.y + this.eyeHeight, this.pos.z);
    let best = null;
    let bestDist = Infinity;
    for (const item of this.world.interactables) {
      if (!item.active) continue;
      // Floor filter so 2F objects don't trigger from 1F
      if (Math.abs(item.position.y - (this.pos.y + 1.1)) > 2.2) continue;
      const d = eyePos.distanceTo(item.position);
      if (d <= item.radius && d < bestDist) {
        best = item;
        bestDist = d;
      }
    }
    return best;
  }

  tryInteract() {
    const item = this.getNearestInteractable();
    if (!item) return;

    item.onInteract({
      onDoorOpened: (id, label) => {
        this.sound.playDoorOpen();
        if (id === 'door_back') {
          this.callbacks.showAlert('🔥 뒷문 근처는 화재 지점과 가깝습니다! 앞문을 통해 서쪽 비상계단으로 가세요!', 'danger');
        } else if (id === 'door_front') {
          this.callbacks.showAlert('🚪 교실 문을 열었습니다! 자세를 낮추고 왼쪽(서쪽) 비상계단으로 이동하세요.', 'info');
        } else if (id === 'fire_door_2f') {
          this.callbacks.showAlert('🚪 방화문을 통과했습니다! 계단에서는 뛰지 말고 질서 있게 내려가세요.', 'success');
        } else if (id.startsWith('main_door')) {
          this.callbacks.showAlert('🌞 건물 밖으로 탈출했습니다! 운동장 녹색 대피 집결지로 이동하세요!', 'success');
        }
      },
      onDoorClosed: (id, label) => {
        this.sound.playDoorOpen();
        this.callbacks.showAlert(`🚪 ${label}을(를) 닫았습니다. (방화문 닫기는 연기 확산을 막아줍니다)`, 'info');
      },
      onPickupWetTowel: () => {
        this.hasWetTowel = true;
        this.isMaskActive = true;
        this.stats.pickedWetTowel = true;
        item.active = false;
        this.score = Math.min(100, this.score + 5);
        this.sound.playSuccess();
        this.callbacks.showAlert('🧻 젖은 손수건을 챙겨 코와 입을 가렸습니다! (+안전 보너스)', 'success');
        this.callbacks.onStatusChange?.();
      },
      onActivateFireAlarm: () => {
        if (!this.stats.activatedAlarm) {
          this.stats.activatedAlarm = true;
          item.active = false;
          this.score = Math.min(100, this.score + 5);
          this.sound.playSuccess();
          this.callbacks.showAlert('🔔 화재 발신기를 확인·작동했습니다! 주변에 화재를 알렸습니다. (+안전 보너스)', 'success');
        }
      },
      onElevatorTrap: () => {
        this.sound.playWarning();
        if (!this.stats.usedElevatorTrap) {
          this.stats.usedElevatorTrap = true;
          this.score = Math.max(0, this.score - 20);
        }
        this.callbacks.showAlert('🚫 위험! 화재 시 엘리베이터는 정전·질식 위험이 있어 절대 타면 안 됩니다! (-20점)', 'danger');
      },
    });
  }

  collidesAt(nx, ny, nz) {
    const r = 0.34;
    const playerMinY = ny + 0.18;
    const playerMaxY = ny + (this.isCrouching ? 1.05 : 1.72);

    for (const c of this.world.colliders) {
      if (!c.enabled) continue;
      if (
        nx + r > c.minX &&
        nx - r < c.maxX &&
        nz + r > c.minZ &&
        nz - r < c.maxZ &&
        playerMaxY > c.minY &&
        playerMinY < c.maxY
      ) {
        return true;
      }
    }
    return false;
  }

  syncCamera() {
    this.camera.position.set(this.pos.x, this.pos.y + this.eyeHeight, this.pos.z);
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;
  }

  update(dt) {
    if (!this.active) return;

    this.stats.elapsed += dt;
    this.stats.stairRunWarnCooldown = Math.max(0, this.stats.stairRunWarnCooldown - dt);
    this.stats.heatWarnCooldown = Math.max(0, this.stats.heatWarnCooldown - dt);
    this.stats.smokeWarnCooldown = Math.max(0, this.stats.smokeWarnCooldown - dt);

    // Smooth crouch camera height transition
    const targetEye = this.isCrouching ? 0.92 : 1.65;
    this.eyeHeight += (targetEye - this.eyeHeight) * Math.min(1, dt * 12);

    // Movement input
    let forward = 0;
    let strafe = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) forward += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) forward -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) strafe += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) strafe -= 1;

    const isMoving = forward !== 0 || strafe !== 0;
    const isSprinting = (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) && !this.isCrouching && isMoving;

    let speed = 3.6;
    if (this.isCrouching) speed = 2.45;
    else if (isSprinting) speed = 5.4;

    if (isMoving) {
      const len = Math.hypot(forward, strafe);
      forward /= len;
      strafe /= len;

      const sinY = Math.sin(this.yaw);
      const cosY = Math.cos(this.yaw);

      // Camera forward is (-sinY, -cosY), right is (cosY, -sinY)
      const moveX = (-sinY * forward + cosY * strafe) * speed * dt;
      const moveZ = (-cosY * forward - sinY * strafe) * speed * dt;

      // Resolve X and Z separately for smooth wall sliding
      const nextX = this.pos.x + moveX;
      if (!this.collidesAt(nextX, this.pos.y, this.pos.z)) {
        this.pos.x = nextX;
      }

      const nextZ = this.pos.z + moveZ;
      if (!this.collidesAt(this.pos.x, this.pos.y, nextZ)) {
        this.pos.z = nextZ;
      }

      // Update floor / stair elevation smoothly
      const targetFloorY = this.world.getFloorHeight(this.pos.x, this.pos.z, this.pos.y);
      this.pos.y += (targetFloorY - this.pos.y) * Math.min(1, dt * 16);
    }

    const zone = this.world.getZoneInfo(this.pos);

    // Checklist progress updates
    if (!this.stats.enteredHallway && (zone.code === 'hallway2f' || this.pos.z > -1.9)) {
      this.stats.enteredHallway = true;
    }
    if (!this.stats.reachedStairs && (zone.code === 'stairs' || zone.code === 'hallway1f')) {
      this.stats.reachedStairs = true;
      if (this.stats.smokeStandingSec < 1.5) {
        this.stats.passedSmokeSafely = true;
      }
    }

    // Running on stairs safety check
    if (zone.code === 'stairs' && isSprinting) {
      if (this.stats.stairRunWarnCooldown <= 0) {
        this.stats.stairRunWarnCooldown = 3.0;
        if (!this.stats.ranOnStairs) {
          this.stats.ranOnStairs = true;
          this.score = Math.max(0, this.score - 10);
        } else {
          this.score = Math.max(0, this.score - 3);
        }
        this.sound.playWarning();
        this.callbacks.showAlert('⚠️ 계단에서 뛰면 넘어져 큰 부상을 입을 수 있습니다! 천천히 내려가세요.', 'danger');
      }
    }

    // Smoke & Heat Exposure Check
    const eyePos = new THREE.Vector3(this.pos.x, this.pos.y + this.eyeHeight, this.pos.z);
    const { smokeDensity, heatDanger } = this.effects.getExposure(eyePos, this.mode);

    if (smokeDensity > 0.28) {
      if (!this.isCrouching) {
        this.stats.smokeStandingSec += dt;
        if (this.stats.smokeWarnCooldown <= 0) {
          this.stats.smokeWarnCooldown = 2.6;
          this.sound.playCough();
          this.callbacks.showAlert('💨 연기가 자욱합니다! [C] 키를 눌러 낮은 자세로 이동하세요!', 'danger');
        }
      }
      if (!this.isMaskActive) {
        this.stats.smokeUnmaskedSec += dt;
      }

      // Compute health drain based on posture & mask protection
      let drainRate = smokeDensity * (this.mode === 'realistic' ? 16 : 11);
      if (this.isCrouching) drainRate *= 0.2;
      if (this.isMaskActive) drainRate *= this.hasWetTowel ? 0.3 : 0.55;

      this.health = Math.max(0, this.health - drainRate * dt);
      if (!this.isCrouching || !this.isMaskActive) {
        this.score = Math.max(0, this.score - drainRate * 0.45 * dt);
      }
    } else {
      // Fresh air slight recovery
      this.health = Math.min(100, this.health + 1.5 * dt);
    }

    if (heatDanger > 0.1) {
      this.health = Math.max(0, this.health - heatDanger * 22 * dt);
      if (this.stats.heatWarnCooldown <= 0) {
        this.stats.heatWarnCooldown = 2.2;
        this.stats.heatPenaltyCount++;
        this.score = Math.max(0, this.score - 8);
        this.sound.playWarning();
        this.callbacks.showAlert('🔥 동쪽 복도 화염이 너무 뜨겁습니다! 반대편 서쪽 비상계단으로 대피하세요!', 'danger');
      }
    }

    // Check failure (collapsed from smoke)
    if (this.health <= 0.1) {
      this.callbacks.onFail('연기 흡입으로 호흡이 곤란해졌습니다. 낮은 자세(C)와 손수건(M)을 꼭 활용하세요!');
      return;
    }

    // Check Victory: Reached Assembly Point in Schoolyard
    const distToAssembly = Math.hypot(
      this.pos.x - this.world.assemblyPos.x,
      this.pos.z - this.world.assemblyPos.z
    );
    if (distToAssembly <= 3.6 && this.pos.y < 0.5) {
      this.stats.reachedYard = true;
      this.callbacks.onComplete();
      return;
    }

    this.syncCamera();
    return {
      zone,
      smokeDensity,
      heatDanger,
      nearestInteractable: this.getNearestInteractable(),
    };
  }
}
