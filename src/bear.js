import * as THREE from 'three';
import { createFabricTextures } from './shader.js';

const BEAR_STORAGE_KEY = 'whiteline_bear_chase_v1';

export function loadBearChaseEnabled() {
  try {
    const raw = localStorage.getItem(BEAR_STORAGE_KEY);
    if (raw === null) return true; // Default ON
    return raw !== 'false' && raw !== '0';
  } catch {
    return true;
  }
}

export function saveBearChaseEnabled(enabled) {
  try {
    localStorage.setItem(BEAR_STORAGE_KEY, enabled ? 'true' : 'false');
  } catch {
    // Ignore private mode / quota errors
  }
}

function damp(current, target, lambda, dt) {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

/**
 * Procedural 3D Grizzly Bear Chaser — zero external assets.
 * Built with rounded CapsuleGeometry & SphereGeometry anatomy, muscular shoulder hump,
 * ears, tan muzzle, dark nose, 4 articulated running legs, bounding gallop animation,
 * and terrain-grounded pursuit physics.
 */
export class BearChaser {
  constructor(scene, terrain, callbacks = {}) {
    this.scene = scene;
    this.terrain = terrain;
    this.callbacks = callbacks;

    this.enabled = loadBearChaseEnabled();
    this.gap = 24.0;
    this.danger = 0;
    this.caught = false;
    this.speed = 22.8;
    this.heading = 0;
    this.x = 0;
    this.y = 0;
    this.z = 24;

    this._gallopPhase = 0;
    this._sprayAccum = 0;
    this._trail = [];
    this._rearBlend = 0;
    this._upVec = new THREE.Vector3(0, 1, 0);
    this._fwdVec = new THREE.Vector3();
    this._negFwdVec = new THREE.Vector3();
    this._rightVec = new THREE.Vector3();
    this._lookMat = new THREE.Matrix4();
    this._normal = new THREE.Vector3(0, 1, 0);

    this.group = new THREE.Group();
    this.group.scale.setScalar(1.52);
    this.scene.add(this.group);

    this._buildMesh();
    this.group.traverse((obj) => {
      obj.frustumCulled = false;
    });
    this.group.visible = false;
  }

  _buildMesh() {
    const furTex = createFabricTextures();
    const furMat = new THREE.MeshStandardMaterial({
      color: '#4B2D1E',
      roughness: 0.90,
      metalness: 0.02,
      bumpMap: furTex.bumpMap || undefined,
      bumpScale: 0.04,
      roughnessMap: furTex.roughnessMap || undefined
    });
    const darkFurMat = new THREE.MeshStandardMaterial({
      color: '#331D12',
      roughness: 0.92,
      metalness: 0.02,
      bumpMap: furTex.bumpMap || undefined,
      bumpScale: 0.045
    });
    const muzzleMat = new THREE.MeshStandardMaterial({
      color: '#845D42',
      roughness: 0.82
    });
    const noseMat = new THREE.MeshStandardMaterial({
      color: '#15100E',
      roughness: 0.25,
      metalness: 0.12
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: '#110C09',
      emissive: '#381208',
      emissiveIntensity: 0.25,
      roughness: 0.15
    });
    const clawMat = new THREE.MeshStandardMaterial({
      color: '#C8B9A6',
      roughness: 0.55
    });

    this.bodyPivot = new THREE.Group();
    this.bodyPivot.position.set(0, 0.92, 0);
    this.group.add(this.bodyPivot);

    // Muscular arched grizzly torso (-Z is forward toward skier)
    const chest = new THREE.Mesh(new THREE.CapsuleGeometry(0.46, 0.72, 8, 14), furMat);
    chest.rotation.x = Math.PI * 0.5;
    chest.scale.set(1.06, 1.0, 0.96);
    chest.position.set(0, 0.06, -0.05);
    chest.castShadow = true;
    this.bodyPivot.add(chest);

    // Iconic heavy grizzly shoulder hump
    const hump = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), darkFurMat);
    hump.scale.set(0.95, 0.82, 1.15);
    hump.position.set(0, 0.34, -0.34);
    hump.castShadow = true;
    this.bodyPivot.add(hump);

    // Rounded hind haunches
    const rump = new THREE.Mesh(new THREE.SphereGeometry(0.44, 12, 10), furMat);
    rump.scale.set(1.02, 0.94, 1.06);
    rump.position.set(0, 0.02, 0.50);
    rump.castShadow = true;
    this.bodyPivot.add(rump);

    // Stubby tail
    const tail = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 7), darkFurMat);
    tail.position.set(0, 0.12, 0.95);
    this.bodyPivot.add(tail);

    // Head + neck + snout + nose + eyes + rounded ears
    this.headPivot = new THREE.Group();
    this.headPivot.position.set(0, 0.22, -0.78);
    this.bodyPivot.add(this.headPivot);

    const neck = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.24, 6, 10), darkFurMat);
    neck.rotation.x = Math.PI * 0.42;
    neck.position.set(0, -0.04, 0.14);
    neck.castShadow = true;
    this.headPivot.add(neck);

    const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), furMat);
    cranium.scale.set(1.12, 0.95, 1.10);
    cranium.castShadow = true;
    this.headPivot.add(cranium);

    const snout = new THREE.Mesh(new THREE.CapsuleGeometry(0.135, 0.18, 6, 10), muzzleMat);
    snout.rotation.x = Math.PI * 0.5;
    snout.scale.set(1.0, 1.0, 0.88);
    snout.position.set(0, -0.05, -0.28);
    snout.castShadow = true;
    this.headPivot.add(snout);

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 8), noseMat);
    nose.scale.set(1.2, 0.85, 0.9);
    nose.position.set(0, -0.02, -0.43);
    this.headPivot.add(nose);

    const jaw = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.12, 5, 8), darkFurMat);
    jaw.rotation.x = Math.PI * 0.5;
    jaw.position.set(0, -0.15, -0.24);
    this.headPivot.add(jaw);

    const makeEye = (side) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 6), eyeMat);
      eye.position.set(side * 0.14, 0.08, -0.22);
      return eye;
    };
    this.headPivot.add(makeEye(-1), makeEye(1));

    const makeEar = (side) => {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 8), darkFurMat);
      ear.scale.set(0.95, 1.05, 0.62);
      ear.position.set(side * 0.22, 0.24, 0.04);
      ear.castShadow = true;
      return ear;
    };
    this.headPivot.add(makeEar(-1), makeEar(1));

    // 4 articulated heavy running legs (hip -> upper -> lower -> broad clawed paw)
    const makeLeg = (x, y, z, isFront) => {
      const hip = new THREE.Group();
      hip.position.set(x, y, z);

      const upperR = isFront ? 0.175 : 0.195;
      const upper = new THREE.Mesh(new THREE.CapsuleGeometry(upperR, 0.34, 6, 10), darkFurMat);
      upper.position.set(0, -0.24, 0);
      upper.castShadow = true;
      hip.add(upper);

      const knee = new THREE.Group();
      knee.position.set(0, -0.46, 0);
      hip.add(knee);

      const lower = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.30, 6, 10), furMat);
      lower.position.set(0, -0.20, 0);
      lower.castShadow = true;
      knee.add(lower);

      const paw = new THREE.Mesh(new THREE.SphereGeometry(0.155, 8, 8), darkFurMat);
      paw.scale.set(1.05, 0.56, 1.32);
      paw.position.set(0, -0.40, -0.06);
      paw.castShadow = true;
      knee.add(paw);

      // Subtle pale front claw hint
      const claws = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), clawMat);
      claws.scale.set(1.4, 0.35, 0.8);
      claws.position.set(0, -0.44, -0.22);
      knee.add(claws);

      this.bodyPivot.add(hip);
      return { hip, knee };
    };

    this.frontLeft = makeLeg(-0.34, -0.05, -0.50, true);
    this.frontRight = makeLeg(0.34, -0.05, -0.50, true);
    this.backLeft = makeLeg(-0.32, -0.06, 0.54, false);
    this.backRight = makeLeg(0.32, -0.06, 0.54, false);
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
    saveBearChaseEnabled(this.enabled);
    if (!this.enabled) {
      this.group.visible = false;
      this.danger = 0;
    }
    return this.enabled;
  }

  reset(skierState) {
    this.gap = 22.0;
    this.danger = 0;
    this.caught = false;
    this._rearBlend = 0;
    this._gallopPhase = 0;
    this._sprayAccum = 0;
    this._trail.length = 0;

    if (skierState) {
      this.x = skierState.x;
      this.z = skierState.z + this.gap;
      this.y = this.terrain.getHeight(this.x, this.z) + 0.08;
      this.heading = skierState.heading || 0;
      this._trail.push({ x: skierState.x, z: skierState.z });
      this.group.position.set(this.x, this.y, this.z);
    }
    this.group.visible = this.enabled;
  }

  onSkierLanding(impact = 0.8) {
    if (!this.enabled || this.caught) return;
    // Modest landing momentum room (STOMP also grants full boost to pull away)
    this.gap = Math.min(46.0, this.gap + Math.min(3.2, 1.5 + impact * 1.1));
  }

  update(physics, effects, dt, isTitle = false, preset = null) {
    if (!this.enabled || isTitle) {
      this.group.visible = false;
      this.danger = 0;
      return;
    }

    this.group.visible = true;

    // Record skier breadcrumb waypoints for organic curving chase path
    const lastPt = this._trail[this._trail.length - 1];
    if (!lastPt || Math.hypot(physics.x - lastPt.x, physics.z - lastPt.z) > 2.0) {
      if (this._trail.length >= 60) {
        const pt = this._trail.shift();
        pt.x = physics.x;
        pt.z = physics.z;
        this._trail.push(pt);
      } else {
        this._trail.push({ x: physics.x, z: physics.z });
      }
    }

    if (this.caught || physics.crashed) {
      // Menacing rearing bear pose beside fallen skier
      this.danger = this.caught ? 1.0 : 0.0;
      if (this.caught) {
        this._rearBlend = damp(this._rearBlend, 1.0, 5.5, dt);
        this.bodyPivot.rotation.x = this._rearBlend * 0.92;
        this.bodyPivot.position.y = 0.92 + this._rearBlend * 0.58;
        this.headPivot.rotation.x = -this._rearBlend * 0.55;
        this.frontLeft.hip.rotation.x = -this._rearBlend * 0.65;
        this.frontRight.hip.rotation.x = -this._rearBlend * 0.65;
        this.backLeft.hip.rotation.x = -this._rearBlend * 0.85;
        this.backRight.hip.rotation.x = -this._rearBlend * 0.85;
      }
      return;
    }

    // Balanced bear pursuit speed keeping tension steady in the 18-35m pursuit window:
    // - Braking (S) or slow cruising lets bear surge & close inside 15m quickly
    // - Boost lets skier break away cleanly up to 46m without elastic rubber-banding
    // - Idle/cruising beyond 32m gives elastic catch-up so bear stays stalking behind
    const bonus = preset?.bearSpeedBonus ?? 0;
    const baseBearSpeed = 17.5 + bonus * 0.72;
    const isAggressive = bonus >= 3.5;
    const isBoosting = (physics.boostTimer || 0) > 0;
    let targetBearSpeed = baseBearSpeed;
    if (physics.isSliding || physics.speed < 16.5) {
      targetBearSpeed = baseBearSpeed + (isAggressive ? 3.2 : 2.6);
    } else if (!isBoosting && !physics.isTucking && this.gap > (isAggressive ? 26.0 : 32.0)) {
      const thresh = isAggressive ? 26.0 : 32.0;
      targetBearSpeed = baseBearSpeed + Math.min(isAggressive ? 7.8 : 6.6, (this.gap - thresh) * (isAggressive ? 0.62 : 0.50));
    }
    this.speed = damp(this.speed, targetBearSpeed, isAggressive ? 3.5 : 3.0, dt);

    const deltaGap = (physics.speed - this.speed) * dt;
    this.gap = Math.max(0, Math.min(46.0, this.gap + deltaGap));

    // Find target position `gap` meters behind skier along skier's breadcrumb trail
    let targetX = physics.x;
    let targetZ = physics.z + this.gap;
    let accum = 0;
    for (let i = this._trail.length - 1; i >= 1; i--) {
      const a = this._trail[i];
      const b = this._trail[i - 1];
      const segLen = Math.hypot(a.x - b.x, a.z - b.z);
      if (accum + segLen >= this.gap && segLen > 0.001) {
        const t = (this.gap - accum) / segLen;
        targetX = a.x + (b.x - a.x) * t;
        targetZ = a.z + (b.z - a.z) * t;
        break;
      }
      accum += segLen;
    }

    this.x = damp(this.x, targetX, 8.5, dt);
    this.z = damp(this.z, targetZ, 12.0, dt);
    this.y = this.terrain.getHeight(this.x, this.z) + 0.08;
    this.terrain.getNormal(this.x, this.z, this._normal);

    // Orient bear toward skier aligned with terrain slope
    const dx = physics.x - this.x;
    const dz = physics.z - this.z;
    if (dx * dx + dz * dz > 0.01) {
      const targetHeading = Math.atan2(-dx, -dz);
      let diff = targetHeading - this.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.heading += diff * (1 - Math.exp(-9 * dt));
    }

    this._fwdVec.set(-Math.sin(this.heading), 0, -Math.cos(this.heading));
    const dotNF = this._fwdVec.dot(this._normal);
    this._fwdVec.addScaledVector(this._normal, -dotNF);
    if (this._fwdVec.lengthSq() > 0.0001) this._fwdVec.normalize();
    else this._fwdVec.set(0, 0, -1);
    this._rightVec.crossVectors(this._fwdVec, this._normal).normalize();
    this._negFwdVec.copy(this._fwdVec).negate();
    this._lookMat.makeBasis(this._rightVec, this._normal, this._negFwdVec);

    this.group.position.set(this.x, this.y, this.z);
    this.group.quaternion.setFromRotationMatrix(this._lookMat);

    // Fierce 4-legged bounding gallop animation
    this._gallopPhase += dt * (7.5 + this.speed * 0.25);
    const p = this._gallopPhase;
    const frontL = Math.sin(p);
    const frontR = Math.sin(p + 0.35);
    const backL = Math.sin(p + Math.PI);
    const backR = Math.sin(p + Math.PI + 0.35);

    this.frontLeft.hip.rotation.x = frontL * 0.72;
    this.frontLeft.knee.rotation.x = Math.max(0, -frontL) * 0.58;
    this.frontRight.hip.rotation.x = frontR * 0.72;
    this.frontRight.knee.rotation.x = Math.max(0, -frontR) * 0.58;

    this.backLeft.hip.rotation.x = backL * 0.68;
    this.backLeft.knee.rotation.x = Math.max(0, backL) * 0.52;
    this.backRight.hip.rotation.x = backR * 0.68;
    this.backRight.knee.rotation.x = Math.max(0, backR) * 0.52;

    // Heaving torso pitch & lunging head
    this.bodyPivot.position.y = 0.92 + Math.abs(Math.sin(p)) * 0.16;
    this.bodyPivot.rotation.x = Math.cos(p) * 0.16;
    this.headPivot.rotation.x = -Math.cos(p) * 0.14 + 0.08;

    // Billowing snow puffs kicked up behind running paws
    if (effects?.emitBearSpray && this.gap < 48) {
      this._sprayAccum += dt;
      if (this._sprayAccum >= 0.05) {
        this._sprayAccum = 0;
        effects.emitBearSpray(this.x, this.y, this.z, this.heading, this.speed);
      }
    }

    // Danger intensity ramps sharply from 15m down to 2m
    this.danger = this.gap < 15.0 ? Math.max(0, Math.min(1, (15.0 - this.gap) / 13.0)) : 0;

    // Caught condition (<= 2m)
    if (this.gap <= 2.0) {
      this.caught = true;
      this.danger = 1.0;
      this.callbacks.onCaught?.();
    }
  }
}
