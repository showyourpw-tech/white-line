import * as THREE from 'three';
import {
  ENV_PRESETS,
  pickRandomPreset,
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

const FIXED_DT = 1 / 60;
const SHADOW_MAP_SIZE = 2048;
const SHADOW_SPAN = 42;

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
  renderer.toneMappingExposure = 0.96;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  // Scene & exponential atmospheric fog (dynamically tinted by active preset)
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(ENV_PRESETS[0].fogColor);
  scene.fog = new THREE.FogExp2(ENV_PRESETS[0].fogColor, ENV_PRESETS[0].fogDensity);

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

  // Lighting rig updated live by active environment preset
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

  let currentPreset = pickRandomPreset();
  const activeSunDir = new THREE.Vector3(...currentPreset.sunDir).normalize();
  let appMode = 'TITLE'; // 'TITLE' | 'PLAYING' | 'PAUSED' | 'CRASHED'

  const bear = new BearChaser(scene, terrain, {
    onCaught: () => {
      audio.playBearRoar();
      physics.triggerBearCatch();
    }
  });

  const ui = new UIController({
    onUnlockAudio: () => audio.unlock(),
    onPlay: () => startRun(),
    onRestart: () => restartRun(),
    onCyclePreset: () => {
      const idx = ENV_PRESETS.findIndex((p) => p.id === currentPreset.id);
      const next = ENV_PRESETS[(idx + 1) % ENV_PRESETS.length];
      applyEnvironmentPreset(next);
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
    onLanding: (impact, _airTime, airPts = 0) => {
      audio.playLanding(impact);
      skier.triggerLandingCompression(impact);
      camCtrl.triggerLandingBounce(impact);
      effects.emitLandingBurst(physics.x, physics.y, physics.z, impact);
      bear.onSkierLanding(impact);
      if (airPts > 0) {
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
        effects.emitBoostBurst(physics.x, physics.y, physics.z, physics.heading);
        camCtrl.triggerFovPunch(6.5);
        ui.showTrickBanner(`STOMP!  +${pts}`, 'stomp');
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
    onCheckpoint: (distMeters, gatePts = 250) => {
      audio.playCheckpoint();
      ui.showCallout(`${distMeters}M GATE  +${gatePts}`);
    },
    onCrash: (dist, topSpeed, maxCombo, newPb, reason = 'WIPEOUT', score = 0) => {
      audio.playCrash();
      effects.emitCrashBurst(physics.x, physics.y, physics.z);
      camCtrl.setMode('CHASE');
      skier.setViewMode('CHASE');
      appMode = 'CRASHED';
      ui.showCrash(dist, topSpeed, maxCombo, newPb, reason, score);
    }
  });

  function applyEnvironmentPreset(preset) {
    currentPreset = preset;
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

    terrain.applyPreset(preset);
    physics.applyPreset(preset);
    effects.applyPreset(preset);
    ui.setPresetName(preset.name);
  }

  // Apply initial random preset on boot
  applyEnvironmentPreset(currentPreset);
  ui.setBearChaseEnabled(bear.enabled);
  ui.setAppMode('TITLE');
  camCtrl.setTitleMode(true);

  function startRun() {
    // Keep the exact preset shown on the title screen when pressing PLAY!
    applyEnvironmentPreset(currentPreset);
    appMode = 'PLAYING';
    physics.reset();
    physics.logDownhillCheck();
    effects.reset();
    bear.reset(physics);
    camCtrl.setMode('CHASE');
    camCtrl.setTitleMode(false);
    camCtrl.snapToSkier(physics);
    ui.setAppMode('PLAYING');
    ui.showCallout(currentPreset.name);
    ui.showRunHint();
    ui.updateHUD(physics, camCtrl.modeLabel, bear, false);
  }

  function restartRun() {
    // 0.1s instant restart with a fresh random environment preset!
    const nextPreset = pickRandomPreset(currentPreset.id);
    applyEnvironmentPreset(nextPreset);
    appMode = 'PLAYING';
    physics.reset();
    physics.logDownhillCheck();
    effects.reset();
    bear.reset(physics);
    camCtrl.setMode('CHASE');
    camCtrl.setTitleMode(false);
    camCtrl.snapToSkier(physics);
    ui.setAppMode('PLAYING');
    ui.showCallout(nextPreset.name);
    ui.showRunHint();
    ui.updateHUD(physics, camCtrl.modeLabel, bear, false);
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

  // Window resize + ResizeObserver handling
  window.addEventListener('resize', syncViewport);
  const appEl = document.getElementById('app');
  if (appEl && typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(syncViewport).observe(appEl);
  }

  // Read-only diagnostics for automated verification
  let fpsSmooth = 60;
  let elapsed = 0;
  let accumulator = 0;
  let lastTime = performance.now();

  Object.defineProperty(window, '__WHITELINE__', {
    configurable: true,
    get() {
      return {
        state: appMode,
        preset: currentPreset.name,
        bearEnabled: bear.enabled,
        bearDistance: Math.round(bear.gap * 10) / 10,
        bearDanger: Number(bear.danger.toFixed(2)),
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

      terrain.update(physics.x, physics.z, false, elapsed);
      skier.update(physics, scaledDt);
      bear.update(physics, effects, scaledDt, false, currentPreset);
      camCtrl.update(physics, rawDt, bear.danger, frameInput.lookBack, bear);
      effects.update(physics, camera, scaledDt, false);
      updateShadowLight(physics.x, physics.y, physics.z - 12);
      audio.update(physics, false, bear.danger);
      ui.updateHUD(physics, camCtrl.modeLabel, bear, camCtrl.isLookingBack);
    }

    // 1. Primary full-viewport pass (dither-fade obstructing pine canopies in DRONE / B look-back)
    if (appMode === 'PLAYING' && (camCtrl.mode === 'DRONE' || camCtrl.isLookingBack)) {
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
