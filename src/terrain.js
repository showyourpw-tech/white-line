import * as THREE from 'three';
import {
  ENV_PRESETS,
  createTerrainMaterial,
  createPineMaterial,
  createMistMaterial,
  createDistantMountainMaterial,
  createRockTextures
} from './shader.js';

// Fast deterministic 2D hash & value noise
function hash2(ix, iz) {
  let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function hash1(i) {
  let n = Math.imul(i, 747796405) + 2891336453;
  n = Math.imul(((n >>> ((n >>> 28) + 4)) ^ n), 277803737) >>> 0;
  return ((n ^ (n >>> 22)) >>> 0) / 4294967296;
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function valueNoise2D(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function fbm2D(x, z, octaves = 4) {
  let val = 0;
  let amp = 0.5;
  let freq = 1.0;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    val += amp * valueNoise2D(x * freq, z * freq);
    norm += amp;
    freq *= 2.03;
    amp *= 0.48;
  }
  return val / norm;
}

function mergeGeometriesWithColors(parts) {
  let totalVerts = 0;
  let totalIndices = 0;
  for (const part of parts) {
    const pos = part.geo.attributes.position;
    totalVerts += pos.count;
    totalIndices += part.geo.index ? part.geo.index.count : pos.count;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const colors = new Float32Array(totalVerts * 3);
  const indices = new Uint32Array(totalIndices);

  let vOffset = 0;
  let iOffset = 0;
  const col = new THREE.Color();

  for (const part of parts) {
    const g = part.geo;
    const pos = g.attributes.position;
    const norm = g.attributes.normal;
    const count = pos.count;
    const baseColor = part.color;
    const snowCap = part.snowCap || false;

    for (let i = 0; i < count; i++) {
      const i3 = (vOffset + i) * 3;
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      positions[i3] = x;
      positions[i3 + 1] = y;
      positions[i3 + 2] = z;

      const nx = norm.getX(i);
      const ny = norm.getY(i);
      const nz = norm.getZ(i);
      normals[i3] = nx;
      normals[i3 + 1] = ny;
      normals[i3 + 2] = nz;

      col.copy(baseColor);
      if (snowCap) {
        const capBlend = smoothstep(0.32, 0.72, ny + (y - part.snowMinY) * 0.14);
        col.lerp(part.snowColor, capBlend * part.snowAmount);
      }
      // Subtle ambient occlusion toward bottom of tier
      const ao = 0.78 + 0.22 * smoothstep(part.aoMinY ?? 0, part.aoMaxY ?? 1, y);
      col.multiplyScalar(ao);

      colors[i3] = col.r;
      colors[i3 + 1] = col.g;
      colors[i3 + 2] = col.b;
    }

    if (g.index) {
      for (let i = 0; i < g.index.count; i++) {
        indices[iOffset + i] = g.index.getX(i) + vOffset;
      }
      iOffset += g.index.count;
    } else {
      for (let i = 0; i < count; i++) {
        indices[iOffset + i] = vOffset + i;
      }
      iOffset += count;
    }
    vOffset += count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  merged.setIndex(new THREE.BufferAttribute(indices, 1));
  return merged;
}

/**
 * Builds a smooth rounded alpine pine bough tier (indexed smooth normals, gentle soft droop — zero origami facets).
 */
function buildBoughTierGeometry(radius, height, radialSegs, heightSegs, seed, twistOffset) {
  const geo = new THREE.ConeGeometry(radius, height, radialSegs, heightSegs, false);
  const pos = geo.attributes.position;
  const halfH = height * 0.5;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r < 0.001) continue;

    const ang = Math.atan2(z, x) + twistOffset;
    const tY = Math.max(0, Math.min(1, (y + halfH) / height)); // 0 bottom skirt -> 1 top
    const skirtFactor = 1.0 - tY;

    // Soft rounded bell curve profile + gentle natural undulation (±0.08)
    const bell = 1.0 + Math.sin(tY * Math.PI) * 0.22;
    const softWave = Math.cos(ang * 5.0 + seed * 1.37) * 0.06 + Math.sin(ang * 3.0 - seed * 0.91) * 0.03;
    const radialScale = bell * (1.0 + skirtFactor * softWave);

    // Subtle graceful snow-laden outer bough curve downward
    const droop = skirtFactor * skirtFactor * height * (0.14 + Math.max(0, softWave) * 0.8);

    pos.setX(i, x * radialScale);
    pos.setZ(i, z * radialScale);
    pos.setY(i, y - droop);
  }

  geo.computeVertexNormals();
  return geo;
}

function buildPineHighGeometry() {
  const snowColor = new THREE.Color('#EEF6FF');
  const bark = new THREE.Color('#4B3527');
  const pineDeep = new THREE.Color('#153322');
  const pineMid = new THREE.Color('#1F4730');
  const parts = [];

  // Tapered smooth bark trunk with deep buried root shaft (-1.6m) for steep alpine slopes
  const trunk = new THREE.CylinderGeometry(0.14, 0.42, 5.2, 8, 1);
  trunk.translate(0, 1.0, 0);
  trunk.computeVertexNormals();
  parts.push({ geo: trunk, color: bark, aoMinY: -1.6, aoMaxY: 3.6 });

  // 5 lush overlapping smooth rounded tiers
  const tiers = [
    { r: 2.38, h: 2.85, y: 3.05, rSegs: 16, hSegs: 4, c: pineDeep, snowAmt: 0.78, seed: 11 },
    { r: 2.02, h: 2.65, y: 4.45, rSegs: 16, hSegs: 4, c: pineMid, snowAmt: 0.84, seed: 23 },
    { r: 1.62, h: 2.45, y: 5.80, rSegs: 14, hSegs: 4, c: pineDeep, snowAmt: 0.88, seed: 37 },
    { r: 1.20, h: 2.25, y: 7.08, rSegs: 14, hSegs: 3, c: pineMid, snowAmt: 0.92, seed: 53 },
    { r: 0.78, h: 2.05, y: 8.30, rSegs: 12, hSegs: 3, c: pineMid, snowAmt: 0.95, seed: 67 }
  ];

  tiers.forEach((t, idx) => {
    const twist = idx * 2.39996;
    const geo = buildBoughTierGeometry(t.r, t.h, t.rSegs, t.hSegs, t.seed, twist);
    geo.translate(0, t.y, 0);
    geo.rotateY(twist);
    parts.push({
      geo,
      color: t.c,
      snowCap: true,
      snowColor,
      snowAmount: t.snowAmt,
      snowMinY: t.y - t.h * 0.12,
      aoMinY: t.y - t.h * 0.55,
      aoMaxY: t.y + t.h * 0.48
    });
  });

  // Soft snow-dusted rounded tip
  const tip = new THREE.SphereGeometry(0.32, 10, 8);
  tip.scale(0.88, 1.85, 0.88);
  tip.translate(0, 9.15, 0);
  tip.computeVertexNormals();
  parts.push({
    geo: tip,
    color: pineMid,
    snowCap: true,
    snowColor,
    snowAmount: 0.98,
    snowMinY: 8.6,
    aoMinY: 8.5,
    aoMaxY: 9.8
  });

  return mergeGeometriesWithColors(parts);
}

function buildPineLowGeometry() {
  const snowColor = new THREE.Color('#EAF3FE');
  const bark = new THREE.Color('#473225');
  const pineDeep = new THREE.Color('#173624');
  const pineMid = new THREE.Color('#1F462F');
  const parts = [];

  const trunk = new THREE.CylinderGeometry(0.18, 0.42, 4.8, 6);
  trunk.translate(0, 0.8, 0);
  trunk.computeVertexNormals();
  parts.push({ geo: trunk, color: bark, aoMinY: -1.6, aoMaxY: 3.2 });

  // 3 smooth rounded snow-laden tiers
  const tiers = [
    { r: 2.35, h: 3.5, y: 3.4, rSegs: 10, hSegs: 2, c: pineDeep, snowAmt: 0.80, seed: 13 },
    { r: 1.75, h: 3.1, y: 5.5, rSegs: 10, hSegs: 2, c: pineMid, snowAmt: 0.88, seed: 29 },
    { r: 1.05, h: 2.7, y: 7.5, rSegs: 10, hSegs: 2, c: pineDeep, snowAmt: 0.94, seed: 47 }
  ];

  tiers.forEach((t, idx) => {
    const twist = idx * 2.39996;
    const geo = buildBoughTierGeometry(t.r, t.h, t.rSegs, t.hSegs, t.seed, twist);
    geo.translate(0, t.y, 0);
    geo.rotateY(twist);
    parts.push({
      geo,
      color: t.c,
      snowCap: true,
      snowColor,
      snowAmount: t.snowAmt,
      snowMinY: t.y - t.h * 0.14,
      aoMinY: t.y - t.h * 0.52,
      aoMaxY: t.y + t.h * 0.48
    });
  });

  return mergeGeometriesWithColors(parts);
}

function buildBoulderGeometry() {
  const geo = new THREE.IcosahedronGeometry(1.0, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n = fbm2D(x * 1.9 + 5.1, z * 1.9 + y * 1.3 + 2.7, 2);
    const s = 0.72 + n * 0.56;
    pos.setXYZ(i, x * s * 1.12, y * s * 0.84, z * s * 1.05);
  }
  const nonIdx = geo.index ? geo.toNonIndexed() : geo;
  if (nonIdx !== geo) geo.dispose();
  nonIdx.computeVertexNormals();

  const p = nonIdx.attributes.position;
  const nAttr = nonIdx.attributes.normal;
  const colors = new Float32Array(p.count * 3);
  const rockDark = new THREE.Color('#282e38');
  const rockMid = new THREE.Color('#474f5c');
  const snow = new THREE.Color('#dce7f5');
  const tmp = new THREE.Color();

  for (let i = 0; i < p.count; i++) {
    const ny = nAttr.getY(i);
    const px = p.getX(i);
    const py = p.getY(i);
    const pz = p.getZ(i);
    const v = 0.5 + 0.5 * Math.sin(px * 2.7 + py * 3.1 + pz * 1.8);
    tmp.copy(rockDark).lerp(rockMid, v * 0.65);
    const cap = smoothstep(0.52, 0.78, ny);
    tmp.lerp(snow, cap * 0.88);
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  nonIdx.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return nonIdx;
}

const CHUNK_LENGTH = 80;
const CHUNK_WIDTH = 320;
const SEG_X = 80;
const SEG_Z = 32;
const CELL_X = CHUNK_WIDTH / SEG_X; // 4.0m
const CELL_Z = CHUNK_LENGTH / SEG_Z; // 2.5m
const CHUNK_POOL_SIZE = 8;
const HIGH_LOD_DIST_SQ = 165 * 165;
const MAX_HIGH_TREES = 600;
const MAX_LOW_TREES = 1300;
const MAX_BOULDERS = 420;
const GATE_INTERVAL = 250;

export class TerrainSystem {
  constructor(scene) {
    this.scene = scene;
    this.preset = ENV_PRESETS[0];
    this.terrainMat = createTerrainMaterial();
    this.mistMat = createMistMaterial();
    this.distantMat = createDistantMountainMaterial();

    this.chunks = [];
    this.activeChunkMap = new Map();
    this.lastSkierChunkIdx = null;
    this.treeCount = 0;

    // Reusable transform helpers
    this._dummy = new THREE.Object3D();
    this._tmpVec = new THREE.Vector3();

    this._initChunkPool();
    this._initInstancedForest();
    this._initCheckpointGates();
    this._initMistBands();
    this._initDistantMountains();

    // Populate initial course around z = 0
    this.update(0, 0, true);
  }

  applyPreset(preset) {
    if (!preset) return;
    this.preset = preset;
    const sunDir = new THREE.Vector3(...preset.sunDir).normalize();

    const tu = this.terrainMat.userData.uniforms;
    tu.uWlSunDir.value.copy(sunDir);
    tu.uWlSunColor.value.set(preset.sunColor);
    tu.uWlShadowBlue.value.set(preset.shadowBlue);
    tu.uWlSnowLit.value.set(preset.snowLit);
    tu.uWlSnowCool.value.set(preset.snowCool);

    if (this.pineMat?.userData?.uniforms) {
      this.pineMat.userData.uniforms.uWlSunColor.value.set(preset.sunColor);
    }

    const mu = this.mistMat.uniforms;
    mu.uTopColor.value.set(preset.mistTop);
    mu.uBottomColor.value.set(preset.mistBottom);
    mu.uFogColor.value.set(preset.fogColor);

    const du = this.distantMat.uniforms;
    du.uSunDir.value.copy(sunDir);
    du.uSunColor.value.set(preset.sunColor);
    du.uFogColor.value.set(preset.fogColor);
    du.uShadowColor.value.set(preset.shadowBlue);
    du.uSnowColor.value.set(preset.snowLit);

    this.reset();
  }

  /**
   * Smooth meandering valley centerline (downhill is -Z).
   */
  getCourseCenter(z) {
    const d = Math.max(0, -z);
    const ramp = smoothstep(0, 140, d);
    return ramp * (
      Math.sin(d * 0.0046) * 28.0 +
      Math.sin(d * 0.0115 + 1.4) * 14.0 +
      Math.cos(d * 0.0023 + 0.6) * 18.0
    );
  }

  /**
   * Safe sinuous slalom ribbon free of trunks so the course is always thrilling yet fair.
   */
  getSafePathX(z) {
    const d = Math.max(0, -z);
    return this.getCourseCenter(z) + Math.sin(d * 0.032 + 0.8) * 6.5;
  }

  /**
   * Oscillates between wide powder bowls and tense tree corridors, scaled by preset.corridorScale.
   */
  getCorridorHalfWidth(z) {
    const d = Math.max(0, -z);
    const startWide = 1.0 - smoothstep(0, 180, d);
    const wave = Math.sin(d * 0.0085) * 0.5 + 0.5;
    const pinch = Math.cos(d * 0.021 + 0.9) * 0.5 + 0.5;
    const base = 21.5 + wave * 24.0 + pinch * 4.5;
    const scaled = (base + startWide * 14.0) * (this.preset?.corridorScale ?? 1.0);
    return Math.max(16.0, scaled); // Always preserves >= 26m safe central corridor
  }

  /**
   * Natural jump kicker spaced by preset.kickerSpacing inside the playable corridor.
   */
  getKickerBoost(x, z) {
    const d = -z;
    if (d < 85) return 0;
    const spacing = this.preset?.kickerSpacing ?? 175;
    const kHeight = this.preset?.kickerHeight ?? 2.85;
    const idx = Math.floor((d + 40) / spacing);
    const centerD = idx * spacing + 45 + (hash1(idx * 13 + 7) - 0.5) * 26;
    const dz = d - centerD;
    if (dz < -22 || dz > 14) return 0;

    const kZ = -centerD;
    const kX = this.getCourseCenter(kZ) + (hash1(idx * 29 + 3) - 0.5) * 10;
    const dx = x - kX;
    if (Math.abs(dx) > 13.5) return 0;

    const lateral = smoothstep(13.5, 4.0, Math.abs(dx));
    let profile = 0;
    if (dz <= 0) {
      const t = 1 + dz / 22;
      profile = t * t * (3 - 2 * t);
    } else {
      const t = 1 - dz / 14;
      profile = t * t;
    }
    return lateral * profile * kHeight;
  }

  isJumpZone(z) {
    const d = -z;
    if (d < 85) return false;
    const spacing = this.preset?.kickerSpacing ?? 175;
    const idx = Math.floor((d + 40) / spacing);
    const centerD = idx * spacing + 45 + (hash1(idx * 13 + 7) - 0.5) * 26;
    return d >= centerD - 18 && d <= centerD + 38;
  }

  /**
   * Deterministic height function shared by terrain mesh, physics, cameras, trails, and props.
   */
  getHeight(x, z) {
    const d = Math.max(0, -z);

    // Base continuous alpine descent (~21.5 deg) + periodic steep blind-crest rollovers
    const baseSlope = -d * 0.395;
    const rolloverWave =
      Math.sin(d * 0.017) * 5.8 +
      Math.sin(d * 0.031 + 1.1) * 2.4;
    const startGentle = smoothstep(0, 60, d);
    const pitchY = baseSlope + rolloverWave * startGentle;

    // Cross-section valley with domain-warped FBM flanks & ridged alpine buttresses (no straight walls!)
    const center = this.getCourseCenter(z);
    const halfW = this.getCorridorHalfWidth(z);
    const rawDist = Math.abs(x - center);

    // Keep central 26m skiable corridor smooth & fair; organically warp flanks beyond 12m
    const flankMask = smoothstep(12.0, 34.0, rawDist);
    const lateralWarp =
      (fbm2D(x * 0.011 + 4.3, z * 0.011 - 2.1, 4) - 0.5) * 38.0 +
      (fbm2D(x * 0.028 - 7.1, z * 0.028 + 5.4, 3) - 0.5) * 16.0;
    const distFromCenter = Math.max(0, rawDist + lateralWarp * flankMask);

    let valleyWall = 0;
    if (distFromCenter > halfW * 0.55) {
      const edgeT = (distFromCenter - halfW * 0.55) / (halfW * 0.8 + 14.0);
      const shoulderNoise = 0.65 + fbm2D(x * 0.016 + 1.2, z * 0.016 + 4.8, 4) * 0.70;
      valleyWall = Math.pow(edgeT, 1.38) * 15.0 * shoulderNoise;
    }
    if (distFromCenter > halfW + 18) {
      const cliffT = (distFromCenter - (halfW + 18)) / 54.0;
      const cliffNoise = fbm2D(x * 0.015 + 3.1, z * 0.015 + 7.4, 4);
      valleyWall += Math.pow(cliffT, 1.22) * (16.0 + cliffNoise * 36.0);
    }

    // Multi-octave ridged multifractal alpine crags, gullies & snow ledges on mountain flanks
    const ridgeA = 1.0 - Math.abs(fbm2D(x * 0.014 + 2.7, z * 0.014 - 5.3, 4) * 2.0 - 1.0);
    const ridgeB = 1.0 - Math.abs(fbm2D(x * 0.036 - 9.1, z * 0.036 + 3.8, 3) * 2.0 - 1.0);
    const cragHeight =
      (Math.pow(ridgeA, 1.6) * 34.0 + Math.pow(ridgeB, 1.5) * 12.0) *
      smoothstep(16.0, 62.0, rawDist);

    // Subtle natural backcountry ridges, moguls, and wind ripples
    const macro = (fbm2D(x * 0.016, z * 0.016, 4) - 0.5) * 8.5;
    const micro = (fbm2D(x * 0.068 + 11.3, z * 0.068 - 4.7, 2) - 0.5) * 1.25;
    const corridorMask = smoothstep(0, halfW + 18, rawDist);
    const playableDamp = 0.22 + corridorMask * 0.78;

    const kicker = this.getKickerBoost(x, z);

    // Flatten the very starting platform gently
    const startFlat = 1.0 - smoothstep(0, 26, d);
    const rough = (macro * playableDamp + micro * (0.36 + corridorMask * 0.64)) * (1.0 - startFlat * 0.7);

    return pitchY + valleyWall + cragHeight + rough + kicker;
  }

  /**
   * Analytical surface normal via central finite differences (eliminates chunk seam lighting breaks).
   * Note: upward normal of heightfield y = h(x, z) is (-dh/dx, 1, -dh/dz).
   */
  getNormal(x, z, target = new THREE.Vector3()) {
    const eps = 0.42;
    const hL = this.getHeight(x - eps, z);
    const hR = this.getHeight(x + eps, z);
    const hD = this.getHeight(x, z + eps);
    const hU = this.getHeight(x, z - eps);
    target.set(hL - hR, 2 * eps, hU - hD).normalize();
    return target;
  }

  /**
   * 5-point max terrain height check so cameras NEVER clip below ridges or walls.
   */
  getSafeClearanceHeight(x, z, margin = 0.9) {
    return Math.max(
      this.getHeight(x, z),
      this.getHeight(x + margin, z),
      this.getHeight(x - margin, z),
      this.getHeight(x, z + margin),
      this.getHeight(x, z - margin)
    );
  }

  _initChunkPool() {
    for (let i = 0; i < CHUNK_POOL_SIZE; i++) {
      const geo = new THREE.PlaneGeometry(CHUNK_WIDTH, CHUNK_LENGTH, SEG_X, SEG_Z);
      geo.rotateX(-Math.PI / 2);
      const mesh = new THREE.Mesh(geo, this.terrainMat);
      mesh.receiveShadow = true;
      mesh.castShadow = false;
      mesh.frustumCulled = false;
      this.scene.add(mesh);

      this.chunks.push({
        mesh,
        geo,
        chunkIdx: null,
        minZ: 0,
        maxZ: 0,
        trees: [],
        boulders: [],
        obstacles: []
      });
    }
  }

  _initInstancedForest() {
    this.pineMat = createPineMaterial();

    const highGeo = buildPineHighGeometry();
    this.treeHighMesh = new THREE.InstancedMesh(highGeo, this.pineMat, MAX_HIGH_TREES);
    this.treeHighMesh.castShadow = true;
    this.treeHighMesh.receiveShadow = true;
    this.treeHighMesh.frustumCulled = false;
    this.treeHighMesh.count = 0;
    this.scene.add(this.treeHighMesh);

    const lowGeo = buildPineLowGeometry();
    this.treeLowMesh = new THREE.InstancedMesh(lowGeo, this.pineMat, MAX_LOW_TREES);
    this.treeLowMesh.castShadow = false;
    this.treeLowMesh.receiveShadow = false;
    this.treeLowMesh.frustumCulled = false;
    this.treeLowMesh.count = 0;
    this.scene.add(this.treeLowMesh);

    const rockTex = createRockTextures();
    const boulderMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.9,
      metalness: 0.05,
      bumpMap: rockTex.bumpMap || undefined,
      bumpScale: 0.12,
      roughnessMap: rockTex.roughnessMap || undefined
    });
    const boulderGeo = buildBoulderGeometry();
    this.boulderMesh = new THREE.InstancedMesh(boulderGeo, boulderMat, MAX_BOULDERS);
    this.boulderMesh.castShadow = true;
    this.boulderMesh.receiveShadow = true;
    this.boulderMesh.frustumCulled = false;
    this.boulderMesh.count = 0;
    this.scene.add(this.boulderMesh);
  }

  _initCheckpointGates() {
    this.gates = [];
    this.gatePool = [];
    const poleGeo = new THREE.CylinderGeometry(0.11, 0.14, 5.2, 7);
    poleGeo.translate(0, 2.6, 0);
    const poleMat = new THREE.MeshStandardMaterial({
      color: '#ff5a1f',
      emissive: '#ff4212',
      emissiveIntensity: 0.28,
      roughness: 0.35
    });
    const flagShape = new THREE.Shape();
    flagShape.moveTo(0, 0);
    flagShape.lineTo(1.75, 0.35);
    flagShape.lineTo(0, 0.85);
    flagShape.closePath();
    const flagGeo = new THREE.ShapeGeometry(flagShape);
    const flagMat = new THREE.MeshStandardMaterial({
      color: '#ff692e',
      emissive: '#ff4810',
      emissiveIntensity: 0.24,
      side: THREE.DoubleSide,
      roughness: 0.55
    });

    for (let i = 0; i < 4; i++) {
      const group = new THREE.Group();
      const leftPole = new THREE.Mesh(poleGeo, poleMat);
      leftPole.castShadow = true;
      const rightPole = new THREE.Mesh(poleGeo, poleMat);
      rightPole.castShadow = true;

      const leftFlag = new THREE.Mesh(flagGeo, flagMat);
      leftFlag.position.set(0.08, 4.15, 0);
      leftPole.add(leftFlag);

      const rightFlag = new THREE.Mesh(flagGeo, flagMat);
      rightFlag.position.set(-0.08, 4.15, 0);
      rightFlag.rotation.y = Math.PI;
      rightPole.add(rightFlag);

      group.add(leftPole, rightPole);
      group.visible = false;
      this.scene.add(group);
      this.gatePool.push({
        group,
        leftPole,
        rightPole,
        leftFlag,
        rightFlag,
        gateIndex: -1,
        z: 0,
        centerX: 0,
        halfSpan: 9.0
      });
    }
  }

  _initMistBands() {
    this.mistBands = [];
    const geo = new THREE.PlaneGeometry(1, 1);
    for (let i = 0; i < 16; i++) {
      const mesh = new THREE.Mesh(geo, this.mistMat);
      mesh.renderOrder = 2;
      mesh.frustumCulled = false;
      const width = 140 + hash1(i * 11 + 3) * 140;
      const height = 28 + hash1(i * 17 + 5) * 26;
      mesh.scale.set(width, height, 1);
      this.scene.add(mesh);
      this.mistBands.push({
        mesh,
        seed: i,
        offsetZ: -(40 + i * 36),
        sideOffset: (hash1(i * 23 + 1) - 0.5) * 95,
        heightOffset: 7 + hash1(i * 31 + 9) * 24,
        driftSpeed: 0.14 + hash1(i * 7 + 2) * 0.22
      });
    }
  }

  _initDistantMountains() {
    const segs = 128;
    const radius = 1850;
    const geo = new THREE.CylinderGeometry(radius, radius * 1.04, 620, segs, 6, true);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const angle = Math.atan2(z, x);
      const t = (y + 310) / 620; // 0 bottom -> 1 top ridge
      const ridge1 = Math.abs(Math.sin(angle * 7.0 + 0.4));
      const ridge2 = Math.abs(Math.sin(angle * 19.0 + 2.1)) * 0.45;
      const ridge3 = Math.abs(Math.cos(angle * 31.0 - 0.9)) * 0.22;
      const peakH = (ridge1 * 0.65 + ridge2 + ridge3) * 440 + 60;
      // Frame downhill (-Z) valley slightly lower to let the alpenglow sun breathe
      const valleyDip = 0.66 + 0.34 * (1 - Math.exp(-Math.pow((angle + Math.PI * 0.5) * 1.4, 2)));
      const newY = -240 + t * peakH * valleyDip;
      const radialPush = 1.0 - t * (0.09 + 0.06 * ridge2);
      pos.setXYZ(i, x * radialPush, newY, z * radialPush);
    }
    geo.computeVertexNormals();
    this.distantMountains = new THREE.Mesh(geo, this.distantMat);
    this.distantMountains.frustumCulled = false;
    this.distantMountains.renderOrder = -5;
    this.scene.add(this.distantMountains);
  }

  _buildChunk(chunk, chunkIdx) {
    chunk.chunkIdx = chunkIdx;
    const maxZ = -chunkIdx * CHUNK_LENGTH + CHUNK_LENGTH * 0.5; // uphill edge
    const minZ = maxZ - CHUNK_LENGTH; // downhill edge
    const midZ = (maxZ + minZ) * 0.5;
    chunk.minZ = minZ;
    chunk.maxZ = maxZ;

    // Snap X origin to CELL_X grid so vertices align seamlessly between adjacent chunks
    const centerX = Math.round(this.getCourseCenter(midZ) / CELL_X) * CELL_X;
    chunk.mesh.position.set(centerX, 0, midZ);

    const pos = chunk.geo.attributes.position;
    const norm = chunk.geo.attributes.normal;
    for (let i = 0; i < pos.count; i++) {
      const worldX = pos.getX(i) + centerX;
      const worldZ = pos.getZ(i) + midZ;
      const h = this.getHeight(worldX, worldZ);
      pos.setY(i, h);
      this.getNormal(worldX, worldZ, this._tmpVec);
      norm.setXYZ(i, this._tmpVec.x, this._tmpVec.y, this._tmpVec.z);
    }
    pos.needsUpdate = true;
    norm.needsUpdate = true;

    // Deterministic trees & boulders for this chunk
    chunk.trees.length = 0;
    chunk.boulders.length = 0;
    chunk.obstacles.length = 0;

    // Target dense alpine pine forest scaled by preset.treeDensity
    const treeDens = this.preset?.treeDensity ?? 1.0;
    const treeAttempts = Math.round((chunkIdx < 0 ? 280 : 540) * treeDens);
    for (let i = 0; i < treeAttempts; i++) {
      const s = chunkIdx * 10000 + i * 31;
      const rz = minZ + hash1(s + 1) * CHUNK_LENGTH;
      const d = -rz;

      const courseC = this.getCourseCenter(rz);
      const halfW = this.getCorridorHalfWidth(rz);
      const safeX = this.getSafePathX(rz);

      // Rich alpine forest lining the sweeping valley flanks (never blocking the center run)
      const side = hash1(s + 4) < 0.5 ? -1 : 1;
      const minEdge = d < 80 ? (halfW + 10.0) : 13.5;
      const maxEdge = halfW * 2.85 + 50.0;
      const flankDist = minEdge + Math.pow(hash1(s + 5), 0.78) * Math.max(22.0, maxEdge - minEdge);
      const rx = courseC + side * flankDist;

      // HARD GUARD 1: Spawn zone (z = 0 .. -80m) completely clear inside halfW + 10m
      if (d >= 0 && d < 80 && Math.abs(rx - courseC) < halfW + 10.0) continue;
      // HARD GUARD 2: Central downhill corridor (>= 26m wide) completely clear everywhere
      if (Math.abs(rx - courseC) < 13.0) continue;
      if (Math.abs(rx - safeX) < 10.0) continue;
      if (this.isJumpZone(rz) && Math.abs(rx - courseC) < 16.0) continue;

      // Avoid planting trees inside checkpoint gates
      const gateDist = Math.abs((d % GATE_INTERVAL));
      if (d > 100 && (gateDist < 14 || gateDist > GATE_INTERVAL - 14) && Math.abs(rx - courseC) < 16) {
        continue;
      }

      this.getNormal(rx, rz, this._tmpVec);
      if (this._tmpVec.y < 0.65) continue; // Keep pines firmly grounded on skiable/forested slopes

      const ry = this.getHeight(rx, rz);
      const distFromCenter = Math.abs(rx - courseC);
      // Keep trees near the corridor modest (0.62-0.92); tall majestic pines further up slopes
      const scale = distFromCenter < 24.0
        ? 0.62 + hash1(s + 6) * 0.30
        : 0.92 + hash1(s + 6) * 0.58;
      // 5-point perimeter base sampling + slope sink so trunks never float on steep walls
      const pr = 0.65 * scale;
      const minBaseY = Math.min(
        ry,
        this.getHeight(rx + pr, rz),
        this.getHeight(rx - pr, rz),
        this.getHeight(rx, rz + pr),
        this.getHeight(rx, rz - pr)
      );
      const ny = this._tmpVec.y;
      const slopeTan = Math.sqrt(Math.max(0, 1 - ny * ny)) / Math.max(0.35, ny);
      const treeY = minBaseY - (0.45 + slopeTan * 0.45) * scale;
      const rotY = hash1(s + 7) * Math.PI * 2;
      const leanX = (hash1(s + 8) - 0.5) * 0.05;
      const leanZ = (hash1(s + 9) - 0.5) * 0.05;

      const tree = {
        id: chunkIdx * 10000 + i,
        x: rx,
        y: treeY,
        z: rz,
        scale,
        rotY,
        leanX,
        leanZ,
        radius: 0.70 * scale
      };
      chunk.trees.push(tree);
      if (distFromCenter < halfW + 14) {
        chunk.obstacles.push({
          id: `t_${tree.id}`,
          x: rx,
          y: ry,
          z: rz,
          radius: tree.radius,
          type: 'tree'
        });
      }
    }

    // Alpine granite boulders scaled by preset.boulderDensity (never inside central corridor)
    const boulderDens = this.preset?.boulderDensity ?? 1.0;
    const boulderAttempts = Math.round((chunkIdx < 0 ? 18 : 34) * boulderDens);
    for (let i = 0; i < boulderAttempts; i++) {
      const s = chunkIdx * 10000 + 5000 + i * 37;
      const rz = minZ + hash1(s + 1) * CHUNK_LENGTH;
      const d = -rz;

      const courseC = this.getCourseCenter(rz);
      const halfW = this.getCorridorHalfWidth(rz);
      const side = hash1(s + 4) < 0.5 ? -1 : 1;
      const minB = d < 80 ? (halfW + 12.0) : 14.0;
      const rx = courseC + side * (minB + hash1(s + 5) * (halfW * 1.65));

      // HARD GUARD: Spawn zone & >= 26m central corridor completely clear of boulders
      if (d >= 0 && d < 80 && Math.abs(rx - courseC) < halfW + 10.0) continue;
      if (Math.abs(rx - courseC) < 13.0) continue;
      if (this.isJumpZone(rz) && Math.abs(rx - courseC) < 16.0) continue;

      this.getNormal(rx, rz, this._tmpVec);
      if (this._tmpVec.y < 0.74) continue; // Firmly seated on gentle/mid slopes only

      const ry = this.getHeight(rx, rz);
      const scale = Math.abs(rx - courseC) < 24.0
        ? 0.95 + hash1(s + 6) * 1.05
        : 1.8 + hash1(s + 6) * 2.5;
      const rotY = hash1(s + 7) * Math.PI * 2;
      const rotZ = (hash1(s + 8) - 0.5) * 0.18;

      const boulder = {
        id: chunkIdx * 10000 + 5000 + i,
        x: rx,
        y: ry - scale * 0.48,
        z: rz,
        scale,
        rotY,
        rotZ,
        radius: scale * 0.90
      };
      chunk.boulders.push(boulder);
      if (Math.abs(rx - courseC) < halfW + 14) {
        chunk.obstacles.push({
          id: `b_${boulder.id}`,
          x: rx,
          y: ry,
          z: rz,
          radius: boulder.radius,
          type: 'rock'
        });
      }
    }
  }

  _updateCheckpointGates(skierZ) {
    const firstGateIdx = Math.max(1, Math.floor((-skierZ - 35) / GATE_INTERVAL) + 1);
    for (let i = 0; i < this.gatePool.length; i++) {
      const slot = this.gatePool[i];
      const gateIdx = firstGateIdx + i;
      const dist = gateIdx * GATE_INTERVAL;
      const gz = -dist;

      if (slot.gateIndex !== gateIdx) {
        slot.gateIndex = gateIdx;
        slot.z = gz;
        slot.centerX = this.getCourseCenter(gz);
        const span = 9.0;
        slot.halfSpan = span;

        const lx = slot.centerX - span;
        const rx = slot.centerX + span;
        slot.leftPole.position.set(lx, this.getHeight(lx, gz) - 0.25, gz);
        slot.rightPole.position.set(rx, this.getHeight(rx, gz) - 0.25, gz);
        slot.group.visible = true;
      }
    }
  }

  _rebuildInstances(skierX, skierZ) {
    let highCount = 0;
    let lowCount = 0;
    let boulderCount = 0;
    const dummy = this._dummy;

    for (const chunk of this.chunks) {
      if (chunk.chunkIdx === null) continue;

      for (const tree of chunk.trees) {
        const dx = tree.x - skierX;
        const dz = tree.z - skierZ;
        const distSq = dx * dx + dz * dz;
        dummy.position.set(tree.x, tree.y, tree.z);
        dummy.rotation.set(tree.leanX, tree.rotY, tree.leanZ);
        dummy.scale.setScalar(tree.scale);
        dummy.updateMatrix();

        if (distSq < HIGH_LOD_DIST_SQ && highCount < MAX_HIGH_TREES) {
          this.treeHighMesh.setMatrixAt(highCount++, dummy.matrix);
        } else if (lowCount < MAX_LOW_TREES) {
          this.treeLowMesh.setMatrixAt(lowCount++, dummy.matrix);
        }
      }

      for (const b of chunk.boulders) {
        if (boulderCount >= MAX_BOULDERS) break;
        dummy.position.set(b.x, b.y, b.z);
        dummy.rotation.set(0.15, b.rotY, b.rotZ);
        dummy.scale.setScalar(b.scale);
        dummy.updateMatrix();
        this.boulderMesh.setMatrixAt(boulderCount++, dummy.matrix);
      }
    }

    this.treeHighMesh.count = highCount;
    this.treeLowMesh.count = lowCount;
    this.boulderMesh.count = boulderCount;
    this.treeHighMesh.instanceMatrix.needsUpdate = true;
    this.treeLowMesh.instanceMatrix.needsUpdate = true;
    this.boulderMesh.instanceMatrix.needsUpdate = true;
    this.treeCount = highCount + lowCount;
  }

  update(skierX, skierZ, force = false, elapsedTime = 0) {
    const skierChunkIdx = Math.floor(-skierZ / CHUNK_LENGTH);
    const minNeeded = skierChunkIdx - 1;
    const maxNeeded = skierChunkIdx + (CHUNK_POOL_SIZE - 2);

    let chunksChanged = force || skierChunkIdx !== this.lastSkierChunkIdx;

    if (chunksChanged) {
      this.lastSkierChunkIdx = skierChunkIdx;
      const neededSet = new Set();
      for (let i = minNeeded; i <= maxNeeded; i++) neededSet.add(i);

      // Find reusable chunks outside needed range
      const reusable = [];
      for (const chunk of this.chunks) {
        if (chunk.chunkIdx === null || !neededSet.has(chunk.chunkIdx)) {
          if (chunk.chunkIdx !== null) this.activeChunkMap.delete(chunk.chunkIdx);
          reusable.push(chunk);
        }
      }

      for (let i = minNeeded; i <= maxNeeded; i++) {
        if (!this.activeChunkMap.has(i) && reusable.length > 0) {
          const chunk = reusable.pop();
          this._buildChunk(chunk, i);
          this.activeChunkMap.set(i, chunk);
        }
      }
    }

    // Update LOD tree splits smoothly as skier moves
    this._rebuildInstances(skierX, skierZ);
    this._updateCheckpointGates(skierZ);

    // Subtle wind flutter on checkpoint flags
    for (const gate of this.gatePool) {
      if (!gate.group.visible) continue;
      const flutter = Math.sin(elapsedTime * 5.6 + gate.gateIndex) * 0.16;
      gate.leftFlag.rotation.y = flutter;
      gate.rightFlag.rotation.y = Math.PI - flutter;
    }

    // Update mist, terrain & pine wind-sway shader time
    this.mistMat.uniforms.uTime.value = elapsedTime;
    this.terrainMat.userData.uniforms.uWlTime.value = elapsedTime;
    if (this.pineMat?.userData?.uniforms) {
      this.pineMat.userData.uniforms.uWlTime.value = elapsedTime;
    }

    for (const band of this.mistBands) {
      let worldZ = skierZ + band.offsetZ;
      const swayX = Math.sin(elapsedTime * band.driftSpeed + band.seed) * 18.0;
      const centerX = this.getCourseCenter(worldZ);
      const worldX = centerX + band.sideOffset + swayX;
      const groundY = this.getHeight(worldX, worldZ);
      band.mesh.position.set(worldX, groundY + band.heightOffset, worldZ);
      band.mesh.rotation.y = Math.sin(elapsedTime * 0.08 + band.seed) * 0.18;
    }

    // Follow skier with distant mountain ring (subtle vertical offset so horizon feels vast)
    const baseGround = this.getHeight(skierX, skierZ);
    this.distantMountains.position.set(skierX, baseGround - 55, skierZ);
  }

  /**
   * Returns active obstacles overlapping [z - range, z + range] for zero-overhead collision/near-miss.
   */
  getObstaclesNear(z, range = 22) {
    const out = [];
    const lo = z - range;
    const hi = z + range;
    for (const chunk of this.chunks) {
      if (chunk.chunkIdx === null) continue;
      if (chunk.maxZ < lo || chunk.minZ > hi) continue;
      for (let i = 0; i < chunk.obstacles.length; i++) {
        const obs = chunk.obstacles[i];
        if (obs.z >= lo && obs.z <= hi) {
          out.push(obs);
        }
      }
    }
    return out;
  }

  getActiveGates() {
    return this.gatePool;
  }

  updatePineSightline(camPos, focusPos, fadeActive = 0) {
    const u = this.pineMat?.userData?.uniforms;
    if (!u) return;
    if (camPos) u.uWlCamPos.value.copy(camPos);
    if (focusPos) u.uWlFocusPos.value.copy(focusPos);
    u.uWlFadeActive.value = fadeActive;
  }

  reset() {
    this.lastSkierChunkIdx = null;
    this.activeChunkMap.clear();
    for (const chunk of this.chunks) {
      chunk.chunkIdx = null;
    }
    for (const g of this.gatePool) g.gateIndex = -1;
    this.update(0, 0, true, 0);
  }
}
