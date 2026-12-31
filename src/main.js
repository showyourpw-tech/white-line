import * as THREE from 'three';
import { inject } from '@vercel/analytics';
import {
  STAGES,
  STAGE_BY_ID,
  ALPINE_BIOMES,
  GLACIER_RIVER_PRESET,
  TWILIGHT_BIOMES,
  createSkyDome
} from './shader.js';
import { TerrainSystem } from './terrain.js';
import { SkierModel } from './skier.js';
import { SkiPhysics } from './physics.js';
import { CameraController } from './cameras.js';
import { EffectsSystem } from './effects.js';
import { AudioEngine } from './audio.js';
import { UIController } from './ui.js';
import { BearChaser } from './bear.js';
import { GhostSystem } from './ghost.js';
import { TourManager } from './tour.js';
import {
  loadLang,
  saveLang,
  t,
  localizeBiomeName,
  localizeCameraMode,
  localizeTrickName
} from './i18n.js';

const FIXED_DT = 1 / 60;

function getInitialPresetForStage(stageId) {
  if (stageId === 'GLACIER_RIVER') return GLACIER_RIVER_PRESET;
  if (stageId === 'TWILIGHT_SUMMIT') return TWILIGHT_BIOMES[0];
  return ALPINE_BIOMES[0];
}

function init() {
  inject();
  const canvas = document.getElementById('game-canvas');
  const isMobile =
    window.matchMedia('(pointer: coarse)').matches ||
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    window.innerWidth <= 720;
  const lowSpec =
    isMobile ||
    Boolean(navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) ||
    Boolean(navigator.deviceMemory && navigator.deviceMemory <= 4);
  if (lowSpec) {
    document.body.classList.add('low-spec');
  }
  const SHADOW_MAP_SIZE = isMobile ? 512 : 1024;
  const SHADOW_SPAN = isMobile ? 22 : 30;
  let lowSpecFallback = false;
  let lowFpsAccum = 0;
  let warmupTime = 0;
  let atmoBlendTimer = 0;
  let shadowFrameTick = 0;
  let lastShadowX = 1e9;
  let lastShadowZ = 1e9;

  // Renderer: lightweight ACES filmic golden hour
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !isMobile,
    powerPreference: 'high-performance'
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.98;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = isMobile ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;

  // Scene & exponential atmospheric fog (dynamically tinted by active map/biome)
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(ALPINE_BIOMES[0].fogColor);
  scene.fog = new THREE.FogExp2(ALPINE_BIOMES[0].fogColor, ALPINE_BIOMES[0].fogDensity);

  // Camera (far >= 3000 so distant alpine peaks & sky dome never clip or turn black)
  const camera = new THREE.PerspectiveCamera(
    62,
    Math.max(1, window.innerWidth) / Math.max(1, window.innerHeight),
    0.12,
    4500
  );
  scene.add(camera);

  let viewW = Math.max(1, window.innerWidth);
  let viewH = Math.max(1, window.innerHeight);

  // Lightweight Rearview PiP camera + compact offscreen RT (zero extra WebGLRenderer)
  const rearCamera = new THREE.PerspectiveCamera(42, 2.6, 0.3, 160);
  const initRtW = lowSpec ? 136 : 200;
  const initRtH = lowSpec ? 52 : 76;
  const rearRT = new THREE.WebGLRenderTarget(initRtW, initRtH, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
    type: THREE.UnsignedByteType,
    depthBuffer: true,
    stencilBuffer: false,
    samples: 0,
    generateMipmaps: false
  });
  const rearBlitScene = new THREE.Scene();
  const rearBlitCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const rearBlitMat = new THREE.MeshBasicMaterial({
    map: rearRT.texture,
    depthTest: false,
    depthWrite: false,
    fog: false,
    toneMapped: true
  });
  const rearBlitMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), rearBlitMat);
  rearBlitScene.add(rearBlitMesh);

  const rearFocusVec = new THREE.Vector3();
  const REARVIEW_SHOW_DIST = 40.0;
  const REARVIEW_HIDE_DIST = 43.0;
  let rearActive = false;
  let rearFrameTick = 0;
  let rearNeedsRefresh = true;
  let rearHasFrame = false;
  let rearRenderCount = 0;
  let rearRtW = initRtW;
  let rearRtH = initRtH;

  // Sky Dome (Early-Z depth-tested skybox following camera position)
  const skyDome = createSkyDome(lowSpec);
  scene.add(skyDome);

  // Lighting rig updated live by active environment/biome preset
  const hemiLight = new THREE.HemisphereLight('#7CB4EC', '#B8CDE0', 1.18);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight('#F5A45B', 2.55);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(SHADOW_MAP_SIZE, SHADOW_MAP_SIZE);
  sunLight.shadow.camera.near = 15;
  sunLight.shadow.camera.far = 175;
  sunLight.shadow.camera.left = -SHADOW_SPAN;
  sunLight.shadow.camera.right = SHADOW_SPAN;
  sunLight.shadow.camera.top = SHADOW_SPAN;
  sunLight.shadow.camera.bottom = -SHADOW_SPAN;
  sunLight.shadow.bias = -0.00035;
  sunLight.shadow.normalBias = 0.025;
  sunLight.shadow.radius = isMobile ? 1 : 2;
  scene.add(sunLight);
  scene.add(sunLight.target);

  const fillLight = new THREE.DirectionalLight('#7CB4EC', 0.35);
  scene.add(fillLight);

  // Core game modules (skipInitialBuild: applyStageSelection builds initial chunks once)
  const terrain = new TerrainSystem(scene, isMobile, lowSpec, true);
  const skier = new SkierModel(scene, terrain);
  skier.attachFpvRigToCamera(camera);

  const audio = new AudioEngine();
  const effects = new EffectsSystem(scene, terrain, isMobile, lowSpec);
  const camCtrl = new CameraController(camera, terrain, skier);

  let currentLang = loadLang();
  const tour = new TourManager();
  let selectedStageId = tour.state.selectedStageId;
  let currentPreset = getInitialPresetForStage(selectedStageId);
  let targetPreset = currentPreset;
  const activeSunDir = new THREE.Vector3(...currentPreset.sunDir).normalize();
  const _targetSunDir = new THREE.Vector3();
  const _tmpCol = new THREE.Color();
  let appMode = 'TITLE'; // 'TITLE' | 'TUTORIAL' | 'PLAYING' | 'PAUSED' | 'CRASHED' | 'FINISHED'
  const tut = {
    source: 'TITLE',
    step: 0,
    leftTime: 0,
    rightTime: 0,
    holdTime: 0,
    jumpTriggered: false,
    jumpAirTimer: 0,
    trickTriggered: false,
    trickPoints: 0,
    trickAirTimer: 0,
    checkText: null,
    checkTimer: 0,
    complete: false,
    autoTimer: 3.2
  };
  const tutHudState = {
    stepIndex: 0,
    progress: 0,
    speedKmh: 0,
    checking: false,
    complete: false,
    autoSec: 3.2,
    checkText: null
  };

  const bear = new BearChaser(scene, terrain, {
    onCaught: () => {
      audio.playBearRoar();
      physics.triggerBearCatch();
    }
  });
  const ghost = new GhostSystem(scene, terrain);

  const ui = new UIController({
    onUnlockAudio: () => audio.unlock(),
    onToggleLang: () => {
      currentLang = saveLang(currentLang === 'KO' ? 'EN' : 'KO');
      ui.applyLanguage(currentLang);
      ui.updateStageCards(tour.state, selectedStageId);
      const isEndless = appMode === 'TITLE' ? tour.state.gameMode === 'ENDLESS' : physics.endlessMode;
      const rec = isEndless ? tour.getEndlessRecord(selectedStageId) : tour.getStageRecord(selectedStageId);
      ui.setStageHud(STAGE_BY_ID[selectedStageId], rec, isEndless);
      ui.setPresetName(currentPreset.name);
      if (appMode === 'PLAYING') {
        ui.updateHUD(physics, camCtrl.modeLabel, bear, rearActive);
      }
    },
    onSelectGameMode: (mode) => {
      const nextMode = tour.setGameMode(mode);
      selectedStageId = tour.state.selectedStageId;
      applyStageSelection(selectedStageId);
      ui.setGameMode(nextMode);
      ui.updateStageCards(tour.state, selectedStageId);
    },
    onPlay: () => {
      if (!ui.isTutorialCompleted()) {
        startTutorial('PLAY');
        return;
      }
      if (tour.state.gameMode === 'TOUR' && selectedStageId === 'SUNRISE_RIDGE') tour.resetSession();
      startStageRun(selectedStageId, tour.state.gameMode);
    },
    onStartTutorial: (source = 'TITLE') => {
      startTutorial(source);
    },
    onSkipTutorial: () => {
      ui.setTutorialCompleted(true);
      if (tut.source === 'PLAY') {
        if (tour.state.gameMode === 'TOUR' && selectedStageId === 'SUNRISE_RIDGE') tour.resetSession();
        startStageRun(selectedStageId, tour.state.gameMode);
      } else {
        returnToTitle();
      }
    },
    onStartGameFromTutorial: () => {
      ui.setTutorialCompleted(true);
      if (tour.state.gameMode === 'TOUR' && selectedStageId === 'SUNRISE_RIDGE') tour.resetSession();
      startStageRun(selectedStageId, tour.state.gameMode);
    },
    onTutorialMainMenu: () => {
      ui.setTutorialCompleted(true);
      returnToTitle();
    },
    onRestart: () => startStageRun(selectedStageId, physics.endlessMode ? 'ENDLESS' : 'TOUR'),
    onRetryStage: () => startStageRun(selectedStageId, physics.endlessMode ? 'ENDLESS' : 'TOUR'),
    onNextStage: () => {
      const nextId = tour.getNextStageId(selectedStageId);
      if (nextId) {
        tour.selectStage(nextId);
        startStageRun(nextId, 'TOUR');
      } else {
        tour.resetSession();
        tour.setGameMode('TOUR');
        tour.selectStage('SUNRISE_RIDGE');
        startStageRun('SUNRISE_RIDGE', 'TOUR');
      }
    },
    onPlayAgainTour: () => {
      tour.resetSession();
      tour.setGameMode('TOUR');
      tour.selectStage('SUNRISE_RIDGE');
      startStageRun('SUNRISE_RIDGE', 'TOUR');
    },
    onMainMenu: () => returnToTitle(),
    onContinueEndless: () => {
      terrain.setEndlessMode(true, false);
      ghost.mode = 'ENDLESS';
      physics.continueEndless();
      ui.setStageHud(STAGE_BY_ID[selectedStageId], tour.getEndlessRecord(selectedStageId), true);
      resetRearviewState();
      appMode = 'PLAYING';
      ui.setAppMode('PLAYING');
      ui.showCallout(t(currentLang, 'callout.endlessMode'));
      ui.updateHUD(physics, camCtrl.modeLabel, bear, bear.enabled && bear.gap <= REARVIEW_SHOW_DIST);
    },
    onSelectStage: (stageId) => {
      if (!tour.isStageSelectable(stageId)) {
        ui.pulseLockedStage(stageId);
        ui.showCallout(t(currentLang, 'callout.clearPrev'));
        return;
      }
      applyStageSelection(stageId);
    },
    onToggleAllUnlock: () => {
      const next = tour.setAllUnlock(!tour.state.allUnlock);
      selectedStageId = tour.state.selectedStageId;
      ui.setAllUnlock(next);
      ui.updateStageCards(tour.state, selectedStageId);
      ui.showCallout(t(currentLang, next ? 'callout.unlockOn' : 'callout.unlockOff'));
    },
    onCyclePreset: () => {
      if (selectedStageId === 'GLACIER_RIVER') {
        if (tour.isStageSelectable('TWILIGHT_SUMMIT')) applyStageSelection('TWILIGHT_SUMMIT');
        else applyStageSelection('SUNRISE_RIDGE');
        return;
      }
      const list = selectedStageId === 'TWILIGHT_SUMMIT' ? TWILIGHT_BIOMES : ALPINE_BIOMES;
      const idx = list.findIndex((p) => p.id === currentPreset.id);
      const next = list[(idx + 1) % list.length];
      applyEnvironmentPreset(next, false);
    },
    onTogglePause: () => {
      if (appMode === 'PLAYING') {
        appMode = 'PAUSED';
        resetRearviewState();
        ui.setAppMode('PAUSED');
      } else if (appMode === 'PAUSED') {
        appMode = 'PLAYING';
        rearNeedsRefresh = true;
        ui.invalidateRearviewRect();
        ui.setAppMode('PLAYING');
      }
    },
    onResume: () => {
      if (appMode === 'PAUSED') {
        appMode = 'PLAYING';
        rearNeedsRefresh = true;
        ui.invalidateRearviewRect();
        ui.setAppMode('PLAYING');
      }
    },
    onToggleBearChase: () => {
      const next = bear.setEnabled(!bear.enabled);
      resetRearviewState();
      ui.setBearChaseEnabled(next);
      ui.showCallout(t(currentLang, next ? 'callout.bearOn' : 'callout.bearOff'));
    },
    onToggleGhost: () => {
      const next = ghost.setEnabled(!ghost.enabled);
      ui.setGhostEnabled(next);
      ui.showCallout(t(currentLang, next ? 'callout.ghostOn' : 'callout.ghostOff'));
    },
    onCycleCamera: () => {
      const m = camCtrl.cycleMode();
      ui.showCallout(localizeCameraMode(currentLang, m));
    },
    onToggleMute: () => {
      const muted = audio.toggleMute();
      ui.setMuted(muted);
      ui.showCallout(t(currentLang, muted ? 'callout.soundOff' : 'callout.soundOn'));
    }
  });

  function syncViewport() {
    viewW = Math.max(1, window.innerWidth);
    viewH = Math.max(1, window.innerHeight);
    const mobileVp = ui.isMobileViewport();
    const maxDpr = mobileVp ? (lowSpecFallback ? 0.85 : 1.0) : (lowSpecFallback ? 1.0 : 1.25);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    renderer.setSize(viewW, viewH, true);
    camera.aspect = viewW / viewH;
    camera.updateProjectionMatrix();
    ui.resizeSpeedLines(viewW, viewH);
    ui.invalidateRearviewRect();
    const targetRtW = (mobileVp || lowSpec || lowSpecFallback) ? 136 : 200;
    const targetRtH = (mobileVp || lowSpec || lowSpecFallback) ? 52 : 76;
    if (targetRtW !== rearRtW || targetRtH !== rearRtH) {
      rearRT.setSize(targetRtW, targetRtH);
      rearRtW = targetRtW;
      rearRtH = targetRtH;
      rearNeedsRefresh = true;
    }
    ui.syncMobileControlsVisibility();
  }
  syncViewport();

  const physics = new SkiPhysics(terrain, {
    onNearMiss: (combo, pan, _type, pts = 0) => {
      audio.playNearMiss(pan);
      camCtrl.triggerFovPunch(5.5);
      ui.triggerNearMissPulse(combo, pts);
    },
    onLanding: (impact, _airTime, airPts = 0, cleanLanding = false) => {
      audio.playLanding(impact, physics.surface === 'ice');
      skier.triggerLandingCompression(impact);
      camCtrl.triggerLandingBounce(impact);
      camCtrl.triggerLandingShake(impact);
      effects.emitLandingBurst(physics.x, physics.y, physics.z, impact, physics.surface === 'ice');
      bear.onSkierLanding(impact);
      if (cleanLanding) {
        ui.showCallout(t(currentLang, 'callout.cleanLanding'));
      } else if (airPts > 0) {
        ui.showTrickBanner(t(currentLang, 'trick.air', { pts: airPts }), 'air', 750);
      }
    },
    onJump: () => {},
    onTrickStart: (name, pts) => {
      if (appMode === 'TUTORIAL' && tut.step === 4) {
        tut.trickTriggered = true;
        tut.trickPoints = Math.max(tut.trickPoints, pts || 500);
      }
      ui.showTrickBanner(`${localizeTrickName(currentLang, name)}  +${pts}`, 'air');
    },
    onTrickLand: (outcome, name, pts) => {
      if (outcome === 'STOMP') {
        audio.playTrickStomp();
        effects.emitBoostBurst(physics.x, physics.y, physics.z, physics.heading, physics.surface === 'ice');
        camCtrl.triggerFovPunch(6.5);
        ui.showTrickBanner(t(currentLang, 'trick.stomp', { pts }), 'stomp');
        ui.showCallout(t(currentLang, 'callout.cleanLanding'));
      } else {
        audio.playTrickWobble();
        ui.showTrickBanner(t(currentLang, 'trick.sketchy'), 'wobble');
      }
    },
    onBoost: (isFresh) => {
      if (isFresh) {
        audio.playBoost();
        camCtrl.triggerFovPunch(5.0);
      }
    },
    onBiomeChange: (biome) => {
      targetPreset = biome;
      currentPreset = biome;
      atmoBlendTimer = 5.5;
      physics.applyPreset(biome);
      effects.applyPreset(biome);
      ui.setPresetName(biome.name);
      ui.showCallout(localizeBiomeName(currentLang, biome.name));
    },
    onEndlessMilestone: (distMeters) => {
      audio.playGateChime(5);
      ui.showCallout(t(currentLang, 'callout.milestone', { dist: distMeters.toLocaleString() }));
    },
    onFinish: (summary) => {
      ghost.saveIfBest({
        mapId: selectedStageId,
        mode: 'TOUR',
        distance: summary.dist,
        finished: true,
        runTime: summary.runTime
      });
      const { newPb } = tour.recordStageClear(selectedStageId, {
        runTime: summary.runTime,
        score: summary.score,
        topSpeed: summary.topSpeed,
        maxCombo: summary.maxCombo,
        distance: summary.dist
      });
      ui.updateStageCards(tour.state, selectedStageId);
      audio.playFinish();
      camCtrl.setMode('CHASE');
      skier.setViewMode('CHASE');
      appMode = 'FINISHED';
      const isFinalStage = selectedStageId === 'TWILIGHT_SUMMIT';
      ui.showFinish({
        ...summary,
        newPb: Boolean(newPb || summary.newPb),
        stageMeta: STAGE_BY_ID[selectedStageId],
        isFinalStage,
        tourSummary: isFinalStage ? tour.getTourSummary() : null
      });
    },
    onCheckpoint: (gatePts, combo, color) => {
      audio.playGateChime(combo);
      effects.emitBoostBurst(physics.x, physics.y, physics.z, physics.heading, physics.surface === 'ice');
      ui.showCallout(t(currentLang, 'callout.gate', { combo, pts: gatePts }));
    },
    onCrash: (dist, topSpeed, maxCombo, newPb, reason = 'WIPEOUT', score = 0) => {
      const runMode = physics.endlessMode ? 'ENDLESS' : 'TOUR';
      ghost.saveIfBest({
        mapId: selectedStageId,
        mode: runMode,
        distance: dist,
        finished: false,
        runTime: physics.runTime
      });
      let isNewPb = newPb;
      if (physics.endlessMode) {
        isNewPb = tour.recordEndlessAttempt(selectedStageId, { distance: dist, topSpeed, score, maxCombo }).newPb;
      } else {
        tour.recordAttempt(selectedStageId, { distance: dist, topSpeed, score, maxCombo });
      }
      ui.updateStageCards(tour.state, selectedStageId);
      audio.playCrash();
      effects.emitCrashBurst(physics.x, physics.y, physics.z, physics.surface === 'ice');
      camCtrl.setMode('CHASE');
      skier.setViewMode('CHASE');
      appMode = 'CRASHED';
      ui.showCrash(dist, topSpeed, maxCombo, isNewPb, reason, score);
    }
  });

  function applyEnvironmentPreset(preset, snapTerrain = true) {
    currentPreset = preset;
    targetPreset = preset;
    atmoBlendTimer = 0;
    activeSunDir.set(...preset.sunDir).normalize();

    renderer.toneMappingExposure = preset.exposure;
    scene.background.set(preset.fogColor);
    scene.fog.color.set(preset.fogColor);
    scene.fog.density = preset.fogDensity;

    hemiLight.color.set(preset.hemiSky);
    hemiLight.groundColor.set(preset.hemiGround);
    hemiLight.intensity = preset.hemiIntensity;
    sunLight.color.set(preset.sunColor);
    sunLight.intensity = preset.sunIntensity;
    fillLight.color.set(preset.fillColor);
    fillLight.intensity = preset.fillIntensity;
    fillLight.position.set(-activeSunDir.x * 80, 45, -activeSunDir.z * 80);

    const su = skyDome.material.uniforms;
    su.uSunDir.value.copy(activeSunDir);
    su.uZenith.value.set(preset.skyZenith);
    su.uMid.value.set(preset.skyMid);
    su.uRose.value.set(preset.skyRose);
    su.uHorizon.value.set(preset.fogColor);
    su.uSunColor.value.set(preset.sunColor);
    su.uSunCore.value.set(preset.sunCore);
    su.uAuroraIntensity.value = preset.auroraIntensity ?? 0;
    su.uStarIntensity.value = preset.starIntensity ?? 0;

    if (snapTerrain) {
      terrain.applyPreset(preset);
    } else {
      terrain.preset = preset;
      terrain.updateAtmosphereUniforms(preset);
    }
    physics.applyPreset(preset);
    effects.applyPreset(preset);
    ui.setPresetName(preset.name);
  }

  function lerpAtmosphereToward(target, dt) {
    if (!target) return;
    const t = 1 - Math.exp(-1.4 * dt);

    _targetSunDir.set(...target.sunDir).normalize();
    activeSunDir.lerp(_targetSunDir, t).normalize();

    renderer.toneMappingExposure += (target.exposure - renderer.toneMappingExposure) * t;

    _tmpCol.set(target.fogColor);
    scene.background.lerp(_tmpCol, t);
    scene.fog.color.lerp(_tmpCol, t);
    scene.fog.density += (target.fogDensity - scene.fog.density) * t;

    _tmpCol.set(target.hemiSky);
    hemiLight.color.lerp(_tmpCol, t);
    _tmpCol.set(target.hemiGround);
    hemiLight.groundColor.lerp(_tmpCol, t);
    hemiLight.intensity += (target.hemiIntensity - hemiLight.intensity) * t;

    _tmpCol.set(target.sunColor);
    sunLight.color.lerp(_tmpCol, t);
    sunLight.intensity += (target.sunIntensity - sunLight.intensity) * t;

    _tmpCol.set(target.fillColor);
    fillLight.color.lerp(_tmpCol, t);
    fillLight.intensity += (target.fillIntensity - fillLight.intensity) * t;
    fillLight.position.set(-activeSunDir.x * 80, 45, -activeSunDir.z * 80);

    const su = skyDome.material.uniforms;
    su.uSunDir.value.copy(activeSunDir);
    su.uZenith.value.lerp(_tmpCol.set(target.skyZenith), t);
    su.uMid.value.lerp(_tmpCol.set(target.skyMid), t);
    su.uRose.value.lerp(_tmpCol.set(target.skyRose), t);
    su.uHorizon.value.copy(scene.fog.color);
    su.uSunColor.value.copy(sunLight.color);
    su.uSunCore.value.lerp(_tmpCol.set(target.sunCore), t);
    const tAurora = target.auroraIntensity ?? 0;
    const tStars = target.starIntensity ?? 0;
    su.uAuroraIntensity.value += (tAurora - su.uAuroraIntensity.value) * t;
    su.uStarIntensity.value += (tStars - su.uStarIntensity.value) * t;

    const tu = terrain.terrainMat.userData.uniforms;
    tu.uWlSunDir.value.copy(activeSunDir);
    tu.uWlSunColor.value.copy(sunLight.color);
    tu.uWlShadowBlue.value.lerp(_tmpCol.set(target.shadowBlue), t);
    tu.uWlSnowLit.value.lerp(_tmpCol.set(target.snowLit), t);
    tu.uWlSnowCool.value.lerp(_tmpCol.set(target.snowCool), t);

    const mu = terrain.mistMat.uniforms;
    mu.uTopColor.value.lerp(_tmpCol.set(target.mistTop), t);
    mu.uBottomColor.value.lerp(_tmpCol.set(target.mistBottom), t);
    mu.uFogColor.value.copy(scene.fog.color);

    const du = terrain.distantMat.uniforms;
    du.uSunDir.value.copy(activeSunDir);
    du.uSunColor.value.copy(sunLight.color);
    du.uFogColor.value.copy(scene.fog.color);
    du.uShadowColor.value.copy(tu.uWlShadowBlue.value);
    du.uSnowColor.value.copy(tu.uWlSnowLit.value);
  }

  function applyStageSelection(stageId) {
    tour.selectStage(stageId);
    selectedStageId = tour.state.selectedStageId;
    const meta = STAGE_BY_ID[selectedStageId];
    const mode = tour.state.gameMode;
    const isEndless = mode === 'ENDLESS';
    terrain.setTutorialMode(false, true);
    terrain.setEndlessMode(isEndless, isEndless);
    terrain.setMap(selectedStageId, true);
    physics.setMap(selectedStageId);
    skier.setEquipmentMode(meta.equipment);
    ghost.loadMap(selectedStageId, mode);
    ghost.setEquipmentMode(meta.equipment);
    const initialPreset = getInitialPresetForStage(selectedStageId);
    applyEnvironmentPreset(initialPreset, true);
    ui.setGameMode(mode);
    ui.updateStageCards(tour.state, selectedStageId);
    const rec = isEndless ? tour.getEndlessRecord(selectedStageId) : tour.getStageRecord(selectedStageId);
    ui.setStageHud(meta, rec, isEndless);
    physics.reset({ endlessMode: isEndless });
    effects.reset();
    bear.reset(physics);
    if (appMode === 'TITLE') {
      camCtrl.setTitleMode(true);
    }
  }

  // Apply saved stage, mode, language & initial atmosphere on boot
  applyStageSelection(selectedStageId);
  ui.setAllUnlock(tour.state.allUnlock);
  ui.setBearChaseEnabled(bear.enabled);
  ui.setGhostEnabled(ghost.enabled);
  ui.setGameMode(tour.state.gameMode);
  ui.applyLanguage(currentLang);
  ui.updateStageCards(tour.state, selectedStageId);
  ui.setAppMode('TITLE');
  camCtrl.setTitleMode(true);

  function resetRearviewState() {
    rearActive = false;
    rearFrameTick = 0;
    rearNeedsRefresh = true;
    rearHasFrame = false;
    ui.invalidateRearviewRect();
  }

  function startTutorial(source = 'TITLE') {
    resetRearviewState();
    tut.source = source === 'PLAY' ? 'PLAY' : 'TITLE';
    tut.step = 0;
    tut.leftTime = 0;
    tut.rightTime = 0;
    tut.holdTime = 0;
    tut.jumpTriggered = false;
    tut.jumpAirTimer = 0;
    tut.trickTriggered = false;
    tut.trickPoints = 0;
    tut.trickAirTimer = 0;
    tut.checkText = null;
    tut.checkTimer = 0;
    tut.complete = false;
    tut.autoTimer = 3.2;

    terrain.setTutorialMode(true, true);
    terrain.setEndlessMode(true, true);
    terrain.setMap('SUNRISE_RIDGE', true);
    physics.setMap('SUNRISE_RIDGE');
    skier.setEquipmentMode('SKIS');
    ghost.stopRecording();
    applyEnvironmentPreset(ALPINE_BIOMES[0], true);
    physics.reset({ endlessMode: true, tutorialMode: true });
    effects.reset();
    bear.reset(physics);
    skier.update(physics, 0);
    camCtrl.setMode('CHASE');
    camCtrl.setTitleMode(false);
    camCtrl.snapToSkier(physics);
    updateShadowLight(physics.x, physics.y, physics.z - 12, true);
    ui.clearTransientInputs();
    appMode = 'TUTORIAL';
    ui.setAppMode('TUTORIAL');
    tutHudState.stepIndex = 0;
    tutHudState.progress = 0;
    tutHudState.speedKmh = physics.speedKmh;
    tutHudState.checking = false;
    tutHudState.complete = false;
    tutHudState.autoSec = tut.autoTimer;
    tutHudState.checkText = null;
    ui.updateTutorialHUD(tutHudState);
  }

  function startStageRun(stageId = selectedStageId, forcedMode = null) {
    resetRearviewState();
    tut.complete = false;
    tut.checkTimer = 0;
    tut.checkText = null;
    ui.clearTransientInputs();
    selectedStageId = STAGE_BY_ID[stageId] ? stageId : 'SUNRISE_RIDGE';
    const runMode = forcedMode === 'ENDLESS' ? 'ENDLESS' : (forcedMode === 'TOUR' ? 'TOUR' : tour.state.gameMode);
    const isEndless = runMode === 'ENDLESS';
    tour.setGameMode(runMode);
    tour.selectStage(selectedStageId);
    const meta = STAGE_BY_ID[selectedStageId];
    const startPreset = getInitialPresetForStage(selectedStageId);
    terrain.setTutorialMode(false, true);
    terrain.setEndlessMode(isEndless, isEndless);
    terrain.setMap(selectedStageId, true);
    physics.setMap(selectedStageId);
    skier.setEquipmentMode(meta.equipment);
    ghost.loadMap(selectedStageId, runMode);
    ghost.setEquipmentMode(meta.equipment);
    ghost.startRecording();
    applyEnvironmentPreset(startPreset, true);
    appMode = 'PLAYING';
    physics.reset({ endlessMode: isEndless });
    effects.reset();
    bear.reset(physics);
    camCtrl.setMode('CHASE');
    camCtrl.setTitleMode(false);
    camCtrl.snapToSkier(physics);
    updateShadowLight(physics.x, physics.y, physics.z - 12, true);
    const rec = isEndless ? tour.getEndlessRecord(selectedStageId) : tour.getStageRecord(selectedStageId);
    ui.setGameMode(runMode);
    ui.updateStageCards(tour.state, selectedStageId);
    ui.setStageHud(meta, rec, isEndless);
    ui.setAppMode('PLAYING');
    ui.showStageIntro(meta, isEndless);
    ui.showRunHint();
    ui.updateHUD(physics, camCtrl.modeLabel, bear, bear.enabled);
  }

  function returnToTitle() {
    resetRearviewState();
    tut.complete = false;
    tut.checkTimer = 0;
    tut.checkText = null;
    ui.clearTransientInputs();
    const meta = STAGE_BY_ID[selectedStageId];
    const mode = tour.state.gameMode;
    const isEndless = mode === 'ENDLESS';
    const startPreset = getInitialPresetForStage(selectedStageId);
    terrain.setTutorialMode(false, true);
    terrain.setEndlessMode(isEndless, isEndless);
    terrain.setMap(selectedStageId, true);
    physics.setMap(selectedStageId);
    skier.setEquipmentMode(meta.equipment);
    ghost.stopRecording();
    ghost.loadMap(selectedStageId, mode);
    applyEnvironmentPreset(startPreset, true);
    physics.reset({ endlessMode: isEndless });
    effects.reset();
    bear.reset(physics);
    appMode = 'TITLE';
    camCtrl.setMode('CHASE');
    camCtrl.setTitleMode(true);
    ui.setAppMode('TITLE');
    ui.setGameMode(mode);
    ui.setAllUnlock(tour.state.allUnlock);
    ui.updateStageCards(tour.state, selectedStageId);
  }

  function enableLowSpecFallback() {
    if (lowSpecFallback) return;
    lowSpecFallback = true;
    renderer.shadowMap.enabled = false;
    sunLight.castShadow = false;
    terrain.setLowSpec(true);
    effects.setLowSpec(true);
    document.body.classList.add('low-spec');
    syncViewport();
  }

  // Texel-snapped shadow frustum tracking skier/focus with controlled autoUpdate=false refresh
  const worldUnitsPerTexel = (SHADOW_SPAN * 2) / SHADOW_MAP_SIZE;
  function updateShadowLight(fx, fy, fz, force = false) {
    if (!renderer.shadowMap.enabled || !sunLight.castShadow) return;
    const sx = Math.round(fx / worldUnitsPerTexel) * worldUnitsPerTexel;
    const sy = Math.round(fy / worldUnitsPerTexel) * worldUnitsPerTexel;
    const sz = Math.round(fz / worldUnitsPerTexel) * worldUnitsPerTexel;
    const moved = sx !== lastShadowX || sz !== lastShadowZ;
    sunLight.target.position.set(sx, sy, sz);
    sunLight.position.set(
      sx + activeSunDir.x * 80,
      sy + activeSunDir.y * 80,
      sz + activeSunDir.z * 80
    );
    shadowFrameTick++;
    if (force) {
      lastShadowX = sx;
      lastShadowZ = sz;
      renderer.shadowMap.needsUpdate = true;
      return;
    }
    if (isMobile || lowSpec) {
      if (shadowFrameTick % 2 === 0 && (moved || appMode === 'PLAYING' || appMode === 'TUTORIAL')) {
        lastShadowX = sx;
        lastShadowZ = sz;
        renderer.shadowMap.needsUpdate = true;
      }
    } else if (moved || appMode === 'PLAYING' || appMode === 'TUTORIAL') {
      lastShadowX = sx;
      lastShadowZ = sz;
      renderer.shadowMap.needsUpdate = true;
    }
  }

  window.addEventListener('resize', syncViewport);
  const appEl = document.getElementById('app');
  if (appEl && typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(syncViewport).observe(appEl);
  }

  let fpsSmooth = 60;
  let elapsed = 0;
  let accumulator = 0;
  let lastTime = performance.now();

  Object.defineProperty(window, '__WHITELINE__', {
    configurable: true,
    get() {
      return {
        state: appMode,
        lowSpec: lowSpec || lowSpecFallback,
        shadowsEnabled: renderer.shadowMap.enabled,
        tutorialStep: tut.step + 1,
        tutorialComplete: tut.complete,
        mapId: selectedStageId,
        stageId: selectedStageId,
        lang: currentLang,
        gameMode: tour.state.gameMode,
        stageNum: STAGE_BY_ID[selectedStageId]?.stageNum || 1,
        stageCode: STAGE_BY_ID[selectedStageId]?.shortCode || 'S1',
        unlockedMax: tour.state.unlockedMax,
        allUnlock: tour.state.allUnlock,
        auroraIntensity: Number((skyDome.material.uniforms.uAuroraIntensity?.value || 0).toFixed(2)),
        equipmentMode: skier.equipmentMode,
        surface: physics.surface,
        biome: physics.biomeName,
        preset: currentPreset.name,
        finished: physics.finished,
        endlessMode: physics.endlessMode,
        bearEnabled: bear.enabled,
        bearDistance: Math.round(bear.gap * 10) / 10,
        bearDanger: Number(bear.danger.toFixed(2)),
        ghostEnabled: ghost.enabled,
        ghostActive: ghost.active,
        ghostHasPb: ghost.hasPb,
        crashReason: physics.crashReason,
        cameraMode: camCtrl.modeLabel,
        fov: Math.round(camera.fov * 10) / 10,
        speedKmh: Math.round(physics.speedKmh * 10) / 10,
        distance: Math.round(physics.distance * 10) / 10,
        combo: physics.combo,
        boostGauge: Number(physics.boostGauge.toFixed(2)),
        boostActive: physics.boostTimer > 0,
        activeTrick: physics.activeTrick,
        trickScore: physics.trickScore,
        score: physics.score,
        airTime: Number(physics.airTime.toFixed(2)),
        peakAirHeight: Number(physics.peakAirHeight.toFixed(2)),
        rearViewActive: rearActive,
        rearViewUpdates: rearRenderCount,
        grounded: physics.grounded,
        crashed: physics.crashed,
        timeScale: physics.timeScale,
        fps: Math.round(fpsSmooth),
        treeCount: terrain.treeCount,
        drawCalls: renderer.info.render.calls,
        cameraHeightAboveGround: Math.round(camCtrl.heightAboveGround * 100) / 100,
        position: {
          x: Math.round(physics.x * 10) / 10,
          y: Math.round(physics.y * 10) / 10,
          z: Math.round(physics.z * 10) / 10
        },
        bearPos: {
          x: Math.round(bear.x * 10) / 10,
          y: Math.round(bear.y * 10) / 10,
          z: Math.round(bear.z * 10) / 10
        }
      };
    }
  });

  function stepTutorial(frameInput, rawDt) {
    let progress = 0;

    if (tut.complete) {
      tut.autoTimer -= rawDt;
      if (tut.autoTimer <= 0) {
        ui.setTutorialCompleted(true);
        if (tour.state.gameMode === 'TOUR' && selectedStageId === 'SUNRISE_RIDGE') {
          tour.resetSession();
        }
        startStageRun(selectedStageId, tour.state.gameMode);
        return;
      }
      progress = 1;
    } else if (tut.checkTimer > 0) {
      tut.checkTimer -= rawDt;
      progress = 1;
      if (tut.checkTimer <= 0) {
        tut.checkText = null;
        tut.step += 1;
        tut.leftTime = 0;
        tut.rightTime = 0;
        tut.holdTime = 0;
        tut.jumpTriggered = false;
        tut.jumpAirTimer = 0;
        tut.trickTriggered = false;
        tut.trickPoints = 0;
        tut.trickAirTimer = 0;
        if (tut.step >= 5) {
          tut.step = 4;
          tut.complete = true;
          tut.autoTimer = 3.2;
          ui.setTutorialCompleted(true);
          audio.playFinish();
        }
      }
    } else if (tut.step === 0) {
      if (frameInput.left) tut.leftTime += rawDt;
      if (frameInput.right) tut.rightTime += rawDt;
      progress = Math.max(
        (Math.min(tut.leftTime, 0.35) + Math.min(tut.rightTime, 0.35)) / 0.7,
        Math.max(tut.leftTime, tut.rightTime) / 1.15
      );
      if (progress >= 1) {
        tut.checkTimer = 0.75;
        audio.playGateChime(1);
      }
    } else if (tut.step === 1) {
      if (frameInput.tuck) tut.holdTime += rawDt;
      progress = tut.holdTime / 0.65;
      if (tut.holdTime >= 0.65) {
        tut.checkTimer = 0.75;
        audio.playGateChime(2);
      }
    } else if (tut.step === 2) {
      if (frameInput.slide) tut.holdTime += rawDt;
      progress = tut.holdTime / 0.5;
      if (tut.holdTime >= 0.5) {
        tut.checkTimer = 0.75;
        audio.playGateChime(3);
      }
    } else if (tut.step === 3) {
      if ((!physics.grounded && physics.airTime > 0.04) || frameInput.jumpPressed) {
        tut.jumpTriggered = true;
      }
      if (tut.jumpTriggered) {
        tut.jumpAirTimer += rawDt;
        progress = Math.min(1, 0.5 + tut.jumpAirTimer / 0.45);
        if (physics.grounded || tut.jumpAirTimer >= 0.45) {
          tut.checkTimer = 0.75;
          audio.playGateChime(4);
        }
      } else {
        progress = 0;
      }
    } else if (tut.step === 4) {
      if (!physics.grounded && physics.activeTrick) {
        tut.trickTriggered = true;
        if (physics.airTrickPoints > 0) {
          tut.trickPoints = Math.max(tut.trickPoints, physics.airTrickPoints);
        }
      }
      if (tut.trickTriggered) {
        tut.trickAirTimer += rawDt;
        progress = Math.min(1, 0.55 + tut.trickAirTimer / 0.35);
        if (physics.grounded || tut.trickAirTimer >= 0.35) {
          const pts = tut.trickPoints || 500;
          tut.checkText = t(currentLang, 'tut.trickSuccess', { pts });
          tut.checkTimer = 1.0;
          audio.playTrickStomp();
        }
      } else if (!physics.grounded) {
        progress = 0.35;
      } else {
        progress = 0;
      }
    }

    tutHudState.stepIndex = tut.step;
    tutHudState.progress = progress;
    tutHudState.speedKmh = physics.speedKmh;
    tutHudState.checking = tut.checkTimer > 0;
    tutHudState.complete = tut.complete;
    tutHudState.autoSec = tut.autoTimer;
    tutHudState.checkText = tut.checkText;
    ui.updateTutorialHUD(tutHudState);
  }

  const mainFocusVec = new THREE.Vector3();

  // Main render loop
  function animate(now) {
    requestAnimationFrame(animate);

    const rawDt = Math.min((now - lastTime) * 0.001, 0.05);
    lastTime = now;
    if (rawDt > 0.0001) {
      fpsSmooth += (1 / rawDt - fpsSmooth) * 0.08;
    }

    elapsed += rawDt;
    skyDome.material.uniforms.uTime.value = elapsed;

    if ((appMode === 'PLAYING' || appMode === 'TUTORIAL') && !lowSpecFallback) {
      warmupTime += rawDt;
      if (warmupTime > 2.0) {
        if (fpsSmooth < 42) {
          lowFpsAccum += rawDt;
          if (lowFpsAccum >= 2.5) {
            enableLowSpecFallback();
          }
        } else {
          lowFpsAccum = Math.max(0, lowFpsAccum - rawDt * 1.5);
        }
      }
    }

    if (appMode === 'TITLE') {
      const focusZ = camera.position.z - 55;
      const focusX = terrain.getCourseCenter(focusZ);
      terrain.update(focusX, focusZ + 35, false, elapsed);
      bear.update(physics, effects, rawDt, true, currentPreset);
      ghost.update(physics, rawDt, true);
      camCtrl.update(physics, rawDt, 0);
      effects.update(physics, camera, rawDt, true);
      updateShadowLight(focusX, terrain.getHeight(focusX, focusZ), focusZ);
      audio.update(physics, true, 0);
    } else if (appMode === 'PAUSED') {
      audio.update(physics, false, 0);
    } else if (appMode === 'TUTORIAL') {
      const frameInput = ui.consumeFrameInput();
      accumulator += rawDt;
      while (accumulator >= FIXED_DT) {
        physics.step(frameInput, FIXED_DT);
        frameInput.jumpPressed = false;
        accumulator -= FIXED_DT;
      }
      terrain.update(physics.x, physics.z, false, elapsed);
      skier.update(physics, rawDt);
      ghost.update(physics, rawDt, true);
      bear.update(physics, effects, rawDt, true, currentPreset);
      camCtrl.update(physics, rawDt, 0);
      effects.update(physics, camera, rawDt, false);
      updateShadowLight(physics.x, physics.y, physics.z - 12);
      audio.update(physics, false, 0);
      stepTutorial(frameInput, rawDt);
    } else {
      physics.tickRealTime(rawDt);
      const scaledDt = rawDt * physics.timeScale;
      accumulator += scaledDt;

      const frameInput = ui.consumeFrameInput();
      while (accumulator >= FIXED_DT) {
        physics.step(frameInput, FIXED_DT);
        frameInput.jumpPressed = false;
        accumulator -= FIXED_DT;
      }

      if (atmoBlendTimer > 0) {
        atmoBlendTimer = Math.max(0, atmoBlendTimer - rawDt);
        lerpAtmosphereToward(targetPreset, rawDt);
      }

      terrain.update(physics.x, physics.z, false, elapsed);
      skier.update(physics, scaledDt);
      ghost.update(physics, scaledDt, false);
      bear.update(physics, effects, scaledDt, appMode === 'FINISHED', currentPreset);
      camCtrl.update(physics, rawDt, appMode === 'FINISHED' ? 0 : bear.danger, bear);
      effects.update(physics, camera, scaledDt, false);
      updateShadowLight(physics.x, physics.y, physics.z - 12);
      audio.update(physics, appMode === 'FINISHED', appMode === 'FINISHED' ? 0 : bear.danger);
      if (appMode === 'PLAYING') {
        const bearCanShow =
          bear.enabled &&
          bear.group.visible &&
          !physics.crashed &&
          !physics.finished &&
          camCtrl.mode !== 'DRONE';
        if (!bearCanShow) {
          rearActive = false;
          rearHasFrame = false;
        } else if (!rearActive && bear.gap <= REARVIEW_SHOW_DIST) {
          rearActive = true;
          rearNeedsRefresh = true;
        } else if (rearActive && bear.gap > REARVIEW_HIDE_DIST) {
          rearActive = false;
          rearHasFrame = false;
        }
        ui.updateHUD(physics, camCtrl.modeLabel, bear, rearActive);
      } else {
        rearActive = false;
        rearHasFrame = false;
      }
    }

    // Dither-fade obstructing pine canopies gently in CHASE / DRONE mode (uniform-only)
    if (appMode === 'PLAYING' && camCtrl.mode === 'DRONE') {
      mainFocusVec.set(physics.x, physics.y + 1.0, physics.z);
      terrain.updatePineSightline(camera.position, mainFocusVec, 0.85);
    } else if (appMode === 'PLAYING' && camCtrl.mode === 'CHASE') {
      mainFocusVec.set(physics.x, physics.y + 1.0, physics.z);
      terrain.updatePineSightline(camera.position, mainFocusVec, 0.35);
    } else {
      terrain.updatePineSightline(null, null, 0.0);
    }

    // 1. Primary full-viewport pass (explicit viewport/scissor reset guards against stale state)
    renderer.setRenderTarget(null);
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, viewW, viewH);
    renderer.autoClear = true;
    skyDome.position.copy(camera.position);
    renderer.render(scene, camera);

    // 2. Throttled Bear Rearview PiP pass (zero extra WebGLRenderer, no double shadow-map updates)
    if (rearActive && appMode === 'PLAYING' && bear.enabled && !physics.crashed && !physics.finished) {
      const rect = ui.getRearviewRect(viewW, viewH);
      if (rect) {
        const rearInterval = (isMobile || lowSpec || lowSpecFallback) ? 3 : 2;
        rearFrameTick++;
        const shouldRender3D = rearNeedsRefresh || !rearHasFrame || (rearFrameTick % rearInterval === 0);

        if (shouldRender3D) {
          camCtrl.updateRearCamera(rearCamera, physics, bear, rect.aspect);
          rearFocusVec.set(bear.x, bear.y + 1.2, bear.z);
          terrain.updatePineSightline(rearCamera.position, rearFocusVec, 1.0);

          const prevSkierVis = skier.group.visible;
          const prevFpvVis = skier.fpvRig.visible;
          const prevPowderVis = effects.powderPoints.visible;
          const prevDriftVis = effects.driftPoints.visible;
          const prevDistantVis = terrain.distantMountains.visible;
          const prevGhostVis = ghost.group.visible;
          const prevShadowAuto = renderer.shadowMap.autoUpdate;

          skier.group.visible = false;
          skier.fpvRig.visible = false;
          effects.powderPoints.visible = false;
          effects.driftPoints.visible = false;
          terrain.distantMountains.visible = false;
          ghost.group.visible = false;
          skyDome.position.copy(rearCamera.position);

          renderer.shadowMap.autoUpdate = false;
          renderer.shadowMap.needsUpdate = false;
          renderer.setRenderTarget(rearRT);
          renderer.setScissorTest(false);
          renderer.autoClear = true;
          renderer.render(scene, rearCamera);
          renderer.setRenderTarget(null);

          renderer.shadowMap.autoUpdate = prevShadowAuto;
          renderer.shadowMap.needsUpdate = false;
          skier.group.visible = prevSkierVis;
          skier.fpvRig.visible = prevFpvVis;
          effects.powderPoints.visible = prevPowderVis;
          effects.driftPoints.visible = prevDriftVis;
          terrain.distantMountains.visible = prevDistantVis;
          ghost.group.visible = prevGhostVis;
          rearNeedsRefresh = false;
          rearHasFrame = true;
          rearRenderCount++;
        }

        if (rearHasFrame) {
          renderer.autoClear = false;
          renderer.setScissorTest(true);
          renderer.setScissor(rect.rx, rect.ry, rect.rw, rect.rh);
          renderer.setViewport(rect.rx, rect.ry, rect.rw, rect.rh);
          renderer.render(rearBlitScene, rearBlitCamera);

          renderer.setScissorTest(false);
          renderer.setViewport(0, 0, viewW, viewH);
          renderer.autoClear = true;
        }
      }
    }
  }

  requestAnimationFrame(animate);
}

init();
