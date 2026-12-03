import { useCallback, useEffect, useRef, useState } from 'react';
import { Pause, Play, VolumeX } from 'lucide-react';
import {
  ARCHIVE_ASSETS,
  VOICE_DUB_REELS,
  type AudioArchiveTrack,
} from '../data/archiveManifest';
import { DUB_AUDIO_ENVELOPES, DUB_ENVELOPE_FPS } from '../data/dubAudioEnvelopes';
import { clamp01, computeVoiceWheelStage, smoothstep } from '../utils/cinemaScroll';

interface DarkMirrorMusicStageProps {
  activeTrack: AudioArchiveTrack;
  isPlaying: boolean;
  onToggleTrack: (track: AudioArchiveTrack) => void;
}

interface OrganicParticle {
  /** Jittered normalized coordinates [0..1] inside portrait bounds */
  nx: number;
  ny: number;
  /** Subtle deterministic arrival scatter vector */
  scatterX: number;
  scatterY: number;
  /** Outward radial unit vector from head center (for music-reactive head contour rays) */
  outX: number;
  outY: number;
  /** True for outer contour particles around the head & hair that elongate radially to music/voice rhythm */
  isHeadContour: boolean;
  /** Luminance [0..1] */
  lum: number;
  /** Edge/contour strength [0..1] */
  edge: number;
  /** Particle base radius in px */
  radius: number;
  /** RGB string preserving dark-silver luxury tone with whisper rim hints */
  rgb: string;
  /** Drift / beat harmonic phase */
  phase: number;
  /** Current spring scatter offset away from cursor */
  ox: number;
  oy: number;
}

const SAMPLE_W = 126;
const SAMPLE_H = 189;
const REEL_SCROLL_ANCHORS = [0.24, 0.57, 0.84] as const;

function hash2(x: number, y: number, salt: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + salt * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

/**
 * Samples the dark portrait into a denser, clearly recognizable organic constellation of fine
 * micro-particles, tagging outer head-contour particles for live voice/music radial elongation.
 */
function sampleOrganicParticles(img: HTMLImageElement): OrganicParticle[] {
  const off = document.createElement('canvas');
  off.width = SAMPLE_W;
  off.height = SAMPLE_H;
  const ctx = off.getContext('2d', { willReadFrequently: true });
  if (!ctx) return [];

  ctx.drawImage(img, 0, 0, SAMPLE_W, SAMPLE_H);
  const { data } = ctx.getImageData(0, 0, SAMPLE_W, SAMPLE_H);

  const lums = new Float32Array(SAMPLE_W * SAMPLE_H);
  for (let i = 0; i < SAMPLE_W * SAMPLE_H; i += 1) {
    const p = i * 4;
    lums[i] = (0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2]) / 255;
  }

  const headCenterX = 0.5;
  const headCenterY = 0.24;
  const particles: OrganicParticle[] = [];

  for (let y = 1; y < SAMPLE_H - 1; y += 1) {
    for (let x = 1; x < SAMPLE_W - 1; x += 1) {
      const idx = y * SAMPLE_W + x;
      const lum = lums[idx];
      if (lum < 0.048) continue;

      const gx = Math.abs(lums[idx + 1] - lums[idx - 1]);
      const gy = Math.abs(lums[idx + SAMPLE_W] - lums[idx - SAMPLE_W]);
      const edge = clamp01((gx + gy) * 3.0);

      // Richer density so his silhouette, face, headphones, watch & rings read immediately at rest
      const keepProb = edge > 0.24 ? 0.82 : lum > 0.28 ? 0.52 : 0.28;
      if (hash2(x, y, 1) > keepProb) continue;

      const jx = (hash2(x, y, 2) - 0.5) * 0.86;
      const jy = (hash2(x, y, 3) - 0.5) * 0.86;
      const nx = clamp01((x + 0.5 + jx) / SAMPLE_W);
      const ny = clamp01((y + 0.5 + jy) / SAMPLE_H);

      if (ny > 0.96) continue;

      const dx = nx - 0.5;
      const dy = ny - 0.44;
      const ang = Math.atan2(dy, dx) + (hash2(x, y, 4) - 0.5) * 0.65;
      const spread = 0.22 + hash2(x, y, 5) * 0.56;

      // TRUE OUTER HEAD BOUNDARY ONLY: verify stepping outward from head center hits pure black background,
      // guaranteeing ZERO rays sprout on his face, eyes, nose, cheeks, or forehead!
      const hdx = nx - headCenterX;
      const hdy = ny - headCenterY;
      const hDist = Math.hypot(hdx, hdy) || 1;
      const outX = hdx / hDist;
      const outY = hdy / hDist;

      let isTrueOuterHeadRim = false;
      if (ny < 0.36 && hDist > 0.115) {
        const probe2X = Math.round(x + outX * 2.5);
        const probe2Y = Math.round(y + outY * 2.5);
        const probe5X = Math.round(x + outX * 5.0);
        const probe5Y = Math.round(y + outY * 5.0);

        const lumAt = (px: number, py: number) => {
          if (px < 0 || px >= SAMPLE_W || py < 0 || py >= SAMPLE_H) return 0;
          return lums[py * SAMPLE_W + px];
        };

        // Must have empty dark space immediately outside in the outward direction (true outer hair/head rim)
        if (lumAt(probe2X, probe2Y) < 0.055 && lumAt(probe5X, probe5Y) < 0.05) {
          isTrueOuterHeadRim = true;
        }
      }
      const isHeadContour = isTrueOuterHeadRim;

      const baseTone = Math.round(156 + lum * 92);
      let r = baseTone;
      let g = Math.min(246, baseTone + 5);
      let b = Math.min(255, baseTone + 13);

      if (edge > 0.3 && nx < 0.44) {
        r = Math.round(r * 0.72 + 95 * 0.28);
        g = Math.round(g * 0.84 + 212 * 0.16);
        b = Math.round(b * 0.84 + 236 * 0.16);
      } else if (edge > 0.3 && nx > 0.58) {
        r = Math.round(r * 0.82 + 225 * 0.18);
        g = Math.round(g * 0.76 + 52 * 0.24);
        b = Math.round(b * 0.78 + 84 * 0.22);
      }

      const radius = 0.65 + lum * 0.78 + edge * 0.44 + hash2(x, y, 6) * 0.28;

      particles.push({
        nx,
        ny,
        scatterX: Math.cos(ang) * spread,
        scatterY: Math.sin(ang) * spread,
        outX,
        outY,
        isHeadContour,
        lum,
        edge,
        radius,
        rgb: `${r},${g},${b}`,
        phase: hash2(x, y, 7) * Math.PI * 2,
        ox: 0,
        oy: 0,
      });
    }
  }

  return particles;
}

/**
 * Pure Full-Screen Text-Free Responsive Obsidian Stage (340vh sticky -> 100vh):
 * - Accurate document-relative scroll tracking (never jumps back to top of page!).
 * - Left / Top-Mobile: Rich, clearly recognizable organic micro-particle silhouette on pure #050608
 *   with local ~150px cursor flashlight reveal + local particle scatter, AND real voice/beat-reactive
 *   elongating acoustic rays ONLY along the outer contour of his head.
 * - Right / Middle-Mobile: Scroll-driven 3D vertical cinema wheel across all 3 tightly cropped
 *   (zero black-bar) pre-mounted videos — scroll down advances 1 -> 2 -> 3, scroll up reverses 3 -> 2 -> 1
 *   (never hijacking scroll when a clip finishes), with an intentional dark pause between clips.
 * - Bottom Center: Compact circular animated sound-wave orb in its own clean safe lane (zero overlap).
 */
export function DarkMirrorMusicStage({
  activeTrack,
  isPlaying: isArchivePlaying,
  onToggleTrack,
}: DarkMirrorMusicStageProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const stageShellRef = useRef<HTMLDivElement | null>(null);
  const stageContentRef = useRef<HTMLDivElement | null>(null);
  const portraitZoneRef = useRef<HTMLDivElement | null>(null);
  const portraitRevealImgRef = useRef<HTMLDivElement | null>(null);
  const dotsCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const wheelCardRef = useRef<HTMLDivElement | null>(null);
  const videoRefs = useRef<(HTMLVideoElement | null)[]>([]);

  const [activeReelIdx, setActiveReelIdx] = useState(0);
  const [isInDarkPause, setIsInDarkPause] = useState(true);
  const [isVideoPlaying, setIsVideoPlaying] = useState(true);
  const [isSoundOn, setIsSoundOn] = useState(true);
  const [autoplayMutedFallback, setAutoplayMutedFallback] = useState(false);
  const [videoProgress, setVideoProgress] = useState(0);
  const [isInView, setIsInView] = useState(false);

  const activeReelIdxRef = useRef(activeReelIdx);
  activeReelIdxRef.current = activeReelIdx;
  const isInDarkPauseRef = useRef(isInDarkPause);
  isInDarkPauseRef.current = isInDarkPause;
  const isSoundOnRef = useRef(isSoundOn);
  isSoundOnRef.current = isSoundOn;
  const isVideoPlayingRef = useRef(isVideoPlaying);
  isVideoPlayingRef.current = isVideoPlaying;
  const isInViewRef = useRef(isInView);
  isInViewRef.current = isInView;
  const userPausedRef = useRef(false);

  const currentReel = VOICE_DUB_REELS[activeReelIdx] ?? VOICE_DUB_REELS[0];

  /** Accurate document-space top coordinate (safe inside positioned parents like section#audio) */
  const getTrackDocTop = useCallback((el: HTMLElement) => {
    return window.scrollY + el.getBoundingClientRect().top;
  }, []);

  const scrollToWheelReel = useCallback(
    (reelIndex: number) => {
      const trackEl = trackRef.current;
      if (!trackEl) return;
      const clamped = Math.max(0, Math.min(VOICE_DUB_REELS.length - 1, reelIndex));
      const scrollable = Math.max(1, trackEl.offsetHeight - window.innerHeight);
      const targetY = getTrackDocTop(trackEl) + REEL_SCROLL_ANCHORS[clamped] * scrollable;
      window.scrollTo({ top: targetY, behavior: 'smooth' });
    },
    [getTrackDocTop],
  );

  const playReelVideo = useCallback(async (idx: number, wantSound: boolean) => {
    const vid = videoRefs.current[idx];
    if (!vid) return;

    // Pause all inactive reels immediately
    videoRefs.current.forEach((other, i) => {
      if (other && i !== idx && !other.paused) {
        other.pause();
      }
    });

    vid.volume = 0.85;
    vid.muted = !wantSound;

    try {
      await vid.play();
      setIsVideoPlaying(true);
      if (wantSound) setAutoplayMutedFallback(false);
    } catch {
      if (wantSound) {
        try {
          vid.muted = true;
          await vid.play();
          setIsVideoPlaying(true);
          setAutoplayMutedFallback(true);
        } catch {
          setIsVideoPlaying(false);
        }
      } else {
        setIsVideoPlaying(false);
      }
    }
  }, []);

  // Observe track visibility
  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        setIsInView(Boolean(entry?.isIntersecting));
      },
      { threshold: 0.04 },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Sync active video playback with visibility, dark pause, reel switch, and archive synth
  useEffect(() => {
    if (!isInView || isArchivePlaying || isInDarkPause) {
      videoRefs.current.forEach((v) => {
        if (v && !v.paused) v.pause();
      });
      if (isArchivePlaying) setIsVideoPlaying(false);
      return;
    }

    if (!userPausedRef.current) {
      void playReelVideo(activeReelIdx, isSoundOnRef.current);
    }
  }, [activeReelIdx, isInView, isArchivePlaying, isInDarkPause, playReelVideo]);

  // Unlock sound on very first interaction if browser initially blocked unmuted autoplay
  useEffect(() => {
    if (!autoplayMutedFallback || !isSoundOn || !isInView) return;

    const unlock = () => {
      const vid = videoRefs.current[activeReelIdxRef.current];
      if (!vid || !isSoundOnRef.current) return;
      vid.muted = false;
      vid.volume = 0.85;
      if (!userPausedRef.current && !isInDarkPauseRef.current) {
        void vid.play().catch(() => undefined);
      }
      setAutoplayMutedFallback(false);
    };

    window.addEventListener('pointerdown', unlock, { once: true, passive: true });
    window.addEventListener('keydown', unlock, { once: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, [autoplayMutedFallback, isSoundOn, isInView]);

  // 60fps Scroll-Driven Vertical Wheel + Rich Particle Silhouette + Head-Contour Beat Rays
  useEffect(() => {
    const trackEl = trackRef.current;
    const zoneEl = portraitZoneRef.current;
    const canvas = dotsCanvasRef.current;
    if (!trackEl || !zoneEl || !canvas) return;

    let cancelled = false;
    let rafId: number | null = null;
    let particles: OrganicParticle[] = [];

    let boxW = zoneEl.clientWidth || 440;
    let boxH = zoneEl.clientHeight || 660;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    let targetScrollP = 0;
    let currentScrollP = 0;
    let smoothAudioAmp = 0;

    let isHovering = false;
    let hoverSmooth = 0;
    let localPtrX = boxW * 0.5;
    let localPtrY = boxH * 0.28;
    let smoothPtrX = localPtrX;
    let smoothPtrY = localPtrY;

    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if (!cancelled) {
        particles = sampleOrganicParticles(img);
      }
    };
    img.src = ARCHIVE_ASSETS.darkMirrorPortrait;

    const computeScrollP = () => {
      const rect = trackEl.getBoundingClientRect();
      const scrollable = Math.max(1, trackEl.offsetHeight - window.innerHeight);
      // rect.top <= 0 while sticky is active inside trackEl
      return clamp01(-rect.top / scrollable);
    };

    const scheduleRender = () => {
      if (!cancelled && rafId === null) {
        rafId = window.requestAnimationFrame(render);
      }
    };

    const measure = () => {
      boxW = Math.max(200, zoneEl.clientWidth);
      boxH = Math.max(260, zoneEl.clientHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(boxW * dpr);
      canvas.height = Math.round(boxH * dpr);
      targetScrollP = computeScrollP();
      scheduleRender();
    };

    const handleScroll = () => {
      targetScrollP = computeScrollP();
      scheduleRender();
    };

    const handlePointerMove = (e: PointerEvent) => {
      const rect = zoneEl.getBoundingClientRect();
      localPtrX = e.clientX - rect.left;
      localPtrY = e.clientY - rect.top;
      if (e.pointerType !== 'mouse') {
        isHovering = true;
      }
      scheduleRender();
    };

    const handlePointerEnter = (e: PointerEvent) => {
      const rect = zoneEl.getBoundingClientRect();
      localPtrX = e.clientX - rect.left;
      localPtrY = e.clientY - rect.top;
      isHovering = true;
      scheduleRender();
    };

    const handlePointerLeave = () => {
      isHovering = false;
      scheduleRender();
    };

    const render = (now: number) => {
      rafId = null;
      if (cancelled) return;

      const t = now * 0.001;

      // Smooth document-accurate scroll wheel progress (forward & backward cleanly!)
      const dp = targetScrollP - currentScrollP;
      if (Math.abs(dp) > 0.35 || Math.abs(dp) < 0.0004) {
        currentScrollP = targetScrollP;
      } else {
        currentScrollP += dp * 0.18;
      }

      const wheel = computeVoiceWheelStage(currentScrollP);

      // Whole-stage Z-axis forward emergence right out of the crystal fly-through (zero bottom slide-up!)
      const shellEl = stageShellRef.current;
      const stageVisible = wheel.stageOpacity > 0.004;
      if (shellEl) {
        shellEl.style.opacity = wheel.stageOpacity.toFixed(3);
        shellEl.style.visibility = stageVisible ? 'visible' : 'hidden';
        shellEl.style.pointerEvents = wheel.stageOpacity > 0.35 ? 'auto' : 'none';
      }
      const contentEl = stageContentRef.current;
      if (contentEl && stageVisible) {
        contentEl.style.transform = `translate3d(0, ${wheel.exitLiftY.toFixed(1)}px, 0) scale(${wheel.stageScale.toFixed(4)})`;
        contentEl.style.filter =
          wheel.stageBlur > 0.08 ? `blur(${wheel.stageBlur.toFixed(2)}px)` : 'none';
      }

      if (wheel.activeIndex !== activeReelIdxRef.current) {
        activeReelIdxRef.current = wheel.activeIndex;
        setActiveReelIdx(wheel.activeIndex);
        const nextVid = videoRefs.current[wheel.activeIndex];
        if (nextVid) {
          nextVid.currentTime = 0;
        }
        setVideoProgress(0);
      }
      if (wheel.isInDarkPause !== isInDarkPauseRef.current) {
        isInDarkPauseRef.current = wheel.isInDarkPause;
        setIsInDarkPause(wheel.isInDarkPause);
      }

      const wheelEl = wheelCardRef.current;
      if (wheelEl) {
        wheelEl.style.opacity = String(wheel.opacity);
        wheelEl.style.transform = `translate3d(0, ${wheel.translateY.toFixed(1)}px, 0) rotateX(${wheel.rotateX.toFixed(2)}deg) scale(${wheel.scale.toFixed(4)})`;
        wheelEl.style.filter = wheel.blur > 0.08 ? `blur(${wheel.blur.toFixed(2)}px)` : 'none';
      }

      // Compute real live voice/music loudness from the active video's extracted audio envelope
      const activeIdx = activeReelIdxRef.current;
      const activeVid = videoRefs.current[activeIdx];
      const activeReel = VOICE_DUB_REELS[activeIdx];
      let targetAmp = 0;
      if (
        activeVid &&
        !activeVid.paused &&
        isInViewRef.current &&
        !isInDarkPauseRef.current &&
        activeReel
      ) {
        const env = DUB_AUDIO_ENVELOPES[activeReel.id];
        if (env && env.length > 0) {
          const sampleIdx = Math.min(
            env.length - 1,
            Math.max(0, Math.floor(activeVid.currentTime * DUB_ENVELOPE_FPS)),
          );
          targetAmp = (env[sampleIdx] ?? 0) / 100;
        }
      }
      // Fast attack, smooth silky decay so head contour rays pulse punchily with his voice & beat
      const ampRate = targetAmp > smoothAudioAmp ? 0.38 : 0.14;
      smoothAudioAmp += (targetAmp - smoothAudioAmp) * ampRate;

      // Local cursor spotlight smoothing
      hoverSmooth += ((isHovering ? 1 : 0) - hoverSmooth) * 0.12;
      smoothPtrX += (localPtrX - smoothPtrX) * 0.18;
      smoothPtrY += (localPtrY - smoothPtrY) * 0.18;

      // 1. Local Cursor Flashlight Reveal on the Real Portrait (~155px soft pool around pointer)
      const revealEl = portraitRevealImgRef.current;
      if (revealEl) {
        const revealOp = hoverSmooth * 0.96 * wheel.arriveProgress * (1 - wheel.exitProgress);
        revealEl.style.opacity = revealOp.toFixed(3);
        revealEl.style.visibility = revealOp <= 0.004 ? 'hidden' : 'visible';
        if (revealOp > 0.004) {
          const spotR = Math.round(Math.min(boxW, boxH) * 0.38);
          const maskGrad = `radial-gradient(circle ${spotR}px at ${smoothPtrX.toFixed(1)}px ${smoothPtrY.toFixed(1)}px, rgba(0,0,0,1) 0%, rgba(0,0,0,0.82) 34%, rgba(0,0,0,0.28) 66%, rgba(0,0,0,0) 100%)`;
          revealEl.style.maskImage = maskGrad;
          revealEl.style.webkitMaskImage = maskGrad;
        }
      }

      // 2. Render Organic Fine Micro-Particles + Voice/Music Elongating Rays on Head Contour ONLY
      const ctx = canvas.getContext('2d');
      if (ctx && stageVisible) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, boxW, boxH);

        // Particles emerge forward from deep Z-space on arrival AND disperse upward/outward on exit!
        const exitEase = Math.pow(wheel.exitProgress, 1.35);
        const scatterArrival =
          Math.min(boxW, boxH) * (0.42 * (1 - wheel.arriveProgress) + 0.52 * exitEase);
        const exitUpDrift = exitEase * boxH * 0.34;

        // Match portrait image object-contain-center bounds inside zoneEl
        const imgAspect = 2 / 3;
        const zoneAspect = boxW / boxH;
        let drawW = boxW;
        let drawH = boxH;
        let offsetX = 0;
        let offsetY = 0;
        if (zoneAspect > imgAspect) {
          drawH = boxH;
          drawW = boxH * imgAspect;
          offsetX = (boxW - drawW) * 0.5;
        } else {
          drawW = boxW;
          drawH = boxW / imgAspect;
          offsetY = (boxH - drawH) * 0.5;
        }

        const spotRadius = Math.min(boxW, boxH) * 0.36;
        const spotRadiusSq = spotRadius * spotRadius;
        const headBeatScale = Math.min(boxW, boxH) * 0.028;

        for (let i = 0; i < particles.length; i += 1) {
          const p = particles[i];
          const particleUpBoost = 0.65 + (p.phase / (Math.PI * 2)) * 0.75;
          const baseX =
            offsetX +
            p.nx * drawW +
            p.scatterX * scatterArrival +
            Math.cos(t * 0.9 + p.phase) * (0.48 + p.edge * 0.55);
          const baseY =
            offsetY +
            p.ny * drawH +
            p.scatterY * scatterArrival -
            exitUpDrift * particleUpBoost +
            Math.sin(t * 0.78 + p.phase) * (0.48 + p.edge * 0.55);

          let localClearance = 1;

          if (hoverSmooth > 0.01) {
            const mdx = baseX - smoothPtrX;
            const mdy = baseY - smoothPtrY;
            const distSq = mdx * mdx + mdy * mdy;
            if (distSq < spotRadiusSq && distSq > 0.5) {
              const dist = Math.sqrt(distSq);
              const norm = dist / spotRadius;
              const push = Math.pow(1 - norm, 1.5) * 34 * hoverSmooth;
              p.ox += ((mdx / dist) * push - p.ox) * 0.16;
              p.oy += ((mdy / dist) * push - p.oy) * 0.16;
              localClearance = 1 - hoverSmooth * Math.pow(1 - norm, 1.8) * 0.88;
            } else {
              p.ox *= 0.9;
              p.oy *= 0.9;
            }
          } else {
            p.ox *= 0.9;
            p.oy *= 0.9;
          }

          const bottomFade = 1 - smoothstep(0.84, 0.96, p.ny);
          const alpha =
            bottomFade *
            localClearance *
            (0.2 + p.lum * 0.56 + p.edge * 0.36 + (p.isHeadContour ? smoothAudioAmp * 0.26 : 0));

          if (alpha <= 0.015) continue;

          const px = baseX + p.ox;
          const py = baseY + p.oy;

          // ONLY true outermost head-rim particles elongate radially outward into delicate audio rays!
          if (p.isHeadContour && smoothAudioAmp > 0.14) {
            const harmonic = 0.48 + 0.52 * Math.sin(t * 7.2 + p.phase * 2.3);
            const rayLen =
              Math.max(0, smoothAudioAmp - 0.12) * headBeatScale * (0.72 + p.edge * 0.75) * harmonic;

            if (rayLen > 1.2) {
              ctx.strokeStyle = `rgba(${p.rgb},${clamp01(alpha * 0.88).toFixed(3)})`;
              ctx.lineWidth = Math.max(0.85, p.radius * 1.02);
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.moveTo(px, py);
              ctx.lineTo(px + p.outX * rayLen, py + p.outY * rayLen);
              ctx.stroke();
              continue;
            }
          }

          ctx.fillStyle = `rgba(${p.rgb},${clamp01(alpha).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(px, py, p.radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (stageVisible || Math.abs(targetScrollP - currentScrollP) >= 0.0005) {
        scheduleRender();
      }
    };

    measure();
    currentScrollP = targetScrollP;
    scheduleRender();

    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', measure, { passive: true });
    zoneEl.addEventListener('pointermove', handlePointerMove, { passive: true });
    zoneEl.addEventListener('pointerenter', handlePointerEnter, { passive: true });
    zoneEl.addEventListener('pointerleave', handlePointerLeave, { passive: true });

    return () => {
      cancelled = true;
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', measure);
      zoneEl.removeEventListener('pointermove', handlePointerMove);
      zoneEl.removeEventListener('pointerenter', handlePointerEnter);
      zoneEl.removeEventListener('pointerleave', handlePointerLeave);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const handleToggleVideoPlay = useCallback(() => {
    const idx = activeReelIdxRef.current;
    const vid = videoRefs.current[idx];
    if (!vid) return;

    if (isArchivePlaying) {
      onToggleTrack(activeTrack);
    }

    if (vid.paused) {
      userPausedRef.current = false;
      void playReelVideo(idx, isSoundOnRef.current);
    } else {
      userPausedRef.current = true;
      vid.pause();
      setIsVideoPlaying(false);
    }
  }, [activeTrack, isArchivePlaying, onToggleTrack, playReelVideo]);

  const handleToggleSound = useCallback(() => {
    const idx = activeReelIdxRef.current;
    const vid = videoRefs.current[idx];
    if (isArchivePlaying) {
      onToggleTrack(activeTrack);
    }

    if (autoplayMutedFallback && isSoundOn) {
      setAutoplayMutedFallback(false);
      if (vid) {
        vid.muted = false;
        vid.volume = 0.85;
        if (vid.paused && !isInDarkPauseRef.current) {
          userPausedRef.current = false;
          void vid.play().catch(() => undefined);
          setIsVideoPlaying(true);
        }
      }
      return;
    }

    const nextSound = !isSoundOn;
    setIsSoundOn(nextSound);
    setAutoplayMutedFallback(false);

    videoRefs.current.forEach((v) => {
      if (v) {
        v.muted = !nextSound;
        v.volume = 0.85;
      }
    });

    if (vid && nextSound && vid.paused && !isInDarkPauseRef.current) {
      userPausedRef.current = false;
      void vid.play().catch(() => undefined);
      setIsVideoPlaying(true);
    }
  }, [activeTrack, autoplayMutedFallback, isArchivePlaying, isSoundOn, onToggleTrack]);

  const isSoundEnabled = isSoundOn && !autoplayMutedFallback;
  const isWaveAnimating = isSoundEnabled && isVideoPlaying && !isInDarkPause;

  return (
    <div
      ref={trackRef}
      data-testid="dark-mirror-music-stage"
      className="relative h-[430vh] w-full bg-transparent"
    >
      {/* Accessibility landmark heading (visually pure zero-text cinema stage) */}
      <h1 id="heading-archive-main" className="sr-only">
        Озвучка, вокал и голос
      </h1>

      <div
        ref={stageShellRef}
        data-testid="dark-mirror-stage-shell"
        className="sticky top-0 h-screen w-full overflow-hidden bg-transparent"
        style={{ opacity: 0, visibility: 'hidden', pointerEvents: 'none' }}
      >
        <div
          ref={stageContentRef}
          data-testid="dark-mirror-stage-content"
          className="relative flex h-full w-full flex-col justify-between pb-20 pt-16 will-change-transform lg:justify-center lg:pb-20 lg:pt-14"
          style={{ transform: 'scale(0.72)', transformOrigin: '50% 50%' }}
        >
          {/* Whisper-quiet dual-rim obsidian ambiance */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(42% 54% at 22% 48%, rgba(24, 182, 208, 0.06) 0%, transparent 72%), radial-gradient(40% 48% at 76% 54%, rgba(190, 18, 60, 0.07) 0%, transparent 74%)',
            }}
          />

          {/* Responsive Single-Screen Split Stage (Zero Text, Zero Head Crop, Zero Overlap) */}
          <div className="relative z-10 mx-auto flex h-full w-full max-w-[1440px] flex-col items-center justify-evenly gap-4 px-4 sm:px-8 lg:grid lg:grid-cols-12 lg:items-center lg:gap-6 lg:px-10">
          {/* LEFT (Top on Small Screens): Rich Organic Micro-Particle Silhouette + Local Cursor Spotlight + Head Beat Rays */}
          <div className="relative flex h-[40vh] w-full items-center justify-center sm:h-[44vh] lg:col-span-5 lg:h-[86vh] lg:self-end">
            <div
              ref={portraitZoneRef}
              aria-label="Силуэт из световых точек — наведите курсор, чтобы проявить портрет"
              className="relative h-full w-full max-w-[270px] cursor-crosshair select-none sm:max-w-[330px] lg:max-w-[540px]"
            >
              {/* Whisper-soft studio dark depth */}
              <div
                aria-hidden="true"
                className="obsidian-portrait-mask pointer-events-none absolute inset-0 opacity-[0.06]"
              >
                <img
                  src={ARCHIVE_ASSETS.darkMirrorPortrait}
                  alt=""
                  referrerPolicy="no-referrer"
                  draggable={false}
                  className="h-full w-full object-contain object-center brightness-50"
                />
              </div>

              {/* Local Cursor Flashlight Reveal Layer (~155px soft radial mask around pointer) */}
              <div
                ref={portraitRevealImgRef}
                className="pointer-events-none absolute inset-0 will-change-transform"
                style={{ opacity: 0, visibility: 'hidden' }}
              >
                <div className="obsidian-portrait-mask h-full w-full">
                  <img
                    src={ARCHIVE_ASSETS.darkMirrorPortrait}
                    alt="Тёмный студийный портрет с наушниками, часами и подвеской-тузом"
                    referrerPolicy="no-referrer"
                    draggable={false}
                    className="h-full w-full object-contain object-center brightness-[1.05] contrast-[1.06]"
                  />
                </div>
              </div>

              {/* Organic Fine Micro-Particles + Real Voice/Beat Head-Contour Rays Canvas */}
              <canvas
                ref={dotsCanvasRef}
                aria-hidden="true"
                data-testid="dark-mirror-dots-canvas"
                className="pointer-events-none absolute inset-0 z-10 h-full w-full"
              />
            </div>
          </div>

          {/* RIGHT (Middle on Small Screens): Scroll-Driven 3D Vertical Cinema Wheel (Tight Zero-Bar Videos) */}
          <div className="relative flex min-w-0 w-full items-center justify-center lg:col-span-7 lg:pr-2">
            <div
              className="relative flex min-w-0 flex-1 items-center justify-center"
              style={{ perspective: '1100px' }}
            >
              <div
                ref={wheelCardRef}
                className={`group/video relative w-full overflow-hidden rounded-xl bg-[#050608] shadow-[0_20px_64px_rgba(0,0,0,0.75)] will-change-transform ${
                  currentReel.aspect === 'cinema'
                    ? 'aspect-video max-h-[34vh] max-w-[460px] sm:max-h-[38vh] sm:max-w-[540px] lg:max-h-[54vh] lg:max-w-[620px]'
                    : 'aspect-[924/256] max-w-[780px]'
                }`}
                style={{ transformOrigin: '50% 50%' }}
              >
                {/* All 3 videos pre-mounted cleanly (zero flicker/lag on scroll forward or backward!) */}
                {VOICE_DUB_REELS.map((reel, idx) => {
                  const isActive = idx === activeReelIdx;
                  return (
                    <video
                      key={reel.id}
                      ref={(node) => {
                        videoRefs.current[idx] = node;
                      }}
                      src={reel.src}
                      poster={reel.poster}
                      loop
                      playsInline
                      preload={isActive ? 'auto' : 'metadata'}
                      disablePictureInPicture
                      disableRemotePlayback
                      controlsList="nodownload noplaybackrate noremoteplayback"
                      onClick={isActive ? handleToggleVideoPlay : undefined}
                      onTimeUpdate={
                        isActive
                          ? (e) => {
                              const vid = e.currentTarget;
                              if (vid.duration && Number.isFinite(vid.duration)) {
                                setVideoProgress(clamp01(vid.currentTime / vid.duration));
                              }
                            }
                          : undefined
                      }
                      className={`absolute inset-0 h-full w-full bg-[#050608] object-cover transition-opacity duration-200 ${
                        isActive ? 'z-10 cursor-pointer opacity-100' : 'pointer-events-none z-0 opacity-0'
                      }`}
                    />
                  );
                })}

                {/* Minimalist Play / Pause Button on Every Video (hover or paused) */}
                <button
                  type="button"
                  onClick={handleToggleVideoPlay}
                  aria-label={isVideoPlaying ? 'Пауза видео' : 'Воспроизвести видео'}
                  className={`absolute left-1/2 top-1/2 z-20 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-[#050608]/65 text-white backdrop-blur-md transition-all duration-300 hover:scale-105 hover:border-[#E11D48] hover:bg-[#E11D48]/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
                    isVideoPlaying && !isInDarkPause
                      ? 'opacity-0 group-hover/video:opacity-100 focus-visible:opacity-100'
                      : 'opacity-100'
                  }`}
                >
                  {isVideoPlaying ? (
                    <Pause className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Play className="ml-0.5 h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {/* Whisper-Quiet Vertical Wheel Position Hairlines (Zero Text — Clickable to Scroll Wheel) */}
            <div
              role="tablist"
              aria-label="Колесо видео озвучки"
              className="ml-3 hidden flex-col items-center gap-3 sm:flex"
            >
              {VOICE_DUB_REELS.map((reel, idx) => {
                const isCurrent = idx === activeReelIdx;
                return (
                  <button
                    key={reel.id}
                    type="button"
                    role="tab"
                    aria-selected={isCurrent}
                    aria-label={`Сцена ${reel.index}`}
                    onClick={() => scrollToWheelReel(idx)}
                    className="group/tick flex items-center justify-center p-1.5 focus-visible:outline-2 focus-visible:outline-[#18B6D0]"
                  >
                    <span className="relative block h-7 w-[2px] overflow-hidden rounded-full bg-white/15 transition-colors group-hover/tick:bg-white/35">
                      {isCurrent && (
                        <span
                          className="absolute inset-x-0 top-0 block rounded-full bg-gradient-to-b from-[#18B6D0] via-white to-[#E11D48] transition-[height] duration-150"
                          style={{ height: `${Math.max(14, videoProgress * 100)}%` }}
                        />
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* BOTTOM CENTER: Compact Floating Circular Animated Sound-Wave Orb in Dedicated Safe Lane */}
        <div className="pointer-events-none absolute inset-x-0 bottom-5 z-30 flex justify-center">
          <button
            type="button"
            onClick={handleToggleSound}
            data-testid="dub-sound-toggle"
            aria-pressed={isSoundEnabled}
            aria-label={isSoundEnabled ? 'Выключить звук видео' : 'Включить звук видео'}
            className="group/orb pointer-events-auto relative flex h-11 w-11 items-center justify-center rounded-full border border-white/18 bg-[#090B10]/85 text-white shadow-[0_8px_32px_rgba(0,0,0,0.6)] backdrop-blur-md transition-all duration-300 hover:scale-105 hover:border-white/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E11D48]"
          >
            {isWaveAnimating && (
              <>
                <span
                  aria-hidden="true"
                  className="animate-sound-ripple pointer-events-none absolute inset-0 rounded-full border border-[#E11D48]/50"
                />
                <span
                  aria-hidden="true"
                  className="animate-sound-ripple-delayed pointer-events-none absolute inset-0 rounded-full border border-[#18B6D0]/40"
                />
              </>
            )}

            {autoplayMutedFallback && isSoundOn && (
              <span
                aria-hidden="true"
                className="animate-sound-ripple pointer-events-none absolute inset-0 rounded-full border border-white/45"
              />
            )}

            {isSoundEnabled ? (
              <span aria-hidden="true" className="relative z-10 flex h-4 items-center gap-[2.5px]">
                <span
                  className={`${isWaveAnimating ? 'animate-sound-bar' : ''} h-2.5 w-[1.8px] rounded-full bg-[#18B6D0]`}
                  style={{ animationDuration: '0.78s', animationDelay: '0ms' }}
                />
                <span
                  className={`${isWaveAnimating ? 'animate-sound-bar' : ''} h-4 w-[1.8px] rounded-full bg-white`}
                  style={{ animationDuration: '0.62s', animationDelay: '130ms' }}
                />
                <span
                  className={`${isWaveAnimating ? 'animate-sound-bar' : ''} h-3 w-[1.8px] rounded-full bg-[#E11D48]`}
                  style={{ animationDuration: '0.86s', animationDelay: '70ms' }}
                />
                <span
                  className={`${isWaveAnimating ? 'animate-sound-bar' : ''} h-4 w-[1.8px] rounded-full bg-white`}
                  style={{ animationDuration: '0.7s', animationDelay: '200ms' }}
                />
                <span
                  className={`${isWaveAnimating ? 'animate-sound-bar' : ''} h-2.5 w-[1.8px] rounded-full bg-[#18B6D0]`}
                  style={{ animationDuration: '0.82s', animationDelay: '110ms' }}
                />
              </span>
            ) : (
              <VolumeX
                className="relative z-10 h-4 w-4 text-[#9CA3AF] transition-colors group-hover/orb:text-white"
                aria-hidden="true"
              />
            )}
          </button>
        </div>
        </div>
      </div>
    </div>
  );
}
