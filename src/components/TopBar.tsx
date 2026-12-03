import { motion } from 'motion/react';

interface TopBarProps {
  activeSectionId: string;
  isScrolled: boolean;
  isVisible: boolean;
  tone?: 'light' | 'dark';
  onNavigateSection: (sectionId: string) => void;
}

const NAV_ITEMS = [
  { id: 'audio', label: 'Голос' },
  { id: 'twitch', label: 'Twitch' },
  { id: 'games', label: 'Игры' },
] as const;

const EASE_OUT_EXPO = [0.16, 1, 0.3, 1] as const;

export function TopBar({
  activeSectionId,
  isScrolled,
  isVisible,
  tone = 'dark',
  onNavigateSection,
}: TopBarProps) {
  const isLight = tone === 'light';

  return (
    <motion.header
      aria-hidden={!isVisible}
      initial={false}
      animate={isVisible ? { opacity: 1, y: 0 } : { opacity: 0, y: -18 }}
      transition={{ duration: 0.62, ease: EASE_OUT_EXPO }}
      className={`fixed inset-x-0 top-0 z-40 transition-colors duration-700 ${
        isVisible ? 'pointer-events-auto' : 'pointer-events-none'
      } ${
        isLight
          ? 'bg-gradient-to-b from-[#E7ECF3]/78 via-[#E7ECF3]/28 to-transparent'
          : isScrolled && activeSectionId !== 'intro'
            ? 'border-b border-white/[0.08] bg-[#050608]/88 backdrop-blur-md'
            : 'bg-gradient-to-b from-[#050608]/78 via-[#050608]/28 to-transparent'
      }`}
    >
      {/* Top-edge center-out hairline sweep */}
      <motion.div
        aria-hidden="true"
        initial={false}
        animate={isVisible ? { scaleX: 1, opacity: 1 } : { scaleX: 0, opacity: 0 }}
        transition={{ duration: 0.85, delay: isVisible ? 0.06 : 0, ease: EASE_OUT_EXPO }}
        className={`h-[1px] w-full origin-center transition-colors duration-700 ${
          isLight
            ? 'bg-gradient-to-r from-transparent via-[#0B0D12]/22 to-transparent'
            : 'bg-gradient-to-r from-transparent via-white/22 to-transparent'
        }`}
      />

      <div className="relative mx-auto flex h-16 max-w-[1360px] items-center justify-between gap-6 px-5 sm:h-20 sm:gap-8 sm:px-10 lg:px-12">
        {/* Zone 1: Sculpted geometric crest + refined wordmark */}
        <motion.a
          href="#intro"
          tabIndex={isVisible ? 0 : -1}
          initial={false}
          animate={
            isVisible
              ? { opacity: 1, y: 0, filter: 'blur(0px)' }
              : { opacity: 0, y: -10, filter: 'blur(4px)' }
          }
          transition={{ duration: 0.55, delay: isVisible ? 0.04 : 0, ease: EASE_OUT_EXPO }}
          onClick={(e) => {
            e.preventDefault();
            onNavigateSection('intro');
          }}
          className="group inline-flex shrink-0 items-center gap-3.5 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#E11D48]"
          aria-label="В начало"
        >
          <motion.span
            initial={false}
            animate={isVisible ? { rotate: 0, scale: 1 } : { rotate: -45, scale: 0.8 }}
            transition={{ duration: 0.65, delay: isVisible ? 0.06 : 0, ease: EASE_OUT_EXPO }}
            className={`inline-flex h-9 w-9 shrink-0 items-center justify-center border transition-colors duration-700 ${
              isLight
                ? 'border-[#0B0D12]/25 bg-white/55 group-hover:border-[#0B0D12]/65'
                : 'border-white/22 bg-[#050608]/55 group-hover:border-white/55'
            }`}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
              className="transition-transform duration-300 ease-out group-hover:rotate-45"
            >
              <path
                d="M12 1L14 10L23 12L14 14L12 23L10 14L1 12L10 10L12 1Z"
                fill="#E11D48"
                stroke={isLight ? '#0B0D12' : '#E5E7EB'}
                strokeWidth="1.05"
              />
            </svg>
          </motion.span>

          <span
            className={`font-display text-[13px] font-semibold uppercase tracking-[0.26em] transition-colors duration-700 sm:text-[14px] ${
              isLight ? 'text-[#0B0D12]' : 'text-white'
            }`}
          >
            Начало
          </span>
        </motion.a>

        {/* Zone 2: Airy, crisp, high-contrast links */}
        <nav aria-label="Основная навигация" className="hidden items-center gap-10 md:flex lg:gap-14">
          {NAV_ITEMS.map((item, idx) => {
            const isActive = activeSectionId === item.id;
            return (
              <motion.a
                key={item.id}
                href={`#${item.id}`}
                tabIndex={isVisible ? 0 : -1}
                initial={false}
                animate={
                  isVisible
                    ? { opacity: 1, y: 0, filter: 'blur(0px)' }
                    : { opacity: 0, y: -12, filter: 'blur(4px)' }
                }
                transition={{
                  duration: 0.52,
                  delay: isVisible ? 0.1 + idx * 0.055 : 0,
                  ease: EASE_OUT_EXPO,
                }}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigateSection(item.id);
                }}
                className="group relative inline-flex h-9 shrink-0 items-center whitespace-nowrap text-[12px] font-medium uppercase tracking-[0.2em] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#E11D48]"
              >
                <span
                  className={`transition-colors duration-700 ${
                    isLight
                      ? isActive
                        ? 'text-[#0B0D12]'
                        : 'text-[#0B0D12]/82 group-hover:text-[#0B0D12]'
                      : isActive
                        ? 'text-white'
                        : 'text-[#D1D5DB] group-hover:text-white'
                  }`}
                >
                  {item.label}
                </span>
                <span
                  aria-hidden="true"
                  className={`absolute inset-x-0 bottom-0.5 h-[1px] origin-left bg-[#E11D48] transition-transform duration-200 ${
                    isActive ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-100'
                  }`}
                />
              </motion.a>
            );
          })}
        </nav>

        {/* Zone 3: Refined architectural outline CTA (never a heavy corporate brick) */}
        <motion.div
          className="shrink-0"
          initial={false}
          animate={
            isVisible
              ? { opacity: 1, y: 0, filter: 'blur(0px)' }
              : { opacity: 0, y: -12, filter: 'blur(4px)' }
          }
          transition={{ duration: 0.55, delay: isVisible ? 0.22 : 0, ease: EASE_OUT_EXPO }}
        >
          <button
            type="button"
            tabIndex={isVisible ? 0 : -1}
            onClick={() => onNavigateSection('channels')}
            className={`inline-flex min-h-[40px] shrink-0 items-center justify-center whitespace-nowrap border px-5 py-2 text-[12px] font-medium uppercase tracking-[0.2em] backdrop-blur-sm transition-colors duration-700 focus-visible:outline-2 focus-visible:outline-offset-2 ${
              activeSectionId === 'channels'
                ? 'border-[#E11D48] bg-[#E11D48] text-white focus-visible:outline-white'
                : isLight
                  ? 'border-[#0B0D12]/35 bg-white/50 text-[#0B0D12] hover:border-[#0B0D12] hover:bg-[#0B0D12] hover:text-white focus-visible:outline-[#0B0D12]'
                  : 'border-white/35 bg-[#050608]/45 text-white hover:border-white hover:bg-white hover:text-[#050608] focus-visible:outline-white'
            }`}
          >
            Ссылки
          </button>
        </motion.div>
      </div>
    </motion.header>
  );
}
