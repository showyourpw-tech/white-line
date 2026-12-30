const LANG_STORAGE_KEY = 'whiteline_lang_v1';

export function loadLang() {
  try {
    const raw = localStorage.getItem(LANG_STORAGE_KEY);
    return raw === 'EN' ? 'EN' : 'KO';
  } catch {
    return 'KO';
  }
}

export function saveLang(lang) {
  const clean = lang === 'EN' ? 'EN' : 'KO';
  try {
    localStorage.setItem(LANG_STORAGE_KEY, clean);
  } catch {
    // Ignore storage quota or private mode failures
  }
  return clean;
}

export const DICT = {
  KO: {
    // Title
    'mode.tour': '스테이지 투어',
    'mode.endless': '무한 주행',
    'title.play': '플레이',
    'title.bearOn': '곰 추격: ON',
    'title.bearOff': '곰 추격: OFF',
    'title.ghostOn': '고스트: ON',
    'title.ghostOff': '고스트: OFF',
    'title.unlockOn': '전체 해금: ON',
    'title.unlockOff': '전체 해금: OFF',
    'title.help': '조작법',
    'title.tutorial': '튜토리얼',
    'title.hint': 'A/D 카빙 · W 가속 · S 감속 · SPACE 점프 · SHIFT+방향키 트릭 · B 후방 · C 카메라 · R 재시작 · P 일시정지 · M 소리/메뉴',
    'run.hint': 'A/D 카빙 · W 가속 · S 감속 · SPACE 점프 · SHIFT+방향키 트릭 · B 후방 · C 카메라 · P 일시정지',

    // Stage cards & status
    'stage.1.tag': 'STAGE 1',
    'stage.1.name': 'SUNRISE RIDGE',
    'stage.1.sub': '스키 · 황금 설원',
    'stage.2.tag': 'STAGE 2',
    'stage.2.name': 'GLACIER RIVER',
    'stage.2.sub': '스케이트 · 빙하 협곡',
    'stage.3.tag': 'STAGE 3',
    'stage.3.name': 'TWILIGHT SUMMIT',
    'stage.3.sub': '오로라 · 눈/빙판 피날레',
    'stage.locked': '잠김',
    'stage.ready': '준비됨',
    'stage.clearTime': '완주 · {time}초',
    'stage.bestDist': '최고 {dist}M',
    'stage.endlessReady': '무한 준비',
    'stage.endlessBest': '무한 {dist}M',

    // HUD
    'hud.pb': '최고',
    'hud.pts': '점수',
    'hud.boost': '부스트',
    'hud.bear': '곰',
    'hud.rear': '후방',
    'hud.sfx': '소리',
    'hud.goalLeft': '{code} · {remain}M 남음',
    'hud.goalEndless': '무한 · {code}',
    'cam.CHASE': '추격캠',
    'cam.FPV': '고글캠',
    'cam.DRONE': '드론캠',
    'cam.CINEMATIC': '시네마틱',

    // Mobile buttons
    'mobile.slide': '감속',
    'mobile.tuck': '가속',
    'mobile.cam': '캠',
    'mobile.jump': '점프',

    // Interactive 4-step tutorial
    'tut.skip': '건너뛰기',
    'tut.badge': '튜토리얼',
    'tut.check': '✓ 완료!',
    'tut.step1.title': '1단계 · 조향',
    'tut.step1.mobile': '화면 하단 좌우를 터치·드래그하세요',
    'tut.step1.pc': 'A / D 또는 ← / → 키로 좌우 조향하세요',
    'tut.step2.title': '2단계 · 가속',
    'tut.step2.mobile': '왼쪽 가속 버튼을 길게 누르세요',
    'tut.step2.pc': 'W 또는 ↑ 키를 길게 눌러 가속하세요',
    'tut.step3.title': '3단계 · 감속',
    'tut.step3.mobile': '왼쪽 감속 버튼을 눌러 속도를 줄이세요',
    'tut.step3.pc': 'S 또는 ↓ 키를 눌러 감속하세요',
    'tut.step4.title': '4단계 · 점프',
    'tut.step4.mobile': '오른쪽 점프 버튼을 눌러 도약하세요',
    'tut.step4.pc': 'SPACE 키를 눌러 점프하세요',
    'tut.step5.title': '5단계 · 공중 묘기',
    'tut.step5.mobile': '점프 중 좌우 방향키/드래그로 공중 묘기!',
    'tut.step5.pc': '점프 중 좌우 방향키/드래그로 공중 묘기!',
    'tut.trickSuccess': '묘기 성공! +{pts}',
    'tut.readyTitle': '튜토리얼 완료!',
    'tut.readyBtn': '준비 완료! 본 게임 시작',
    'tut.autoStart': '{sec}초 후 자동 시작',
    'tut.menuBtn': '메인 메뉴',

    // Stage intro banner
    'intro.stageKicker': '스테이지 {num}',
    'intro.endlessKicker': '무한 주행',

    // Callouts & Trick banners
    'callout.bearOn': '곰 추격 켜짐',
    'callout.bearOff': '곰 추격 꺼짐',
    'callout.ghostOn': '고스트 켜짐',
    'callout.ghostOff': '고스트 꺼짐',
    'callout.unlockOn': '전체 스테이지 해금',
    'callout.unlockOff': '순차 해금 모드',
    'callout.soundOn': '사운드 켜짐',
    'callout.soundOff': '사운드 꺼짐',
    'callout.endlessMode': '무한 주행 시작',
    'callout.clearPrev': '이전 스테이지를 먼저 완주하세요',
    'callout.cleanLanding': '클린 랜딩',
    'callout.gate': '게이트!  x{combo}  +{pts}',
    'callout.nearMiss': '니어 미스  x{combo}  +{pts}',
    'callout.nearMissNoPts': '니어 미스  x{combo}',
    'callout.milestone': '{dist}M 돌파!',
    'trick.air': '에어  +{pts}',
    'trick.stomp': '완벽 착지!  +{pts}',
    'trick.sketchy': '불안정 착지',
    'trick.spinL': '좌 360° 스핀',
    'trick.spinR': '우 360° 스핀',
    'trick.grab': '스키 그랩',
    'trick.backflip': '백플립',

    // Pause
    'pause.title': '일시정지',
    'pause.controls': '조작법',
    'pause.resume': '계속하기',
    'pause.restart': '재시작 (R)',
    'pause.menu': '메인 메뉴 (M)',
    'pause.hint': 'P / ESC 계속 · R 재시작 · M 메인 메뉴',

    // Finish / Crash
    'finish.stageClear': '스테이지 {num} 클리어',
    'finish.tourComplete': '투어 완주!',
    'finish.newPb': '신기록!',
    'finish.tourLabel': '3스테이지 투어 합산',
    'finish.nextStage': '다음 스테이지',
    'finish.retry': '다시 도전',
    'finish.playAgain': '처음부터 다시',
    'finish.endless': '무한 주행 계속',
    'finish.menu': '메인 메뉴 (M)',
    'crash.bearCaught': '곰에게 잡혔습니다!',
    'crash.retry': 'R / 탭하여 다시 도전',
    'crash.menu': '메인 메뉴 (M / ESC)',
    'stat.pts': '점수',
    'stat.top': '최고속',
    'stat.max': '최대 콤보',
    'stat.time': '시간',
    'stat.peak': '최고속',
    'unit.sec': '초',

    // Controls / How to Play Modal
    'controls.title': '조작법 및 가이드',
    'controls.secKeys': '조작키',
    'controls.secStages': '3단계 스테이지 & 모드',
    'controls.secRules': '게이트 · 트릭 · 고스트',
    'controls.k.carve': '또는 ←/→ 카빙 · 공중 360° 스핀',
    'controls.k.tuck': '가속 · 공중 그랩',
    'controls.k.slide': '감속 (브레이크 · 타이트 턴)',
    'controls.k.jump': '점프 (공중 홀드: 그랩)',
    'controls.k.trick': '백플립 · 스핀 · 그랩',
    'controls.k.cam': '카메라 전환 (추격 / 고글 / 드론 / 시네마틱)',
    'controls.k.rear': '후방 시점 (누르는 동안)',
    'controls.k.pause': '일시정지 / 종료 시 메인 메뉴',
    'controls.k.restart': '재시작 / 소리 · 메인 메뉴',
    'controls.s1.desc': '스키 / 황금빛 아침 설원 2,000m (입문·리듬)',
    'controls.s2.desc': '아이스 스케이트 자동 전환 / 빙하 강·폭포 협곡 2,000m (스피드·드리프트)',
    'controls.s3.desc': '스키·빙판 하이브리드 / 석양~오로라 눈보라 2,000m (피날레)',
    'controls.mode.tour': 'STAGE TOUR: 각 스테이지 2,000m 결승선을 통과해 순서대로 해금하는 완주형 모드입니다.',
    'controls.mode.endless': 'ENDLESS: 해금 없이 처음부터 거리 제한 없이 바이옴이 순환되는 무한 주행 모드입니다 (PB·고스트 별도 저장).',
    'controls.tip.gates': 'SLALOM GATES: 빨강/파랑 깃발 게이트를 통과하면 콤보 상승, PTS 보상, 짧은 BOOST 게이지가 충전됩니다.',
    'controls.tip.tricks': 'AIR TRICKS: 공중에서 A/D를 길게 누르면 360° 스핀, W / Space는 그랩! 자세를 맞춰 착지하면 클린 랜딩 부스트가 발동됩니다.',
    'controls.tip.ghost': 'GHOST REPLAY: 고스트 ON/OFF로 모드·코스별 최고 기록(PB) 푸른 잔상 캐릭터와 실시간으로 기록 경쟁할 수 있습니다.',
    'controls.done': '확인',

    // Biome names
    'biome.SUNRISE RIDGE': '선라이즈 릿지',
    'biome.ALPINE RIDGE': '알파인 릿지',
    'biome.PINE FOREST': '파인 포레스트',
    'biome.BLIZZARD CANYON': '블리자드 캐년',
    'biome.HIGH CHUTE': '하이 슈트',
    'biome.GLACIER RIVER': '글래시어 리버',
    'biome.MISTY GORGE': '미스티 고지',
    'biome.CRIMSON CANYON': '크림슨 캐년',
    'biome.AURORA GLACIER': '오로라 글래시어',
    'biome.CRIMSON DUSK': '크림슨 더스크',
    'biome.AURORA RIDGE': '오로라 릿지',
    'biome.POLAR STORM': '폴라 스톰',
    'biome.SUMMIT DESCENT': '서밋 디센트',
    'biome.GOLDEN POWDER': '골든 파우더',
    'biome.BLIZZARD GLADE': '블리자드 글레이드',
    'biome.SUNRISE DROP': '선라이즈 드롭',
    'biome.TWILIGHT RUSH': '트와일라잇 러시'
  },

  EN: {
    // Title
    'mode.tour': 'STAGE TOUR',
    'mode.endless': 'ENDLESS',
    'title.play': 'PLAY',
    'title.bearOn': 'BEAR CHASE: ON',
    'title.bearOff': 'BEAR CHASE: OFF',
    'title.ghostOn': 'GHOST: ON',
    'title.ghostOff': 'GHOST: OFF',
    'title.unlockOn': 'ALL UNLOCK: ON',
    'title.unlockOff': 'ALL UNLOCK: OFF',
    'title.help': 'HOW TO PLAY',
    'title.tutorial': 'TUTORIAL',
    'title.hint': 'A/D CARVE · W BOOST · S BRAKE · SPACE JUMP · SHIFT+DIR TRICK · B REAR · C CAM · R RESET · P PAUSE · M SFX/MENU',
    'run.hint': 'A/D CARVE · W BOOST · S BRAKE · SPACE JUMP · SHIFT+DIR TRICK · B REAR · C CAM · P PAUSE',

    // Stage cards & status
    'stage.1.tag': 'STAGE 1',
    'stage.1.name': 'SUNRISE RIDGE',
    'stage.1.sub': 'SKIS · ALPINE',
    'stage.2.tag': 'STAGE 2',
    'stage.2.name': 'GLACIER RIVER',
    'stage.2.sub': 'SKATES · CANYON',
    'stage.3.tag': 'STAGE 3',
    'stage.3.name': 'TWILIGHT SUMMIT',
    'stage.3.sub': 'AURORA · FINALE',
    'stage.locked': 'LOCKED',
    'stage.ready': 'READY',
    'stage.clearTime': 'CLEAR · {time}S',
    'stage.bestDist': 'BEST {dist}M',
    'stage.endlessReady': 'ENDLESS READY',
    'stage.endlessBest': 'ENDLESS {dist}M',

    // HUD
    'hud.pb': 'PB',
    'hud.pts': 'PTS',
    'hud.boost': 'BOOST',
    'hud.bear': 'BEAR',
    'hud.rear': 'REAR',
    'hud.sfx': 'SFX',
    'hud.goalLeft': '{code} · {remain}M LEFT',
    'hud.goalEndless': '{code} · ENDLESS',
    'cam.CHASE': 'CHASE',
    'cam.FPV': 'FPV',
    'cam.DRONE': 'DRONE',
    'cam.CINEMATIC': 'CINEMATIC',

    // Mobile buttons
    'mobile.slide': 'BRAKE',
    'mobile.tuck': 'BOOST',
    'mobile.cam': 'CAM',
    'mobile.jump': 'JUMP',

    // Interactive 4-step tutorial
    'tut.skip': 'SKIP',
    'tut.badge': 'TUTORIAL',
    'tut.check': '✓ NICE!',
    'tut.step1.title': 'STEP 1 · STEER',
    'tut.step1.mobile': 'Tap or drag bottom left & right to steer',
    'tut.step1.pc': 'Press A / D or ← / → to steer left & right',
    'tut.step2.title': 'STEP 2 · BOOST',
    'tut.step2.mobile': 'Hold the left BOOST button to speed up',
    'tut.step2.pc': 'Hold W or ↑ to boost your speed',
    'tut.step3.title': 'STEP 3 · BRAKE',
    'tut.step3.mobile': 'Hold the left BRAKE button to slow down',
    'tut.step3.pc': 'Hold S or ↓ to brake and slow down',
    'tut.step4.title': 'STEP 4 · JUMP',
    'tut.step4.mobile': 'Tap the right JUMP button to leap',
    'tut.step4.pc': 'Press SPACE to jump',
    'tut.step5.title': 'STEP 5 · AIR TRICK',
    'tut.step5.mobile': 'Steer mid-air after jumping for tricks!',
    'tut.step5.pc': 'Steer mid-air after jumping for tricks!',
    'tut.trickSuccess': 'TRICK! +{pts}',
    'tut.readyTitle': 'TUTORIAL COMPLETE!',
    'tut.readyBtn': 'READY! START GAME',
    'tut.autoStart': 'Starting in {sec}s...',
    'tut.menuBtn': 'MAIN MENU',

    // Stage intro banner
    'intro.stageKicker': 'STAGE {num}',
    'intro.endlessKicker': 'ENDLESS MODE',

    // Callouts & Trick banners
    'callout.bearOn': 'BEAR CHASE ON',
    'callout.bearOff': 'BEAR CHASE OFF',
    'callout.ghostOn': 'GHOST ON',
    'callout.ghostOff': 'GHOST OFF',
    'callout.unlockOn': 'ALL STAGES UNLOCKED',
    'callout.unlockOff': 'PROGRESSION LOCK ON',
    'callout.soundOn': 'SOUND ON',
    'callout.soundOff': 'SOUND OFF',
    'callout.endlessMode': 'ENDLESS MODE',
    'callout.clearPrev': 'CLEAR PREVIOUS STAGE',
    'callout.cleanLanding': 'CLEAN LANDING',
    'callout.gate': 'GATE!  x{combo}  +{pts}',
    'callout.nearMiss': 'NEAR MISS  x{combo}  +{pts}',
    'callout.nearMissNoPts': 'NEAR MISS  x{combo}',
    'callout.milestone': '{dist}M MARK!',
    'trick.air': 'AIR  +{pts}',
    'trick.stomp': 'STOMP!  +{pts}',
    'trick.sketchy': 'SKETCHY',
    'trick.spinL': '360 SPIN L',
    'trick.spinR': '360 SPIN R',
    'trick.grab': 'SKI GRAB',
    'trick.backflip': 'BACKFLIP',

    // Pause
    'pause.title': 'PAUSED',
    'pause.controls': 'CONTROLS',
    'pause.resume': 'RESUME',
    'pause.restart': 'RESTART (R)',
    'pause.menu': 'MAIN MENU (M)',
    'pause.hint': 'P / ESC RESUME · R RESTART · M MAIN MENU',

    // Finish / Crash
    'finish.stageClear': 'STAGE {num} CLEAR',
    'finish.tourComplete': 'TOUR COMPLETE',
    'finish.newPb': 'NEW PB',
    'finish.tourLabel': '3-STAGE TOUR TOTAL',
    'finish.nextStage': 'NEXT STAGE',
    'finish.retry': 'RETRY',
    'finish.playAgain': 'PLAY AGAIN',
    'finish.endless': 'ENDLESS MODE',
    'finish.menu': 'MAIN MENU (M)',
    'crash.bearCaught': 'CAUGHT BY BEAR',
    'crash.retry': 'R / TAP TO DROP AGAIN',
    'crash.menu': 'MAIN MENU (M / ESC)',
    'stat.pts': 'PTS',
    'stat.top': 'TOP',
    'stat.max': 'MAX',
    'stat.time': 'TIME',
    'stat.peak': 'PEAK',
    'unit.sec': 'S',

    // Controls / How to Play Modal
    'controls.title': 'HOW TO PLAY',
    'controls.secKeys': 'CONTROLS',
    'controls.secStages': '3 STAGES & MODES',
    'controls.secRules': 'GATES · TRICKS · GHOST',
    'controls.k.carve': 'or ←/→ Carve · Hold in air for 360° Spin',
    'controls.k.tuck': 'Boost accelerate · Air Grab',
    'controls.k.slide': 'Brake (decelerate & tight turns)',
    'controls.k.jump': 'Jump (hold in air: Grab)',
    'controls.k.trick': 'Backflip · Spin · Grab',
    'controls.k.cam': 'Camera (CHASE / FPV / DRONE / CINEMATIC)',
    'controls.k.rear': 'Hold to look back',
    'controls.k.pause': 'Pause / Main Menu on summary',
    'controls.k.restart': 'Restart / SFX · Main Menu',
    'controls.s1.desc': 'Skis / Golden morning alpine snow 2,000m (Flow & rhythm)',
    'controls.s2.desc': 'Auto Ice Skates / Frozen river & waterfall canyon 2,000m (Speed & drift)',
    'controls.s3.desc': 'Ski & ice hybrid / Dusk-to-aurora blizzard 2,000m (Finale)',
    'controls.mode.tour': 'STAGE TOUR: Reach each 2,000m basecamp finish to unlock the next stage in sequence.',
    'controls.mode.endless': 'ENDLESS: Open immediately with infinite looping biomes (separate PB & Ghost saved).',
    'controls.tip.gates': 'SLALOM GATES: Pass through red/blue flag gates for combo, PTS, and a short BOOST charge.',
    'controls.tip.tricks': 'AIR TRICKS: Hold A/D airborne for 360° SPIN, W or Space for GRAB. Land aligned for CLEAN LANDING boost.',
    'controls.tip.ghost': 'GHOST REPLAY: Toggle GHOST ON/OFF to race your translucent cyan PB replay per stage and mode.',
    'controls.done': 'GOT IT',

    // Biome names
    'biome.SUNRISE RIDGE': 'SUNRISE RIDGE',
    'biome.ALPINE RIDGE': 'ALPINE RIDGE',
    'biome.PINE FOREST': 'PINE FOREST',
    'biome.BLIZZARD CANYON': 'BLIZZARD CANYON',
    'biome.HIGH CHUTE': 'HIGH CHUTE',
    'biome.GLACIER RIVER': 'GLACIER RIVER',
    'biome.MISTY GORGE': 'MISTY GORGE',
    'biome.CRIMSON CANYON': 'CRIMSON CANYON',
    'biome.AURORA GLACIER': 'AURORA GLACIER',
    'biome.CRIMSON DUSK': 'CRIMSON DUSK',
    'biome.AURORA RIDGE': 'AURORA RIDGE',
    'biome.POLAR STORM': 'POLAR STORM',
    'biome.SUMMIT DESCENT': 'SUMMIT DESCENT',
    'biome.GOLDEN POWDER': 'GOLDEN POWDER',
    'biome.BLIZZARD GLADE': 'BLIZZARD GLADE',
    'biome.SUNRISE DROP': 'SUNRISE DROP',
    'biome.TWILIGHT RUSH': 'TWILIGHT RUSH'
  }
};

export function t(lang, key, vars = null) {
  const table = DICT[lang === 'EN' ? 'EN' : 'KO'] || DICT.KO;
  let str = table[key] ?? DICT.EN[key] ?? key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      str = str.replaceAll(`{${k}}`, String(v));
    }
  }
  return str;
}

export function localizeBiomeName(lang, biomeName) {
  if (!biomeName) return '';
  return t(lang, `biome.${biomeName}`) === `biome.${biomeName}`
    ? biomeName
    : t(lang, `biome.${biomeName}`);
}

export function localizeCameraMode(lang, mode) {
  const key = `cam.${mode}`;
  const res = t(lang, key);
  return res === key ? mode : res;
}

export function localizeStageMeta(lang, stageMeta) {
  if (!stageMeta) return { name: '', sub: '', tag: '' };
  const n = stageMeta.stageNum || 1;
  return {
    tag: t(lang, `stage.${n}.tag`),
    name: t(lang, `stage.${n}.name`),
    sub: t(lang, `stage.${n}.sub`)
  };
}

export function localizeTrickName(lang, rawName) {
  if (!rawName) return '';
  const up = rawName.toUpperCase();
  if (up.includes('BACKFLIP')) return t(lang, 'trick.backflip');
  if (up.includes('GRAB')) return t(lang, 'trick.grab');
  if (up.includes('SPIN') && up.includes('L')) return t(lang, 'trick.spinL');
  if (up.includes('SPIN')) return t(lang, 'trick.spinR');
  return rawName;
}
