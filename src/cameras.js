import * as THREE from 'three';

function damp(current, target, lambda, dt) {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

const CAMERA_MODES = ['CHASE', 'DRONE', 'FPV'];
const SIGHTLINE_SAMPLES = [0.25, 0.5, 0.75];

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
    this._relPos = new THREE.Vector3(0, 2.35, 4.0);
    this._desiredRelPos = new THREE.Vector3();
    this._droneSideSign = 1;
    this._transitionTimer = 0;
    this._up = new THREE.Vector3(0, 1, 0);
    this._fwd = new THREE.Vector3(0, 0, -1);
    this._aheadN = new THREE.Vector3();

    // Local-space damped offsets (prevents high-speed world-space lag from pulling camera back)
    this._offBack = 4.0;
    this._offSide = 0;
    this._offUp = 2.35;
    this._lookOffY = 0.25;

    this._roll = 0;
    this._fov = 64;
    this._fovPunch = 0;
    this._shakePhase = 0;
    this._bounceY = 0;
    this._bounceVel = 0;
    this._landShake = 0;
    this._blindCrestLag = 0;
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
    const prev = this.mode;
    const idx = CAMERA_MODES.indexOf(this.mode);
    this.mode = CAMERA_MODES[(idx + 1) % CAMERA_MODES.length];
    if ((prev === 'CHASE' && this.mode === 'DRONE') || (prev === 'DRONE' && this.mode === 'CHASE')) {
      this._transitionTimer = 0.65;
    }
    this.skier.setViewMode(this.isTitle ? 'TITLE' : this.mode);
    return this.mode;
  }

  setMode(mode) {
    if (!CAMERA_MODES.includes(mode)) return;
    const prev = this.mode;
    this.mode = mode;
    if ((prev === 'CHASE' && this.mode === 'DRONE') || (prev === 'DRONE' && this.mode === 'CHASE')) {
      this._transitionTimer = 0.65;
    }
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
    this._relPos.set(this._pos.x - state.x, this._pos.y - state.y, this._pos.z - state.z);
    this._transitionTimer = 0;
    this._roll = 0;
    this._bounceY = 0;
    this._bounceVel = 0;
    this._landShake = 0;
    this._blindCrestLag = 0;
    this.camera.position.copy(this._pos);
    this.camera.lookAt(this._lookAt);
  }

  update(state, dt, bearDanger = 0, bearState = null) {
    this._lastPhysState = state;
    this._bearDanger = bearDanger;
    this._titleTime += dt;
    this._shakePhase += dt;
    if (this._transitionTimer > 0) {
      this._transitionTimer = Math.max(0, this._transitionTimer - dt);
    }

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
      this._updateTitleFlyover(dt);
      return;
    }

    if (this.mode === 'FPV') {
      this._updateFPV(state, dt);
    } else if (this.mode === 'DRONE') {
      this._updateDrone(state, dt, bearState);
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
   * Frameless live start screen: smooth valley flyover behind the title logo.
   */
  _updateTitleFlyover(dt) {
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
   * - Stays tightly ~3.9-4.6m behind skier at ANY speed
   * - Blind-crest lag floats upward offset a beat on steep rollovers
   * - Sightline anti-occlusion guard keeps intermediate snow rollers from hiding the skier
   */
  _updateChase(state, dt) {
    this.skier.setViewMode('CHASE');
    const fwdX = -Math.sin(state.heading);
    const fwdZ = -Math.cos(state.heading);
    const rightX = Math.cos(state.heading);
    const rightZ = -Math.sin(state.heading);

    // Detect sudden steep dropoff (blind crest)
    this.terrain.getNormal(state.x + fwdX * 14, state.z + fwdZ * 14, this._aheadN);
    const currPitch = -Math.atan2(state.normal.z, state.normal.y);
    const aheadPitch = -Math.atan2(this._aheadN.z, this._aheadN.y);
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

    // Damp LOCAL offsets (never world coordinates)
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

    if (this._transitionTimer > 0) {
      this._desiredRelPos.set(camX - state.x, camY - state.y, camZ - state.z);
      this._relPos.lerp(this._desiredRelPos, 1 - Math.exp(-8.5 * dt));
      this._pos.set(state.x + this._relPos.x, state.y + this._relPos.y, state.z + this._relPos.z);
    } else {
      this._pos.set(camX, camY, camZ);
    }

    // Multi-frequency high-speed ground rumble when grounded above 45 km/h
    if (!state.crashed && state.grounded && state.speedKmh > 45) {
      const vib = Math.pow((state.speedKmh - 45) / 95, 1.7) * 0.055;
      this._pos.x += (Math.sin(this._shakePhase * 31.3) + Math.sin(this._shakePhase * 52.7) * 0.45) * vib * 0.65;
      this._pos.y += (Math.cos(this._shakePhase * 39.1) + Math.sin(this._shakePhase * 61.9) * 0.45) * vib;
    }

    this._enforceGroundClearance(1.25);
    this._enforceSightline(state.x, state.y, state.z);
    this._relPos.set(this._pos.x - state.x, this._pos.y - state.y, this._pos.z - state.z);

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
   * Lightweight High-Altitude Quarter-View Drone Cam (zero extra render pass, pure offset lerp):
   * - Frames both skier and chasing bear cleanly from above and diagonally to the side
   * - Uses skier-relative offset lerping so high-speed descents never lag behind
   */
  _updateDrone(state, dt, bearState = null) {
    this.skier.setViewMode('DRONE');
    const hasBear = Boolean(
      bearState && bearState.enabled && bearState.group?.visible && !bearState.caught && !state.crashed
    );

    const dxC = state.x - this.terrain.getCourseCenter(state.z);
    if (dxC > 5.0) this._droneSideSign = -1;
    else if (dxC < -5.0) this._droneSideSign = 1;

    let desiredX;
    let desiredY;
    let desiredZ;
    let lookX;
    let lookY;
    let lookZ;
    let gap = 0;

    if (hasBear) {
      gap = Math.max(4, Math.min(42, bearState.gap ?? Math.hypot(bearState.x - state.x, bearState.z - state.z)));
      lookX = state.x * 0.64 + bearState.x * 0.36;
      lookY = (state.y + 0.9) * 0.64 + (bearState.y + 1.1) * 0.36;
      lookZ = state.z * 0.64 + bearState.z * 0.36;

      const dx = state.x - bearState.x;
      const dz = state.z - bearState.z;
      const len = Math.hypot(dx, dz) || 1;
      const axX = dx / len;
      const axZ = dz / len;
      const perpX = -axZ;
      const perpZ = axX;

      const behindBear = 5.5 + Math.min(6.0, gap * 0.18);
      const sideOff = this._droneSideSign * (7.5 + Math.min(4.8, gap * 0.14));
      const upOff = 11.5 + Math.min(7.0, gap * 0.22);

      desiredX = bearState.x - axX * behindBear + perpX * sideOff;
      desiredZ = bearState.z - axZ * behindBear + perpZ * sideOff;
      desiredY = Math.max(state.y, bearState.y) + upOff;
    } else {
      const fwdX = -Math.sin(state.heading);
      const fwdZ = -Math.cos(state.heading);
      const rightX = Math.cos(state.heading);
      const rightZ = -Math.sin(state.heading);
      desiredX = state.x - fwdX * 11.0 + rightX * (this._droneSideSign * 7.5);
      desiredZ = state.z - fwdZ * 11.0 + rightZ * (this._droneSideSign * 7.5);
      desiredY = state.y + 12.2;
      lookX = state.x + fwdX * 7.0;
      lookY = state.y + 0.6;
      lookZ = state.z + fwdZ * 7.0;
    }

    this._desiredRelPos.set(desiredX - state.x, desiredY - state.y, desiredZ - state.z);
    this._relPos.lerp(this._desiredRelPos, 1 - Math.exp(-5.5 * dt));
    this._pos.set(state.x + this._relPos.x, state.y + this._relPos.y, state.z + this._relPos.z);

    this._enforceGroundClearance(2.4);
    this._enforceSightline(state.x, state.y, state.z);

    this._desiredLook.set(lookX, lookY, lookZ);
    this._lookAt.lerp(this._desiredLook, 1 - Math.exp(-10 * dt));

    const speedRatio = Math.min(state.speedKmh / 145, 1.0);
    const boostFov = (state.boostIntensity || 0) * 10.0;
    const gapFov = hasBear ? Math.min(6, Math.max(0, (gap - 16) * 0.25)) : 0;
    const targetFov = Math.min(78, 62 + speedRatio * 8 + gapFov + this._fovPunch + boostFov);
    this._fov = damp(this._fov, targetFov, 5.5, dt);

    const targetRoll = state.crashed ? 0 : -state.edgeAngle * 0.08;
    this._roll = damp(this._roll, targetRoll, 6.0, dt);

    this.camera.position.copy(this._pos);
    this.camera.fov = this._fov;
    this.camera.updateProjectionMatrix();
    this._applyLookWithRoll(this._lookAt, this._roll);
  }

  /**
   * Line-of-Sight Anti-Occlusion Guard: lifts camera vertically if any snow roller between
   * camera and skier would obstruct the skier.
   */
  _enforceSightline(skierX, skierY, skierZ) {
    const targetY = skierY + 0.9;
    let maxLift = 0;
    for (let i = 0; i < SIGHTLINE_SAMPLES.length; i++) {
      const t = SIGHTLINE_SAMPLES[i];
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

  /**
   * Rearview PiP Mirror Camera (rendered via existing renderer into offscreen RT + scissor blit).
   * Tracks the pursuing grizzly cleanly with anti-occlusion crest/tree lift & telephoto zoom.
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

      // 3-point anti-occlusion check using module-level SIGHTLINE_SAMPLES
      let maxLift = 0;
      for (let i = 0; i < SIGHTLINE_SAMPLES.length; i++) {
        const t = SIGHTLINE_SAMPLES[i];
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
}
