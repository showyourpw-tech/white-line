export class UIController {
  constructor(handlers = {}) {
    this.handlers = handlers;

    this.titleScreen = document.getElementById('title-screen');
    this.titlePreset = document.getElementById('title-preset');
    this.mapAlpineBtn = document.getElementById('map-alpine-btn');
    this.mapGlacierBtn = document.getElementById('map-glacier-btn');
    this.playBtn = document.getElementById('play-btn');
    this.titleBearBtn = document.getElementById('title-bear-btn');
    this.titleGhostBtn = document.getElementById('title-ghost-btn');
    this.titleHelpBtn = document.getElementById('title-help-btn');

    this.hud = document.getElementById('hud');
    this.hudSpeed = document.getElementById('hud-speed');
    this.hudDist = document.getElementById('hud-dist');
    this.hudGoalLabel = document.getElementById('hud-goal-label');
    this.hudGoalFill = document.getElementById('hud-goal-fill');
    this.hudPb = document.getElementById('hud-pb');
    this.hudPreset = document.getElementById('hud-preset');
    this.hudCam = document.getElementById('hud-cam');
    this.hudCamBtn = document.getElementById('hud-cam-btn');
    this.hudPauseBtn = document.getElementById('hud-pause-btn');
    this.hudMuteBtn = document.getElementById('hud-mute-btn');
    this.hudComboWrap = document.getElementById('hud-combo-wrap');
    this.hudCombo = document.getElementById('hud-combo');
    this.hudComboFill = document.getElementById('hud-combo-fill');
    this.hudCallout = document.getElementById('hud-callout');
    this.runHint = document.getElementById('run-hint');

    this.hudBearWrap = document.getElementById('hud-bear-wrap');
    this.hudBear = document.getElementById('hud-bear');
    this.rearviewFrame = document.getElementById('rearview-frame');
    this.bearDangerOverlay = document.getElementById('bear-danger-overlay');

    this.speedCanvas = document.getElementById('speedlines-canvas');
    this.speedCtx = this.speedCanvas ? this.speedCanvas.getContext('2d') : null;
    this.hudTrick = document.getElementById('hud-trick');
    this.hudScoreWrap = document.getElementById('hud-score-wrap');
    this.hudScore = document.getElementById('hud-score');
    this.hudBoostWrap = document.getElementById('hud-boost-wrap');
    this.hudBoostFill = document.getElementById('hud-boost-fill');

    this.goggleOverlay = document.getElementById('goggle-overlay');
    this.nearMissOverlay = document.getElementById('nearmiss-overlay');

    this.pauseScreen = document.getElementById('pause-screen');
    this.pauseBearBtn = document.getElementById('pause-bear-btn');
    this.pauseGhostBtn = document.getElementById('pause-ghost-btn');
    this.pauseHelpBtn = document.getElementById('pause-help-btn');
    this.resumeBtn = document.getElementById('resume-btn');
    this.pauseRestartBtn = document.getElementById('pause-restart-btn');
    this.pauseMenuBtn = document.getElementById('pause-menu-btn');

    this.controlsModal = document.getElementById('controls-modal');
    this.controlsCloseBtn = document.getElementById('controls-close-btn');
    this.controlsDoneBtn = document.getElementById('controls-done-btn');

    this.finishScreen = document.getElementById('finish-screen');
    this.finishNewPb = document.getElementById('finish-new-pb');
    this.finishMapName = document.getElementById('finish-map-name');
    this.finishScore = document.getElementById('finish-score');
    this.finishSpeed = document.getElementById('finish-speed');
    this.finishCombo = document.getElementById('finish-combo');
    this.finishTime = document.getElementById('finish-time');
    this.finishReplayBtn = document.getElementById('finish-replay-btn');
    this.finishEndlessBtn = document.getElementById('finish-endless-btn');
    this.finishMenuBtn = document.getElementById('finish-menu-btn');

    this.crashScreen = document.getElementById('crash-screen');
    this.crashReason = document.getElementById('crash-reason');
    this.crashDist = document.getElementById('crash-dist');
    this.crashScore = document.getElementById('crash-score');
    this.crashSpeed = document.getElementById('crash-speed');
    this.crashCombo = document.getElementById('crash-combo');
    this.crashNewPb = document.getElementById('crash-new-pb');
    this.crashBearBtn = document.getElementById('crash-bear-btn');
    this.retryBtn = document.getElementById('retry-btn');
    this.crashMenuBtn = document.getElementById('crash-menu-btn');

    this.mobileControls = document.getElementById('mobile-controls');
    this.touchLeft = document.getElementById('touch-left');
    this.touchRight = document.getElementById('touch-right');
    this.btnSlide = document.getElementById('btn-slide');
    this.btnTuck = document.getElementById('btn-tuck');
    this.btnJump = document.getElementById('btn-jump');
    this.btnCam = document.getElementById('btn-cam');

    this.isTouchDevice =
      window.matchMedia('(pointer: coarse)').matches ||
      'ontouchstart' in window ||
      navigator.maxTouchPoints > 0;

    this.input = {
      left: false,
      right: false,
      tuck: false,
      slide: false,
      shift: false,
      lookBack: false,
      jumpPressed: false,
      jumpHeld: false
    };

    this._keyState = new Set();
    this._touchState = { left: false, right: false, tuck: false, slide: false, jump: false };
    this._lastSpeed = -1;
    this._lastDist = -1;
    this._lastPbStr = '';
    this._lastCam = '';
    this._lastCombo = -1;
    this._lastScore = -1;
    this._lastBearDist = -1;
    this._lastGoalLabel = '';
    this._lastActiveMode = 'TITLE';
    this._modalOpen = false;
    this._runHintTimer = null;
    this._runHintDismissArmed = false;
    this._speedLinesPhase = 0;
    this._speedW = Math.max(1, window.innerWidth);
    this._speedH = Math.max(1, window.innerHeight);

    // Precompute deterministic radial speed-line spokes
    this._speedSpokes = [];
    for (let i = 0; i < 40; i++) {
      this._speedSpokes.push({
        angle: (i / 40) * Math.PI * 2 + (Math.sin(i * 12.7) * 0.045),
        inner: 0.42 + (Math.abs(Math.sin(i * 4.3)) * 0.14),
        len: 0.22 + (Math.abs(Math.cos(i * 7.1)) * 0.24),
        alpha: 0.28 + (Math.abs(Math.sin(i * 9.3)) * 0.55),
        width: 1.0 + (Math.abs(Math.sin(i * 3.7)) * 1.6),
        speed: 1.4 + (Math.abs(Math.cos(i * 5.9)) * 1.9),
        phase: (i * 0.37) % 1
      });
    }

    this._bindEvents();
  }

  _bindEvents() {
    const unlockAudio = () => this.handlers.onUnlockAudio?.();

    this.playBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      unlockAudio();
      this.closeControlsModal();
      this.handlers.onPlay?.();
    });

    [this.mapAlpineBtn, this.mapGlacierBtn].forEach((btn) => {
      if (!btn) return;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        unlockAudio();
        this.handlers.onSelectMap?.(btn.dataset.map);
      });
    });

    if (this.finishReplayBtn) {
      this.finishReplayBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        unlockAudio();
        this.handlers.onRestart?.();
      });
    }

    if (this.finishEndlessBtn) {
      this.finishEndlessBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        unlockAudio();
        this.handlers.onContinueEndless?.();
      });
    }

    if (this.titlePreset) {
      this.titlePreset.addEventListener('click', (e) => {
        e.stopPropagation();
        unlockAudio();
        this.handlers.onCyclePreset?.();
      });
    }

    if (this.titleHelpBtn) {
      this.titleHelpBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        unlockAudio();
        this.openControlsModal();
      });
    }

    if (this.pauseHelpBtn) {
      this.pauseHelpBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        unlockAudio();
        this.openControlsModal();
      });
    }

    [this.controlsCloseBtn, this.controlsDoneBtn].forEach((btn) => {
      if (!btn) return;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        unlockAudio();
        this.closeControlsModal();
      });
    });

    if (this.controlsModal) {
      this.controlsModal.addEventListener('click', (e) => {
        if (e.target === this.controlsModal) {
          this.closeControlsModal();
        }
      });
    }

    this.retryBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      unlockAudio();
      this.handlers.onRestart?.();
    });

    this.crashScreen.addEventListener('pointerdown', (e) => {
      if (this._lastActiveMode === 'CRASHED' && !e.target.closest('button')) {
        unlockAudio();
        this.handlers.onRestart?.();
      }
    });

    [this.pauseMenuBtn, this.finishMenuBtn, this.crashMenuBtn].forEach((btn) => {
      if (!btn) return;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        unlockAudio();
        this.closeControlsModal();
        this.handlers.onMainMenu?.();
      });
    });

    this.hudCamBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      unlockAudio();
      this.handlers.onCycleCamera?.();
    });

    this.hudPauseBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      unlockAudio();
      this.handlers.onTogglePause?.();
    });

    this.hudMuteBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      unlockAudio();
      this.handlers.onToggleMute?.();
    });

    this.resumeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      unlockAudio();
      this.closeControlsModal();
      this.handlers.onResume?.();
    });

    this.pauseRestartBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      unlockAudio();
      this.closeControlsModal();
      this.handlers.onRestart?.();
    });

    // Bear Chase toggle buttons across Title, Pause, and Crash screens
    [this.titleBearBtn, this.pauseBearBtn, this.crashBearBtn].forEach((btn) => {
      if (!btn) return;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        unlockAudio();
        this.handlers.onToggleBearChase?.();
      });
    });

    // Ghost Replay toggle buttons across Title and Pause screens
    [this.titleGhostBtn, this.pauseGhostBtn].forEach((btn) => {
      if (!btn) return;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        unlockAudio();
        this.handlers.onToggleGhost?.();
      });
    });

    // Keyboard controls
    window.addEventListener('keydown', (e) => {
      unlockAudio();
      const code = e.code;
      if (
        code === 'Space' ||
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight'
      ) {
        e.preventDefault();
      }

      if (e.repeat) return;

      // Close controls modal first on Escape without leaving pause
      if (this._modalOpen) {
        if (code === 'Escape' || (e.key || '').toLowerCase() === 'escape') {
          e.preventDefault();
          e.stopPropagation();
          this.closeControlsModal();
        }
        return;
      }

      if (code === 'Escape' && performance.now() - (this._modalClosedAt || 0) < 180) {
        return;
      }

      this._keyState.add(code);

      if (this._lastActiveMode === 'TITLE') {
        if (code === 'Enter' || code === 'Space') {
          this.handlers.onPlay?.();
        }
        return;
      }

      const keyLower = (e.key || '').toLowerCase();
      if (code === 'Escape' || code === 'KeyP' || keyLower === 'p') {
        if (this._lastActiveMode === 'PLAYING' || this._lastActiveMode === 'PAUSED') {
          this.handlers.onTogglePause?.();
        } else if (
          code === 'Escape' &&
          (this._lastActiveMode === 'CRASHED' || this._lastActiveMode === 'FINISHED')
        ) {
          this.closeControlsModal();
          this.handlers.onMainMenu?.();
        }
        return;
      }

      if (code === 'KeyM' || keyLower === 'm') {
        if (this._lastActiveMode === 'PLAYING') {
          this.handlers.onToggleMute?.();
        } else if (
          this._lastActiveMode === 'PAUSED' ||
          this._lastActiveMode === 'CRASHED' ||
          this._lastActiveMode === 'FINISHED'
        ) {
          this.closeControlsModal();
          this.handlers.onMainMenu?.();
        }
        return;
      }

      if (code === 'KeyC') {
        this.handlers.onCycleCamera?.();
      } else if (code === 'KeyR') {
        this.handlers.onRestart?.();
      } else if (code === 'Space') {
        if (this._lastActiveMode === 'CRASHED' || this._lastActiveMode === 'FINISHED') {
          this.handlers.onRestart?.();
        } else if (this._lastActiveMode === 'PAUSED') {
          this.handlers.onResume?.();
        } else {
          this.input.jumpPressed = true;
        }
      }
      this._syncInput(e);

      // Dismiss in-run hint smoothly 1.2s after player's first movement/jump
      if (
        this._runHintDismissArmed &&
        (code === 'KeyA' ||
          code === 'KeyD' ||
          code === 'KeyW' ||
          code === 'KeyS' ||
          code === 'ArrowLeft' ||
          code === 'ArrowRight' ||
          code === 'ArrowUp' ||
          code === 'ArrowDown' ||
          code === 'Space')
      ) {
        this._scheduleRunHintHide(1200);
      }
    });

    window.addEventListener('keyup', (e) => {
      this._keyState.delete(e.code);
      this._syncInput(e);
    });

    window.addEventListener('blur', () => {
      this._keyState.clear();
      this._touchState.left = false;
      this._touchState.right = false;
      this._touchState.tuck = false;
      this._touchState.slide = false;
      this._touchState.jump = false;
      this._syncInput();
    });

    // Mobile multi-touch controls
    const bindHold = (el, key) => {
      const start = (e) => {
        e.preventDefault();
        unlockAudio();
        this._touchState[key] = true;
        el.classList.add('pressed');
        if (key === 'jump') this.input.jumpPressed = true;
        this._syncInput();
      };
      const end = (e) => {
        e.preventDefault();
        this._touchState[key] = false;
        el.classList.remove('pressed');
        this._syncInput();
      };
      el.addEventListener('pointerdown', start);
      el.addEventListener('pointerup', end);
      el.addEventListener('pointercancel', end);
      el.addEventListener('pointerleave', end);
    };

    bindHold(this.touchLeft, 'left');
    bindHold(this.touchRight, 'right');
    bindHold(this.btnTuck, 'tuck');
    bindHold(this.btnSlide, 'slide');
    bindHold(this.btnJump, 'jump');

    this.btnCam.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      unlockAudio();
      this.handlers.onCycleCamera?.();
    });
  }

  _syncInput(e = null) {
    const k = this._keyState;
    const t = this._touchState;
    this.input.left = k.has('KeyA') || k.has('ArrowLeft') || t.left;
    this.input.right = k.has('KeyD') || k.has('ArrowRight') || t.right;
    this.input.tuck = k.has('KeyW') || k.has('ArrowUp') || t.tuck;
    this.input.slide = k.has('KeyS') || k.has('ArrowDown') || t.slide;
    this.input.shift = k.has('ShiftLeft') || k.has('ShiftRight') || Boolean(e?.shiftKey);
    this.input.lookBack = k.has('KeyB');
    this.input.jumpHeld = k.has('Space') || t.jump;
  }

  consumeFrameInput() {
    const snap = {
      left: this.input.left,
      right: this.input.right,
      tuck: this.input.tuck,
      slide: this.input.slide,
      shift: this.input.shift,
      lookBack: this.input.lookBack,
      jumpPressed: this.input.jumpPressed,
      jumpHeld: this.input.jumpHeld
    };
    this.input.jumpPressed = false;
    return snap;
  }

  resizeSpeedLines(w, h) {
    this._speedW = Math.max(1, w);
    this._speedH = Math.max(1, h);
    if (!this.speedCanvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.speedCanvas.width = Math.round(this._speedW * dpr);
    this.speedCanvas.height = Math.round(this._speedH * dpr);
    if (this.speedCtx) {
      this.speedCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }

  getRearviewRect() {
    if (!this.rearviewFrame) return null;
    const r = this.rearviewFrame.getBoundingClientRect();
    if (r.width < 10 || r.height < 10) return null;
    return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
  }

  showTrickBanner(text, variant = 'air', durationMs = 1100) {
    if (!this.hudTrick) return;
    this.hudTrick.textContent = text;
    this.hudTrick.classList.remove('stomp', 'wobble');
    if (variant === 'stomp') this.hudTrick.classList.add('stomp');
    else if (variant === 'wobble') this.hudTrick.classList.add('wobble');
    this.hudTrick.classList.add('active');
    clearTimeout(this._trickHideTimer);
    if (variant !== 'air') {
      this._trickHideTimer = setTimeout(() => {
        if (this.hudTrick) {
          this.hudTrick.classList.remove('active', 'stomp', 'wobble');
        }
      }, durationMs);
    }
  }

  openControlsModal() {
    if (!this.controlsModal) return;
    this._modalOpen = true;
    this.controlsModal.classList.add('visible');
    this.controlsModal.setAttribute('aria-hidden', 'false');
  }

  closeControlsModal() {
    if (!this.controlsModal) return;
    if (this._modalOpen) this._modalClosedAt = performance.now();
    this._modalOpen = false;
    this.controlsModal.classList.remove('visible');
    this.controlsModal.setAttribute('aria-hidden', 'true');
  }

  showRunHint() {
    if (!this.runHint || this.isTouchDevice) return;
    clearTimeout(this._runHintTimer);
    this.runHint.classList.add('visible');
    this._runHintDismissArmed = true;
    this._runHintTimer = setTimeout(() => {
      if (this.runHint) this.runHint.classList.remove('visible');
      this._runHintDismissArmed = false;
    }, 4800);
  }

  _scheduleRunHintHide(delayMs = 1200) {
    if (!this.runHint || !this._runHintDismissArmed) return;
    this._runHintDismissArmed = false;
    clearTimeout(this._runHintTimer);
    this._runHintTimer = setTimeout(() => {
      if (this.runHint) this.runHint.classList.remove('visible');
    }, delayMs);
  }

  setAppMode(mode) {
    this._lastActiveMode = mode;
    this.titleScreen.classList.toggle('hidden', mode !== 'TITLE');
    this.hud.classList.toggle('visible', mode === 'PLAYING');
    this.pauseScreen.classList.toggle('visible', mode === 'PAUSED');
    this.crashScreen.classList.toggle('visible', mode === 'CRASHED');
    if (this.finishScreen) {
      this.finishScreen.classList.toggle('visible', mode === 'FINISHED');
    }
    if (this.isTouchDevice) {
      this.mobileControls.classList.toggle('visible', mode === 'PLAYING');
    } else {
      this.mobileControls.classList.remove('visible');
    }
    if (mode !== 'PLAYING') {
      clearTimeout(this._runHintTimer);
      this._runHintDismissArmed = false;
      if (this.runHint) this.runHint.classList.remove('visible');
      this.goggleOverlay.classList.remove('active');
      if (this.rearviewFrame) {
        this.rearviewFrame.classList.remove('visible', 'danger');
      }
      if (this.hudTrick) {
        clearTimeout(this._trickHideTimer);
        this.hudTrick.classList.remove('active', 'stomp', 'wobble');
      }
      if (this.speedCtx) {
        this.speedCtx.clearRect(0, 0, this._speedW, this._speedH);
      }
      if (this.bearDangerOverlay) {
        this.bearDangerOverlay.style.setProperty('--bear-danger', '0');
        this.bearDangerOverlay.style.opacity = '0';
        this.bearDangerOverlay.classList.remove('active');
      }
    }
  }

  setSelectedMap(mapId) {
    const isGlacier = mapId === 'GLACIER_RIVER';
    if (this.mapAlpineBtn) {
      this.mapAlpineBtn.classList.toggle('active', !isGlacier);
      this.mapAlpineBtn.setAttribute('aria-checked', !isGlacier ? 'true' : 'false');
    }
    if (this.mapGlacierBtn) {
      this.mapGlacierBtn.classList.toggle('active', isGlacier);
      this.mapGlacierBtn.setAttribute('aria-checked', isGlacier ? 'true' : 'false');
    }
  }

  setPresetName(name) {
    if (this.titlePreset) this.titlePreset.textContent = name;
    if (this.hudPreset) this.hudPreset.textContent = name;
  }

  setBearChaseEnabled(enabled) {
    const label = enabled ? 'BEAR CHASE: ON' : 'BEAR CHASE: OFF';
    [this.titleBearBtn, this.pauseBearBtn, this.crashBearBtn].forEach((btn) => {
      if (!btn) return;
      btn.textContent = label;
      btn.classList.toggle('active', Boolean(enabled));
      btn.setAttribute('aria-pressed', enabled ? 'true' : 'false');
    });
    if (this.hudBearWrap) {
      this.hudBearWrap.classList.toggle('enabled', Boolean(enabled));
    }
  }

  setGhostEnabled(enabled) {
    const label = enabled ? 'GHOST: ON' : 'GHOST: OFF';
    [this.titleGhostBtn, this.pauseGhostBtn].forEach((btn) => {
      if (!btn) return;
      btn.textContent = label;
      btn.classList.toggle('active', Boolean(enabled));
      btn.setAttribute('aria-pressed', enabled ? 'true' : 'false');
    });
  }

  setMuted(muted) {
    this.hudMuteBtn.classList.toggle('muted', muted);
  }

  triggerNearMissPulse(combo, pts = 0) {
    this.nearMissOverlay.classList.remove('pulse');
    void this.nearMissOverlay.offsetWidth;
    this.nearMissOverlay.classList.add('pulse');
    this.showCallout(pts > 0 ? `NEAR MISS  x${combo}  +${pts}` : `NEAR MISS  x${combo}`);
  }

  showCallout(text) {
    this.hudCallout.textContent = text;
    this.hudCallout.classList.remove('show');
    void this.hudCallout.offsetWidth;
    this.hudCallout.classList.add('show');
  }

  showFinish({ mapName = 'ALPINE PEAK', score = 0, topSpeed = 0, maxCombo = 1, newPb = false, runTime = 0 } = {}) {
    if (this.finishMapName) this.finishMapName.textContent = mapName;
    if (this.finishScore) this.finishScore.textContent = Math.round(score || 0);
    if (this.finishSpeed) this.finishSpeed.textContent = Math.round(topSpeed || 0);
    if (this.finishCombo) this.finishCombo.textContent = `x${maxCombo}`;
    if (this.finishTime) this.finishTime.textContent = `${(runTime || 0).toFixed(1)}S`;
    if (this.finishNewPb) this.finishNewPb.classList.toggle('show', Boolean(newPb));
    this.setAppMode('FINISHED');
  }

  showCrash(dist, topSpeed, maxCombo, newPb, reason = 'WIPEOUT', score = 0) {
    this.crashDist.textContent = Math.round(dist);
    if (this.crashScore) this.crashScore.textContent = Math.round(score || 0);
    this.crashSpeed.textContent = Math.round(topSpeed);
    this.crashCombo.textContent = `x${maxCombo}`;
    this.crashNewPb.classList.toggle('show', Boolean(newPb));
    if (this.crashReason) {
      const isBear = reason === 'CAUGHT BY BEAR';
      this.crashReason.textContent = isBear ? 'CAUGHT BY BEAR' : '';
      this.crashReason.classList.toggle('show', isBear);
    }
    this.setAppMode('CRASHED');
  }

  _renderSpeedLines(intensity) {
    const ctx = this.speedCtx;
    if (!ctx) return;
    const w = this._speedW;
    const h = this._speedH;
    ctx.clearRect(0, 0, w, h);
    if (intensity <= 0.02) return;

    this._speedLinesPhase += 0.035 + intensity * 0.055;
    const cx = w * 0.5;
    const cy = h * 0.5;
    const maxR = Math.hypot(cx, cy);

    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < this._speedSpokes.length; i++) {
      const s = this._speedSpokes[i];
      const slide = (this._speedLinesPhase * s.speed + s.phase) % 1;
      const r0 = maxR * (s.inner + slide * 0.14);
      const r1 = maxR * Math.min(1.06, s.inner + s.len + slide * 0.18);
      const dx = Math.cos(s.angle);
      const dy = Math.sin(s.angle);
      const alpha = s.alpha * intensity * (0.45 + 0.55 * Math.sin(slide * Math.PI));
      ctx.strokeStyle = i % 5 === 0
        ? `rgba(255, 224, 152, ${(alpha * 0.85).toFixed(3)})`
        : `rgba(240, 248, 255, ${alpha.toFixed(3)})`;
      ctx.lineWidth = s.width * (0.7 + intensity * 0.6);
      ctx.beginPath();
      ctx.moveTo(cx + dx * r0, cy + dy * r0);
      ctx.lineTo(cx + dx * r1, cy + dy * r1);
      ctx.stroke();
    }
    ctx.restore();
  }

  updateHUD(state, cameraMode, bearState = null, isLookingBack = false) {
    const isPlaying = this._lastActiveMode === 'PLAYING';
    this.goggleOverlay.classList.toggle('active', isPlaying && cameraMode === 'FPV' && !isLookingBack);

    const speedInt = Math.round(state.speedKmh);
    if (speedInt !== this._lastSpeed) {
      this._lastSpeed = speedInt;
      this.hudSpeed.textContent = speedInt;
    }

    const distInt = Math.round(state.distance);
    if (distInt !== this._lastDist) {
      this._lastDist = distInt;
      this.hudDist.textContent = distInt;
    }

    if (this.hudGoalFill && this.hudGoalLabel) {
      const goalLabel = state.endlessMode ? 'ENDLESS' : '2,000M GOAL';
      if (goalLabel !== this._lastGoalLabel) {
        this._lastGoalLabel = goalLabel;
        this.hudGoalLabel.textContent = goalLabel;
      }
      const prog = state.endlessMode ? 1.0 : Math.max(0, Math.min(1, state.distance / 2000));
      this.hudGoalFill.style.transform = `scaleX(${prog.toFixed(3)})`;
    }

    const pbStr = `${Math.round(state.pb.bestDistance)}M \u00B7 ${Math.round(state.pb.bestSpeed)}KM/H`;
    if (pbStr !== this._lastPbStr) {
      this._lastPbStr = pbStr;
      this.hudPb.textContent = pbStr;
    }

    const scoreInt = Math.round(state.score ?? state.trickScore ?? 0);
    if (this.hudScore && scoreInt !== this._lastScore) {
      this._lastScore = scoreInt;
      this.hudScore.textContent = scoreInt;
    }

    if (cameraMode !== this._lastCam) {
      this._lastCam = cameraMode;
      this.hudCam.textContent = cameraMode;
    }

    const showCombo = state.combo > 1 && state.comboTimer > 0;
    this.hudComboWrap.classList.toggle('active', showCombo);
    if (state.combo !== this._lastCombo) {
      this._lastCombo = state.combo;
      this.hudCombo.textContent = `x${state.combo}`;
    }
    if (showCombo) {
      const pct = Math.max(0, Math.min(1, state.comboTimer / 4.6));
      this.hudComboFill.style.transform = `scaleX(${pct.toFixed(3)})`;
    }

    // Boost gauge bar
    const boostGauge = Math.max(0, Math.min(1, state.boostGauge || 0));
    const boostInt = Math.max(0, Math.min(1, state.boostIntensity || 0));
    if (this.hudBoostFill) {
      this.hudBoostFill.style.transform = `scaleX(${boostGauge.toFixed(3)})`;
    }
    if (this.hudBoostWrap) {
      this.hudBoostWrap.classList.toggle('active', boostInt > 0.05);
    }

    // Radial edge speed lines during boost or ultra-high speed (> 122 km/h)
    const speedLineAmt = isPlaying && !state.crashed
      ? Math.max(boostInt, Math.max(0, Math.min(0.65, (state.speedKmh - 122) / 55)))
      : 0;
    this._renderSpeedLines(speedLineAmt);

    // Bear distance capsule, rearview mirror bezel & pulsing crimson danger vignette (< 15m)
    if (this.hudBearWrap && bearState) {
      const showBear = isPlaying && bearState.enabled;
      this.hudBearWrap.classList.toggle('enabled', showBear);
      const dangerOn = showBear && bearState.gap <= 15.0;
      if (this.rearviewFrame) {
        this.rearviewFrame.classList.toggle('visible', showBear && !isLookingBack);
        this.rearviewFrame.classList.toggle('danger', dangerOn);
      }
      if (showBear) {
        const bDist = Math.max(0, Math.round(bearState.gap));
        if (bDist !== this._lastBearDist) {
          this._lastBearDist = bDist;
          this.hudBear.textContent = bDist;
        }
        this.hudBearWrap.classList.toggle('danger', dangerOn);
        if (this.bearDangerOverlay) {
          const dVal = Math.max(0, Math.min(1, bearState.danger));
          this.bearDangerOverlay.style.setProperty('--bear-danger', dVal.toFixed(2));
          this.bearDangerOverlay.style.opacity = dVal.toFixed(2);
          this.bearDangerOverlay.classList.toggle('active', dangerOn);
        }
      } else if (this.bearDangerOverlay) {
        this.bearDangerOverlay.style.setProperty('--bear-danger', '0');
        this.bearDangerOverlay.style.opacity = '0';
        this.bearDangerOverlay.classList.remove('active');
      }
    }
  }
}
