import * as THREE from 'three';

function createSoftParticleTexture(innerColor, outerColor) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.45, innerColor);
  grad.addColorStop(1, outerColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Manages 3D flames, ceiling smoke layers, and emergency strobe lights.
 */
export function createHazardEffects(scene, mode = 'practice') {
  const smokeTex = createSoftParticleTexture('rgba(55, 65, 81, 0.72)', 'rgba(31, 41, 55, 0)');
  const flameTex = createSoftParticleTexture('rgba(255, 220, 90, 0.95)', 'rgba(239, 68, 68, 0)');

  // 1. East Hallway Fire Core (x = 12.6 .. 15.5, y = 4.0, z = -1.0 .. +1.0)
  const flameSprites = [];
  const flameBasePositions = [
    [12.6, 4.7, -0.6],
    [13.2, 4.9, 0.4],
    [13.8, 5.0, -0.2],
    [14.5, 4.8, 0.7],
    [14.9, 5.1, -0.8],
    [15.4, 4.7, 0.1],
  ];

  flameBasePositions.forEach(([fx, fy, fz], idx) => {
    const mat = new THREE.SpriteMaterial({
      map: flameTex,
      color: idx % 2 === 0 ? 0xff7a18 : 0xffb703,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(fx, fy, fz);
    sprite.scale.set(2.2, 2.8, 1);
    scene.add(sprite);
    flameSprites.push({ sprite, baseY: fy, phase: idx * 1.1 });
  });

  // Glowing Fire Point Light
  const fireLight = new THREE.PointLight(0xff5a1f, 16, 18, 1.4);
  fireLight.position.set(13.0, 5.6, 0);
  scene.add(fireLight);

  // Emergency Flashing Strobe Lights along 2F Hallway
  const strobeLight = new THREE.PointLight(0xef4444, 0, 14, 1.5);
  strobeLight.position.set(-4.5, 7.5, 0);
  scene.add(strobeLight);

  const strobeFixture = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xef4444 })
  );
  strobeFixture.position.set(-4.5, 7.82, 0);
  scene.add(strobeFixture);

  // 2. Ceiling Smoke Layer Sprites (2F Hallway: x = -12.5 .. +12.5, y = 5.35 .. 7.6)
  const smokeParticles = [];
  const count = 95;
  for (let i = 0; i < count; i++) {
    const mat = new THREE.SpriteMaterial({
      map: smokeTex,
      transparent: true,
      opacity: mode === 'realistic' ? 0.65 : 0.44,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(mat);
    const sx = -12.5 + Math.random() * 26.0;
    const sy = 5.45 + Math.random() * 2.1; // Upper layer! Below ~5.25 is much clearer
    const sz = -1.5 + Math.random() * 3.0;
    const size = 2.4 + Math.random() * 1.8;
    sp.position.set(sx, sy, sz);
    sp.scale.set(size, size * 0.72, 1);
    sp.visible = mode === 'realistic' || i < 65;
    scene.add(sp);
    smokeParticles.push({
      sprite: sp,
      baseX: sx,
      baseY: sy,
      speed: 0.4 + Math.random() * 0.6,
      phase: Math.random() * Math.PI * 2,
      index: i,
    });
  }

  function setMode(nextMode) {
    smokeParticles.forEach((p) => {
      p.sprite.visible = nextMode === 'realistic' || p.index < 65;
      p.sprite.material.opacity = nextMode === 'realistic' ? 0.65 : 0.44;
    });
  }

  function update(elapsed) {
    // Flicker flames
    flameSprites.forEach((f) => {
      const flicker = Math.sin(elapsed * 11 + f.phase) * 0.22 + Math.cos(elapsed * 7 + f.phase) * 0.14;
      f.sprite.position.y = f.baseY + flicker * 0.35;
      const s = 2.2 + flicker * 0.55;
      f.sprite.scale.set(s, s * 1.35, 1);
    });
    fireLight.intensity = 14 + Math.sin(elapsed * 14) * 4.5 + Math.cos(elapsed * 9) * 2.5;

    // Pulse emergency strobe
    const strobeOn = Math.sin(elapsed * 6.5) > 0.1;
    strobeLight.intensity = strobeOn ? 7.5 : 0.4;
    strobeFixture.material.color.setHex(strobeOn ? 0xff2222 : 0x550000);

    // Drift smoke slowly westward (-X) and billow gently
    smokeParticles.forEach((p) => {
      p.sprite.position.y = p.baseY + Math.sin(elapsed * p.speed + p.phase) * 0.18;
      p.sprite.position.x = p.baseX - ((elapsed * 0.25 + p.phase) % 2.0);
    });
  }

  /**
   * Evaluates smoke & heat exposure at the player's HEAD position (eyePos).
   * Demonstrates why crouching (eyePos.y < 5.25) avoids upper smoke inhalation!
   */
  function getExposure(eyePos, currentMode) {
    let smokeDensity = 0;
    let heatDanger = 0;

    // 2F Hallway Smoke Zone (x: -13 .. +12, z: -2.1 .. +2.1, y >= 4.0)
    if (eyePos.y >= 4.0 && eyePos.z >= -2.1 && eyePos.z <= 2.1 && eyePos.x >= -13.0 && eyePos.x <= 12.5) {
      // Horizontal intensity increases closer to East fire (x = +12)
      const eastFactor = THREE.MathUtils.clamp((eyePos.x + 13) / 24, 0.25, 1.0);
      const smokeCeilingY = currentMode === 'realistic' ? 5.15 : 5.32;

      if (eyePos.y >= smokeCeilingY) {
        // Head is inside the upper smoke plume!
        const depthInSmoke = THREE.MathUtils.clamp((eyePos.y - smokeCeilingY) / 0.55, 0.2, 1.0);
        smokeDensity = eastFactor * depthInSmoke * (currentMode === 'realistic' ? 1.0 : 0.78);
      } else {
        // Crouching below smoke layer: minimal residual smoke near fire
        smokeDensity = eastFactor * (currentMode === 'realistic' ? 0.14 : 0.05);
      }
    }

    // East Fire Heat Zone (x > 8.8 in 2F hallway or near back door when open)
    if (eyePos.y >= 4.0 && eyePos.x >= 9.0 && eyePos.z >= -2.2 && eyePos.z <= 2.2) {
      heatDanger = THREE.MathUtils.clamp((eyePos.x - 9.0) / 2.6, 0, 1);
    }

    return { smokeDensity, heatDanger };
  }

  return { update, getExposure, setMode };
}
