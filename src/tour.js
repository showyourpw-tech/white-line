import { STAGE_BY_ID, STAGES } from './shader.js';

const TOUR_STORAGE_KEY = 'whiteline_tour_v1';

export function normalizeStageId(id) {
  if (id === 'GLACIER_RIVER') return 'GLACIER_RIVER';
  if (id === 'TWILIGHT_SUMMIT') return 'TWILIGHT_SUMMIT';
  return 'SUNRISE_RIDGE'; // Maps legacy 'ALPINE_PEAK' and default to Stage 1
}

function defaultStageRecord() {
  return {
    cleared: false,
    bestTime: null,
    bestScore: 0,
    bestSpeed: 0,
    bestDistance: 0,
    bestCombo: 1
  };
}

function defaultEndlessRecord() {
  return {
    bestDistance: 0,
    bestSpeed: 0,
    bestScore: 0,
    bestCombo: 1
  };
}

function defaultTourState() {
  return {
    gameMode: 'TOUR', // 'TOUR' | 'ENDLESS'
    unlockedMax: 1,
    allUnlock: false,
    selectedStageId: 'SUNRISE_RIDGE',
    stages: {
      SUNRISE_RIDGE: defaultStageRecord(),
      GLACIER_RIVER: defaultStageRecord(),
      TWILIGHT_SUMMIT: defaultStageRecord()
    },
    endless: {
      SUNRISE_RIDGE: defaultEndlessRecord(),
      GLACIER_RIVER: defaultEndlessRecord(),
      TWILIGHT_SUMMIT: defaultEndlessRecord()
    }
  };
}

function loadTourState() {
  const base = defaultTourState();
  try {
    const raw = localStorage.getItem(TOUR_STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return base;

    base.gameMode = parsed.gameMode === 'ENDLESS' ? 'ENDLESS' : 'TOUR';
    base.unlockedMax = Math.max(1, Math.min(3, Number(parsed.unlockedMax) || 1));
    base.allUnlock = Boolean(parsed.allUnlock);
    base.selectedStageId = normalizeStageId(parsed.selectedStageId);

    for (const st of STAGES) {
      const rec = parsed.stages?.[st.id];
      if (rec && typeof rec === 'object') {
        base.stages[st.id] = {
          cleared: Boolean(rec.cleared),
          bestTime: typeof rec.bestTime === 'number' && rec.bestTime > 0 ? rec.bestTime : null,
          bestScore: Math.max(0, Number(rec.bestScore) || 0),
          bestSpeed: Math.max(0, Number(rec.bestSpeed) || 0),
          bestDistance: Math.max(0, Number(rec.bestDistance) || 0),
          bestCombo: Math.max(1, Number(rec.bestCombo) || 1)
        };
      }
      const erec = parsed.endless?.[st.id];
      if (erec && typeof erec === 'object') {
        base.endless[st.id] = {
          bestDistance: Math.max(0, Number(erec.bestDistance) || 0),
          bestSpeed: Math.max(0, Number(erec.bestSpeed) || 0),
          bestScore: Math.max(0, Number(erec.bestScore) || 0),
          bestCombo: Math.max(1, Number(erec.bestCombo) || 1)
        };
      }
    }

    // In TOUR mode, ensure selected stage is unlocked
    const meta = STAGE_BY_ID[base.selectedStageId];
    if (base.gameMode === 'TOUR' && !base.allUnlock && meta.stageNum > base.unlockedMax) {
      base.selectedStageId = 'SUNRISE_RIDGE';
    }
    return base;
  } catch {
    return base;
  }
}

function saveTourState(state) {
  try {
    localStorage.setItem(TOUR_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private mode failures
  }
}

/**
 * Manages the 3-stage Tour progression, sequential unlock state, instant Endless mode,
 * separate Tour & Endless PBs, optional ALL UNLOCK toggle, and Tour Complete aggregate stats.
 */
export class TourManager {
  constructor() {
    this.state = loadTourState();
    this.sessionClears = {};
  }

  getStageMeta(stageId = this.state.selectedStageId) {
    return STAGE_BY_ID[normalizeStageId(stageId)];
  }

  getStageRecord(stageId) {
    const id = normalizeStageId(stageId);
    return this.state.stages[id] || defaultStageRecord();
  }

  getEndlessRecord(stageId) {
    const id = normalizeStageId(stageId);
    return this.state.endless[id] || defaultEndlessRecord();
  }

  isUnlocked(stageId) {
    const meta = this.getStageMeta(stageId);
    return this.state.allUnlock || meta.stageNum <= this.state.unlockedMax;
  }

  isStageSelectable(stageId) {
    return this.state.gameMode === 'ENDLESS' || this.isUnlocked(stageId);
  }

  setGameMode(mode) {
    const next = mode === 'ENDLESS' ? 'ENDLESS' : 'TOUR';
    this.state.gameMode = next;
    if (next === 'TOUR' && !this.isUnlocked(this.state.selectedStageId)) {
      this.state.selectedStageId = STAGES[Math.max(0, this.state.unlockedMax - 1)].id;
    }
    saveTourState(this.state);
    return next;
  }

  setAllUnlock(enabled) {
    this.state.allUnlock = Boolean(enabled);
    if (this.state.gameMode === 'TOUR' && !this.state.allUnlock) {
      const meta = this.getStageMeta(this.state.selectedStageId);
      if (meta.stageNum > this.state.unlockedMax) {
        this.state.selectedStageId = STAGES[Math.max(0, this.state.unlockedMax - 1)].id;
      }
    }
    saveTourState(this.state);
    return this.state.allUnlock;
  }

  selectStage(stageId) {
    const id = normalizeStageId(stageId);
    if (!this.isStageSelectable(id)) return false;
    this.state.selectedStageId = id;
    saveTourState(this.state);
    return true;
  }

  resetSession() {
    this.sessionClears = {};
  }

  recordAttempt(stageId, { distance = 0, topSpeed = 0, score = 0, maxCombo = 1 } = {}) {
    const id = normalizeStageId(stageId);
    const rec = this.state.stages[id];
    let changed = false;
    if (distance > rec.bestDistance) {
      rec.bestDistance = Math.round(distance);
      changed = true;
    }
    if (topSpeed > rec.bestSpeed) {
      rec.bestSpeed = Math.round(topSpeed);
      changed = true;
    }
    if (score > rec.bestScore) {
      rec.bestScore = Math.round(score);
      changed = true;
    }
    if (maxCombo > rec.bestCombo) {
      rec.bestCombo = maxCombo;
      changed = true;
    }
    if (changed) saveTourState(this.state);
    return changed;
  }

  recordEndlessAttempt(stageId, { distance = 0, topSpeed = 0, score = 0, maxCombo = 1 } = {}) {
    const id = normalizeStageId(stageId);
    const rec = this.state.endless[id];
    let newPb = false;
    const cleanDist = Math.round(distance || 0);
    const cleanSpeed = Math.round(topSpeed || 0);
    const cleanScore = Math.round(score || 0);
    const cleanCombo = Math.max(1, maxCombo || 1);

    if (cleanDist > rec.bestDistance) {
      rec.bestDistance = cleanDist;
      newPb = true;
    }
    if (cleanSpeed > rec.bestSpeed) {
      rec.bestSpeed = cleanSpeed;
      newPb = true;
    }
    if (cleanScore > rec.bestScore) {
      rec.bestScore = cleanScore;
      newPb = true;
    }
    if (cleanCombo > rec.bestCombo) {
      rec.bestCombo = cleanCombo;
    }
    if (newPb) saveTourState(this.state);
    return { newPb };
  }

  recordStageClear(stageId, { runTime = 0, score = 0, topSpeed = 0, maxCombo = 1, distance = 2000 } = {}) {
    const id = normalizeStageId(stageId);
    const meta = this.getStageMeta(id);
    const rec = this.state.stages[id];
    const cleanTime = Number(Math.max(0.1, runTime || 0).toFixed(2));
    const cleanScore = Math.round(score || 0);
    const cleanSpeed = Math.round(topSpeed || 0);
    const cleanCombo = Math.max(1, maxCombo || 1);
    const cleanDist = Math.max(2000, Math.round(distance || 2000));

    let newPb = false;
    if (!rec.cleared || rec.bestTime === null || cleanTime < rec.bestTime) {
      rec.bestTime = cleanTime;
      newPb = true;
    }
    if (cleanScore > rec.bestScore) {
      rec.bestScore = cleanScore;
      newPb = true;
    }
    if (cleanSpeed > rec.bestSpeed) rec.bestSpeed = cleanSpeed;
    if (cleanDist > rec.bestDistance) rec.bestDistance = cleanDist;
    if (cleanCombo > rec.bestCombo) rec.bestCombo = cleanCombo;
    rec.cleared = true;

    const prevMax = this.state.unlockedMax;
    const nextMax = Math.max(prevMax, Math.min(3, meta.stageNum + 1));
    this.state.unlockedMax = nextMax;
    const unlockedNext = nextMax > prevMax;

    this.sessionClears[id] = {
      runTime: cleanTime,
      score: cleanScore,
      topSpeed: cleanSpeed,
      maxCombo: cleanCombo
    };

    saveTourState(this.state);
    return { newPb, unlockedNext };
  }

  getNextStageId(stageId) {
    const id = normalizeStageId(stageId);
    if (id === 'SUNRISE_RIDGE') return 'GLACIER_RIVER';
    if (id === 'GLACIER_RIVER') return 'TWILIGHT_SUMMIT';
    return null;
  }

  getTourSummary() {
    let totalTime = 0;
    let totalScore = 0;
    let peakSpeed = 0;
    let maxCombo = 1;
    let clearedCount = 0;

    for (const st of STAGES) {
      const ses = this.sessionClears[st.id];
      const rec = this.state.stages[st.id];
      if (ses) {
        totalTime += ses.runTime;
        totalScore += ses.score;
        peakSpeed = Math.max(peakSpeed, ses.topSpeed);
        maxCombo = Math.max(maxCombo, ses.maxCombo);
        clearedCount++;
      } else if (rec?.cleared) {
        totalTime += rec.bestTime || 0;
        totalScore += rec.bestScore || 0;
        peakSpeed = Math.max(peakSpeed, rec.bestSpeed || 0);
        maxCombo = Math.max(maxCombo, rec.bestCombo || 1);
        clearedCount++;
      }
    }

    return {
      totalTime: Number(totalTime.toFixed(1)),
      totalScore: Math.round(totalScore),
      peakSpeed: Math.round(peakSpeed),
      maxCombo,
      clearedCount
    };
  }
}
