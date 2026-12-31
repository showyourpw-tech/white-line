import {
  t,
  localizeBiomeName,
  localizeCameraMode,
  localizeStageMeta
} from './i18n.js';

const TUTORIAL_DONE_KEY = 'whiteline_tutorial_done_v1';

export class UIController {
  constructor(handlers = {}) {
    this.handlers = handlers;
    this.lang = 'KO';

    this.titleScreen = document.getElementById('title-screen');
    this.titlePreset = document.getElementById('title-preset');
    this.titleLangBtn = document.getElementById('title-lang-btn');
    this.pauseLangBtn = document.getElementById('pause-lang-btn');
    this.modeTourBtn = document.getElementById('mode-tour-btn');
    this.modeEndlessBtn = document.getElementById('mode-endless-btn');
    this.stageCards = [
      document.getElementById('stage-1-btn'),
      document.getElementById('stage-2-btn'),
      document.getElementById('stage-3-btn')
    ];
    this.stageMetaEls = {
      SUNRISE_RIDGE: document.getElementById('stage-1-meta'),
      GLACIER_RIVER: document.getElementById('stage-2-meta'),
      TWILIGHT_SUMMIT: document.getElementById('stage-3-meta')
    };
    this.playBtn = document.getElementById('play-btn');
    this.titleBearBtn = document.getElementById('title-bear-btn');
    this.titleGhostBtn = document.getElementById('title-ghost-btn');
    this.titleUnlockBtn = document.getElementById('title-unlock-btn');
    this.titleTutorialBtn = document.getElementById('title-tutorial-btn');
    this.titleHelpBtn = document.getElementById('title-help-btn');

    this.hud = document.getElementById('hud');
    this.hudStageBadge = document.getElementById('hud-stage-badge');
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

    this.stageIntroBanner = document.getElementById('stage-intro-banner');
    this.stageIntroKicker = document.getElementById('stage-intro-kicker');
    this.stageIntroTitle = document.getElementById('stage-intro-title');
    this.stageIntroSub = document.getElementById('stage-intro-sub');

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

    this.tutorialHud = document.getElementById('tutorial-hud');
    this.tutStepPill = document.getElementById('tut-step-pill');
    this.tutStepNum = document.getElementById('tut-step-num');
    this.tutDots = Array.from(document.querySelectorAll('#tutorial-hud .tut-dot'));
    this.tutSpeed = document.getElementById('tut-speed');
    this.tutStepTitle = document.getElementById('tut-step-title');
    this.tutCheckBadge = document.getElementById('tut-check-badge');
    this.tutStepDesc = document.getElementById('tut-step-desc');
    this.tutProgressFill = document.getElementById('tut-progress-fill');
    this.tutSkipBtn = document.getElementById('tut-skip-btn');
    this.tutCompleteCard = document.getElementById('tut-complete-card');
    this.tutGoBtn = document.getElementById('tut-go-btn');
    this.tutAutoText = document.getElementById('tut-auto-text');
    this.tutMenuBtn = document.getElementById('tut-menu-btn');

    this.finishScreen = document.getElementById('finish-screen');
    this.finishKicker = document.getElementById('finish-kicker');
    this.finishNewPb = document.getElementById('finish-new-pb');
    this.finishMapName = document.getElementById('finish-map-name');
    this.finishScore = document.getElementById('finish-score');
    this.finishSpeed = document.getElementById('finish-speed');
    this.finishCombo = document.getElementById('finish-combo');
    this.finishTime = document.getElementById('finish-time');
    this.finishTourSummary = document.getElementById('finish-tour-summary');
    this.tourTotalTime = document.getElementById('tour-total-time');
    this.tourTotalScore = document.getElementById('tour-total-score');
    this.tourPeakSpeed = document.getElementById('tour-peak-speed');
    this.tourMaxCombo = document.getElementById('tour-max-combo');
    this.finishNextBtn = document.getElementById('finish-next-btn');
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
    this._isMobileVp = this.isTouchDevice || window.innerWidth <= 720;

    this.input = {
      left: false,
      right: false,
      tuck: false,
      slide: false,
      shift: false,
      jumpPressed: false,
      jumpHeld: false
    };
    this._frameSnap = {
      left: false,
      right: false,
      tuck: false,
      slide: false,
      shift: false,
      jumpPressed: false,
      jumpHeld: false
    };

    this._keyState = new Set();
    this._touchState = { left: false, right: false, tuck: false, slide: false, jump: false };
    this._steerPointers = new Map();
    this._lastSpeed = -1;
    this._lastDist = -1;
    this._lastPbStr = '';
    this._lastCam = '';
    this._lastCombo = -1;
    this._lastScore = -1;
    this._lastBearDist = -1;
    this._lastGoalLabel = '';
    this._lastGoalProg = '';
    this._lastBoostGauge = '';
    this._lastBoostActive = false;
    this._lastComboActive = false;
    this._lastComboPct = '';
    this._lastBearShown = false;
    this._lastBearDanger = false;
    this._lastRearShown = false;
    this._lastRearDanger = false;
    this._rearRectDirty = true;
    this._rearRect = { rx: 0, ry: 0, rw: 0, rh: 0, aspect: 2.6, valid: false };
    this._lastDangerStr = '';
    this._lastGoggleActive = false;
    this._speedLinesCleared = true;
    this._lastTutStep = -1;
    this._lastTutSpeed = -1;
    this._lastTutProg = '';
    this._lastTutChecking = null;
    this._lastTutComplete = null;
    this._lastTutAutoSec = -1;
    this._lastTutCheckText = null;
    this._lastActiveMode = 'TITLE';
    this._activeStageCode = 'S1';
    this._activeStagePb = null;
    this._activeBiomeName = 'SUNRISE RIDGE';
    this._gameMode = 'TOUR';
    this._isEndlessRun = false;
    this._bearOn = true;
    this._ghostOn = true;
    this._allUnlockOn = false;
    this._finishIsFinal = false;
    this._lastFinishArgs = null;
    this._lastCrashArgs = null;
    this._modalOpen = false;
    this._tutorialComplete = false;
    this._lastTutorialArgs = null;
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

    [this.titleLangBtn, this.pauseLangBtn].forEach((btn) => {
      if (!btn) return;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        unlockAudio();
        this.handlers.onToggleLang?.();
      });
    });

    [this.modeTourBtn, this.modeEndlessBtn].forEach((btn) => {
      if (!btn) return;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        unlockAudio();
        this.handlers.onSelectGameMode?.(btn.dataset.mode);
      });
    });

    this.playBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      unlockAudio();
      this.closeControlsModal();
      this.handlers.onPlay?.();
    });

    this.stageCards.forEach((btn) => {
      if (!btn) return;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        unlockAudio();
        this.handlers.onSelectStage?.(btn.dataset.stage);
      });
    });

    if (this.titleUnlockBtn) {
      this.titleUnlockBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        unlockAudio();
        this.handlers.onToggleAllUnlock?.();
      });
    }

    if (this.finishNextBtn) {
      this.finishNextBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        unlockAudio();
        this.handlers.onNextStage?.();
      });
    }

    if (this.finishReplayBtn) {
      this.finishReplayBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        unlockAudio();
        if (this._finishIsFinal) {
          this.handlers.onPlayAgainTour?.();
        } else {
          this.handlers.onRetryStage?.();
        }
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

    if (this.titleTutorialBtn) {
      this.titleTutorialBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        unlockAudio();
        this.handlers.onStartTutorial?.('TITLE');
      });
    }

    if (this.tutSkipBtn) {
      this.tutSkipBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        unlockAudio();
        this.handlers.onSkipTutorial?.();
      });
    }

    if (this.tutGoBtn) {
      this.tutGoBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        unlockAudio();
        this.handlers.onStartGameFromTutorial?.();
      });
    }

    if (this.tutMenuBtn) {
      this.tutMenuBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        unlockAudio();
        this.handlers.onTutorialMainMenu?.();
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
      if (this._lastActiveMode === 'TUTORIAL') {
        if (code === 'Escape' || keyLower === 'escape') {
          e.preventDefault();
          this.handlers.onSkipTutorial?.();
          return;
        }
        if (this._tutorialComplete && (code === 'Enter' || code === 'Space')) {
          e.preventDefault();
          this.handlers.onStartGameFromTutorial?.();
          return;
        }
        if (code === 'KeyP' || keyLower === 'p' || code === 'KeyR' || keyLower === 'r') {
          return;
        }
        if (code === 'KeyM' || keyLower === 'm') {
          this.handlers.onToggleMute?.();
          return;
        }
        if (code === 'KeyC') {
          this.handlers.onCycleCamera?.();
        } else if (code === 'Space') {
          this.input.jumpPressed = true;
        }
        this._syncInput(e);
        return;
      }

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
        if (this._lastActiveMode === 'FINISHED') {
          this.handlers.onRetryStage?.();
        } else {
          this.handlers.onRestart?.();
        }
      } else if (code === 'Space' || code === 'Enter') {
        if (this._lastActiveMode === 'FINISHED') {
          if (this._finishIsFinal) this.handlers.onPlayAgainTour?.();
          else this.handlers.onNextStage?.();
        } else if (code === 'Space') {
          if (this._lastActiveMode === 'CRASHED') {
            this.handlers.onRestart?.();
          } else if (this._lastActiveMode === 'PAUSED') {
            this.handlers.onResume?.();
          } else {
            this.input.jumpPressed = true;
          }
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
      this._steerPointers.clear();
      this._touchState.left = false;
      this._touchState.right = false;
      this._touchState.tuck = false;
      this._touchState.slide = false;
      this._touchState.jump = false;
      [this.btnTuck, this.btnSlide, this.btnJump, this.btnCam].forEach((btn) => {
        btn?.classList.remove('pressed');
      });
      this._syncInput();
    });

    // Mobile multi-touch steering (tap-hold OR horizontal drag)
    const updateSteerFromPointers = () => {
      let left = false;
      let right = false;
      for (const entry of this._steerPointers.values()) {
        if (entry.dir === 'left') left = true;
        else if (entry.dir === 'right') right = true;
      }
      this._touchState.left = left;
      this._touchState.right = right;
      this._syncInput();
    };

    const bindSteerZone = (el, defaultDir) => {
      if (!el) return;
      const start = (e) => {
        e.preventDefault();
        unlockAudio();
        try {
          el.setPointerCapture?.(e.pointerId);
        } catch {
          // ignore capture failures on synthetic events
        }
        this._steerPointers.set(e.pointerId, { downX: e.clientX, dir: defaultDir });
        updateSteerFromPointers();
      };
      const move = (e) => {
        const entry = this._steerPointers.get(e.pointerId);
        if (!entry) return;
        const dx = e.clientX - entry.downX;
        if (Math.abs(dx) >= 16) {
          entry.dir = dx < 0 ? 'left' : 'right';
        } else {
          entry.dir = defaultDir;
        }
        updateSteerFromPointers();
      };
      const end = (e) => {
        if (!this._steerPointers.has(e.pointerId)) return;
        e.preventDefault();
        this._steerPointers.delete(e.pointerId);
        updateSteerFromPointers();
      };
      el.addEventListener('pointerdown', start);
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerup', end);
      el.addEventListener('pointercancel', end);
      el.addEventListener('pointerleave', end);
    };

    // Mobile multi-touch action buttons
    const bindHold = (el, key) => {
      if (!el) return;
      const start = (e) => {
        e.preventDefault();
        e.stopPropagation();
        unlockAudio();
        this._touchState[key] = true;
        el.classList.add('pressed');
        if (key === 'jump') this.input.jumpPressed = true;
        this._syncInput();
      };
      const end = (e) => {
        e.preventDefault();
        e.stopPropagation();
        this._touchState[key] = false;
        el.classList.remove('pressed');
        this._syncInput();
      };
      el.addEventListener('pointerdown', start);
      el.addEventListener('pointerup', end);
      el.addEventListener('pointercancel', end);
      el.addEventListener('pointerleave', end);
    };

    bindSteerZone(this.touchLeft, 'left');
    bindSteerZone(this.touchRight, 'right');
    bindHold(this.btnTuck, 'tuck');
    bindHold(this.btnSlide, 'slide');
    bindHold(this.btnJump, 'jump');

    if (this.btnCam) {
      const camEnd = () => this.btnCam.classList.remove('pressed');
      this.btnCam.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        unlockAudio();
        this.btnCam.classList.add('pressed');
        this.handlers.onCycleCamera?.();
      });
      this.btnCam.addEventListener('pointerup', camEnd);
      this.btnCam.addEventListener('pointercancel', camEnd);
      this.btnCam.addEventListener('pointerleave', camEnd);
    }
  }

  _syncInput(e = null) {
    const k = this._keyState;
    const t = this._touchState;
    this.input.left = k.has('KeyA') || k.has('ArrowLeft') || t.left;
    this.input.right = k.has('KeyD') || k.has('ArrowRight') || t.right;
    this.input.tuck = k.has('KeyW') || k.has('ArrowUp') || t.tuck;
    this.input.slide = k.has('KeyS') || k.has('ArrowDown') || t.slide;
    this.input.shift = k.has('ShiftLeft') || k.has('ShiftRight') || Boolean(e?.shiftKey);
    this.input.jumpHeld = k.has('Space') || t.jump;
  }

  consumeFrameInput() {
    const snap = this._frameSnap;
    snap.left = this.input.left;
    snap.right = this.input.right;
    snap.tuck = this.input.tuck;
    snap.slide = this.input.slide;
    snap.shift = this.input.shift;
    snap.jumpPressed = this.input.jumpPressed;
    snap.jumpHeld = this.input.jumpHeld;
    this.input.jumpPressed = false;
    return snap;
  }

  resizeSpeedLines(w, h) {
    this._speedW = Math.max(1, w);
    this._speedH = Math.max(1, h);
    this._isMobileVp = this.isTouchDevice || this._speedW <= 720;
    if (!this.speedCanvas) return;
    const maxDpr = this._isMobileVp ? 1.0 : 1.25;
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    this.speedCanvas.width = Math.round(this._speedW * dpr);
    this.speedCanvas.height = Math.round(this._speedH * dpr);
    if (this.speedCtx) {
      this.speedCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    this.invalidateRearviewRect();
  }

  invalidateRearviewRect() {
    this._rearRectDirty = true;
    this._rearRect.valid = false;
  }

  getRearviewRect(viewW, viewH) {
    if (!this.rearviewFrame || !this._lastRearShown) return null;
    if (!this._rearRectDirty && this._rearRect.valid) return this._rearRect;

    const r = this.rearviewFrame.getBoundingClientRect();
    const inset = 2;
    const rx = Math.max(0, Math.round(r.left + inset));
    const rw = Math.max(0, Math.round(r.width - inset * 2));
    const rh = Math.max(0, Math.round(r.height - inset * 2));
    const ry = Math.max(0, Math.round(viewH - r.bottom + inset));
    if (rw < 10 || rh < 10) {
      this._rearRect.valid = false;
      this._rearRectDirty = false;
      return null;
    }

    this._rearRect.rx = rx;
    this._rearRect.ry = ry;
    this._rearRect.rw = rw;
    this._rearRect.rh = rh;
    this._rearRect.aspect = rw / rh;
    this._rearRect.valid = true;
    this._rearRectDirty = false;
    return this._rearRect;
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

  isMobileViewport() {
    return this._isMobileVp;
  }

  isTutorialCompleted() {
    try {
      return (
        window.localStorage.getItem(TUTORIAL_DONE_KEY) === '1' ||
        window.localStorage.getItem('whiteline_mobile_tut_dismissed_v1') === '1'
      );
    } catch {
      return false;
    }
  }

  setTutorialCompleted(done) {
    try {
      if (done) window.localStorage.setItem(TUTORIAL_DONE_KEY, '1');
      else window.localStorage.removeItem(TUTORIAL_DONE_KEY);
    } catch {
      // ignore storage errors
    }
  }

  clearTransientInputs() {
    this._keyState.clear();
    this._steerPointers.clear();
    this._touchState.left = false;
    this._touchState.right = false;
    this._touchState.tuck = false;
    this._touchState.slide = false;
    this._touchState.jump = false;
    this.input.left = false;
    this.input.right = false;
    this.input.tuck = false;
    this.input.slide = false;
    this.input.shift = false;
    this.input.jumpPressed = false;
    this.input.jumpHeld = false;
    [this.btnTuck, this.btnSlide, this.btnJump, this.btnCam].forEach((btn) => {
      btn?.classList.remove('pressed', 'tut-highlight');
    });
  }

  updateTutorialHUD(args = {}) {
    const {
      stepIndex = 0,
      progress = 0,
      speedKmh = 0,
      checking = false,
      complete = false,
      autoSec = 3,
      checkText = null
    } = args;
    this._lastTutorialArgs = args;
    const isComplete = Boolean(complete);
    const isChecking = Boolean(checking);
    const completeChanged = this._lastTutComplete !== isComplete;
    this._tutorialComplete = isComplete;

    const clampedStep = Math.max(0, Math.min(4, stepIndex));
    const stepNum = clampedStep + 1;
    const isMobile = this.isMobileViewport();
    const speedInt = Math.round(speedKmh);
    const autoSecInt = Math.max(1, Math.ceil(autoSec));
    const pct = isChecking || isComplete ? 1 : Math.max(0, Math.min(1, progress));
    const progStr = pct.toFixed(2);
    const stepChanged = this._lastTutStep !== clampedStep || this._lastTutChecking !== isChecking || completeChanged;

    if (stepChanged) {
      if (this.tutStepPill) {
        this.tutStepPill.classList.toggle('hidden', isComplete);
        this.tutStepPill.classList.toggle('check', isChecking && !isComplete);
      }
      if (this.tutStepNum) {
        this.tutStepNum.textContent = `${stepNum}/5`;
      }
      if (this.tutDots) {
        for (let idx = 0; idx < this.tutDots.length; idx++) {
          const dot = this.tutDots[idx];
          dot.classList.toggle('done', idx < clampedStep || isComplete || (isChecking && idx === clampedStep));
          dot.classList.toggle('active', !isComplete && !isChecking && idx === clampedStep);
        }
      }
      if (this.tutStepTitle) {
        this.tutStepTitle.textContent = t(this.lang, `tut.step${stepNum}.title`);
      }
      if (this.tutStepDesc) {
        this.tutStepDesc.textContent = t(
          this.lang,
          `tut.step${stepNum}.${isMobile ? 'mobile' : 'pc'}`
        );
      }
      if (this.tutCompleteCard) {
        this.tutCompleteCard.classList.toggle('visible', isComplete);
      }
      if (this.btnTuck) {
        this.btnTuck.classList.toggle('tut-highlight', !isComplete && !isChecking && clampedStep === 1);
      }
      if (this.btnSlide) {
        this.btnSlide.classList.toggle('tut-highlight', !isComplete && !isChecking && clampedStep === 2);
      }
      if (this.btnJump) {
        this.btnJump.classList.toggle(
          'tut-highlight',
          !isComplete && !isChecking && (clampedStep === 3 || clampedStep === 4)
        );
      }
      this._lastTutStep = clampedStep;
      this._lastTutChecking = isChecking;
      this._lastTutComplete = isComplete;
    }

    if (this.tutSpeed && speedInt !== this._lastTutSpeed) {
      this._lastTutSpeed = speedInt;
      this.tutSpeed.textContent = `${speedInt} KM/H`;
    }
    const nextCheckText = checkText || t(this.lang, 'tut.check');
    if (this.tutCheckBadge && nextCheckText !== this._lastTutCheckText) {
      this._lastTutCheckText = nextCheckText;
      this.tutCheckBadge.textContent = nextCheckText;
    }
    if (this.tutProgressFill && progStr !== this._lastTutProg) {
      this._lastTutProg = progStr;
      this.tutProgressFill.style.transform = `scaleX(${progStr})`;
    }
    if (this.tutAutoText && isComplete && autoSecInt !== this._lastTutAutoSec) {
      this._lastTutAutoSec = autoSecInt;
      this.tutAutoText.textContent = t(this.lang, 'tut.autoStart', { sec: autoSecInt });
    }

    if (completeChanged) {
      this.syncMobileControlsVisibility();
    }
  }

  syncMobileControlsVisibility() {
    if (!this.mobileControls) return;
    const show =
      (this._lastActiveMode === 'PLAYING' ||
        (this._lastActiveMode === 'TUTORIAL' && !this._tutorialComplete)) &&
      this.isMobileViewport();
    this.mobileControls.classList.toggle('visible', show);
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
    if (!this.runHint || this.isMobileViewport()) return;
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
    const prevMode = this._lastActiveMode;
    this._lastActiveMode = mode;
    this.titleScreen.classList.toggle('hidden', mode !== 'TITLE');
    this.hud.classList.toggle('visible', mode === 'PLAYING');
    this.pauseScreen.classList.toggle('visible', mode === 'PAUSED');
    this.crashScreen.classList.toggle('visible', mode === 'CRASHED');
    if (this.finishScreen) {
      this.finishScreen.classList.toggle('visible', mode === 'FINISHED');
    }
    if (prevMode === 'TUTORIAL' && mode === 'PLAYING' && this.hudTrick) {
      clearTimeout(this._trickHideTimer);
      this.hudTrick.classList.remove('active', 'stomp', 'wobble');
    }
    if (this.tutorialHud) {
      const inTut = mode === 'TUTORIAL';
      this.tutorialHud.classList.toggle('visible', inTut);
      this.tutorialHud.setAttribute('aria-hidden', inTut ? 'false' : 'true');
      if (!inTut) {
        this._tutorialComplete = false;
        this._lastTutStep = -1;
        this._lastTutChecking = null;
        this._lastTutComplete = null;
        this._lastTutCheckText = null;
        this._lastTutAutoSec = -1;
        this._lastTutProg = '';
        this._lastTutSpeed = -1;
        this.tutCompleteCard?.classList.remove('visible');
        this.tutStepPill?.classList.remove('hidden', 'check');
        [this.btnTuck, this.btnSlide, this.btnJump].forEach((btn) => {
          btn?.classList.remove('tut-highlight');
        });
      }
    }
    this.syncMobileControlsVisibility();
    this.invalidateRearviewRect();
    if (mode !== 'PLAYING') {
      clearTimeout(this._runHintTimer);
      this._runHintDismissArmed = false;
      this._lastGoggleActive = false;
      this._speedLinesCleared = true;
      this._lastBearShown = false;
      this._lastBearDanger = false;
      this._lastRearShown = false;
      this._lastRearDanger = false;
      this._lastDangerStr = '0';
      this._lastComboActive = false;
      this._lastBoostActive = false;
      if (this.rearviewFrame) this.rearviewFrame.classList.remove('visible', 'danger');
      if (this.runHint) this.runHint.classList.remove('visible');
      if (this.stageIntroBanner) this.stageIntroBanner.classList.remove('show');
      this.goggleOverlay.classList.remove('active');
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

  applyLanguage(lang) {
    this.lang = lang === 'EN' ? 'EN' : 'KO';
    if (typeof document !== 'undefined') {
      document.documentElement.lang = this.lang === 'EN' ? 'en' : 'ko';
      document.querySelectorAll('[data-i18n]').forEach((el) => {
        const key = el.getAttribute('data-i18n');
        if (key) el.textContent = t(this.lang, key);
      });
      document.querySelectorAll('.lang-opt').forEach((el) => {
        el.classList.toggle('active', el.getAttribute('data-lang') === this.lang);
      });
    }
    this.setBearChaseEnabled(this._bearOn);
    this.setGhostEnabled(this._ghostOn);
    this.setAllUnlock(this._allUnlockOn);
    this.setGameMode(this._gameMode);
    this.setPresetName(this._activeBiomeName);
    this._lastTutStep = -1;
    this._lastTutCheckText = null;
    this._lastTutAutoSec = -1;
    if (this._lastActiveMode === 'TUTORIAL' && this._lastTutorialArgs) {
      this.updateTutorialHUD(this._lastTutorialArgs);
    }
    this._lastGoalLabel = '';
    this._lastPbStr = '';
    if (this._lastCam) {
      this.hudCam.textContent = localizeCameraMode(this.lang, this._lastCam);
    }
    if (this._lastFinishArgs && this._lastActiveMode === 'FINISHED') {
      this.showFinish(this._lastFinishArgs);
    }
    if (this._lastCrashArgs && this._lastActiveMode === 'CRASHED') {
      this.showCrash(...this._lastCrashArgs);
    }
  }

  setGameMode(mode) {
    this._gameMode = mode === 'ENDLESS' ? 'ENDLESS' : 'TOUR';
    const isEndless = this._gameMode === 'ENDLESS';
    if (this.modeTourBtn) {
      this.modeTourBtn.classList.toggle('active', !isEndless);
      this.modeTourBtn.setAttribute('aria-checked', !isEndless ? 'true' : 'false');
    }
    if (this.modeEndlessBtn) {
      this.modeEndlessBtn.classList.toggle('active', isEndless);
      this.modeEndlessBtn.setAttribute('aria-checked', isEndless ? 'true' : 'false');
    }
    if (this.titleUnlockBtn) {
      this.titleUnlockBtn.classList.toggle('hidden-btn', isEndless);
    }
  }

  updateStageCards(tourState, selectedStageId) {
    const numMap = { SUNRISE_RIDGE: 1, GLACIER_RIVER: 2, TWILIGHT_SUMMIT: 3 };
    const isEndless = (tourState?.gameMode || this._gameMode) === 'ENDLESS';
    this.stageCards.forEach((btn) => {
      if (!btn) return;
      const stageId = btn.dataset.stage;
      const stageNum = numMap[stageId] || 1;
      const unlocked = isEndless || Boolean(tourState?.allUnlock) || stageNum <= (tourState?.unlockedMax || 1);
      const isSelected = stageId === selectedStageId;
      btn.classList.toggle('active', isSelected);
      btn.classList.toggle('locked', !unlocked);
      btn.setAttribute('aria-checked', isSelected ? 'true' : 'false');

      const metaEl = this.stageMetaEls[stageId];
      if (!metaEl) return;
      if (isEndless) {
        const erec = tourState?.endless?.[stageId];
        if (erec?.bestDistance > 0) {
          metaEl.textContent = t(this.lang, 'stage.endlessBest', { dist: Math.round(erec.bestDistance).toLocaleString() });
        } else {
          metaEl.textContent = t(this.lang, 'stage.endlessReady');
        }
        return;
      }
      const rec = tourState?.stages?.[stageId];
      if (!unlocked) {
        metaEl.textContent = t(this.lang, 'stage.locked');
      } else if (rec?.cleared && typeof rec.bestTime === 'number') {
        metaEl.textContent = t(this.lang, 'stage.clearTime', { time: rec.bestTime.toFixed(1) });
      } else if (rec?.bestDistance > 0) {
        metaEl.textContent = t(this.lang, 'stage.bestDist', { dist: Math.round(rec.bestDistance).toLocaleString() });
      } else {
        metaEl.textContent = t(this.lang, 'stage.ready');
      }
    });
    this._activeStagePb = isEndless
      ? (tourState?.endless?.[selectedStageId] || null)
      : (tourState?.stages?.[selectedStageId] || null);
  }

  pulseLockedStage(stageId) {
    const btn = this.stageCards.find((el) => el && el.dataset.stage === stageId);
    if (!btn) return;
    btn.classList.remove('shake');
    void btn.offsetWidth;
    btn.classList.add('shake');
  }

  setAllUnlock(enabled) {
    this._allUnlockOn = Boolean(enabled);
    if (!this.titleUnlockBtn) return;
    this.titleUnlockBtn.textContent = t(this.lang, this._allUnlockOn ? 'title.unlockOn' : 'title.unlockOff');
    this.titleUnlockBtn.classList.toggle('active', this._allUnlockOn);
    this.titleUnlockBtn.setAttribute('aria-pressed', this._allUnlockOn ? 'true' : 'false');
  }

  setStageHud(stageMeta, stageRecord = null, isEndless = false) {
    if (!stageMeta) return;
    this._activeStageCode = stageMeta.shortCode || 'S1';
    this._activeStagePb = stageRecord;
    this._isEndlessRun = Boolean(isEndless);
    this._lastGoalLabel = '';
    this._lastPbStr = '';
    if (this.hudStageBadge) {
      this.hudStageBadge.textContent = this._activeStageCode;
      this.hudStageBadge.dataset.stage = stageMeta.id;
    }
  }

  showStageIntro(stageMeta, isEndless = false) {
    if (!this.stageIntroBanner || !stageMeta) return;
    const loc = localizeStageMeta(this.lang, stageMeta);
    if (this.stageIntroKicker) {
      this.stageIntroKicker.textContent = isEndless
        ? t(this.lang, 'intro.endlessKicker')
        : t(this.lang, 'intro.stageKicker', { num: stageMeta.stageNum });
    }
    if (this.stageIntroTitle) this.stageIntroTitle.textContent = loc.name;
    if (this.stageIntroSub) this.stageIntroSub.textContent = loc.sub;
    this.stageIntroBanner.classList.remove('show');
    void this.stageIntroBanner.offsetWidth;
    this.stageIntroBanner.classList.add('show');
  }

  setPresetName(name) {
    this._activeBiomeName = name || '';
    const display = localizeBiomeName(this.lang, this._activeBiomeName);
    if (this.titlePreset) this.titlePreset.textContent = display;
    if (this.hudPreset) this.hudPreset.textContent = display;
  }

  setBearChaseEnabled(enabled) {
    this._bearOn = Boolean(enabled);
    const label = t(this.lang, this._bearOn ? 'title.bearOn' : 'title.bearOff');
    [this.titleBearBtn, this.pauseBearBtn, this.crashBearBtn].forEach((btn) => {
      if (!btn) return;
      btn.textContent = label;
      btn.classList.toggle('active', this._bearOn);
      btn.setAttribute('aria-pressed', this._bearOn ? 'true' : 'false');
    });
    if (this.hudBearWrap) {
      this.hudBearWrap.classList.toggle('enabled', this._bearOn);
    }
  }

  setGhostEnabled(enabled) {
    this._ghostOn = Boolean(enabled);
    const label = t(this.lang, this._ghostOn ? 'title.ghostOn' : 'title.ghostOff');
    [this.titleGhostBtn, this.pauseGhostBtn].forEach((btn) => {
      if (!btn) return;
      btn.textContent = label;
      btn.classList.toggle('active', this._ghostOn);
      btn.setAttribute('aria-pressed', this._ghostOn ? 'true' : 'false');
    });
  }

  setMuted(muted) {
    this.hudMuteBtn.classList.toggle('muted', muted);
  }

  triggerNearMissPulse(combo, pts = 0) {
    this.nearMissOverlay.classList.remove('pulse');
    void this.nearMissOverlay.offsetWidth;
    this.nearMissOverlay.classList.add('pulse');
    this.showCallout(
      pts > 0
        ? t(this.lang, 'callout.nearMiss', { combo, pts })
        : t(this.lang, 'callout.nearMissNoPts', { combo })
    );
  }

  showCallout(text) {
    this.hudCallout.textContent = text;
    this.hudCallout.classList.remove('show');
    void this.hudCallout.offsetWidth;
    this.hudCallout.classList.add('show');
  }

  showFinish(args = {}) {
    this._lastFinishArgs = args;
    const {
      stageMeta = null,
      isFinalStage = false,
      score = 0,
      topSpeed = 0,
      maxCombo = 1,
      newPb = false,
      runTime = 0,
      tourSummary = null
    } = args;
    this._finishIsFinal = Boolean(isFinalStage);
    const stageNum = stageMeta?.stageNum || 1;
    const mapName = stageMeta?.name || 'SUNRISE RIDGE';
    const secUnit = t(this.lang, 'unit.sec');

    if (this.finishKicker) {
      this.finishKicker.textContent = isFinalStage
        ? t(this.lang, 'finish.tourComplete')
        : t(this.lang, 'finish.stageClear', { num: stageNum });
    }
    if (this.finishMapName) this.finishMapName.textContent = mapName;
    if (this.finishScore) this.finishScore.textContent = Math.round(score || 0);
    if (this.finishSpeed) this.finishSpeed.textContent = Math.round(topSpeed || 0);
    if (this.finishCombo) this.finishCombo.textContent = `x${maxCombo}`;
    if (this.finishTime) this.finishTime.textContent = `${(runTime || 0).toFixed(1)}${secUnit}`;
    if (this.finishNewPb) this.finishNewPb.classList.toggle('show', Boolean(newPb));

    if (this.finishTourSummary) {
      const showSummary = Boolean(isFinalStage && tourSummary);
      this.finishTourSummary.classList.toggle('visible', showSummary);
      if (showSummary) {
        if (this.tourTotalTime) this.tourTotalTime.textContent = `${tourSummary.totalTime.toFixed(1)}${secUnit}`;
        if (this.tourTotalScore) this.tourTotalScore.textContent = tourSummary.totalScore;
        if (this.tourPeakSpeed) this.tourPeakSpeed.textContent = tourSummary.peakSpeed;
        if (this.tourMaxCombo) this.tourMaxCombo.textContent = `x${tourSummary.maxCombo}`;
      }
    }

    if (this.finishNextBtn) {
      this.finishNextBtn.classList.toggle('hidden-btn', Boolean(isFinalStage));
    }
    if (this.finishReplayBtn) {
      this.finishReplayBtn.textContent = t(this.lang, isFinalStage ? 'finish.playAgain' : 'finish.retry');
    }
    if (this.finishEndlessBtn) {
      this.finishEndlessBtn.classList.toggle('hidden-btn', !isFinalStage);
    }

    this.setAppMode('FINISHED');
  }

  showCrash(dist, topSpeed, maxCombo, newPb, reason = 'WIPEOUT', score = 0) {
    this._lastCrashArgs = [dist, topSpeed, maxCombo, newPb, reason, score];
    this.crashDist.textContent = Math.round(dist);
    if (this.crashScore) this.crashScore.textContent = Math.round(score || 0);
    this.crashSpeed.textContent = Math.round(topSpeed);
    this.crashCombo.textContent = `x${maxCombo}`;
    this.crashNewPb.classList.toggle('show', Boolean(newPb));
    if (this.crashReason) {
      const isBear = reason === 'CAUGHT BY BEAR';
      this.crashReason.textContent = isBear ? t(this.lang, 'crash.bearCaught') : '';
      this.crashReason.classList.toggle('show', isBear);
    }
    this.setAppMode('CRASHED');
  }

  _renderSpeedLines(intensity) {
    const ctx = this.speedCtx;
    if (!ctx) return;
    const w = this._speedW;
    const h = this._speedH;
    if (intensity <= 0.02) {
      if (!this._speedLinesCleared) {
        ctx.clearRect(0, 0, w, h);
        this._speedLinesCleared = true;
      }
      return;
    }

    ctx.clearRect(0, 0, w, h);
    this._speedLinesCleared = false;

    this._speedLinesPhase += 0.035 + intensity * 0.055;
    const cx = w * 0.5;
    const cy = h * 0.5;
    const maxR = Math.hypot(cx, cy);
    const step = this.isMobileViewport() ? 2 : 1;

    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < this._speedSpokes.length; i += step) {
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

  updateHUD(state, cameraMode, bearState = null, showRearview = false) {
    const isPlaying = this._lastActiveMode === 'PLAYING';
    const goggleOn = isPlaying && cameraMode === 'FPV';
    if (goggleOn !== this._lastGoggleActive) {
      this._lastGoggleActive = goggleOn;
      this.goggleOverlay.classList.toggle('active', goggleOn);
    }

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
      const remain = Math.max(0, 2000 - distInt);
      const goalLabel = state.endlessMode
        ? t(this.lang, 'hud.goalEndless', { code: this._activeStageCode })
        : t(this.lang, 'hud.goalLeft', { code: this._activeStageCode, remain: remain.toLocaleString() });
      if (goalLabel !== this._lastGoalLabel) {
        this._lastGoalLabel = goalLabel;
        this.hudGoalLabel.textContent = goalLabel;
      }
      const prog = state.endlessMode
        ? ((state.distance % 2000) / 2000)
        : Math.max(0, Math.min(1, state.distance / 2000));
      const progStr = prog.toFixed(2);
      if (progStr !== this._lastGoalProg) {
        this._lastGoalProg = progStr;
        this.hudGoalFill.style.transform = `scaleX(${progStr})`;
      }
    }

    const stageBestDist = this._activeStagePb?.bestDistance ?? state.pb.bestDistance;
    const stageBestSpd = this._activeStagePb?.bestSpeed ?? state.pb.bestSpeed;
    const pbDist = Math.max(stageBestDist, state.distance);
    const pbSpd = Math.max(stageBestSpd, state.topSpeedKmh || 0);
    const secUnit = t(this.lang, 'unit.sec');
    const pbStr = (!state.endlessMode && this._activeStagePb?.cleared && typeof this._activeStagePb.bestTime === 'number')
      ? `${this._activeStagePb.bestTime.toFixed(1)}${secUnit} · ${Math.round(pbSpd)}KM/H`
      : `${Math.round(pbDist)}M · ${Math.round(pbSpd)}KM/H`;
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
      this.hudCam.textContent = localizeCameraMode(this.lang, cameraMode);
    }

    const showCombo = state.combo > 1 && state.comboTimer > 0;
    if (showCombo !== this._lastComboActive) {
      this._lastComboActive = showCombo;
      this.hudComboWrap.classList.toggle('active', showCombo);
    }
    if (state.combo !== this._lastCombo) {
      this._lastCombo = state.combo;
      this.hudCombo.textContent = `x${state.combo}`;
    }
    if (showCombo) {
      const pctStr = Math.max(0, Math.min(1, state.comboTimer / 4.6)).toFixed(2);
      if (pctStr !== this._lastComboPct) {
        this._lastComboPct = pctStr;
        this.hudComboFill.style.transform = `scaleX(${pctStr})`;
      }
    }

    // Boost gauge bar
    const boostGaugeStr = Math.max(0, Math.min(1, state.boostGauge || 0)).toFixed(2);
    const boostInt = Math.max(0, Math.min(1, state.boostIntensity || 0));
    const boostActive = boostInt > 0.05;
    if (this.hudBoostFill && boostGaugeStr !== this._lastBoostGauge) {
      this._lastBoostGauge = boostGaugeStr;
      this.hudBoostFill.style.transform = `scaleX(${boostGaugeStr})`;
    }
    if (this.hudBoostWrap && boostActive !== this._lastBoostActive) {
      this._lastBoostActive = boostActive;
      this.hudBoostWrap.classList.toggle('active', boostActive);
    }

    // Radial edge speed lines during boost or high speed (> 108 km/h)
    const speedLineAmt = isPlaying && !state.crashed
      ? Math.max(boostInt * 0.65, Math.max(0, Math.min(0.45, (state.speedKmh - 108) / 42)))
      : 0;
    this._renderSpeedLines(speedLineAmt);

    // Bear distance capsule, rearview mirror bezel & pulsing crimson danger vignette (< 15m)
    if (this.hudBearWrap && bearState) {
      const showBear = isPlaying && bearState.enabled;
      if (showBear !== this._lastBearShown) {
        this._lastBearShown = showBear;
        this.hudBearWrap.classList.toggle('enabled', showBear);
      }
      const dangerOn = showBear && bearState.gap <= 15.0;
      const rearOn = showBear && Boolean(showRearview);
      if (this.rearviewFrame && rearOn !== this._lastRearShown) {
        this._lastRearShown = rearOn;
        this.rearviewFrame.classList.toggle('visible', rearOn);
        this.invalidateRearviewRect();
      }
      const rearDanger = rearOn && dangerOn;
      if (this.rearviewFrame && rearDanger !== this._lastRearDanger) {
        this._lastRearDanger = rearDanger;
        this.rearviewFrame.classList.toggle('danger', rearDanger);
      }
      if (showBear) {
        const bDist = Math.max(0, Math.round(bearState.gap));
        if (bDist !== this._lastBearDist) {
          this._lastBearDist = bDist;
          this.hudBear.textContent = bDist;
        }
        if (dangerOn !== this._lastBearDanger) {
          this._lastBearDanger = dangerOn;
          this.hudBearWrap.classList.toggle('danger', dangerOn);
          if (this.bearDangerOverlay) {
            this.bearDangerOverlay.classList.toggle('active', dangerOn);
          }
        }
        if (this.bearDangerOverlay) {
          const dStr = Math.max(0, Math.min(1, bearState.danger)).toFixed(2);
          if (dStr !== this._lastDangerStr) {
            this._lastDangerStr = dStr;
            this.bearDangerOverlay.style.setProperty('--bear-danger', dStr);
            this.bearDangerOverlay.style.opacity = dStr;
          }
        }
      } else {
        if (this._lastBearDanger) {
          this._lastBearDanger = false;
          this.hudBearWrap.classList.remove('danger');
          if (this.bearDangerOverlay) this.bearDangerOverlay.classList.remove('active');
        }
        if (this.bearDangerOverlay && this._lastDangerStr !== '0') {
          this._lastDangerStr = '0';
          this.bearDangerOverlay.style.setProperty('--bear-danger', '0');
          this.bearDangerOverlay.style.opacity = '0';
        }
      }
    }
  }
}
