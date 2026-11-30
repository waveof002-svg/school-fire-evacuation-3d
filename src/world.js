import * as THREE from 'three';
import {
  createWoodFloorTexture,
  createTileFloorTexture,
  createGrassTexture,
  createTrackTexture,
  createBrickTexture,
  createChalkboardTexture,
  createSignTexture,
} from './textures.js';

/**
 * Builds the 3D school building, stairwell, schoolyard, colliders,
 * interactive objects, and evacuating NPCs.
 */
export function buildSchoolWorld(scene, mode = 'practice') {
  const colliders = []; // { minX, minY, minZ, maxX, maxY, maxZ, enabled }
  const interactables = []; // { id, type, label, position, radius, active, onInteract, mesh }
  const npcs = [];
  const guideArrows = new THREE.Group();
  scene.add(guideArrows);

  // Shared materials
  const matWood = new THREE.MeshStandardMaterial({ map: createWoodFloorTexture(), roughness: 0.75 });
  const matTile = new THREE.MeshStandardMaterial({ map: createTileFloorTexture(14, 2), roughness: 0.55 });
  const matLobbyTile = new THREE.MeshStandardMaterial({ map: createTileFloorTexture(10, 2), roughness: 0.5 });
  const matWall = new THREE.MeshStandardMaterial({ color: 0xeae6df, roughness: 0.85 });
  const matHallLower = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.7 });
  const matCeiling = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.9 });
  const matBrick = new THREE.MeshStandardMaterial({ map: createBrickTexture(), roughness: 0.85 });
  const matGlass = new THREE.MeshStandardMaterial({
    color: 0x93c5fd,
    transparent: true,
    opacity: 0.35,
    roughness: 0.15,
    metalness: 0.1,
  });
  const matDoorWood = new THREE.MeshStandardMaterial({ color: 0x9a6338, roughness: 0.65 });
  const matFireDoor = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.45, metalness: 0.35 });
  const matMetal = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.35, metalness: 0.7 });
  const matStair = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.7 });
  const matGrass = new THREE.MeshStandardMaterial({ map: createGrassTexture(), roughness: 0.95 });
  const matTrack = new THREE.MeshStandardMaterial({ map: createTrackTexture(), roughness: 0.85 });
  const matPavement = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.9 });

  function addCollider(minX, minY, minZ, maxX, maxY, maxZ, enabled = true) {
    const col = { minX, minY, minZ, maxX, maxY, maxZ, enabled };
    colliders.push(col);
    return col;
  }

  function addBox(w, h, d, x, y, z, material, collide = true, castShadow = false) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    mesh.castShadow = castShadow;
    scene.add(mesh);
    if (collide) {
      addCollider(x - w / 2, y - h / 2, z - d / 2, x + w / 2, y + h / 2, z + d / 2);
    }
    return mesh;
  }

  /**
   * Adds a wall parallel to X or Z with an optional doorway opening.
   */
  function addWallZ(x1, x2, z, yBase, height, thickness, material, collide = true) {
    const len = x2 - x1;
    if (len <= 0.01) return;
    addBox(len, height, thickness, (x1 + x2) / 2, yBase + height / 2, z, material, collide);
  }

  function addWallX(x, z1, z2, yBase, height, thickness, material, collide = true) {
    const len = z2 - z1;
    if (len <= 0.01) return;
    addBox(thickness, height, len, x, yBase + height / 2, (z1 + z2) / 2, material, collide);
  }

  function addSign(text, opts, w, h, x, y, z, rotY = 0, emissive = false) {
    const tex = createSignTexture(text, opts);
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      emissive: emissive ? new THREE.Color(opts.bg || '#15803d') : new THREE.Color(0x000000),
      emissiveMap: emissive ? tex : null,
      emissiveIntensity: emissive ? 0.85 : 0,
      roughness: 0.4,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotY;
    scene.add(mesh);
    return mesh;
  }

  function addDoor({
    id,
    label,
    hingeX,
    hingeZ,
    yBase,
    width,
    height,
    thickness = 0.08,
    axis = 'X', // 'X' means door spans along X when closed; 'Z' means along Z
    openAngle = Math.PI * 0.48,
    material = matDoorWood,
  }) {
    const pivot = new THREE.Group();
    pivot.position.set(hingeX, yBase, hingeZ);

    const doorGeo = axis === 'X'
      ? new THREE.BoxGeometry(width, height, thickness)
      : new THREE.BoxGeometry(thickness, height, width);
    const doorMesh = new THREE.Mesh(doorGeo, material);
    doorMesh.position.set(
      axis === 'X' ? width / 2 : 0,
      height / 2,
      axis === 'Z' ? width / 2 : 0
    );
    doorMesh.castShadow = true;
    doorMesh.receiveShadow = true;

    // Door handle
    const handleMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.8, roughness: 0.25 });
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.14), handleMat);
    if (axis === 'X') {
      handle.position.set(width - 0.18, 1.05, 0);
    } else {
      handle.position.set(0, 1.05, width - 0.18);
    }
    pivot.add(doorMesh);
    pivot.add(handle);
    scene.add(pivot);

    const col = axis === 'X'
      ? addCollider(hingeX, yBase, hingeZ - 0.12, hingeX + width, yBase + height, hingeZ + 0.12, true)
      : addCollider(hingeX - 0.12, yBase, hingeZ, hingeX + 0.12, yBase + height, hingeZ + width, true);

    const centerPos = new THREE.Vector3(
      hingeX + (axis === 'X' ? width / 2 : 0),
      yBase + 1.1,
      hingeZ + (axis === 'Z' ? width / 2 : 0)
    );

    const doorState = {
      id,
      isOpen: false,
      targetRot: 0,
      pivot,
      collider: col,
    };

    const item = {
      id,
      type: 'door',
      label: `${label} 열기`,
      position: centerPos,
      radius: 2.8,
      active: true,
      doorState,
      onInteract: (ctx) => {
        if (!doorState.isOpen) {
          doorState.isOpen = true;
          doorState.targetRot = openAngle;
          col.enabled = false;
          item.label = `${label} 닫기`;
          ctx.onDoorOpened(id, label);
        } else {
          doorState.isOpen = false;
          doorState.targetRot = 0;
          col.enabled = true;
          item.label = `${label} 열기`;
          ctx.onDoorClosed(id, label);
        }
      },
    };
    interactables.push(item);
    return doorState;
  }

  // =========================================================
  // 1. 2F FLOOR, CEILING & CLASSROOM 2-3 (y = 4.0 .. 8.0)
  // =========================================================
  // 2F Classroom floor (x: 0..10, z: -10..-2)
  addBox(10, 0.2, 8, 5, 3.9, -6, matWood, false);
  // 2F Hallway floor (x: -16.5..18, z: -2..2)
  addBox(34.5, 0.2, 4, 0.75, 3.9, 0, matTile, false);
  // 2F Ceiling over classroom & hallway
  addBox(10, 0.2, 8, 5, 8.1, -6, matCeiling, false);
  addBox(42.5, 0.2, 4.4, -3.25, 8.1, 0, matCeiling, false);

  // Classroom 2-3 West wall (x = 0) & East wall (x = 10)
  addWallX(0, -10, -2, 4.0, 4.0, 0.2, matWall);
  addWallX(10, -10, -2, 4.0, 4.0, 0.2, matWall);

  // Classroom 2-3 North exterior wall with windows (z = -10)
  addWallZ(0, 10, -10, 4.0, 1.0, 0.25, matBrick);
  addWallZ(0, 10, -10, 6.8, 1.2, 0.25, matBrick);
  addWallZ(0, 10, -10, 5.0, 1.8, 0.08, matGlass);

  // Classroom 2-3 South wall (z = -2) with Front Door (1.4..2.9) and Back Door (7.6..9.1)
  addWallZ(0.0, 1.4, -2, 4.0, 4.0, 0.2, matWall);
  addWallZ(1.4, 2.9, -2, 6.3, 1.7, 0.2, matWall); // Front door lintel
  addWallZ(2.9, 7.6, -2, 4.0, 4.0, 0.2, matWall);
  addWallZ(7.6, 9.1, -2, 6.3, 1.7, 0.2, matWall); // Back door lintel
  addWallZ(9.1, 10.0, -2, 4.0, 4.0, 0.2, matWall);

  // Classroom Doors
  const doorFront = addDoor({
    id: 'door_front',
    label: '교실 앞문',
    hingeX: 1.4,
    hingeZ: -2.0,
    yBase: 4.0,
    width: 1.5,
    height: 2.3,
    axis: 'X',
    openAngle: -Math.PI * 0.48,
  });

  const doorBack = addDoor({
    id: 'door_back',
    label: '교실 뒷문 (화재 방면 주의)',
    hingeX: 7.6,
    hingeZ: -2.0,
    yBase: 4.0,
    width: 1.5,
    height: 2.3,
    axis: 'X',
    openAngle: -Math.PI * 0.48,
  });

  // Classroom Chalkboard on East wall (x = 9.88)
  const boardMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(4.6, 1.9),
    new THREE.MeshStandardMaterial({ map: createChalkboardTexture(), roughness: 0.7 })
  );
  boardMesh.position.set(9.88, 5.65, -6.0);
  boardMesh.rotation.y = -Math.PI / 2;
  scene.add(boardMesh);

  // Teacher's desk
  addBox(0.9, 0.78, 1.6, 8.6, 4.39, -6.0, matDoorWood, true, true);

  // Student Desks & Chairs (3 rows x 3 cols, wide aisles)
  const deskMat = new THREE.MeshStandardMaterial({ color: 0xd6a874, roughness: 0.65 });
  const legMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.5 });
  for (let col = 0; col < 3; col++) {
    for (let row = 0; row < 3; row++) {
      const dx = 2.6 + col * 1.9;
      const dz = -8.0 + row * 2.0;
      // Desk collision box
      addCollider(dx - 0.37, 4.0, dz - 0.5, dx + 0.37, 4.74, dz + 0.5, true);
      // Tabletop
      addBox(0.74, 0.06, 1.0, dx, 4.71, dz, deskMat, false, true);
      // Four desk legs
      addBox(0.05, 0.68, 0.05, dx - 0.32, 4.34, dz - 0.44, legMat, false, false);
      addBox(0.05, 0.68, 0.05, dx + 0.32, 4.34, dz - 0.44, legMat, false, false);
      addBox(0.05, 0.68, 0.05, dx - 0.32, 4.34, dz + 0.44, legMat, false, false);
      addBox(0.05, 0.68, 0.05, dx + 0.32, 4.34, dz + 0.44, legMat, false, false);
      // Chair seat & backrest
      addBox(0.4, 0.05, 0.42, dx - 0.55, 4.42, dz, deskMat, false, false);
      addBox(0.05, 0.38, 0.42, dx - 0.72, 4.62, dz, deskMat, false, false);
      addBox(0.05, 0.42, 0.38, dx - 0.55, 4.21, dz, legMat, false, false);
    }
  }

  // Wet Towel / Handkerchief Box near Classroom Front Door (x = 0.85, z = -3.1)
  addBox(0.7, 0.75, 0.7, 0.85, 4.375, -3.1, matHallLower, true);
  const towelStack = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.16, 0.34),
    new THREE.MeshStandardMaterial({ color: 0xe0f2fe, emissive: 0x0284c7, emissiveIntensity: 0.35 })
  );
  towelStack.position.set(0.85, 4.83, -3.1);
  scene.add(towelStack);
  addSign('젖은 손수건함', { bg: '#0284c7', border: '#bae6fd', fontSize: 38 }, 0.8, 0.25, 0.85, 5.18, -3.1, Math.PI / 2);

  interactables.push({
    id: 'wet_towel',
    type: 'towel',
    label: '젖은 손수건 챙겨서 코·입 가리기',
    position: new THREE.Vector3(0.85, 4.9, -3.1),
    radius: 2.4,
    active: true,
    onInteract: (ctx) => {
      towelStack.visible = false;
      ctx.onPickupWetTowel();
    },
  });

  // Classroom Signs
  addSign('2학년 3반', { bg: '#1e3a8a', border: '#93c5fd', fontSize: 48 }, 0.9, 0.32, 2.15, 6.55, -1.88, 0);
  addSign('비상구 EXIT ◀', { bg: '#15803d', border: '#bbf7d0', fontSize: 42 }, 1.0, 0.36, 2.15, 6.55, -2.12, Math.PI, true);

  // =========================================================
  // 2. 2F HALLWAY (x = -16.5 .. +18, z = -2 .. +2, y = 4.0)
  // =========================================================
  // North wall of 2F hallway outside classroom 2-3
  addWallZ(-16.5, 0.0, -2.0, 4.0, 4.0, 0.2, matWall);
  addWallZ(10.0, 18.0, -2.0, 4.0, 4.0, 0.2, matWall);
  // East end wall (x = 18)
  addWallX(18.0, -2.0, 2.0, 4.0, 4.0, 0.25, matWall);

  // South exterior window wall of 2F hallway (z = +2.0)
  addWallZ(-16.5, 18.0, 2.0, 4.0, 1.0, 0.25, matBrick);
  addWallZ(-16.5, 18.0, 2.0, 6.8, 1.2, 0.25, matBrick);
  addWallZ(-16.5, 18.0, 2.0, 5.0, 1.8, 0.08, matGlass);

  // Fire Alarm Box & Fire Extinguisher on North wall near 2-3 Front Door (x = -0.3, z = -1.86)
  const alarmBox = addBox(0.35, 0.45, 0.12, -0.35, 5.35, -1.85,
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 }), false);
  const alarmBtn = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.06, 0.06, 16),
    new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xeab308, emissiveIntensity: 0.7 })
  );
  alarmBtn.rotation.x = Math.PI / 2;
  alarmBtn.position.set(-0.35, 5.35, -1.78);
  scene.add(alarmBtn);
  addSign('화재 발신기', { bg: '#b91c1c', border: '#fecaca', fontSize: 42 }, 0.65, 0.22, -0.35, 5.75, -1.88, 0);

  interactables.push({
    id: 'fire_alarm',
    type: 'alarm',
    label: '화재 발신기(비상벨) 확인·작동',
    position: new THREE.Vector3(-0.35, 5.35, -1.8),
    radius: 2.3,
    active: true,
    onInteract: (ctx) => {
      ctx.onActivateFireAlarm();
    },
  });

  // Fire Extinguisher cylinder next to alarm
  const extBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.11, 0.55, 16),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 })
  );
  extBody.position.set(0.35, 4.28, -1.72);
  scene.add(extBody);
  addSign('소화기', { bg: '#dc2626', border: '#ffffff', fontSize: 40 }, 0.42, 0.18, 0.35, 4.85, -1.88, 0);

  // Elevator Trap (x = -3.4 to -1.6, z = -1.88)
  addBox(1.8, 2.35, 0.12, -2.5, 5.175, -1.86, matMetal, true);
  addBox(0.05, 2.35, 0.15, -2.5, 5.175, -1.82,
    new THREE.MeshStandardMaterial({ color: 0x1e293b }), false);
  addSign('엘리베이터 (EV)', { bg: '#991b1b', border: '#fca5a5', fontSize: 36, subtext: '⚠️ 화재 시 절대 탑승 금지' },
    1.7, 0.55, -2.5, 6.72, -1.87, 0);

  interactables.push({
    id: 'elevator_trap',
    type: 'elevator',
    label: '엘리베이터 호출 버튼 누르기',
    position: new THREE.Vector3(-1.45, 5.15, -1.8),
    radius: 2.2,
    active: true,
    onInteract: (ctx) => {
      ctx.onElevatorTrap();
    },
  });

  // Hallway Ceiling Exit Signs pointing WEST (-X) toward Stairwell
  addSign('◀ 비상구 EXIT (계단)', { bg: '#15803d', border: '#86efac', fontSize: 38 }, 1.6, 0.48, 2.0, 7.25, 0, Math.PI / 2, true);
  addSign('◀ 비상구 EXIT (계단)', { bg: '#15803d', border: '#86efac', fontSize: 38 }, 1.6, 0.48, -6.5, 7.25, 0, Math.PI / 2, true);
  addSign('◀ 비상계단 1층 방향', { bg: '#15803d', border: '#86efac', fontSize: 38 }, 1.6, 0.48, -12.2, 7.25, 0, Math.PI / 2, true);

  // East Fire Hazard Barrier (x = +11.6) so player cannot walk into the active fire core
  addBox(0.4, 4.0, 4.0, 11.8, 6.0, 0,
    new THREE.MeshStandardMaterial({ color: 0x334155, transparent: true, opacity: 0.0 }), true);

  // 2F Fire Door Partition at x = -14.0 (z = -2..0 is Door, z = 0..+2 is Wall)
  addWallX(-14.0, 0.0, 2.0, 4.0, 4.0, 0.2, matWall);
  addWallX(-14.0, -2.0, 0.0, 6.4, 1.6, 0.2, matWall); // Lintel
  const fireDoor2F = addDoor({
    id: 'fire_door_2f',
    label: '방화문 (비상계단 입구)',
    hingeX: -14.0,
    hingeZ: -2.0,
    yBase: 4.0,
    width: 2.0,
    height: 2.4,
    axis: 'Z',
    openAngle: Math.PI * 0.48,
    material: matFireDoor,
  });
  addSign('방화문 (밀고 계단으로)', { bg: '#0f766e', border: '#99f6e4', fontSize: 34 }, 1.4, 0.38, -13.85, 6.8, -1.0, Math.PI / 2, true);

  // =========================================================
  // 3. STAIRWELL (x = -24.5 .. -16.5, z = -2.2 .. +2.2, y = 0..8)
  // =========================================================
  // Outer Stairwell Enclosure Walls
  addWallX(-24.5, -2.2, 2.2, 0.0, 8.2, 0.25, matBrick); // West exterior wall
  // Stairwell North & South walls
  addWallZ(-24.5, -16.5, -2.2, 0.0, 8.2, 0.25, matBrick);
  addWallZ(-24.5, -16.5, 2.2, 0.0, 8.2, 0.25, matBrick);
  // Stairwell Ceiling
  addBox(8.2, 0.25, 4.6, -20.5, 8.1, 0, matCeiling, false);

  // 2F Safety Guardrail blocking Flight 2 hole at x = -16.5, z = 0..2.1
  addWallX(-16.5, -0.05, 2.1, 4.0, 1.15, 0.16, matMetal, true);
  // Center divider handrail between Flight 1 (z < 0) and Flight 2 (z > 0)
  addWallZ(-21.5, -16.5, 0.0, 0.0, 5.2, 0.2, matHallLower, true);

  // Mid-Landing at y = 2.0 (x = -24.5 .. -21.5, z = -2.2 .. +2.2)
  addBox(3.0, 0.25, 4.4, -23.0, 1.875, 0, matStair, false);

  // Visual steps for Flight 1 (x: -16.5 -> -21.5, y: 4.0 -> 2.0, z: -2.1..-0.1)
  const stepsCount = 10;
  for (let i = 0; i < stepsCount; i++) {
    const t = (i + 0.5) / stepsCount;
    const sx = -16.5 - t * 5.0;
    const sy = 4.0 - t * 2.0;
    addBox(5.0 / stepsCount + 0.04, 0.22, 1.95, sx, sy - 0.11, -1.1, matStair, false);
  }

  // Visual steps for Flight 2 (x: -21.5 -> -16.5, y: 2.0 -> 0.0, z: +0.1..+2.1)
  for (let i = 0; i < stepsCount; i++) {
    const t = (i + 0.5) / stepsCount;
    const sx = -21.5 + t * 5.0;
    const sy = 2.0 - t * 2.0;
    addBox(5.0 / stepsCount + 0.04, 0.22, 1.95, sx, sy - 0.11, 1.1, matStair, false);
  }

  // Stairwell Signs
  addSign('▼ 아래층 (1층 방향)', { bg: '#15803d', border: '#bbf7d0', fontSize: 38 }, 1.6, 0.45, -24.3, 3.8, -1.1, Math.PI / 2, true);
  addSign('▶ 1층 현관 출구', { bg: '#15803d', border: '#bbf7d0', fontSize: 38 }, 1.6, 0.45, -24.3, 3.8, 1.1, Math.PI / 2, true);

  // =========================================================
  // 4. 1F LOBBY & MAIN EXIT (x = -16.5 .. +10.0, z = -2.0 .. +2.0, y = 0..4)
  // =========================================================
  addBox(26.5, 0.2, 4.0, -3.25, -0.1, 0, matLobbyTile, false);
  // North wall of 1F hallway (x = -16.5 .. +10.0, z = -2.0)
  addWallZ(-16.5, 10.0, -2.0, 0.0, 4.0, 0.2, matWall);
  // East end wall of 1F hallway (x = +10.0)
  addWallX(10.0, -2.0, 2.0, 0.0, 4.0, 0.2, matWall);
  // 1F Under-stair blocking wall behind Flight 2 / Flight 1 at x = -16.5, z = -2.0..0.0
  addWallX(-16.5, -2.0, 0.05, 0.0, 4.0, 0.2, matWall);

  // 1F South Exterior Wall (z = +2.0) with Main Entrance Opening (x = -4.5 .. -0.5)
  addWallZ(-16.5, -4.5, 2.0, 0.0, 1.0, 0.25, matBrick);
  addWallZ(-16.5, -4.5, 2.0, 2.8, 1.2, 0.25, matBrick);
  addWallZ(-16.5, -4.5, 2.0, 1.0, 1.8, 0.08, matGlass);

  addWallZ(-4.5, -0.5, 2.0, 2.6, 1.4, 0.25, matBrick); // Main Entrance Lintel

  addWallZ(-0.5, 18.0, 2.0, 0.0, 1.0, 0.25, matBrick);
  addWallZ(-0.5, 18.0, 2.0, 2.8, 1.2, 0.25, matBrick);
  addWallZ(-0.5, 18.0, 2.0, 1.0, 1.8, 0.08, matGlass);
  addWallX(18.0, -2.0, 2.0, 0.0, 4.0, 0.25, matBrick);

  // Main School Exit Double Doors (x = -4.5 .. -0.5, z = +2.0)
  const mainDoorLeft = addDoor({
    id: 'main_door_left',
    label: '1층 중앙 현관문',
    hingeX: -4.5,
    hingeZ: 2.0,
    yBase: 0.0,
    width: 2.0,
    height: 2.6,
    axis: 'X',
    openAngle: Math.PI * 0.48,
    material: matGlass,
  });
  const mainDoorRight = addDoor({
    id: 'main_door_right',
    label: '1층 중앙 현관문(우)',
    hingeX: -0.5,
    hingeZ: 2.0,
    yBase: 0.0,
    width: 2.0,
    height: 2.6,
    axis: 'X',
    openAngle: -Math.PI * 0.48,
    material: matGlass,
  });
  // Fix right door pivot offset so it swings from x = -0.5 leftward to -2.5
  mainDoorRight.pivot.children[0].position.x = -1.0;
  mainDoorRight.pivot.children[1].position.x = -1.82;
  // Adjust right door collider bounds accurately (-2.5 .. -0.5)
  mainDoorRight.collider.minX = -2.5;
  mainDoorRight.collider.maxX = -0.5;
  // Also link main doors so opening either opens both!
  const leftItem = interactables.find((i) => i.id === 'main_door_left');
  const rightItem = interactables.find((i) => i.id === 'main_door_right');
  rightItem.position.x = -1.5;
  const origLeftInteract = leftItem.onInteract;
  const origRightInteract = rightItem.onInteract;
  leftItem.onInteract = (ctx) => {
    origLeftInteract(ctx);
    if (!mainDoorRight.isOpen) origRightInteract(ctx);
  };
  rightItem.onInteract = (ctx) => {
    origRightInteract(ctx);
    if (!mainDoorLeft.isOpen) origLeftInteract(ctx);
  };

  addSign('비상구 EXIT ▼ 운동장으로', { bg: '#15803d', border: '#bbf7d0', fontSize: 38 }, 2.4, 0.52, -2.5, 3.25, 1.85, Math.PI, true);
  addSign('▶ 중앙 현관 출구', { bg: '#15803d', border: '#bbf7d0', fontSize: 40 }, 1.8, 0.48, -11.5, 3.2, 0, Math.PI / 2, true);

  // Exterior Entrance Canopy & School Name Banner
  addBox(6.0, 0.25, 2.6, -2.5, 3.3, 3.3, matMetal, false);
  addSign('한빛학교 · 중앙 현관', { bg: '#1e3a8a', border: '#93c5fd', fontSize: 42 }, 4.6, 0.75, -2.5, 4.35, 2.15, 0);

  // =========================================================
  // 5. SCHOOLYARD & ASSEMBLY POINT (z = +2 .. +52)
  // =========================================================
  // Ground grass
  addBox(90, 0.2, 65, 0, -0.1, 30, matGrass, false);
  // Concrete apron outside building
  addBox(50, 0.04, 8, -2, 0.02, 6, matPavement, false);
  // Running track oval block
  addBox(42, 0.03, 32, 2, 0.015, 27, matTrack, false);
  // Inner turf soccer field
  addBox(32, 0.04, 22, 2, 0.025, 27, matGrass, false);

  // Assembly Zone Target at (x = 4, z = 25)
  const assemblyPos = new THREE.Vector3(4, 0, 25);
  const ringGeo = new THREE.RingGeometry(2.8, 3.5, 40);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x22c55e,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.88,
  });
  const assemblyRing = new THREE.Mesh(ringGeo, ringMat);
  assemblyRing.rotation.x = -Math.PI / 2;
  assemblyRing.position.set(assemblyPos.x, 0.07, assemblyPos.z);
  scene.add(assemblyRing);

  const innerDisc = new THREE.Mesh(
    new THREE.CircleGeometry(2.8, 40),
    new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.2, side: THREE.DoubleSide })
  );
  innerDisc.rotation.x = -Math.PI / 2;
  innerDisc.position.set(assemblyPos.x, 0.06, assemblyPos.z);
  scene.add(innerDisc);

  // Assembly Signpost
  addBox(0.14, 2.8, 0.14, assemblyPos.x + 2.6, 1.4, assemblyPos.z - 2.0, matMetal, true);
  addSign('2학년 3반 대피 집결지', { bg: '#15803d', border: '#fef08a', fontSize: 38, subtext: 'SAFE ASSEMBLY ZONE' },
    2.6, 0.85, assemblyPos.x + 2.6, 2.65, assemblyPos.z - 1.9, Math.PI, true);
  addSign('2학년 3반 대피 집결지', { bg: '#15803d', border: '#fef08a', fontSize: 38, subtext: 'SAFE ASSEMBLY ZONE' },
    2.6, 0.85, assemblyPos.x + 2.6, 2.65, assemblyPos.z - 2.1, 0, true);

  // Schoolyard Fence Boundaries (keep player inside yard)
  addWallZ(-40, 40, 48, 0, 2.2, 0.4, matMetal, true);
  addWallX(-38, 2, 48, 0, 2.2, 0.4, matMetal, true);
  addWallX(38, 2, 48, 0, 2.2, 0.4, matMetal, true);
  addWallZ(-38, -16.5, 2.0, 0, 2.2, 0.4, matMetal, true);
  addWallZ(18.0, 38, 2.0, 0, 2.2, 0.4, matMetal, true);

  // Soccer Goalposts & Trees for realism
  function addTree(tx, tz) {
    addBox(0.45, 2.4, 0.45, tx, 1.2, tz, matDoorWood, true);
    const crown = new THREE.Mesh(
      new THREE.SphereGeometry(1.8, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0x2e7d32, roughness: 0.9 })
    );
    crown.position.set(tx, 3.4, tz);
    crown.castShadow = true;
    scene.add(crown);
  }
  [-28, -20, 24, 31].forEach((tx) => addTree(tx, 10));
  [-28, -18, 26, 33].forEach((tx) => addTree(tx, 42));

  // =========================================================
  // 6. GUIDE ARROWS (for Practice Mode)
  // =========================================================
  const guidePoints = [
    [2.15, 4.15, -2.7, Math.PI],          // Classroom -> Front Door
    [-6.0, 4.15, 0.0, Math.PI / 2],       // Hallway -> West
    [-13.0, 4.15, -0.8, Math.PI / 2],     // Through Fire Door
    [-19.0, 3.1, -1.1, Math.PI / 2],      // Down Flight 1
    [-22.6, 2.15, 0.5, 0],                // Mid-landing turn
    [-18.8, 1.0, 1.1, -Math.PI / 2],      // Down Flight 2
    [-10.0, 0.15, 0.5, -Math.PI / 2],     // 1F Lobby -> East toward Main Exit
    [-2.5, 0.15, 3.5, 0],                 // Out Main Exit
    [1.0, 0.15, 13.0, 0],                 // Toward Assembly Zone
  ];

  const arrowMat = new THREE.MeshBasicMaterial({
    color: 0x4ade80,
    transparent: true,
    opacity: 0.85,
  });
  guidePoints.forEach(([gx, gy, gz, rotY]) => {
    const group = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.65), arrowMat);
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.45, 3), arrowMat);
    head.rotation.x = Math.PI / 2;
    head.position.z = 0.5;
    group.add(shaft, head);
    group.position.set(gx, gy, gz);
    group.rotation.y = rotY;
    guideArrows.add(group);
  });
  guideArrows.visible = mode === 'practice';

  // =========================================================
  // 7. STYLIZED NPC CLASSMATES & TEACHER
  // =========================================================
  function createStudentMesh(shirtColor = 0x3b82f6, crouched = false) {
    const g = new THREE.Group();
    const bodyH = crouched ? 0.65 : 0.9;
    const torso = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, bodyH, 0.26),
      new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.7 })
    );
    torso.position.y = crouched ? 0.65 : 0.95;
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.6 })
    );
    head.position.y = crouched ? 1.12 : 1.58;
    const legs = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, crouched ? 0.35 : 0.52, 0.22),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 })
    );
    legs.position.y = crouched ? 0.18 : 0.26;
    g.add(legs, torso, head);
    return g;
  }

  // Waiting teacher + students at assembly point
  const teacher = createStudentMesh(0x0f766e, false);
  teacher.position.set(assemblyPos.x + 1.2, 0, assemblyPos.z + 0.8);
  scene.add(teacher);

  [
    [assemblyPos.x - 1.2, assemblyPos.z + 1.1, 0x3b82f6],
    [assemblyPos.x - 0.3, assemblyPos.z + 1.6, 0xf59e0b],
    [assemblyPos.x + 0.8, assemblyPos.z - 1.2, 0xec4899],
  ].forEach(([nx, nz, col]) => {
    const s = createStudentMesh(col, false);
    s.position.set(nx, 0, nz);
    scene.add(s);
  });

  // Moving evacuating NPCs along the path so the drill feels alive
  const evacWaypoints = [
    new THREE.Vector3(-4.0, 4.0, -0.3),
    new THREE.Vector3(-15.0, 4.0, -1.0),
    new THREE.Vector3(-22.5, 2.0, -1.0),
    new THREE.Vector3(-22.5, 2.0, 1.1),
    new THREE.Vector3(-16.0, 0.0, 1.1),
    new THREE.Vector3(-2.5, 0.0, 1.2),
    new THREE.Vector3(-2.5, 0.0, 6.0),
    new THREE.Vector3(3.2, 0.0, 23.8),
  ];

  [0, 1, 2].forEach((idx) => {
    const npcMesh = createStudentMesh([0x2563eb, 0x16a34a, 0xea580c][idx], true);
    const startWp = idx;
    npcMesh.position.copy(evacWaypoints[startWp]);
    scene.add(npcMesh);
    npcs.push({
      mesh: npcMesh,
      wpIndex: startWp + 1,
      speed: 2.3 + idx * 0.25,
      done: false,
    });
  });

  /**
   * Floor / stair ramp elevation solver for smooth traversal.
   */
  function getFloorHeight(x, z, currentY) {
    // 1. Inside Schoolyard (z >= 2.0) or 1F Lobby
    if (z >= 2.15) return 0.0;

    // 2. Stairwell zone (x <= -16.5)
    if (x <= -16.5) {
      // Mid-landing
      if (x <= -21.5) return 2.0;

      // Flight 1 (North side: z <= 0.0, x from -16.5 down to -21.5)
      if (z < 0.0) {
        const t = THREE.MathUtils.clamp((-16.5 - x) / 5.0, 0, 1);
        return 4.0 - t * 2.0;
      }

      // Flight 2 (South side: z >= 0.0, x from -21.5 down to -16.5)
      const t = THREE.MathUtils.clamp((x - (-21.5)) / 5.0, 0, 1);
      return 2.0 - t * 2.0;
    }

    // 3. Main building: choose 2F (4.0) or 1F (0.0) based on player's current elevation
    if (currentY >= 2.2) return 4.0;
    return 0.0;
  }

  /**
   * Determines human-readable location zone for HUD & minimap.
   */
  function getZoneInfo(pos) {
    if (pos.z >= 2.2) {
      return { floor: '운동장', minimapFloor: 'YARD', code: 'yard' };
    }
    if (pos.y >= 3.3 && pos.x >= 0 && pos.z <= -2.0) {
      return { floor: '2층 2-3반 교실', minimapFloor: '2F', code: 'classroom' };
    }
    if (pos.x <= -16.2 && pos.y > 0.15 && pos.y < 3.95) {
      return { floor: '비상계단 (2F→1F)', minimapFloor: 'STAIR', code: 'stairs' };
    }
    if (pos.y >= 2.5) {
      return { floor: '2층 복도', minimapFloor: '2F', code: 'hallway2f' };
    }
    return { floor: '1층 현관·복도', minimapFloor: '1F', code: 'hallway1f' };
  }

  function updateWorld(dt, elapsed) {
    // Animate doors smoothly
    [doorFront, doorBack, fireDoor2F, mainDoorLeft, mainDoorRight].forEach((d) => {
      d.pivot.rotation.y += (d.targetRot - d.pivot.rotation.y) * Math.min(1, dt * 10);
    });

    // Pulse assembly zone ring
    const pulse = 1 + Math.sin(elapsed * 3.5) * 0.06;
    assemblyRing.scale.set(pulse, pulse, 1);

    // Move evacuating NPCs calmly toward assembly point
    npcs.forEach((npc) => {
      if (npc.done) return;
      const target = evacWaypoints[npc.wpIndex];
      const dx = target.x - npc.mesh.position.x;
      const dz = target.z - npc.mesh.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.35) {
        npc.wpIndex++;
        if (npc.wpIndex >= evacWaypoints.length) {
          npc.done = true;
          return;
        }
      } else {
        const step = Math.min(dist, npc.speed * dt);
        npc.mesh.position.x += (dx / dist) * step;
        npc.mesh.position.z += (dz / dist) * step;
        npc.mesh.position.y = THREE.MathUtils.lerp(npc.mesh.position.y, target.y, dt * 4);
        npc.mesh.rotation.y = Math.atan2(dx, dz);
      }
    });
  }

  return {
    colliders,
    interactables,
    assemblyPos,
    guideArrows,
    getFloorHeight,
    getZoneInfo,
    updateWorld,
    resetInteractiveState: () => {
      [doorFront, doorBack, fireDoor2F, mainDoorLeft, mainDoorRight].forEach((d) => {
        d.isOpen = false;
        d.targetRot = 0;
        d.pivot.rotation.y = 0;
        d.collider.enabled = true;
      });
      towelStack.visible = true;
      interactables.forEach((item) => {
        item.active = true;
      });
      npcs.forEach((npc, idx) => {
        npc.done = false;
        npc.wpIndex = idx + 1;
        npc.mesh.position.copy(evacWaypoints[idx]);
      });
    },
  };
}
