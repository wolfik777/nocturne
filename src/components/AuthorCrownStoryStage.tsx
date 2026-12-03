import { useEffect, useRef, useState } from 'react';
import { clamp01, computeAuthorCrownStoryStage } from '../utils/cinemaScroll';

const CROWN_TITANIUM_3D_URL = '/assets/cinema/cinema-crown-titanium-3d.png';
const CLOCK_TITANIUM_3D_URL = '/assets/cinema/cinema-clock-3d.png';

/**
 * Razor-sharp cold brushed-titanium 5-point metallic star matching the Cinema4D crown finish.
 */
function TitaniumStar({ index }: { index: number }) {
  const gradId = `ti-star-g-${index}`;
  const shadeId = `ti-star-s-${index}`;
  return (
    <svg
      viewBox="0 0 28 28"
      aria-hidden="true"
      className="h-[18px] w-[18px] shrink-0 sm:h-[21px] sm:w-[21px] lg:h-[23px] lg:w-[23px]"
    >
      <defs>
        <linearGradient id={gradId} x1="10%" y1="5%" x2="90%" y2="95%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="40%" stopColor="#E2E8F0" />
          <stop offset="74%" stopColor="#94A3B8" />
          <stop offset="100%" stopColor="#475569" />
        </linearGradient>
        <linearGradient id={shadeId} x1="100%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.82" />
          <stop offset="55%" stopColor="#64748B" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#0F172A" stopOpacity="0.82" />
        </linearGradient>
      </defs>
      <polygon
        points="14,1.6 17.55,9.35 26,10.35 19.65,16.15 21.4,24.5 14,20.3 6.6,24.5 8.35,16.15 2,10.35 10.45,9.35"
        fill={`url(#${gradId})`}
        stroke="#F8FAFC"
        strokeOpacity="0.5"
        strokeWidth="0.55"
        strokeLinejoin="miter"
      />
      <polygon points="14,1.6 14,14.2 17.55,9.35" fill={`url(#${shadeId})`} opacity="0.6" />
      <polygon points="26,10.35 14,14.2 19.65,16.15" fill={`url(#${shadeId})`} opacity="0.72" />
      <polygon points="21.4,24.5 14,14.2 14,20.3" fill={`url(#${shadeId})`} opacity="0.84" />
      <polygon points="6.6,24.5 14,14.2 8.35,16.15" fill="#090D14" opacity="0.48" />
    </svg>
  );
}

/**
 * Final 3-Act Cinema Monument Stage (440vh -> 100vh) — 100% Unified With Blocks 1 & 2:
 * - Obsidian #050608 + Onest architectural cinema typography (.font-display .text-silver-chrome) +
 *   photorealistic Cinema4D / Octane 3D liquid-chrome & smoked-glass studio renders (zero flat SVG prisms).
 * - Act 0: Full-screen centered monumental «Озвучка / и музыка» that splits cleanly in opposite directions
 *   (left & right) on scroll, opening the stage like cinema title cards.
 * - Act 1: «Стримы на Twitch» glides from above while the sculpted 3D obsidian-glass & chrome sheet rises from below.
 * - Act 2: Grand 3D Brushed-Titanium & Liquid-Chrome Crown sweeps gracefully from the side with slight downward
 *   inclination while the Fortnite editorial block glides cleanly in from the right.
 */
export function AuthorCrownStoryStage() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const stageShellRef = useRef<HTMLDivElement | null>(null);

  // Act 0 refs (centered title + opposite-direction split lines)
  const act0WrapRef = useRef<HTMLDivElement | null>(null);
  const act0TopWordRef = useRef<HTMLSpanElement | null>(null);
  const act0BottomWordRef = useRef<HTMLSpanElement | null>(null);
  const act0SubRef = useRef<HTMLDivElement | null>(null);

  // Act 1 refs (top Twitch title + bottom rising 3D smoked-glass sheet)
  const act1WrapRef = useRef<HTMLDivElement | null>(null);
  const act1HeaderRef = useRef<HTMLDivElement | null>(null);
  const act1SheetRef = useRef<HTMLDivElement | null>(null);

  // Act 2 refs (side-swoop 3D Titanium Crown + right-to-left Fortnite editorial block)
  const act2WrapRef = useRef<HTMLDivElement | null>(null);
  const crownSweepRef = useRef<HTMLDivElement | null>(null);
  const crownSheenRef = useRef<HTMLDivElement | null>(null);
  const act2TextRef = useRef<HTMLDivElement | null>(null);

  // Subtle ambient rim refs
  const ambientBaseRef = useRef<HTMLDivElement | null>(null);
  const rubyRimRef = useRef<HTMLDivElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);

  const [crownLanded, setCrownLanded] = useState(false);
  const crownLandedRef = useRef(false);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    let cancelled = false;
    let rafId: number | null = null;
    let targetP = 0;
    let currentP = -1;
    let targetPtrX = 0;
    let targetPtrY = 0;
    let smoothPtrX = 0;
    let smoothPtrY = 0;
    let viewW = window.innerWidth;
    let viewH = window.innerHeight;

    const computeScrollP = () => {
      const rect = el.getBoundingClientRect();
      const scrollable = Math.max(1, el.offsetHeight - window.innerHeight);
      return clamp01(-rect.top / scrollable);
    };

    const scheduleRender = () => {
      if (!cancelled && rafId === null) {
        rafId = window.requestAnimationFrame(render);
      }
    };

    const syncTarget = () => {
      targetP = computeScrollP();
      scheduleRender();
    };

    const handleResize = () => {
      viewW = window.innerWidth;
      viewH = window.innerHeight;
      syncTarget();
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      targetPtrX = (e.clientX / Math.max(1, viewW) - 0.5) * 2;
      targetPtrY = (e.clientY / Math.max(1, viewH) - 0.5) * 2;
      scheduleRender();
    };

    const render = () => {
      rafId = null;
      if (cancelled) return;

      const dp = currentP < 0 ? 1 : targetP - currentP;
      const scrollSettled = currentP < 0 || Math.abs(dp) > 0.35 || Math.abs(dp) < 0.0005;
      if (scrollSettled) {
        currentP = targetP;
      } else {
        currentP += dp * 0.16;
      }

      const dpx = targetPtrX - smoothPtrX;
      const dpy = targetPtrY - smoothPtrY;
      const ptrSettled = Math.abs(dpx) < 0.002 && Math.abs(dpy) < 0.002;
      if (ptrSettled) {
        smoothPtrX = targetPtrX;
        smoothPtrY = targetPtrY;
      } else {
        smoothPtrX += dpx * 0.09;
        smoothPtrY += dpy * 0.09;
      }

      const m = computeAuthorCrownStoryStage(currentP);
      const visible = m.stageOpacity > 0.004;

      const shellEl = stageShellRef.current;
      if (shellEl) {
        shellEl.style.opacity = m.stageOpacity.toFixed(3);
        shellEl.style.visibility = visible ? 'visible' : 'hidden';
        shellEl.style.pointerEvents = m.stageOpacity > 0.3 ? 'auto' : 'none';
      }

      const ambEl = ambientBaseRef.current;
      if (ambEl && visible) {
        ambEl.style.transform = `translate3d(${(smoothPtrX * -14 + (currentP - 0.5) * 22).toFixed(1)}px, ${(smoothPtrY * -10).toFixed(1)}px, 0)`;
      }
      const rubyEl = rubyRimRef.current;
      if (rubyEl) {
        rubyEl.style.opacity = m.rubyRimOpacity.toFixed(3);
      }

      // ACT 0: Centered Monumental «Озвучка / и музыка» splitting in opposite directions
      const act0Wrap = act0WrapRef.current;
      if (act0Wrap) {
        act0Wrap.style.opacity = m.act0Opacity.toFixed(3);
        act0Wrap.style.visibility = m.act0Opacity <= 0.008 ? 'hidden' : 'visible';
        act0Wrap.style.pointerEvents = m.act0Opacity > 0.45 ? 'auto' : 'none';
        act0Wrap.style.transform = `scale(${m.act0Scale.toFixed(4)})`;
      }
      const topWord = act0TopWordRef.current;
      if (topWord && m.act0Opacity > 0.008) {
        topWord.style.transform = `translate3d(${(m.act0LeftSplitX + smoothPtrX * -5).toFixed(1)}px, 0, 0)`;
      }
      const botWord = act0BottomWordRef.current;
      if (botWord && m.act0Opacity > 0.008) {
        botWord.style.transform = `translate3d(${(m.act0RightSplitX + smoothPtrX * 5).toFixed(1)}px, 0, 0)`;
      }
      const act0Sub = act0SubRef.current;
      if (act0Sub) {
        act0Sub.style.opacity = m.act0SubOpacity.toFixed(3);
      }

      // ACT 1: «Стримы на Twitch» from above + Sculpted 3D Dark-Glass Sheet rising from below
      const act1Wrap = act1WrapRef.current;
      if (act1Wrap) {
        act1Wrap.style.opacity = m.act1Opacity.toFixed(3);
        act1Wrap.style.visibility = m.act1Opacity <= 0.008 ? 'hidden' : 'visible';
        act1Wrap.style.pointerEvents = m.act1Opacity > 0.45 ? 'auto' : 'none';
      }
      const act1Header = act1HeaderRef.current;
      if (act1Header && m.act1Opacity > 0.008) {
        act1Header.style.transform = `translate3d(0, ${m.act1HeaderY.toFixed(1)}px, 0)`;
      }
      const act1Sheet = act1SheetRef.current;
      if (act1Sheet && m.act1Opacity > 0.008) {
        act1Sheet.style.transform = `translate3d(${(smoothPtrX * 7).toFixed(1)}px, ${(
          m.act1SheetY +
          smoothPtrY * 5
        ).toFixed(1)}px, 0) scale(${m.act1SheetScale.toFixed(4)}) rotateX(${(
          m.act1SheetRotateX -
          smoothPtrY * 5
        ).toFixed(2)}deg) rotateY(${(smoothPtrX * 7).toFixed(2)}deg) rotateZ(${m.act1ClockRotateDeg.toFixed(2)}deg)`;
      }

      // ACT 2: Grand 3D Titanium/Chrome Crown side-swoop + Horizontal Fortnite block + Downward-Dive handoff
      const act2Wrap = act2WrapRef.current;
      const act2Vis = Math.max(m.crownOpacity, m.act2TextOpacity) * m.act2DiveOpacity;
      if (act2Wrap) {
        act2Wrap.style.opacity = act2Vis.toFixed(3);
        act2Wrap.style.visibility = act2Vis <= 0.008 ? 'hidden' : 'visible';
        act2Wrap.style.pointerEvents = act2Vis > 0.45 ? 'auto' : 'none';
        act2Wrap.style.transform =
          m.act2DiveExitY !== 0 ? `translate3d(0, ${m.act2DiveExitY.toFixed(1)}px, 0)` : 'none';
      }
      const crownSweep = crownSweepRef.current;
      if (crownSweep && m.crownOpacity > 0.008) {
        crownSweep.style.opacity = m.crownOpacity.toFixed(3);
        crownSweep.style.transform = `translate3d(${(m.crownOffsetX + smoothPtrX * 10).toFixed(1)}px, ${(
          m.crownOffsetY +
          smoothPtrY * 6
        ).toFixed(1)}px, 0) scale(${m.crownScale.toFixed(4)}) rotate(${m.crownRotateDeg.toFixed(2)}deg) rotateY(${(smoothPtrX * 10).toFixed(2)}deg) rotateX(${(-smoothPtrY * 6).toFixed(2)}deg)`;
      }
      const sheenEl = crownSheenRef.current;
      if (sheenEl && m.crownOpacity > 0.008) {
        const sx = (m.crownSheenProgress - 0.5) * 90 + smoothPtrX * 26;
        const sy = -8 + smoothPtrY * 12;
        const sop = 0.14 + Math.sin(m.crownSheenProgress * Math.PI) * 0.24;
        sheenEl.style.opacity = sop.toFixed(3);
        sheenEl.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0)`;
      }
      const act2Text = act2TextRef.current;
      if (act2Text && m.act2TextOpacity > 0.008) {
        act2Text.style.opacity = m.act2TextOpacity.toFixed(3);
        act2Text.style.transform = `translate3d(${m.act2TextOffsetX.toFixed(1)}px, 0, 0)`;
      }

      const barEl = progressBarRef.current;
      if (barEl) {
        barEl.style.transform = `scaleX(${Math.max(0.02, currentP).toFixed(4)})`;
      }

      const nextLanded = m.crownProgress >= 0.96;
      if (nextLanded !== crownLandedRef.current) {
        crownLandedRef.current = nextLanded;
        setCrownLanded(nextLanded);
      }

      if (!scrollSettled || !ptrSettled) {
        scheduleRender();
      }
    };

    targetP = computeScrollP();
    scheduleRender();

    window.addEventListener('scroll', syncTarget, { passive: true });
    window.addEventListener('resize', handleResize, { passive: true });
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    return () => {
      cancelled = true;
      window.removeEventListener('scroll', syncTarget);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('pointermove', handlePointerMove);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <section
      ref={sectionRef}
      id="twitch"
      data-testid="author-crown-story-stage"
      aria-label="Озвучка, стримы на Twitch и игры"
      className="relative z-[3] -mt-[112vh] h-[465vh] w-full bg-transparent"
    >
      <div
        ref={stageShellRef}
        data-testid="author-crown-stage-shell"
        className="sticky top-0 h-screen w-full overflow-hidden bg-[#050608]"
        style={{ opacity: 0, visibility: 'hidden', pointerEvents: 'none' }}
      >
        {/* Unified Cinema Obsidian Studio Lighting (Cold Platinum-Cyan + Whisper Ruby — matching Blocks 1 & 2) */}
        <div
          ref={ambientBaseRef}
          aria-hidden="true"
          className="pointer-events-none absolute -inset-12 will-change-transform"
          style={{
            background:
              'radial-gradient(42% 52% at 24% 44%, rgba(24, 182, 208, 0.075) 0%, transparent 72%), radial-gradient(46% 52% at 76% 56%, rgba(226, 232, 240, 0.05) 0%, transparent 74%)',
          }}
        />
        <div
          ref={rubyRimRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            opacity: 0.35,
            background:
              'radial-gradient(40% 48% at 72% 48%, rgba(225, 29, 72, 0.085) 0%, transparent 74%), radial-gradient(38% 46% at 28% 52%, rgba(226, 232, 240, 0.055) 0%, transparent 72%)',
          }}
        />

        {/* =========================================================================
            ACT 0: FULL-SCREEN CENTERED CINEMA TITLE MONOLITH (SPLITS LEFT & RIGHT)
           ========================================================================= */}
        <div
          ref={act0WrapRef}
          data-testid="story-chapter-0"
          className="absolute inset-0 z-10 flex flex-col items-center justify-center px-6 text-center will-change-transform"
          style={{ opacity: 0, visibility: 'hidden', pointerEvents: 'none' }}
        >
          <p className="font-mono-tabular mb-5 text-[11px] font-medium tracking-[0.26em] text-[#94A3B8] uppercase sm:mb-6">
            Звук и голос
          </p>

          <h2 className="font-display flex flex-col items-center leading-[0.98] tracking-[-0.035em]">
            <span
              ref={act0TopWordRef}
              className="text-silver-chrome block text-[52px] font-medium will-change-transform sm:text-[76px] lg:text-[104px]"
            >
              Озвучка
            </span>
            <span
              ref={act0BottomWordRef}
              className="text-silver-soft block text-[48px] font-light will-change-transform sm:text-[72px] lg:text-[96px]"
            >
              и музыка
            </span>
          </h2>

          <div ref={act0SubRef} className="mt-7 flex flex-col items-center sm:mt-9">
            <p className="max-w-[500px] text-[15.5px] leading-[1.68] text-[#CBD5E1] sm:text-[18px]">
              Озвучка сцен, вокал и авторские треки — то, с чего всё начинается.
            </p>
            <div className="mt-6 flex items-center gap-3 border-t border-white/[0.1] pt-5 font-mono-tabular text-[11px] tracking-[0.22em] text-[#94A3B8] uppercase">
              <span>Дубляж</span>
              <span aria-hidden="true" className="text-[#18B6D0]">
                ·
              </span>
              <span>Вокал</span>
              <span aria-hidden="true" className="text-[#E11D48]">
                ·
              </span>
              <span>Треки</span>
            </div>
          </div>
        </div>

        {/* =========================================================================
            ACT 1: СТРИМЫ НА TWITCH — HEADLINE FROM ABOVE + 3D GLASS SHEET FROM BELOW
           ========================================================================= */}
        <div
          ref={act1WrapRef}
          data-testid="story-chapter-1"
          className="absolute inset-0 z-10 mx-auto flex h-full w-full max-w-[1260px] flex-col items-center justify-center px-5 pb-7 pt-[68px] sm:px-10 sm:pb-10 sm:pt-20 lg:px-14"
          style={{ opacity: 0, visibility: 'hidden', pointerEvents: 'none', perspective: '1100px' }}
        >
          {/* Top Zone: Headline + Tabular Stream Hours descending gently from above */}
          <div
            ref={act1HeaderRef}
            className="flex flex-col items-center text-center will-change-transform"
          >
            <p className="font-mono-tabular mb-1.5 text-[10.5px] font-medium tracking-[0.26em] text-[#94A3B8] uppercase sm:mb-2.5 sm:text-[11px]">
              Расписание
            </p>
            <h2 className="font-display text-silver-chrome text-[30px] font-medium leading-[1.04] tracking-[-0.03em] sm:text-[54px] lg:text-[68px]">
              Стримы на Twitch
            </h2>
            <p className="font-mono-tabular mt-1.5 text-[20px] font-medium tracking-[0.03em] text-[#F1F5F9] sm:mt-3 sm:text-[32px]">
              ~18:00 — 02:00
            </p>
          </div>

          {/* Lower Zone: Photorealistic Cinema4D 3D Titanium Timepiece Rising From Below + Editorial Copy */}
          <div
            ref={act1SheetRef}
            data-testid="act-visual-schedule"
            className="mt-3 flex w-full max-w-[960px] flex-col items-center gap-3 will-change-transform sm:mt-6 sm:gap-5 lg:mt-8 lg:grid lg:grid-cols-12 lg:items-center lg:gap-10"
            style={{ transformStyle: 'preserve-3d' }}
          >
            {/* Sculpted 3D Brushed-Titanium Skeleton Horology Timepiece (true transparent RGBA cutout) */}
            <div className="relative flex w-full items-center justify-center lg:col-span-6">
              <div className="animate-crown-levitate relative flex w-[42vw] max-w-[168px] items-center justify-center sm:w-[54%] sm:max-w-[265px] lg:w-[78%] lg:max-w-[335px]">
                <img
                  src={CLOCK_TITANIUM_3D_URL}
                  alt="Объёмные 3D часы из матового титана — вечернее время стримов"
                  referrerPolicy="no-referrer"
                  draggable={false}
                  className="h-auto max-h-[25vh] w-full select-none object-contain sm:max-h-[34vh] lg:max-h-none"
                />
              </div>
            </div>

            {/* Clean Architectural Schedule Details */}
            <div className="flex flex-col items-center text-center lg:col-span-6 lg:items-start lg:text-left">
              <p className="max-w-[390px] text-[14px] leading-[1.58] text-[#CBD5E1] sm:max-w-[420px] sm:text-[17.5px] sm:leading-[1.68]">
                Чаще всего 2 через 2 и по выходным — собираемся вечером и сидим до двух ночи.
              </p>

              <div className="mt-3.5 flex flex-wrap items-center justify-center gap-x-6 gap-y-1.5 border-t border-white/[0.1] pt-3 sm:mt-6 sm:gap-x-7 sm:gap-y-2 sm:pt-5 lg:justify-start">
                <span className="font-mono-tabular text-[11px] tracking-[0.18em] text-[#94A3B8] uppercase sm:text-[11.5px]">
                  2 через 2 · по выходным
                </span>
                <a
                  href="https://twitch.tv/jenskij"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group relative inline-flex min-h-[40px] items-center whitespace-nowrap px-1 font-mono-tabular text-[11px] font-medium tracking-[0.2em] text-white uppercase transition-colors hover:text-[#E2E8F0] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white sm:min-h-[44px] sm:text-[11.5px]"
                >
                  <span className="relative pb-1">
                    Канал на Twitch
                    <span
                      aria-hidden="true"
                      className="absolute bottom-0 left-0 h-px w-full bg-gradient-to-r from-[#18B6D0] via-white/80 to-[#E11D48] opacity-80 transition-opacity duration-200 group-hover:opacity-100"
                    />
                  </span>
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* =========================================================================
            ACT 2 FINALE: GRAND 3D TITANIUM/CHROME CROWN (SIDE SWOOP) + FORTNITE
           ========================================================================= */}
        <div
          ref={act2WrapRef}
          data-testid="story-chapter-2"
          className="absolute inset-0 z-10 mx-auto flex h-full w-full max-w-[1340px] flex-col items-center justify-center gap-2.5 px-5 pb-8 pt-[68px] sm:gap-5 sm:px-10 sm:pb-10 sm:pt-20 lg:grid lg:grid-cols-12 lg:items-center lg:gap-10 lg:px-14"
          style={{ opacity: 0, visibility: 'hidden', pointerEvents: 'none', perspective: '1100px' }}
        >
          {/* Left / Mobile-Top: Museum-Grade Cinema4D 3D Brushed-Titanium & Liquid-Chrome Crown */}
          <div className="relative flex w-full items-center justify-center lg:col-span-6">
            <div
              ref={crownSweepRef}
              data-testid="descending-chrome-crown"
              className="relative flex w-[76%] max-w-[260px] items-center justify-center will-change-transform sm:max-w-[380px] lg:w-full lg:max-w-[490px]"
              style={{ transform: 'translate3d(-120px, -34px, 0) scale(1.07) rotate(-5.5deg)' }}
            >
              <div className={`relative w-full ${crownLanded ? 'animate-crown-levitate' : ''}`}>
                <img
                  src={CROWN_TITANIUM_3D_URL}
                  alt="Объёмная 3D корона из тёмного титана и жидкого хрома"
                  referrerPolicy="no-referrer"
                  draggable={false}
                  className="relative z-10 h-auto max-h-[27vh] w-full select-none object-contain sm:max-h-[36vh] lg:max-h-none"
                />
                {/* Scroll- & Pointer-Reactive Subtle Cold Silver Specular Sweep */}
                <div
                  ref={crownSheenRef}
                  aria-hidden="true"
                  className="pointer-events-none absolute left-1/2 top-1/2 z-20 h-[56%] w-[56%] -translate-x-1/2 -translate-y-1/2 rounded-full mix-blend-screen will-change-transform"
                  style={{
                    opacity: 0.16,
                    background:
                      'radial-gradient(circle, rgba(248,250,252,0.44) 0%, rgba(24,182,208,0.12) 38%, transparent 68%)',
                  }}
                />
              </div>
            </div>
          </div>

          {/* Right / Mobile-Bottom: Architectural Fortnite Finale Block */}
          <div
            ref={act2TextRef}
            className="flex w-full max-w-[560px] flex-col items-center text-center will-change-transform lg:col-span-6 lg:items-start lg:text-left"
          >
            <p className="font-mono-tabular mb-2.5 text-[11px] font-medium tracking-[0.26em] text-[#94A3B8] uppercase">
              Игры на канале
            </p>

            <div className="flex flex-col items-center gap-2.5 sm:flex-row sm:items-baseline sm:gap-5 lg:justify-start">
              <h2 className="font-display text-silver-chrome text-[46px] font-medium leading-[0.98] tracking-[-0.03em] sm:text-[60px] lg:text-[74px]">
                Fortnite
              </h2>
              <div
                role="img"
                aria-label="Пять хромированных звёзд"
                className="inline-flex items-center gap-1.5 sm:gap-2"
              >
                {[0, 1, 2, 3, 4].map((starIdx) => (
                  <TitaniumStar key={starIdx} index={starIdx} />
                ))}
              </div>
            </div>

            <p className="mt-3.5 max-w-[470px] text-[15px] leading-[1.66] text-[#CBD5E1] sm:mt-5 sm:text-[17px]">
              Главная игра на канале. А ещё — атмосферные психологические хорроры и весёлый кооп с
              друзьями в Discord.
            </p>

            {/* Clean Architectural Hairline Grid matching ChannelsFooterSection right below */}
            <div className="mt-5 grid w-full grid-cols-2 border-t border-white/[0.1] pt-4 sm:mt-7 sm:pt-5">
              <div className="border-r border-white/[0.1] px-2.5 text-center sm:px-4 lg:pl-0 lg:pr-6 lg:text-left">
                <h3 className="font-display text-[15.5px] font-medium leading-snug text-[#F8FAFC] sm:text-[18px]">
                  Психологические хорроры
                </h3>
                <p className="mt-1 text-[12px] text-[#94A3B8] sm:text-[13px]">
                  Вечерние прохождения
                </p>
              </div>
              <div className="px-2.5 text-center sm:px-4 lg:pl-6 lg:pr-0 lg:text-left">
                <h3 className="font-display text-[15.5px] font-medium leading-snug text-[#F8FAFC] sm:text-[18px]">
                  Кооп в Discord
                </h3>
                <p className="mt-1 text-[12px] text-[#94A3B8] sm:text-[13px]">Игры с друзьями</p>
              </div>
            </div>
          </div>
        </div>

        {/* Whisper-quiet 1px Cold Platinum-Cyan-Ruby Cinema Progress Thread */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-4 left-1/2 z-30 h-px w-40 -translate-x-1/2 bg-white/[0.12] sm:bottom-5 sm:w-56"
        >
          <div
            ref={progressBarRef}
            className="h-full w-full origin-left bg-gradient-to-r from-[#18B6D0]/85 via-white to-[#E11D48]/85 will-change-transform"
            style={{ transform: 'scaleX(0.02)' }}
          />
        </div>
      </div>
    </section>
  );
}
