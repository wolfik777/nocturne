import { useEffect, useRef } from 'react';
import { ARCHIVE_ASSETS, CINEMA_REEL_FRAMES } from '../data/archiveManifest';
import {
  ACTIVE_CINEMA_FRAMES,
  CINEMA_FRAME_COUNT,
  clamp01,
  computeCinemaStage,
  getCinemaFrameUrl,
} from '../utils/cinemaScroll';

interface CinemaApertureIntroProps {
  onHeaderRevealChange?: (revealed: boolean) => void;
  onLightStageChange?: (isLight: boolean) => void;
}

const FRAME_WIDTH = 540;
const FRAME_HEIGHT = 960;
const CRYSTAL_BUFFER_SIZE = 560;

interface FlyDepthMote {
  angle: number;
  ring: number;
  speed: number;
  radius: number;
  tint: 'silver' | 'cyan' | 'ruby';
}

const FLY_DEPTH_MOTES: readonly FlyDepthMote[] = Array.from({ length: 28 }, (_, i) => {
  const golden = i * 2.399963229728653;
  return {
    angle: golden,
    ring: 0.12 + ((i * 37) % 100) / 145,
    speed: 0.82 + ((i * 19) % 10) * 0.055,
    radius: 0.9 + ((i * 13) % 7) * 0.28,
    tint: i % 5 === 0 ? 'ruby' : i % 3 === 0 ? 'cyan' : 'silver',
  };
});

function buildProgressiveFrameOrder(activeFrames: readonly number[]): number[] {
  const order: number[] = [];
  const seen = new Set<number>();
  const add = (frameIdx: number) => {
    if (!seen.has(frameIdx)) {
      seen.add(frameIdx);
      order.push(frameIdx);
    }
  };
  if (activeFrames.length === 0) return order;
  add(activeFrames[0]);
  add(activeFrames[activeFrames.length - 1]);
  for (let i = 0; i < activeFrames.length; i += 4) add(activeFrames[i]);
  for (let i = 2; i < activeFrames.length; i += 4) add(activeFrames[i]);
  for (let i = 1; i < activeFrames.length; i += 2) add(activeFrames[i]);
  return order;
}

/**
 * Pure Full-Screen Living-Film Intro & 3D Crystal Stage (640vh):
 * - Screen 1: Silent, commanding full-screen light-studio opening (Photo 1, zero text, zero box, TopBar hidden).
 * - Screens 2–3: Seamless rack-focus dolly into borderless continuous video (gaze -> slowed Ace pendant -> watch & 3 rings),
 *   gradually dimming from bright studio silver into obsidian #050608 (zero dark flash, zero harsh border box).
 * - Screen 4: Optical pullback into centered 3D crystal reflection -> unobstructed Diamond (TL) & Ruby (BR) crystals
 *   framing pure, larger, narrower centered «Новости» typography (zero dark card box).
 */
export function CinemaApertureIntro({
  onHeaderRevealChange,
  onLightStageChange,
}: CinemaApertureIntroProps) {
  const trackRef = useRef<HTMLElement | null>(null);
  const studioBaseRef = useRef<HTMLDivElement | null>(null);
  const photo1BackdropRef = useRef<HTMLDivElement | null>(null);
  const photo1Ref = useRef<HTMLDivElement | null>(null);
  const mistVeilRef = useRef<HTMLDivElement | null>(null);
  const backdropWrapRef = useRef<HTMLDivElement | null>(null);
  const backdropCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const darknessVeilRef = useRef<HTMLDivElement | null>(null);
  const ambientSilverRef = useRef<HTMLDivElement | null>(null);
  const ambientRubyRef = useRef<HTMLDivElement | null>(null);
  const vignetteRef = useRef<HTMLDivElement | null>(null);
  const canvasWrapRef = useRef<HTMLDivElement | null>(null);
  const pullbackIrisRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const prismCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const newsRevealRef = useRef<HTMLDivElement | null>(null);
  const scrollCueRef = useRef<HTMLDivElement | null>(null);

  const onHeaderRevealRef = useRef(onHeaderRevealChange);
  onHeaderRevealRef.current = onHeaderRevealChange;
  const onLightStageRef = useRef(onLightStageChange);
  onLightStageRef.current = onLightStageChange;

  const framesRef = useRef<(HTMLImageElement | null)[]>(new Array(CINEMA_FRAME_COUNT).fill(null));
  const drawnFrameRef = useRef<number>(-1);
  const desiredFrameRef = useRef<number>(ACTIVE_CINEMA_FRAMES[0] ?? 0);

  const diamondCrystalImgRef = useRef<HTMLImageElement | null>(null);
  const rubyCrystalImgRef = useRef<HTMLImageElement | null>(null);

  // Preload full continuous video frames & photorealistic 3D crystal cutouts
  useEffect(() => {
    let cancelled = false;
    const queue = buildProgressiveFrameOrder(ACTIVE_CINEMA_FRAMES);
    let cursor = 0;
    const CONCURRENCY = 6;

    const diamondImg = new Image();
    diamondImg.decoding = 'async';
    diamondImg.onload = () => {
      if (!cancelled) diamondCrystalImgRef.current = diamondImg;
    };
    diamondImg.src = ARCHIVE_ASSETS.shardDiamond3d;

    const rubyImg = new Image();
    rubyImg.decoding = 'async';
    rubyImg.onload = () => {
      if (!cancelled) rubyCrystalImgRef.current = rubyImg;
    };
    rubyImg.src = ARCHIVE_ASSETS.gemRuby3d;

    const drawIfReady = (targetIdx: number) => {
      const canvas = canvasRef.current;
      const backdropCanvas = backdropCanvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d', { alpha: false });
      const bCtx = backdropCanvas?.getContext('2d', { alpha: false });
      if (!ctx) return;

      const frames = framesRef.current;
      let img = frames[targetIdx];
      let actualIdx = targetIdx;

      if (!img) {
        for (let offset = 1; offset < CINEMA_FRAME_COUNT; offset++) {
          const prev = targetIdx - offset;
          if (prev >= 0 && frames[prev]) {
            img = frames[prev];
            actualIdx = prev;
            break;
          }
          const next = targetIdx + offset;
          if (next < CINEMA_FRAME_COUNT && frames[next]) {
            img = frames[next];
            actualIdx = next;
            break;
          }
        }
      }

      if (img && drawnFrameRef.current !== actualIdx) {
        ctx.drawImage(img, 0, 0, FRAME_WIDTH, FRAME_HEIGHT);
        if (bCtx) {
          bCtx.drawImage(img, 0, 0, FRAME_WIDTH, FRAME_HEIGHT);
        }
        drawnFrameRef.current = actualIdx;
      }
    };

    const loadNext = () => {
      if (cancelled || cursor >= queue.length) return;
      const idx = queue[cursor++];
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        if (cancelled) return;
        framesRef.current[idx] = img;
        if (idx === desiredFrameRef.current || drawnFrameRef.current === -1) {
          drawIfReady(desiredFrameRef.current);
        }
        loadNext();
      };
      img.onerror = () => {
        if (!cancelled) loadNext();
      };
      img.src = getCinemaFrameUrl(idx);
    };

    for (let i = 0; i < CONCURRENCY; i++) {
      loadNext();
    }

    return () => {
      cancelled = true;
    };
  }, []);

  // 60fps Passive Scroll + Smooth 3D Crystal Reflection & Dispersion Canvas
  useEffect(() => {
    const trackEl = trackRef.current;
    if (!trackEl) return;

    let rafId: number | null = null;
    let targetProgress = 0;
    let currentProgress = 0;
    let targetPtrX = 0;
    let targetPtrY = 0;
    let currentPtrX = 0;
    let currentPtrY = 0;
    let lastHeaderRevealed = false;
    let lastLightStage = true;
    let cachedTrackTop = trackEl.offsetTop;
    let cachedScrollable = Math.max(1, trackEl.offsetHeight - window.innerHeight);
    let viewportW = window.innerWidth;
    let viewportH = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let lastCrystalLayerActive = false;

    const subjectFeatherCanvas = document.createElement('canvas');
    subjectFeatherCanvas.width = CRYSTAL_BUFFER_SIZE;
    subjectFeatherCanvas.height = CRYSTAL_BUFFER_SIZE;
    const subjectFeatherCtx = subjectFeatherCanvas.getContext('2d');

    const crystalReflectCanvas = document.createElement('canvas');
    crystalReflectCanvas.width = CRYSTAL_BUFFER_SIZE;
    crystalReflectCanvas.height = CRYSTAL_BUFFER_SIZE;
    const crystalReflectCtx = crystalReflectCanvas.getContext('2d');

    const resizeCanvases = () => {
      const pc = prismCanvasRef.current;
      viewportW = pc?.clientWidth || window.innerWidth;
      viewportH = pc?.clientHeight || window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (pc) {
        pc.width = Math.round(viewportW * dpr);
        pc.height = Math.round(viewportH * dpr);
      }
    };

    const getBestFrameImg = (targetIdx: number): HTMLImageElement | null => {
      const frames = framesRef.current;
      const direct = frames[targetIdx];
      if (direct) return direct;
      for (let offset = 1; offset < CINEMA_FRAME_COUNT; offset++) {
        const prev = targetIdx - offset;
        if (prev >= 0 && frames[prev]) return frames[prev];
        const next = targetIdx + offset;
        if (next < CINEMA_FRAME_COUNT && frames[next]) return frames[next];
      }
      return null;
    };

    const drawFrame = (targetIdx: number) => {
      desiredFrameRef.current = targetIdx;
      const canvas = canvasRef.current;
      const backdropCanvas = backdropCanvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d', { alpha: false });
      const bCtx = backdropCanvas?.getContext('2d', { alpha: false });
      if (!ctx) return;

      const frames = framesRef.current;
      let img = frames[targetIdx];
      let actualIdx = targetIdx;

      if (!img) {
        for (let offset = 1; offset < CINEMA_FRAME_COUNT; offset++) {
          const prev = targetIdx - offset;
          if (prev >= 0 && frames[prev]) {
            img = frames[prev];
            actualIdx = prev;
            break;
          }
          const next = targetIdx + offset;
          if (next < CINEMA_FRAME_COUNT && frames[next]) {
            img = frames[next];
            actualIdx = next;
            break;
          }
        }
      }

      if (img && drawnFrameRef.current !== actualIdx) {
        ctx.drawImage(img, 0, 0, FRAME_WIDTH, FRAME_HEIGHT);
        if (bCtx) {
          bCtx.drawImage(img, 0, 0, FRAME_WIDTH, FRAME_HEIGHT);
        }
        drawnFrameRef.current = actualIdx;
      }
    };

    const composeCrystalReflection = (
      crystalImg: HTMLImageElement,
      frameImg: HTMLImageElement | null,
      reflectionAlpha: number,
      pullback: number,
    ): HTMLCanvasElement | null => {
      if (!subjectFeatherCtx || !crystalReflectCtx) return null;
      const S = CRYSTAL_BUFFER_SIZE;
      const natW = crystalImg.naturalWidth || S;
      const natH = crystalImg.naturalHeight || S;
      const aspect = natW / natH;
      const cW = aspect >= 1 ? S : S * aspect;
      const cH = aspect >= 1 ? S / aspect : S;
      const cX = (S - cW) * 0.5;
      const cY = (S - cH) * 0.5;

      crystalReflectCtx.clearRect(0, 0, S, S);
      crystalReflectCtx.globalCompositeOperation = 'source-over';
      crystalReflectCtx.globalAlpha = 1;
      crystalReflectCtx.drawImage(crystalImg, cX, cY, cW, cH);

      if (frameImg && frameImg.complete && reflectionAlpha > 0.01) {
        subjectFeatherCtx.clearRect(0, 0, S, S);
        subjectFeatherCtx.globalCompositeOperation = 'source-over';
        subjectFeatherCtx.globalAlpha = 1;

        const targetW = S * (0.76 - pullback * 0.08);
        const targetH = targetW * (FRAME_HEIGHT / FRAME_WIDTH);
        const offsetX = (S - targetW) * 0.5;
        const offsetY = (S - targetH) * 0.56;

        subjectFeatherCtx.drawImage(frameImg, offsetX, offsetY, targetW, targetH);

        subjectFeatherCtx.globalCompositeOperation = 'destination-in';
        const horizMask = subjectFeatherCtx.createLinearGradient(offsetX, 0, offsetX + targetW, 0);
        horizMask.addColorStop(0, 'rgba(0,0,0,0)');
        horizMask.addColorStop(0.2, 'rgba(0,0,0,0.65)');
        horizMask.addColorStop(0.36, 'rgba(0,0,0,1)');
        horizMask.addColorStop(0.64, 'rgba(0,0,0,1)');
        horizMask.addColorStop(0.8, 'rgba(0,0,0,0.65)');
        horizMask.addColorStop(1, 'rgba(0,0,0,0)');
        subjectFeatherCtx.fillStyle = horizMask;
        subjectFeatherCtx.fillRect(0, 0, S, S);

        const radMask = subjectFeatherCtx.createRadialGradient(
          S * 0.5,
          S * 0.5,
          S * 0.08,
          S * 0.5,
          S * 0.5,
          S * 0.44,
        );
        radMask.addColorStop(0, 'rgba(0,0,0,1)');
        radMask.addColorStop(0.62, 'rgba(0,0,0,0.72)');
        radMask.addColorStop(1, 'rgba(0,0,0,0)');
        subjectFeatherCtx.fillStyle = radMask;
        subjectFeatherCtx.fillRect(0, 0, S, S);

        crystalReflectCtx.globalCompositeOperation = 'source-atop';
        crystalReflectCtx.globalAlpha = clamp01(reflectionAlpha * 0.78);
        crystalReflectCtx.drawImage(subjectFeatherCanvas, 0, 0);

        crystalReflectCtx.globalCompositeOperation = 'screen';
        crystalReflectCtx.globalAlpha = 0.74;
        crystalReflectCtx.drawImage(crystalImg, cX, cY, cW, cH);
      }

      crystalReflectCtx.globalCompositeOperation = 'source-over';
      crystalReflectCtx.globalAlpha = 1;
      return crystalReflectCanvas;
    };

    /**
     * Renders centered 3D crystal reflection + unobstructed Diamond (TL) & Ruby (BR)
     * crystals framing the centered «Новости» typography harmoniously on pure obsidian.
     */
    const drawCrystalStage = (
      presence: number,
      pullback: number,
      splitProgress: number,
      splitOpacity: number,
      flyOutProgress: number,
      frameIdx: number,
      px: number,
      py: number,
    ) => {
      const pc = prismCanvasRef.current;
      if (!pc) return;
      const ctx = pc.getContext('2d');
      if (!ctx) return;

      // Lazily keep backing buffer 1:1 with rendered CSS box (prevents mobile URL-bar CSS stretching!)
      const cssW = pc.clientWidth || window.innerWidth;
      const cssH = pc.clientHeight || window.innerHeight;
      const targetBufW = Math.round(cssW * dpr);
      const targetBufH = Math.round(cssH * dpr);
      if (pc.width !== targetBufW || pc.height !== targetBufH) {
        viewportW = cssW;
        viewportH = cssH;
        pc.width = targetBufW;
        pc.height = targetBufH;
      }

      const drawAspectCentered = (
        src: HTMLImageElement | HTMLCanvasElement,
        maxDim: number,
      ) => {
        const natW = src instanceof HTMLCanvasElement ? src.width : src.naturalWidth || 1;
        const natH = src instanceof HTMLCanvasElement ? src.height : src.naturalHeight || 1;
        const aspect = natW / natH;
        const drawW = aspect >= 1 ? maxDim : maxDim * aspect;
        const drawH = aspect >= 1 ? maxDim / aspect : maxDim;
        ctx.drawImage(src, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
      };

      const isActive = presence > 0.004 || splitOpacity > 0.004;
      if (!isActive) {
        if (lastCrystalLayerActive) {
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.clearRect(0, 0, pc.width, pc.height);
          lastCrystalLayerActive = false;
        }
        return;
      }

      lastCrystalLayerActive = true;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, viewportW, viewportH);

      const diamondImg = diamondCrystalImgRef.current;
      const rubyImg = rubyCrystalImgRef.current;
      if (!diamondImg || !diamondImg.complete) return;

      const isMobile = viewportW < 768;
      const frameImg = getBestFrameImg(frameIdx);

      const easedPull = pullback * pullback * (3 - 2 * pullback);
      const centerX = viewportW * 0.5 + px * 0.65;
      const centerY = viewportH * 0.5 + py * 0.45;

      const baseCrystalSize = isMobile
        ? Math.min(viewportW * 0.72, viewportH * 0.44)
        : Math.min(viewportW * 0.34, viewportH * 0.52);

      // PHASE A: Centered 3D Crystal Encasing Receding Subject
      if (presence > 0.004 && splitProgress < 0.25) {
        const wholeAlpha = presence * (1 - clamp01(splitProgress / 0.25));
        const scale = 1.32 - easedPull * 0.32;
        const size = baseCrystalSize * scale;
        const reflectionStrength = 0.92 * (1 - clamp01(splitProgress / 0.25));
        const composed = composeCrystalReflection(
          diamondImg,
          frameImg,
          reflectionStrength,
          easedPull,
        );

        ctx.save();
        ctx.translate(centerX, centerY);
        ctx.rotate((1 - easedPull) * 0.12);
        ctx.globalAlpha = wholeAlpha;
        drawAspectCentered(composed ?? diamondImg, size);
        ctx.globalCompositeOperation = 'screen';
        ctx.globalAlpha = wholeAlpha * 0.22;
        drawAspectCentered(diamondImg, size);
        ctx.restore();
      }

      // PHASE B + C: Smooth Curved Split -> Hold around «Новости» -> Deep Perspective Fly-Through Exit
      if (splitOpacity > 0.004 && splitProgress > 0.001) {
        const easeCleave = 1 - Math.pow(1 - splitProgress, 2.3);
        const flyEase = flyOutProgress > 0.001 ? Math.pow(flyOutProgress, 1.65) : 0;
        // True optical perspective factor: crystals start gently drifting, then sweep massively past the camera lens
        const perspPull = flyEase > 0.001 ? 1 / (1 - flyEase * 0.62) - 1 : 0;

        // Subtle forward-rushing optical depth motes & horizon pull so the camera physically feels like flying inward
        if (flyOutProgress > 0.015) {
          const moteEnvelope =
            clamp01((flyOutProgress - 0.015) / 0.16) * (1 - clamp01((flyOutProgress - 0.86) / 0.14));

          if (moteEnvelope > 0.005) {
            const portalRadius = Math.max(viewportW, viewportH) * (0.18 + flyEase * 0.56);
            const portalGrad = ctx.createRadialGradient(
              centerX,
              centerY,
              0,
              centerX,
              centerY,
              portalRadius,
            );
            portalGrad.addColorStop(0, `rgba(24, 182, 208, ${(0.065 * moteEnvelope).toFixed(4)})`);
            portalGrad.addColorStop(0.45, `rgba(120, 20, 52, ${(0.04 * moteEnvelope).toFixed(4)})`);
            portalGrad.addColorStop(1, 'rgba(5, 6, 8, 0)');
            ctx.save();
            ctx.fillStyle = portalGrad;
            ctx.fillRect(0, 0, viewportW, viewportH);

            const maxDim = Math.hypot(viewportW, viewportH) * 0.62;
            for (let i = 0; i < FLY_DEPTH_MOTES.length; i += 1) {
              const m = FLY_DEPTH_MOTES[i];
              const travel = m.ring + flyOutProgress * m.speed * 1.12;
              const depth = travel % 1.15;
              const radialScale = Math.pow(depth, 1.95);
              const dist = radialScale * maxDim;
              if (dist < 18) continue;

              const cosA = Math.cos(m.angle);
              const sinA = Math.sin(m.angle);
              const mx = centerX + cosA * dist;
              const my = centerY + sinA * dist;
              if (mx < -24 || mx > viewportW + 24 || my < -24 || my > viewportH + 24) continue;

              const streakLen = Math.min(18, 2 + radialScale * 16 * flyOutProgress);
              const tailX = mx - cosA * streakLen;
              const tailY = my - sinA * streakLen;
              const dotAlpha =
                moteEnvelope *
                clamp01(depth * 2.4) *
                (1 - clamp01((depth - 0.82) / 0.33)) *
                (m.tint === 'silver' ? 0.32 : 0.28);

              const color =
                m.tint === 'ruby'
                  ? `rgba(225, 29, 72, ${dotAlpha.toFixed(3)})`
                  : m.tint === 'cyan'
                    ? `rgba(120, 214, 232, ${dotAlpha.toFixed(3)})`
                    : `rgba(232, 238, 248, ${dotAlpha.toFixed(3)})`;

              ctx.strokeStyle = color;
              ctx.lineWidth = m.radius * (0.7 + radialScale * 0.7);
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.moveTo(tailX, tailY);
              ctx.lineTo(mx, my);
              ctx.stroke();
            }
            ctx.restore();
          }
        }

        const cornerX = viewportW * (isMobile ? 0.265 : 0.295);
        const cornerYTL = viewportH * (isMobile ? 0.235 : 0.215);
        const cornerYBR = viewportH * (isMobile ? 0.25 : 0.23);

        const tlDist = Math.hypot(cornerX, cornerYTL);
        const brDist = Math.hypot(cornerX, cornerYBR);
        const angleBaseTL = Math.atan2(-cornerYTL, -cornerX);
        const angleBaseBR = Math.atan2(cornerYBR, cornerX);
        const curveArc = 0.72;

        const baseShardSize =
          (isMobile
            ? Math.min(viewportW * 0.45, viewportH * 0.25, 186)
            : Math.min(viewportW * 0.175, 224)) *
          (1.14 - easeCleave * 0.14);
        const flyScale = 1 + perspPull * (isMobile ? 0.68 : 0.86);
        const shardSize = baseShardSize * flyScale;

        const safeTopFloor = (isMobile ? 76 : 114) + baseShardSize * 0.46;
        const safeBottomCeil = viewportH - (isMobile ? 28 : 42) - baseShardSize * 0.46;

        const residualReflect = (1 - clamp01(splitProgress * 2.2)) * 0.65;
        const diamondDisplay =
          residualReflect > 0.02
            ? (composeCrystalReflection(diamondImg, frameImg, residualReflect, 1) ?? diamondImg)
            : diamondImg;

        // 1. Upper-Left Diamond Crystal (glides closer to camera lens and sweeps past left periphery)
        const angTL = angleBaseTL - (1 - easeCleave) * curveArc;
        const settledTlX = Math.max(
          baseShardSize * 0.54 + 14,
          centerX + Math.cos(angTL) * tlDist * easeCleave + px * 0.85,
        );
        const settledTlY = Math.max(
          safeTopFloor,
          centerY + Math.sin(angTL) * tlDist * easeCleave + py * 0.5,
        );
        const tlX = settledTlX - perspPull * viewportW * (isMobile ? 0.42 : 0.36);
        const tlY = settledTlY - perspPull * viewportH * (isMobile ? 0.26 : 0.22);
        const tlRot = -0.18 * easeCleave - flyEase * 0.44;

        ctx.save();
        ctx.translate(tlX, tlY);
        ctx.rotate(tlRot);
        ctx.globalAlpha = splitOpacity;
        drawAspectCentered(diamondDisplay, shardSize);
        ctx.globalCompositeOperation = 'screen';
        ctx.globalAlpha = splitOpacity * (0.16 + flyEase * 0.22);
        drawAspectCentered(diamondImg, shardSize);
        ctx.restore();

        // 2. Lower-Right Ruby Crystal (glides closer to camera lens and sweeps past right periphery)
        if (rubyImg && rubyImg.complete) {
          const rubyEntry = clamp01((splitProgress - 0.04) / 0.24);
          const rubyAlpha = splitOpacity * rubyEntry;
          if (rubyAlpha > 0.005) {
            const angBR = angleBaseBR - (1 - easeCleave) * curveArc;
            const settledBrX = Math.min(
              viewportW - baseShardSize * 0.54 - 14,
              centerX + Math.cos(angBR) * brDist * easeCleave - px * 0.8,
            );
            const settledBrY = Math.min(
              safeBottomCeil,
              centerY + Math.sin(angBR) * brDist * easeCleave - py * 0.45,
            );
            const brX = settledBrX + perspPull * viewportW * (isMobile ? 0.42 : 0.36);
            const brY = settledBrY + perspPull * viewportH * (isMobile ? 0.26 : 0.22);
            const brRot = 0.22 * easeCleave + flyEase * 0.46;

            ctx.save();
            ctx.translate(brX, brY);
            ctx.rotate(brRot);
            ctx.globalAlpha = rubyAlpha;
            drawAspectCentered(rubyImg, shardSize);
            ctx.globalCompositeOperation = 'screen';
            ctx.globalAlpha = rubyAlpha * (0.16 + flyEase * 0.22);
            drawAspectCentered(rubyImg, shardSize);
            ctx.restore();
          }
        }
      }
    };

    const applyStageToDom = (progress: number, px: number, py: number) => {
      const stage = computeCinemaStage(progress);

      trackEl.dataset.phase = String(stage.phase);
      trackEl.dataset.videoProgress = String(stage.videoProgress);
      trackEl.dataset.frame = String(stage.frameIndex);
      trackEl.dataset.headerRevealed = stage.isHeaderRevealed ? 'true' : 'false';
      trackEl.dataset.darkness = String(stage.darknessProgress);
      trackEl.dataset.crystalPullback = String(stage.crystalPullbackProgress);
      trackEl.dataset.crystalSplit = String(stage.crystalSplitProgress);
      trackEl.dataset.newsOpacity = String(stage.newsTitleOpacity);

      if (stage.isHeaderRevealed !== lastHeaderRevealed) {
        lastHeaderRevealed = stage.isHeaderRevealed;
        onHeaderRevealRef.current?.(stage.isHeaderRevealed);
      }

      if (stage.isLightStage !== lastLightStage) {
        lastLightStage = stage.isLightStage;
        onLightStageRef.current?.(stage.isLightStage);
      }

      // 0. Continuous bright studio cyclorama base (zero dark flash)
      const studioBase = studioBaseRef.current;
      if (studioBase) {
        const baseOp = 1 - stage.darknessProgress;
        studioBase.style.opacity = String(baseOp);
        studioBase.style.visibility = baseOp <= 0.004 ? 'hidden' : 'visible';
      }

      // 1A. Photo 1 studio cyclorama backdrop with subtle counter-parallax depth
      const p1Bg = photo1BackdropRef.current;
      if (p1Bg) {
        p1Bg.style.opacity = String(stage.photo1Opacity);
        p1Bg.style.visibility = stage.photo1Opacity <= 0.004 ? 'hidden' : 'visible';
        p1Bg.style.transform = `translate3d(${(-px * 0.45).toFixed(2)}px, ${(-py * 0.35).toFixed(2)}px, 0)`;
      }

      // 1B. Full-screen Photo 1 subject with targeted face/collar rack-focus dolly push into Video Frame 1
      const p1 = photo1Ref.current;
      if (p1) {
        p1.style.opacity = String(stage.photo1Opacity);
        p1.style.visibility = stage.photo1Opacity <= 0.004 ? 'hidden' : 'visible';
        const dollyY = (stage.photo1Scale - 1) * 210;
        p1.style.transform = `translate3d(${(px * 0.55).toFixed(2)}px, ${(dollyY + py * 0.3).toFixed(2)}px, 0) scale(${stage.photo1Scale.toFixed(4)})`;
        p1.style.filter = stage.photo1Blur > 0.05 ? `blur(${stage.photo1Blur.toFixed(2)}px)` : 'none';
      }

      // 1C. Luminous studio air bridge between Photo 1 and Video
      const mv = mistVeilRef.current;
      if (mv) {
        mv.style.opacity = String(stage.transitionMistOpacity);
        mv.style.visibility = stage.transitionMistOpacity <= 0.004 ? 'hidden' : 'visible';
      }

      // 2A. Synchronized living video backdrop gradually dimming into obsidian
      const bw = backdropWrapRef.current;
      if (bw) {
        const bgOp = stage.videoOpacity * (1 - stage.darknessProgress * 0.86);
        bw.style.opacity = String(bgOp);
        bw.style.visibility = bgOp <= 0.004 ? 'hidden' : 'visible';
      }

      const darkVeil = darknessVeilRef.current;
      if (darkVeil) {
        const veilAlpha = stage.darknessProgress * 0.94;
        darkVeil.style.opacity = String(veilAlpha);
        darkVeil.style.visibility = veilAlpha <= 0.004 ? 'hidden' : 'visible';
      }

      // 2A-bis. Light-to-Crystal color bridge: cool silver on Ace pendant -> deep muted ruby on 3 rings
      const silverGlow = ambientSilverRef.current;
      if (silverGlow) {
        const sOp = stage.videoOpacity * stage.darknessProgress * (1 - stage.ambientRubyProgress * 0.72);
        silverGlow.style.opacity = String(sOp);
        silverGlow.style.visibility = sOp <= 0.004 ? 'hidden' : 'visible';
      }

      const rubyGlow = ambientRubyRef.current;
      if (rubyGlow) {
        const rOp = stage.videoOpacity * stage.ambientRubyProgress;
        rubyGlow.style.opacity = String(rOp);
        rubyGlow.style.visibility = rOp <= 0.004 ? 'hidden' : 'visible';
      }

      const vig = vignetteRef.current;
      if (vig) {
        const vigOp = stage.videoOpacity * (stage.darknessProgress * 0.92);
        vig.style.opacity = String(vigOp);
        vig.style.visibility = vigOp <= 0.004 ? 'hidden' : 'visible';
      }

      // 2B. Full continuous borderless Video -> subtle organic camera breath -> pullback iris into 3D crystal
      const cw = canvasWrapRef.current;
      const pullEase =
        stage.crystalPullbackProgress *
        stage.crystalPullbackProgress *
        (3 - 2 * stage.crystalPullbackProgress);
      if (cw) {
        cw.style.opacity = String(stage.videoOpacity);
        cw.style.visibility = stage.videoOpacity <= 0.004 ? 'hidden' : 'visible';
        const enterBoost = (stage.videoEnterBlur / 6) * 0.045;
        // Organic cinema breath: slightly tighter, more intimate framing on Ace pendant & rings before pullback
        const cinemaBreath =
          viewportW >= 768 ? Math.sin(stage.videoProgress * Math.PI) * 0.042 * (1 - pullEase) : 0;
        const pullScale = 1.0 + enterBoost + cinemaBreath - pullEase * (viewportW < 768 ? 0.48 : 0.56);
        const pullLiftY = -pullEase * (viewportW < 768 ? 16 : 24);
        cw.style.transform = `translate3d(${(px * 0.35).toFixed(2)}px, ${(pullLiftY + py * 0.22).toFixed(2)}px, 0) scale(${pullScale.toFixed(4)})`;
        cw.style.filter =
          stage.videoEnterBlur > 0.05 ? `blur(${stage.videoEnterBlur.toFixed(2)}px)` : 'none';
      }

      const iris = pullbackIrisRef.current;
      if (iris) {
        const irisAlpha = clamp01(pullEase * 1.45);
        iris.style.opacity = String(irisAlpha);
        iris.style.visibility = irisAlpha <= 0.004 ? 'hidden' : 'visible';
      }

      if (stage.videoOpacity > 0.004 || stage.crystalPresence > 0.004 || drawnFrameRef.current === -1) {
        drawFrame(stage.frameIndex);
      }

      const videoCanvas = canvasRef.current;
      if (videoCanvas) {
        const v = stage.videoProgress;
        const focusY =
          v <= 0.34
            ? 20 + (v / 0.34) * 14
            : v <= 0.58
              ? 34 + ((v - 0.34) / 0.24) * 20
              : 54 + ((v - 0.58) / 0.42) * 22;
        videoCanvas.style.objectPosition = `50% ${focusY.toFixed(1)}%`;
      }

      // 3. Centered 3D Crystal Reflection, Split & Fly-Through Exit
      drawCrystalStage(
        stage.crystalPresence,
        stage.crystalPullbackProgress,
        stage.crystalSplitProgress,
        stage.splitCrystalsOpacity,
        stage.crystalFlyOutProgress,
        stage.frameIndex,
        px,
        py,
      );

      // 4. Pure Centered «Новости» Typography (no box, dissolves in soft optical blur during crystal fly-through)
      const newsEl = newsRevealRef.current;
      if (newsEl) {
        const nOp = stage.newsTitleOpacity;
        newsEl.style.opacity = String(nOp);
        newsEl.style.visibility = nOp <= 0.004 ? 'hidden' : 'visible';
        const enterLiftY = stage.crystalFlyOutProgress > 0.001 ? 0 : (1 - nOp) * 14;
        newsEl.style.transform = `translate3d(0, ${enterLiftY.toFixed(1)}px, 0) scale(${stage.newsTitleScale.toFixed(4)})`;
        newsEl.style.filter =
          stage.newsTitleBlur > 0.05 ? `blur(${stage.newsTitleBlur.toFixed(2)}px)` : 'none';
      }

      // 5. Minimal 1px scroll thread at rest
      const cue = scrollCueRef.current;
      if (cue) {
        cue.style.opacity = String(stage.scrollCueOpacity);
        cue.style.visibility = stage.scrollCueOpacity <= 0.004 ? 'hidden' : 'visible';
      }
    };

    const tick = () => {
      rafId = null;
      const dp = targetProgress - currentProgress;
      const dx = targetPtrX - currentPtrX;
      const dy = targetPtrY - currentPtrY;

      if (Math.abs(dp) > 0.35 || Math.abs(dp) < 0.0004) {
        currentProgress = targetProgress;
      } else {
        currentProgress += dp * 0.24;
      }

      if (Math.abs(dx) < 0.04) currentPtrX = targetPtrX;
      else currentPtrX += dx * 0.14;

      if (Math.abs(dy) < 0.04) currentPtrY = targetPtrY;
      else currentPtrY += dy * 0.14;

      applyStageToDom(currentProgress, currentPtrX, currentPtrY);

      if (
        Math.abs(targetProgress - currentProgress) >= 0.0004 ||
        Math.abs(targetPtrX - currentPtrX) >= 0.04 ||
        Math.abs(targetPtrY - currentPtrY) >= 0.04
      ) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const scheduleTick = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const measure = () => {
      cachedTrackTop = trackEl.offsetTop;
      cachedScrollable = Math.max(1, trackEl.offsetHeight - window.innerHeight);
      resizeCanvases();
      targetProgress = clamp01((window.scrollY - cachedTrackTop) / cachedScrollable);
      scheduleTick();
    };

    const handleScroll = () => {
      targetProgress = clamp01((window.scrollY - cachedTrackTop) / cachedScrollable);
      scheduleTick();
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      targetPtrX = (e.clientX / window.innerWidth - 0.5) * 8;
      targetPtrY = (e.clientY / window.innerHeight - 0.5) * 6;
      scheduleTick();
    };

    measure();
    currentProgress = targetProgress;
    applyStageToDom(currentProgress, 0, 0);

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' && prismCanvasRef.current
        ? new ResizeObserver(() => {
            resizeCanvases();
            scheduleTick();
          })
        : null;
    if (resizeObserver && prismCanvasRef.current) {
      resizeObserver.observe(prismCanvasRef.current);
    }

    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', measure, { passive: true });
    window.addEventListener('pointermove', handlePointerMove, { passive: true });

    return () => {
      resizeObserver?.disconnect();
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', measure);
      window.removeEventListener('pointermove', handlePointerMove);
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, []);

  const photo1 = CINEMA_REEL_FRAMES[0];

  return (
    <section
      id="intro"
      ref={trackRef}
      aria-label="Вступительная кино-сцена"
      data-testid="cinema-intro"
      data-phase="0"
      data-frame="0"
      data-video-progress="0"
      data-header-revealed="false"
      data-darkness="0"
      data-crystal-pullback="0"
      data-crystal-split="0"
      data-news-opacity="0"
      className="relative z-[1] h-[920vh] w-full bg-[#050608]"
    >
      <div className="sticky top-0 flex h-screen w-full items-center justify-center overflow-hidden bg-[#050608]">
        {/* Deep obsidian subtle light behind crystals & News */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(64% 62% at 44% 48%, rgba(16, 44, 92, 0.2) 0%, rgba(10, 26, 56, 0.06) 42%, transparent 74%), radial-gradient(54% 58% at 62% 54%, rgba(76, 11, 29, 0.18) 0%, rgba(44, 6, 18, 0.05) 44%, transparent 72%)',
          }}
        />

        {/* LAYER 0: CONTINUOUS BRIGHT STUDIO CYCLORAMA BASE */}
        <div
          ref={studioBaseRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[6]"
          style={{
            background:
              'radial-gradient(ellipse 76% 70% at 48% 36%, #E7ECF3 0%, #D5DDE7 56%, #C3CCD9 100%)',
          }}
        />

        {/* LAYER 1A: FULL-BLEED PHOTO 1 STUDIO CYCLORAMA */}
        <div
          ref={photo1BackdropRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
        >
          <img
            src={photo1.src}
            alt=""
            draggable={false}
            className="h-full w-full scale-125 select-none object-cover object-[50%_14%] opacity-85 blur-[76px] brightness-[1.03] saturate-[0.78]"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse 78% 74% at 50% 42%, rgba(236, 241, 248, 0.2) 0%, rgba(214, 222, 232, 0.36) 70%, rgba(196, 206, 219, 0.58) 100%)',
            }}
          />
        </div>

        {/* LAYER 2A: SYNCHRONIZED LIVING VIDEO CYCLORAMA (STUDIO SILVER -> OBSIDIAN) */}
        <div
          ref={backdropWrapRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
          style={{ opacity: 0, visibility: 'hidden' }}
        >
          <canvas
            ref={backdropCanvasRef}
            width={FRAME_WIDTH}
            height={FRAME_HEIGHT}
            className="h-full w-full scale-110 select-none object-cover opacity-95 blur-[52px] brightness-[0.96] saturate-[0.94]"
          />
        </div>

        {/* Smooth Page Light-to-Dark Transition Veil */}
        <div
          ref={darknessVeilRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[12] bg-[#050608]"
          style={{ opacity: 0, visibility: 'hidden' }}
        />

        {/* Ambient Light-to-Crystal Color Bridge: cool silver on Ace pendant -> muted ruby on 3 rings */}
        <div
          ref={ambientSilverRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[13]"
          style={{
            opacity: 0,
            visibility: 'hidden',
            background:
              'radial-gradient(62% 58% at 32% 46%, rgba(124, 178, 224, 0.16) 0%, transparent 72%), radial-gradient(56% 54% at 70% 54%, rgba(164, 200, 232, 0.11) 0%, transparent 70%)',
          }}
        />
        <div
          ref={ambientRubyRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[14]"
          style={{
            opacity: 0,
            visibility: 'hidden',
            background:
              'radial-gradient(56% 56% at 34% 42%, rgba(28, 72, 118, 0.18) 0%, transparent 68%), radial-gradient(60% 60% at 68% 58%, rgba(138, 16, 48, 0.24) 0%, rgba(72, 8, 26, 0.08) 46%, transparent 74%)',
          }}
        />

        {/* Edge vignette intensifying smoothly toward obsidian */}
        <div
          ref={vignetteRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[15]"
          style={{
            opacity: 0,
            visibility: 'hidden',
            background:
              'radial-gradient(ellipse 84% 82% at 50% 48%, rgba(5, 6, 8, 0) 48%, rgba(5, 6, 8, 0.44) 78%, rgba(5, 6, 8, 0.92) 100%)',
          }}
        />

        {/* LAYER 1B: FULL-SCREEN LIVING-FILM PHOTO 1 HERO (COMMANDING SCALE, BREATHING MOTION, FACE/COLLAR DOLLY) */}
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
          <div
            ref={photo1Ref}
            className="relative flex h-full w-full items-center justify-center overflow-hidden will-change-transform"
            style={{ transformOrigin: '50% 18%' }}
          >
            <div className="animate-hero-breathe cinema-slit-mask relative inline-flex h-full items-center justify-center">
              <img
                src={photo1.src}
                alt={`${photo1.label} — ${photo1.subtitle}`}
                referrerPolicy="no-referrer"
                draggable={false}
                className="h-[106vh] w-auto max-w-none select-none object-contain contrast-[1.08] saturate-[1.06] brightness-[1.02]"
                style={{ objectPosition: '50% 22%' }}
              />
            </div>
          </div>
        </div>

        {/* LAYER 2B: BORDERLESS LIVING-FILM VIDEO (WIDE CINEMA WINDOW ON DESKTOP, FULL ON MOBILE) */}
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
          <div
            ref={canvasWrapRef}
            className="cinema-slit-mask-video relative flex aspect-[9/16] max-h-full w-full items-center justify-center overflow-hidden will-change-transform md:aspect-auto md:h-full md:w-[min(60vw,740px)]"
            style={{
              opacity: 0,
              visibility: 'hidden',
              transformOrigin: '50% 54%',
            }}
          >
            <canvas
              ref={canvasRef}
              width={FRAME_WIDTH}
              height={FRAME_HEIGHT}
              data-testid="cinema-canvas"
              aria-label="Кино-пролёт: взгляд, кулон-карта туз на груди, стальные часы и кольца"
              className="h-full w-full select-none object-contain md:object-cover"
              style={{ objectPosition: '50% 20%' }}
            />
            <div
              ref={pullbackIrisRef}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                opacity: 0,
                visibility: 'hidden',
                background:
                  'radial-gradient(ellipse 34% 22% at 50% 56%, rgba(5, 6, 8, 0) 0%, rgba(5, 6, 8, 0.72) 55%, rgba(5, 6, 8, 1) 88%)',
              }}
            />
          </div>
        </div>

        {/* LAYER 2C: LUMINOUS STUDIO AIR BRIDGE BETWEEN PHOTO 1 AND VIDEO */}
        <div
          ref={mistVeilRef}
          aria-hidden="true"
          data-testid="cinema-transition-mist"
          className="pointer-events-none absolute inset-0 z-[24] flex items-center justify-center"
          style={{ opacity: 0, visibility: 'hidden' }}
        >
          <div
            className="h-full w-full"
            style={{
              background:
                'radial-gradient(70% 62% at 50% 44%, rgba(236, 241, 248, 0.72) 0%, rgba(218, 226, 236, 0.34) 55%, transparent 100%)',
            }}
          />
        </div>

        {/* LAYER 3: CENTERED 3D CRYSTAL REFLECTION & UNOBSTRUCTED DIAMOND/RUBY SPLIT (z-30) */}
        <canvas
          ref={prismCanvasRef}
          aria-hidden="true"
          data-testid="crystal-reflection-canvas"
          className="pointer-events-none absolute inset-0 z-30 h-full w-full"
        />

        {/* LAYER 4: PURE FLOATING «НОВОСТИ» — LARGER, NARROWER, ZERO DARK BOX (z-35) */}
        <div
          ref={newsRevealRef}
          data-testid="cinema-news-reveal"
          className="pointer-events-none absolute inset-0 z-[35] flex items-center justify-center px-6"
          style={{ opacity: 0, visibility: 'hidden' }}
        >
          <div className="max-w-[400px] text-center">
            <h2 className="font-display text-silver-chrome text-[44px] font-normal leading-[1.04] tracking-[-0.025em] sm:text-6xl md:text-[72px]">
              Голос и кадр
            </h2>
            <div
              aria-hidden="true"
              className="mx-auto my-5 flex items-center justify-center gap-3 sm:my-6"
            >
              <span className="h-[1px] w-12 bg-gradient-to-r from-transparent to-[#18B6D0]/75" />
              <span className="h-1.5 w-1.5 rotate-45 border border-white/65 bg-[#E11D48]/85" />
              <span className="h-[1px] w-12 bg-gradient-to-l from-transparent to-[#E11D48]/75" />
            </div>
            <p className="text-[15.5px] leading-[1.65] text-[#E5E7EB] sm:text-[18px]">
              Озвучка, музыка и вечерние стримы.
            </p>
          </div>
        </div>

        {/* WHISPER-QUIET 1PX SCROLL THREAD AT REST */}
        <div
          ref={scrollCueRef}
          aria-hidden="true"
          className="pointer-events-none absolute bottom-6 left-1/2 z-30 -translate-x-1/2"
        >
          <div className="relative h-8 w-[1px] bg-[#0B0D12]/22">
            <div className="animate-scroll-thread h-full w-full bg-gradient-to-b from-[#0B0D12]/80 via-[#0B0D12]/35 to-transparent" />
          </div>
        </div>

        {/* ULTRA-FINE 35MM CINEMA FILM GRAIN (2.4% OPACITY FOR AUTHENTIC LIVING-FILM TEXTURE) */}
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[38] h-full w-full opacity-[0.024] mix-blend-overlay"
        >
          <filter id="cinema-film-grain">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.82"
              numOctaves="2"
              stitchTiles="stitch"
            />
          </filter>
          <rect width="100%" height="100%" filter="url(#cinema-film-grain)" />
        </svg>
      </div>
    </section>
  );
}
