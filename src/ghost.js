import * as THREE from 'three';

const GHOST_ENABLED_KEY = 'whiteline_ghost_enabled_v1';
const GHOST_PB_PREFIX = 'whiteline_ghost_pb_';
const SAMPLE_INTERVAL = 0.2;
const MAX_SAMPLES = 1500;

function ghostStorageKey(mapId, mode = 'TOUR') {
  return mode === 'ENDLESS'
    ? `${GHOST_PB_PREFIX}${mapId}_ENDLESS_v1`
    : `${GHOST_PB_PREFIX}${mapId}_v1`;
}

function loadGhostEnabled() {
  try {
    const raw = localStorage.getItem(GHOST_ENABLED_KEY);
    return raw === null ? true : raw === '1';
  } catch {
    return true;
  }
}

function saveGhostEnabled(enabled) {
  try {
    localStorage.setItem(GHOST_ENABLED_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore storage quota or private mode failures
  }
}

function loadGhostPb(mapId, mode = 'TOUR') {
  try {
    const raw = localStorage.getItem(ghostStorageKey(mapId, mode));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.samples) || parsed.samples.length < 2) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function saveGhostPb(mapId, mode, data) {
  try {
    localStorage.setItem(ghostStorageKey(mapId, mode), JSON.stringify(data));
  } catch {
    // Ignore storage quota or private mode failures
  }
}

/**
 * Lightweight per-map & per-mode Personal Best ghost recorder & translucent cyan-blue replay runner.
 */
export class GhostSystem {
  constructor(scene, terrain) {
    this.scene = scene;
    this.terrain = terrain;
    this.enabled = loadGhostEnabled();
    this.mapId = 'SUNRISE_RIDGE';
    this.mode = 'TOUR';
    this.equipmentMode = 'ski';

    this.pbData = null;
    this._samples = [];
    this._sampleAccum = 0;
    this._recording = false;
    this.active = false;

    this._buildMesh();
    this.loadMap(this.mapId);
  }

  _buildMesh() {
    this.group = new THREE.Group();
    this.group.visible = false;

    const bodyMat = new THREE.MeshStandardMaterial({
      color: '#38D9FF',
      emissive: '#0EA5E9',
      emissiveIntensity: 0.95,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      roughness: 0.25
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: '#B8F4FF',
      emissive: '#38D9FF',
      emissiveIntensity: 1.15,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
      roughness: 0.18
    });

    this.bodyPivot = new THREE.Group();
    this.group.add(this.bodyPivot);

    // Sleek crouched skier/skater silhouette
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.42, 6, 10), bodyMat);
    torso.scale.set(1.06, 1.0, 0.72);
    torso.position.set(0, 1.06, 0.02);
    torso.rotation.x = -0.58;
    this.bodyPivot.add(torso);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), trimMat);
    head.position.set(0, 1.48, -0.22);
    this.bodyPivot.add(head);

    const lLeg = new THREE.Mesh(new THREE.CapsuleGeometry(0.10, 0.46, 5, 8), bodyMat);
    lLeg.position.set(-0.14, 0.52, 0.06);
    lLeg.rotation.x = 0.28;
    const rLeg = lLeg.clone();
    rLeg.position.x = 0.14;
    this.bodyPivot.add(lLeg, rLeg);

    // Twin ghost skis (visible on ALPINE_PEAK)
    this.skisGroup = new THREE.Group();
    const skiGeo = new THREE.BoxGeometry(0.13, 0.04, 2.0);
    const lSki = new THREE.Mesh(skiGeo, trimMat);
    lSki.position.set(-0.19, 0.06, -0.10);
    const rSki = lSki.clone();
    rSki.position.x = 0.19;
    this.skisGroup.add(lSki, rSki);
    this.bodyPivot.add(this.skisGroup);

    // Twin ghost skate blades (visible on GLACIER_RIVER)
    this.bladesGroup = new THREE.Group();
    this.bladesGroup.visible = false;
    const bladeGeo = new THREE.BoxGeometry(0.03, 0.06, 0.52);
    const lBlade = new THREE.Mesh(bladeGeo, trimMat);
    lBlade.position.set(-0.18, 0.06, -0.02);
    const rBlade = lBlade.clone();
    rBlade.position.x = 0.18;
    this.bladesGroup.add(lBlade, rBlade);
    this.bodyPivot.add(this.bladesGroup);

    // Subtle ground cyan halo ring for instant readability at high speed
    const ringGeo = new THREE.RingGeometry(0.55, 0.85, 24);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#38D9FF',
      transparent: true,
      opacity: 0.36,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    this.haloRing = new THREE.Mesh(ringGeo, ringMat);
    this.haloRing.position.y = 0.12;
    this.group.add(this.haloRing);

    this.group.scale.setScalar(1.16);
    this.group.traverse((obj) => {
      obj.frustumCulled = false;
    });
    this.scene.add(this.group);
  }

  get hasPb() {
    return Boolean(this.pbData && this.pbData.samples && this.pbData.samples.length >= 2);
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
    saveGhostEnabled(this.enabled);
    if (!this.enabled) {
      this.group.visible = false;
      this.active = false;
    }
    return this.enabled;
  }

  setEquipmentMode(mode) {
    this.equipmentMode = mode === 'skate' ? 'skate' : 'ski';
    const isSkate = this.equipmentMode === 'skate';
    this.skisGroup.visible = !isSkate;
    this.bladesGroup.visible = isSkate;
  }

  loadMap(mapId, mode = 'TOUR') {
    if (mapId === 'GLACIER_RIVER') this.mapId = 'GLACIER_RIVER';
    else if (mapId === 'TWILIGHT_SUMMIT') this.mapId = 'TWILIGHT_SUMMIT';
    else this.mapId = 'SUNRISE_RIDGE';
    this.mode = mode === 'ENDLESS' ? 'ENDLESS' : 'TOUR';
    this.pbData = loadGhostPb(this.mapId, this.mode);
    this.group.visible = false;
    this.active = false;
  }

  startRecording() {
    this._samples = [];
    this._sampleAccum = SAMPLE_INTERVAL; // Capture initial spawn sample immediately
    this._recording = true;
    this.active = false;
    this.group.visible = false;
  }

  stopRecording() {
    this._recording = false;
  }

  _round(n, scale = 10) {
    return Math.round(n * scale) / scale;
  }

  _recordSample(physics) {
    if (this._samples.length >= MAX_SAMPLES) return;
    this._samples.push([
      this._round(physics.runTime, 100),
      this._round(physics.x, 10),
      this._round(physics.y, 10),
      this._round(physics.z, 10),
      this._round(physics.heading, 100),
      this._round(physics.edgeAngle, 100),
      physics.grounded ? 0 : 1
    ]);
  }

  saveIfBest({ mapId = this.mapId, mode = this.mode, distance = 0, finished = false, runTime = 0 } = {}) {
    this._recording = false;
    if (this._samples.length < 2) return false;

    const cleanMode = mode === 'ENDLESS' ? 'ENDLESS' : 'TOUR';
    const prev = loadGhostPb(mapId, cleanMode);
    let shouldSave = false;
    if (cleanMode === 'ENDLESS') {
      shouldSave = distance >= 30 && distance > (prev?.bestDistance || 0);
    } else if (finished) {
      shouldSave = !prev?.finishTime || runTime < prev.finishTime;
    } else if (!prev?.finishTime && distance >= 30 && distance > (prev?.bestDistance || 0)) {
      shouldSave = true;
    }
    if (!shouldSave) return false;

    // Trim trailing stationary samples
    const trimmed = this._samples.slice();
    while (trimmed.length > 2) {
      const last = trimmed[trimmed.length - 1];
      const prevS = trimmed[trimmed.length - 2];
      if (Math.hypot(last[1] - prevS[1], last[3] - prevS[3]) < 0.05) {
        trimmed.pop();
      } else {
        break;
      }
    }

    const record = {
      mapId,
      mode: cleanMode,
      bestDistance: Math.round(distance),
      finishTime: cleanMode === 'ENDLESS' ? null : (finished ? Number(runTime.toFixed(2)) : null),
      samples: trimmed
    };
    saveGhostPb(mapId, cleanMode, record);
    if (mapId === this.mapId && cleanMode === this.mode) {
      this.pbData = record;
    }
    return true;
  }

  update(physics, dt, isTitle = false) {
    if (isTitle || !physics) {
      this.group.visible = false;
      this.active = false;
      return;
    }

    // Record live samples during active run
    if (this._recording && !physics.crashed && !physics.finished) {
      this._sampleAccum += dt;
      if (this._sampleAccum >= SAMPLE_INTERVAL) {
        this._sampleAccum = 0;
        this._recordSample(physics);
      }
    }

    // Replay PB ghost when enabled
    if (!this.enabled || !this.hasPb) {
      this.group.visible = false;
      this.active = false;
      return;
    }

    const samples = this.pbData.samples;
    const tNow = physics.runTime || 0;
    const endT = samples[samples.length - 1][0];
    if (tNow < 0 || tNow > endT) {
      this.group.visible = false;
      this.active = false;
      return;
    }

    // Binary search surrounding samples for smooth O(log N) interpolation
    let lo = 0;
    let hi = samples.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (samples[mid][0] <= tNow) lo = mid;
      else hi = mid;
    }

    const a = samples[lo];
    const b = samples[hi];
    const span = Math.max(0.0001, b[0] - a[0]);
    const frac = Math.max(0, Math.min(1, (tNow - a[0]) / span));

    const gx = a[1] + (b[1] - a[1]) * frac;
    const rawY = a[2] + (b[2] - a[2]) * frac;
    const gz = a[3] + (b[3] - a[3]) * frac;
    const gHeading = a[4] + (b[4] - a[4]) * frac;
    const gEdge = a[5] + (b[5] - a[5]) * frac;

    const groundY = this.terrain ? this.terrain.getHeight(gx, gz) : rawY;
    const safeY = Math.max(rawY, groundY + 0.08);
    this.group.position.set(gx, safeY, gz);
    this.group.rotation.set(0, gHeading, 0);
    this.bodyPivot.rotation.z = -gEdge * 0.42;
    this.haloRing.position.y = Math.max(0.08, groundY - safeY + 0.14);

    this.group.visible = true;
    this.active = true;
  }
}
