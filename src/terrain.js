import * as THREE from 'three';
import {
  ENV_PRESETS,
  STAGE_BY_ID,
  ALPINE_BIOMES,
  GLACIER_RIVER_PRESET,
  TWILIGHT_BIOMES,
  ENDLESS_ALPINE_BIOMES,
  ENDLESS_GLACIER_BIOMES,
  createTerrainMaterial,
  createPineMaterial,
  createMistMaterial,
  createDistantMountainMaterial,
  createWaterfallMaterial,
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

function mergeStaticGeometries(entries) {
  let totalVerts = 0;
  let totalIndices = 0;
  let hasUv = true;
  const prepared = [];

  for (const entry of entries) {
    const g = entry.geo.clone();
    if (entry.matrix) g.applyMatrix4(entry.matrix);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) hasUv = false;
    const pos = g.attributes.position;
    totalVerts += pos.count;
    totalIndices += g.index ? g.index.count : pos.count;
    prepared.push(g);
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = hasUv ? new Float32Array(totalVerts * 2) : null;
  const indices = new Uint32Array(totalIndices);

  let vOffset = 0;
  let iOffset = 0;
  for (const g of prepared) {
    const pos = g.attributes.position;
    const norm = g.attributes.normal;
    const uv = uvs ? g.attributes.uv : null;
    const count = pos.count;

    positions.set(pos.array, vOffset * 3);
    normals.set(norm.array, vOffset * 3);
    if (uvs && uv) uvs.set(uv.array, vOffset * 2);

    if (g.index) {
      const idxArr = g.index.array;
      for (let i = 0; i < idxArr.length; i++) {
        indices[iOffset + i] = idxArr[i] + vOffset;
      }
      iOffset += idxArr.length;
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
  if (uvs) merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  merged.setIndex(new THREE.BufferAttribute(indices, 1));
  return merged;
}

function _createGlowTexture() {
  if (typeof document === 'undefined') return null;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const g = ctx.createRadialGradient(size * 0.5, size * 0.5, 2, size * 0.5, size * 0.5, size * 0.5);
  g.addColorStop(0, 'rgba(255, 224, 150, 0.95)');
  g.addColorStop(0.28, 'rgba(255, 160, 72, 0.58)');
  g.addColorStop(0.62, 'rgba(255, 118, 42, 0.18)');
  g.addColorStop(1, 'rgba(255, 96, 24, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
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
  const trunk = new THREE.CylinderGeometry(0.14, 0.42, 5.2, 7, 1);
  trunk.translate(0, 1.0, 0);
  trunk.computeVertexNormals();
  parts.push({ geo: trunk, color: bark, aoMinY: -1.6, aoMaxY: 3.6 });

  // 5 lush overlapping smooth rounded tiers (slimmed segments for high FPS)
  const tiers = [
    { r: 2.38, h: 2.85, y: 3.05, rSegs: 12, hSegs: 3, c: pineDeep, snowAmt: 0.78, seed: 11 },
    { r: 2.02, h: 2.65, y: 4.45, rSegs: 11, hSegs: 3, c: pineMid, snowAmt: 0.84, seed: 23 },
    { r: 1.62, h: 2.45, y: 5.80, rSegs: 10, hSegs: 2, c: pineDeep, snowAmt: 0.88, seed: 37 },
    { r: 1.20, h: 2.25, y: 7.08, rSegs: 9, hSegs: 2, c: pineMid, snowAmt: 0.92, seed: 53 },
    { r: 0.78, h: 2.05, y: 8.30, rSegs: 8, hSegs: 2, c: pineMid, snowAmt: 0.95, seed: 67 }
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
const GATE_INTERVAL = 115;

export class TerrainSystem {
  constructor(scene, isMobile = false, lowSpec = false, skipInitialBuild = false) {
    this.scene = scene;
    this.isMobile = Boolean(isMobile);
    this.lowSpec = Boolean(isMobile || lowSpec);
    this._lowSpecForced = false;

    this.segX = this.lowSpec ? 48 : 64;
    this.segZ = this.lowSpec ? 20 : 24;
    this.cellX = CHUNK_WIDTH / this.segX;
    this.cellZ = CHUNK_LENGTH / this.segZ;
    this.chunkPoolSize = this.lowSpec ? 6 : 7;
    this.maxHighTrees = this.lowSpec ? 150 : 360;
    this.maxLowTrees = this.lowSpec ? 420 : 820;
    this.maxBoulders = this.lowSpec ? 130 : 260;
    this.highLodDistSq = this.lowSpec ? 55 * 55 : 85 * 85;
    this.mistBandCount = this.lowSpec ? 5 : 10;

    this._gridH = new Float32Array((this.segX + 3) * (this.segZ + 3));
    this._lastInstX = 1e9;
    this._lastInstZ = 1e9;
    this._bouldersDirty = true;
    this._lastMistZ = 1e9;
    this._mistFrame = 0;

    this.mapId = 'SUNRISE_RIDGE';
    this.stageMeta = STAGE_BY_ID.SUNRISE_RIDGE;
    this.endlessMode = false;
    this.tutorialMode = false;
    this._hideFinishArch = false;
    this.preset = ENV_PRESETS[0];
    this.terrainMat = createTerrainMaterial(this.lowSpec);
    this.mistMat = createMistMaterial();
    this.distantMat = createDistantMountainMaterial();
    this.waterfallMat = createWaterfallMaterial();

    this.chunks = [];
    this.activeChunkMap = new Map();
    this.lastSkierChunkIdx = null;
    this.treeCount = 0;

    // Reusable transform & loop helpers (avoids per-frame GC churn)
    this._dummy = new THREE.Object3D();
    this._tmpVec = new THREE.Vector3();
    this._sunDirTmp = new THREE.Vector3();
    this._neededSet = new Set();
    this._reusableChunks = [];
    this._nearObstacles = [];

    this._initChunkPool();
    this._initInstancedForest();
    this._initCheckpointGates();
    this._initMistBands();
    this._initDistantMountains();
    this._initGlacierLandmarks();
    this._initFinishBasecamp();

    // Populate initial course around z = 0 unless caller immediately selects a stage
    if (!skipInitialBuild) {
      this.update(0, 0, true);
    }
  }

  setMap(mapId, skipReset = false) {
    let nextMap = 'SUNRISE_RIDGE';
    if (mapId === 'GLACIER_RIVER') nextMap = 'GLACIER_RIVER';
    else if (mapId === 'TWILIGHT_SUMMIT') nextMap = 'TWILIGHT_SUMMIT';
    this.mapId = nextMap;
    this.stageMeta = STAGE_BY_ID[nextMap];
    if (this.glacierGroup) {
      this.glacierGroup.visible = !this.tutorialMode && nextMap === 'GLACIER_RIVER';
    }
    if (this.terrainMat?.userData?.uniforms?.uWlVolcanic) {
      this.terrainMat.userData.uniforms.uWlVolcanic.value =
        !this.tutorialMode && nextMap === 'GLACIER_RIVER' ? 1.0 : 0.0;
    }
    if (!skipReset) {
      this.reset();
    }
  }

  setEndlessMode(enabled, hideFinishArch = enabled) {
    this.endlessMode = Boolean(enabled);
    this._hideFinishArch = Boolean(enabled && hideFinishArch);
    if (this.finishGroup) {
      this.finishGroup.visible = !this._hideFinishArch && !this.tutorialMode;
    }
  }

  setTutorialMode(enabled, skipReset = false) {
    this.tutorialMode = Boolean(enabled);
    if (this.finishGroup) {
      this.finishGroup.visible = !this.tutorialMode && !this._hideFinishArch;
    }
    if (this.glacierGroup) {
      this.glacierGroup.visible = !this.tutorialMode && this.mapId === 'GLACIER_RIVER';
    }
    if (this.terrainMat?.userData?.uniforms?.uWlVolcanic) {
      this.terrainMat.userData.uniforms.uWlVolcanic.value =
        !this.tutorialMode && this.mapId === 'GLACIER_RIVER' ? 1.0 : 0.0;
    }
    if (!skipReset) {
      this.reset();
    }
  }

  getGateInterval() {
    return this.stageMeta?.gateInterval ?? GATE_INTERVAL;
  }

  /**
   * Returns active 500m biome for Tour mode (fixed 2,000m) or seamless Endless loops.
   */
  getBiomeAtDistance(d) {
    const safeD = Math.max(0, d);
    if (this.endlessMode) {
      if (this.mapId === 'GLACIER_RIVER') {
        const idx = Math.floor(safeD / 500) % ENDLESS_GLACIER_BIOMES.length;
        return { index: idx, biome: ENDLESS_GLACIER_BIOMES[idx] };
      }
      const offset = this.mapId === 'TWILIGHT_SUMMIT' ? 4 : 0;
      const idx = (Math.floor(safeD / 500) + offset) % ENDLESS_ALPINE_BIOMES.length;
      return { index: idx, biome: ENDLESS_ALPINE_BIOMES[idx] };
    }
    if (this.mapId === 'GLACIER_RIVER') {
      return { index: 0, biome: GLACIER_RIVER_PRESET };
    }
    const wrapped = safeD % 2000;
    let idx = 0;
    if (wrapped >= 1500) idx = 3;
    else if (wrapped >= 1000) idx = 2;
    else if (wrapped >= 500) idx = 1;
    const list = this.mapId === 'TWILIGHT_SUMMIT' ? TWILIGHT_BIOMES : ALPINE_BIOMES;
    return { index: idx, biome: list[idx] };
  }

  applyPreset(preset) {
    if (!preset) return;
    this.preset = preset;
    this.updateAtmosphereUniforms(preset);
    this.reset();
  }

  /**
   * Lightweight live uniform update for smooth biome cross-fades (NO chunk rebuild!).
   */
  updateAtmosphereUniforms(preset) {
    if (!preset) return;
    const sd = preset.sunDir;
    const sunDir = this._sunDirTmp.set(sd[0], sd[1], sd[2]).normalize();

    const tu = this.terrainMat.userData.uniforms;
    tu.uWlSunDir.value.copy(sunDir);
    tu.uWlSunColor.value.set(preset.sunColor);
    tu.uWlShadowBlue.value.set(preset.shadowBlue);
    tu.uWlSnowLit.value.set(preset.snowLit);
    tu.uWlSnowCool.value.set(preset.snowCool);
    if (tu.uWlVolcanic) {
      tu.uWlVolcanic.value = !this.tutorialMode && this.mapId === 'GLACIER_RIVER' ? 1.0 : 0.0;
    }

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

    if (this.waterfallMat?.uniforms?.uFogColor) {
      this.waterfallMat.uniforms.uFogColor.value.set(preset.fogColor);
    }
  }

  /**
   * Smooth meandering valley / canyon centerline (downhill is -Z).
   */
  getCourseCenter(z) {
    if (this.tutorialMode) return 0;
    const d = Math.max(0, -z);
    const ramp = smoothstep(0, 140, d);
    if (this.mapId === 'GLACIER_RIVER') {
      return ramp * (
        Math.sin(d * 0.0052) * 24.0 +
        Math.sin(d * 0.0112 + 0.9) * 11.5 +
        Math.cos(d * 0.0028 + 0.5) * 10.0
      );
    }
    return ramp * (
      Math.sin(d * 0.0046) * 28.0 +
      Math.sin(d * 0.0115 + 1.4) * 14.0 +
      Math.cos(d * 0.0023 + 0.6) * 18.0
    );
  }

  /**
   * Half-width of the turquoise frozen river channel on GLACIER_RIVER (~8.2 - 11.8m).
   */
  getRiverHalfWidth(z) {
    const d = Math.max(0, -z);
    const wave = Math.sin(d * 0.013 + 0.4) * 0.5 + 0.5;
    const widen = Math.cos(d * 0.0062 + 1.2) * 0.5 + 0.5;
    const startWide = (1.0 - smoothstep(0, 120, d)) * 2.2;
    return 8.2 + wave * 2.4 + widen * 1.2 + startWide;
  }

  /**
   * Continuous surface ice mask [0..1]: 1 = solid glacial ice, 0 = snow.
   */
  getSurfaceMask(x, z) {
    if (this.tutorialMode) return 0;
    const d = Math.max(0, -z);
    if (this.mapId === 'GLACIER_RIVER') {
      // Pure snow ski corridor in the center; negative mask = flowing lava along both outer volcanic flanks
      const finishFade = 1.0 - smoothstep(1945, 1978, d) * (1.0 - smoothstep(2028, 2060, d));
      if (finishFade <= 0.01) return 0;
      const c = this.getCourseCenter(z);
      const snowHW = this.getRiverHalfWidth(z) + 3.2; // ~11.4 - 15.0m half-width (23 - 30m snow piste)
      const dist = Math.abs(x - c);
      if (dist <= snowHW + 0.8) return 0;
      const organic = (fbm2D(x * 0.075 + 2.1, z * 0.075 - 1.4, 2) - 0.5) * 2.8;
      const fd = dist + organic;

      // Primary continuous molten lava rivers hugging both outer snowbanks
      const flankChannel =
        smoothstep(snowHW + 1.0, snowHW + 3.6, fd) *
        (1.0 - smoothstep(snowHW + 12.0, snowHW + 17.5, fd));

      // Secondary branching lava veins cascading down higher dark volcanic walls
      const streamNoise = fbm2D(x * 0.032 + 5.7, z * 0.024 - 3.1, 2);
      const wallZone =
        smoothstep(snowHW + 9.5, snowHW + 14.5, fd) *
        (1.0 - smoothstep(snowHW + 29.0, snowHW + 38.0, fd));
      const branchStreams = smoothstep(0.46, 0.72, streamNoise) * wallZone;

      const lavaMask = Math.max(flankChannel, branchStreams * 0.92) * finishFade;
      return lavaMask > 0.01 ? -lavaMask : 0;
    }
    if (this.mapId === 'TWILIGHT_SUMMIT') {
      // Stage 3 finale: alternating powder snow and glacial ice patches along the summit run
      if (d < 70) return 0;
      const finishFade = 1.0 - smoothstep(1945, 1978, d) * (1.0 - smoothstep(2028, 2055, d));
      const band = Math.sin(d * 0.0175) * 0.5 + 0.5;
      const iceZone = smoothstep(0.46, 0.72, band);
      if (iceZone <= 0.01 || finishFade <= 0.01) return 0;
      const c = this.getCourseCenter(z);
      const dist = Math.abs(x - c);
      const organic = (fbm2D(x * 0.07 + 3.1, z * 0.07 - 2.3, 2) - 0.5) * 2.2;
      return smoothstep(15.0, 5.5, dist + organic) * iceZone * finishFade * 0.94;
    }
    // Stage 1 (SUNRISE_RIDGE): keep clean snow with subtle icy streaks in the final 1500..2000m chute
    const wrapped = d % 2000;
    if (wrapped >= 1490 && wrapped <= 2000) {
      const biomeFade = smoothstep(1490, 1560, wrapped) * (1.0 - smoothstep(1930, 1975, wrapped));
      if (biomeFade > 0.01) {
        const c = this.getCourseCenter(z);
        const dist = Math.abs(x - c);
        return smoothstep(13.0, 5.5, dist) * biomeFade * 0.92;
      }
    }
    return 0;
  }

  getSurfaceType(x, z) {
    return this.getSurfaceMask(x, z) >= 0.35 ? 'ice' : 'snow';
  }

  /**
   * Natural convex moguls / rollers (0.55 - 1.15m) that pop fast skiers/skaters airborne.
   */
  getMogulBump(x, z) {
    if (this.tutorialMode) return 0;
    const d = -z;
    if (d < 75) return 0;
    // Keep 2000m finish flat for the basecamp arch
    const finishFade = 1.0 - smoothstep(1940, 1970, d) * (1.0 - smoothstep(2030, 2060, d));
    if (finishFade <= 0.01) return 0;

    const c = this.getCourseCenter(z);
    const dist = Math.abs(x - c);
    if (dist > 26) return 0;

    const edgeFade = smoothstep(26, 6, dist);
    const cellZ = Math.floor(d / 44);
    const localZ = (d - cellZ * 44) - 22;
    const seed = hash1(cellZ * 31 + 17);
    // ~72% of 44m cells have a subtle rounded roller / mogul hump
    if (seed < 0.28) return 0;

    const lateralOffset = (hash1(cellZ * 43 + 9) - 0.5) * (this.mapId === 'GLACIER_RIVER' ? 8.0 : 12.0);
    const dx = x - (c + lateralOffset);
    const width = this.mapId === 'GLACIER_RIVER' ? 7.5 : 8.5;
    const length = 9.2 + seed * 4.6;
    const q = (dx * dx) / (width * width) + (localZ * localZ) / (length * length);
    if (q >= 1.0) return 0;

    const bump = Math.pow(1.0 - q, 1.85);
    const amp = this.mapId === 'GLACIER_RIVER' ? (0.30 + seed * 0.26) : (0.40 + seed * 0.34);
    return bump * amp * edgeFade * finishFade;
  }

  /**
   * Safe sinuous slalom ribbon free of trunks so the course is always thrilling yet fair.
   */
  getSafePathX(z) {
    const d = Math.max(0, -z);
    if (this.mapId === 'GLACIER_RIVER') {
      return this.getCourseCenter(z) + Math.sin(d * 0.024 + 0.5) * 4.0;
    }
    return this.getCourseCenter(z) + Math.sin(d * 0.032 + 0.8) * 6.5;
  }

  /**
   * Playable corridor half-width (canyon width on GLACIER_RIVER; biome-scaled on ALPINE_PEAK).
   */
  getCorridorHalfWidth(z) {
    if (this.tutorialMode) return 34.0;
    const d = Math.max(0, -z);
    if (this.mapId === 'GLACIER_RIVER') {
      return this.getRiverHalfWidth(z) + 9.2;
    }
    const startWide = 1.0 - smoothstep(0, 180, d);
    const wave = Math.sin(d * 0.0085) * 0.5 + 0.5;
    const pinch = Math.cos(d * 0.021 + 0.9) * 0.5 + 0.5;
    const base = 21.5 + wave * 24.0 + pinch * 4.5;
    const biomeScale = this.getBiomeAtDistance(d).biome?.corridorScale ?? 1.0;
    const scaled = (base + startWide * 14.0) * biomeScale;
    return Math.max(16.0, scaled); // Always preserves >= 26m safe central corridor
  }

  /**
   * Natural jump kicker spaced by biome/map settings inside the playable corridor.
   */
  getKickerBoost(x, z) {
    if (this.tutorialMode) return 0;
    const d = -z;
    if (d < 85) return 0;
    // Clear around 2000m finish arch
    if (d > 1935 && d < 2065) return 0;

    const biome = this.mapId === 'GLACIER_RIVER'
      ? GLACIER_RIVER_PRESET
      : this.getBiomeAtDistance(d).biome;
    const spacing = biome?.kickerSpacing ?? 175;
    const kHeight = biome?.kickerHeight ?? 2.85;
    const idx = Math.floor((d + 40) / spacing);
    const centerD = idx * spacing + 45 + (hash1(idx * 13 + 7) - 0.5) * 26;
    const dz = d - centerD;
    if (dz < -22 || dz > 14) return 0;

    const kZ = -centerD;
    const spread = this.mapId === 'GLACIER_RIVER' ? 5.5 : 10.0;
    const kX = this.getCourseCenter(kZ) + (hash1(idx * 29 + 3) - 0.5) * spread;
    const dx = x - kX;
    const halfSpan = this.mapId === 'GLACIER_RIVER' ? 9.5 : 13.5;
    if (Math.abs(dx) > halfSpan) return 0;

    const lateral = smoothstep(halfSpan, halfSpan * 0.3, Math.abs(dx));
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
    if (this.tutorialMode) return false;
    const d = -z;
    if (d < 85 || (d > 1935 && d < 2065)) return false;
    const biome = this.mapId === 'GLACIER_RIVER'
      ? GLACIER_RIVER_PRESET
      : this.getBiomeAtDistance(d).biome;
    const spacing = biome?.kickerSpacing ?? 175;
    const idx = Math.floor((d + 40) / spacing);
    const centerD = idx * spacing + 45 + (hash1(idx * 13 + 7) - 0.5) * 26;
    return d >= centerD - 18 && d <= centerD + 38;
  }

  /**
   * Deterministic height function shared by terrain mesh, physics, cameras, trails, and props.
   */
  getHeight(x, z) {
    const d = Math.max(0, -z);
    if (this.tutorialMode) {
      const rawDist = Math.abs(x);
      return (
        -d * 0.235 +
        smoothstep(26.0, 74.0, rawDist) * 26.0 +
        (fbm2D(x * 0.018, z * 0.018, 3) - 0.5) * (0.45 + smoothstep(24.0, 62.0, rawDist) * 5.5)
      );
    }
    const center = this.getCourseCenter(z);
    const rawDist = Math.abs(x - center);
    const startGentle = smoothstep(0, 60, d);
    const startFlat = 1.0 - smoothstep(0, 26, d);
    // Gentle flat plaza around 2,000m Basecamp Lodge & Finish Arch
    const finishFlat = smoothstep(1950, 1974, d) * (1.0 - smoothstep(2030, 2056, d));

    if (this.mapId === 'GLACIER_RIVER') {
      // Stage 2 (VOLCANO RIDGE): crisp Stage 1-consistent ski pitch with flanking lava channels & volcanic cliffs
      const pitchY =
        -d * 0.375 +
        (Math.sin(d * 0.016) * 4.8 + Math.sin(d * 0.030 + 0.9) * 2.0) * startGentle * (1.0 - finishFlat * 0.72);

      const snowHW = this.getRiverHalfWidth(z) + 3.2;
      const lavaEnd = snowHW + 15.0;
      const organicWallWarp =
        (fbm2D(x * 0.022 + 5.1, z * 0.022 - 3.3, 3) - 0.5) * 5.2;
      const effDist = Math.max(0, rawDist + organicWallWarp * smoothstep(snowHW - 1.0, snowHW + 6.0, rawDist));

      let crossY = 0;
      if (effDist <= snowHW) {
        // Clean carvable alpine snow piste with gentle natural undulation
        const snowWave = (fbm2D(x * 0.055, z * 0.055, 2) - 0.5) * 0.42;
        crossY = snowWave * (1.0 - finishFlat * 0.7);
      } else if (effDist <= lavaEnd) {
        // Low snowy lip opening into gently banked glowing volcanic lava channels
        const bt = (effDist - snowHW) / (lavaEnd - snowHW);
        const lip = smoothstep(0.0, 0.22, bt) * (1.0 - smoothstep(0.22, 0.65, bt)) * 1.45;
        const slopeOut = smoothstep(0.32, 1.0, bt) * 5.5;
        const bankNoise = (fbm2D(x * 0.06 + 7.2, z * 0.06 + 1.1, 2) - 0.5) * 0.7;
        crossY = (lip + slopeOut + bankNoise * bt) * (1.0 - finishFlat * 0.5);
      } else {
        // Towering dark volcanic basalt ridges rising 26 - 58m with glowing side magma veins
        const ct = effDist - lavaEnd;
        const strata = fbm2D(x * 0.018 + 2.3, z * 0.018 + 6.7, 3);
        const crag = 1.0 - Math.abs(fbm2D(x * 0.032 - 4.1, z * 0.032 + 2.9, 3) * 2.0 - 1.0);
        const cliffRamp = smoothstep(0, 15.0, ct) * 27.0 + smoothstep(12, 48, ct) * 25.0;
        const shelf = Math.sin(ct * 0.11 + strata * 2.0) * 1.5 * smoothstep(8, 22, ct);
        crossY = (5.5 + cliffRamp + crag * 12.0 * smoothstep(4, 24, ct) + shelf) * (1.0 - finishFlat * 0.25);
        // Keep basecamp lodge shoulder leveled nicely on the right edge at z = -2000
        if (finishFlat > 0.01 && x > center + 8 && x < center + 30) {
          const lodgeFlat = smoothstep(20, 8, Math.abs(x - (center + 18))) * finishFlat;
          crossY = crossY * (1.0 - lodgeFlat * 0.88) + 2.6 * (lodgeFlat * 0.88);
        }
      }

      const kicker = this.getKickerBoost(x, z);
      const mogul = this.getMogulBump(x, z);
      return pitchY + crossY + kicker + mogul;
    }

    // ===== ALPINE_PEAK: 4 distance biomes with steeper ICE CHUTE (1500..2000m) =====
    const wrapped = d % 2000;
    const iceChuteExtra = smoothstep(1480, 1580, wrapped) * (1.0 - smoothstep(1920, 1980, wrapped));
    const baseSlope = -d * 0.395 - iceChuteExtra * 0.0; // Keep C0 continuous pitch; intensify rollovers
    const rolloverWave =
      Math.sin(d * 0.017) * (5.8 + iceChuteExtra * 2.4) +
      Math.sin(d * 0.031 + 1.1) * (2.4 + iceChuteExtra * 1.2);
    const pitchY = baseSlope + rolloverWave * startGentle * (1.0 - finishFlat * 0.72);

    const halfW = this.getCorridorHalfWidth(z);
    const flankMask = smoothstep(12.0, 34.0, rawDist);
    let lateralWarp = 0;
    if (flankMask > 0.001) {
      lateralWarp =
        (fbm2D(x * 0.011 + 4.3, z * 0.011 - 2.1, 4) - 0.5) * 38.0 +
        (fbm2D(x * 0.028 - 7.1, z * 0.028 + 5.4, 3) - 0.5) * 16.0;
    }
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

    let cragHeight = 0;
    if (rawDist > 16.0) {
      const ridgeA = 1.0 - Math.abs(fbm2D(x * 0.014 + 2.7, z * 0.014 - 5.3, 4) * 2.0 - 1.0);
      const ridgeB = 1.0 - Math.abs(fbm2D(x * 0.036 - 9.1, z * 0.036 + 3.8, 3) * 2.0 - 1.0);
      cragHeight =
        (Math.pow(ridgeA, 1.6) * 34.0 + Math.pow(ridgeB, 1.5) * 12.0) *
        smoothstep(16.0, 62.0, rawDist);
    }

    const macro = (fbm2D(x * 0.016, z * 0.016, 4) - 0.5) * 8.5;
    const micro = (fbm2D(x * 0.068 + 11.3, z * 0.068 - 4.7, 2) - 0.5) * 1.25;
    const corridorMask = smoothstep(0, halfW + 18, rawDist);
    const playableDamp = 0.22 + corridorMask * 0.78;

    const kicker = this.getKickerBoost(x, z);
    const mogul = this.getMogulBump(x, z);
    const rough =
      (macro * playableDamp + micro * (0.36 + corridorMask * 0.64)) *
      (1.0 - startFlat * 0.7) *
      (1.0 - finishFlat * 0.78);

    const wallScale = rawDist < 28 ? (1.0 - finishFlat * 0.85) : 1.0;
    return pitchY + (valleyWall + cragHeight) * wallScale + rough + kicker + mogul;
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
    for (let i = 0; i < this.chunkPoolSize; i++) {
      const geo = new THREE.PlaneGeometry(CHUNK_WIDTH, CHUNK_LENGTH, this.segX, this.segZ);
      geo.rotateX(-Math.PI / 2);
      const vCount = geo.attributes.position.count;
      geo.setAttribute('aSurface', new THREE.BufferAttribute(new Float32Array(vCount), 1));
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
    this.treeHighMesh = new THREE.InstancedMesh(highGeo, this.pineMat, this.maxHighTrees);
    this.treeHighMesh.castShadow = !this.lowSpec;
    this.treeHighMesh.receiveShadow = !this.lowSpec;
    this.treeHighMesh.frustumCulled = false;
    this.treeHighMesh.count = 0;
    this.scene.add(this.treeHighMesh);

    const lowGeo = buildPineLowGeometry();
    this.treeLowMesh = new THREE.InstancedMesh(lowGeo, this.pineMat, this.maxLowTrees);
    this.treeLowMesh.castShadow = false;
    this.treeLowMesh.receiveShadow = false;
    this.treeLowMesh.frustumCulled = false;
    this.treeLowMesh.count = 0;
    this.scene.add(this.treeLowMesh);

    const rockTex = this.lowSpec ? { bumpMap: null, roughnessMap: null } : createRockTextures();
    const boulderMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.9,
      metalness: 0.05
    });
    if (rockTex.bumpMap) {
      boulderMat.bumpMap = rockTex.bumpMap;
      boulderMat.bumpScale = 0.12;
    }
    if (rockTex.roughnessMap) {
      boulderMat.roughnessMap = rockTex.roughnessMap;
    }
    const boulderGeo = buildBoulderGeometry();
    this.boulderMesh = new THREE.InstancedMesh(boulderGeo, boulderMat, this.maxBoulders);
    this.boulderMesh.castShadow = false;
    this.boulderMesh.receiveShadow = true;
    this.boulderMesh.frustumCulled = false;
    this.boulderMesh.count = 0;
    this.scene.add(this.boulderMesh);
  }

  getSlalomGateInfo(gateIdx) {
    const interval = this.getGateInterval();
    const dist = gateIdx * interval;
    const gz = -dist;
    const isRed = gateIdx % 2 === 1;
    const side = isRed ? 1 : -1;
    let offset;
    if (this.mapId === 'GLACIER_RIVER') {
      offset = Math.min(3.5, this.getRiverHalfWidth(gz) * 0.36);
    } else if (this.mapId === 'TWILIGHT_SUMMIT') {
      offset = Math.min(6.4, this.getCorridorHalfWidth(gz) * 0.28);
    } else {
      offset = Math.min(5.2, this.getCorridorHalfWidth(gz) * 0.22);
    }
    const halfSpan = this.stageMeta?.gateHalfSpan ?? 6.8;
    return {
      gateIdx,
      dist,
      z: gz,
      color: isRed ? 'RED' : 'BLUE',
      centerX: this.getCourseCenter(gz) + side * offset,
      halfSpan
    };
  }

  _initCheckpointGates() {
    this.gates = [];
    this.gatePool = [];
    const poleGeo = new THREE.CylinderGeometry(0.11, 0.14, 5.0, 7);
    poleGeo.translate(0, 2.5, 0);
    this._redPoleMat = new THREE.MeshStandardMaterial({
      color: '#ef3340',
      emissive: '#b91c28',
      emissiveIntensity: 0.30,
      roughness: 0.35
    });
    this._bluePoleMat = new THREE.MeshStandardMaterial({
      color: '#2589ff',
      emissive: '#1359c2',
      emissiveIntensity: 0.30,
      roughness: 0.35
    });

    const flagGeo = new THREE.PlaneGeometry(1.8, 0.85);
    flagGeo.translate(0.9, 0, 0);
    this._redFlagMat = new THREE.MeshStandardMaterial({
      color: '#ff4252',
      emissive: '#c81e2c',
      emissiveIntensity: 0.28,
      side: THREE.DoubleSide,
      roughness: 0.5
    });
    this._blueFlagMat = new THREE.MeshStandardMaterial({
      color: '#3b9eff',
      emissive: '#1864d4',
      emissiveIntensity: 0.28,
      side: THREE.DoubleSide,
      roughness: 0.5
    });

    for (let i = 0; i < 10; i++) {
      const group = new THREE.Group();
      const leftPole = new THREE.Mesh(poleGeo, this._redPoleMat);
      leftPole.castShadow = false;
      const rightPole = new THREE.Mesh(poleGeo, this._redPoleMat);
      rightPole.castShadow = false;

      const leftFlag = new THREE.Mesh(flagGeo, this._redFlagMat);
      leftFlag.position.set(0.08, 4.15, 0);
      leftPole.add(leftFlag);

      const rightFlag = new THREE.Mesh(flagGeo, this._redFlagMat);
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
        color: 'RED',
        z: 0,
        centerX: 0,
        halfSpan: 6.8
      });
    }
  }

  _initMistBands() {
    this.mistBands = [];
    const geo = new THREE.PlaneGeometry(1, 1);
    for (let i = 0; i < this.mistBandCount; i++) {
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

  _initGlacierLandmarks() {
    this.glacierGroup = new THREE.Group();
    this.glacierGroup.visible = this.mapId === 'GLACIER_RIVER';
    this.scene.add(this.glacierGroup);

    const basaltMat = new THREE.MeshStandardMaterial({
      color: '#221E22',
      emissive: '#3D1408',
      emissiveIntensity: 0.22,
      roughness: 0.88,
      metalness: 0.08
    });
    const timberMat = new THREE.MeshStandardMaterial({
      color: '#463228',
      roughness: 0.9,
      metalness: 0.04
    });
    const timberDarkMat = new THREE.MeshStandardMaterial({
      color: '#2A1F1A',
      roughness: 0.94
    });
    const cableMat = new THREE.MeshStandardMaterial({
      color: '#25262E',
      roughness: 0.58,
      metalness: 0.42
    });
    const rockTex = this.lowSpec ? { bumpMap: null } : createRockTextures();
    const archRockMat = new THREE.MeshStandardMaterial({
      color: '#26242C',
      roughness: 0.92,
      metalness: 0.06
    });
    if (rockTex.bumpMap) {
      archRockMat.bumpMap = rockTex.bumpMap;
      archRockMat.bumpScale = 0.14;
    }
    const snowCapMat = new THREE.MeshStandardMaterial({
      color: '#CFD8E4',
      roughness: 0.78
    });

    const dummy = this._dummy;

    // 1. 4 Scrolling Emissive Lavafalls on flanking volcanic cliffs (zero PointLights, zero shadows)
    this.waterfalls = [];
    const fallGeo = new THREE.PlaneGeometry(11.5, 42, 4, 8);
    const spireGeo = new THREE.ConeGeometry(0.95, 5.0, 6);
    const moundGeo = new THREE.SphereGeometry(5.5, 9, 6);
    moundGeo.scale(1.3, 0.34, 1.15);
    const mistGeo = new THREE.PlaneGeometry(24, 16);

    for (let i = 0; i < 4; i++) {
      const grp = new THREE.Group();
      const curtain = new THREE.Mesh(fallGeo, this.waterfallMat);
      curtain.position.set(0, 20, 0);
      curtain.renderOrder = 3;
      curtain.castShadow = false;
      curtain.receiveShadow = false;
      grp.add(curtain);

      const basaltParts = [];
      for (let k = -2; k <= 2; k++) {
        const s = 0.65 + hash1(i * 19 + k + 10) * 0.85;
        const r = 0.7 + hash1(k * 7 + i) * 0.55;
        dummy.position.set(k * 2.2, s * 1.4, 1.3 + hash1(i + k * 3) * 0.6);
        dummy.rotation.set(0, hash1(k * 13) * 2.0, (hash1(i * 5 + k) - 0.5) * 0.18);
        dummy.scale.set(r, s, r);
        dummy.updateMatrix();
        basaltParts.push({ geo: spireGeo, matrix: dummy.matrix.clone() });
      }
      dummy.position.set(0, 0.35, 1.2);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      basaltParts.push({ geo: moundGeo, matrix: dummy.matrix.clone() });

      const mergedBasalt = new THREE.Mesh(mergeStaticGeometries(basaltParts), basaltMat);
      mergedBasalt.castShadow = false;
      mergedBasalt.receiveShadow = false;
      grp.add(mergedBasalt);

      const mist = new THREE.Mesh(mistGeo, this.mistMat);
      mist.position.set(0, 4.8, 2.2);
      mist.renderOrder = 4;
      grp.add(mist);

      grp.frustumCulled = false;
      this.glacierGroup.add(grp);
      this.waterfalls.push({ group: grp, mist, slotIdx: -1 });
    }

    // 2. 2 Wooden Suspension Bridges (merged per material -> 3 meshes per bridge)
    this.bridges = [];
    const spanW = 48;
    const deckSegs = 24;
    const plankGeo = new THREE.BoxGeometry(1.45, 0.24, 3.8);
    const towerGeo = new THREE.BoxGeometry(1.0, 12.5, 1.0);
    const beamGeo = new THREE.BoxGeometry(1.1, 0.85, 5.4);
    const ropeGeo = new THREE.CylinderGeometry(0.055, 0.055, 1, 5);

    const darkParts = [];
    const lightParts = [];
    const cableParts = [];

    for (const sx of [-spanW * 0.5, spanW * 0.5]) {
      for (const sz of [-2.0, 2.0]) {
        dummy.position.set(sx, 3.8, sz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        darkParts.push({ geo: towerGeo, matrix: dummy.matrix.clone() });
      }
      dummy.position.set(sx, 9.2, 0);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      lightParts.push({ geo: beamGeo, matrix: dummy.matrix.clone() });
    }
    for (let i = 0; i <= deckSegs; i++) {
      const t = i / deckSegs;
      const x = (t - 0.5) * spanW;
      const sag = -Math.sin(t * Math.PI) * 1.4;
      dummy.position.set(x, sag, 0);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      (i % 2 === 0 ? lightParts : darkParts).push({ geo: plankGeo, matrix: dummy.matrix.clone() });
    }
    for (const zSide of [-1.95, 1.95]) {
      const pts = [];
      for (let i = 0; i <= 16; i++) {
        const t = i / 16;
        pts.push(new THREE.Vector3((t - 0.5) * spanW, 9.2 - Math.sin(t * Math.PI) * 6.4, zSide));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      cableParts.push({ geo: new THREE.TubeGeometry(curve, 18, 0.12, 5, false), matrix: null });

      for (let i = 2; i <= 14; i += 2) {
        const t = i / 16;
        const x = (t - 0.5) * spanW;
        const topY = 9.2 - Math.sin(t * Math.PI) * 6.4;
        const botY = -Math.sin(t * Math.PI) * 1.4;
        const len = Math.max(0.5, topY - botY);
        dummy.position.set(x, (topY + botY) * 0.5, zSide);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, len, 1);
        dummy.updateMatrix();
        cableParts.push({ geo: ropeGeo, matrix: dummy.matrix.clone() });
      }
    }

    const brDarkGeo = mergeStaticGeometries(darkParts);
    const brLightGeo = mergeStaticGeometries(lightParts);
    const brCableGeo = mergeStaticGeometries(cableParts);
    for (const cp of cableParts) {
      if (!cp.matrix) cp.geo.dispose();
    }

    for (let b = 0; b < 2; b++) {
      const grp = new THREE.Group();
      grp.add(
        new THREE.Mesh(brDarkGeo, timberDarkMat),
        new THREE.Mesh(brLightGeo, timberMat),
        new THREE.Mesh(brCableGeo, cableMat)
      );
      grp.frustumCulled = false;
      this.glacierGroup.add(grp);
      this.bridges.push({ group: grp, slotIdx: -1 });
    }

    // 3. 2 Dark Volcanic Basalt Arches with light ash/snow caps (no cyan icicles, no shadows)
    this.rockArches = [];
    const segGeo = new THREE.DodecahedronGeometry(3.6, 1);
    const capGeo = new THREE.DodecahedronGeometry(3.1, 0);
    for (let a = 0; a < 2; a++) {
      const grp = new THREE.Group();
      const stoneParts = [];
      const capParts = [];
      const archSegs = 13;
      const archRx = 23.5;
      const archRy = 14.5;
      for (let i = 0; i <= archSegs; i++) {
        const ang = (i / archSegs) * Math.PI;
        const x = Math.cos(ang) * archRx;
        const y = Math.sin(ang) * archRy;
        const z = (hash1(i * 11 + a * 7) - 0.5) * 1.8;
        const s = 0.85 + Math.abs(Math.cos(ang)) * 0.45;

        dummy.position.set(x, y, z);
        dummy.rotation.set(hash1(i) * 0.5, hash1(i * 3) * 0.8, ang * 0.6);
        dummy.scale.set(s * 1.15, s * 0.92, 1.3 + hash1(i * 5) * 0.5);
        dummy.updateMatrix();
        stoneParts.push({ geo: segGeo, matrix: dummy.matrix.clone() });

        if (y > 4.5) {
          dummy.position.set(x, y + 2.35, z);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(s * 1.05, 0.34, 1.18);
          dummy.updateMatrix();
          capParts.push({ geo: capGeo, matrix: dummy.matrix.clone() });
        }
      }
      const stoneMesh = new THREE.Mesh(mergeStaticGeometries(stoneParts), archRockMat);
      const capMesh = new THREE.Mesh(mergeStaticGeometries(capParts), snowCapMat);
      stoneMesh.castShadow = false;
      stoneMesh.receiveShadow = false;
      capMesh.castShadow = false;
      capMesh.receiveShadow = false;
      grp.add(stoneMesh, capMesh);
      grp.frustumCulled = false;
      this.glacierGroup.add(grp);
      this.rockArches.push({ group: grp, slotIdx: -1 });
    }
  }

  _initFinishBasecamp() {
    this.finishGroup = new THREE.Group();
    this.finishZ = -2000;
    this.finishCenterX = this.getCourseCenter(this.finishZ);
    this.finishGroup.position.set(
      this.finishCenterX,
      this.getHeight(this.finishCenterX, this.finishZ),
      this.finishZ
    );

    const timberMat = new THREE.MeshStandardMaterial({ color: '#5A3820', roughness: 0.85 });
    const darkLogMat = new THREE.MeshStandardMaterial({ color: '#382214', roughness: 0.92 });
    const roofSnowMat = new THREE.MeshStandardMaterial({ color: '#EEF5FC', roughness: 0.72 });
    const warmWindowMat = new THREE.MeshStandardMaterial({
      color: '#FFD27D',
      emissive: '#FF9A3C',
      emissiveIntensity: 1.65,
      roughness: 0.25
    });
    const bannerAccentMat = new THREE.MeshStandardMaterial({
      color: '#D94E28',
      emissive: '#9E2E14',
      emissiveIntensity: 0.35,
      side: THREE.DoubleSide
    });

    // Twin massive timber finish arch (24m wide, 9.6m tall)
    const archSpan = 12.0;
    const postGeo = new THREE.CylinderGeometry(0.42, 0.56, 11.2, 8);
    const lPost = new THREE.Mesh(postGeo, timberMat);
    lPost.position.set(-archSpan, 4.8, 0);
    lPost.castShadow = false;
    const rPost = lPost.clone();
    rPost.position.x = archSpan;
    this.finishGroup.add(lPost, rPost);

    const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(archSpan * 2 + 3.2, 0.88, 0.92), darkLogMat);
    crossBeam.position.set(0, 9.6, 0);
    crossBeam.castShadow = false;
    this.finishGroup.add(crossBeam);

    // Canvas banner reading BASECAMP · 2000M (fallback solid banner in Node)
    let bannerMat = bannerAccentMat;
    if (typeof document !== 'undefined') {
      const bc = document.createElement('canvas');
      bc.width = 512;
      bc.height = 128;
      const bCtx = bc.getContext('2d');
      if (bCtx) {
        bCtx.fillStyle = '#B8391E';
        bCtx.fillRect(0, 0, 512, 128);
        bCtx.strokeStyle = '#FFD166';
        bCtx.lineWidth = 6;
        bCtx.strokeRect(8, 8, 496, 112);
        bCtx.fillStyle = '#FFF8EE';
        bCtx.font = 'bold 46px sans-serif';
        bCtx.textAlign = 'center';
        bCtx.textBaseline = 'middle';
        bCtx.fillText('BASECAMP · 2,000M', 256, 66);
        const tex = new THREE.CanvasTexture(bc);
        tex.colorSpace = THREE.SRGBColorSpace;
        bannerMat = new THREE.MeshStandardMaterial({
          map: tex,
          emissive: '#4D1A0E',
          emissiveIntensity: 0.35,
          side: THREE.DoubleSide
        });
      }
    }
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(16.0, 2.3), bannerMat);
    banner.position.set(0, 8.15, 0.52);
    this.finishGroup.add(banner);
    const bannerBack = banner.clone();
    bannerBack.position.z = -0.52;
    bannerBack.rotation.y = Math.PI;
    this.finishGroup.add(bannerBack);

    // Warm hanging lanterns along crossbeam
    const lanternGeo = new THREE.SphereGeometry(0.32, 8, 8);
    for (const lx of [-8.2, -4.1, 4.1, 8.2]) {
      const lantern = new THREE.Mesh(lanternGeo, warmWindowMat);
      lantern.position.set(lx, 8.95, 0);
      this.finishGroup.add(lantern);
    }

    // Waving finish flags above posts
    const flagGeo = new THREE.BoxGeometry(2.4, 1.0, 0.08);
    this.finishFlags = [];
    for (const side of [-1, 1]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.0, 6), darkLogMat);
      pole.position.set(side * archSpan, 11.4, 0);
      const flag = new THREE.Mesh(flagGeo, bannerAccentMat);
      flag.position.set(side * 1.15, 1.0, 0);
      pole.add(flag);
      this.finishGroup.add(pole);
      this.finishFlags.push(flag);
    }

    // Cozy A-frame Mountain Basecamp Lodge on right shoulder
    const lodge = new THREE.Group();
    const lodgeX = 18.0;
    const lodgeBaseY = this.getHeight(this.finishCenterX + lodgeX, this.finishZ - 6) - this.finishGroup.position.y;
    lodge.position.set(lodgeX, Math.max(-0.2, lodgeBaseY), -6);

    const wall = new THREE.Mesh(new THREE.BoxGeometry(10.5, 5.2, 8.2), timberMat);
    wall.position.set(0, 2.2, 0);
    wall.castShadow = false;
    wall.receiveShadow = true;
    lodge.add(wall);

    // Pitched snow-covered A-frame roof
    const roofGeo = new THREE.ConeGeometry(8.4, 6.2, 4);
    roofGeo.rotateY(Math.PI * 0.25);
    roofGeo.scale(1.05, 1.0, 0.92);
    const roof = new THREE.Mesh(roofGeo, roofSnowMat);
    roof.position.set(0, 7.6, 0);
    roof.castShadow = false;
    lodge.add(roof);

    // Stone chimney
    const chimney = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 4.0, 1.2),
      new THREE.MeshStandardMaterial({ color: '#454D5A', roughness: 0.92 })
    );
    chimney.position.set(3.2, 8.2, -1.8);
    lodge.add(chimney);

    // Warm glowing front windows & wooden porch
    for (const wx of [-2.8, 0, 2.8]) {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(1.85, 2.0), warmWindowMat);
      win.position.set(wx, 2.6, 4.14);
      lodge.add(win);
    }
    const porch = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.45, 2.8), darkLogMat);
    porch.position.set(0, 0.1, 5.2);
    lodge.add(porch);

    // Lightweight additive glow halo replacing PointLight (eliminates PointLight loop on entire scene!)
    const glowTex = _createGlowTexture();
    const glowMatBase = glowTex
      ? new THREE.MeshBasicMaterial({
          map: glowTex,
          transparent: true,
          opacity: 0.58,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide
        })
      : null;
    this.lodgeGlowHalo = null;
    if (glowMatBase) {
      this.lodgeGlowHalo = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), glowMatBase);
      this.lodgeGlowHalo.position.set(-2.2, 3.6, 5.2);
      lodge.add(this.lodgeGlowHalo);
    }

    // Warm glowing eaves lanterns along front overhang (brightened on Stage 3 TWILIGHT SUMMIT)
    this.lodgeLanternMat = new THREE.MeshStandardMaterial({
      color: '#FFE0A3',
      emissive: '#FFAE42',
      emissiveIntensity: 1.5,
      roughness: 0.25
    });
    const eavesLanternGeo = new THREE.SphereGeometry(0.24, 8, 8);
    for (const ex of [-4.2, -1.4, 1.4, 4.2]) {
      const el = new THREE.Mesh(eavesLanternGeo, this.lodgeLanternMat);
      el.position.set(ex, 4.9, 4.65);
      lodge.add(el);
    }

    // Cozy stone-ring campfire in front-left of the lodge porch
    this.campfireGroup = new THREE.Group();
    this.campfireGroup.position.set(-4.8, 0.05, 8.2);
    const stoneMat = new THREE.MeshStandardMaterial({ color: '#4A515E', roughness: 0.92 });
    const stoneGeo = new THREE.DodecahedronGeometry(0.32, 0);
    for (let s = 0; s < 6; s++) {
      const ang = (s / 6) * Math.PI * 2;
      const st = new THREE.Mesh(stoneGeo, stoneMat);
      st.position.set(Math.cos(ang) * 0.95, 0.14, Math.sin(ang) * 0.95);
      st.scale.set(1.15, 0.65, 1.0);
      this.campfireGroup.add(st);
    }
    const logGeo = new THREE.CylinderGeometry(0.11, 0.13, 1.45, 6);
    logGeo.rotateZ(Math.PI * 0.44);
    for (let l = 0; l < 3; l++) {
      const lg = new THREE.Mesh(logGeo, darkLogMat);
      lg.rotation.y = (l / 3) * Math.PI;
      lg.position.y = 0.22;
      this.campfireGroup.add(lg);
    }
    const emberMat = new THREE.MeshStandardMaterial({
      color: '#FF5A1F',
      emissive: '#FF4500',
      emissiveIntensity: 2.2,
      roughness: 0.6
    });
    const embers = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), emberMat);
    embers.scale.set(1.15, 0.42, 1.15);
    embers.position.y = 0.24;
    this.campfireGroup.add(embers);

    this.campfireFlames = [];
    const outerFlameMat = new THREE.MeshBasicMaterial({ color: '#FF6B1A', transparent: true, opacity: 0.92 });
    const innerFlameMat = new THREE.MeshBasicMaterial({ color: '#FFC43D', transparent: true, opacity: 0.95 });
    const fSpecs = [
      { r: 0.42, h: 1.45, x: 0.0, z: 0.0, mat: outerFlameMat },
      { r: 0.28, h: 1.15, x: 0.16, z: -0.08, mat: innerFlameMat },
      { r: 0.24, h: 0.95, x: -0.15, z: 0.10, mat: outerFlameMat }
    ];
    for (const fs of fSpecs) {
      const fGeo = new THREE.ConeGeometry(fs.r, fs.h, 7);
      fGeo.translate(0, fs.h * 0.5, 0);
      const fm = new THREE.Mesh(fGeo, fs.mat);
      fm.position.set(fs.x, 0.34, fs.z);
      this.campfireGroup.add(fm);
      this.campfireFlames.push(fm);
    }

    this.campfireGlowHalo = null;
    if (glowTex) {
      const fireGlowMat = new THREE.MeshBasicMaterial({
        map: glowTex,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      this.campfireGlowHalo = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 7.2), fireGlowMat);
      this.campfireGlowHalo.position.set(0, 1.4, 0.4);
      this.campfireGroup.add(this.campfireGlowHalo);
    }
    lodge.add(this.campfireGroup);

    this.finishGroup.add(lodge);
    this.finishGroup.frustumCulled = false;
    this.scene.add(this.finishGroup);
    this._positionFinishBasecamp();
  }

  _positionFinishBasecamp() {
    if (!this.finishGroup) return;
    this.finishCenterX = this.getCourseCenter(this.finishZ);
    const gY = this.getHeight(this.finishCenterX, this.finishZ);
    this.finishGroup.position.set(this.finishCenterX, gY, this.finishZ);
  }

  _updateGlacierLandmarks(skierZ, elapsedTime) {
    if (!this.glacierGroup) return;
    const active = this.mapId === 'GLACIER_RIVER';
    this.glacierGroup.visible = active;
    if (!active) return;

    const dNow = Math.max(0, -skierZ);

    // 4 pooling emissive lavafalls alternating left & right volcanic canyon walls
    const wfSpacing = 185;
    const firstWf = Math.max(0, Math.floor((dNow - 90) / wfSpacing));
    for (let i = 0; i < this.waterfalls.length; i++) {
      const wf = this.waterfalls[i];
      const slot = firstWf + i;
      if (wf.slotIdx !== slot) {
        wf.slotIdx = slot;
        const wz = -(105 + slot * wfSpacing);
        const side = slot % 2 === 0 ? -1 : 1;
        const cX = this.getCourseCenter(wz);
        const snowHW = this.getRiverHalfWidth(wz) + 3.2;
        const bankX = cX + side * (snowHW + 15.8);
        const baseY = this.getHeight(cX + side * (snowHW + 6.0), wz) - 0.5;
        wf.group.position.set(bankX, baseY, wz);
        wf.group.rotation.y = side < 0 ? Math.PI * 0.42 : -Math.PI * 0.42;
      }
      const inRange = Math.abs(wf.group.position.z - skierZ) <= 420;
      wf.group.visible = inRange;
      if (inRange) {
        const pulse = 1.0 + Math.sin(elapsedTime * 1.9 + i * 1.7) * 0.14;
        wf.mist.scale.set(pulse, pulse, 1);
      }
    }

    // 2 pooling wooden suspension bridges high across the gorge
    const brSpacing = 460;
    const firstBr = Math.max(0, Math.floor((dNow - 100) / brSpacing));
    for (let i = 0; i < this.bridges.length; i++) {
      const br = this.bridges[i];
      const slot = firstBr + i;
      if (br.slotIdx !== slot) {
        br.slotIdx = slot;
        const bz = -(195 + slot * brSpacing);
        const cX = this.getCourseCenter(bz);
        const riverY = this.getHeight(cX, bz);
        br.group.position.set(cX, riverY + 14.5 + (slot % 2) * 2.2, bz);
        br.group.rotation.y = (hash1(slot * 17 + 3) - 0.5) * 0.18;
      }
      br.group.visible = Math.abs(br.group.position.z - skierZ) <= 420;
    }

    // 2 pooling natural rock arches spanning over the river (more frequent in Stage 2)
    const arSpacing = 480;
    const firstAr = Math.max(0, Math.floor((dNow - 110) / arSpacing));
    for (let i = 0; i < this.rockArches.length; i++) {
      const ar = this.rockArches[i];
      const slot = firstAr + i;
      if (ar.slotIdx !== slot) {
        ar.slotIdx = slot;
        const az = -(290 + slot * arSpacing);
        const cX = this.getCourseCenter(az);
        const riverY = this.getHeight(cX, az);
        ar.group.position.set(cX, riverY - 0.8, az);
        ar.group.rotation.y = (hash1(slot * 23 + 11) - 0.5) * 0.22;
      }
      ar.group.visible = Math.abs(ar.group.position.z - skierZ) <= 420;
    }

    if (this.waterfallMat?.uniforms?.uTime) {
      this.waterfallMat.uniforms.uTime.value = elapsedTime;
    }
  }

  _updateFinishBasecamp(skierZ, elapsedTime) {
    if (!this.finishGroup) return;
    if (this._hideFinishArch || this.tutorialMode || skierZ > -1450 || skierZ < -2250) {
      this.finishGroup.visible = false;
      return;
    }
    this.finishGroup.visible = true;
    for (let i = 0; i < this.finishFlags.length; i++) {
      this.finishFlags[i].rotation.y = Math.sin(elapsedTime * 4.8 + i * 1.4) * 0.22;
    }

    // Animate cozy campfire flames & additive glow halos (brighter on Stage 3 aurora night)
    const isTwilight = this.mapId === 'TWILIGHT_SUMMIT';
    if (this.campfireFlames) {
      for (let i = 0; i < this.campfireFlames.length; i++) {
        const fm = this.campfireFlames[i];
        const flickY = 0.88 + Math.sin(elapsedTime * (11.0 + i * 2.7) + i * 1.9) * 0.18;
        const flickX = 0.92 + Math.cos(elapsedTime * (8.5 + i * 2.1) + i) * 0.10;
        fm.scale.set(flickX, flickY, flickX);
      }
    }
    if (this.campfireGlowHalo) {
      const pulse = 1.0 + Math.sin(elapsedTime * 10.5) * 0.10 + Math.cos(elapsedTime * 6.3) * 0.06;
      this.campfireGlowHalo.scale.set(pulse, pulse, 1);
      this.campfireGlowHalo.material.opacity = isTwilight ? 0.86 : 0.62;
    }
    if (this.lodgeLanternMat) {
      this.lodgeLanternMat.emissiveIntensity = isTwilight ? 2.6 : 1.5;
    }
    if (this.lodgeGlowHalo) {
      this.lodgeGlowHalo.material.opacity = isTwilight ? 0.72 : 0.42;
    }
  }

  _buildChunk(chunk, chunkIdx) {
    chunk.chunkIdx = chunkIdx;
    const maxZ = -chunkIdx * CHUNK_LENGTH + CHUNK_LENGTH * 0.5; // uphill edge
    const minZ = maxZ - CHUNK_LENGTH; // downhill edge
    const midZ = (maxZ + minZ) * 0.5;
    chunk.minZ = minZ;
    chunk.maxZ = maxZ;

    // Snap X origin to cellX grid so vertices align seamlessly between adjacent chunks
    const centerX = Math.round(this.getCourseCenter(midZ) / this.cellX) * this.cellX;
    chunk.mesh.position.set(centerX, 0, midZ);

    const segX = this.segX;
    const segZ = this.segZ;
    const stride = segX + 3;
    const gridH = this._gridH;
    const x0 = centerX - CHUNK_WIDTH * 0.5;
    const z0 = midZ - CHUNK_LENGTH * 0.5;
    const cellX = this.cellX;
    const cellZ = this.cellZ;

    // Single padded height pass: eliminates 4x redundant getNormal() height evaluations per vertex
    for (let gz = 0; gz < segZ + 3; gz++) {
      const wz = z0 + (gz - 1) * cellZ;
      const row = gz * stride;
      for (let gx = 0; gx < stride; gx++) {
        gridH[row + gx] = this.getHeight(x0 + (gx - 1) * cellX, wz);
      }
    }

    const pos = chunk.geo.attributes.position;
    const norm = chunk.geo.attributes.normal;
    const surf = chunk.geo.attributes.aSurface;
    const inv2CellX = 0.5 / cellX;
    const inv2CellZ = 0.5 / cellZ;
    let i = 0;
    for (let iz = 0; iz <= segZ; iz++) {
      const wz = z0 + iz * cellZ;
      const row = (iz + 1) * stride;
      const rowU = iz * stride;
      const rowD = (iz + 2) * stride;
      for (let ix = 0; ix <= segX; ix++, i++) {
        const wx = x0 + ix * cellX;
        const h = gridH[row + ix + 1];
        const hL = gridH[row + ix];
        const hR = gridH[row + ix + 2];
        const hU = gridH[rowU + ix + 1];
        const hD = gridH[rowD + ix + 1];
        const nx = (hL - hR) * inv2CellX;
        const nz = (hU - hD) * inv2CellZ;
        const invLen = 1.0 / Math.hypot(nx, 1.0, nz);

        pos.setY(i, h);
        norm.setXYZ(i, nx * invLen, invLen, nz * invLen);
        if (surf) {
          surf.setX(i, this.getSurfaceMask(wx, wz));
        }
      }
    }
    pos.needsUpdate = true;
    norm.needsUpdate = true;
    if (surf) surf.needsUpdate = true;

    // Deterministic trees & boulders with precomputed 4x4 instance matrices
    chunk.trees.length = 0;
    chunk.boulders.length = 0;
    chunk.obstacles.length = 0;
    const dummy = this._dummy;

    if (this.tutorialMode) {
      const treeAttempts = this.lowSpec ? 80 : 120;
      for (let t = 0; t < treeAttempts; t++) {
        const s = chunkIdx * 10000 + t * 31;
        const rz = minZ + hash1(s + 1) * CHUNK_LENGTH;
        const side = hash1(s + 4) < 0.5 ? -1 : 1;
        const flankDist = 36.0 + hash1(s + 5) * 52.0;
        const rx = side * flankDist;
        const ry = this.getHeight(rx, rz);
        const scale = 0.92 + hash1(s + 6) * 0.52;
        this.getNormal(rx, rz, this._tmpVec);
        const ny = this._tmpVec.y;
        const slopeTan = Math.sqrt(Math.max(0, 1 - ny * ny)) / Math.max(0.35, ny);
        const treeY = ry - (0.55 + slopeTan * 0.85) * scale;
        const rotY = hash1(s + 7) * Math.PI * 2;
        const leanX = (hash1(s + 8) - 0.5) * 0.05;
        const leanZ = (hash1(s + 9) - 0.5) * 0.05;
        dummy.position.set(rx, treeY, rz);
        dummy.rotation.set(leanX, rotY, leanZ);
        dummy.scale.setScalar(scale);
        dummy.updateMatrix();
        chunk.trees.push({
          id: chunkIdx * 10000 + t,
          x: rx,
          y: treeY,
          z: rz,
          scale,
          radius: 0.70 * scale,
          m: Float32Array.from(dummy.matrix.elements)
        });
      }
      return;
    }

    const midD = Math.max(0, -midZ);
    const isGlacier = this.mapId === 'GLACIER_RIVER';
    const activeBiome = isGlacier ? GLACIER_RIVER_PRESET : this.getBiomeAtDistance(midD).biome;

    const treeTierScale = this.lowSpec ? 0.52 : 0.78;
    const boulderTierScale = this.lowSpec ? 0.65 : 0.85;

    // Target dense alpine pine forest scaled by biome/map treeDensity & device tier
    const treeDens = (activeBiome?.treeDensity ?? 1.0) * (isGlacier ? 0.30 : 1.0) * treeTierScale;
    const treeAttempts = Math.round((chunkIdx < 0 ? 280 : 540) * treeDens);
    for (let t = 0; t < treeAttempts; t++) {
      const s = chunkIdx * 10000 + t * 31;
      const rz = minZ + hash1(s + 1) * CHUNK_LENGTH;
      const d = -rz;

      // Clear finish lodge plaza around 2,000m
      if (d > 1945 && d < 2048) continue;

      const courseC = this.getCourseCenter(rz);
      const halfW = this.getCorridorHalfWidth(rz);
      const safeX = this.getSafePathX(rz);
      const riverHW = isGlacier ? this.getRiverHalfWidth(rz) + 3.2 : 0;

      // Rich alpine forest lining valley flanks (pushed outside flanking lava streams in Stage 2)
      const side = hash1(s + 4) < 0.5 ? -1 : 1;
      const minEdge = isGlacier
        ? (riverHW + 15.0)
        : (d < 80 ? (halfW + 10.0) : 13.5);
      const maxEdge = isGlacier
        ? (riverHW + 66.0)
        : (halfW * 2.85 + 50.0);
      const flankDist = minEdge + Math.pow(hash1(s + 5), 0.78) * Math.max(22.0, maxEdge - minEdge);
      const rx = courseC + side * flankDist;

      // HARD GUARD 1: Spawn zone (z = 0 .. -80m) completely clear inside safe width
      if (d >= 0 && d < 80 && Math.abs(rx - courseC) < (isGlacier ? riverHW + 6.0 : halfW + 10.0)) continue;
      // HARD GUARD 2: Central downhill corridor & lava streams clear of trees
      if (isGlacier) {
        if (Math.abs(rx - courseC) < riverHW + 2.8) continue;
        if (this.getSurfaceMask(rx, rz) < -0.10) continue;
      } else {
        if (Math.abs(rx - courseC) < 13.0) continue;
        if (Math.abs(rx - safeX) < 10.0) continue;
      }
      if (this.isJumpZone(rz) && Math.abs(rx - courseC) < 16.0) continue;

      // Keep slalom gate openings completely clear of trees
      const nearGateIdx = Math.round(d / this.getGateInterval());
      if (nearGateIdx >= 1) {
        const gInfo = this.getSlalomGateInfo(nearGateIdx);
        if (Math.abs(d - gInfo.dist) < 12 && Math.abs(rx - gInfo.centerX) < gInfo.halfSpan + 3.5) {
          continue;
        }
      }

      this.getNormal(rx, rz, this._tmpVec);
      if (this._tmpVec.y < (isGlacier ? 0.56 : 0.65)) continue;

      const ry = this.getHeight(rx, rz);
      const distFromCenter = Math.abs(rx - courseC);
      const scale = distFromCenter < 24.0
        ? 0.62 + hash1(s + 6) * 0.30
        : 0.92 + hash1(s + 6) * 0.58;
      // Analytical slope sink using already-computed normal (avoids 4 extra getHeight calls per tree)
      const ny = this._tmpVec.y;
      const slopeTan = Math.sqrt(Math.max(0, 1 - ny * ny)) / Math.max(0.35, ny);
      const treeY = ry - (0.55 + slopeTan * 0.85) * scale;
      const rotY = hash1(s + 7) * Math.PI * 2;
      const leanX = (hash1(s + 8) - 0.5) * 0.05;
      const leanZ = (hash1(s + 9) - 0.5) * 0.05;

      dummy.position.set(rx, treeY, rz);
      dummy.rotation.set(leanX, rotY, leanZ);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();

      const tree = {
        id: chunkIdx * 10000 + t,
        x: rx,
        y: treeY,
        z: rz,
        scale,
        radius: 0.70 * scale,
        m: Float32Array.from(dummy.matrix.elements)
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

    // Alpine granite boulders scaled by biome/map boulderDensity & device tier (never inside river/corridor)
    const boulderDens = (activeBiome?.boulderDensity ?? 1.0) * boulderTierScale;
    const boulderAttempts = Math.round((chunkIdx < 0 ? 18 : 34) * boulderDens);
    for (let bIdx = 0; bIdx < boulderAttempts; bIdx++) {
      const s = chunkIdx * 10000 + 5000 + bIdx * 37;
      const rz = minZ + hash1(s + 1) * CHUNK_LENGTH;
      const d = -rz;

      if (d > 1945 && d < 2048) continue;

      const courseC = this.getCourseCenter(rz);
      const halfW = this.getCorridorHalfWidth(rz);
      const riverHW = isGlacier ? this.getRiverHalfWidth(rz) : 0;
      const side = hash1(s + 4) < 0.5 ? -1 : 1;
      const minB = isGlacier ? (riverHW + 2.5) : (d < 80 ? (halfW + 12.0) : 14.0);
      const rx = courseC + side * (minB + hash1(s + 5) * (isGlacier ? 18.0 : halfW * 1.65));

      if (d >= 0 && d < 80 && Math.abs(rx - courseC) < (isGlacier ? riverHW + 6.0 : halfW + 10.0)) continue;
      if (isGlacier) {
        if (Math.abs(rx - courseC) < riverHW + 1.8) continue;
      } else if (Math.abs(rx - courseC) < 13.0) continue;
      if (this.isJumpZone(rz) && Math.abs(rx - courseC) < 16.0) continue;

      // Keep slalom gate openings completely clear of boulders
      const nearGateIdx = Math.round(d / this.getGateInterval());
      if (nearGateIdx >= 1) {
        const gInfo = this.getSlalomGateInfo(nearGateIdx);
        if (Math.abs(d - gInfo.dist) < 12 && Math.abs(rx - gInfo.centerX) < gInfo.halfSpan + 3.5) {
          continue;
        }
      }

      this.getNormal(rx, rz, this._tmpVec);
      if (this._tmpVec.y < (isGlacier ? 0.62 : 0.74)) continue;

      const ry = this.getHeight(rx, rz);
      const scale = Math.abs(rx - courseC) < 24.0
        ? 0.95 + hash1(s + 6) * 1.05
        : 1.8 + hash1(s + 6) * 2.5;
      const rotY = hash1(s + 7) * Math.PI * 2;
      const rotZ = (hash1(s + 8) - 0.5) * 0.18;
      const by = ry - scale * 0.48;

      dummy.position.set(rx, by, rz);
      dummy.rotation.set(0.15, rotY, rotZ);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();

      const boulder = {
        id: chunkIdx * 10000 + 5000 + bIdx,
        x: rx,
        y: by,
        z: rz,
        scale,
        radius: scale * 0.90,
        m: Float32Array.from(dummy.matrix.elements)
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
    if (this.tutorialMode) {
      for (const slot of this.gatePool) {
        slot.group.visible = false;
      }
      return;
    }
    const firstGateIdx = Math.max(1, Math.floor((-skierZ - 25) / this.getGateInterval()) + 1);
    for (let i = 0; i < this.gatePool.length; i++) {
      const slot = this.gatePool[i];
      const gateIdx = firstGateIdx + i;
      const info = this.getSlalomGateInfo(gateIdx);

      // Skip placing slalom gate directly inside the 2,000m Basecamp arch plaza (when arch is shown)
      if (!this._hideFinishArch && Math.abs(info.dist - 2000) < 28) {
        slot.gateIndex = gateIdx;
        slot.group.visible = false;
        continue;
      }

      if (slot.gateIndex !== gateIdx) {
        slot.gateIndex = gateIdx;
        slot.color = info.color;
        slot.z = info.z;
        slot.centerX = info.centerX;
        slot.halfSpan = info.halfSpan;

        const isRed = info.color === 'RED';
        const poleMat = isRed ? this._redPoleMat : this._bluePoleMat;
        const flagMat = isRed ? this._redFlagMat : this._blueFlagMat;
        slot.leftPole.material = poleMat;
        slot.rightPole.material = poleMat;
        slot.leftFlag.material = flagMat;
        slot.rightFlag.material = flagMat;

        const lx = info.centerX - info.halfSpan;
        const rx = info.centerX + info.halfSpan;
        slot.leftPole.position.set(lx, this.getHeight(lx, info.z) - 0.25, info.z);
        slot.rightPole.position.set(rx, this.getHeight(rx, info.z) - 0.25, info.z);
        slot.group.visible = true;
      }
    }
  }

  _rebuildInstances(skierX, skierZ, rebuildBoulders = false) {
    this._lastInstX = skierX;
    this._lastInstZ = skierZ;

    let highCount = 0;
    let lowCount = 0;
    let boulderCount = 0;
    const highArr = this.treeHighMesh.instanceMatrix.array;
    const lowArr = this.treeLowMesh.instanceMatrix.array;
    const doBoulders = rebuildBoulders || this._bouldersDirty;
    const boulderArr = this.boulderMesh.instanceMatrix.array;
    const lodDistSq = this.highLodDistSq;
    const maxHigh = this.maxHighTrees;
    const maxLow = this.maxLowTrees;
    const maxBoulders = this.maxBoulders;

    for (let c = 0; c < this.chunks.length; c++) {
      const chunk = this.chunks[c];
      if (chunk.chunkIdx === null) continue;

      const trees = chunk.trees;
      for (let t = 0; t < trees.length; t++) {
        const tree = trees[t];
        const dx = tree.x - skierX;
        const dz = tree.z - skierZ;
        const distSq = dx * dx + dz * dz;
        if (distSq < lodDistSq && highCount < maxHigh) {
          highArr.set(tree.m, highCount * 16);
          highCount++;
        } else if (lowCount < maxLow) {
          lowArr.set(tree.m, lowCount * 16);
          lowCount++;
        }
      }

      if (doBoulders) {
        const boulders = chunk.boulders;
        for (let b = 0; b < boulders.length; b++) {
          if (boulderCount >= maxBoulders) break;
          boulderArr.set(boulders[b].m, boulderCount * 16);
          boulderCount++;
        }
      }
    }

    this.treeHighMesh.count = highCount;
    this.treeLowMesh.count = lowCount;
    this.treeHighMesh.instanceMatrix.needsUpdate = true;
    this.treeLowMesh.instanceMatrix.needsUpdate = true;
    if (doBoulders) {
      this.boulderMesh.count = boulderCount;
      this.boulderMesh.instanceMatrix.needsUpdate = true;
      this._bouldersDirty = false;
    }
    this.treeCount = highCount + lowCount;
  }

  setLowSpec(enabled) {
    if (!enabled || this._lowSpecForced) return;
    this._lowSpecForced = true;
    this.lowSpec = true;
    this.highLodDistSq = 45 * 45;
    this.treeHighMesh.castShadow = false;
    this.treeHighMesh.receiveShadow = false;
    for (let i = 0; i < this.mistBands.length; i++) {
      this.mistBands[i].mesh.visible = false;
    }
    this._lastInstX = 1e9;
    this._lastInstZ = 1e9;
  }

  update(skierX, skierZ, force = false, elapsedTime = 0) {
    const skierChunkIdx = Math.floor(-skierZ / CHUNK_LENGTH);
    const minNeeded = skierChunkIdx - 1;
    const maxNeeded = skierChunkIdx + (this.chunkPoolSize - 2);

    const chunksChanged = force || skierChunkIdx !== this.lastSkierChunkIdx;

    if (chunksChanged) {
      this.lastSkierChunkIdx = skierChunkIdx;
      const neededSet = this._neededSet;
      neededSet.clear();
      for (let i = minNeeded; i <= maxNeeded; i++) neededSet.add(i);

      const reusable = this._reusableChunks;
      reusable.length = 0;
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
      this._bouldersDirty = true;
    }

    if (chunksChanged || Math.hypot(skierX - this._lastInstX, skierZ - this._lastInstZ) >= 14.0) {
      this._rebuildInstances(skierX, skierZ, chunksChanged);
    }
    this._updateCheckpointGates(skierZ);
    this._updateGlacierLandmarks(skierZ, elapsedTime);
    this._updateFinishBasecamp(skierZ, elapsedTime);

    for (const gate of this.gatePool) {
      if (!gate.group.visible) continue;
      const flutter = Math.sin(elapsedTime * 5.6 + gate.gateIndex) * 0.16;
      gate.leftFlag.rotation.y = flutter;
      gate.rightFlag.rotation.y = Math.PI - flutter;
    }

    this.mistMat.uniforms.uTime.value = elapsedTime;
    this.terrainMat.userData.uniforms.uWlTime.value = elapsedTime;
    if (this.pineMat?.userData?.uniforms) {
      this.pineMat.userData.uniforms.uWlTime.value = elapsedTime;
    }

    if (!this._lowSpecForced && (chunksChanged || Math.abs(skierZ - this._lastMistZ) >= 4.0)) {
      this._lastMistZ = skierZ;
      for (let i = 0; i < this.mistBands.length; i++) {
        const band = this.mistBands[i];
        if (!band.mesh.visible) continue;
        const worldZ = skierZ + band.offsetZ;
        const swayX = Math.sin(elapsedTime * band.driftSpeed + band.seed) * 18.0;
        const centerX = this.getCourseCenter(worldZ);
        const worldX = centerX + band.sideOffset + swayX;
        const groundY = this.getHeight(worldX, worldZ);
        band.mesh.position.set(worldX, groundY + band.heightOffset, worldZ);
        band.mesh.rotation.y = Math.sin(elapsedTime * 0.08 + band.seed) * 0.18;
      }
    }

    const baseGround = this.getHeight(skierX, skierZ);
    this.distantMountains.position.set(skierX, baseGround - 55, skierZ);
  }

  getObstaclesNear(z, range = 22) {
    const out = this._nearObstacles;
    out.length = 0;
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
    this._lastInstX = 1e9;
    this._lastInstZ = 1e9;
    this._bouldersDirty = true;
    this._lastMistZ = 1e9;
    this.activeChunkMap.clear();
    for (const chunk of this.chunks) {
      chunk.chunkIdx = null;
    }
    for (const g of this.gatePool) g.gateIndex = -1;
    if (this.waterfalls) this.waterfalls.forEach((w) => { w.slotIdx = -1; });
    if (this.bridges) this.bridges.forEach((b) => { b.slotIdx = -1; });
    if (this.rockArches) this.rockArches.forEach((a) => { a.slotIdx = -1; });
    this._positionFinishBasecamp();
    this.update(0, 0, true, 0);
  }
}
