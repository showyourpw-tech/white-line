import * as THREE from 'three';
import { ENV_PRESETS } from './shader.js';

const PB_STORAGE_KEY = 'whiteline_pb_v1';

export function loadPersonalBest() {
  try {
    const raw = localStorage.getItem(PB_STORAGE_KEY);
    if (!raw) return { bestDistance: 0, bestSpeed: 0 };
    const parsed = JSON.parse(raw);
    return {
      bestDistance: Math.max(0, Number(parsed.bestDistance) || 0),
      bestSpeed: Math.max(0, Number(parsed.bestSpeed) || 0)
    };
  } catch {
    return { bestDistance: 0, bestSpeed: 0 };
  }
}

export function savePersonalBest(pb) {
  try {
    localStorage.setItem(
      PB_STORAGE_KEY,
      JSON.stringify({
        bestDistance: Math.round(pb.bestDistance),
        bestSpeed: Math.round(pb.bestSpeed)
      })
    );
  } catch {
    // Ignore storage quota or private mode failures
  }
}

export class SkiPhysics {
  constructor(terrain, callbacks = {}) {
    this.terrain = terrain;
    this.callbacks = callbacks;
    this.pb = loadPersonalBest();
    this.preset = ENV_PRESETS[0];
    this.mapId = 'SUNRISE_RIDGE';

    this.normal = new THREE.Vector3(0, 1, 0);
    this._passedGates = new Set();
    this._nearMissIds = new Set();
    this._lastZ = 0;

    this.reset();
  }

  setMap(mapId) {
    if (mapId === 'GLACIER_RIVER') this.mapId = 'GLACIER_RIVER';
    else if (mapId === 'TWILIGHT_SUMMIT') this.mapId = 'TWILIGHT_SUMMIT';
    else this.mapId = 'SUNRISE_RIDGE';
  }

  applyPreset(preset) {
    if (!preset) return;
    this.preset = preset;
  }

  continueEndless() {
    this.finished = false;
    this.endlessMode = true;
    const fwdX = -Math.sin(this.heading);
    const fwdZ = -Math.cos(this.heading);
    const resumeSpd = Math.max(this.speed, 16.0);
    this.vx = fwdX * resumeSpd;
    this.vz = fwdZ * resumeSpd;
    this.speed = resumeSpd;
    this.speedKmh = resumeSpd * 3.6;
  }

  reset(options = {}) {
    this.x = 0;
    this.z = 0;
    this.y = this.terrain.getHeight(0, 0);
    this.terrain.getNormal(0, 0, this.normal);

    const startSpd = this.preset?.startSpeed ?? 11.0;
    this.vx = 0;
    this.vy = 0;
    this.vz = -startSpd; // Crisp initial drop push-off
    this.heading = 0; // 0 = straight downhill (-Z)
    this.edgeAngle = 0; // -1 left, +1 right

    this.speed = startSpd;
    this.speedKmh = this.speed * 3.6;
    this.distance = 0;
    this.topSpeedKmh = 0;
    this.runTime = 0;
    this.surface = this.terrain.getSurfaceType ? this.terrain.getSurfaceType(0, 0) : 'snow';
    this.biomeIndex = 0;
    this.endlessMode = Boolean(options?.endlessMode);
    this.tutorialMode = Boolean(options?.tutorialMode);
    this._lastEndlessMilestone = 0;
    const initialBiome = this.terrain.getBiomeAtDistance ? this.terrain.getBiomeAtDistance(0)?.biome : null;
    this.biomeName = initialBiome?.name || (this.mapId === 'GLACIER_RIVER' ? 'GLACIER RIVER' : 'SUNRISE RIDGE');
    this.finished = false;

    this.grounded = true;
    this.airTime = 0;
    this.heightAboveGround = 0;
    this.peakAirHeight = 0;
    this.coyoteTimer = 0.12;
    this.jumpBufferTimer = 0;
    this._airPopCooldown = 0;
    this._airSteerHold = 0;
    this._airSteerDir = 0;

    this.isTucking = false;
    this.isSliding = false;
    this.landingImpact = 0;

    this.crashed = false;
    this.crashTime = 0;
    this.crashSpin = 1;
    this.crashReason = 'WIPEOUT';
    this.newPb = false;

    // Adrenaline / Near-Miss combo & slow-mo
    this.combo = 1;
    this.maxCombo = 1;
    this.comboTimer = 0;
    this.slowMoTimer = 0;
    this.timeScale = 1.0;

    // FC Online-style Air Tricks (Shift + Direction)
    this.activeTrick = null; // 'SPIN_L' | 'SPIN_R' | 'GRAB' | 'BACKFLIP' | null
    this.trickName = '';
    this.trickAngleY = 0;
    this.trickAngleX = 0;
    this.trickGrabBlend = 0;
    this.trickProgress = 0;
    this.airTrickPoints = 0;
    this.trickScore = 0;
    this.distanceScore = 0;
    this.bonusScore = 0;
    this.score = 0;
    this.wobbleTimer = 0;
    this._trickCommitted = false;
    this._hadTrickThisAir = false;

    // Boost system (~1.25x top speed & gauge)
    this.boostTimer = 0;
    this.boostIntensity = 0;
    this.boostGauge = 0;

    this._passedGates.clear();
    this._nearMissIds.clear();
    this._lastZ = 0;
    this._lastPbSaveDist = 0;
  }

  logDownhillCheck() {
    if (!import.meta.env?.DEV) return;
    this.terrain.getNormal(0, 0, this.normal);
    const g = 26.5 * (this.preset?.gravityScale ?? 1.0);
    console.log('[WHITE LINE] Downhill gravity check:', {
      preset: this.preset?.name,
      z: this.z,
      heightAt0: Number(this.terrain.getHeight(0, 0).toFixed(2)),
      heightAtMinus40: Number(this.terrain.getHeight(0, -40).toFixed(2)),
      normalZ: Number(this.normal.z.toFixed(3)),
      gSlopeZ: Number((g * this.normal.y * this.normal.z).toFixed(2))
    });
  }

  /**
   * Real-time tick for slow-motion decay so 0.18s slow-mo feels exact in wall time.
   */
  tickRealTime(rawDt) {
    if (this.slowMoTimer > 0) {
      this.slowMoTimer = Math.max(0, this.slowMoTimer - rawDt);
      this.timeScale = this.slowMoTimer > 0 ? 0.78 : 1.0;
    } else {
      this.timeScale = 1.0;
    }
  }

  step(input, dt) {
    this.landingImpact = Math.max(0, this.landingImpact - dt * 5.0);

    if (this.crashed) {
      this.crashTime += dt;
      // Gently bleed horizontal momentum after crash
      const drag = Math.exp(-3.2 * dt);
      this.vx *= drag;
      this.vz *= drag;
      this.x += this.vx * dt;
      this.z += this.vz * dt;
      const gY = this.terrain.getHeight(this.x, this.z);
      this.vy -= 24.0 * dt;
      this.y += this.vy * dt;
      if (this.y < gY + 0.08) {
        this.y = gY + 0.08;
        this.vy = Math.abs(this.vy) * 0.18;
      }
      this.speed = Math.hypot(this.vx, this.vz);
      this.speedKmh = this.speed * 3.6;
      return;
    }

    if (this.finished) {
      const drag = Math.exp(-1.55 * dt);
      this.vx *= drag;
      this.vz *= drag;
      this.x += this.vx * dt;
      this.z += this.vz * dt;
      this.terrain.getNormal(this.x, this.z, this.normal);
      this.y = this.terrain.getHeight(this.x, this.z);
      this.vy = 0;
      this.grounded = true;
      this.edgeAngle *= Math.exp(-4.0 * dt);
      this.speed = Math.hypot(this.vx, this.vz);
      this.speedKmh = this.speed * 3.6;
      return;
    }

    this.runTime += dt;
    if (this._airPopCooldown > 0) {
      this._airPopCooldown = Math.max(0, this._airPopCooldown - dt);
    }
    this.surface = this.terrain.getSurfaceType ? this.terrain.getSurfaceType(this.x, this.z) : 'snow';

    // Combo & wobble / boost timers
    if (this.comboTimer > 0) {
      this.comboTimer = Math.max(0, this.comboTimer - dt);
      if (this.comboTimer === 0 && this.combo > 1) {
        this.combo = 1;
      }
    }
    if (this.wobbleTimer > 0) {
      this.wobbleTimer = Math.max(0, this.wobbleTimer - dt);
    }
    if (this.boostTimer > 0) {
      this.boostTimer = Math.max(0, this.boostTimer - dt);
    }
    this.boostIntensity += ((this.boostTimer > 0 ? 1 : 0) - this.boostIntensity) * (1 - Math.exp(-7.5 * dt));
    this.boostGauge = Math.max(0, Math.min(1, this.boostTimer / 3.6));

    // Inputs
    const steerInput = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const wantShift = Boolean(input.shift);
    this.isTucking = Boolean(input.tuck) && !input.slide;
    this.isSliding = Boolean(input.slide);

    if (input.jumpPressed) {
      this.jumpBufferTimer = 0.13;
    } else {
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    }

    const isGlacier = this.mapId === 'GLACIER_RIVER';
    const isIce = this.surface === 'ice';

    // Edge carving feel (slightly smoother wide carving arcs on ice)
    const targetEdge = steerInput;
    const edgeRate = this.grounded
      ? (isIce ? (steerInput !== 0 ? 8.2 : 6.8) : (steerInput !== 0 ? 9.5 : 8.5))
      : 3.5;
    this.edgeAngle += (targetEdge - this.edgeAngle) * (1 - Math.exp(-edgeRate * dt));

    // Heading turn rate (sharper during power slide, responsive carving at speed)
    const speedFactor = 0.72 + Math.min(this.speed / 28, 0.55);
    const turnAuthority = this.grounded
      ? (this.isSliding ? 2.55 : (this.isTucking ? 1.48 : 2.15))
      : 0.75;
    this.heading -= this.edgeAngle * turnAuthority * speedFactor * dt;
    this.heading = Math.max(-1.16, Math.min(1.16, this.heading));

    // Gently keep skier from heading uphill if idle near edge
    if (steerInput === 0 && Math.abs(this.heading) > 0.85 && this.grounded) {
      this.heading *= Math.exp(-0.8 * dt);
    }

    // Terrain normal under skier
    this.terrain.getNormal(this.x, this.z, this.normal);

    const gScale = this.preset?.gravityScale ?? 1.0;
    const dScale = this.preset?.dragScale ?? 1.0;
    const sScale = this.preset?.maxSpeedScale ?? 1.0;
    const g = 26.5 * gScale;
    const fwdX = -Math.sin(this.heading);
    const fwdZ = -Math.cos(this.heading);
    const rightX = Math.cos(this.heading);
    const rightZ = -Math.sin(this.heading);

    // Map/surface tuning: fast glassy ice center (controlled <= 215 km/h) vs snowy banks
    const iceAccelMult = isGlacier ? (isIce ? 1.06 : 0.84) : (isIce ? 1.05 : 1.0);
    const surfSpeedMult = isGlacier ? (isIce ? 1.08 : 0.68) : (isIce ? 1.04 : 1.0);
    const surfDragMult = isGlacier && isIce ? 0.84 : (isIce ? 0.90 : 1.0);

    if (this.grounded) {
      this.coyoteTimer = 0.12;

      // Project gravity onto the slope surface (downslope acceleration!)
      const dotGN = -g * this.normal.y;
      const gSlopeX = -dotGN * this.normal.x * iceAccelMult;
      const gSlopeZ = -dotGN * this.normal.z * iceAccelMult;

      this.vx += gSlopeX * dt;
      this.vz += gSlopeZ * dt;

      // Extra subtle alpine tuck propulsion & slight natural minimum glide
      if (this.isTucking) {
        this.vx += fwdX * (7.2 * gScale * iceAccelMult) * dt;
        this.vz += fwdZ * (7.2 * gScale * iceAccelMult) * dt;
      } else if (!this.isSliding && this.speed < 18.0 * sScale * surfSpeedMult) {
        this.vx += fwdX * (4.6 * gScale * iceAccelMult) * dt;
        this.vz += fwdZ * (4.6 * gScale * iceAccelMult) * dt;
      }

      // Boost forward thrust (clamped smoothly to absolute map top speed)
      if (this.boostTimer > 0) {
        const boostAccel = 11.5 * gScale * this.boostIntensity;
        this.vx += fwdX * boostAccel * dt;
        this.vz += fwdZ * boostAccel * dt;
      }

      // Decompose horizontal velocity into ski forward & lateral axes
      const vFwd = this.vx * fwdX + this.vz * fwdZ;
      const vLat = this.vx * rightX + this.vz * rightZ;

      // Carving grip: crisp on snow, smooth sweeping drift on ice!
      const latGrip = isGlacier && isIce
        ? (this.isSliding ? 2.1 : 5.4)
        : (isIce ? (this.isSliding ? 2.4 : 6.8) : (this.isSliding ? 3.2 : 8.8));
      const newVLat = vLat * Math.exp(-latGrip * dt);

      // Drag scaled by preset, surface & boost (+ progressive high-speed aero drag)
      let aeroDrag = (this.isTucking ? 0.0038 : 0.0062) * dScale * surfDragMult;
      if (vFwd > 42) aeroDrag += (vFwd - 42) * 0.00045;
      if (isGlacier && !isIce) aeroDrag += 0.010;
      if (this.boostTimer > 0) aeroDrag *= 0.72;
      if (this.isSliding) aeroDrag += 0.045;
      const snowBankDrag = isGlacier && !isIce ? 0.36 : 0;
      const edgeDrag = Math.abs(this.edgeAngle) * (isIce ? 0.09 : 0.14) + (this.isSliding ? 1.55 : 0) + snowBankDrag;
      const speedLoss = (aeroDrag * vFwd * Math.abs(vFwd) + edgeDrag * vFwd) * dt;
      let newVFwd = Math.max(0, vFwd - speedLoss);
      if (this.tutorialMode) {
        if (this.isSliding) {
          newVFwd = Math.max(5.5, newVFwd);
        } else if (!this.isTucking && newVFwd < 10.0) {
          newVFwd = 10.0;
        }
      }

      this.vx = fwdX * newVFwd + rightX * newVLat;
      this.vz = fwdZ * newVFwd + rightZ * newVLat;

      // Enforce top speed cap (~200 km/h ALPINE_PEAK, ~215 km/h GLACIER_RIVER ice)
      const horizSpeed = Math.hypot(this.vx, this.vz);
      const maxSpeed = this._getMaxSpeed(isGlacier, isIce, sScale, surfSpeedMult);
      if (horizSpeed > maxSpeed) {
        const s = maxSpeed / horizSpeed;
        this.vx *= s;
        this.vz *= s;
      }
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
      this.airTime += dt;
      // Heavier realistic alpine air gravity (0.6-1.1s crisp backcountry arcs)
      const airG = 35.5 * gScale;
      this.vy -= airG * dt;
      // Mild air drag + hard ceiling so midair boosts never exceed map cap
      const airDrag = Math.exp(-0.08 * dt);
      this.vx *= airDrag;
      this.vz *= airDrag;
      const absCap = isGlacier ? (isIce ? 59.72 : 34.0) : 55.55;
      const airHoriz = Math.hypot(this.vx, this.vz);
      if (airHoriz > absCap) {
        const s = absCap / airHoriz;
        this.vx *= s;
        this.vz *= s;
      }

      // Intuitive Air Tricks: Shift+Dir OR hold A/D (360° Spin), W/Space (Grab) while airborne
      if (this.airTime > 0.04) {
        const steerDir = input.left ? 1 : (input.right ? -1 : 0);
        if (steerDir !== 0) {
          if (steerDir === this._airSteerDir) this._airSteerHold += dt;
          else {
            this._airSteerDir = steerDir;
            this._airSteerHold = dt;
          }
        } else {
          this._airSteerDir = 0;
          this._airSteerHold = 0;
        }

        if (!this.activeTrick) {
          const spinHold = this.tutorialMode ? 0.08 : 0.14;
          if (input.left && (wantShift || this._airSteerHold >= spinHold)) {
            this.activeTrick = 'SPIN_L';
            this.trickName = '360 SPIN';
            this.airTrickPoints = 500;
            this._trickCommitted = true;
            this._hadTrickThisAir = true;
            this.callbacks.onTrickStart?.(this.trickName, this.airTrickPoints);
          } else if (input.right && (wantShift || this._airSteerHold >= spinHold)) {
            this.activeTrick = 'SPIN_R';
            this.trickName = '360 SPIN';
            this.airTrickPoints = 500;
            this._trickCommitted = true;
            this._hadTrickThisAir = true;
            this.callbacks.onTrickStart?.(this.trickName, this.airTrickPoints);
          } else if (wantShift && input.slide) {
            this.activeTrick = 'BACKFLIP';
            this.trickName = 'BACKFLIP';
            this.airTrickPoints = 750;
            this._trickCommitted = true;
            this._hadTrickThisAir = true;
            this.callbacks.onTrickStart?.(this.trickName, this.airTrickPoints);
          } else if (
            (wantShift && input.tuck) ||
            (this.airTime >= 0.12 && (input.tuck || (input.jumpHeld && this.airTime >= 0.22)))
          ) {
            this.activeTrick = 'GRAB';
            this.trickName = 'GRAB';
            this.airTrickPoints = 450;
            this._trickCommitted = true;
            this._hadTrickThisAir = true;
            this.callbacks.onTrickStart?.(this.trickName, this.airTrickPoints);
          }
        }

        if (this.activeTrick === 'SPIN_L' || this.activeTrick === 'SPIN_R') {
          const dir = this.activeTrick === 'SPIN_L' ? 1 : -1;
          const holdingDir = this.activeTrick === 'SPIN_L' ? input.left : input.right;
          const absAng = Math.abs(this.trickAngleY);
          const rev = Math.PI * 2;
          const canDouble = this.heightAboveGround > 2.2 || this.vy > 1.5;
          if (absAng < rev) {
            this.trickAngleY += dir * 15.0 * dt;
            if (Math.abs(this.trickAngleY) >= rev && (!holdingDir || !canDouble)) {
              this.trickAngleY = dir * rev;
            }
          } else if (holdingDir && canDouble) {
            this.trickAngleY += dir * 15.0 * dt;
          } else if (absAng < rev * 1.45) {
            this.trickAngleY += (dir * rev - this.trickAngleY) * (1 - Math.exp(-20 * dt));
          } else if (absAng > rev * 1.55) {
            this.trickAngleY += (dir * rev * 2 - this.trickAngleY) * (1 - Math.exp(-20 * dt));
          }
          const revs = Math.abs(this.trickAngleY) / rev;
          this.trickProgress = revs;
          if (revs >= 1.65 && this.trickName !== '720 SPIN') {
            this.trickName = '720 SPIN';
            this.airTrickPoints = 1100;
            this.callbacks.onTrickStart?.(this.trickName, this.airTrickPoints);
          }
        } else if (this.activeTrick === 'BACKFLIP') {
          const holdingFlip = wantShift && input.slide;
          const rev = Math.PI * 2;
          const canDouble = this.heightAboveGround > 2.4 || this.vy > 1.8;
          if (this.trickAngleX < rev) {
            this.trickAngleX += 14.5 * dt;
            if (this.trickAngleX >= rev && (!holdingFlip || !canDouble)) {
              this.trickAngleX = rev;
            }
          } else if (holdingFlip && canDouble) {
            this.trickAngleX += 14.5 * dt;
          } else if (this.trickAngleX < rev * 1.45) {
            this.trickAngleX += (rev - this.trickAngleX) * (1 - Math.exp(-20 * dt));
          } else if (this.trickAngleX > rev * 1.55) {
            this.trickAngleX += (rev * 2 - this.trickAngleX) * (1 - Math.exp(-20 * dt));
          }
          const revs = this.trickAngleX / rev;
          this.trickProgress = revs;
          if (revs >= 1.65 && this.trickName !== 'DOUBLE FLIP') {
            this.trickName = 'DOUBLE FLIP';
            this.airTrickPoints = 1400;
            this.callbacks.onTrickStart?.(this.trickName, this.airTrickPoints);
          }
        } else if (this.activeTrick === 'GRAB') {
          const holdingGrab = input.tuck || (input.jumpHeld && this.airTime >= 0.22);
          this.trickProgress = Math.min(1, this.trickProgress + dt * 2.8);
          const targetGrab = holdingGrab ? 1.0 : 0.0;
          const rate = holdingGrab ? 12.0 : 10.0;
          this.trickGrabBlend += (targetGrab - this.trickGrabBlend) * (1 - Math.exp(-rate * dt));
        }
      }
    }

    // Jump execution (coyote time + jump buffer) — crisp, grounded backcountry pop
    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
      this.jumpBufferTimer = 0;
      this.coyoteTimer = 0;
      this.grounded = false;
      this.airTime = 0.01;
      const pop = (this.tutorialMode ? 8.2 : 6.2) + Math.min(this.speed * 0.055, 1.8);
      this.vy = Math.max(this.vy * 0.35, -1.5) + pop;
      this.callbacks.onJump?.();
    }

    // Integrate position
    this._lastZ = this.z;
    this.x += this.vx * dt;
    this.z += this.vz * dt;
    this.y += this.vy * dt;

    // Softly guide skier back inside extreme outer canyon cliffs so they stay in playable valley
    const courseC = this.terrain.getCourseCenter(this.z);
    const maxOffset = this.terrain.getCorridorHalfWidth(this.z) + 26;
    if (this.x < courseC - maxOffset) {
      this.x = courseC - maxOffset;
      this.vx = Math.abs(this.vx) * 0.4;
      this.heading = Math.min(this.heading, -0.25);
    } else if (this.x > courseC + maxOffset) {
      this.x = courseC + maxOffset;
      this.vx = -Math.abs(this.vx) * 0.4;
      this.heading = Math.max(this.heading, 0.25);
    }

    // Ground contact & automatic blind-crest / kicker rollover launch!
    const groundY = this.terrain.getHeight(this.x, this.z);
    this.heightAboveGround = Math.max(0, this.y - groundY);

    if (this.grounded) {
      const slopeFollowVy =
        (-this.normal.x * this.vx - this.normal.z * this.vz) / Math.max(0.25, this.normal.y);
      const dropGap = groundY - this.y;

      // Two-tier convex launch: kickers launch crisply; small ordinary moguls stay grounded or subtly unweight
      let popped = false;
      if (this._airPopCooldown <= 0 && this.speed > 18.0) {
        const dirX = this.vx / this.speed;
        const dirZ = this.vz / this.speed;
        const sampleD = 2.2;
        const hAhead = this.terrain.getHeight(this.x + dirX * sampleD, this.z + dirZ * sampleD);
        const hBehind = this.terrain.getHeight(this.x - dirX * sampleD, this.z - dirZ * sampleD);
        const conv = (2.0 * groundY - hAhead - hBehind) / (sampleD * sampleD);
        const centripetal = this.speed * this.speed * conv;
        const inKicker = this.terrain.isJumpZone(this.z);

        if (inKicker && conv > 0.032 && centripetal > g * 1.15) {
          this.grounded = false;
          this.airTime = 0.02;
          this._airPopCooldown = 0.55;
          const bonusPop = Math.max(0.8, Math.min(3.8, (centripetal - g * 1.15) * 0.09 + 0.6));
          this.y = groundY + 0.14;
          this.vy = Math.min(5.8, Math.max(slopeFollowVy + bonusPop, 1.8));
          this.heightAboveGround = 0.14;
          this.peakAirHeight = 0.14;
          popped = true;
        } else if (!inKicker && conv > 0.068 && centripetal > g * 1.85) {
          this.grounded = false;
          this.airTime = 0.02;
          this._airPopCooldown = 0.55;
          const bonusPop = Math.min(1.5, (centripetal - g * 1.85) * 0.04);
          this.y = groundY + 0.08;
          this.vy = Math.min(2.2, slopeFollowVy + bonusPop);
          this.heightAboveGround = 0.08;
          this.peakAirHeight = 0.08;
          popped = true;
        }
      }

      if (!popped) {
        // Fallback steep drop rollover launch
        if (this._airPopCooldown <= 0 && this.y > groundY + 0.65 && slopeFollowVy < this.vy - 5.8 && this.speed > 21) {
          this.grounded = false;
          this.airTime = 0.02;
          this._airPopCooldown = 0.55;
          this.heightAboveGround = this.y - groundY;
          this.peakAirHeight = this.heightAboveGround;
        } else if (dropGap > -0.75) {
          this.y = groundY;
          this.vy = slopeFollowVy;
          this.heightAboveGround = 0;
        } else {
          this.grounded = false;
          this.airTime = 0.02;
        }
      }
    } else {
      this.peakAirHeight = Math.max(this.peakAirHeight, this.heightAboveGround);
      if (this.y <= groundY) {
        // Touchdown! Compute impact relative to terrain normal
        this.terrain.getNormal(this.x, this.z, this.normal);
        const relVelNormal = -(this.vx * this.normal.x + this.vy * this.normal.y + this.vz * this.normal.z);
        const impact = Math.max(0.18, Math.min(1.8, relVelNormal / 12.5));

        this.y = groundY;
        this.heightAboveGround = 0;
        const slopeFollowVy =
          (-this.normal.x * this.vx - this.normal.z * this.vz) / Math.max(0.25, this.normal.y);
        this.vy = slopeFollowVy;
        this.grounded = true;
        this.landingImpact = impact;
        this._airPopCooldown = 0.55;
        this._airSteerHold = 0;
        this._airSteerDir = 0;

        // Evaluate air trick landing (STOMP vs WOBBLE) and always hard-reset rotations!
        if (this.activeTrick) {
          const wrapPi = (a) => {
            let w = a % (Math.PI * 2);
            if (w > Math.PI) w -= Math.PI * 2;
            if (w < -Math.PI) w += Math.PI * 2;
            return w;
          };
          let stomped = false;
          if (this.activeTrick === 'SPIN_L' || this.activeTrick === 'SPIN_R') {
            const err = Math.abs(wrapPi(this.trickAngleY));
            stomped = Math.abs(this.trickAngleY) >= Math.PI * 1.35 && err <= 0.92;
          } else if (this.activeTrick === 'BACKFLIP') {
            const err = Math.abs(wrapPi(this.trickAngleX));
            stomped = Math.abs(this.trickAngleX) >= Math.PI * 1.35 && err <= 0.92;
          } else if (this.activeTrick === 'GRAB') {
            stomped = this.trickProgress >= 0.32;
          }

          if (stomped) {
            const pts = Math.round(this.airTrickPoints * (1 + (this.combo - 1) * 0.25));
            this.trickScore += pts;
            this.bonusScore += pts;
            this.score = this.distanceScore + this.bonusScore;
            this.triggerBoost(1.85);
            this.callbacks.onTrickLand?.('STOMP', this.trickName, pts);
          } else {
            this.wobbleTimer = 0.68;
            this.vx *= 0.82;
            this.vz *= 0.82;
            this.callbacks.onTrickLand?.('WOBBLE', this.trickName, 0);
          }

          this.activeTrick = null;
          this.trickName = '';
          this.trickAngleX = 0;
          this.trickAngleY = 0;
          this.trickGrabBlend = 0;
          this.trickProgress = 0;
          this.airTrickPoints = 0;
          this._trickCommitted = false;
        }

        if (this.airTime > 0.14) {
          let airPts = 0;
          let cleanLanding = false;
          if (this.airTime >= 0.42 && !this._hadTrickThisAir) {
            airPts = Math.round(this.airTime * 120);
            this.bonusScore += airPts;
            this.score = this.distanceScore + this.bonusScore;
            this.triggerBoost(0.75);
            cleanLanding = true;
          }
          this.callbacks.onLanding?.(impact, this.airTime, airPts, cleanLanding);
        }
        this._hadTrickThisAir = false;
        this.airTime = 0;
        this.peakAirHeight = 0;
      }
    }

    // Derived telemetry
    this.speed = Math.hypot(this.vx, this.vz);
    this.speedKmh = this.speed * 3.6;
    if (this.tutorialMode) {
      this.distance = Math.max(this.distance, -this.z);
      return;
    }
    this.distance = Math.max(this.distance, -this.z);
    this.distanceScore = Math.floor(this.distance);
    this.score = this.distanceScore + this.bonusScore;
    if (this.speedKmh > this.topSpeedKmh) {
      this.topSpeedKmh = this.speedKmh;
    }

    // Biome progression on SUNRISE_RIDGE, TWILIGHT_SUMMIT, and all Endless Mode courses
    if ((this.endlessMode || this.mapId === 'SUNRISE_RIDGE' || this.mapId === 'TWILIGHT_SUMMIT') && this.terrain.getBiomeAtDistance) {
      const { index, biome } = this.terrain.getBiomeAtDistance(this.distance);
      if (index !== this.biomeIndex) {
        this.biomeIndex = index;
        this.biomeName = biome.name;
        this.callbacks.onBiomeChange?.(biome, index);
      }
    }

    // Track PB live (save throttled every 100m or on crash/finish)
    if (this.distance > this.pb.bestDistance) {
      this.pb.bestDistance = this.distance;
      this.newPb = true;
    }
    if (this.topSpeedKmh > this.pb.bestSpeed) {
      this.pb.bestSpeed = this.topSpeedKmh;
      this.newPb = true;
    }
    if (this.distance - this._lastPbSaveDist >= 100) {
      this._lastPbSaveDist = this.distance;
      savePersonalBest(this.pb);
    }

    // Endless Mode 2,000m milestone celebration
    if (this.endlessMode && !this.crashed) {
      const milestone = Math.floor(this.distance / 2000) * 2000;
      if (milestone >= 2000 && milestone > this._lastEndlessMilestone) {
        this._lastEndlessMilestone = milestone;
        this.callbacks.onEndlessMilestone?.(milestone);
      }
    }

    // 2,000m Basecamp Finish trigger (Tour Mode only)
    if (!this.endlessMode && !this.finished && !this.crashed && this.distance >= 2000) {
      this.finished = true;
      savePersonalBest(this.pb);
      this.callbacks.onFinish?.({
        dist: this.distance,
        topSpeed: this.topSpeedKmh,
        maxCombo: this.maxCombo,
        newPb: this.newPb,
        score: this.score,
        runTime: this.runTime
      });
      return;
    }

    this._checkCheckpoints();
    this._checkObstacles();
  }

  _getMaxSpeed(isGlacier, isIce, sScale, surfSpeedMult) {
    if (this.tutorialMode) {
      return this.isTucking ? 42.0 : 32.0;
    }
    let absCap = 55.55; // 200 km/h Stage 1 & Stage 3 snow
    if (isGlacier) {
      absCap = isIce ? 59.72 : 34.0; // 215 km/h Stage 2 Glacier ice, slower snowbank
    } else if (this.mapId === 'TWILIGHT_SUMMIT' && isIce) {
      absCap = 57.78; // 208 km/h Stage 3 ice patches
    }
    const baseCap = (this.isTucking ? 45.0 : 37.0) * sScale * surfSpeedMult;
    const boostMult = 1 + 0.16 * this.boostIntensity;
    return Math.min(absCap, baseCap * boostMult);
  }

  triggerBoost(duration = 2.0) {
    if (this.crashed || this.finished) return;
    const wasActive = this.boostTimer > 0.15;
    this.boostTimer = Math.min(3.6, this.boostTimer + duration);
    this.boostGauge = Math.max(0, Math.min(1, this.boostTimer / 3.6));

    // Punchy forward surge along heading, clamped safely to map top speed cap
    const fwdX = -Math.sin(this.heading);
    const fwdZ = -Math.cos(this.heading);
    const isGlacier = this.mapId === 'GLACIER_RIVER';
    const isIce = this.surface === 'ice';
    let absCap = 55.55;
    if (isGlacier) {
      absCap = isIce ? 59.72 : 34.0;
    } else if (this.mapId === 'TWILIGHT_SUMMIT' && isIce) {
      absCap = 57.78;
    }
    this.vx += fwdX * 3.6;
    this.vz += fwdZ * 3.6;
    const hSpd = Math.hypot(this.vx, this.vz);
    if (hSpd > absCap) {
      const s = absCap / hSpd;
      this.vx *= s;
      this.vz *= s;
    }
    this.speed = Math.hypot(this.vx, this.vz);
    this.speedKmh = this.speed * 3.6;

    this.callbacks.onBoost?.(!wasActive, this.boostTimer);
  }

  _checkCheckpoints() {
    const gates = this.terrain.getActiveGates();
    for (const gate of gates) {
      if (!gate.group.visible || this._passedGates.has(gate.gateIndex)) continue;
      if (this._lastZ >= gate.z && this.z < gate.z) {
        if (Math.abs(this.x - gate.centerX) <= gate.halfSpan + 1.4) {
          this._passedGates.add(gate.gateIndex);
          this.combo = Math.min(25, this.combo + 1);
          this.maxCombo = Math.max(this.maxCombo, this.combo);
          this.comboTimer = 4.6;
          const gatePts = 200 * Math.min(this.combo, 5);
          this.bonusScore += gatePts;
          this.score = this.distanceScore + this.bonusScore;
          this.triggerBoost(1.15);
          this.callbacks.onCheckpoint?.(gatePts, this.combo, gate.color, gate.gateIndex);
        }
      }
    }
  }

  _checkObstacles() {
    const obstacles = this.terrain.getObstaclesNear(this.z, 18);
    for (let i = 0; i < obstacles.length; i++) {
      const obs = obstacles[i];
      // Allow jumping cleanly over rocks (and grazing tree crowns stays forgiving)
      const clearY = obs.type === 'rock' ? obs.radius * 1.4 : 4.5;
      if (this.y > obs.y + clearY) continue;

      const dx = this.x - obs.x;
      const dz = this.z - obs.z;
      const dist = Math.hypot(dx, dz);

      const hitRadius = obs.type === 'tree' ? obs.radius * 0.62 : obs.radius * 0.80;
      if (dist < hitRadius) {
        this._triggerCrash();
        return;
      }

      // Near-Miss: >= 80 km/h and within 2.0m clearance of tree or boulder
      const clearance = dist - obs.radius;
      if (
        this.speedKmh >= 80 &&
        clearance > 0 &&
        clearance <= 2.0 &&
        !this._nearMissIds.has(obs.id)
      ) {
        this._nearMissIds.add(obs.id);
        this.combo = Math.min(25, this.combo + 1);
        this.maxCombo = Math.max(this.maxCombo, this.combo);
        this.comboTimer = 4.6;
        this.slowMoTimer = 0.18;
        this.timeScale = 0.78;
        const nmPts = 150 * this.combo;
        this.bonusScore += nmPts;
        this.score = this.distanceScore + this.bonusScore;
        this.triggerBoost(1.6);
        // Stereo pan relative to skier right vector
        const rightX = Math.cos(this.heading);
        const rightZ = -Math.sin(this.heading);
        const sideDot = (obs.x - this.x) * rightX + (obs.z - this.z) * rightZ;
        const pan = Math.max(-1, Math.min(1, sideDot / 2.2));
        this.callbacks.onNearMiss?.(this.combo, pan, obs.type, nmPts);
      }
    }
  }

  triggerBearCatch() {
    if (this.tutorialMode || this.crashed) return;
    this._triggerCrash('CAUGHT BY BEAR');
  }

  _triggerCrash(reason = 'WIPEOUT') {
    if (this.tutorialMode) return;
    this.crashed = true;
    this.crashReason = reason;
    this.crashTime = 0;
    this.crashSpin = Math.random() < 0.5 ? -1 : 1;
    this.slowMoTimer = 0;
    this.timeScale = 1.0;
    this.boostTimer = 0;
    this.boostIntensity = 0;
    this.boostGauge = 0;
    this.activeTrick = null;
    this.trickName = '';
    this.trickAngleX = 0;
    this.trickAngleY = 0;
    this.trickGrabBlend = 0;
    this.trickProgress = 0;
    this.airTrickPoints = 0;
    this.wobbleTimer = 0;
    this._trickCommitted = false;
    this._hadTrickThisAir = false;
    this.score = this.distanceScore + this.bonusScore;
    this.vy = reason === 'CAUGHT BY BEAR' ? 5.2 : 6.5;
    savePersonalBest(this.pb);
    this.callbacks.onCrash?.(this.distance, this.topSpeedKmh, this.maxCombo, this.newPb, reason, this.score);
  }
}
