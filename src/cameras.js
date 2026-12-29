import * as THREE from 'three';

function damp(current, target, lambda, dt) {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

const CAMERA_MODES = ['CHASE', 'FPV', 'DRONE', 'CINEMATIC'];

export class CameraController {
  constructor(camera, terrain, skier) {
    this.camera = camera;
    this.terrain = terrain;
    this.skier = skier;

    this.mode = 'CHASE';
    this.isTitle = true;

    this._pos = new THREE.Vector3(0, 12, 16);
    this._lookAt = new THREE.Vector3(0, -10, -45);
    this._desiredPos = new THREE.Vector3();
    this._desiredLook = new THREE.Vector3();
    this._up = new THREE.Vector3(0, 1, 0);
    this._fwd = new THREE.Vector3(0, 0, -1);

    // Local-space damped offsets (prevents high-speed world-space lag from pulling camera 10-14m back!)
    this._offBack = 4.0;
    this._offSide = 0;
    this._offUp = 2.35;
    this._lookOffY = 0.25;
    this._droneBack = 5.4;
    this._droneSide = 3.4;
    this._droneUp = 2.8;

    this._roll = 0;
    this._fov = 64;
    this._fovPunch = 0;
    this._shakePhase = 0;
    this._bounceY = 0;
    this._bounceVel = 0;
    this._landShake = 0;
    this._blindCrestLag = 0;
    this._droneSweep = 0;
    this._prevSlopePitch = 0;
    this._titleTime = 0;
    this._cameraHeightAboveGround = 10;

    this.camera.position.copy(this._pos);
    this.camera.lookAt(this._lookAt);
  }

  get modeLabel() {
    return this.mode;
  }

  get heightAboveGround() {
    return this._cameraHeightAboveGround;
  }

  setTitleMode(active) {
    this.isTitle = active;
    if (!active) {
      this.snapToSkier(this._lastPhysState);
    }
  }

  cycleMode() {
    const idx = CAMERA_MODES.indexOf(this.mode);
    this.mode = CAMERA_MODES[(idx + 1) % CAMERA_MODES.length];
    this.skier.setViewMode(this.isTitle ? 'TITLE' : this.mode);
    return this.mode;
  }

  setMode(mode) {
    if (!CAMERA_MODES.includes(mode)) return;
    this.mode = mode;
    this.skier.setViewMode(this.isTitle ? 'TITLE' : this.mode);
  }

  triggerFovPunch(amount = 6.0) {
    this._fovPunch = Math.max(this._fovPunch, amount);
  }

  triggerLandingBounce(intensity) {
    this._bounceVel -= Math.min(intensity * 3.8, 7.5);
  }

  triggerLandingShake(intensity) {
    this._landShake = Math.max(this._landShake, Math.min(0.32, intensity * 0.16));
  }

  snapToSkier(state) {
    if (!state) return;
    this.skier.setViewMode(this.mode);
    const fwdX = -Math.sin(state.heading);
    const fwdZ = -Math.cos(state.heading);

    this._offBack = 4.0;
    this._offSide = 0;
    this._offUp = 2.35;
    this._droneBack = 5.4;
    this._droneSide = 3.4;
    this._droneUp = 2.8;

    const camX = state.x - fwdX * this._offBack;
    const camZ = state.z - fwdZ * this._offBack;
    const camGroundY = this.terrain.getSafeClearanceHeight(camX, camZ, 0.75);
    const camY = Math.max(state.y + this._offUp, camGroundY + 1.25);
    this._pos.set(camX, camY, camZ);

    const lookAhead = 5.2;
    const lookX = state.x + fwdX * lookAhead;
    const lookZ = state.z + fwdZ * lookAhead;
    const lookGroundY = this.terrain.getHeight(lookX, lookZ);
    this._lookAt.set(lookX, Math.min(state.y + 0.25, lookGroundY + 1.65), lookZ);

    this._enforceGroundClearance(1.25);
    this._enforceSightline(state.x, state.y, state.z);
    this._roll = 0;
    this._bounceY = 0;
    this._bounceVel = 0;
    this._landShake = 0;
    this._blindCrestLag = 0;
    this._droneSweep = 0;
    this.camera.position.copy(this._pos);
    this.camera.lookAt(this._lookAt);
  }

  update(state, dt, bearDanger = 0, lookBack = false, bearState = null) {
    this._lastPhysState = state;
    this._bearDanger = bearDanger;
    this.isLookingBack = Boolean(lookBack) && !this.isTitle && !state.crashed;
    this._titleTime += dt;
    this._shakePhase += dt;

    // Decay near-miss FOV punch & landing micro-shake
    this._fovPunch = damp(this._fovPunch, 0, 5.2, dt);
    this._landShake = damp(this._landShake, 0, 9.0, dt);

    // Landing bounce spring
    const k = 120;
    const c = 15;
    this._bounceVel += (-k * this._bounceY - c * this._bounceVel) * dt;
    this._bounceY += this._bounceVel * dt;
    this._bounceY = Math.max(-0.55, Math.min(0.28, this._bounceY));

    if (this.isTitle) {
      this._updateTitleDrone(dt);
      return;
    }

    if (this.isLookingBack) {
      this._applyLookBack(state, dt, bearState);
    } else if (this.mode === 'FPV') {
      this._updateFPV(state, dt);
    } else if (this.mode === 'DRONE') {
      this._updateDrone(state, dt);
    } else if (this.mode === 'CINEMATIC') {
      this._updateCinematic(state, dt, bearState);
    } else {
      this._updateChase(state, dt);
    }

    // Subtle crisp landing impact camera shake
    if (this._landShake > 0.004) {
      this.camera.position.x += Math.sin(this._shakePhase * 62.0) * this._landShake * 0.55;
      this.camera.position.y += Math.cos(this._shakePhase * 54.0) * this._landShake;
    }

    // Subtle exhilarating boost micro-shake
    const boostAmt = !state.crashed ? (state.boostIntensity || 0) : 0;
    if (boostAmt > 0.01) {
      const bShake = boostAmt * 0.042;
      this.camera.position.x += Math.sin(this._shakePhase * 46.0) * bShake;
      this.camera.position.y += Math.cos(this._shakePhase * 39.0) * bShake * 0.9;
    }

    // Subtle heavy bear-footstep tremor when bear closes within 15m
    if (!state.crashed && bearDanger > 0.01) {
      const tremor = bearDanger * 0.055;
      this.camera.position.x += Math.sin(this._shakePhase * 27.0) * tremor;
      this.camera.position.y += Math.cos(this._shakePhase * 22.5) * tremor * 1.15;
    }
  }

  /**
   * Frameless live start screen: cinematic drone panning & banking down the golden-hour valley.
   */
  _updateTitleDrone(dt) {
    this.skier.setViewMode('TITLE');
    const t = this._titleTime;
    const z = -90 - (Math.sin(t * 0.085) * 0.5 + 0.5) * 190;
    const cX = this.terrain.getCourseCenter(z);
    const sway = Math.sin(t * 0.24) * 24.0;
    const x = cX + sway;
    const groundY = this.terrain.getHeight(x, z);
    const y = groundY + 14.5 + Math.sin(t * 0.36) * 4.5;

    const lookZ = z - 85;
    const lookX = this.terrain.getCourseCenter(lookZ) + Math.cos(t * 0.19) * 12;
    const lookY = this.terrain.getHeight(lookX, lookZ) + 4.0;

    this._desiredPos.set(x, y, z);
    this._desiredLook.set(lookX, lookY, lookZ);
    this._pos.lerp(this._desiredPos, 1 - Math.exp(-2.4 * dt));
    this._lookAt.lerp(this._desiredLook, 1 - Math.exp(-2.6 * dt));

    this._enforceGroundClearance(2.8);
    this._fov = damp(this._fov, 60, 4, dt);
    this._roll = damp(this._roll, Math.cos(t * 0.24) * -0.09, 3, dt);

    this.camera.position.copy(this._pos);
    this.camera.fov = this._fov;
    this.camera.updateProjectionMatrix();
    this._applyLookWithRoll(this._lookAt, this._roll);
  }

  /**
   * 1st-Person Goggle Cam:
   * - FOV 72° -> 102° linked to speed (+ near-miss punch)
   * - Carving roll tilt, landing impact bounce, high-speed handheld micro-shake
   */
  _updateFPV(state, dt) {
    this.skier.setViewMode('FPV');
    const fwdX = -Math.sin(state.heading);
    const fwdZ = -Math.cos(state.heading);
    const rightX = Math.cos(state.heading);
    const rightZ = -Math.sin(state.heading);

    const eyeHeight = (state.isTucking && state.grounded ? 1.12 : 1.58) + this._bounceY * 0.45;
    const shakeAmt = state.grounded
      ? Math.pow(Math.min(state.speedKmh / 135, 1.15), 2.0) * 0.045
      : 0.008;
    const sx = (Math.sin(this._shakePhase * 34.0) + Math.sin(this._shakePhase * 57.3) * 0.5) * shakeAmt;
    const sy = (Math.cos(this._shakePhase * 41.7) + Math.sin(this._shakePhase * 28.9) * 0.5) * shakeAmt;

    this._pos.set(
      state.x + rightX * sx,
      state.y + eyeHeight + sy,
      state.z + rightZ * sx
    );

    const lookDist = 26.0;
    const aheadX = state.x + fwdX * lookDist;
    const aheadZ = state.z + fwdZ * lookDist;
    const aheadGround = this.terrain.getHeight(aheadX, aheadZ);
    const slopeDropBias = state.grounded ? Math.max(-14, (aheadGround - state.y)) : -8.5;
    this._desiredLook.set(aheadX, state.y + slopeDropBias * 0.85 + 0.3 + this._bounceY * 1.4, aheadZ);
    this._lookAt.lerp(this._desiredLook, 1 - Math.exp(-16 * dt));

    this._enforceGroundClearance(0.95);

    const speedT = Math.max(0, Math.min(1, (state.speedKmh - 18) / 122));
    const boostFov = (state.boostIntensity || 0) * 11.0;
    const targetFov = Math.min(112, 72 + speedT * 30 + this._fovPunch + boostFov);
    this._fov = damp(this._fov, targetFov, 7.5, dt);

    const targetRoll = state.crashed
      ? Math.sin(state.crashTime * 7.5) * 0.65
      : -state.edgeAngle * 0.24 - (state.isSliding ? state.edgeAngle * 0.08 : 0);
    this._roll = damp(this._roll, targetRoll, 10, dt);

    this.camera.position.copy(this._pos);
    this.camera.fov = this._fov;
    this.camera.updateProjectionMatrix();
    this._applyLookWithRoll(this._lookAt, this._roll);
  }

  /**
   * 3rd-Person Heroic Close Chase Cam (local-offset damping):
   * - Stays tightly ~3.9-4.6m behind skier at ANY speed so skier fills lower-center foreground (~28-36% height)
   * - Blind-crest lag still floats upward offset a beat on steep rollovers without losing sight of the skier
   * - Sightline anti-occlusion guard keeps intermediate snow rollers from ever hiding the skier
   */
  _updateChase(state, dt) {
    this.skier.setViewMode('CHASE');
    const fwdX = -Math.sin(state.heading);
    const fwdZ = -Math.cos(state.heading);
    const rightX = Math.cos(state.heading);
    const rightZ = -Math.sin(state.heading);

    // Detect sudden steep dropoff (blind crest)
    const aheadN = this.terrain.getNormal(state.x + fwdX * 14, state.z + fwdZ * 14);
    const currPitch = -Math.atan2(state.normal.z, state.normal.y);
    const aheadPitch = -Math.atan2(aheadN.z, aheadN.y);
    const crestDrop = Math.max(0, this._prevSlopePitch - aheadPitch) + (state.airTime > 0.08 ? 0.25 : 0);
    this._prevSlopePitch = damp(this._prevSlopePitch, currPitch, 5.5, dt);

    if (crestDrop > 0.10 || state.heightAboveGround > 1.4) {
      this._blindCrestLag = Math.min(1.0, this._blindCrestLag + dt * 3.8);
    } else {
      this._blindCrestLag = damp(this._blindCrestLag, 0, 2.2, dt);
    }

    const speedRatio = Math.min(state.speedKmh / 145, 1.0);
    const targetBack = state.crashed
      ? 4.4
      : 3.9 + speedRatio * 0.65 + (state.isTucking ? -0.25 : 0) + this._blindCrestLag * 0.55;
    const targetSide = state.crashed ? 0.55 : -state.edgeAngle * 0.85;
    const targetUp = state.crashed ? 2.1 : 2.35 + this._blindCrestLag * 0.95;

    // Damp LOCAL offsets (never world coordinates!)
    this._offBack = damp(this._offBack, targetBack, 8.5, dt);
    this._offSide = damp(this._offSide, targetSide, 8.5, dt);
    const upLambda = !state.crashed && targetUp < this._offUp && this._blindCrestLag > 0.15 ? 2.6 : 8.5;
    this._offUp = damp(this._offUp, targetUp, upLambda, dt);

    const camX = state.x - fwdX * this._offBack + rightX * this._offSide;
    const camZ = state.z - fwdZ * this._offBack + rightZ * this._offSide;
    const camGroundY = this.terrain.getSafeClearanceHeight(camX, camZ, 0.75);
    const camY =
      Math.max(state.y + this._offUp, camGroundY + 1.25) +
      (state.crashed ? 0 : this._bounceY * 0.35);

    this._pos.set(camX, camY, camZ);

    // Multi-frequency high-speed ground rumble when grounded above 45 km/h (calm in midair)
    if (!state.crashed && state.grounded && state.speedKmh > 45) {
      const vib = Math.pow((state.speedKmh - 45) / 95, 1.7) * 0.055;
      this._pos.x += (Math.sin(this._shakePhase * 31.3) + Math.sin(this._shakePhase * 52.7) * 0.45) * vib * 0.65;
      this._pos.y += (Math.cos(this._shakePhase * 39.1) + Math.sin(this._shakePhase * 61.9) * 0.45) * vib;
    }

    this._enforceGroundClearance(1.25);
    this._enforceSightline(state.x, state.y, state.z);

    if (state.crashed) {
      this._desiredLook.set(state.x, state.y + 0.65, state.z);
    } else {
      const lookAhead = 5.2;
      const lookX = state.x + fwdX * lookAhead;
      const lookZ = state.z + fwdZ * lookAhead;
      const lookGroundY = this.terrain.getHeight(lookX, lookZ);
      const targetLookY = Math.min(state.y + 0.25, lookGroundY + 1.65) - this._blindCrestLag * 0.55;
      this._desiredLook.set(lookX, targetLookY, lookZ);
    }
    this._lookAt.lerp(this._desiredLook, 1 - Math.exp(-18 * dt));

    const boostFov = (state.boostIntensity || 0) * 11.0;
    const targetFov = state.crashed
      ? 58
      : 60 + Math.pow(speedRatio, 1.15) * 20 + (state.isTucking ? 3.5 : 0) + this._fovPunch + this._blindCrestLag * 3 + boostFov;
    this._fov = damp(this._fov, targetFov, 6.5, dt);

    const targetRoll = state.crashed ? 0 : -state.edgeAngle * 0.14;
    this._roll = damp(this._roll, targetRoll, 7.5, dt);

    this.camera.position.copy(this._pos);
    this.camera.fov = this._fov;
    this.camera.updateProjectionMatrix();
    this._applyLookWithRoll(this._lookAt, this._roll);
  }

  /**
   * Restored f5116d4 Cinematic FPV Drone Cam (tight banking chase around skier/skater):
   * - Diagonal high-speed banking chase
   * - Big-jump wide sweep-out revealing the canyon & vertical drop, then dives back down
   */
  _updateDrone(state, dt) {
    this.skier.setViewMode('DRONE');
    const fwdX = -Math.sin(state.heading);
    const fwdZ = -Math.cos(state.heading);
    const rightX = Math.cos(state.heading);
    const rightZ = -Math.sin(state.heading);

    const bigAir =
      (!state.grounded && (state.airTime > 0.2 || state.heightAboveGround > 2.2)) ||
      this.terrain.isJumpZone(state.z);
    this._droneSweep = damp(this._droneSweep, bigAir ? 1.0 : 0.0, bigAir ? 2.6 : 1.7, dt);

    const orbitSide = Math.sin(this._titleTime * 0.55) * 0.55 + Math.sign(state.edgeAngle || 1) * 0.45;
    const targetSide = orbitSide * (3.4 + this._droneSweep * 4.8);
    const targetBack = 5.4 + this._droneSweep * 5.2;
    const targetUp = 2.8 + this._droneSweep * 4.5 + Math.sin(this._titleTime * 0.9) * 0.45;

    this._droneSide = damp(this._droneSide, targetSide, 4.5, dt);
    this._droneBack = damp(this._droneBack, targetBack, 5.0, dt);
    this._droneUp = damp(this._droneUp, targetUp, 4.2, dt);

    const camX = state.x - fwdX * this._droneBack + rightX * this._droneSide;
    const camZ = state.z - fwdZ * this._droneBack + rightZ * this._droneSide;
    const camGroundY = this.terrain.getSafeClearanceHeight(camX, camZ, 0.8);
    const camY = Math.max(state.y + this._droneUp, camGroundY + 1.6);

    this._pos.set(camX, camY, camZ);
    this._enforceGroundClearance(1.6);
    this._enforceSightline(state.x, state.y, state.z);
    this._enforceTreeSightline(state.x, state.y + 1.0, state.z);

    this._desiredLook.set(
      state.x + fwdX * (3.6 + this._droneSweep * 3.0),
      state.y + 0.55 - this._droneSweep * 1.1,
      state.z + fwdZ * (3.6 + this._droneSweep * 3.0)
    );
    this._lookAt.lerp(this._desiredLook, 1 - Math.exp(-14 * dt));

    const speedRatio = Math.min(state.speedKmh / 145, 1.0);
    const boostFov = (state.boostIntensity || 0) * 11.0;
    const targetFov = 66 + speedRatio * 12 + this._droneSweep * 9 + this._fovPunch + boostFov;
    this._fov = damp(this._fov, targetFov, 5.0, dt);

    const targetRoll = -state.edgeAngle * 0.24 - orbitSide * (0.12 + this._droneSweep * 0.12);
    this._roll = damp(this._roll, targetRoll, 5.5, dt);

    this.camera.position.copy(this._pos);
    this.camera.fov = this._fov;
    this.camera.updateProjectionMatrix();
    this._applyLookWithRoll(this._lookAt, this._roll);
  }

  /**
   * Optional 4th Camera — Wide Dual-Subject Cinematic Chase (skier/skater + pursuing bear in one shot).
   */
  _updateCinematic(state, dt, bearState = null) {
    this.skier.setViewMode('CINEMATIC');
    const fwdX = -Math.sin(state.heading);
    const fwdZ = -Math.cos(state.heading);
    const rightX = Math.cos(state.heading);
    const rightZ = -Math.sin(state.heading);

    const bigAir =
      (!state.grounded && (state.airTime > 0.2 || state.heightAboveGround > 2.2)) ||
      this.terrain.isJumpZone(state.z);
    this._droneSweep = damp(this._droneSweep, bigAir ? 1.0 : 0.0, bigAir ? 2.6 : 1.7, dt);

    const hasBear = bearState && bearState.enabled && !bearState.caught && !state.crashed;
    let targetSide;
    let targetBack;
    let targetUp;
    let lookX;
    let lookY;
    let lookZ;
    let gapBonusFov = 0;

    if (hasBear) {
      const gap = Math.max(4, bearState.gap ?? Math.hypot(bearState.x - state.x, bearState.z - state.z));
      const courseC = this.terrain.getCourseCenter(state.z);
      const dxC = state.x - courseC;
      const sideSign = Math.abs(dxC) > 2.0 ? (dxC > 0 ? -1 : 1) : (Math.sin(this._titleTime * 0.22) >= 0 ? 1 : -1);

      targetBack = Math.min(24.0, gap * 0.62 + 8.5) + this._droneSweep * 3.0;
      targetSide = sideSign * (4.8 + Math.min(4.2, gap * 0.12) + this._droneSweep * 2.8);
      targetUp = 6.0 + Math.min(5.2, gap * 0.13) + this._droneSweep * 2.8;

      lookX = state.x * 0.60 + bearState.x * 0.40;
      lookY = (state.y + 1.0) * 0.60 + (bearState.y + 1.2) * 0.40;
      lookZ = state.z * 0.60 + bearState.z * 0.40;
      gapBonusFov = Math.min(9.0, Math.max(0, (gap - 12) * 0.35));
    } else {
      const orbitSide = Math.sin(this._titleTime * 0.55) * 0.55 + Math.sign(state.edgeAngle || 1) * 0.45;
      targetSide = orbitSide * (3.6 + this._droneSweep * 4.8);
      targetBack = 6.2 + this._droneSweep * 5.2;
      targetUp = 3.2 + this._droneSweep * 4.5 + Math.sin(this._titleTime * 0.9) * 0.45;
      lookX = state.x + fwdX * (3.6 + this._droneSweep * 3.0);
      lookY = state.y + 0.55 - this._droneSweep * 1.1;
      lookZ = state.z + fwdZ * (3.6 + this._droneSweep * 3.0);
    }

    this._droneSide = damp(this._droneSide, targetSide, 3.8, dt);
    this._droneBack = damp(this._droneBack, targetBack, 4.0, dt);
    this._droneUp = damp(this._droneUp, targetUp, 3.8, dt);

    let camX;
    let camZ;
    if (hasBear) {
      const dx = state.x - bearState.x;
      const dz = state.z - bearState.z;
      const len = Math.hypot(dx, dz) || 1;
      const axX = dx / len;
      const axZ = dz / len;
      const perpX = -axZ;
      const perpZ = axX;
      camX = bearState.x - axX * Math.min(11.5, this._droneBack * 0.42) + perpX * this._droneSide;
      camZ = bearState.z - axZ * Math.min(11.5, this._droneBack * 0.42) + perpZ * this._droneSide;
    } else {
      camX = state.x - fwdX * this._droneBack + rightX * this._droneSide;
      camZ = state.z - fwdZ * this._droneBack + rightZ * this._droneSide;
    }

    const camGroundY = this.terrain.getSafeClearanceHeight(camX, camZ, 0.9);
    const camY = Math.max(state.y + this._droneUp, camGroundY + 2.0);

    this._pos.set(camX, camY, camZ);
    this._enforceGroundClearance(1.8);
    this._enforceSightline(state.x, state.y, state.z);
    this._enforceTreeSightline(state.x, state.y + 1.0, state.z);
    if (hasBear) {
      this._enforceSightline(bearState.x, bearState.y, bearState.z);
      this._enforceTreeSightline(bearState.x, bearState.y + 1.2, bearState.z);
    }

    this._desiredLook.set(lookX, lookY, lookZ);
    this._lookAt.lerp(this._desiredLook, 1 - Math.exp(-12 * dt));

    const speedRatio = Math.min(state.speedKmh / 145, 1.0);
    const boostFov = (state.boostIntensity || 0) * 10.0;
    const targetFov = Math.min(82, 64 + speedRatio * 10 + this._droneSweep * 7 + gapBonusFov + this._fovPunch + boostFov);
    this._fov = damp(this._fov, targetFov, 5.0, dt);

    const targetRoll = hasBear
      ? -state.edgeAngle * 0.14
      : -state.edgeAngle * 0.22 - Math.sign(this._droneSide || 1) * (0.08 + this._droneSweep * 0.10);
    this._roll = damp(this._roll, targetRoll, 5.5, dt);

    this.camera.position.copy(this._pos);
    this.camera.fov = this._fov;
    this.camera.updateProjectionMatrix();
    this._applyLookWithRoll(this._lookAt, this._roll);
  }

  /**
   * Hold 'B' main-camera look-back: frames the skier & pursuing grizzly dramatically behind!
   */
  _applyLookBack(state, dt, bearState) {
    const fwdX = -Math.sin(state.heading);
    const fwdZ = -Math.cos(state.heading);
    const rightX = Math.cos(state.heading);
    const rightZ = -Math.sin(state.heading);

    const hasBear = bearState && bearState.enabled && !bearState.caught;

    if (this.mode === 'FPV') {
      this.skier.group.visible = false;
      this.skier.fpvRig.visible = false;
      this._pos.set(state.x, state.y + 1.56, state.z);
      this._enforceGroundClearance(1.0);
      if (hasBear) {
        this._lookAt.set(bearState.x, bearState.y + 1.25, bearState.z);
      } else {
        const bx = state.x - fwdX * 24;
        const bz = state.z - fwdZ * 24;
        this._lookAt.set(bx, this.terrain.getHeight(bx, bz) + 1.4, bz);
      }
      this._fov = damp(this._fov, 64, 10, dt);
    } else {
      this.skier.setViewMode('CHASE');
      const camX = state.x + fwdX * 4.4 + rightX * 0.55;
      const camZ = state.z + fwdZ * 4.4 + rightZ * 0.55;
      const safeG = this.terrain.getSafeClearanceHeight(camX, camZ, 0.75);
      this._pos.set(camX, Math.max(state.y + 2.05, safeG + 1.25), camZ);
      this._enforceGroundClearance(1.2);
      if (hasBear) {
        // Aim past the skier toward the approaching bear so both read clearly
        const tX = state.x * 0.35 + bearState.x * 0.65;
        const tY = (state.y + 0.95) * 0.35 + (bearState.y + 1.25) * 0.65;
        const tZ = state.z * 0.35 + bearState.z * 0.65;
        this._lookAt.set(tX, tY, tZ);
        this._enforceTreeSightline(bearState.x, bearState.y + 1.2, bearState.z);
      } else {
        const bx = state.x - fwdX * 20;
        const bz = state.z - fwdZ * 20;
        this._lookAt.set(bx, this.terrain.getHeight(bx, bz) + 1.5, bz);
        this._enforceTreeSightline(state.x, state.y + 1.0, state.z);
      }
      this._fov = damp(this._fov, 58, 10, dt);
    }

    this.camera.position.copy(this._pos);
    this.camera.fov = this._fov;
    this.camera.updateProjectionMatrix();
    this._applyLookWithRoll(this._lookAt, 0);
  }

  /**
   * Rearview PiP Mirror Camera (rendered via existing renderer.setScissorTest — zero extra WebGL context).
   * Tracks the pursuing grizzly cleanly with anti-occlusion crest lift & subtle telephoto zoom.
   */
  updateRearCamera(rearCamera, state, bearState, aspect = 2.6) {
    const fwdX = -Math.sin(state.heading);
    const fwdZ = -Math.cos(state.heading);

    const camX = state.x - fwdX * 1.15;
    const camZ = state.z - fwdZ * 1.15;
    const safeGround = this.terrain.getSafeClearanceHeight(camX, camZ, 0.75);
    let camY = Math.max(state.y + 2.25, safeGround + 1.35);

    let targetX = state.x - fwdX * 24;
    let targetZ = state.z - fwdZ * 24;
    let targetY = this.terrain.getHeight(targetX, targetZ) + 1.4;
    let gap = 24;

    if (bearState && bearState.enabled) {
      targetX = bearState.x;
      targetY = bearState.y + 1.18;
      targetZ = bearState.z;
      gap = bearState.gap ?? Math.hypot(targetX - state.x, targetZ - state.z);

      // 3-point anti-occlusion check between rearCamera and bear so crests don't hide the grizzly
      let maxLift = 0;
      const samples = [0.25, 0.5, 0.75];
      for (let i = 0; i < samples.length; i++) {
        const t = samples[i];
        const mx = camX + (targetX - camX) * t;
        const mz = camZ + (targetZ - camZ) * t;
        const rayY = camY * (1 - t) + targetY * t;
        const groundY = this.terrain.getHeight(mx, mz) + 0.55;
        if (groundY > rayY) {
          const needed = (groundY - rayY) / (1 - t);
          if (needed > maxLift) maxLift = needed;
        }
      }
      camY += maxLift;

      // Subtle lift if a corridor tree canopy grazes the sightline toward the bear
      const segX = targetX - camX;
      const segZ = targetZ - camZ;
      const segLenSq = segX * segX + segZ * segZ;
      if (segLenSq > 1.0) {
        const obsList = this.terrain.getObstaclesNear((camZ + targetZ) * 0.5, Math.sqrt(segLenSq) * 0.55 + 8);
        for (let i = 0; i < obsList.length; i++) {
          const obs = obsList[i];
          if (obs.type !== 'tree') continue;
          const t = ((obs.x - camX) * segX + (obs.z - camZ) * segZ) / segLenSq;
          if (t > 0.08 && t < 0.92) {
            const px = camX + segX * t;
            const pz = camZ + segZ * t;
            const dPerp = Math.hypot(obs.x - px, obs.z - pz);
            if (dPerp < obs.radius + 1.8) {
              camY = Math.max(camY, state.y + 3.2);
              break;
            }
          }
        }
      }
    }

    // Dynamic telephoto mirror FOV: 36° at >=28m, opening smoothly to 48° at <=10m
    const tZoom = Math.max(0, Math.min(1, (28 - gap) / 18));
    const rearFov = 36 + tZoom * 12;

    rearCamera.position.set(camX, camY, camZ);
    rearCamera.aspect = Math.max(1.2, aspect);
    rearCamera.fov = rearFov;
    rearCamera.up.set(0, 1, 0);
    rearCamera.updateProjectionMatrix();
    rearCamera.lookAt(targetX, targetY, targetZ);
  }

  /**
   * Subtle vertical + inward nudge when a tree trunk/canopy intersects the camera-to-subject ray.
   */
  _enforceTreeSightline(targetX, targetY, targetZ) {
    const midZ = (this._pos.z + targetZ) * 0.5;
    const range = Math.abs(this._pos.z - targetZ) * 0.6 + 10;
    const obsList = this.terrain.getObstaclesNear(midZ, range);
    if (!obsList || obsList.length === 0) return;

    const segX = targetX - this._pos.x;
    const segZ = targetZ - this._pos.z;
    const segLenSq = segX * segX + segZ * segZ;
    const courseC = this.terrain.getCourseCenter(this._pos.z);

    let lift = 0;
    let inward = 0;
    for (let i = 0; i < obsList.length; i++) {
      const obs = obsList[i];
      if (obs.type !== 'tree') continue;

      // Keep camera itself out of immediate pine boughs
      const dCam = Math.hypot(obs.x - this._pos.x, obs.z - this._pos.z);
      if (dCam < 3.2) {
        lift = Math.max(lift, 2.4 + (3.2 - dCam) * 0.35);
        inward = Math.max(inward, 1.4);
        continue;
      }

      if (segLenSq > 1.0) {
        const t = ((obs.x - this._pos.x) * segX + (obs.z - this._pos.z) * segZ) / segLenSq;
        if (t > 0.05 && t < 0.92) {
          const px = this._pos.x + segX * t;
          const pz = this._pos.z + segZ * t;
          const dPerp = Math.hypot(obs.x - px, obs.z - pz);
          if (dPerp < obs.radius + 2.2) {
            lift = Math.max(lift, 2.0 + (1 - dPerp / (obs.radius + 2.2)) * 1.2);
            inward = Math.max(inward, 1.0);
          }
        }
      }
    }

    if (lift > 0) {
      this._pos.y += Math.min(3.2, lift);
    }
    if (inward > 0) {
      const dxC = courseC - this._pos.x;
      if (Math.abs(dxC) > 1.0) {
        this._pos.x += Math.sign(dxC) * Math.min(inward, Math.abs(dxC) * 0.25);
      }
    }
  }

  /**
   * Line-of-Sight Anti-Occlusion Guard: lifts camera vertically if any snow roller between
   * camera and skier would obstruct the skier.
   */
  _enforceSightline(skierX, skierY, skierZ) {
    const targetY = skierY + 0.9;
    let maxLift = 0;
    const samples = [0.25, 0.5, 0.75];
    for (let i = 0; i < samples.length; i++) {
      const t = samples[i];
      const mx = this._pos.x + (skierX - this._pos.x) * t;
      const mz = this._pos.z + (skierZ - this._pos.z) * t;
      const rayY = this._pos.y * (1 - t) + targetY * t;
      const groundY = this.terrain.getHeight(mx, mz) + 0.45;
      if (groundY > rayY) {
        const needed = (groundY - rayY) / (1 - t);
        if (needed > maxLift) maxLift = needed;
      }
    }
    if (maxLift > 0) {
      this._pos.y += maxLift;
    }
  }

  /**
   * Mandatory hard ground clearance guard applied to EVERY camera mode EVERY frame.
   */
  _enforceGroundClearance(minClearance) {
    const safeGround = this.terrain.getSafeClearanceHeight(this._pos.x, this._pos.z, 0.9);
    const floorY = safeGround + minClearance;
    if (this._pos.y < floorY) {
      this._pos.y = floorY;
    }
    this._cameraHeightAboveGround = this._pos.y - this.terrain.getHeight(this._pos.x, this._pos.z);
  }

  _applyLookWithRoll(target, roll) {
    this._fwd.subVectors(target, this._pos).normalize();
    this._up.set(0, 1, 0).applyAxisAngle(this._fwd, roll);
    this.camera.up.copy(this._up);
    this.camera.lookAt(target);
  }
}
