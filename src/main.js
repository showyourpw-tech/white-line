import * as THREE from 'three';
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

const FIXED_DT = 1 / 60;
const SHADOW_MAP_SIZE = 2048;
const SHADOW_SPAN = 42;

function getInitialPresetForStage(stageId) {
  if (stageId === 'GLACIER_RIVER') return GLACIER_RIVER_PRESET;
  if (stageId === 'TWILIGHT_SUMMIT') return TWILIGHT_BIOMES[0];
  return ALPINE_BIOMES[0];
}

function init() {
  const canvas = document.getElementById('game-canvas');

  // Renderer: balanced ACES filmic golden hour
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance'
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.98;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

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

  // Rearview PiP mirror camera (rendered via setScissorTest on the SAME WebGLRenderer!)
  const rearCamera = new THREE.PerspectiveCamera(40, 2.6, 0.2, 2200);

  let viewW = Math.max(1, window.innerWidth);
  let viewH = Math.max(1, window.innerHeight);

  // Sky Dome (follows camera position so horizon is infinite)
  const skyDome = createSkyDome();
  scene.add(skyDome);

  // Lighting rig updated live by active environment/biome preset
  const hemiLight = new THREE.HemisphereLight('#7CB4EC', '#B8CDE0', 1.18);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight('#F5A45B', 2.55);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(SHADOW_MAP_SIZE, SHADOW_MAP_SIZE);
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 260;
  sunLight.shadow.camera.left = -SHADOW_SPAN;
  sunLight.shadow.camera.right = SHADOW_SPAN;
  sunLight.shadow.camera.top = SHADOW_SPAN;
  sunLight.shadow.camera.bottom = -SHADOW_SPAN;
  sunLight.shadow.bias = -0.00035;
  sunLight.shadow.normalBias = 0.025;
  sunLight.shadow.radius = 2;
  scene.add(sunLight);
  scene.add(sunLight.target);

  const fillLight = new THREE.DirectionalLight('#7CB4EC', 0.35);
  scene.add(fillLight);

  // Core game modules
  const terrain = new TerrainSystem(scene);
  const skier = new SkierModel(scene, terrain);
  skier.attachFpvRigToCamera(camera);

  const audio = new AudioEngine();
  const effects = new EffectsSystem(scene, terrain);
  const camCtrl = new CameraController(camera, terrain, skier);

  const tour = new TourManager();
  let selectedStageId = tour.state.selectedStageId;
  let currentPreset = getInitialPresetForStage(selectedStageId);
  let targetPreset = currentPreset;
  const activeSunDir = new THREE.Vector3(...currentPreset.sunDir).normalize();
  const _targetSunDir = new THREE.Vector3();
  const _tmpCol = new THREE.Color();
  let appMode = 'TITLE'; // 'TITLE' | 'PLAYING' | 'PAUSED' | 'CRASHED' | 'FINISHED'

  const bear = new BearChaser(scene, terrain, {
    onCaught: () => {
      audio.playBearRoar();
      physics.triggerBearCatch();
    }
  });
  const ghost = new GhostSystem(scene, terrain);

  const ui = new UIController({
    onUnlockAudio: () => audio.unlock(),
    onPlay: () => {
      if (selectedStageId === 'SUNRISE_RIDGE') tour.resetSession();
      startStageRun(selectedStageId);
    },
    onRestart: () => startStageRun(selectedStageId),
    onRetryStage: () => startStageRun(selectedStageId),
    onNextStage: () => {
      const nextId = tour.getNextStageId(selectedStageId);
      if (nextId) {
        tour.selectStage(nextId);
        startStageRun(nextId);
      } else {
        tour.resetSession();
        startStageRun('SUNRISE_RIDGE');
      }
    },
    onPlayAgainTour: () => {
      tour.resetSession();
      tour.selectStage('SUNRISE_RIDGE');
      startStageRun('SUNRISE_RIDGE');
    },
    onMainMenu: () => returnToTitle(),
    onContinueEndless: () => {
      physics.continueEndless();
      appMode = 'PLAYING';
      ui.setAppMode('PLAYING');
      ui.showCallout('ENDLESS MODE');
      ui.updateHUD(physics, camCtrl.modeLabel, bear, false);
    },
    onSelectStage: (stageId) => {
      if (!tour.isUnlocked(stageId)) {
        ui.pulseLockedStage(stageId);
        ui.showCallout('CLEAR PREVIOUS STAGE');
        return;
      }
      applyStageSelection(stageId);
    },
    onToggleAllUnlock: () => {
      const next = tour.setAllUnlock(!tour.state.allUnlock);
      selectedStageId = tour.state.selectedStageId;
      ui.setAllUnlock(next);
      ui.updateStageCards(tour.state, selectedStageId);
      ui.showCallout(next ? 'ALL STAGES UNLOCKED' : 'PROGRESSION LOCK ON');
    },
    onCyclePreset: () => {
      if (selectedStageId === 'GLACIER_RIVER') {
        if (tour.isUnlocked('TWILIGHT_SUMMIT')) applyStageSelection('TWILIGHT_SUMMIT');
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
        ui.setAppMode('PAUSED');
      } else if (appMode === 'PAUSED') {
        appMode = 'PLAYING';
        ui.setAppMode('PLAYING');
      }
    },
    onResume: () => {
      if (appMode === 'PAUSED') {
        appMode = 'PLAYING';
        ui.setAppMode('PLAYING');
      }
    },
    onToggleBearChase: () => {
      const next = bear.setEnabled(!bear.enabled);
      ui.setBearChaseEnabled(next);
      ui.showCallout(next ? 'BEAR CHASE ON' : 'BEAR CHASE OFF');
    },
    onToggleGhost: () => {
      const next = ghost.setEnabled(!ghost.enabled);
      ui.setGhostEnabled(next);
      ui.showCallout(next ? 'GHOST ON' : 'GHOST OFF');
    },
    onCycleCamera: () => {
      const m = camCtrl.cycleMode();
      ui.showCallout(m);
    },
    onToggleMute: () => {
      const muted = audio.toggleMute();
      ui.setMuted(muted);
      ui.showCallout(muted ? 'SOUND OFF' : 'SOUND ON');
    }
  });

  function syncViewport() {
    viewW = Math.max(1, window.innerWidth);
    viewH = Math.max(1, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(viewW, viewH, true);
    camera.aspect = viewW / viewH;
    camera.updateProjectionMatrix();
    ui.resizeSpeedLines(viewW, viewH);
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
        ui.showCallout('CLEAN LANDING');
      } else if (airPts > 0) {
        ui.showTrickBanner(`AIR  +${airPts}`, 'air', 750);
      }
    },
    onJump: () => {},
    onTrickStart: (name, pts) => {
      ui.showTrickBanner(`${name}  +${pts}`, 'air');
    },
    onTrickLand: (outcome, name, pts) => {
      if (outcome === 'STOMP') {
        audio.playTrickStomp();
        effects.emitBoostBurst(physics.x, physics.y, physics.z, physics.heading, physics.surface === 'ice');
        camCtrl.triggerFovPunch(6.5);
        ui.showTrickBanner(`STOMP!  +${pts}`, 'stomp');
        ui.showCallout('CLEAN LANDING');
      } else {
        audio.playTrickWobble();
        ui.showTrickBanner('SKETCHY', 'wobble');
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
      physics.applyPreset(biome);
      effects.applyPreset(biome);
      ui.setPresetName(biome.name);
      ui.showCallout(biome.name);
    },
    onFinish: (summary) => {
      ghost.saveIfBest({
        mapId: selectedStageId,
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
      ui.showCallout(`GATE!  x${combo}  +${gatePts}`);
    },
    onCrash: (dist, topSpeed, maxCombo, newPb, reason = 'WIPEOUT', score = 0) => {
      ghost.saveIfBest({
        mapId: selectedStageId,
        distance: dist,
        finished: false,
        runTime: physics.runTime
      });
      tour.recordAttempt(selectedStageId, { distance: dist, topSpeed, score, maxCombo });
      ui.updateStageCards(tour.state, selectedStageId);
      audio.playCrash();
      effects.emitCrashBurst(physics.x, physics.y, physics.z, physics.surface === 'ice');
      camCtrl.setMode('CHASE');
      skier.setViewMode('CHASE');
      appMode = 'CRASHED';
      ui.showCrash(dist, topSpeed, maxCombo, newPb, reason, score);
    }
  });

  function applyEnvironmentPreset(preset, snapTerrain = true) {
    currentPreset = preset;
    targetPreset = preset;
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
    terrain.setMap(selectedStageId);
    physics.setMap(selectedStageId);
    skier.setEquipmentMode(meta.equipment);
    ghost.loadMap(selectedStageId);
    ghost.setEquipmentMode(meta.equipment);
    const initialPreset = getInitialPresetForStage(selectedStageId);
    applyEnvironmentPreset(initialPreset, true);
    ui.updateStageCards(tour.state, selectedStageId);
    ui.setStageHud(meta, tour.getStageRecord(selectedStageId));
    physics.reset();
    effects.reset();
    bear.reset(physics);
    if (appMode === 'TITLE') {
      camCtrl.setTitleMode(true);
    }
  }

  // Apply saved stage & initial atmosphere on boot
  applyStageSelection(selectedStageId);
  ui.setAllUnlock(tour.state.allUnlock);
  ui.setBearChaseEnabled(bear.enabled);
  ui.setGhostEnabled(ghost.enabled);
  ui.setAppMode('TITLE');
  camCtrl.setTitleMode(true);

  function startStageRun(stageId = selectedStageId) {
    selectedStageId = STAGE_BY_ID[stageId] ? stageId : 'SUNRISE_RIDGE';
    tour.selectStage(selectedStageId);
    const meta = STAGE_BY_ID[selectedStageId];
    const startPreset = getInitialPresetForStage(selectedStageId);
    terrain.setMap(selectedStageId);
    physics.setMap(selectedStageId);
    skier.setEquipmentMode(meta.equipment);
    ghost.loadMap(selectedStageId);
    ghost.setEquipmentMode(meta.equipment);
    ghost.startRecording();
    applyEnvironmentPreset(startPreset, true);
    appMode = 'PLAYING';
    physics.reset();
    physics.logDownhillCheck();
    effects.reset();
    bear.reset(physics);
    camCtrl.setMode('CHASE');
    camCtrl.setTitleMode(false);
    camCtrl.snapToSkier(physics);
    ui.updateStageCards(tour.state, selectedStageId);
    ui.setStageHud(meta, tour.getStageRecord(selectedStageId));
    ui.setAppMode('PLAYING');
    ui.showStageIntro(meta);
    ui.showRunHint();
    ui.updateHUD(physics, camCtrl.modeLabel, bear, false);
  }

  function returnToTitle() {
    const meta = STAGE_BY_ID[selectedStageId];
    const startPreset = getInitialPresetForStage(selectedStageId);
    terrain.setMap(selectedStageId);
    physics.setMap(selectedStageId);
    skier.setEquipmentMode(meta.equipment);
    ghost.stopRecording();
    ghost.loadMap(selectedStageId);
    applyEnvironmentPreset(startPreset, true);
    physics.reset();
    effects.reset();
    bear.reset(physics);
    appMode = 'TITLE';
    camCtrl.setMode('CHASE');
    camCtrl.setTitleMode(true);
    ui.setAppMode('TITLE');
    ui.setAllUnlock(tour.state.allUnlock);
    ui.updateStageCards(tour.state, selectedStageId);
  }

  // Texel-snapped shadow frustum tracking skier/focus to eliminate shadow shimmering
  const worldUnitsPerTexel = (SHADOW_SPAN * 2) / SHADOW_MAP_SIZE;
  function updateShadowLight(fx, fy, fz) {
    const sx = Math.round(fx / worldUnitsPerTexel) * worldUnitsPerTexel;
    const sy = Math.round(fy / worldUnitsPerTexel) * worldUnitsPerTexel;
    const sz = Math.round(fz / worldUnitsPerTexel) * worldUnitsPerTexel;
    sunLight.target.position.set(sx, sy, sz);
    sunLight.position.set(
      sx + activeSunDir.x * 110,
      sy + activeSunDir.y * 110,
      sz + activeSunDir.z * 110
    );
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
        mapId: selectedStageId,
        stageId: selectedStageId,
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
        rearViewActive: appMode === 'PLAYING' && bear.enabled && !camCtrl.isLookingBack,
        lookingBack: Boolean(camCtrl.isLookingBack),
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

  const mainFocusVec = new THREE.Vector3();
  const rearFocusVec = new THREE.Vector3();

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

    if (appMode === 'TITLE') {
      const focusZ = camera.position.z - 55;
      const focusX = terrain.getCourseCenter(focusZ);
      terrain.update(focusX, focusZ + 35, false, elapsed);
      bear.update(physics, effects, rawDt, true, currentPreset);
      ghost.update(physics, rawDt, true);
      camCtrl.update(physics, rawDt, 0, false, bear);
      effects.update(physics, camera, rawDt, true);
      updateShadowLight(focusX, terrain.getHeight(focusX, focusZ), focusZ);
      audio.update(physics, true, 0);
    } else if (appMode === 'PAUSED') {
      audio.update(physics, false, 0);
    } else {
      physics.tickRealTime(rawDt);
      const scaledDt = rawDt * physics.timeScale;
      accumulator += scaledDt;

      const frameInput = ui.consumeFrameInput();
      let usedJump = false;

      while (accumulator >= FIXED_DT) {
        const stepInput = usedJump ? { ...frameInput, jumpPressed: false } : frameInput;
        physics.step(stepInput, FIXED_DT);
        usedJump = true;
        accumulator -= FIXED_DT;
      }

      if (selectedStageId === 'SUNRISE_RIDGE' || selectedStageId === 'TWILIGHT_SUMMIT') {
        lerpAtmosphereToward(targetPreset, rawDt);
      }

      terrain.update(physics.x, physics.z, false, elapsed);
      skier.update(physics, scaledDt);
      ghost.update(physics, scaledDt, false);
      bear.update(physics, effects, scaledDt, appMode === 'FINISHED', currentPreset);
      camCtrl.update(physics, rawDt, appMode === 'FINISHED' ? 0 : bear.danger, frameInput.lookBack, bear);
      effects.update(physics, camera, scaledDt, false);
      updateShadowLight(physics.x, physics.y, physics.z - 12);
      audio.update(physics, appMode === 'FINISHED', appMode === 'FINISHED' ? 0 : bear.danger);
      if (appMode === 'PLAYING') {
        ui.updateHUD(physics, camCtrl.modeLabel, bear, camCtrl.isLookingBack);
      }
    }

    // 1. Primary full-viewport pass (dither-fade obstructing pine canopies in DRONE / CINEMATIC / B look-back)
    if (
      appMode === 'PLAYING' &&
      (camCtrl.mode === 'DRONE' || camCtrl.mode === 'CINEMATIC' || camCtrl.isLookingBack)
    ) {
      if (camCtrl.isLookingBack && bear.enabled && !bear.caught) {
        mainFocusVec.set(bear.x, bear.y + 1.2, bear.z);
      } else {
        mainFocusVec.set(physics.x, physics.y + 1.0, physics.z);
      }
      terrain.updatePineSightline(camera.position, mainFocusVec, 1.0);
    } else if (appMode === 'PLAYING' && camCtrl.mode === 'CHASE') {
      mainFocusVec.set(physics.x, physics.y + 1.0, physics.z);
      terrain.updatePineSightline(camera.position, mainFocusVec, 0.35);
    } else {
      terrain.updatePineSightline(null, null, 0.0);
    }

    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, viewW, viewH);
    renderer.autoClear = true;
    skyDome.position.copy(camera.position);
    renderer.render(scene, camera);

    // 2. Lightweight Rearview Mirror PiP pass via scissor (zero extra WebGLRenderer!)
    if (appMode === 'PLAYING' && bear.enabled && !camCtrl.isLookingBack) {
      const rect = ui.getRearviewRect();
      if (rect) {
        const inset = 3;
        const rx = Math.max(0, Math.round(rect.left + inset));
        const rw = Math.max(10, Math.round(rect.width - inset * 2));
        const rh = Math.max(10, Math.round(rect.height - inset * 2));
        const ry = Math.max(0, Math.round(viewH - rect.bottom + inset));

        camCtrl.updateRearCamera(rearCamera, physics, bear, rw / rh);
        rearFocusVec.set(bear.x, bear.y + 1.2, bear.z);
        terrain.updatePineSightline(rearCamera.position, rearFocusVec, 1.0);

        const prevSkierVis = skier.group.visible;
        const prevFpvVis = skier.fpvRig.visible;
        const prevPowderVis = effects.powderPoints.visible;
        skier.group.visible = false;
        skier.fpvRig.visible = false;
        effects.powderPoints.visible = false;
        skyDome.position.copy(rearCamera.position);

        renderer.autoClear = false;
        renderer.setScissorTest(true);
        renderer.setScissor(rx, ry, rw, rh);
        renderer.setViewport(rx, ry, rw, rh);
        renderer.clear(true, true, true);
        renderer.render(scene, rearCamera);

        renderer.setScissorTest(false);
        renderer.setViewport(0, 0, viewW, viewH);
        renderer.autoClear = true;
        skier.group.visible = prevSkierVis;
        skier.fpvRig.visible = prevFpvVis;
        effects.powderPoints.visible = prevPowderVis;
      }
    }
  }

  requestAnimationFrame(animate);
}

init();
