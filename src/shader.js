import * as THREE from 'three';

/**
 * Calibrated Golden-Hour Alpine palette — low grazing sun for crisp long shadows
 * without blowing out top-right sky or sunlit snow to pure white.
 */
export const SUN_DIR = new THREE.Vector3(0.46, 0.18, -0.87).normalize();
export const SUN_COLOR = new THREE.Color('#F5A45B');
export const SUN_CORE_COLOR = new THREE.Color('#FFF0CC');
export const SHADOW_BLUE = new THREE.Color('#6F92BA');
export const SKY_ZENITH = new THREE.Color('#2458A2');
export const SKY_MID = new THREE.Color('#5E98D4');
export const SKY_ROSE = new THREE.Color('#EEB782');
export const FOG_COLOR = new THREE.Color('#E2C6B0');
export const FOG_DENSITY = 0.0014;

/**
 * 4 Random Environment & Course Presets — dynamically switch lighting, sky dome,
 * fog, snow/spray hues, corridor width, tree/boulder/kicker density, and speed tune.
 */
export const ENV_PRESETS = [
  {
    id: 'GOLDEN_POWDER',
    name: 'GOLDEN POWDER',
    sunDir: [0.46, 0.18, -0.87],
    sunColor: '#F5A45B',
    sunIntensity: 2.55,
    sunCore: '#FFF0CC',
    hemiSky: '#7CB4EC',
    hemiGround: '#B8CDE0',
    hemiIntensity: 1.18,
    fillColor: '#7CB4EC',
    fillIntensity: 0.35,
    skyZenith: '#2458A2',
    skyMid: '#5E98D4',
    skyRose: '#EEB782',
    fogColor: '#E2C6B0',
    fogDensity: 0.0014,
    shadowBlue: '#6F92BA',
    exposure: 0.96,
    snowLit: '#E3EBF5',
    snowCool: '#9EBAD9',
    mistTop: '#F5D2B0',
    mistBottom: '#C4D6EA',
    sprayRim: '#FFE0B8',
    sprayCore: '#E4EFFA',
    corridorScale: 1.12,
    treeDensity: 1.0,
    boulderDensity: 1.0,
    kickerSpacing: 175,
    kickerHeight: 2.85,
    spindriftCount: 550,
    spindriftFall: 1.4,
    spindriftWindX: -9.5,
    spindriftSizeScale: 1.0,
    gravityScale: 1.0,
    dragScale: 1.0,
    maxSpeedScale: 1.0,
    startSpeed: 11.0,
    bearSpeedBonus: 0
  },
  {
    id: 'BLIZZARD_GLADE',
    name: 'BLIZZARD GLADE',
    sunDir: [0.25, 0.34, -0.90],
    sunColor: '#B8CDE2',
    sunIntensity: 1.45,
    sunCore: '#DCE9F7',
    hemiSky: '#8EA6BD',
    hemiGround: '#6B8299',
    hemiIntensity: 1.35,
    fillColor: '#7E9BB8',
    fillIntensity: 0.48,
    skyZenith: '#3A4E66',
    skyMid: '#647A92',
    skyRose: '#8FA4B8',
    fogColor: '#9EB1C4',
    fogDensity: 0.0038,
    shadowBlue: '#566F8A',
    exposure: 0.94,
    snowLit: '#D8E3EE',
    snowCool: '#8AA2BA',
    mistTop: '#C4D4E4',
    mistBottom: '#8BA0B8',
    sprayRim: '#DCE8F5',
    sprayCore: '#C5D8EC',
    corridorScale: 0.78,
    treeDensity: 1.45,
    boulderDensity: 0.9,
    kickerSpacing: 185,
    kickerHeight: 2.5,
    spindriftCount: 1600,
    spindriftFall: 6.4,
    spindriftWindX: -16.0,
    spindriftSizeScale: 1.35,
    gravityScale: 0.98,
    dragScale: 1.04,
    maxSpeedScale: 0.96,
    startSpeed: 10.5,
    bearSpeedBonus: -1.0
  },
  {
    id: 'SUNRISE_DROP',
    name: 'SUNRISE DROP',
    sunDir: [-0.42, 0.15, -0.89],
    sunColor: '#FF6B52',
    sunIntensity: 2.65,
    sunCore: '#FFD7BA',
    hemiSky: '#4DA3F0',
    hemiGround: '#C4D2E6',
    hemiIntensity: 1.22,
    fillColor: '#62A9F2',
    fillIntensity: 0.40,
    skyZenith: '#144896',
    skyMid: '#3A82D4',
    skyRose: '#F27A66',
    fogColor: '#E6B2A4',
    fogDensity: 0.0012,
    shadowBlue: '#5D84C0',
    exposure: 0.97,
    snowLit: '#F0E8EC',
    snowCool: '#9AB6DC',
    mistTop: '#FFC2B0',
    mistBottom: '#B8CCE8',
    sprayRim: '#FFBBA8',
    sprayCore: '#ECEEF8',
    corridorScale: 1.0,
    treeDensity: 0.95,
    boulderDensity: 1.85,
    kickerSpacing: 112,
    kickerHeight: 3.6,
    spindriftCount: 480,
    spindriftFall: 1.2,
    spindriftWindX: -8.0,
    spindriftSizeScale: 0.95,
    gravityScale: 1.02,
    dragScale: 0.98,
    maxSpeedScale: 1.04,
    startSpeed: 11.5,
    bearSpeedBonus: 0.5
  },
  {
    id: 'TWILIGHT_RUSH',
    name: 'TWILIGHT RUSH',
    sunDir: [0.52, 0.12, -0.84],
    sunColor: '#E87C9C',
    sunIntensity: 2.10,
    sunCore: '#FFCEDE',
    hemiSky: '#5B62B8',
    hemiGround: '#7A86B5',
    hemiIntensity: 1.28,
    fillColor: '#7D88D6',
    fillIntensity: 0.45,
    skyZenith: '#161642',
    skyMid: '#3D3478',
    skyRose: '#B55C8C',
    fogColor: '#8B6D9A',
    fogDensity: 0.00165,
    shadowBlue: '#565FA6',
    exposure: 1.04,
    snowLit: '#E4DEEE',
    snowCool: '#7E86BD',
    mistTop: '#D498B8',
    mistBottom: '#787EB5',
    sprayRim: '#F2B4D2',
    sprayCore: '#D2D6F4',
    corridorScale: 1.04,
    treeDensity: 1.1,
    boulderDensity: 1.15,
    kickerSpacing: 155,
    kickerHeight: 3.1,
    spindriftCount: 720,
    spindriftFall: 2.0,
    spindriftWindX: -12.0,
    spindriftSizeScale: 1.05,
    gravityScale: 1.22,
    dragScale: 0.80,
    maxSpeedScale: 1.18,
    startSpeed: 15.0,
    bearSpeedBonus: 4.5
  }
];

export function pickRandomPreset(excludeId = null) {
  const pool = excludeId ? ENV_PRESETS.filter((p) => p.id !== excludeId) : ENV_PRESETS;
  return pool[Math.floor(Math.random() * pool.length)] || ENV_PRESETS[0];
}

export const STAGES = [
  {
    id: 'SUNRISE_RIDGE',
    stageNum: 1,
    shortCode: 'S1',
    name: 'SUNRISE RIDGE',
    subtitle: 'SKIS · ALPINE PEAK',
    length: 2000,
    gateInterval: 118,
    gateHalfSpan: 7.4,
    bearAggression: 1.0
  },
  {
    id: 'GLACIER_RIVER',
    stageNum: 2,
    shortCode: 'S2',
    name: 'VOLCANO RIDGE',
    subtitle: 'SKIS · VOLCANIC LAVA',
    length: 2000,
    gateInterval: 115,
    gateHalfSpan: 6.6,
    bearAggression: 1.25
  },
  {
    id: 'TWILIGHT_SUMMIT',
    stageNum: 3,
    shortCode: 'S3',
    name: 'TWILIGHT SUMMIT',
    subtitle: 'FINALE · AURORA & ICE',
    length: 2000,
    gateInterval: 82,
    gateHalfSpan: 6.1,
    bearAggression: 1.48
  }
];

export const STAGE_BY_ID = Object.fromEntries(STAGES.map((s) => [s.id, s]));

export const MAPS = {
  ...STAGE_BY_ID,
  ALPINE_PEAK: STAGE_BY_ID.SUNRISE_RIDGE
};

/**
 * Stage 1 (SUNRISE RIDGE): 4 seamless golden-morning-to-daylight biomes (500m each).
 */
export const ALPINE_BIOMES = [
  {
    ...ENV_PRESETS[0],
    id: 'SUNRISE_RIDGE',
    name: 'SUNRISE RIDGE',
    startDist: 0,
    endDist: 500,
    sunDir: [0.46, 0.17, -0.87],
    sunColor: '#FFB26B',
    sunIntensity: 2.65,
    skyZenith: '#2055A2',
    skyMid: '#5D9BD8',
    skyRose: '#F4BA84',
    fogColor: '#E8CBB4',
    fogDensity: 0.0012,
    corridorScale: 1.18,
    treeDensity: 0.78,
    boulderDensity: 0.78,
    kickerSpacing: 170,
    kickerHeight: 2.65,
    spindriftCount: 440,
    spindriftFall: 1.2,
    spindriftWindX: -8.5,
    gravityScale: 1.0,
    dragScale: 1.0,
    maxSpeedScale: 1.0,
    bearSpeedBonus: 0.0,
    auroraIntensity: 0,
    starIntensity: 0
  },
  {
    ...ENV_PRESETS[0],
    id: 'PINE_FOREST',
    name: 'PINE FOREST',
    startDist: 500,
    endDist: 1000,
    sunDir: [0.34, 0.29, -0.89],
    sunColor: '#FFD6A4',
    sunIntensity: 2.55,
    hemiSky: '#86C2F6',
    hemiGround: '#C8D8EA',
    hemiIntensity: 1.28,
    fogColor: '#DAE4EE',
    fogDensity: 0.00135,
    skyZenith: '#1E5CA8',
    skyMid: '#64A2DF',
    skyRose: '#D4E0EE',
    snowLit: '#EEF4FA',
    snowCool: '#9BB9D8',
    corridorScale: 0.96,
    treeDensity: 1.28,
    boulderDensity: 0.92,
    kickerSpacing: 175,
    kickerHeight: 2.5,
    spindriftCount: 540,
    spindriftFall: 1.5,
    spindriftWindX: -9.5,
    gravityScale: 1.02,
    dragScale: 0.98,
    maxSpeedScale: 1.02,
    bearSpeedBonus: 0.3,
    auroraIntensity: 0,
    starIntensity: 0
  },
  {
    ...ENV_PRESETS[1],
    id: 'BLIZZARD_CANYON',
    name: 'BLIZZARD CANYON',
    startDist: 1000,
    endDist: 1500,
    fogDensity: 0.0029,
    corridorScale: 0.95,
    treeDensity: 1.02,
    boulderDensity: 1.5,
    kickerSpacing: 128,
    kickerHeight: 3.0,
    spindriftCount: 1250,
    spindriftFall: 5.0,
    spindriftWindX: -14.0,
    spindriftSizeScale: 1.25,
    gravityScale: 1.01,
    dragScale: 1.01,
    maxSpeedScale: 0.99,
    bearSpeedBonus: 0.4,
    auroraIntensity: 0,
    starIntensity: 0
  },
  {
    ...ENV_PRESETS[0],
    id: 'HIGH_CHUTE',
    name: 'HIGH CHUTE',
    startDist: 1500,
    endDist: 2000,
    sunDir: [0.50, 0.16, -0.85],
    sunColor: '#FFA866',
    sunIntensity: 2.60,
    fogColor: '#E2C4AE',
    fogDensity: 0.0014,
    skyZenith: '#204B90',
    skyMid: '#568AC2',
    skyRose: '#EBAC7E',
    corridorScale: 0.98,
    treeDensity: 0.92,
    boulderDensity: 1.15,
    kickerSpacing: 148,
    kickerHeight: 3.1,
    spindriftCount: 680,
    spindriftFall: 2.0,
    spindriftWindX: -11.5,
    gravityScale: 1.14,
    dragScale: 0.88,
    maxSpeedScale: 1.12,
    bearSpeedBonus: 0.8,
    auroraIntensity: 0,
    starIntensity: 0
  }
];

/**
 * Stage 2 (VOLCANO RIDGE, internal id GLACIER_RIVER): snowy ski piste flanked by flowing lava streams,
 * dark volcanic ash-grey ~ deep navy sky, subtle warm orange rim, and minimal ember/ash drift.
 */
export const GLACIER_RIVER_PRESET = {
  id: 'GLACIER_RIVER',
  name: 'VOLCANO RIDGE',
  sunDir: [0.36, 0.16, -0.92],
  sunColor: '#E88A52',
  sunIntensity: 2.0,
  sunCore: '#FFCCA0',
  hemiSky: '#586680',
  hemiGround: '#5C3C30',
  hemiIntensity: 1.08,
  fillColor: '#D96432',
  fillIntensity: 0.30,
  skyZenith: '#101524',
  skyMid: '#262A36',
  skyRose: '#5F382B',
  fogColor: '#36343C',
  fogDensity: 0.00205,
  shadowBlue: '#353C4E',
  exposure: 0.96,
  snowLit: '#D8E0EA',
  snowCool: '#6A768C',
  mistTop: '#3E3B42',
  mistBottom: '#5A3A2E',
  sprayRim: '#E0A47C',
  sprayCore: '#E8EEF5',
  driftRim: '#C86432',
  driftCore: '#8E8A94',
  corridorScale: 1.0,
  treeDensity: 0.65,
  boulderDensity: 1.25,
  kickerSpacing: 165,
  kickerHeight: 2.2,
  spindriftCount: 180,
  spindriftFall: 0.85,
  spindriftWindX: -5.5,
  spindriftSizeScale: 0.80,
  gravityScale: 0.96,
  dragScale: 1.04,
  maxSpeedScale: 0.98,
  startSpeed: 10.2,
  bearSpeedBonus: 2.0,
  auroraIntensity: 0,
  starIntensity: 0
};

/**
 * Stage 3 (TWILIGHT SUMMIT): purple-crimson sunset -> aurora night sky + blizzard + aggressive bear.
 */
export const TWILIGHT_BIOMES = [
  {
    ...ENV_PRESETS[3],
    id: 'CRIMSON_DUSK',
    name: 'CRIMSON DUSK',
    startDist: 0,
    endDist: 500,
    sunDir: [0.48, 0.10, -0.87],
    sunColor: '#FF7868',
    sunIntensity: 2.15,
    sunCore: '#FFD4CC',
    hemiSky: '#686CC2',
    hemiGround: '#6B74A6',
    hemiIntensity: 1.24,
    fillColor: '#8B7AE0',
    fillIntensity: 0.44,
    skyZenith: '#1B1646',
    skyMid: '#4C286D',
    skyRose: '#DF5D7D',
    fogColor: '#8B5A7E',
    fogDensity: 0.00165,
    shadowBlue: '#4C5294',
    exposure: 1.03,
    snowLit: '#EBDFEC',
    snowCool: '#7B80B8',
    mistTop: '#E2849E',
    mistBottom: '#6D6CA8',
    sprayRim: '#FFB8C8',
    sprayCore: '#EAE6F8',
    corridorScale: 0.96,
    treeDensity: 1.12,
    boulderDensity: 1.25,
    kickerSpacing: 150,
    kickerHeight: 3.1,
    spindriftCount: 1050,
    spindriftFall: 3.4,
    spindriftWindX: -12.5,
    spindriftSizeScale: 1.12,
    gravityScale: 1.14,
    dragScale: 0.88,
    maxSpeedScale: 1.12,
    startSpeed: 13.0,
    bearSpeedBonus: 3.8,
    auroraIntensity: 0.18,
    starIntensity: 0.28
  },
  {
    ...ENV_PRESETS[3],
    id: 'AURORA_RIDGE',
    name: 'AURORA RIDGE',
    startDist: 500,
    endDist: 1000,
    sunDir: [0.35, 0.18, -0.92],
    sunColor: '#90B8F0',
    sunIntensity: 1.85,
    sunCore: '#D6EBFF',
    hemiSky: '#5882C8',
    hemiGround: '#546894',
    hemiIntensity: 1.22,
    fillColor: '#4EE2B8',
    fillIntensity: 0.42,
    skyZenith: '#0C1238',
    skyMid: '#1F2C68',
    skyRose: '#6C3D7A',
    fogColor: '#4E4B78',
    fogDensity: 0.0019,
    shadowBlue: '#3D5082',
    exposure: 1.05,
    snowLit: '#DFEAF6',
    snowCool: '#6B7FAF',
    mistTop: '#64C8B8',
    mistBottom: '#4E5C8E',
    sprayRim: '#8BF2DC',
    sprayCore: '#E6F4FF',
    corridorScale: 0.90,
    treeDensity: 1.22,
    boulderDensity: 1.4,
    kickerSpacing: 138,
    kickerHeight: 3.2,
    spindriftCount: 1450,
    spindriftFall: 5.0,
    spindriftWindX: -14.5,
    spindriftSizeScale: 1.22,
    gravityScale: 1.16,
    dragScale: 0.87,
    maxSpeedScale: 1.14,
    startSpeed: 13.0,
    bearSpeedBonus: 4.1,
    auroraIntensity: 0.72,
    starIntensity: 0.75
  },
  {
    ...ENV_PRESETS[3],
    id: 'POLAR_STORM',
    name: 'POLAR STORM',
    startDist: 1000,
    endDist: 1500,
    sunDir: [0.22, 0.24, -0.95],
    sunColor: '#88E6CE',
    sunIntensity: 1.75,
    sunCore: '#DCFFF6',
    hemiSky: '#5C90C4',
    hemiGround: '#506A8E',
    hemiIntensity: 1.24,
    fillColor: '#46E6C2',
    fillIntensity: 0.48,
    skyZenith: '#060C24',
    skyMid: '#10224A',
    skyRose: '#24526E',
    fogColor: '#2B425E',
    fogDensity: 0.0026,
    shadowBlue: '#334C74',
    exposure: 1.06,
    snowLit: '#DCEBF8',
    snowCool: '#6B88B4',
    mistTop: '#56D4C2',
    mistBottom: '#345276',
    sprayRim: '#80FFE0',
    sprayCore: '#E8F7FF',
    corridorScale: 0.86,
    treeDensity: 1.18,
    boulderDensity: 1.55,
    kickerSpacing: 130,
    kickerHeight: 3.1,
    spindriftCount: 1750,
    spindriftFall: 6.4,
    spindriftWindX: -16.5,
    spindriftSizeScale: 1.32,
    gravityScale: 1.18,
    dragScale: 0.86,
    maxSpeedScale: 1.15,
    startSpeed: 13.0,
    bearSpeedBonus: 4.4,
    auroraIntensity: 1.0,
    starIntensity: 1.0
  },
  {
    ...ENV_PRESETS[3],
    id: 'SUMMIT_DESCENT',
    name: 'SUMMIT DESCENT',
    startDist: 1500,
    endDist: 2000,
    sunDir: [0.30, 0.22, -0.93],
    sunColor: '#9AF0D4',
    sunIntensity: 1.82,
    sunCore: '#E2FFF5',
    hemiSky: '#6096C8',
    hemiGround: '#546E94',
    hemiIntensity: 1.26,
    fillColor: '#56E6CA',
    fillIntensity: 0.50,
    skyZenith: '#050A1F',
    skyMid: '#11254E',
    skyRose: '#2A4E6E',
    fogColor: '#2F4664',
    fogDensity: 0.0018,
    shadowBlue: '#354F78',
    exposure: 1.06,
    snowLit: '#E2EFFA',
    snowCool: '#708DB8',
    mistTop: '#64E6CE',
    mistBottom: '#3A587D',
    sprayRim: '#94FFE4',
    sprayCore: '#EEFAFF',
    corridorScale: 0.92,
    treeDensity: 1.05,
    boulderDensity: 1.35,
    kickerSpacing: 142,
    kickerHeight: 3.3,
    spindriftCount: 1200,
    spindriftFall: 3.8,
    spindriftWindX: -13.5,
    spindriftSizeScale: 1.16,
    gravityScale: 1.20,
    dragScale: 0.85,
    maxSpeedScale: 1.16,
    startSpeed: 13.0,
    bearSpeedBonus: 4.8,
    auroraIntensity: 1.0,
    starIntensity: 1.0
  }
];

/**
 * Seamless Endless Mode biome loops:
 * - ENDLESS_ALPINE_BIOMES: 8 x 500m = 4,000m full golden morning -> aurora summit cycle
 * - ENDLESS_GLACIER_BIOMES: 4 x 500m = 2,000m volcanic mood cycle (ridge -> ashen -> caldera -> obsidian)
 */
export const ENDLESS_ALPINE_BIOMES = [...ALPINE_BIOMES, ...TWILIGHT_BIOMES];

export const ENDLESS_GLACIER_BIOMES = [
  GLACIER_RIVER_PRESET,
  {
    ...GLACIER_RIVER_PRESET,
    id: 'ASHEN_GORGE',
    name: 'ASHEN GORGE',
    sunColor: '#D47B4E',
    sunIntensity: 1.75,
    hemiSky: '#606878',
    hemiGround: '#543A30',
    hemiIntensity: 1.1,
    skyZenith: '#181C24',
    skyMid: '#343742',
    skyRose: '#593C32',
    fogColor: '#3A383E',
    fogDensity: 0.00235,
    shadowBlue: '#3A404E',
    snowLit: '#CBD3DE',
    snowCool: '#687080',
    mistTop: '#423F46',
    mistBottom: '#574139',
    spindriftCount: 220,
    spindriftFall: 1.05,
    spindriftWindX: -7.0,
    bearSpeedBonus: 2.3,
    auroraIntensity: 0,
    starIntensity: 0
  },
  {
    ...GLACIER_RIVER_PRESET,
    id: 'MAGMA_CALDERA',
    name: 'MAGMA CALDERA',
    sunDir: [0.42, 0.12, -0.90],
    sunColor: '#E0723C',
    sunIntensity: 2.05,
    sunCore: '#FFC88C',
    hemiSky: '#4B5268',
    hemiGround: '#6B3828',
    hemiIntensity: 1.08,
    skyZenith: '#121220',
    skyMid: '#2A222B',
    skyRose: '#6B3322',
    fogColor: '#392F30',
    fogDensity: 0.00215,
    shadowBlue: '#36394C',
    exposure: 0.98,
    snowLit: '#D8D6D4',
    snowCool: '#686272',
    mistTop: '#3E3538',
    mistBottom: '#663626',
    spindriftCount: 200,
    spindriftFall: 0.92,
    bearSpeedBonus: 2.6,
    auroraIntensity: 0,
    starIntensity: 0.22
  },
  {
    ...GLACIER_RIVER_PRESET,
    id: 'OBSIDIAN_NIGHT',
    name: 'OBSIDIAN NIGHT',
    sunDir: [0.28, 0.18, -0.94],
    sunColor: '#D97842',
    sunIntensity: 1.7,
    sunCore: '#F2C6A0',
    hemiSky: '#3A4666',
    hemiGround: '#593326',
    hemiIntensity: 1.06,
    fillColor: '#C85B2E',
    fillIntensity: 0.34,
    skyZenith: '#0A0E1B',
    skyMid: '#181E2E',
    skyRose: '#462922',
    fogColor: '#26252C',
    fogDensity: 0.0021,
    shadowBlue: '#2B3246',
    exposure: 1.0,
    snowLit: '#CED8E6',
    snowCool: '#55627C',
    mistTop: '#2E2D34',
    mistBottom: '#4E2E24',
    spindriftCount: 200,
    spindriftFall: 0.88,
    bearSpeedBonus: 2.9,
    auroraIntensity: 0,
    starIntensity: 0.78
  }
];

function _makeCanvas(size) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  return canvas;
}

function _configureTex(canvas, repeatX, repeatY, isColor = false) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Procedural 256x256 ripstop alpine jacket weave bump & roughness maps (zero external files).
 */
export function createFabricTextures() {
  const size = 256;
  const bumpCanvas = _makeCanvas(size);
  const roughCanvas = _makeCanvas(size);
  if (!bumpCanvas || !roughCanvas) return { bumpMap: null, roughnessMap: null };

  const bCtx = bumpCanvas.getContext('2d');
  const rCtx = roughCanvas.getContext('2d');
  const bImg = bCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const warp = Math.sin(x * 1.57) * 0.5 + 0.5;
      const weft = Math.sin(y * 1.57) * 0.5 + 0.5;
      const rip = (x % 16 === 0 || y % 16 === 0) ? 0.25 : 0.0;
      const micro = (((x * 37 + y * 91) ^ (x * y)) & 15) / 15 * 0.14;
      const h = Math.max(0, Math.min(1, 0.35 + warp * 0.2 + weft * 0.2 + rip + micro));
      const r = Math.max(0, Math.min(1, 0.68 + (1 - h) * 0.22));
      const bv = Math.round(h * 255);
      const rv = Math.round(r * 255);
      bImg.data[idx] = bImg.data[idx + 1] = bImg.data[idx + 2] = bv;
      bImg.data[idx + 3] = 255;
      rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;
    }
  }
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  return {
    bumpMap: _configureTex(bumpCanvas, 6, 6),
    roughnessMap: _configureTex(roughCanvas, 6, 6)
  };
}

/**
 * Procedural 512x512 fine wind-rippled snow grain bump & roughness maps.
 */
export function createSnowSurfaceTextures() {
  const size = 256;
  const bumpCanvas = _makeCanvas(size);
  const roughCanvas = _makeCanvas(size);
  if (!bumpCanvas || !roughCanvas) return { bumpMap: null, roughnessMap: null };

  const bCtx = bumpCanvas.getContext('2d');
  const rCtx = roughCanvas.getContext('2d');
  const bImg = bCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      // Seamless periodic wind-rippled sastrugi + fine crystalline snow grain
      const u = (x / size) * Math.PI * 2;
      const v = (y / size) * Math.PI * 2;
      const ripple1 = Math.sin(u * 4 + Math.sin(v * 2) * 1.4) * 0.5 + 0.5;
      const ripple2 = Math.sin(u * 11 - v * 5 + 1.2) * 0.5 + 0.5;
      const hash = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
      const grain = hash - Math.floor(hash);
      const h = Math.max(0, Math.min(1, ripple1 * 0.42 + ripple2 * 0.24 + grain * 0.34));
      const r = Math.max(0, Math.min(1, 0.48 + (1 - grain) * 0.28 + ripple1 * 0.12));
      const bv = Math.round(h * 255);
      const rv = Math.round(r * 255);
      bImg.data[idx] = bImg.data[idx + 1] = bImg.data[idx + 2] = bv;
      bImg.data[idx + 3] = 255;
      rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;
    }
  }
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  return {
    bumpMap: _configureTex(bumpCanvas, 14, 6),
    roughnessMap: _configureTex(roughCanvas, 14, 6)
  };
}

/**
 * Procedural 256x256 rough stratified alpine granite bump & roughness maps.
 */
export function createRockTextures() {
  const size = 256;
  const bumpCanvas = _makeCanvas(size);
  const roughCanvas = _makeCanvas(size);
  if (!bumpCanvas || !roughCanvas) return { bumpMap: null, roughnessMap: null };

  const bCtx = bumpCanvas.getContext('2d');
  const rCtx = roughCanvas.getContext('2d');
  const bImg = bCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const u = (x / size) * Math.PI * 2;
      const v = (y / size) * Math.PI * 2;
      const strata = Math.sin(v * 7 + Math.sin(u * 3) * 1.1) * 0.5 + 0.5;
      const crack = Math.abs(Math.sin(u * 5 + v * 2));
      const hash = Math.sin(x * 41.13 + y * 19.77) * 29481.23;
      const grit = hash - Math.floor(hash);
      const h = Math.max(0, Math.min(1, strata * 0.45 + crack * 0.25 + grit * 0.30));
      const r = Math.max(0, Math.min(1, 0.72 + (1 - h) * 0.24));
      const bv = Math.round(h * 255);
      const rv = Math.round(r * 255);
      bImg.data[idx] = bImg.data[idx + 1] = bImg.data[idx + 2] = bv;
      bImg.data[idx + 3] = 255;
      rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;
    }
  }
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  return {
    bumpMap: _configureTex(bumpCanvas, 3, 3),
    roughnessMap: _configureTex(roughCanvas, 3, 3)
  };
}

const GLSL_NOISE_LIB = /* glsl */ `
float wlHash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float wlNoise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = wlHash21(i);
  float b = wlHash21(i + vec2(1.0, 0.0));
  float c = wlHash21(i + vec2(0.0, 1.0));
  float d = wlHash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float wlFbm2(vec2 p) {
  float val = 0.5 * wlNoise2(p);
  p = mat2(0.80, -0.60, 0.60, 0.80) * p * 2.04 + vec2(17.1, 31.7);
  val += 0.25 * wlNoise2(p);
  return val * 1.333333;
}

float wlFbm3(vec2 p) {
  float val = 0.0;
  float amp = 0.5;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 3; i++) {
    val += amp * wlNoise2(p);
    p = rot * p * 2.04 + vec2(17.1, 31.7);
    amp *= 0.5;
  }
  return val * 1.142857;
}

float wlFbm(vec2 p) {
  return wlFbm3(p);
}
`;

/**
 * Custom inverted Sky Dome (Early-Z depth-tested skybox rendered after opaque geometry)
 * Balanced golden-hour horizon -> crisp alpine blue zenith without white blowout.
 */
export function createSkyDome(isLowSpec = false) {
  const geo = new THREE.SphereGeometry(3600, isLowSpec ? 28 : 40, isLowSpec ? 18 : 24);
  const lowSpecDefine = isLowSpec ? '#define WL_LOW_SPEC\n' : '';
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: true,
    depthFunc: THREE.LessEqualDepth,
    fog: false,
    uniforms: {
      uSunDir: { value: SUN_DIR.clone() },
      uZenith: { value: SKY_ZENITH.clone() },
      uMid: { value: SKY_MID.clone() },
      uRose: { value: SKY_ROSE.clone() },
      uHorizon: { value: FOG_COLOR.clone() },
      uSunColor: { value: SUN_COLOR.clone() },
      uSunCore: { value: SUN_CORE_COLOR.clone() },
      uTime: { value: 0 },
      uAuroraIntensity: { value: 0 },
      uStarIntensity: { value: 0 }
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vec4 clipPos = projectionMatrix * mvPosition;
        gl_Position = clipPos.xyww;
      }
    `,
    fragmentShader: /* glsl */ `
      ${lowSpecDefine}
      uniform vec3 uSunDir;
      uniform vec3 uZenith;
      uniform vec3 uMid;
      uniform vec3 uRose;
      uniform vec3 uHorizon;
      uniform vec3 uSunColor;
      uniform vec3 uSunCore;
      uniform float uTime;
      uniform float uAuroraIntensity;
      uniform float uStarIntensity;
      varying vec3 vDir;

      ${GLSL_NOISE_LIB}

      float wlStarLayer(vec2 uv, float threshold, float dotRadius) {
        vec2 cell = floor(uv);
        vec2 local = fract(uv) - 0.5;
        float h = wlHash21(cell);
        if (h < threshold) return 0.0;
        vec2 jitter = vec2(wlHash21(cell + vec2(17.3, 9.1)) - 0.5, wlHash21(cell + vec2(4.7, 29.4)) - 0.5) * 0.55;
        float dist = length(local - jitter);
        float twinkle = 0.65 + 0.35 * sin(uTime * 2.4 + h * 40.0);
        return smoothstep(dotRadius, 0.0, dist) * twinkle;
      }

      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);

        // Rich non-clipping horizon -> zenith sky gradient
        vec3 col = mix(uHorizon, uRose, smoothstep(0.0, 0.14, h));
        col = mix(col, uMid, smoothstep(0.11, 0.42, h));
        col = mix(col, uZenith, smoothstep(0.38, 0.92, h));

        // Tamed atmospheric glow around sun/moon azimuth
        float sunCos = max(dot(d, normalize(uSunDir)), 0.0);
        float nightFade = 1.0 - smoothstep(0.25, 0.85, uAuroraIntensity) * 0.55;
        float horizonGlow = exp(-h * 4.6);
        col += uSunColor * horizonGlow * (0.12 + pow(sunCos, 2.2) * 0.30) * nightFade;

        // Soft sunlit cream-gold cirrus clouds (faded smoothly on aurora night sky)
        if (d.y > 0.03) {
          vec2 cloudUv = d.xz / (d.y + 0.19) * 1.35;
          cloudUv += vec2(uTime * 0.0035, -uTime * 0.0012);
          float c1 = wlFbm2(cloudUv * vec2(1.0, 2.0));
          #ifdef WL_LOW_SPEC
            float cloud = smoothstep(0.49, 0.80, c1);
          #else
            float c2 = wlNoise2(cloudUv * 2.5 + vec2(4.2, 8.7));
            float cloud = smoothstep(0.49, 0.80, c1 * 0.72 + c2 * 0.28);
          #endif
          float cloudFade = smoothstep(0.03, 0.20, d.y) * smoothstep(0.92, 0.28, d.y);
          vec3 cloudCol = mix(vec3(0.94, 0.80, 0.68), uSunCore, pow(sunCos, 2.6) * 0.72);
          col = mix(col, cloudCol, cloud * cloudFade * 0.44 * nightFade);
        }

        // Procedural Starfield for Stage 3 TWILIGHT SUMMIT
        if (uStarIntensity > 0.01 && d.y > 0.02) {
          vec2 skyUv = d.xz / (d.y + 0.35);
          float starFade = smoothstep(0.02, 0.22, d.y);
          float s1 = wlStarLayer(skyUv * 38.0, 0.90, 0.14);
          #ifdef WL_LOW_SPEC
            float stars = s1 * 0.95;
          #else
            float s2 = wlStarLayer(skyUv * 74.0 + vec2(11.3, 5.7), 0.915, 0.16);
            float stars = s1 * 0.95 + s2 * 0.68;
          #endif
          float sHue = wlHash21(floor(skyUv * 38.0) + vec2(2.7, 8.4));
          vec3 starCol = mix(vec3(0.76, 0.92, 1.0), vec3(1.0, 0.93, 0.78), sHue);
          col += starCol * stars * starFade * uStarIntensity;
        }

        // Procedural Aurora Borealis Curtain Ribbons for Stage 3 TWILIGHT SUMMIT
        if (uAuroraIntensity > 0.01 && d.y > 0.04 && d.y < 0.82) {
          float az = atan(d.x, -d.z);
          float bandMask = smoothstep(0.06, 0.22, h) * smoothstep(0.78, 0.26, h);

          // Ribbon 1: broad emerald-cyan-violet curtain across northern/downhill sky
          float wave1 = sin(az * 2.6 + uTime * 0.24) * 0.085 + sin(az * 5.1 - uTime * 0.16) * 0.045;
          float n1 = wlFbm2(vec2(az * 2.4 + uTime * 0.05, h * 3.0 - uTime * 0.03));
          float ray1 = 0.52 + 0.48 * sin(az * 18.0 + n1 * 7.0 + uTime * 0.45);
          float vDist1 = h - (0.24 + wave1 + (n1 - 0.5) * 0.10);
          float curtain1 = exp(-pow(max(vDist1, -vDist1 * 3.2) * 8.2, 2.0)) * smoothstep(-0.08, 0.05, vDist1);
          float grad1 = clamp(vDist1 * 4.5 + 0.25, 0.0, 1.0);
          vec3 aCol1 = mix(vec3(0.16, 0.95, 0.68), vec3(0.22, 0.80, 1.0), smoothstep(0.0, 0.55, grad1));
          aCol1 = mix(aCol1, vec3(0.68, 0.34, 0.96), smoothstep(0.45, 1.0, grad1));

          vec3 aurora = aCol1 * curtain1 * ray1 * 0.92;
          #ifndef WL_LOW_SPEC
            // Ribbon 2: secondary sweeping veil higher and offset
            float wave2 = cos(az * 2.1 - uTime * 0.19) * 0.095 + sin(az * 4.3 + uTime * 0.22) * 0.04;
            float n2 = wlFbm2(vec2(az * 3.1 - uTime * 0.04, h * 2.6 + 4.3));
            float ray2 = 0.5 + 0.5 * cos(az * 14.0 - n2 * 6.0 - uTime * 0.38);
            float vDist2 = h - (0.37 + wave2 + (n2 - 0.5) * 0.12);
            float curtain2 = exp(-pow(max(vDist2, -vDist2 * 3.0) * 7.5, 2.0)) * smoothstep(-0.09, 0.06, vDist2);
            float grad2 = clamp(vDist2 * 4.0 + 0.3, 0.0, 1.0);
            vec3 aCol2 = mix(vec3(0.20, 0.90, 0.78), vec3(0.68, 0.34, 0.96), smoothstep(0.2, 0.95, grad2));
            aurora += aCol2 * curtain2 * ray2 * 0.68;
          #endif

          float facing = smoothstep(-0.85, 0.35, -d.z); // Strongest across downhill skyline
          col += aurora * bandMask * (0.45 + 0.55 * facing) * uAuroraIntensity;
        }

        // Restrained golden-hour Mie corona & crisp sun disk (softened into polar glow on aurora nights)
        float diskScale = mix(1.0, 0.26, smoothstep(0.25, 0.75, uAuroraIntensity));
        float coronaWide = pow(sunCos, 9.0) * 0.22 * mix(1.0, 0.42, uAuroraIntensity);
        float coronaTight = pow(sunCos, 64.0) * 0.48 * diskScale;
        float sunDisk = smoothstep(0.9989, 0.9995, sunCos) * diskScale;
        col += uSunColor * (coronaWide + coronaTight);
        col = mix(col, uSunCore * 1.12, sunDisk);

        if (d.y < 0.0) {
          col = mix(uHorizon, mix(vec3(0.70, 0.79, 0.88), vec3(0.14, 0.20, 0.34), uAuroraIntensity * 0.75), smoothstep(0.0, -0.45, d.y));
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 100;
  return mesh;
}

/**
 * Custom Alpine Terrain Material (MeshStandardMaterial + CanvasTexture bump/roughness + onBeforeCompile):
 *  - Rich non-clipping snow (#E3EBF5 lit / #9EBAD9 shaded) with tactile wind-ripple micro-bump
 *  - Rugged stratified alpine granite rock exposed on steep crags
 *  - Strictly soft circular snow sparkle highlights (zero square speckles)
 */
export function createTerrainMaterial(isLowSpec = false) {
  const snowTex = isLowSpec ? { bumpMap: null, roughnessMap: null } : createSnowSurfaceTextures();
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.68,
    metalness: 0.02
  });
  if (snowTex.bumpMap) {
    mat.bumpMap = snowTex.bumpMap;
    mat.bumpScale = 0.14;
  }
  if (snowTex.roughnessMap) {
    mat.roughnessMap = snowTex.roughnessMap;
  }

  const uniforms = {
    uWlSunDir: { value: SUN_DIR.clone() },
    uWlSunColor: { value: SUN_COLOR.clone() },
    uWlShadowBlue: { value: SHADOW_BLUE.clone() },
    uWlSnowLit: { value: new THREE.Color('#E3EBF5') },
    uWlSnowCool: { value: new THREE.Color('#9EBAD9') },
    uWlVolcanic: { value: 0.0 },
    uWlTime: { value: 0 }
  };

  const lowSpecDefine = isLowSpec ? '#define WL_LOW_SPEC\n' : '';
  mat.userData.uniforms = uniforms;
  mat.customProgramCacheKey = () =>
    isLowSpec ? 'whiteline-alpine-terrain-v8-low' : 'whiteline-alpine-terrain-v8-high';

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWlSunDir = uniforms.uWlSunDir;
    shader.uniforms.uWlSunColor = uniforms.uWlSunColor;
    shader.uniforms.uWlShadowBlue = uniforms.uWlShadowBlue;
    shader.uniforms.uWlSnowLit = uniforms.uWlSnowLit;
    shader.uniforms.uWlSnowCool = uniforms.uWlSnowCool;
    shader.uniforms.uWlVolcanic = uniforms.uWlVolcanic;
    shader.uniforms.uWlTime = uniforms.uWlTime;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        attribute float aSurface;
        varying vec3 vWlWorldPos;
        varying vec3 vWlWorldNormal;
        varying float vWlIceMask;
        `
      )
      .replace(
        '#include <worldpos_vertex>',
        /* glsl */ `
        #include <worldpos_vertex>
        vec4 wlWp = modelMatrix * vec4(transformed, 1.0);
        vWlWorldPos = wlWp.xyz;
        vWlWorldNormal = normalize(mat3(modelMatrix) * objectNormal);
        vWlIceMask = aSurface;
        `
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `
        ${lowSpecDefine}
        #include <common>
        uniform vec3 uWlSunDir;
        uniform vec3 uWlSunColor;
        uniform vec3 uWlShadowBlue;
        uniform vec3 uWlSnowLit;
        uniform vec3 uWlSnowCool;
        uniform float uWlVolcanic;
        uniform float uWlTime;
        varying vec3 vWlWorldPos;
        varying vec3 vWlWorldNormal;
        varying float vWlIceMask;
        ${GLSL_NOISE_LIB}
        `
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `
        #include <color_fragment>
        vec3 wlN = normalize(vWlWorldNormal);
        vec2 wlXZ = vWlWorldPos.xz;

        float wlMacro = wlFbm2(wlXZ * 0.022);
        float wlDetail = wlFbm2(wlXZ * 0.14 + vec2(3.7, 9.2));

        // Wide organic slope transition on volcanic peaks so snow blends gently into wet grey stone & basalt
        float wlSlope = wlN.y + (wlMacro - 0.5) * mix(0.16, 0.24, uWlVolcanic) + (wlDetail - 0.5) * mix(0.08, 0.14, uWlVolcanic);
        float wlSnowLo = mix(0.60, 0.46, uWlVolcanic);
        float wlSnowHi = mix(0.77, 0.80, uWlVolcanic);
        float wlSnowMask = smoothstep(wlSnowLo, wlSnowHi, wlSlope);
        float wlCr1 = 0.0;
        float wlLavaM = clamp(-vWlIceMask, 0.0, 1.0);
        float wlLavaHeat = 0.0;
        float wlWetBand = 0.0;

        vec3 wlBaseCol = vec3(0.0);

        // Rugged stratified alpine granite or dark volcanic basalt (skipped on pure snow pixels)
        if (wlSnowMask < 0.99 || wlLavaM > 0.01) {
          float wlStrata = wlNoise2(vec2(vWlWorldPos.y * 0.45 + wlMacro * 3.1, (wlXZ.x + wlXZ.y) * 0.065));
          float wlCrack = wlFbm2(wlXZ * 0.32 + vec2(vWlWorldPos.y * 0.25, 1.4));
          vec3 wlRockDark = mix(vec3(0.15, 0.175, 0.215), vec3(0.065, 0.062, 0.072), uWlVolcanic);
          vec3 wlRockMid = mix(vec3(0.32, 0.355, 0.41), vec3(0.14, 0.135, 0.15), uWlVolcanic);
          vec3 wlRock = mix(wlRockDark, wlRockMid, wlStrata * 0.65 + wlCrack * 0.35);
          float wlLedge = smoothstep(0.48, 0.62, wlN.y + wlDetail * 0.14);
          wlRock = mix(wlRock, uWlSnowLit * mix(0.88, 0.68, uWlVolcanic), wlLedge * mix(0.46, 0.22, uWlVolcanic));
          wlBaseCol = wlRock;
        }

        // Preset-driven snow lit/cool palette (skipped on pure rock pixels)
        if (wlSnowMask > 0.01) {
          float wlSastrugi = wlNoise2(vec2(wlXZ.x * 0.30 + wlXZ.y * 0.08, wlXZ.y * 0.10));
          #ifdef WL_LOW_SPEC
            float wlSastrugiMix = wlSastrugi;
          #else
            float wlSastrugiFine = wlNoise2(vec2(wlXZ.x * 0.85 + wlXZ.y * 0.16, wlXZ.y * 0.22));
            float wlSastrugiMix = wlSastrugi * 0.65 + wlSastrugiFine * 0.35;
          #endif
          float wlSunFacing = clamp(dot(wlN, uWlSunDir), 0.0, 1.0);
          float wlSastrugiShade = mix(0.88, 1.03, wlSastrugiMix);
          vec3 wlSnow = mix(uWlSnowCool, uWlSnowLit, smoothstep(0.0, 0.68, wlSunFacing + (wlSastrugi - 0.5) * 0.28));
          wlSnow *= wlSastrugiShade;
          wlBaseCol = mix(wlBaseCol, wlSnow, wlSnowMask);
        }

        // Smooth 3-zone volcanic transition: snow <-> wet grey rock <-> dark basalt
        if (uWlVolcanic > 0.01) {
          vec3 wlWetGrey = vec3(0.24, 0.25, 0.275) * (0.86 + 0.28 * wlDetail);
          float wlSlopeBand = 4.0 * wlSnowMask * (1.0 - wlSnowMask) * uWlVolcanic;
          float wlLavaEdgeBand = smoothstep(0.0, 0.18, wlLavaM) * (1.0 - smoothstep(0.18, 0.42, wlLavaM));
          wlWetBand = clamp(max(wlSlopeBand * 0.72, wlLavaEdgeBand * 0.88), 0.0, 1.0);
          wlBaseCol = mix(wlBaseCol, wlWetGrey, wlWetBand);
        }

        // Cooled dark basalt crust with slow deep-red -> ember-orange molten fissures (negative aSurface)
        if (wlLavaM > 0.01) {
          vec2 wlLavaUv1 = vec2(wlXZ.x * 0.055, wlXZ.y * 0.042 - uWlTime * 0.11);
          vec2 wlLavaUv2 = vec2(wlXZ.x * 0.11 - 1.7, wlXZ.y * 0.082 - uWlTime * 0.17);
          float wlCrackA = pow(1.0 - abs(wlFbm2(wlLavaUv1) * 2.0 - 1.0), 4.0);
          float wlCrackB = pow(1.0 - abs(wlNoise2(wlLavaUv2) * 2.0 - 1.0), 4.8);
          float wlPulse = 0.88 + 0.12 * sin(uWlTime * 1.15 + wlXZ.y * 0.04 + wlCrackA * 2.5);
          wlLavaHeat = clamp((wlCrackA * 0.72 + wlCrackB * 0.48) * wlPulse, 0.0, 1.0);

          vec3 wlCrustDark = vec3(0.075, 0.052, 0.048);
          vec3 wlCrustWarm = vec3(0.16, 0.10, 0.08);
          vec3 wlMagmaDeep = vec3(0.56, 0.07, 0.015);
          vec3 wlMagmaEmber = vec3(0.90, 0.27, 0.03);
          vec3 wlMagmaCore = vec3(1.0, 0.50, 0.10);

          vec3 wlLavaCol = mix(wlCrustDark, wlCrustWarm, smoothstep(0.05, 0.35, wlLavaHeat));
          wlLavaCol = mix(wlLavaCol, wlMagmaDeep, smoothstep(0.26, 0.56, wlLavaHeat));
          wlLavaCol = mix(wlLavaCol, wlMagmaEmber, smoothstep(0.52, 0.80, wlLavaHeat));
          wlLavaCol = mix(wlLavaCol, wlMagmaCore, smoothstep(0.78, 0.98, wlLavaHeat));
          wlBaseCol = mix(wlBaseCol, wlLavaCol, smoothstep(0.04, 0.42, wlLavaM));
        }

        // Stage 3 Ice patches (positive aSurface mask)
        float wlIceM = clamp(vWlIceMask, 0.0, 1.0);
        if (wlIceM > 0.01) {
          float wlIceDepth = wlNoise2(wlXZ * 0.045 + vec2(2.1, -1.7));
          vec3 wlIceDeep = vec3(0.04, 0.42, 0.56);
          vec3 wlIceCyan = vec3(0.14, 0.78, 0.90);
          vec3 wlIceEdge = vec3(0.76, 0.95, 0.99);
          vec3 wlIce = mix(wlIceDeep, wlIceCyan, smoothstep(0.22, 0.82, wlIceDepth * 0.75 + wlDetail * 0.25));

          // Crisp glacial pressure fracture cracks (reused in emissive chunk)
          wlCr1 = pow(1.0 - abs(wlFbm2(wlXZ * 0.12 + vec2(7.3, 3.1)) * 2.0 - 1.0), 10.0);
          #ifdef WL_LOW_SPEC
            float wlVeins = clamp(wlCr1 * 1.1, 0.0, 1.0);
          #else
            float wlCr2 = pow(1.0 - abs(wlNoise2(wlXZ * 0.29 - vec2(4.2, 8.8)) * 2.0 - 1.0), 11.0);
            float wlVeins = clamp(wlCr1 * 1.1 + wlCr2 * 0.75, 0.0, 1.0);
          #endif
          wlIce = mix(wlIce, vec3(0.84, 0.98, 1.0), wlVeins * 0.85);

          // Frosted snow-ice bank transition
          float wlShore = smoothstep(0.95, 0.12, wlIceM);
          wlIce = mix(wlIce, wlIceEdge, wlShore * 0.65);

          wlBaseCol = mix(wlBaseCol, wlIce, smoothstep(0.0, 0.22, wlIceM));
        }

        diffuseColor.rgb = wlBaseCol;
        `
      )
      .replace(
        '#include <roughnessmap_fragment>',
        /* glsl */ `
        #include <roughnessmap_fragment>
        float wlBaseRough = mix(0.92, clamp(roughnessFactor * 0.88, 0.48, 0.78), wlSnowMask);
        wlBaseRough = mix(wlBaseRough, 0.46, wlWetBand * 0.65);
        float wlLavaRough = mix(0.92, 0.44, wlLavaHeat);
        wlBaseRough = mix(wlBaseRough, wlLavaRough, smoothstep(0.08, 0.42, wlLavaM));
        roughnessFactor = mix(wlBaseRough, 0.11, smoothstep(0.08, 0.55, max(0.0, vWlIceMask)));
        `
      )
      .replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `
        #include <emissivemap_fragment>
        vec3 wlViewDir = normalize(cameraPosition - vWlWorldPos);
        float wlESun = max(dot(wlN, uWlSunDir), 0.0);
        float wlIceEm = smoothstep(0.05, 0.45, max(0.0, vWlIceMask));

        // Restrained cool glacier-blue shadow fill so cast shadows stay crisp & dark-blue-grey
        float wlBackFace = 1.0 - smoothstep(-0.15, 0.45, dot(wlN, uWlSunDir));
        totalEmissiveRadiance += uWlShadowBlue * wlBackFace * wlSnowMask * (1.0 - wlIceEm) * (1.0 - wlLavaM) * 0.08;

        // Subtle warm golden-hour / volcanic ember rim sheen (preventing white blowout)
        float wlFresnel = pow(1.0 - max(dot(wlN, wlViewDir), 0.0), 3.0);
        float wlBackSun = pow(max(dot(-wlViewDir, uWlSunDir), 0.0), 2.5);
        vec3 wlRimCol = mix(uWlSunColor, vec3(0.88, 0.42, 0.18), uWlVolcanic * 0.62);
        totalEmissiveRadiance += wlRimCol * wlFresnel * (0.16 + wlBackSun * 0.48) * wlSnowMask * (1.0 - wlIceEm * 0.5) * (1.0 - wlLavaM) * mix(0.14, 0.16, uWlVolcanic);

        // Restrained deep-red/ember fissure lava glow & soft bank bounce (zero PointLights!)
        if (wlLavaM > 0.01) {
          vec3 wlEmLava = mix(vec3(0.56, 0.07, 0.015), vec3(0.92, 0.30, 0.04), smoothstep(0.32, 0.85, wlLavaHeat));
          wlEmLava = mix(wlEmLava, vec3(1.0, 0.52, 0.12), smoothstep(0.80, 0.99, wlLavaHeat));
          totalEmissiveRadiance += wlEmLava * wlLavaHeat * smoothstep(0.08, 0.45, wlLavaM) * 0.95;
          float wlBankGlow = smoothstep(0.0, 0.25, wlLavaM) * (1.0 - smoothstep(0.25, 0.72, wlLavaM));
          totalEmissiveRadiance += vec3(0.65, 0.18, 0.04) * wlBankGlow * 0.16;
        }

        // Glossy glacial ice Fresnel golden sun reflection + subsurface cyan crack glow (reuses wlCr1)
        if (wlIceEm > 0.01) {
          vec3 wlIceHalf = normalize(uWlSunDir + wlViewDir);
          float wlIceSpec = pow(max(dot(wlN, wlIceHalf), 0.0), 42.0);
          totalEmissiveRadiance += vec3(0.08, 0.62, 0.78) * (0.14 + wlCr1 * 0.30) * wlIceEm;
          totalEmissiveRadiance += uWlSunColor * (wlFresnel * 0.45 + wlIceSpec * 0.65) * wlIceEm * 0.55;
        }

        float wlDist = length(cameraPosition - vWlWorldPos);
        #ifndef WL_LOW_SPEC
          // Soft circular snow micro-sparkle highlights (desktop only, tightened range)
          float wlSparkFade = 1.0 - smoothstep(14.0, 72.0, wlDist);
          if (wlSparkFade > 0.01 && wlSnowMask > 0.35 && wlIceEm < 0.7 && wlLavaM < 0.08) {
            vec2 wlScaled = vWlWorldPos.xz * 16.0;
            vec2 wlCell = floor(wlScaled);
            float wlH1 = wlHash21(wlCell);
            float wlH2 = wlHash21(wlCell + vec2(37.2, 11.9));
            vec2 wlJitter = vec2(wlH1 - 0.5, wlH2 - 0.5) * 0.42;
            vec2 wlLocal = fract(wlScaled) - 0.5 - wlJitter;
            float wlDotShape = smoothstep(0.22, 0.0, length(wlLocal));
            vec3 wlMicroN = normalize(wlN + vec3((wlH1 - 0.5) * 0.60, 0.0, (wlH2 - 0.5) * 0.60));
            vec3 wlHalf = normalize(uWlSunDir + wlViewDir);
            float wlSpec = pow(max(dot(wlMicroN, wlHalf), 0.0), 84.0);
            float wlSpark = smoothstep(0.55, 0.96, wlSpec) * step(0.68, wlH1) * wlDotShape;
            totalEmissiveRadiance += vec3(1.0, 0.95, 0.86) * wlSpark * wlSparkFade * wlSnowMask * (1.0 - wlIceEm) * (0.42 + wlESun * 0.78);
          }
        #endif

        // Lightweight distance-based atmospheric haze tint (sunlit warm vs cool shadow air)
        float wlAerial = smoothstep(110.0, 520.0, wlDist) * 0.14;
        vec3 wlHazeCol = mix(uWlShadowBlue, uWlSunColor, smoothstep(0.1, 0.85, wlBackSun));
        totalEmissiveRadiance += wlHazeCol * wlAerial;
        `
      );
  };

  return mat;
}

/**
 * Instanced snow-laden pine material with subtle organic wind sway & soft snow rim.
 */
export function createPineMaterial() {
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.82,
    metalness: 0.02
  });

  const uniforms = {
    uWlTime: { value: 0 },
    uWlSunColor: { value: SUN_COLOR.clone() },
    uWlCamPos: { value: new THREE.Vector3() },
    uWlFocusPos: { value: new THREE.Vector3() },
    uWlFadeActive: { value: 0 }
  };

  mat.userData.uniforms = uniforms;
  mat.customProgramCacheKey = () => 'whiteline-pine-sway-v2';

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWlTime = uniforms.uWlTime;
    shader.uniforms.uWlSunColor = uniforms.uWlSunColor;
    shader.uniforms.uWlCamPos = uniforms.uWlCamPos;
    shader.uniforms.uWlFocusPos = uniforms.uWlFocusPos;
    shader.uniforms.uWlFadeActive = uniforms.uWlFadeActive;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        uniform float uWlTime;
        varying float vWlPineUp;
        varying vec3 vWlWorldPos;
        `
      )
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `
        #include <begin_vertex>
        vWlPineUp = clamp(normal.y, 0.0, 1.0);
        float wlHeightW = pow(clamp((position.y - 1.2) / 9.0, 0.0, 1.0), 1.5);
        #ifdef USE_INSTANCING
          float wlPhase = instanceMatrix[3].x * 0.13 + instanceMatrix[3].z * 0.17;
        #else
          float wlPhase = 0.0;
        #endif
        float wlSway = sin(uWlTime * 1.45 + wlPhase) * 0.18 + sin(uWlTime * 2.7 + wlPhase * 1.7) * 0.06;
        transformed.x += wlSway * wlHeightW;
        transformed.z += cos(uWlTime * 1.15 + wlPhase) * 0.09 * wlHeightW;
        #ifdef USE_INSTANCING
          vWlWorldPos = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
        #else
          vWlWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        #endif
        `
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        uniform vec3 uWlSunColor;
        uniform vec3 uWlCamPos;
        uniform vec3 uWlFocusPos;
        uniform float uWlFadeActive;
        varying float vWlPineUp;
        varying vec3 vWlWorldPos;
        `
      )
      .replace(
        '#include <clipping_planes_fragment>',
        /* glsl */ `
        #include <clipping_planes_fragment>
        if (uWlFadeActive > 0.01) {
          vec3 wlSeg = uWlFocusPos - uWlCamPos;
          float wlSegLen2 = max(dot(wlSeg, wlSeg), 0.001);
          float wlT = dot(vWlWorldPos - uWlCamPos, wlSeg) / wlSegLen2;
          if (wlT > 0.05 && wlT < 0.94) {
            vec3 wlClosest = uWlCamPos + wlSeg * wlT;
            float wlPerp = length(vWlWorldPos - wlClosest);
            if (wlPerp < 2.8) {
              float wlFade = smoothstep(0.7, 2.8, wlPerp);
              float wlDither = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453);
              if (wlDither > mix(1.0, wlFade, uWlFadeActive)) discard;
            }
          }
        }
        `
      )
      .replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `
        #include <emissivemap_fragment>
        float wlSnowRim = smoothstep(0.38, 0.88, vWlPineUp);
        totalEmissiveRadiance += vec3(0.80, 0.88, 0.96) * wlSnowRim * 0.09;
        `
      );
  };

  return mat;
}

/**
 * Warm glowing golden valley mist bands drifting between pine ridges.
 */
export function createMistMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uTopColor: { value: new THREE.Color('#F5D2B0') },
      uBottomColor: { value: new THREE.Color('#C4D6EA') },
      uFogColor: { value: FOG_COLOR.clone() }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying float vDist;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vDist = -mvPos.z;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uTopColor;
      uniform vec3 uBottomColor;
      uniform vec3 uFogColor;
      varying vec2 vUv;
      varying float vDist;
      ${GLSL_NOISE_LIB}
      void main() {
        vec2 p = vUv - 0.5;
        float radial = smoothstep(0.50, 0.14, length(p * vec2(1.0, 1.35)));
        float n = wlFbm2(vUv * vec2(3.6, 2.0) + vec2(uTime * 0.028, 0.0));
        float alpha = radial * smoothstep(0.30, 0.78, n) * 0.28;
        alpha *= smoothstep(18.0, 95.0, vDist);
        if (alpha < 0.005) discard;
        vec3 col = mix(uBottomColor, uTopColor, smoothstep(0.18, 0.85, vUv.y));
        float fogAmt = 1.0 - exp(-pow(vDist * 0.0010, 2.0));
        col = mix(col, uFogColor, clamp(fogAmt * 0.55, 0.0, 0.65));
        gl_FragColor = vec4(col, alpha);
      }
    `
  });
}

/**
 * Sunlit snow-capped distant alpine mountain ring melting into golden-apricot haze.
 */
export function createDistantMountainMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    fog: false,
    uniforms: {
      uSunDir: { value: SUN_DIR.clone() },
      uSunColor: { value: SUN_COLOR.clone() },
      uFogColor: { value: FOG_COLOR.clone() },
      uShadowColor: { value: new THREE.Color('#6C92BF') },
      uRockColor: { value: new THREE.Color('#3F4D63') },
      uSnowColor: { value: new THREE.Color('#F5E2CF') },
      uVolcanic: { value: 0.0 }
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      varying float vElev;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vElev = position.y;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uFogColor;
      uniform vec3 uShadowColor;
      uniform vec3 uRockColor;
      uniform vec3 uSnowColor;
      uniform float uVolcanic;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      varying float vElev;
      void main() {
        vec3 n = normalize(vNormalW);
        if (!gl_FrontFacing) n = -n;
        float ndl = max(dot(n, uSunDir), 0.0);
        float heightFactor = smoothstep(10.0, 280.0, vElev);
        float snowCap = smoothstep(0.24, 0.66, abs(n.y) * 0.45 + heightFactor * 0.72);
        vec3 baseRock = mix(uRockColor, vec3(0.114, 0.11, 0.133), uVolcanic);
        vec3 rockTint = mix(baseRock, mix(vec3(0.50, 0.56, 0.68), vec3(0.24, 0.23, 0.26), uVolcanic), ndl * 0.65);
        vec3 snowTint = mix(uShadowColor, uSnowColor, smoothstep(0.05, 0.68, ndl));
        vec3 base = mix(rockTint, snowTint, snowCap * mix(1.0, 0.42, uVolcanic));
        base += uSunColor * pow(ndl, 2.4) * mix(0.26, 0.16, uVolcanic);
        float baseHaze = smoothstep(230.0, -70.0, vElev);
        float fogMix = mix(clamp(0.14 + baseHaze * 0.80, 0.0, 0.94), clamp(0.48 + baseHaze * 0.48, 0.0, 0.97), uVolcanic);
        vec3 col = mix(base, uFogColor, fogMix);
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
}

/**
 * Backlit golden-hour powder spray, spindrift & glittering ice-shard Points material (zero textures).
 */
export function createSnowParticleMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uScale: { value: 390.0 },
      uSunRim: { value: new THREE.Color('#FFE0B8') },
      uCoreColor: { value: new THREE.Color('#E4EFFA') },
      uIceRim: { value: new THREE.Color('#B8F4FF') },
      uIceCore: { value: new THREE.Color('#FFFFFF') }
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aAlpha;
      attribute float aIce;
      varying float vAlpha;
      varying float vIce;
      uniform float uScale;
      void main() {
        vAlpha = aAlpha;
        vIce = aIce;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        float dist = max(-mvPosition.z, 1.0);
        gl_PointSize = clamp(aSize * (uScale / dist), 1.5, 76.0);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      varying float vIce;
      uniform vec3 uSunRim;
      uniform vec3 uCoreColor;
      uniform vec3 uIceRim;
      uniform vec3 uIceCore;
      void main() {
        if (vAlpha <= 0.004) discard;
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c) * 2.0;
        if (d > 1.0) discard;
        // Powder puffs stay soft & volumetric; ice shards render crisper and brighter
        float soft = pow(1.0 - d, mix(1.55, 0.92, vIce));
        vec3 rim = mix(uSunRim, uIceRim, vIce);
        vec3 core = mix(uCoreColor, uIceCore, vIce);
        vec3 col = mix(rim, core, smoothstep(0.92, 0.22, d));
        float punch = mix(1.0, 1.24, vIce);
        gl_FragColor = vec4(col, min(1.0, soft * vAlpha * punch));
      }
    `
  });
}

/**
 * Lightweight animated procedural shader for semi-frozen glacial waterfalls.
 */
export function createWaterfallMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uFogColor: { value: FOG_COLOR.clone() },
      uDeepColor: { value: new THREE.Color('#FF3B08') },
      uFoamColor: { value: new THREE.Color('#FFCE54') },
      uCrustColor: { value: new THREE.Color('#231616') }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying float vDist;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vDist = -mvPos.z;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uFogColor;
      uniform vec3 uDeepColor;
      uniform vec3 uFoamColor;
      uniform vec3 uCrustColor;
      varying vec2 vUv;
      varying float vDist;
      ${GLSL_NOISE_LIB}
      void main() {
        float sideFade = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
        float topFade = smoothstep(1.0, 0.90, vUv.y);
        float botFade = smoothstep(0.0, 0.12, vUv.y);

        // Downward-scrolling molten magma veins framed by cooled dark volcanic crust
        float flow1 = wlFbm2(vec2(vUv.x * 6.5, vUv.y * 4.5 + uTime * 0.95));
        float flow2 = wlNoise2(vec2(vUv.x * 13.0, vUv.y * 7.5 + uTime * 1.65));
        float heat = smoothstep(0.24, 0.82, flow1 * 0.65 + flow2 * 0.35);

        float edgeCrust = smoothstep(0.30, 0.04, min(vUv.x, 1.0 - vUv.x));
        vec3 col = mix(uCrustColor, uDeepColor, smoothstep(0.10, 0.56, heat) * (1.0 - edgeCrust * 0.68));
        col = mix(col, uFoamColor, smoothstep(0.56, 0.96, heat) * (1.0 - edgeCrust * 0.82));
        col *= 1.15;

        float alpha = sideFade * topFade * (0.72 + heat * 0.28) * mix(0.66, 1.0, botFade);
        float fogAmt = 1.0 - exp(-pow(vDist * 0.00145, 2.0));
        col = mix(col, uFogColor, clamp(fogAmt * 0.62, 0.0, 0.78));
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `
  });
}

/**
 * Muted cool blue-grey compressed snow carving furrow hugging the terrain naturally.
 */
export function createCarveTrailMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
    uniforms: {
      uGrooveColor: { value: new THREE.Color('#7C90A8') },
      uBermColor: { value: new THREE.Color('#E6EEF5') }
    },
    vertexShader: /* glsl */ `
      attribute float aAlpha;
      varying vec2 vUv;
      varying float vAlpha;
      void main() {
        vUv = uv;
        vAlpha = aAlpha;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uGrooveColor;
      uniform vec3 uBermColor;
      varying vec2 vUv;
      varying float vAlpha;
      ${GLSL_NOISE_LIB}
      void main() {
        if (vAlpha <= 0.01) discard;
        float edge = abs(vUv.x - 0.5) * 2.0;
        float tex = 0.86 + 0.28 * wlNoise2(vec2(vUv.x * 6.0, vUv.y * 42.0));
        float groove = smoothstep(0.95, 0.15, edge);
        float berm = smoothstep(0.55, 0.82, edge) * smoothstep(1.0, 0.84, edge);
        vec3 col = mix(uBermColor, uGrooveColor, groove * 0.82 + 0.18);
        float a = (groove * 0.40 + berm * 0.16) * vAlpha * tex;
        gl_FragColor = vec4(col, a);
      }
    `
  });
}
