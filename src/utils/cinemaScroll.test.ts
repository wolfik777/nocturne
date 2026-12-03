import test from 'node:test';
import assert from 'node:assert/strict';
import { AUDIO_ARCHIVE, TWITCH_GAMES } from '../data/archiveManifest';
import {
  ACTIVE_CINEMA_FRAMES,
  CINEMA_FRAME_COUNT,
  EXCLUDED_BLINK_FRAMES,
  computeAuthorCrownStoryStage,
  computeCinemaStage,
  computeFinaleDiveStage,
  computeOrbitItemPose,
  computeShortestOrbitTarget,
  computeVoiceWheelStage,
  filterAudioArchive,
  filterGamesRoster,
  formatTimecode24fps,
  getCinemaFrameUrl,
  getScheduleSlotForWeekday,
  mapScrollToVideoProgress,
  resolveActiveArchiveSection,
  resolveFrameIndex,
  resolveFrontOrbitIndex,
  stepInertialOrbit,
} from './cinemaScroll';

test('formatTimecode24fps renders accurate HH:MM:SS:FF frames at 24fps', () => {
  assert.equal(formatTimecode24fps(0), '00:00:00:00');
  assert.equal(formatTimecode24fps(1.5), '00:00:01:12');
  assert.equal(formatTimecode24fps(65.25), '00:01:05:06');
  assert.equal(formatTimecode24fps(-4), '00:00:00:00');
});

test('resolveFrameIndex restores Ace pendant and watch/rings tail while excluding closed-eye blink frames 8..11', () => {
  assert.equal(ACTIVE_CINEMA_FRAMES.length, CINEMA_FRAME_COUNT - EXCLUDED_BLINK_FRAMES.size);
  assert.equal(ACTIVE_CINEMA_FRAMES.length, 136);
  for (let i = 0; i <= 500; i++) {
    const idx = resolveFrameIndex(i / 500);
    assert.equal(
      EXCLUDED_BLINK_FRAMES.has(idx),
      false,
      `Excluded blink frame ${idx} appeared at progress ${i / 500}`,
    );
  }
  // Ace pendant frames (44..95) and final watch/rings frames (118..139) must be active
  assert.ok(ACTIVE_CINEMA_FRAMES.includes(64), 'Ace pendant frame idx 64 must be active');
  assert.ok(ACTIVE_CINEMA_FRAMES.includes(84), 'Pendant-to-hand pan frame idx 84 must be active');
  assert.ok(ACTIVE_CINEMA_FRAMES.includes(124), 'Watch & rings frame idx 124 must be active');
  assert.ok(ACTIVE_CINEMA_FRAMES.includes(139), 'Final frame idx 139 must be active');

  assert.equal(resolveFrameIndex(0), 0);
  assert.equal(resolveFrameIndex(1), 139);
  assert.equal(getCinemaFrameUrl(0), '/assets/cinema/frames/f_001.webp');
  assert.equal(getCinemaFrameUrl(64), '/assets/cinema/frames/f_065.webp');
  assert.equal(getCinemaFrameUrl(139), '/assets/cinema/frames/f_140.webp');
});

test('mapScrollToVideoProgress is monotonic with two deliberate slow-mo lingers (Ace pendant + watch & 3 rings)', () => {
  let prev = -1;
  for (let i = 0; i <= 200; i++) {
    const val = mapScrollToVideoProgress(i / 200);
    assert.ok(val >= prev, `expected monotonic increase at i=${i}`);
    prev = val;
  }
  assert.equal(mapScrollToVideoProgress(0), 0);

  // Slow-mo #1: Ace pendant range
  const midPendant = computeCinemaStage(0.25);
  assert.ok(
    midPendant.frameIndex >= 50 && midPendant.frameIndex <= 82,
    `Expected Ace pendant range at p=0.25, got frameIndex=${midPendant.frameIndex}`,
  );
  // Slow-mo #2: Watch & 3 rings range
  const midRings = computeCinemaStage(0.45);
  assert.ok(
    midRings.frameIndex >= 100 && midRings.frameIndex <= 134,
    `Expected Watch & 3 rings range at p=0.45, got frameIndex=${midRings.frameIndex}`,
  );

  // Verify BOTH slow-mo segments scroll noticeably slower than gaze (0.09..0.17)
  const gazeSpeed = (mapScrollToVideoProgress(0.17) - mapScrollToVideoProgress(0.09)) / (0.17 - 0.09);
  const pendantSpeed =
    (mapScrollToVideoProgress(0.325) - mapScrollToVideoProgress(0.17)) / (0.325 - 0.17);
  const ringsSpeed =
    (mapScrollToVideoProgress(0.52) - mapScrollToVideoProgress(0.375)) / (0.52 - 0.375);
  assert.ok(
    pendantSpeed < gazeSpeed * 0.5,
    `Expected Ace pendant speed (${pendantSpeed.toFixed(2)}) < 50% of gaze (${gazeSpeed.toFixed(2)})`,
  );
  assert.ok(
    ringsSpeed < gazeSpeed * 0.5,
    `Expected Rings speed (${ringsSpeed.toFixed(2)}) < 50% of gaze (${gazeSpeed.toFixed(2)})`,
  );
  assert.equal(mapScrollToVideoProgress(0.8), 1);
});

test('computeCinemaStage starts light with hidden TopBar, pulls into 3D crystal, holds News, then flies through parting crystals', () => {
  // 1. Opening screen: light studio hero, TopBar cleanly hidden, no News, no crystal
  const rest = computeCinemaStage(0);
  assert.equal(rest.phase, 0);
  assert.equal(rest.isHeaderRevealed, false);
  assert.equal(rest.isLightStage, true);
  assert.equal(rest.photo1Opacity, 1);
  assert.equal(rest.photo1Blur, 0);
  assert.equal(rest.darknessProgress, 0);
  assert.equal(rest.ambientRubyProgress, 0);
  assert.equal(rest.videoOpacity, 0);
  assert.equal(rest.crystalPresence, 0);
  assert.equal(rest.crystalFlyOutProgress, 0);
  assert.equal(rest.newsTitleOpacity, 0);

  // 2. Zero double exposure between Photo 1 and Video; darkness stays monotonic
  let prevDarkness = -1;
  for (let i = 0; i <= 200; i++) {
    const s = computeCinemaStage(i / 200);
    assert.ok(
      !(s.photo1Opacity > 0 && s.videoOpacity > 0),
      `Photo 1 (${s.photo1Opacity}) and Video (${s.videoOpacity}) overlapped at p=${s.progress}`,
    );
    assert.ok(s.darknessProgress >= prevDarkness, `darknessProgress dipped at p=${s.progress}`);
    prevDarkness = s.darknessProgress;
  }
  const bridge = computeCinemaStage(0.087);
  assert.equal(bridge.photo1Opacity, 0);
  assert.equal(bridge.videoOpacity, 0);
  assert.equal(bridge.darknessProgress, 0);
  assert.equal(bridge.isLightStage, true);
  assert.equal(bridge.isHeaderRevealed, false);
  assert.ok(bridge.transitionMistOpacity > 0.4);

  const afterPhoto1 = computeCinemaStage(0.095);
  assert.equal(afterPhoto1.photo1Opacity, 0);
  assert.equal(afterPhoto1.darknessProgress, 0);
  assert.equal(afterPhoto1.isLightStage, true);
  assert.equal(afterPhoto1.isHeaderRevealed, true);

  // 3. Gradual light-to-dark page transition across Ace pendant -> watch & ruby ambient bloom
  const atPendant = computeCinemaStage(0.32);
  assert.ok(atPendant.darknessProgress > 0.15 && atPendant.darknessProgress < 0.65);

  const atRings = computeCinemaStage(0.45);
  assert.ok(atRings.ambientRubyProgress > 0.4 && atRings.ambientRubyProgress < 0.9);

  // 4. Camera pullback seamlessly hands off into centered 3D crystal reflection (p = 0.56)
  const pullbackMid = computeCinemaStage(0.56);
  assert.equal(pullbackMid.phase, 2);
  assert.equal(pullbackMid.isLightStage, false);
  assert.ok(pullbackMid.crystalPullbackProgress > 0.35 && pullbackMid.crystalPullbackProgress < 0.85);
  assert.equal(pullbackMid.crystalPresence, 1);
  assert.equal(pullbackMid.crystalSplitProgress, 0);
  assert.equal(pullbackMid.isHeaderRevealed, true);

  // 5. CRITICAL INVARIANT: News stays hidden while crystals separate
  for (let i = 0; i <= 400; i++) {
    const s = computeCinemaStage(i / 400);
    if (s.crystalSplitProgress < 1) {
      assert.equal(
        s.newsTitleOpacity,
        0,
        `News appeared too early (split=${s.crystalSplitProgress} at p=${s.progress})`,
      );
    }
  }

  // 6. News hold: crystals settled still, centered «Новости» fully visible & sharp
  const newsHold = computeCinemaStage(0.79);
  assert.equal(newsHold.isHeaderRevealed, true);
  assert.equal(newsHold.darknessProgress, 1);
  assert.equal(newsHold.crystalSplitProgress, 1);
  assert.equal(newsHold.splitCrystalsOpacity, 1);
  assert.equal(newsHold.crystalFlyOutProgress, 0);
  assert.equal(newsHold.newsTitleOpacity, 1);
  assert.equal(newsHold.newsTitleBlur, 0);

  // 7. Block 3 Slow, Deep Fly-Through Exit: crystals sweep past camera lens & News dissolves in blur
  const midFlyOut = computeCinemaStage(0.905);
  assert.ok(midFlyOut.crystalFlyOutProgress > 0.35 && midFlyOut.crystalFlyOutProgress < 0.7);
  assert.ok(midFlyOut.newsTitleBlur > 6);
  assert.ok(midFlyOut.newsTitleScale > 1.1);

  const endFlyOut = computeCinemaStage(1.0);
  assert.equal(endFlyOut.crystalFlyOutProgress, 1);
  assert.equal(endFlyOut.newsTitleOpacity, 0);
  assert.equal(endFlyOut.splitCrystalsOpacity, 0);
});

test('filterAudioArchive filters accurately by creative audio role', () => {
  assert.equal(filterAudioArchive(AUDIO_ARCHIVE, 'Все').length, 4);
  const voiceTracks = filterAudioArchive(AUDIO_ARCHIVE, 'Озвучка');
  assert.equal(voiceTracks.length, 2);
  assert.ok(voiceTracks.every((t) => t.role === 'Озвучка'));
});

test('filterGamesRoster filters by genre and minimum GTA star rating', () => {
  assert.equal(filterGamesRoster(TWITCH_GAMES, 'Все', 1).length, 4);
  assert.equal(filterGamesRoster(TWITCH_GAMES, 'Все', 5).length, 2);
  assert.equal(filterGamesRoster(TWITCH_GAMES, 'Хорроры', 1).length, 2);
});

test('resolveActiveArchiveSection handles scroll positions and bottom edge case', () => {
  const sections = [
    { id: 'intro', top: 0 },
    { id: 'audio', top: 2800 },
    { id: 'twitch', top: 3700 },
    { id: 'channels', top: 4800 },
  ];
  assert.equal(resolveActiveArchiveSection(sections, 0, 900), 'intro');
  assert.equal(resolveActiveArchiveSection(sections, 2700, 900), 'audio');
  assert.equal(resolveActiveArchiveSection(sections, 3500, 900, true), 'channels');
});

test('getScheduleSlotForWeekday maps every weekday cleanly', () => {
  assert.equal(getScheduleSlotForWeekday(1), 0);
  assert.equal(getScheduleSlotForWeekday(4), 1);
  assert.equal(getScheduleSlotForWeekday(5), 2);
  assert.equal(getScheduleSlotForWeekday(0), 3);
});

test('computeVoiceWheelStage emerges out of Z-depth, scrolls 3 reels with dark pauses, then disperses upward', () => {
  const pre = computeVoiceWheelStage(0);
  assert.equal(pre.stageOpacity, 0);
  assert.ok(pre.stageScale < 0.75);
  assert.ok(pre.stageBlur > 12);

  const arriving = computeVoiceWheelStage(0.08);
  assert.ok(arriving.stageOpacity > 0.5 && arriving.stageOpacity < 1);
  assert.ok(arriving.stageScale > 0.85 && arriving.stageScale < 1);
  assert.ok(arriving.stageBlur > 2 && arriving.stageBlur < 12);

  const r0 = computeVoiceWheelStage(0.25);
  assert.equal(r0.stageOpacity, 1);
  assert.equal(r0.stageScale, 1);
  assert.equal(r0.stageBlur, 0);
  assert.equal(r0.activeIndex, 0);
  assert.equal(r0.opacity, 1);
  assert.equal(r0.isInDarkPause, false);

  const pause01 = computeVoiceWheelStage(0.43);
  assert.equal(pause01.opacity, 0);
  assert.equal(pause01.isInDarkPause, true);

  const r1 = computeVoiceWheelStage(0.58);
  assert.equal(r1.activeIndex, 1);
  assert.equal(r1.opacity, 1);
  assert.equal(r1.isInDarkPause, false);

  const pause12 = computeVoiceWheelStage(0.72);
  assert.equal(pause12.opacity, 0);
  assert.equal(pause12.isInDarkPause, true);

  const r2 = computeVoiceWheelStage(0.85);
  assert.equal(r2.activeIndex, 2);
  assert.equal(r2.opacity, 1);
  assert.equal(r2.exitProgress, 0);
  assert.equal(r2.isInDarkPause, false);

  const exiting = computeVoiceWheelStage(0.95);
  assert.ok(exiting.exitProgress > 0.3 && exiting.exitProgress < 0.8);
  assert.ok(exiting.exitLiftY < -15);
  assert.ok(exiting.stageOpacity < 0.8);

  const done = computeVoiceWheelStage(1);
  assert.equal(done.exitProgress, 1);
  assert.equal(done.stageOpacity, 0);
  assert.equal(done.isInDarkPause, true);
});

test('computeAuthorCrownStoryStage splits centered Act 0 title left/right, rises 3D sheet in Act 1, and sweeps 3D titanium crown in Act 2', () => {
  let prevCrown = -1;
  for (let i = 0; i <= 200; i++) {
    const s = computeAuthorCrownStoryStage(i / 200);
    assert.ok(s.crownProgress >= prevCrown, `crownProgress regressed at i=${i}`);
    prevCrown = s.crownProgress;
  }

  const start = computeAuthorCrownStoryStage(0);
  assert.equal(start.stageOpacity, 0);
  assert.equal(start.act0Opacity, 0);
  assert.equal(start.act1Opacity, 0);
  assert.equal(start.crownOpacity, 0);

  // Act 0 settled dead-center (split offsets === 0)
  const act0 = computeAuthorCrownStoryStage(0.2);
  assert.equal(act0.stageOpacity, 1);
  assert.equal(act0.activeChapter, 0);
  assert.equal(act0.act0Opacity, 1);
  assert.equal(act0.act0LeftSplitX, 0);
  assert.equal(act0.act0RightSplitX, 0);
  assert.equal(act0.act0SubOpacity, 1);

  // Act 0 -> 1 split transition: upper word parts LEFT (-X), lower word parts RIGHT (+X)
  const midSplit = computeAuthorCrownStoryStage(0.32);
  assert.ok(midSplit.act0LeftSplitX < -40);
  assert.ok(midSplit.act0RightSplitX > 40);
  assert.equal(midSplit.act0LeftSplitX, -midSplit.act0RightSplitX);

  // Act 1 entering: header descends from above, 3D titanium timepiece rises & twists from below
  const act1Enter = computeAuthorCrownStoryStage(0.4);
  assert.equal(act1Enter.activeChapter, 1);
  assert.ok(act1Enter.act1HeaderY < -4);
  assert.ok(act1Enter.act1SheetY > 10);
  assert.ok(act1Enter.act1SheetRotateX > 1);
  assert.ok(act1Enter.act1ClockRotateDeg < -1);

  // Act 1 settled cleanly at center
  const act1 = computeAuthorCrownStoryStage(0.5);
  assert.equal(act1.activeChapter, 1);
  assert.equal(act1.act1Opacity, 1);
  assert.equal(act1.act1HeaderY, 0);
  assert.equal(act1.act1SheetY, 0);
  assert.equal(act1.act1SheetRotateX, 0);
  assert.equal(act1.act1ClockRotateDeg, 0);

  // Act 2 sweeping: 3D Titanium Crown glides in from side with slight downward inclination
  const act2Enter = computeAuthorCrownStoryStage(0.7);
  assert.equal(act2Enter.activeChapter, 2);
  assert.ok(act2Enter.crownOpacity > 0.45);
  assert.ok(act2Enter.crownOffsetX < -15);
  assert.ok(act2Enter.crownOffsetY < -5);
  assert.ok(act2Enter.act2TextOffsetX > 5);

  // Act 2 Finale settled cleanly before tail downward-dive exit
  const act2Done = computeAuthorCrownStoryStage(0.84);
  assert.equal(act2Done.activeChapter, 2);
  assert.equal(act2Done.crownProgress, 1);
  assert.equal(act2Done.crownOpacity, 1);
  assert.equal(act2Done.crownOffsetX, 0);
  assert.equal(act2Done.crownOffsetY, 0);
  assert.equal(act2Done.crownRotateDeg, 0);
  assert.equal(act2Done.act2TextOpacity, 1);
  assert.equal(act2Done.act2TextOffsetX, 0);
  assert.equal(act2Done.act2DiveOpacity, 1);
  assert.equal(act2Done.act2DiveExitY, 0);

  // Act 2 tail downward-dive handoff lifts upward smoothly
  const act2Tail = computeAuthorCrownStoryStage(0.97);
  assert.ok(act2Tail.act2DiveExitY < -35);
  assert.ok(act2Tail.act2DiveOpacity < 0.5);
});

test('computeFinaleDiveStage plunges downward, shimmers & parts dual stars, then reveals close-up hero and 3D orbit', () => {
  const start = computeFinaleDiveStage(0);
  assert.equal(start.stageOpacity, 0);
  assert.equal(start.authorOpacity, 0);
  assert.equal(start.orbitPresence, 0);
  assert.equal(start.isOrbitInteractive, false);

  // Mid-dive: speed streaks active, both stars brightly shimmering & starting to split outward
  const midDive = computeFinaleDiveStage(0.32);
  assert.equal(midDive.stageOpacity, 1);
  assert.ok(midDive.diveStreakOpacity > 0.7);
  assert.ok(midDive.starsOpacity > 0.9);
  assert.ok(midDive.starShimmerProgress > 0.4);
  assert.ok(midDive.starSplitProgress > 0.05 && midDive.starSplitProgress < 0.5);
  assert.equal(midDive.authorOpacity, 0);

  // Hero emerging while stars have parted to screen edges
  const emerging = computeFinaleDiveStage(0.56);
  assert.ok(emerging.starSplitProgress > 0.75);
  assert.ok(emerging.authorOpacity > 0.5);
  assert.ok(emerging.authorLiftY > 10 && emerging.authorLiftY < 95);
  assert.ok(emerging.orbitPresence > 0.01 && emerging.orbitPresence < 0.5);

  // Settled interactive finale
  const settled = computeFinaleDiveStage(0.95);
  assert.equal(settled.stageOpacity, 1);
  assert.equal(settled.diveStreakOpacity, 0);
  assert.equal(settled.starSplitProgress, 1);
  assert.equal(settled.authorOpacity, 1);
  assert.equal(settled.authorLiftY, 0);
  assert.equal(settled.authorScale, 1);
  assert.equal(settled.orbitPresence, 1);
  assert.equal(settled.orbitIntroAngle, 0);
  assert.equal(settled.uiOpacity, 1);
  assert.equal(settled.isOrbitInteractive, true);
});

test('3D social orbit math splits z-index around author, finds front item, and computes shortest rotation arc', () => {
  // Item 0 at angle 0 is dead front-center (in front of author zIndex 20, lower chest y > 0)
  const frontPose = computeOrbitItemPose(0, 0, 7, 320, 160);
  assert.equal(frontPose.x, 0);
  assert.equal(frontPose.y, 160);
  assert.equal(frontPose.z, 1);
  assert.equal(frontPose.isFront, true);
  assert.ok(frontPose.zIndex > 20);

  // Opposite side (angle PI) is directly behind/above head (behind author zIndex 20, y < 0)
  const backPose = computeOrbitItemPose(0, Math.PI, 7, 320, 160);
  assert.equal(backPose.z, -1);
  assert.equal(backPose.isFront, false);
  assert.ok(backPose.zIndex < 20);
  assert.ok(backPose.y < 0);
  assert.ok(backPose.scale < frontPose.scale);

  // Shortest rotation arc brings any clicked icon smoothly into front-center spotlight
  for (let idx = 0; idx < 7; idx++) {
    const target = computeShortestOrbitTarget(0.2, idx, 7);
    assert.ok(Math.abs(target - 0.2) <= Math.PI + 0.001);
    assert.equal(resolveFrontOrbitIndex(target, 7), idx);
  }
});

test('stepInertialOrbit provides viscous fluid coasting, follow-through snap, and critically-damped click glide', () => {
  // 1. Free wheel/swipe flick coasts smoothly forward, decays velocity, and magnetically settles on a valid platform
  let state = { angle: 0, velocity: -4.2, targetAngle: null as number | null, settled: false };
  const initialVel = Math.abs(state.velocity);
  for (let step = 0; step < 320 && !state.settled; step++) {
    state = stepInertialOrbit(state.angle, state.velocity, state.targetAngle, 7, 1 / 60);
  }
  assert.equal(state.settled, true, 'Free coasting orbit should settle cleanly');
  assert.equal(state.velocity, 0);
  assert.ok(Math.abs(state.angle) > 0.35, 'Momentum should carry the orbit forward before settling');
  assert.ok(initialVel > 0);
  const landedIdx = resolveFrontOrbitIndex(state.angle, 7);
  const exactSlot = computeShortestOrbitTarget(state.angle, landedIdx, 7);
  assert.ok(Math.abs(state.angle - exactSlot) < 0.002, 'Settled angle must align cleanly to front-center slot');

  // 2. Explicit click target glides smoothly and lands precisely on the clicked platform
  const clickTarget = computeShortestOrbitTarget(0, 3, 7);
  let glide = { angle: 0, velocity: 0, targetAngle: clickTarget as number | null, settled: false };
  for (let step = 0; step < 240 && !glide.settled; step++) {
    glide = stepInertialOrbit(glide.angle, glide.velocity, glide.targetAngle, 7, 1 / 60);
  }
  assert.equal(glide.settled, true, 'Guided click glide should settle cleanly');
  assert.ok(Math.abs(glide.angle - clickTarget) < 0.001);
  assert.equal(resolveFrontOrbitIndex(glide.angle, 7), 3);
});

