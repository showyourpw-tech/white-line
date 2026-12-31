import * as THREE from 'three';
import { createSnowParticleMaterial, createCarveTrailMaterial } from './shader.js';

const TRAIL_SEGMENTS = 100;

class SkiRibbonTrail {
  constructor(scene, material, maxSegs = TRAIL_SEGMENTS) {
    this.scene = scene;
    this.maxSegs = maxSegs;
    this.head = 0;
    this.count = 0;

    // 2 vertices per segment (left edge, right edge)
    const vCount = this.maxSegs * 2;
    this.positions = new Float32Array(vCount * 3);
    this.uvs = new Float32Array(vCount * 2);
    this.alphas = new Float32Array(vCount);
    const indices = new Uint16Array((this.maxSegs - 1) * 6);

    for (let i = 0; i < this.maxSegs; i++) {
      const u4 = i * 4;
      const vCoord = i / (this.maxSegs - 1);
      this.uvs[u4] = 0;
      this.uvs[u4 + 1] = vCoord;
      this.uvs[u4 + 2] = 1;
      this.uvs[u4 + 3] = vCoord;
    }

    for (let i = 0; i < this.maxSegs - 1; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      const idx = i * 6;
      indices[idx] = a;
      indices[idx + 1] = b;
      indices[idx + 2] = c;
      indices[idx + 3] = b;
      indices[idx + 4] = d;
      indices[idx + 5] = c;
    }

    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geo.setAttribute('uv', new THREE.BufferAttribute(this.uvs, 2));
    this.geo.setAttribute('aAlpha', new THREE.BufferAttribute(this.alphas, 1));
    this.geo.setIndex(new THREE.BufferAttribute(indices, 1));

    this.mesh = new THREE.Mesh(this.geo, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    this.scene.add(this.mesh);

    this.samples = [];
    for (let i = 0; i < this.maxSegs; i++) {
      this.samples.push({ lx: 0, ly: 0, lz: 0, rx: 0, ry: 0, rz: 0, active: false, age: 0 });
    }
    this.reset();
  }

  reset() {
    this.count = 0;
    for (let i = 0; i < this.maxSegs; i++) {
      const s = this.samples[i];
      s.lx = 0; s.ly = 0; s.lz = 0;
      s.rx = 0; s.ry = 0; s.rz = 0;
      s.active = false;
      s.age = 0;
    }
    this.alphas.fill(0);
    this.geo.attributes.aAlpha.needsUpdate = true;
    this.geo.setDrawRange(0, 0);
  }

  pushSample(cx, cy, cz, rightX, rightY, rightZ, halfWidth, active) {
    // Shift existing samples back (fast fixed array)
    for (let i = this.maxSegs - 1; i > 0; i--) {
      const dst = this.samples[i];
      const src = this.samples[i - 1];
      dst.lx = src.lx;
      dst.ly = src.ly;
      dst.lz = src.lz;
      dst.rx = src.rx;
      dst.ry = src.ry;
      dst.rz = src.rz;
      dst.active = src.active;
      dst.age = src.age + 1;
    }

    const head = this.samples[0];
    const hw = active ? halfWidth : 0;
    head.lx = cx - rightX * hw;
    head.ly = cy - rightY * hw;
    head.lz = cz - rightZ * hw;
    head.rx = cx + rightX * hw;
    head.ry = cy + rightY * hw;
    head.rz = cz + rightZ * hw;
    head.active = active;
    head.age = 0;

    this.count = Math.min(this.maxSegs, this.count + 1);
  }

  upload() {
    const pos = this.positions;
    const al = this.alphas;
    const invMax = 1 / (this.maxSegs - 1);

    for (let i = 0; i < this.count; i++) {
      const s = this.samples[i];
      const i2 = i * 2;
      const p6 = i2 * 3;

      pos[p6] = s.lx;
      pos[p6 + 1] = s.ly;
      pos[p6 + 2] = s.lz;
      pos[p6 + 3] = s.rx;
      pos[p6 + 4] = s.ry;
      pos[p6 + 5] = s.rz;

      const fade = s.active ? Math.max(0, 1 - i * invMax) : 0;
      al[i2] = fade;
      al[i2 + 1] = fade;
    }

    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.aAlpha.needsUpdate = true;
    this.geo.setDrawRange(0, Math.max(0, (this.count - 1) * 6));
  }
}

export class EffectsSystem {
  constructor(scene, terrain, isMobile = false, lowSpec = false) {
    this.scene = scene;
    this.terrain = terrain;
    this.isMobile = Boolean(isMobile);
    this.lowSpec = Boolean(isMobile || lowSpec);
    this._lowSpecForced = false;

    this.powderCount = this.lowSpec ? 360 : 720;
    this.spindriftCount = this.lowSpec ? 220 : 520;
    this._driftScale = this.lowSpec ? 0.35 : 0.60;
    this._sprayScale = this.lowSpec ? 0.45 : 0.68;
    this._trailInterval = this.lowSpec ? 0.032 : 0.025;
    this._powderDirty = false;

    this.trailMat = createCarveTrailMaterial();
    const trailSegs = this.lowSpec ? 76 : 100;
    this.leftTrail = new SkiRibbonTrail(scene, this.trailMat, trailSegs);
    this.rightTrail = new SkiRibbonTrail(scene, this.trailMat, trailSegs);
    this._trailAccum = 0;
    this._wasGrounded = false;

    this._initPowderSystem();
    this._initSpindrift();
  }

  setLowSpec(enabled) {
    if (!enabled || this._lowSpecForced) return;
    this._lowSpecForced = true;
    this.lowSpec = true;
    this._driftScale *= 0.5;
    this._sprayScale *= 0.72;
    this._trailInterval = 0.038;
    this._driftCount = Math.max(40, Math.round(this._driftCount * 0.5));
    this.driftGeo.setDrawRange(0, this._driftCount);
  }

  _initPowderSystem() {
    this.powderMat = createSnowParticleMaterial();
    this.powderGeo = new THREE.BufferGeometry();
    this.pPos = new Float32Array(this.powderCount * 3);
    this.pVel = new Float32Array(this.powderCount * 3);
    this.pLife = new Float32Array(this.powderCount);
    this.pMaxLife = new Float32Array(this.powderCount);
    this.pSize = new Float32Array(this.powderCount);
    this.pAlpha = new Float32Array(this.powderCount);
    this.pIce = new Float32Array(this.powderCount);
    this.pCursor = 0;

    this.powderGeo.setAttribute('position', new THREE.BufferAttribute(this.pPos, 3));
    this.powderGeo.setAttribute('aSize', new THREE.BufferAttribute(this.pSize, 1));
    this.powderGeo.setAttribute('aAlpha', new THREE.BufferAttribute(this.pAlpha, 1));
    this.powderGeo.setAttribute('aIce', new THREE.BufferAttribute(this.pIce, 1));

    this.powderPoints = new THREE.Points(this.powderGeo, this.powderMat);
    this.powderPoints.frustumCulled = false;
    this.powderPoints.renderOrder = 3;
    this.scene.add(this.powderPoints);
  }

  _initSpindrift() {
    this.driftMat = createSnowParticleMaterial();
    this.driftGeo = new THREE.BufferGeometry();
    this.dPos = new Float32Array(this.spindriftCount * 3);
    this.dSize = new Float32Array(this.spindriftCount);
    this.dAlpha = new Float32Array(this.spindriftCount);
    this.dIce = new Float32Array(this.spindriftCount);
    this.dSpeed = new Float32Array(this.spindriftCount);

    for (let i = 0; i < this.spindriftCount; i++) {
      this.dPos[i * 3] = (Math.random() - 0.5) * 90;
      this.dPos[i * 3 + 1] = Math.random() * 28 - 4;
      this.dPos[i * 3 + 2] = -Math.random() * 80 + 10;
      this.dSize[i] = 0.25 + Math.random() * 0.45;
      this.dAlpha[i] = 0.20 + Math.random() * 0.34;
      this.dSpeed[i] = 0.65 + Math.random() * 0.9;
    }
    this.dBaseSize = Float32Array.from(this.dSize);
    this._driftCount = Math.min(this.spindriftCount, Math.round(550 * this._driftScale));
    this._driftFall = 1.4;
    this._driftWindX = -9.5;
    this._snowGrooveColor = new THREE.Color('#7C90A8');
    this._iceGrooveColor = new THREE.Color('#B8EEFF');

    this.driftGeo.setAttribute('position', new THREE.BufferAttribute(this.dPos, 3));
    this.driftGeo.setAttribute('aSize', new THREE.BufferAttribute(this.dSize, 1));
    this.driftGeo.setAttribute('aAlpha', new THREE.BufferAttribute(this.dAlpha, 1));
    this.driftGeo.setAttribute('aIce', new THREE.BufferAttribute(this.dIce, 1));
    this.driftGeo.setDrawRange(0, this._driftCount);

    this.driftPoints = new THREE.Points(this.driftGeo, this.driftMat);
    this.driftPoints.frustumCulled = false;
    this.driftPoints.renderOrder = 4;
    this.scene.add(this.driftPoints);
  }

  applyPreset(preset) {
    if (!preset) return;
    this._driftCount = Math.min(
      this.spindriftCount,
      Math.round((preset.spindriftCount || 550) * this._driftScale)
    );
    this._driftFall = preset.spindriftFall ?? 1.4;
    this._driftWindX = preset.spindriftWindX ?? -9.5;
    const sizeScale = preset.spindriftSizeScale ?? 1.0;

    for (let i = 0; i < this.spindriftCount; i++) {
      this.dSize[i] = this.dBaseSize[i] * sizeScale;
    }
    this.driftGeo.attributes.aSize.needsUpdate = true;
    this.driftGeo.setDrawRange(0, this._driftCount);

    if (this.powderMat.uniforms.uSunRim) {
      this.powderMat.uniforms.uSunRim.value.set(preset.sprayRim);
      this.powderMat.uniforms.uCoreColor.value.set(preset.sprayCore);
    }
    if (this.driftMat.uniforms.uSunRim) {
      this.driftMat.uniforms.uSunRim.value.set(preset.driftRim || preset.sprayRim);
      this.driftMat.uniforms.uCoreColor.value.set(preset.driftCore || preset.sprayCore);
    }
  }

  emitBearSpray(x, y, z, heading, speed) {
    const fwdX = -Math.sin(heading);
    const fwdZ = -Math.cos(heading);
    const rightX = Math.cos(heading);
    const rightZ = -Math.sin(heading);
    for (let i = 0; i < 4; i++) {
      const side = (Math.random() - 0.5) * 1.1;
      this._spawnPowder(
        x - fwdX * 0.9 + rightX * side,
        y + 0.22,
        z - fwdZ * 0.9 + rightZ * side,
        rightX * (Math.random() - 0.5) * 3.8 - fwdX * speed * 0.14,
        1.4 + Math.random() * 2.8,
        rightZ * (Math.random() - 0.5) * 3.8 - fwdZ * speed * 0.14,
        1.35 + Math.random() * 1.65,
        0.48 + Math.random() * 0.45,
        false
      );
    }
  }

  _spawnPowder(x, y, z, vx, vy, vz, size, life, isIce = false) {
    const i = this.pCursor;
    this.pCursor = (this.pCursor + 1) % this.powderCount;
    const i3 = i * 3;
    this.pPos[i3] = x;
    this.pPos[i3 + 1] = y;
    this.pPos[i3 + 2] = z;
    this.pVel[i3] = vx;
    this.pVel[i3 + 1] = vy;
    this.pVel[i3 + 2] = vz;
    this.pSize[i] = size;
    this.pLife[i] = life;
    this.pMaxLife[i] = life;
    this.pAlpha[i] = isIce ? 0.85 : 0.65;
    this.pIce[i] = isIce ? 1.0 : 0.0;
    this._powderDirty = true;
  }

  emitBoostBurst(x, y, z, heading, isIce = false) {
    const fwdX = -Math.sin(heading);
    const fwdZ = -Math.cos(heading);
    const rightX = Math.cos(heading);
    const rightZ = -Math.sin(heading);
    const count = this.isMobile ? 16 : 24;
    for (let i = 0; i < count; i++) {
      const side = (Math.random() - 0.5) * 1.4;
      this._spawnPowder(
        x - fwdX * 0.7 + rightX * side,
        y + 0.22 + Math.random() * 0.35,
        z - fwdZ * 0.7 + rightZ * side,
        rightX * side * 3.8 - fwdX * (8.0 + Math.random() * 8.0),
        1.6 + Math.random() * 3.6,
        rightZ * side * 3.8 - fwdZ * (8.0 + Math.random() * 8.0),
        isIce ? (0.7 + Math.random() * 1.1) : (1.45 + Math.random() * 1.8),
        0.48 + Math.random() * 0.45,
        isIce
      );
    }
  }

  emitLandingBurst(x, y, z, intensity = 1.0, isIce = false) {
    const base = this.isMobile ? 22 : 34;
    const scale = this.isMobile ? 26 : 40;
    const count = Math.floor(base + intensity * scale);
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (2.8 + Math.random() * 7.8) * (0.7 + intensity * 0.48);
      this._spawnPowder(
        x + Math.cos(ang) * 0.45,
        y + 0.18,
        z + Math.sin(ang) * 0.45,
        Math.cos(ang) * spd,
        (isIce ? 2.4 : 2.0) + Math.random() * 4.5 * intensity,
        Math.sin(ang) * spd,
        isIce ? (0.55 + Math.random() * 1.15) : (1.15 + Math.random() * 2.3),
        0.52 + Math.random() * 0.65,
        isIce
      );
    }
  }

  emitCrashBurst(x, y, z, isIce = false) {
    const count = this.isMobile ? 56 : 84;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 3.5 + Math.random() * 12.0;
      this._spawnPowder(
        x + (Math.random() - 0.5) * 0.8,
        y + 0.3,
        z + (Math.random() - 0.5) * 0.8,
        Math.cos(ang) * spd,
        2.5 + Math.random() * 7.5,
        Math.sin(ang) * spd,
        isIce ? (0.8 + Math.random() * 1.5) : (1.4 + Math.random() * 2.8),
        0.75 + Math.random() * 0.9,
        isIce
      );
    }
  }

  reset() {
    this.leftTrail.reset();
    this.rightTrail.reset();
    this.pLife.fill(0);
    this.pAlpha.fill(0);
    this.pIce.fill(0);
    this.powderGeo.attributes.aAlpha.needsUpdate = true;
    this.powderGeo.attributes.aIce.needsUpdate = true;
    this._powderDirty = false;
    this._trailAccum = 0;
    this._wasGrounded = false;
  }

  update(state, camera, dt, isTitle = false) {
    const isIce = state?.surface === 'ice';
    // Smoothly shift carving furrow tone toward pale cyan skate marks on ice
    if (this.trailMat?.uniforms?.uGrooveColor) {
      const targetGroove = isIce ? this._iceGrooveColor : this._snowGrooveColor;
      this.trailMat.uniforms.uGrooveColor.value.lerp(targetGroove, 1 - Math.exp(-8 * dt));
    }

    // 1. Dual carving ribbon trails
    if (!isTitle) {
      const rightX = Math.cos(state.heading);
      const rightZ = -Math.sin(state.heading);
      const fwdX = -Math.sin(state.heading);
      const fwdZ = -Math.cos(state.heading);

      this._trailAccum += dt;
      if (this._trailAccum >= this._trailInterval) {
        this._trailAccum = 0;
        const active = state.grounded && !state.crashed;
        if (active || this._wasGrounded) {
          const n = state.normal;
          const lift = 0.06;
          const width = (isIce ? 0.075 : 0.15) + Math.abs(state.edgeAngle) * (isIce ? 0.06 : 0.11) + (state.isSliding ? 0.18 : 0);
          const skiOffset = isIce ? 0.18 : 0.22;

          const baseX = state.x - fwdX * 0.35 + n.x * lift;
          const baseZ = state.z - fwdZ * 0.35 + n.z * lift;

          // Break ribbon cleanly if jumping
          const connect = active && this._wasGrounded;
          const lcx = baseX - rightX * skiOffset;
          const lcz = baseZ - rightZ * skiOffset;
          const rcx = baseX + rightX * skiOffset;
          const rcz = baseZ + rightZ * skiOffset;
          const lBaseY = this.terrain.getHeight(lcx, lcz) + 0.06;
          const rBaseY = this.terrain.getHeight(rcx, rcz) + 0.06;
          const rightSlopeY =
            (this.terrain.getHeight(rcx + rightX * 0.25, rcz + rightZ * 0.25) -
              this.terrain.getHeight(lcx - rightX * 0.25, lcz - rightZ * 0.25)) *
            0.35;

          this.leftTrail.pushSample(
            lcx,
            lBaseY,
            lcz,
            rightX, rightSlopeY * 0.3, rightZ,
            width, connect
          );
          this.rightTrail.pushSample(
            rcx,
            rBaseY,
            rcz,
            rightX, rightSlopeY * 0.3, rightZ,
            width, connect
          );
          this.leftTrail.upload();
          this.rightTrail.upload();
          this._wasGrounded = active;
        }
      }

      // 2. Backlit powder spray OR glittering ice crystal spray scaled with speed, edge angle, brake & boost
      if (state.grounded && !state.crashed && state.speedKmh > 14) {
        const edgeMag = Math.abs(state.edgeAngle);
        const slideBoost = state.isSliding ? 2.6 : 0.0;
        const boost = state.boostIntensity || 0;
        const spawnRate =
          (edgeMag * 215 + slideBoost * 110 + (isIce ? 62 : 52)) *
          Math.min(state.speedKmh / 48, 1.85) *
          (1 + boost * 1.25) *
          this._sprayScale;
        const count = Math.floor(spawnRate * dt) + (Math.random() < (spawnRate * dt) % 1 ? 1 : 0);

        const sprayDir = state.edgeAngle >= 0 ? -1 : 1; // Sprays opposite turn lean
        const velMult = 1 + boost * 0.45;
        const sizeMult = (isIce ? 0.62 : 1.05) * (1 + boost * 0.30);
        for (let i = 0; i < count; i++) {
          const tailSide = (Math.random() < 0.5 ? -1 : 1) * (isIce ? 0.19 : 0.22);
          const sx = state.x - fwdX * 0.72 + rightX * tailSide;
          const sz = state.z - fwdZ * 0.72 + rightZ * tailSide;
          const sy = state.y + 0.16;
          const lateralVel =
            (sprayDir * (2.8 + edgeMag * 7.8 + slideBoost * 3.2) * (0.6 + Math.random() * 0.78) +
              (Math.random() - 0.5) * 1.8) * velMult;
          const upVel = (2.2 + Math.random() * (4.4 + edgeMag * 4.8 + slideBoost * 2.4)) * velMult;
          const backVel = -state.speed * (0.07 + Math.random() * 0.14) * velMult;

          this._spawnPowder(
            sx, sy, sz,
            rightX * lateralVel + fwdX * backVel + (Math.random() - 0.5) * 1.6,
            upVel,
            rightZ * lateralVel + fwdZ * backVel + (Math.random() - 0.5) * 1.6,
            (1.35 + Math.random() * (1.85 + edgeMag * 0.8 + slideBoost * 0.6)) * sizeMult,
            isIce ? (0.40 + Math.random() * 0.45) : (0.55 + Math.random() * 0.62),
            isIce
          );
        }
      }
    }

    // Update live powder particles (skip GPU upload when idle)
    const drag = Math.exp(-2.6 * dt);
    let activeUpdated = false;
    for (let i = 0; i < this.powderCount; i++) {
      if (this.pLife[i] <= 0) continue;
      activeUpdated = true;
      this.pLife[i] -= dt;
      if (this.pLife[i] <= 0) {
        this.pAlpha[i] = 0;
        continue;
      }
      const i3 = i * 3;
      this.pVel[i3] *= drag;
      this.pVel[i3 + 2] *= drag;
      this.pVel[i3 + 1] -= 5.2 * dt;
      this.pPos[i3] += this.pVel[i3] * dt;
      this.pPos[i3 + 1] += this.pVel[i3 + 1] * dt;
      this.pPos[i3 + 2] += this.pVel[i3 + 2] * dt;
      const t = this.pLife[i] / this.pMaxLife[i];
      this.pAlpha[i] = t * t * 0.76;
      this.pSize[i] += dt * 2.15;
    }
    if (activeUpdated || this._powderDirty) {
      this.powderGeo.attributes.position.needsUpdate = true;
      this.powderGeo.attributes.aAlpha.needsUpdate = true;
      this.powderGeo.attributes.aSize.needsUpdate = true;
      this.powderGeo.attributes.aIce.needsUpdate = true;
      this._powderDirty = false;
    }

    // 3. Spindrift blowing across alpine ridges around camera
    const cx = camera.position.x;
    const cy = camera.position.y;
    const cz = camera.position.z;
    const spanX = 92;
    const spanY = 30;
    const spanZ = 92;

    for (let i = 0; i < this._driftCount; i++) {
      const i3 = i * 3;
      const sp = this.dSpeed[i];
      this.dPos[i3] += this._driftWindX * sp * dt;
      this.dPos[i3 + 1] += (-this._driftFall + Math.sin(cz * 0.05 + i) * 0.6) * sp * dt;
      this.dPos[i3 + 2] += 2.2 * sp * dt;

      // Wrap around camera volume
      while (this.dPos[i3] < cx - spanX * 0.5) this.dPos[i3] += spanX;
      while (this.dPos[i3] > cx + spanX * 0.5) this.dPos[i3] -= spanX;
      while (this.dPos[i3 + 1] < cy - spanY * 0.35) this.dPos[i3 + 1] += spanY;
      while (this.dPos[i3 + 1] > cy + spanY * 0.65) this.dPos[i3 + 1] -= spanY;
      while (this.dPos[i3 + 2] < cz - spanZ * 0.72) this.dPos[i3 + 2] += spanZ;
      while (this.dPos[i3 + 2] > cz + spanZ * 0.28) this.dPos[i3 + 2] -= spanZ;
    }
    this.driftGeo.attributes.position.needsUpdate = true;
  }
}
