import type {
  AudioArchiveTrack,
  AudioRole,
  GameCategory,
  TwitchGameEntry,
} from '../data/archiveManifest';

export type AudioRoleFilter = 'Все' | AudioRole;
export type GameCategoryFilter = 'Все' | GameCategory;

export const CINEMA_FRAME_COUNT = 140;

/**
 * Excluded 0-based frame indices:
 * - Only 8..11 (f_009..f_012): early closed-eye blink frames.
 * Full continuous sequence remains intact: upward gaze (0..43), Ace card pendant on chest (44..95),
 * and wrist watch & 3 silver rings macro (96..139).
 */
export const EXCLUDED_BLINK_FRAMES: ReadonlySet<number> = new Set([8, 9, 10, 11]);

/** Full 136-frame continuous cinema sequence: gaze -> Ace pendant on chest -> watch & 3 rings */
export const ACTIVE_CINEMA_FRAMES: readonly number[] = Array.from(
  { length: CINEMA_FRAME_COUNT },
  (_, idx) => idx,
).filter((idx) => !EXCLUDED_BLINK_FRAMES.has(idx));

export interface CinemaStageMetrics {
  progress: number;
  /** 0 = Photo 1, 1 = Full Video (Gaze -> Ace Pendant -> Rings), 2 = Optical Pullback into 3D Crystal, 3 = Cleave & News */
  phase: 0 | 1 | 2 | 3;
  /** Hidden on opening hero (p = 0), smoothly reveals right after Photo 1 exits (p >= 0.11) */
  isHeaderRevealed: boolean;
  /** True while the opening studio scene is still light (drives adaptive TopBar styling) */
  isLightStage: boolean;
  /** Photo 1 full-body opacity, dolly-in scale & optical rack-focus blur (zero overlap with video) */
  photo1Opacity: number;
  photo1Scale: number;
  photo1Blur: number;
  /** Silky bright studio focus veil bridging Photo 1 -> Video start */
  transitionMistOpacity: number;
  /** Gradual light-studio -> obsidian darkness progression across the page [0..1] */
  darknessProgress: number;
  /** Subtle silver -> ruby ambient lighting shift preparing the eye from Ace pendant to 3 rings & crystals [0..1] */
  ambientRubyProgress: number;
  /** Normalized video visibility, entry rack-focus blur & progress across full ACTIVE_CINEMA_FRAMES */
  videoOpacity: number;
  videoEnterBlur: number;
  videoProgress: number;
  frameIndex: number;
  /** Continuous real camera pullback [0..1] pulling subject backward into centered 3D crystal */
  crystalPullbackProgress: number;
  /** Strength of centered photorealistic 3D crystal & internal video reflection [0..1] */
  crystalPresence: number;
  /** Smooth diamond + ruby crystal cleavage & curved dispersion [0..1] */
  crystalSplitProgress: number;
  /** Opacity of parted diamond (TL) & ruby (BR) crystal shards [0..1] */
  splitCrystalsOpacity: number;
  /** Block 3 fly-through exit: camera glides between the two crystals as they rush outward [0..1] */
  crystalFlyOutProgress: number;
  /** Centered «Новости» opacity — strictly 0 until crystalSplitProgress === 1, dissolves during fly-out */
  newsTitleOpacity: number;
  /** Centered «Новости» optical scale & rack-focus dissolve blur during crystal fly-through */
  newsTitleScale: number;
  newsTitleBlur: number;
  /** Whisper-subtle bottom 1px scroll thread at rest */
  scrollCueOpacity: number;
  /** Synchronized 24fps timecode string */
  timecode24fps: string;
}

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/**
 * Formats seconds into cinema 24FPS timecode HH:MM:SS:FF.
 */
export function formatTimecode24fps(totalSeconds: number): string {
  const safe = Math.max(0, Number.isFinite(totalSeconds) ? totalSeconds : 0);
  const totalFrames = Math.floor(safe * 24);
  const ff = totalFrames % 24;
  const totalSecs = Math.floor(totalFrames / 24);
  const ss = totalSecs % 60;
  const mm = Math.floor(totalSecs / 60) % 60;
  const hh = Math.floor(totalSecs / 3600);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(hh)}:${pad(mm)}:${pad(ss)}:${pad(ff)}`;
}

/**
 * Maps normalized video progress [0..1] onto continuous ACTIVE_CINEMA_FRAMES.
 */
export function resolveFrameIndex(
  videoProgress: number,
  frames: readonly number[] = ACTIVE_CINEMA_FRAMES,
): number {
  if (frames.length === 0) return 0;
  const slot = Math.min(
    frames.length - 1,
    Math.max(0, Math.round(clamp01(videoProgress) * (frames.length - 1))),
  );
  return frames[slot];
}

/**
 * Returns the public asset URL for a 0-based frame index (1-based filename f_001.webp .. f_140.webp).
 */
export function getCinemaFrameUrl(frameIndex: number): string {
  const clamped = Math.min(CINEMA_FRAME_COUNT - 1, Math.max(0, Math.floor(frameIndex)));
  return `/assets/cinema/frames/f_${String(clamped + 1).padStart(3, '0')}.webp`;
}

/**
 * Full-Continuity Scroll Timeline Curve with TWO Deliberate Slow-Mo Lingers:
 * - p ∈ [0.09, 0.17]: Upward gaze poise (v: 0.00 -> 0.34, frames ~0..49)
 * - p ∈ [0.17, 0.325]: SLOW-MO #1 — Ace of Spades pendant gleaming on chest (v: 0.34 -> 0.56, frames ~50..79)
 * - p ∈ [0.325, 0.375]: Smooth camera pan down chest to wrist (v: 0.56 -> 0.72, frames ~80..100)
 * - p ∈ [0.375, 0.52]: SLOW-MO #2 — Steel watch & 3 silver/ruby rings linger (v: 0.72 -> 0.94, frames ~101..131)
 * - p ∈ [0.52, 0.55]: Final macro settle into crystal pullback (v: 0.94 -> 1.00, frames ~132..139)
 */
export function mapScrollToVideoProgress(p: number): number {
  if (p <= 0.09) return 0;
  if (p >= 0.55) return 1;

  const knots: ReadonlyArray<[number, number]> = [
    [0.09, 0.0],
    [0.17, 0.34],
    [0.325, 0.56],
    [0.375, 0.72],
    [0.52, 0.94],
    [0.55, 1.0],
  ];

  for (let i = 0; i < knots.length - 1; i++) {
    const [x0, y0] = knots[i];
    const [x1, y1] = knots[i + 1];
    if (p <= x1) {
      const local = clamp01((p - x0) / (x1 - x0));
      const eased = local * 0.84 + local * local * (3 - 2 * local) * 0.16;
      return y0 + (y1 - y0) * eased;
    }
  }
  return 1;
}

/**
 * Continuous Studio-to-Obsidian Camera Pullback, 3D Crystal Split & Deep Fly-Through Solver:
 * 1. Clean full-screen light studio Photo 1 at p = 0 (TopBar hidden).
 * 2. Photo 1 pushes smoothly into rack-focus toward face/collar (0.025..0.085) -> TopBar reveals at p >= 0.09.
 * 3. Two deliberate slow-motion lingers: Ace pendant (0.17..0.325) + watch & 3 rings (0.375..0.52).
 * 4. Studio silver transitions smoothly into obsidian (0.19..0.51) with silver -> ruby ambient aura (0.35..0.53).
 * 5. Camera pulls back (0.48..0.62) into dead-center 3D crystal reflection, then divides into Diamond (TL) & Ruby (BR) (0.62..0.71).
 * 6. «Новости» fades in strictly after crystals lock (0.715..0.765), holds calmly (0.765..0.82),
 *    then enters a slow, immersive perspective fly-through right BETWEEN both crystals (0.82..0.995)
 *    as «Новости» drifts forward and dissolves in soft optical rack-focus blur.
 */
export function computeCinemaStage(rawProgress: number): CinemaStageMetrics {
  const p = clamp01(rawProgress);

  // 1. Opening clean studio portrait -> cinematic rack-focus dolly push into video (zero double exposure)
  const photo1Exit = smoothstep(0.025, 0.085, p);
  const photo1Opacity = 1 - photo1Exit;
  const photo1Scale = 1 + photo1Exit * 0.16;
  const photo1Blur = photo1Exit * 9;

  const transitionMistOpacity =
    smoothstep(0.045, 0.085, p) * (1 - smoothstep(0.095, 0.145, p));

  // Gradual light-to-dark page transition across the full video sequence (starts bright, never dips dark-then-light)
  const darknessProgress = smoothstep(0.19, 0.51, p);
  const isLightStage = darknessProgress < 0.42;

  // Ambient side-light bridge: cool silver on Ace pendant -> muted deep ruby aura on watch & 3 rings
  const ambientRubyProgress = smoothstep(0.35, 0.53, p);

  const videoEnter = smoothstep(0.09, 0.135, p);
  const videoEnterBlur = (1 - videoEnter) * 6;
  const videoProgress = mapScrollToVideoProgress(p);
  const frameIndex = resolveFrameIndex(videoProgress, ACTIVE_CINEMA_FRAMES);

  // Smooth continuous handoff from receding video iris into centered 3D crystal reflection (0.49..0.55)
  const videoHandoffFade = 1 - smoothstep(0.49, 0.55, p);
  const videoOpacity = videoEnter * videoHandoffFade;

  // 2. Real Camera Pullback & Photorealistic 3D Crystal Reflection (0.48 -> 0.62)
  const crystalPullbackProgress = smoothstep(0.48, 0.62, p);
  const crystalEnter = smoothstep(0.51, 0.555, p);
  const crystalExitOnCleave = 1 - smoothstep(0.62, 0.655, p);
  const crystalPresence = crystalEnter * crystalExitOnCleave;

  // 3. Crystal Cleavage & Corner Dispersion (0.62 -> 0.71) -> Locks completely still
  const crystalSplitProgress = smoothstep(0.62, 0.71, p);
  const splitEnter = smoothstep(0.61, 0.645, p);

  // 4. Slow, Immersive Fly-Through Exit (0.82 -> 0.995): true forward camera glide between parting crystals
  const crystalFlyOutProgress = smoothstep(0.82, 0.995, p);
  const splitExitFade = 1 - smoothstep(0.94, 0.998, p);
  const splitCrystalsOpacity = splitEnter * splitExitFade;

  // TopBar hidden on Photo 1 (p = 0), appears right after Photo 1 fades out (p >= 0.09)
  const isHeaderRevealed = p >= 0.09;

  // Centered «Новости» waits strictly until crystalSplitProgress === 1, holds cleanly, then floats forward into blur
  const newsEnter = crystalSplitProgress < 1 ? 0 : smoothstep(0.715, 0.765, p);
  const newsExitFade = 1 - smoothstep(0.825, 0.945, p);
  const newsTitleOpacity = newsEnter * newsExitFade;
  const newsTitleScale = 1 + crystalFlyOutProgress * 0.28;
  const newsTitleBlur = smoothstep(0.825, 0.95, p) * 14;

  const scrollCueOpacity = 1 - smoothstep(0.01, 0.04, p);

  const phase: 0 | 1 | 2 | 3 =
    p < 0.09 ? 0 : p < 0.48 ? 1 : p < 0.62 ? 2 : 3;

  const r3 = (n: number) => Math.round(n * 1000) / 1000;

  return {
    progress: p,
    phase,
    isHeaderRevealed,
    isLightStage,
    photo1Opacity: r3(photo1Opacity),
    photo1Scale: r3(photo1Scale),
    photo1Blur: r3(photo1Blur),
    transitionMistOpacity: r3(transitionMistOpacity),
    darknessProgress: r3(darknessProgress),
    ambientRubyProgress: r3(ambientRubyProgress),
    videoOpacity: r3(videoOpacity),
    videoEnterBlur: r3(videoEnterBlur),
    videoProgress: r3(videoProgress),
    frameIndex,
    crystalPullbackProgress: r3(crystalPullbackProgress),
    crystalPresence: r3(crystalPresence),
    crystalSplitProgress: r3(crystalSplitProgress),
    splitCrystalsOpacity: r3(splitCrystalsOpacity),
    crystalFlyOutProgress: r3(crystalFlyOutProgress),
    newsTitleOpacity: r3(newsTitleOpacity),
    newsTitleScale: r3(newsTitleScale),
    newsTitleBlur: r3(newsTitleBlur),
    scrollCueOpacity: r3(scrollCueOpacity),
    timecode24fps: formatTimecode24fps((frameIndex / Math.max(1, CINEMA_FRAME_COUNT - 1)) * 7),
  };
}

export function filterAudioArchive(
  tracks: readonly AudioArchiveTrack[],
  role: AudioRoleFilter,
): AudioArchiveTrack[] {
  if (role === 'Все') return [...tracks];
  return tracks.filter((track) => track.role === role);
}

export function filterGamesRoster(
  entries: readonly TwitchGameEntry[],
  category: GameCategoryFilter,
  minStars: number,
): TwitchGameEntry[] {
  const safeMin = Math.max(1, Math.min(5, Math.round(Number.isFinite(minStars) ? minStars : 1)));
  return entries.filter((entry) => {
    const matchCategory = category === 'Все' || entry.category === category;
    const matchStars = entry.wantedStars >= safeMin;
    return matchCategory && matchStars;
  });
}

export function resolveActiveArchiveSection(
  sections: ReadonlyArray<{ id: string; top: number }>,
  scrollY: number,
  viewportHeight: number,
  isAtBottom = false,
): string {
  if (sections.length === 0) return '';
  if (isAtBottom) return sections[sections.length - 1].id;
  const probe = Math.max(0, scrollY) + Math.max(120, viewportHeight * 0.36);
  let active = sections[0].id;
  for (const item of sections) {
    if (item.top <= probe) {
      active = item.id;
    }
  }
  return active;
}

export function getScheduleSlotForWeekday(jsDay: number): number {
  const normalized = ((Math.floor(jsDay) % 7) + 7) % 7;
  if (normalized === 0) return 3; // Sunday -> Монтаж и демки
  if (normalized === 4) return 1; // Thursday -> Ночной хоррор-стрим
  if (normalized === 5 || normalized === 6) return 2; // Fri/Sat -> Twitch-эфир
  return 0; // Mon/Tue/Wed -> Студия: вокал и озвучка
}

export interface VoiceWheelMetrics {
  /** Z-axis forward arrival out of the crystal fly-through [0..1] */
  arriveProgress: number;
  /** Upward particle-dispersion exit into the Author + Crown story stage [0..1] */
  exitProgress: number;
  /** Vertical upward drift during exit dispersion in px [0..-56] */
  exitLiftY: number;
  /** Whole-stage emergence & exit opacity [0..1] (0 at p=0 and p=1) */
  stageOpacity: number;
  /** Whole-stage forward-camera dolly scale [0.72..1.05] */
  stageScale: number;
  /** Whole-stage optical rack-focus blur in px [14..0..10] */
  stageBlur: number;
  /** Active reel index 0..2 */
  activeIndex: number;
  /** Wheel slot opacity [0..1] — dips cleanly to 0 during the dark pause between reels */
  opacity: number;
  /** Vertical wheel translation in px (-56 outgoing -> 0 settled -> +56 incoming) */
  translateY: number;
  /** Perspective wheel tilt in deg (+13 outgoing -> 0 settled -> -13 incoming) */
  rotateX: number;
  /** Depth scale [0.91..1.0] */
  scale: number;
  /** Optical rack-focus blur in px [0..10] */
  blur: number;
  /** True during the intentional dark breath pause between two clips (or before arrival / after exit) */
  isInDarkPause: boolean;
}

/**
 * Maps normalized scroll progress [0..1] across the sticky 430vh voice showcase:
 * - [0.00..0.15]: Continuous Z-axis forward emergence out of the crystal fly-through (zero bottom slide-up)
 * - Reel 0: [0.15..0.38] settled -> [0.38..0.42] wheel out -> [0.42..0.448] dark pause
 * - Reel 1: [0.448..0.495] wheel in -> [0.495..0.67] settled -> [0.67..0.71] wheel out -> [0.71..0.738] dark pause
 * - Reel 2: [0.738..0.785] wheel in -> [0.785..0.905] settled -> [0.905..1.00] upward particle dispersion exit
 */
export function computeVoiceWheelStage(rawProgress: number): VoiceWheelMetrics {
  const p = clamp01(rawProgress);
  const r3 = (n: number) => Math.round(n * 1000) / 1000 || 0;

  const arriveProgress = smoothstep(0.0, 0.15, p);
  const arriveEase = 1 - Math.pow(1 - arriveProgress, 2.35);
  const arriveOpacity = smoothstep(0.002, 0.11, p);

  const exitProgress = smoothstep(0.905, 0.995, p);
  const exitOpacity = 1 - smoothstep(0.91, 0.992, p);
  const exitLiftY = -exitProgress * 52;

  const stageOpacity = arriveOpacity * exitOpacity;
  const stageScale = 0.72 + arriveEase * 0.28 + exitProgress * 0.04;
  const stageBlur = (1 - arriveProgress) * 14 + exitProgress * 9;

  // Clip 0 active window
  if (p < 0.435) {
    const out = smoothstep(0.38, 0.42, p);
    const isPause = p < 0.02 || p >= 0.418;
    return {
      arriveProgress: r3(arriveProgress),
      exitProgress: 0,
      exitLiftY: 0,
      stageOpacity: r3(stageOpacity),
      stageScale: r3(stageScale),
      stageBlur: r3(stageBlur),
      activeIndex: 0,
      opacity: r3(1 - out),
      translateY: r3(-out * 56),
      rotateX: r3(out * 13),
      scale: r3(1 - out * 0.085),
      blur: r3(out * 10),
      isInDarkPause: isPause,
    };
  }

  // Clip 1 active window
  if (p < 0.725) {
    const enter = smoothstep(0.448, 0.495, p);
    const out = smoothstep(0.67, 0.71, p);
    const isPause = p <= 0.45 || p >= 0.708;
    const opacity = enter * (1 - out);
    const translateY = (1 - enter) * 56 - out * 56;
    const rotateX = -(1 - enter) * 13 + out * 13;
    const scale = 1 - (1 - enter) * 0.085 - out * 0.085;
    const blur = (1 - enter) * 10 + out * 10;
    return {
      arriveProgress: 1,
      exitProgress: 0,
      exitLiftY: 0,
      stageOpacity: 1,
      stageScale: 1,
      stageBlur: 0,
      activeIndex: 1,
      opacity: r3(opacity),
      translateY: r3(translateY),
      rotateX: r3(rotateX),
      scale: r3(scale),
      blur: r3(blur),
      isInDarkPause: isPause,
    };
  }

  // Clip 2 active window + upward particle dispersion exit [0.905..1.00]
  const enter = smoothstep(0.738, 0.785, p);
  const isPause = p <= 0.74 || p >= 0.96;
  return {
    arriveProgress: 1,
    exitProgress: r3(exitProgress),
    exitLiftY: r3(exitLiftY),
    stageOpacity: r3(stageOpacity),
    stageScale: r3(stageScale),
    stageBlur: r3(stageBlur),
    activeIndex: 2,
    opacity: r3(enter),
    translateY: r3((1 - enter) * 56),
    rotateX: r3(-(1 - enter) * 13),
    scale: r3(1 - (1 - enter) * 0.085),
    blur: r3((1 - enter) * 10),
    isInDarkPause: isPause,
  };
}

export interface AuthorCrownStoryMetrics {
  /** Whole-stage smooth entry after DarkMirrorMusicStage disperses upward [0..1] */
  stageOpacity: number;
  /** Act 0 centered «Озвучка / и музыка» opacity [0..1] */
  act0Opacity: number;
  /** Act 0 upper word «Озвучка» horizontal split offset in px (0 -> -180 on exit) */
  act0LeftSplitX: number;
  /** Act 0 lower word «и музыка» horizontal split offset in px (0 -> +180 on exit) */
  act0RightSplitX: number;
  /** Act 0 centered scale entrance [0.94..1.0] */
  act0Scale: number;
  /** Act 0 subtitle/meta opacity (fades out slightly before split finishes) */
  act0SubOpacity: number;
  /** Act 1 «Стримы на Twitch» overall visibility [0..1] */
  act1Opacity: number;
  /** Act 1 top headline vertical glide (-64px from top -> 0 settled -> -56px exit) */
  act1HeaderY: number;
  /** Act 1 3D titanium timepiece rising from below (+105px -> 0 settled -> +60px exit) */
  act1SheetY: number;
  /** Act 1 3D titanium timepiece perspective pitch straightening (14deg -> 0 -> -7deg) */
  act1SheetRotateX: number;
  /** Act 1 3D titanium timepiece gentle mechanical twist (-10deg -> 0 -> +8deg) */
  act1ClockRotateDeg: number;
  /** Act 1 3D titanium timepiece scale settle [0.91..1.0] */
  act1SheetScale: number;
  /** Act 2 Grand 3D Titanium/Chrome Crown side-swoop progress [0..1] */
  crownProgress: number;
  /** Act 2 Crown visibility opacity [0..1] */
  crownOpacity: number;
  /** Act 2 Crown horizontal side-swoop offset in px (-120 -> 0) */
  crownOffsetX: number;
  /** Act 2 Crown subtle downward inclination arc in px (-34 -> 0) */
  crownOffsetY: number;
  /** Act 2 Crown subtle scale settle [1.07..1.0] */
  crownScale: number;
  /** Act 2 Crown gentle bank angle straightening [-5.5..0 deg] */
  crownRotateDeg: number;
  /** Act 2 scroll-reactive metallic light sheen across crown [0..1] */
  crownSheenProgress: number;
  /** Act 2 Fortnite editorial block opacity [0..1] */
  act2TextOpacity: number;
  /** Act 2 Fortnite editorial block horizontal glide (+85px -> 0) */
  act2TextOffsetX: number;
  /** Act 2 tail upward-lift offset in px [0..-110] as camera plunges downward into Secret Finale */
  act2DiveExitY: number;
  /** Act 2 tail opacity envelope [1..0] during downward dive handoff */
  act2DiveOpacity: number;
  /** Active act: 0 = Озвучка и музыка, 1 = Стримы на Twitch, 2 = Fortnite & Игры */
  activeChapter: 0 | 1 | 2;
  /** Subtle obsidian cinema rim light progression */
  rubyRimOpacity: number;
  silverRimOpacity: number;
}

/**
 * Pure scroll solver for the 3-Act Cinema Monument Stage (60fps GPU-only, unified with Blocks 1 & 2):
 * - Act 0 [0.025..0.35]: Centered cinema headline «Озвучка / и музыка» -> splits cleanly left & right on exit.
 * - Act 1 [0.35..0.64]: «Стримы на Twitch» glides from above while the sculpted 3D titanium timepiece rises from below.
 * - Act 2 [0.64..0.91]: Grand 3D Titanium/Chrome Crown sweeps smoothly in from the side with slight downward inclination
 *   while the Fortnite editorial block glides horizontally from the right.
 * - Tail Dive [0.91..1.00]: Act 2 lifts upward cleanly as the camera plunges downward into the Secret Finale.
 */
export function computeAuthorCrownStoryStage(rawProgress: number): AuthorCrownStoryMetrics {
  const p = clamp01(rawProgress);
  const r3 = (n: number) => Math.round(n * 1000) / 1000 || 0;

  const stageOpacity = smoothstep(0.005, 0.08, p);

  // ACT 0: Centered Monumental Typography -> Splits Left & Right
  const act0Enter = smoothstep(0.025, 0.12, p);
  const act0Exit = smoothstep(0.255, 0.35, p);
  const act0Opacity = act0Enter * (1 - act0Exit);
  const act0SplitEase = act0Exit * act0Exit * (3 - 2 * act0Exit);
  const act0LeftSplitX = -act0SplitEase * 180;
  const act0RightSplitX = act0SplitEase * 180;
  const act0Scale = 0.94 + act0Enter * 0.06;
  const act0SubOpacity = act0Enter * (1 - smoothstep(0.24, 0.32, p));

  // ACT 1: Top Headline Descending + Sculpted 3D Brushed-Titanium Horology Timepiece Rising From Below
  const act1Enter = smoothstep(0.35, 0.45, p);
  const act1EnterEase = 1 - Math.pow(1 - act1Enter, 2.25);
  const act1Exit = smoothstep(0.56, 0.645, p);
  const act1Opacity = act1Enter * (1 - act1Exit);
  const act1HeaderY = -(1 - act1EnterEase) * 62 - act1Exit * 54;
  const act1SheetY = (1 - act1EnterEase) * 105 + act1Exit * 60;
  const act1SheetRotateX = (1 - act1EnterEase) * 14 - act1Exit * 7;
  const act1ClockRotateDeg = -(1 - act1EnterEase) * 10 + act1Exit * 8;
  const act1SheetScale = 0.91 + act1EnterEase * 0.09 - act1Exit * 0.04;

  // ACT 2: Grand 3D Titanium/Chrome Crown Side-Swoop + Horizontal Right-to-Left Fortnite Block
  const crownProgress = smoothstep(0.645, 0.79, p);
  const crownEase = 1 - Math.pow(1 - crownProgress, 2.25);
  const crownOpacity = smoothstep(0.645, 0.73, p);
  const crownOffsetX = -(1 - crownEase) * 120;
  const crownOffsetY = -(1 - crownEase) * 34;
  const crownScale = 1.07 - crownEase * 0.07;
  const crownRotateDeg = -(1 - crownEase) * 5.5;
  const crownSheenProgress = smoothstep(0.69, 0.91, p);

  const act2TextEnter = smoothstep(0.655, 0.755, p);
  const act2TextEase = 1 - Math.pow(1 - act2TextEnter, 2.2);
  const act2TextOpacity = act2TextEnter;
  const act2TextOffsetX = (1 - act2TextEase) * 85;

  // Tail Downward-Dive Handoff [0.91..1.00]: Act 2 rushes gently upward as camera plunges down into Secret Finale
  const diveExit = smoothstep(0.91, 0.995, p);
  const act2DiveExitY = -diveExit * diveExit * 110;
  const act2DiveOpacity = 1 - smoothstep(0.915, 0.995, p);

  const activeChapter: 0 | 1 | 2 = p < 0.35 ? 0 : p < 0.645 ? 1 : 2;
  const rubyRimOpacity = 0.35 + smoothstep(0.52, 0.82, p) * 0.65;
  const silverRimOpacity = 0.4 + smoothstep(0.3, 0.52, p) * 0.6;

  return {
    stageOpacity: r3(stageOpacity),
    act0Opacity: r3(act0Opacity),
    act0LeftSplitX: r3(act0LeftSplitX),
    act0RightSplitX: r3(act0RightSplitX),
    act0Scale: r3(act0Scale),
    act0SubOpacity: r3(act0SubOpacity),
    act1Opacity: r3(act1Opacity),
    act1HeaderY: r3(act1HeaderY),
    act1SheetY: r3(act1SheetY),
    act1SheetRotateX: r3(act1SheetRotateX),
    act1ClockRotateDeg: r3(act1ClockRotateDeg),
    act1SheetScale: r3(act1SheetScale),
    crownProgress: r3(crownProgress),
    crownOpacity: r3(crownOpacity),
    crownOffsetX: r3(crownOffsetX),
    crownOffsetY: r3(crownOffsetY),
    crownScale: r3(crownScale),
    crownRotateDeg: r3(crownRotateDeg),
    crownSheenProgress: r3(crownSheenProgress),
    act2TextOpacity: r3(act2TextOpacity),
    act2TextOffsetX: r3(act2TextOffsetX),
    act2DiveExitY: r3(act2DiveExitY),
    act2DiveOpacity: r3(act2DiveOpacity),
    activeChapter,
    rubyRimOpacity: r3(rubyRimOpacity),
    silverRimOpacity: r3(silverRimOpacity),
  };
}

export interface FinaleDiveMetrics {
  /** Whole finale stage entry opacity [0..1] */
  stageOpacity: number;
  /** Vertical downward-plunge depth progress [0..1] driving rising speed streaks */
  diveProgress: number;
  /** Rising speed-streak envelope [0..1] (peaks during plunge, calms gently on arrival) */
  diveStreakOpacity: number;
  /** Both iconic 4-point stars visibility (bright during plunge/split, quiet sentinel glow at edges) */
  starsOpacity: number;
  /** Chromatic iridescent shimmer & white-blue / white-red bloom progress [0..1] */
  starShimmerProgress: number;
  /** Outward split of both 4-point stars from center toward opposite screen edges [0..1] */
  starSplitProgress: number;
  /** Close-up author hero portrait opacity [0..1] */
  authorOpacity: number;
  /** Close-up author vertical rise from below in px (+150 -> 0) as camera dives down to meet him */
  authorLiftY: number;
  /** Close-up author lens approach scale [0.85..1.0] */
  authorScale: number;
  /** 3D orbiting liquid-chrome social icons emergence [0..1] */
  orbitPresence: number;
  /** Flourish angular sweep on arrival in radians (-0.65 -> 0) */
  orbitIntroAngle: number;
  /** Top editorial headline & bottom spotlight dock opacity [0..1] */
  uiOpacity: number;
  /** True once finale is settled and ready for desktop wheel-down rotation & click/swipe interaction */
  isOrbitInteractive: boolean;
}

/**
 * Pure scroll solver for the Secret Finale:
 * - [0.00..0.52]: Camera plunges downward through rising depth streaks while both iconic 4-point stars
 *   (ice-white/blue & crimson-white/red) ignite, shimmer/iridesce, and part outward to opposite screen edges.
 * - [0.40..0.88]: Close-up hero portrait rises smoothly right up to the lens as 7 sculpted 3D liquid-chrome
 *   social emblems unfurl into a tilted 3D orbit around his head and shoulders.
 * - [0.78..1.00]: Settled interactive finale (desktop downward wheel spins orbit forward; upward scroll exits up).
 */
export function computeFinaleDiveStage(rawProgress: number): FinaleDiveMetrics {
  const p = clamp01(rawProgress);
  const r3 = (n: number) => Math.round(n * 1000) / 1000 || 0;

  const stageOpacity = smoothstep(0.005, 0.11, p);
  const diveProgress = smoothstep(0.0, 0.62, p);
  const diveStreakOpacity =
    smoothstep(0.02, 0.16, p) * (1 - smoothstep(0.46, 0.72, p));

  const starsEnter = smoothstep(0.04, 0.18, p);
  const starShimmerProgress = smoothstep(0.08, 0.56, p);
  const starSplitProgress = smoothstep(0.24, 0.66, p);
  // Bright commanding flare while shimmering & splitting, then settles into subtle luminous edge sentinels
  const starsSettleDim = 1 - smoothstep(0.58, 0.84, p) * 0.58;
  const starsOpacity = starsEnter * starsSettleDim;

  const authorEnter = smoothstep(0.40, 0.72, p);
  const authorEase = 1 - Math.pow(1 - authorEnter, 2.35);
  const authorOpacity = smoothstep(0.39, 0.64, p);
  const authorLiftY = (1 - authorEase) * 145;
  const authorScale = 0.85 + authorEase * 0.15;

  const orbitEnter = smoothstep(0.54, 0.84, p);
  const orbitEase = 1 - Math.pow(1 - orbitEnter, 2.2);
  const orbitPresence = orbitEase;
  const orbitIntroAngle = -(1 - orbitEase) * 0.68;

  const uiOpacity = smoothstep(0.68, 0.88, p);
  const isOrbitInteractive = p >= 0.78;

  return {
    stageOpacity: r3(stageOpacity),
    diveProgress: r3(diveProgress),
    diveStreakOpacity: r3(diveStreakOpacity),
    starsOpacity: r3(starsOpacity),
    starShimmerProgress: r3(starShimmerProgress),
    starSplitProgress: r3(starSplitProgress),
    authorOpacity: r3(authorOpacity),
    authorLiftY: r3(authorLiftY),
    authorScale: r3(authorScale),
    orbitPresence: r3(orbitPresence),
    orbitIntroAngle: r3(orbitIntroAngle),
    uiOpacity: r3(uiOpacity),
    isOrbitInteractive,
  };
}

export interface OrbitItemPose {
  /** Horizontal offset from orbit center in px */
  x: number;
  /** Vertical offset from orbit center in px (positive = lower front chest arc, negative = behind/above head) */
  y: number;
  /** Normalized depth z ∈ [-1, +1] (+1 = closest front-center, -1 = behind head) */
  z: number;
  /** Perspective scale factor */
  scale: number;
  /** Atmospheric depth opacity */
  opacity: number;
  /** True when icon sweeps in front of the author cutout (zIndex > author), false when behind his head */
  isFront: boolean;
  /** Layered z-index splitting cleanly around author portrait (author sits at zIndex 20) */
  zIndex: number;
  /** Subtle 3D bank/yaw tilt in deg */
  rotateYDeg: number;
}

/**
 * Computes exact 3D tilted-elliptical orbit pose for a social emblem around the close-up portrait.
 * theta = 0 is dead front-center (below face, chest height — zero face occlusion!).
 * theta = PI is directly behind/above the crown of his head (zIndex < 20).
 */
export function computeOrbitItemPose(
  itemIndex: number,
  orbitAngle: number,
  totalItems: number,
  radiusX: number,
  radiusY: number,
  tiltY = 0,
): OrbitItemPose {
  const safeTotal = Math.max(1, totalItems);
  const theta = (itemIndex / safeTotal) * Math.PI * 2 + orbitAngle;
  const sinT = Math.sin(theta);
  const cosT = Math.cos(theta);

  const x = sinT * radiusX;
  const y = cosT * radiusY + sinT * tiltY;
  const z = cosT; // +1 front-center, -1 back-center behind head
  const depth01 = (z + 1) * 0.5;

  const scale = 0.54 + depth01 * 0.62;
  const opacity = 0.42 + depth01 * 0.58;
  const isFront = z >= -0.08;
  // Back icons: zIndex 10..18 (behind author portrait at zIndex 20); Front icons: 22..34
  const zIndex = isFront ? 22 + Math.round(depth01 * 12) : 10 + Math.round(depth01 * 8);
  const rotateYDeg = -sinT * 16;

  const r2 = (n: number) => Math.round(n * 100) / 100 || 0;

  return {
    x: r2(x),
    y: r2(y),
    z: Math.round(z * 1000) / 1000 || 0,
    scale: Math.round(scale * 1000) / 1000,
    opacity: Math.round(opacity * 1000) / 1000,
    isFront,
    zIndex,
    rotateYDeg: r2(rotateYDeg),
  };
}

/**
 * Returns the index [0..totalItems-1] currently closest to the front-center spotlight (theta ≡ 0 mod 2π).
 */
export function resolveFrontOrbitIndex(orbitAngle: number, totalItems: number): number {
  const safeTotal = Math.max(1, totalItems);
  let bestIdx = 0;
  let bestCos = -Infinity;
  for (let i = 0; i < safeTotal; i++) {
    const theta = (i / safeTotal) * Math.PI * 2 + orbitAngle;
    const c = Math.cos(theta);
    if (c > bestCos) {
      bestCos = c;
      bestIdx = i;
    }
  }
  return bestIdx;
}

/**
 * Computes the nearest target orbitAngle (shortest rotational arc ∈ [-π, +π]) that rotates
 * `targetIndex` smoothly to dead front-center (theta ≡ 0 mod 2π).
 */
export function computeShortestOrbitTarget(
  currentAngle: number,
  targetIndex: number,
  totalItems: number,
): number {
  const safeTotal = Math.max(1, totalItems);
  const desiredBase = -((targetIndex % safeTotal) / safeTotal) * Math.PI * 2;
  const twoPi = Math.PI * 2;
  let delta = ((desiredBase - currentAngle) % twoPi + twoPi) % twoPi;
  if (delta > Math.PI) delta -= twoPi;
  return currentAngle + delta;
}

export interface InertialOrbitState {
  angle: number;
  velocity: number;
  targetAngle: number | null;
  settled: boolean;
}

/**
 * Viscous liquid-momentum 3D orbit solver with silky follow-through («докручивание»):
 * - When `targetAngle` is set (click/arrow/magnetic settle), glides smoothly via a critically-damped liquid spring.
 * - When `targetAngle` is null (wheel/swipe coasting), decays velocity with fluid friction and projects forward
 *   momentum into the next platform slot before engaging a soft magnetic settle.
 */
export function stepInertialOrbit(
  angle: number,
  velocity: number,
  targetAngle: number | null,
  totalItems: number,
  dtSeconds: number,
): InertialOrbitState {
  const dt = Math.min(0.05, Math.max(0.004, Number.isFinite(dtSeconds) ? dtSeconds : 1 / 60));

  // Mode A: Guided critically-damped liquid glide to a specific slot target
  if (targetAngle !== null) {
    const omega = 6.4;
    const zeta = 0.96;
    const displacement = targetAngle - angle;
    const accel = displacement * omega * omega - velocity * (2 * zeta * omega);
    const nextVel = velocity + accel * dt;
    const nextAngle = angle + nextVel * dt;

    if (Math.abs(targetAngle - nextAngle) < 0.0008 && Math.abs(nextVel) < 0.006) {
      return {
        angle: targetAngle,
        velocity: 0,
        targetAngle: null,
        settled: true,
      };
    }

    return {
      angle: nextAngle,
      velocity: nextVel,
      targetAngle,
      settled: false,
    };
  }

  // Mode B: Free fluid inertial coasting with viscous damping
  const dt60 = dt * 60;
  const damping = Math.pow(0.918, dt60);
  const nextVel = velocity * damping;
  const nextAngle = angle + nextVel * dt;

  // Once coasting softens, project slightly ahead along velocity («докручивание») and hand off to silky magnetic settle
  if (Math.abs(nextVel) < 0.42) {
    const projectedAngle = nextAngle + nextVel * 0.18;
    const nearestIdx = resolveFrontOrbitIndex(projectedAngle, totalItems);
    const slotTarget = computeShortestOrbitTarget(nextAngle, nearestIdx, totalItems);

    if (Math.abs(slotTarget - nextAngle) < 0.001 && Math.abs(nextVel) < 0.008) {
      return {
        angle: slotTarget,
        velocity: 0,
        targetAngle: null,
        settled: true,
      };
    }

    return {
      angle: nextAngle,
      velocity: nextVel,
      targetAngle: slotTarget,
      settled: false,
    };
  }

  return {
    angle: nextAngle,
    velocity: nextVel,
    targetAngle: null,
    settled: false,
  };
}


