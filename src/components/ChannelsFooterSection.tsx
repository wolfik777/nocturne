import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowUpRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { ARCHIVE_ASSETS, CHANNEL_LINKS } from '../data/archiveManifest';
import {
  initFinaleAudioUnlock,
  playFinaleSubImpact,
  playOrbitDetentTick,
} from '../audio/finaleImpact';
import {
  clamp01,
  computeFinaleDiveStage,
  computeOrbitItemPose,
  computeShortestOrbitTarget,
  resolveFrontOrbitIndex,
  stepInertialOrbit,
} from '../utils/cinemaScroll';

interface DiveStreak {
  xFrac: number;
  phase: number;
  speed: number;
  len: number;
  width: number;
  tint: 'white' | 'ice' | 'ruby';
}

const DIVE_STREAKS: readonly DiveStreak[] = Array.from({ length: 34 }, (_, i) => ({
  xFrac: ((i * 29 + 11) % 94) / 100 + 0.03,
  phase: ((i * 41) % 100) / 100,
  speed: 0.72 + ((i * 17) % 9) * 0.11,
  len: 44 + ((i * 23) % 78),
  width: 0.9 + ((i * 7) % 3) * 0.45,
  tint: i % 5 === 0 ? 'ruby' : i % 2 === 0 ? 'ice' : 'white',
}));

/**
 * Secret Final Stage — Downward Plunge, Shimmering Dual-Star Curtain, Close-Up Hero Portrait & 3D Orbiting Social Icons:
 * 1. Scroll Dive: Camera physically plunges downward past rising depth speed-streaks as the two iconic 4-point
 *    stars (ice-white/blue chrome & crimson-white/red ruby) shimmer, cross-color, and sweep apart to opposite edges.
 * 2. Hero Arrival: Close-up dark-cinema portrait rises front-and-center right up to the lens while all 7 sculpted
 *    3D liquid-chrome platform emblems unfurl into a true 3D depth-sorted orbit (passing behind his head & in front of chest).
 * 3. Desktop Wheel & Click Flow:
 *    - At the settled finale, scrolling DOWN with the mouse wheel smoothly spins the 3D orbit forward with inertia & snap.
 *    - Scrolling UP does NOT spin backwards — it lets the user scroll smoothly back up the page.
 *    - Clicking any orbiting 3D icon rotates it along the shortest arc into front-center spotlight; clicking the
 *      front-center active icon (or the «Открыть ↗» link) opens the platform directly.
 */
export function ChannelsFooterSection() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const stageShellRef = useRef<HTMLDivElement | null>(null);
  const diveCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Dual 4-point stars refs (left ice-white/blue star + right crimson-white/red star)
  const starsLayerRef = useRef<HTMLDivElement | null>(null);
  const starBlueRef = useRef<HTMLDivElement | null>(null);
  const starBlueAuraRef = useRef<HTMLDivElement | null>(null);
  const starRubyRef = useRef<HTMLDivElement | null>(null);
  const starRubyAuraRef = useRef<HTMLDivElement | null>(null);

  // Close-up author hero portrait refs
  const authorWrapRef = useRef<HTMLDivElement | null>(null);
  const authorRimRef = useRef<HTMLDivElement | null>(null);

  // Top header & bottom editorial spotlight dock refs
  const topHeaderRef = useRef<HTMLDivElement | null>(null);
  const bottomDockRef = useRef<HTMLDivElement | null>(null);

  // Orbit item DOM refs (direct siblings of authorWrapRef so zIndex cleanly splits behind/in front of author!)
  const orbitItemRefs = useRef<Array<HTMLDivElement | null>>([]);

  // Viscous liquid-momentum orbit physics refs (continuous velocity + magnetic follow-through «докручивание»)
  const orbitAngleRef = useRef(0);
  const orbitVelocityRef = useRef(0);
  const orbitTargetRef = useRef<number | null>(null);
  const isInteractiveRef = useRef(false);
  const impactPlayedRef = useRef(false);
  const touchStartXRef = useRef<number | null>(null);
  const touchStartAngleRef = useRef(0);
  const lastTouchXRef = useRef(0);
  const lastTouchTimeRef = useRef(0);
  const touchVelocityRef = useRef(0);
  const scheduleRenderRef = useRef<(() => void) | null>(null);

  const [activeIndex, setActiveIndex] = useState(0);
  const activeIndexRef = useRef(0);
  const [isOrbitReady, setIsOrbitReady] = useState(false);

  const totalItems = CHANNEL_LINKS.length;

  const rotateToIndex = useCallback(
    (targetIdx: number, withTick = true) => {
      const nextAngle = computeShortestOrbitTarget(orbitAngleRef.current, targetIdx, totalItems);
      orbitTargetRef.current = nextAngle;
      if (withTick) {
        playOrbitDetentTick();
      }
      activeIndexRef.current = targetIdx;
      setActiveIndex(targetIdx);
      scheduleRenderRef.current?.();
    },
    [totalItems],
  );

  const stepOrbit = useCallback(
    (direction: 1 | -1) => {
      const nextIdx = (activeIndexRef.current + direction + totalItems) % totalItems;
      rotateToIndex(nextIdx, true);
    },
    [rotateToIndex, totalItems],
  );

  useEffect(() => {
    const sectionEl = sectionRef.current;
    if (!sectionEl) return;

    initFinaleAudioUnlock();

    let cancelled = false;
    let rafId: number | null = null;
    let lastFrameTs = 0;
    let targetP = 0;
    let currentP = -1;
    let targetPtrX = 0;
    let targetPtrY = 0;
    let smoothPtrX = 0;
    let smoothPtrY = 0;
    let viewW = window.innerWidth;
    let viewH = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let lastDiveActive = false;

    const resizeDiveCanvas = () => {
      const dc = diveCanvasRef.current;
      viewW = dc?.clientWidth || window.innerWidth;
      viewH = dc?.clientHeight || window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (dc) {
        dc.width = Math.round(viewW * dpr);
        dc.height = Math.round(viewH * dpr);
      }
    };

    const computeScrollP = () => {
      const rect = sectionEl.getBoundingClientRect();
      const scrollable = Math.max(1, sectionEl.offsetHeight - window.innerHeight);
      return clamp01(-rect.top / scrollable);
    };

    const drawDiveStreaks = (diveProgress: number, streakOpacity: number) => {
      const dc = diveCanvasRef.current;
      if (!dc) return;
      const ctx = dc.getContext('2d');
      if (!ctx) return;

      if (streakOpacity <= 0.005) {
        if (lastDiveActive) {
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.clearRect(0, 0, dc.width, dc.height);
          lastDiveActive = false;
        }
        return;
      }

      lastDiveActive = true;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, viewW, viewH);

      // Vertical downward-dive sensation: luminous depth streaks rush swiftly UPWARD past the camera lens
      for (let i = 0; i < DIVE_STREAKS.length; i++) {
        const s = DIVE_STREAKS[i];
        const travel = (s.phase - diveProgress * s.speed * 2.4 + 4) % 1;
        const y = travel * (viewH + s.len * 2) - s.len;
        const x = s.xFrac * viewW;
        const edgeFade = Math.sin(clamp01(travel) * Math.PI);
        const alpha = streakOpacity * edgeFade * (s.tint === 'white' ? 0.32 : 0.42);
        if (alpha <= 0.01) continue;

        const grad = ctx.createLinearGradient(x, y - s.len, x, y + s.len * 0.25);
        if (s.tint === 'ruby') {
          grad.addColorStop(0, 'rgba(225, 29, 72, 0)');
          grad.addColorStop(0.45, `rgba(244, 63, 94, ${alpha.toFixed(3)})`);
          grad.addColorStop(1, 'rgba(255, 228, 236, 0)');
        } else if (s.tint === 'ice') {
          grad.addColorStop(0, 'rgba(24, 182, 208, 0)');
          grad.addColorStop(0.45, `rgba(125, 226, 255, ${alpha.toFixed(3)})`);
          grad.addColorStop(1, 'rgba(240, 249, 255, 0)');
        } else {
          grad.addColorStop(0, 'rgba(255, 255, 255, 0)');
          grad.addColorStop(0.45, `rgba(241, 245, 249, ${alpha.toFixed(3)})`);
          grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        }

        ctx.strokeStyle = grad;
        ctx.lineWidth = s.width;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x, y - s.len);
        ctx.lineTo(x, y + s.len * 0.25);
        ctx.stroke();
      }
    };

    const scheduleRender = () => {
      if (!cancelled && rafId === null) {
        rafId = window.requestAnimationFrame(render);
      }
    };
    scheduleRenderRef.current = scheduleRender;

    const syncTarget = () => {
      targetP = computeScrollP();
      scheduleRender();
    };

    const handleResize = () => {
      resizeDiveCanvas();
      syncTarget();
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      targetPtrX = (e.clientX / Math.max(1, viewW) - 0.5) * 2;
      targetPtrY = (e.clientY / Math.max(1, viewH) - 0.5) * 2;
      scheduleRender();
    };

    // Desktop Wheel-Down Orbit Rotation with liquid inertial momentum («докручивание»):
    // Scrolling DOWN at the settled finale injects smooth angular impulse that coasts and settles softly.
    // Scrolling UP is NEVER intercepted — it naturally scrolls the page back up!
    const handleWheel = (e: WheelEvent) => {
      if (!isInteractiveRef.current) return;
      if (e.deltaY <= 0) return; // Upward scroll exits naturally back up the page!

      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      const atBottom = window.scrollY >= maxScroll - 28;
      if (!atBottom) return;

      e.preventDefault();
      const clampedDelta = Math.min(180, Math.max(14, e.deltaY));
      // Switch to free viscous coasting and add smooth angular impulse
      orbitTargetRef.current = null;
      orbitVelocityRef.current = Math.max(-7.4, orbitVelocityRef.current - clampedDelta * 0.024);
      scheduleRender();
    };

    const render = (nowTs: number) => {
      rafId = null;
      if (cancelled) return;

      const dtSeconds = lastFrameTs > 0 ? Math.min(0.05, Math.max(0.004, (nowTs - lastFrameTs) / 1000)) : 1 / 60;
      lastFrameTs = nowTs;

      const dp = currentP < 0 ? 1 : targetP - currentP;
      const scrollSettled = currentP < 0 || Math.abs(dp) > 0.35 || Math.abs(dp) < 0.0005;
      if (scrollSettled) {
        currentP = targetP;
      } else {
        currentP += dp * 0.14;
      }

      // Subtle non-musical cinema sub-air impact once as dual stars cleave open to reveal the close-up hero
      if (currentP >= 0.44 && !impactPlayedRef.current) {
        impactPlayedRef.current = true;
        playFinaleSubImpact();
      } else if (currentP < 0.22 && impactPlayedRef.current) {
        impactPlayedRef.current = false;
      }

      const dpx = targetPtrX - smoothPtrX;
      const dpy = targetPtrY - smoothPtrY;
      const ptrSettled = Math.abs(dpx) < 0.002 && Math.abs(dpy) < 0.002;
      if (ptrSettled) {
        smoothPtrX = targetPtrX;
        smoothPtrY = targetPtrY;
      } else {
        smoothPtrX += dpx * 0.085;
        smoothPtrY += dpy * 0.085;
      }

      // Step viscous liquid-momentum orbit physics (coasting + smooth magnetic «докручивание»)
      let orbitSettled = true;
      if (
        touchStartXRef.current === null &&
        (orbitTargetRef.current !== null || Math.abs(orbitVelocityRef.current) > 0.004)
      ) {
        const nextOrbit = stepInertialOrbit(
          orbitAngleRef.current,
          orbitVelocityRef.current,
          orbitTargetRef.current,
          totalItems,
          dtSeconds,
        );
        orbitAngleRef.current = nextOrbit.angle;
        orbitVelocityRef.current = nextOrbit.velocity;
        orbitTargetRef.current = nextOrbit.targetAngle;
        orbitSettled = nextOrbit.settled;
      }

      const m = computeFinaleDiveStage(currentP);
      const visible = m.stageOpacity > 0.004;

      if (m.isOrbitInteractive !== isInteractiveRef.current) {
        isInteractiveRef.current = m.isOrbitInteractive;
        setIsOrbitReady(m.isOrbitInteractive);
      }

      const shellEl = stageShellRef.current;
      if (shellEl) {
        shellEl.style.opacity = m.stageOpacity.toFixed(3);
        shellEl.style.visibility = visible ? 'visible' : 'hidden';
        shellEl.style.pointerEvents = m.stageOpacity > 0.35 ? 'auto' : 'none';
      }

      // 1. Vertical downward-plunge depth streaks
      drawDiveStreaks(m.diveProgress, m.diveStreakOpacity);

      // 2. Dual Shimmering Iconic 4-Point Stars (Ice-White/Blue + Crimson-White/Red) parting to screen edges
      const starsLayer = starsLayerRef.current;
      if (starsLayer) {
        starsLayer.style.opacity = m.starsOpacity.toFixed(3);
        starsLayer.style.visibility = m.starsOpacity <= 0.008 ? 'hidden' : 'visible';
      }
      if (m.starsOpacity > 0.008) {
        const isMobile = viewW < 768;
        const splitEase = 1 - Math.pow(1 - m.starSplitProgress, 2.15);
        const shimmerWave = Math.sin(m.starShimmerProgress * Math.PI * 3);
        const splitX = (isMobile ? viewW * 0.43 : viewW * 0.445) * splitEase;
        const splitY = (isMobile ? viewH * 0.25 : viewH * 0.24) * splitEase;
        const diveDropY = (1 - m.diveProgress) * -28;
        const starScale = 1.15 - splitEase * 0.42 + Math.abs(shimmerWave) * 0.1;

        const blueEl = starBlueRef.current;
        if (blueEl) {
          const bx = -24 - splitX + smoothPtrX * -12;
          const by = -14 - splitY + diveDropY + smoothPtrY * -8;
          const brot = -12 + m.starShimmerProgress * 38 - splitEase * 18;
          blueEl.style.transform = `translate3d(${bx.toFixed(1)}px, ${by.toFixed(1)}px, 0) scale(${starScale.toFixed(3)}) rotate(${brot.toFixed(1)}deg)`;
          // Iridescent white-blue <-> ice-cyan <-> soft-violet color shimmer
          const hueShift = shimmerWave * 18;
          const bright = 1.08 + Math.abs(shimmerWave) * 0.32;
          blueEl.style.filter = `hue-rotate(${hueShift.toFixed(1)}deg) brightness(${bright.toFixed(2)}) drop-shadow(0 0 22px rgba(96, 205, 255, 0.55))`;
        }
        const blueAura = starBlueAuraRef.current;
        if (blueAura) {
          blueAura.style.opacity = (0.45 + Math.abs(shimmerWave) * 0.5).toFixed(3);
        }

        const rubyEl = starRubyRef.current;
        if (rubyEl) {
          const rx = 24 + splitX + smoothPtrX * 12;
          const ry = 18 + splitY + diveDropY + smoothPtrY * 8;
          const rrot = 14 - m.starShimmerProgress * 42 + splitEase * 20;
          rubyEl.style.transform = `translate3d(${rx.toFixed(1)}px, ${ry.toFixed(1)}px, 0) scale(${starScale.toFixed(3)}) rotate(${rrot.toFixed(1)}deg)`;
          // Iridescent white-crimson <-> rose-ruby color shimmer
          const hueShift = -shimmerWave * 16;
          const bright = 1.12 + Math.abs(shimmerWave) * 0.36;
          rubyEl.style.filter = `hue-rotate(${hueShift.toFixed(1)}deg) brightness(${bright.toFixed(2)}) drop-shadow(0 0 24px rgba(244, 63, 94, 0.58))`;
        }
        const rubyAura = starRubyAuraRef.current;
        if (rubyAura) {
          rubyAura.style.opacity = (0.45 + Math.abs(shimmerWave) * 0.5).toFixed(3);
        }
      }

      // 3. Close-Up Author Hero Portrait rising close to lens
      const authorEl = authorWrapRef.current;
      if (authorEl) {
        authorEl.style.opacity = m.authorOpacity.toFixed(3);
        authorEl.style.visibility = m.authorOpacity <= 0.008 ? 'hidden' : 'visible';
        authorEl.style.transform = `translate3d(${(smoothPtrX * -10).toFixed(1)}px, ${(
          m.authorLiftY +
          smoothPtrY * -6
        ).toFixed(1)}px, 0) scale(${m.authorScale.toFixed(4)})`;
      }
      const rimEl = authorRimRef.current;
      if (rimEl) {
        rimEl.style.opacity = m.authorOpacity.toFixed(3);
        rimEl.style.transform = `translate3d(${(smoothPtrX * 14).toFixed(1)}px, ${(smoothPtrY * 10).toFixed(1)}px, 0)`;
      }

      // 4. 3D Depth-Sorted Orbiting Liquid-Chrome Social Icons (direct siblings of authorWrapRef at z-20!)
      const isOrbitVis = m.orbitPresence > 0.008;
      if (isOrbitVis) {
        const isMobile = viewW < 640;
        const isTablet = viewW >= 640 && viewW < 1024;
        const baseRx = isMobile
          ? Math.min(144, viewW * 0.375)
          : isTablet
            ? Math.min(248, viewW * 0.33)
            : Math.min(340, viewW * 0.255);
        // Clean vertical arc: back icons frame behind/above hair, front active icon floats over lower chest well below chin
        const baseRy = isMobile
          ? Math.min(110, viewH * 0.132)
          : isTablet
            ? Math.min(110, viewH * 0.132)
            : Math.min(122, viewH * 0.14);
        const tiltY = isMobile ? -6 : -13;

        const rx = baseRx * (0.45 + m.orbitPresence * 0.55);
        const ry = baseRy * (0.45 + m.orbitPresence * 0.55);
        const effectiveAngle = orbitAngleRef.current + m.orbitIntroAngle;

        const currentFront = resolveFrontOrbitIndex(effectiveAngle, totalItems);
        if (currentFront !== activeIndexRef.current) {
          activeIndexRef.current = currentFront;
          setActiveIndex(currentFront);
        }

        for (let i = 0; i < totalItems; i++) {
          const itemEl = orbitItemRefs.current[i];
          if (!itemEl) continue;
          const pose = computeOrbitItemPose(i, effectiveAngle, totalItems, rx, ry, tiltY);
          // Subtle viscous liquid undulation as icons coast along the 3D ring
          const liquidFloatY = Math.sin(effectiveAngle * 1.45 + i * 1.15) * 3.5;
          const pxOffset = smoothPtrX * (pose.isFront ? 12 : -7);
          const pyOffset = smoothPtrY * (pose.isFront ? 8 : -4) + liquidFloatY;
          const finalScale = pose.scale * (0.64 + m.orbitPresence * 0.36);
          const finalOpacity = pose.opacity * m.orbitPresence;

          itemEl.style.visibility = 'visible';
          itemEl.style.zIndex = String(pose.zIndex);
          itemEl.style.opacity = finalOpacity.toFixed(3);
          itemEl.style.pointerEvents = m.orbitPresence > 0.5 ? 'auto' : 'none';
          itemEl.style.transform = `translate3d(${(pose.x + pxOffset).toFixed(1)}px, ${(
            pose.y + pyOffset
          ).toFixed(1)}px, 0) scale(${finalScale.toFixed(3)}) rotateY(${pose.rotateYDeg.toFixed(1)}deg)`;
        }
      } else {
        for (let i = 0; i < totalItems; i++) {
          const itemEl = orbitItemRefs.current[i];
          if (!itemEl) continue;
          itemEl.style.opacity = '0';
          itemEl.style.visibility = 'hidden';
          itemEl.style.pointerEvents = 'none';
        }
      }

      // 5. Top editorial header & bottom spotlight dock
      const topEl = topHeaderRef.current;
      if (topEl) {
        topEl.style.opacity = m.uiOpacity.toFixed(3);
        topEl.style.transform = `translate3d(0, ${((1 - m.uiOpacity) * -18).toFixed(1)}px, 0)`;
      }
      const dockEl = bottomDockRef.current;
      if (dockEl) {
        dockEl.style.opacity = m.uiOpacity.toFixed(3);
        dockEl.style.transform = `translate3d(0, ${((1 - m.uiOpacity) * 20).toFixed(1)}px, 0)`;
        dockEl.style.pointerEvents = m.uiOpacity > 0.45 ? 'auto' : 'none';
      }

      if (!scrollSettled || !ptrSettled || !orbitSettled) {
        scheduleRender();
      } else {
        lastFrameTs = 0;
      }
    };

    resizeDiveCanvas();
    targetP = computeScrollP();
    scheduleRender();

    window.addEventListener('scroll', syncTarget, { passive: true });
    window.addEventListener('resize', handleResize, { passive: true });
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('wheel', handleWheel, { passive: false });

    return () => {
      cancelled = true;
      window.removeEventListener('scroll', syncTarget);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('wheel', handleWheel);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [totalItems]);

  const handleTouchStart = (e: React.TouchEvent) => {
    if (!isOrbitReady || e.touches.length !== 1) return;
    const x = e.touches[0].clientX;
    touchStartXRef.current = x;
    lastTouchXRef.current = x;
    lastTouchTimeRef.current = performance.now();
    touchStartAngleRef.current = orbitAngleRef.current;
    touchVelocityRef.current = 0;
    orbitVelocityRef.current = 0;
    orbitTargetRef.current = null;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (touchStartXRef.current === null || e.touches.length !== 1) return;
    const now = performance.now();
    const x = e.touches[0].clientX;
    const dxTotal = x - touchStartXRef.current;
    const dxStep = x - lastTouchXRef.current;
    const dtStep = Math.max(8, now - lastTouchTimeRef.current) / 1000;
    const instVel = (dxStep * 0.0085) / dtStep;
    touchVelocityRef.current = touchVelocityRef.current * 0.55 + instVel * 0.45;
    lastTouchXRef.current = x;
    lastTouchTimeRef.current = now;
    orbitAngleRef.current = touchStartAngleRef.current + dxTotal * 0.0085;
    scheduleRenderRef.current?.();
  };

  const handleTouchEnd = () => {
    if (touchStartXRef.current === null) return;
    touchStartXRef.current = null;
    const clampedVel = Math.max(-7.5, Math.min(7.5, touchVelocityRef.current));
    if (Math.abs(clampedVel) > 0.35) {
      // Release into fluid inertial coasting with magnetic «докручивание»
      orbitVelocityRef.current = clampedVel;
      orbitTargetRef.current = null;
      scheduleRenderRef.current?.();
    } else {
      const nearest = resolveFrontOrbitIndex(orbitAngleRef.current, totalItems);
      rotateToIndex(nearest, false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      stepOrbit(1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      stepOrbit(-1);
    }
  };

  const activeItem = CHANNEL_LINKS[activeIndex] ?? CHANNEL_LINKS[0];

  return (
    <footer
      ref={sectionRef}
      id="channels"
      data-testid="secret-finale-stage"
      aria-labelledby="heading-channels"
      className="relative z-[4] -mt-[62vh] h-[250vh] w-full bg-transparent"
    >
      <div
        ref={stageShellRef}
        data-testid="secret-finale-shell"
        data-active-platform={activeItem.id}
        data-orbit-ready={isOrbitReady ? 'true' : 'false'}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onKeyDown={handleKeyDown}
        tabIndex={-1}
        className="sticky top-0 flex h-screen w-full flex-col items-center justify-between overflow-hidden bg-[#050608] outline-none"
        style={{ opacity: 0, visibility: 'hidden', pointerEvents: 'none', perspective: '1200px' }}
      >
        {/* LAYER 1: Downward-Plunge Vertical Speed Streaks Canvas */}
        <canvas
          ref={diveCanvasRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[5] h-full w-full"
        />

        {/* LAYER 2: Dual Studio Rim Backlight Behind Close-Up Hero Portrait */}
        <div
          ref={authorRimRef}
          aria-hidden="true"
          className="pointer-events-none absolute -inset-12 z-[6] will-change-transform"
          style={{
            opacity: 0,
            background:
              'radial-gradient(36% 48% at 36% 44%, rgba(56, 189, 248, 0.14) 0%, rgba(24, 182, 208, 0.04) 44%, transparent 74%), radial-gradient(36% 48% at 64% 46%, rgba(225, 29, 72, 0.15) 0%, rgba(159, 18, 57, 0.04) 44%, transparent 74%)',
          }}
        />

        {/* LAYER 3: Shimmering Dual Iconic 4-Point Stars (Ice-White/Blue + Crimson-White/Red) */}
        <div
          ref={starsLayerRef}
          data-testid="finale-dual-stars"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[19] flex items-center justify-center"
          style={{ opacity: 0, visibility: 'hidden' }}
        >
          {/* Ice-White / Electric-Blue 4-Point Chrome Star */}
          <div
            ref={starBlueRef}
            className="absolute flex h-[126px] w-[126px] items-center justify-center will-change-transform sm:h-[172px] sm:w-[172px] lg:h-[210px] lg:w-[210px]"
          >
            <div
              ref={starBlueAuraRef}
              className="pointer-events-none absolute -inset-24 rounded-full mix-blend-screen"
              style={{
                background:
                  'radial-gradient(circle, rgba(255,255,255,0.48) 0%, rgba(56,189,248,0.28) 22%, rgba(24,182,208,0.08) 46%, rgba(24,182,208,0) 70%)',
              }}
            />
            <img
              src={ARCHIVE_ASSETS.starChrome4pt}
              alt=""
              referrerPolicy="no-referrer"
              draggable={false}
              className="relative z-10 h-full w-full select-none object-contain"
            />
          </div>

          {/* Crimson-White / Ruby-Red 4-Point Metallic Star */}
          <div
            ref={starRubyRef}
            className="absolute flex h-[134px] w-[134px] items-center justify-center will-change-transform sm:h-[184px] sm:w-[184px] lg:h-[224px] lg:w-[224px]"
          >
            <div
              ref={starRubyAuraRef}
              className="pointer-events-none absolute -inset-24 rounded-full mix-blend-screen"
              style={{
                background:
                  'radial-gradient(circle, rgba(255,241,242,0.45) 0%, rgba(244,63,94,0.3) 22%, rgba(225,29,72,0.09) 46%, rgba(225,29,72,0) 70%)',
              }}
            />
            <img
              src={ARCHIVE_ASSETS.starRuby}
              alt=""
              referrerPolicy="no-referrer"
              draggable={false}
              className="relative z-10 h-full w-full select-none object-contain"
            />
          </div>
        </div>

        {/* TOP QUIET EDITORIAL HEADER (clean clearance below fixed TopBar) */}
        <div
          ref={topHeaderRef}
          className="pointer-events-none relative z-[36] flex w-full flex-col items-center pt-[74px] text-center will-change-transform sm:pt-[82px]"
          style={{ opacity: 0 }}
        >
          <h2
            id="heading-channels"
            className="font-display text-silver-chrome text-[23px] font-medium tracking-[-0.03em] sm:text-[31px] lg:text-[36px]"
          >
            На связи
          </h2>
        </div>

        {/* CENTER STAGE: CLOSE-UP AUTHOR HERO (z-20) + TRUE 3D ORBITING SOCIAL EMBLEMS (z-10..18 behind, z-22..34 in front) */}
        <div
          data-testid="finale-social-orbit"
          className="relative flex flex-1 w-full items-center justify-center"
          style={{ perspective: '1200px' }}
        >
          {/* Close-Up Author Portrait (zIndex 20 — sized cleanly to fit every viewport with generous headroom!) */}
          <div
            ref={authorWrapRef}
            data-testid="finale-author-portrait"
            className="pointer-events-none absolute inset-x-0 bottom-[-1vh] z-[20] flex items-end justify-center will-change-transform sm:bottom-[-1.5vh]"
            style={{ opacity: 0, visibility: 'hidden' }}
          >
            <img
              src={ARCHIVE_ASSETS.authorCloseupFinale}
              alt="Портрет автора крупным планом"
              referrerPolicy="no-referrer"
              draggable={false}
              className="h-[44vh] max-h-[370px] w-auto max-w-[84vw] select-none object-contain object-bottom sm:h-[52vh] sm:max-h-[480px] lg:h-[58vh] lg:max-h-[545px]"
            />
          </div>

          {/* All 7 3D Liquid-Chrome Social Icons rendered as direct siblings so zIndex splits cleanly around author (z-20)! */}
          {CHANNEL_LINKS.map((item, idx) => {
            const isFrontActive = idx === activeIndex;
            return (
              <div
                key={item.id}
                ref={(el) => {
                  orbitItemRefs.current[idx] = el;
                }}
                data-orbit-item={item.id}
                data-active={isFrontActive ? 'true' : 'false'}
                className="absolute left-1/2 top-[60%] -ml-[39px] -mt-[39px] flex h-[78px] w-[78px] items-center justify-center will-change-transform sm:top-[49%] sm:-ml-[50px] sm:-mt-[50px] sm:h-[100px] sm:w-[100px] lg:-ml-[57px] lg:-mt-[57px] lg:h-[114px] lg:w-[114px]"
                style={{ opacity: 0, visibility: 'hidden', pointerEvents: 'none' }}
              >
                {isFrontActive ? (
                  <a
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Открыть ${item.name} — ${item.caption}`}
                    className="group relative flex h-full w-full items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
                  >
                    {/* Subtle luminous chrome spotlight beneath the active front-center emblem */}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -inset-4 rounded-full opacity-80 transition-opacity duration-200 group-hover:opacity-100"
                      style={{
                        background:
                          'radial-gradient(circle, rgba(226,232,240,0.24) 0%, rgba(24,182,208,0.12) 42%, transparent 72%)',
                      }}
                    />
                    <img
                      src={item.image}
                      alt={item.name}
                      referrerPolicy="no-referrer"
                      draggable={false}
                      className="relative z-10 h-[84%] w-[84%] select-none object-contain transition-transform duration-200 group-hover:scale-108"
                      style={{
                        filter: 'drop-shadow(0 14px 26px rgba(0, 0, 0, 0.78))',
                      }}
                    />
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => rotateToIndex(idx)}
                    aria-label={`Выбрать ${item.name} — ${item.caption}`}
                    className="group relative flex h-full w-full cursor-pointer items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
                  >
                    <img
                      src={item.image}
                      alt={item.name}
                      referrerPolicy="no-referrer"
                      draggable={false}
                      className="relative z-10 h-[78%] w-[78%] select-none object-contain transition-transform duration-200 group-hover:scale-110"
                      style={{
                        filter: 'drop-shadow(0 10px 20px rgba(0, 0, 0, 0.65))',
                      }}
                    />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* BOTTOM SPOTLIGHT DOCK: ACTIVE PLATFORM TITLE, DIRECT LINK, ARROWS & SUBTLE TICK SELECTOR */}
        <div
          ref={bottomDockRef}
          data-testid="finale-spotlight-dock"
          className="relative z-[38] flex w-full max-w-[740px] flex-col items-center px-5 pb-5 pt-2 text-center will-change-transform sm:pb-6"
          style={{
            opacity: 0,
            pointerEvents: 'none',
            background:
              'linear-gradient(to top, rgba(5,6,8,0.88) 0%, rgba(5,6,8,0.45) 70%, transparent 100%)',
          }}
        >
          <div className="flex w-full items-center justify-center gap-4 sm:gap-8">
            <button
              type="button"
              onClick={() => stepOrbit(-1)}
              aria-label="Предыдущая площадка"
              className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/[0.12] bg-[#0B0D12]/80 text-[#CBD5E1] transition-colors duration-150 hover:border-white/35 hover:text-white focus-visible:outline-2 focus-visible:outline-white"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>

            <div className="flex min-w-[190px] flex-col items-center sm:min-w-[260px]">
              <div className="flex items-baseline justify-center gap-2.5">
                <span
                  data-testid="finale-active-name"
                  className="font-display text-silver-chrome text-[26px] font-medium leading-none tracking-[-0.025em] sm:text-[32px]"
                >
                  {activeItem.name}
                </span>
                {activeItem.statusNote && (
                  <span className="font-mono-tabular text-[11px] tracking-[0.14em] text-[#94A3B8] uppercase">
                    · {activeItem.statusNote}
                  </span>
                )}
              </div>

              <div className="mt-1.5 flex items-center justify-center gap-3 text-[13px] text-[#94A3B8] sm:text-[14px]">
                <span>{activeItem.caption}</span>
                <span aria-hidden="true" className="text-white/25">
                  ·
                </span>
                <a
                  href={activeItem.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="finale-active-link"
                  className="group inline-flex items-center gap-1 whitespace-nowrap font-mono-tabular text-[11.5px] font-medium tracking-[0.16em] text-white uppercase transition-colors hover:text-[#7DD3FC] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
                >
                  <span>Открыть</span>
                  <ArrowUpRight
                    className="h-3.5 w-3.5 transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </a>
              </div>
            </div>

            <button
              type="button"
              onClick={() => stepOrbit(1)}
              aria-label="Следующая площадка"
              className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/[0.12] bg-[#0B0D12]/80 text-[#CBD5E1] transition-colors duration-150 hover:border-white/35 hover:text-white focus-visible:outline-2 focus-visible:outline-white"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {/* 7 Hairline Platform Ticks */}
          <div
            role="tablist"
            aria-label="Выбор площадки"
            className="mt-4 flex items-center justify-center gap-2"
          >
            {CHANNEL_LINKS.map((item, idx) => {
              const isSelected = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-label={`Показать ${item.name}`}
                  onClick={() => rotateToIndex(idx)}
                  className="flex h-7 cursor-pointer items-center px-1 focus-visible:outline-2 focus-visible:outline-white"
                >
                  <span
                    className={`block h-[2px] transition-all duration-200 ${
                      isSelected
                        ? 'w-7 bg-gradient-to-r from-[#18B6D0] via-white to-[#E11D48]'
                        : 'w-3 bg-white/20 hover:bg-white/50'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          {/* Quiet Interaction Guide & Colophon */}
          <div className="mt-2.5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 font-mono-tabular text-[10.5px] tracking-[0.14em] text-[#64748B]">
            <span className="hidden sm:inline">
              Колесо вниз — вращать · Клик — выбрать и открыть
            </span>
            <span className="sm:hidden">Свайп или нажатие по иконке</span>
            <span aria-hidden="true" className="hidden text-white/20 sm:inline">
              ·
            </span>
            <span>Озвучка · Музыка · Стримы</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
