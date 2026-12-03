import { useCallback, useEffect, useState } from 'react';
import {
  AUDIO_ARCHIVE,
  SECTIONS_INDEX,
  type AudioArchiveTrack,
} from './data/archiveManifest';
import { archiveSynth } from './audio/archiveSynth';
import { resolveActiveArchiveSection } from './utils/cinemaScroll';
import { TopBar } from './components/TopBar';
import { CinemaApertureIntro } from './components/CinemaApertureIntro';
import { AudioArchiveSection } from './components/AudioArchiveSection';
import { AuthorCrownStoryStage } from './components/AuthorCrownStoryStage';
import { ChannelsFooterSection } from './components/ChannelsFooterSection';

export default function App() {
  const [activeSectionId, setActiveSectionId] = useState<string>(SECTIONS_INDEX[0].id);
  const [isScrolled, setIsScrolled] = useState(false);
  const [isIntroHeaderRevealed, setIsIntroHeaderRevealed] = useState(false);
  const [isIntroLightStage, setIsIntroLightStage] = useState(true);
  const [activeTrackId, setActiveTrackId] = useState<string>(AUDIO_ARCHIVE[0].id);
  const [isAudioPlaying, setIsAudioPlaying] = useState(false);

  useEffect(() => {
    let rafId: number | null = null;
    let cachedSections: Array<{ id: string; top: number }> = [];
    let cachedScrollHeight = document.documentElement.scrollHeight;

    const measureSections = () => {
      cachedSections = SECTIONS_INDEX.map((sec) => {
        const el = document.getElementById(sec.id);
        return { id: sec.id, top: el ? window.scrollY + el.getBoundingClientRect().top : 0 };
      });
      cachedScrollHeight = document.documentElement.scrollHeight;
    };

    const syncNavigation = () => {
      rafId = null;
      const scrollY = window.scrollY;
      setIsScrolled((prev) => {
        const next = scrollY > 36;
        return prev === next ? prev : next;
      });
      const isAtBottom = window.innerHeight + scrollY >= cachedScrollHeight - 48;
      const current = resolveActiveArchiveSection(
        cachedSections,
        scrollY,
        window.innerHeight,
        isAtBottom,
      );
      setActiveSectionId((prev) => (prev === current ? prev : current));
    };

    const scheduleSync = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(syncNavigation);
      }
    };

    const handleResize = () => {
      measureSections();
      scheduleSync();
    };

    measureSections();
    syncNavigation();
    window.addEventListener('scroll', scheduleSync, { passive: true });
    window.addEventListener('resize', handleResize, { passive: true });
    return () => {
      window.removeEventListener('scroll', scheduleSync);
      window.removeEventListener('resize', handleResize);
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, []);

  useEffect(() => {
    return () => {
      archiveSynth.stop();
    };
  }, []);

  const handleNavigateSection = useCallback((sectionId: string) => {
    if (sectionId === 'audio') {
      const el = document.getElementById('audio');
      if (!el) return;
      const docTop = window.scrollY + el.getBoundingClientRect().top;
      const scrollable = Math.max(1, el.offsetHeight - window.innerHeight);
      window.scrollTo({ top: docTop + scrollable * 0.24, behavior: 'smooth' });
      return;
    }

    if (sectionId === 'twitch' || sectionId === 'games') {
      const el = document.getElementById('twitch');
      if (!el) return;
      const docTop = window.scrollY + el.getBoundingClientRect().top;
      const scrollable = Math.max(1, el.offsetHeight - window.innerHeight);
      const anchor = sectionId === 'games' ? 0.83 : 0.50;
      window.scrollTo({ top: docTop + scrollable * anchor, behavior: 'smooth' });
      return;
    }

    if (sectionId === 'channels') {
      const el = document.getElementById('channels');
      if (!el) return;
      const docTop = window.scrollY + el.getBoundingClientRect().top;
      const scrollable = Math.max(1, el.offsetHeight - window.innerHeight);
      window.scrollTo({ top: docTop + scrollable * 0.99, behavior: 'smooth' });
      return;
    }

    const el = document.getElementById(sectionId);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const handleToggleTrack = useCallback(
    (track: AudioArchiveTrack) => {
      if (isAudioPlaying && activeTrackId === track.id) {
        archiveSynth.stop();
        setIsAudioPlaying(false);
        return;
      }
      setActiveTrackId(track.id);
      archiveSynth.setVolume(0.55);
      archiveSynth.startTrack(track);
      setIsAudioPlaying(true);
    },
    [activeTrackId, isAudioPlaying],
  );

  const isTopBarVisible = isIntroHeaderRevealed || activeSectionId !== 'intro';
  const topBarTone = activeSectionId === 'intro' && isIntroLightStage ? 'light' : 'dark';

  return (
    <div className="relative min-h-screen bg-[#050608] text-[#F3F4F6]">
      <TopBar
        activeSectionId={activeSectionId}
        isScrolled={isScrolled}
        isVisible={isTopBarVisible}
        tone={topBarTone}
        onNavigateSection={handleNavigateSection}
      />

      {/* Right-edge minimalist horizontal tick-ruler (hidden on opening hero for maximum breathing space) */}
      <aside
        aria-label="Шкала разделов"
        className={`fixed right-4 top-1/2 z-20 hidden -translate-y-1/2 flex-col items-end gap-5 transition-opacity duration-300 xl:flex ${
          activeSectionId === 'intro' ? 'pointer-events-none opacity-0' : 'opacity-100'
        }`}
      >
        {SECTIONS_INDEX.map((sec) => {
          const isCurrent = activeSectionId === sec.id;
          return (
            <button
              key={sec.id}
              type="button"
              onClick={() => handleNavigateSection(sec.id)}
              aria-label={`Перейти к разделу ${sec.index}: ${sec.label}`}
              aria-current={isCurrent ? 'location' : undefined}
              className="group flex items-center gap-2.5 py-0.5 text-right focus-visible:outline-2 focus-visible:outline-[#E11D48]"
            >
              <span className="font-mono-tabular pointer-events-none rounded bg-[#050608]/95 px-2 py-0.5 text-[10px] tracking-[0.14em] text-[#E5E7EB] opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100">
                {sec.label}
              </span>
              <span
                className={`block h-[1px] transition-all duration-200 ${
                  isCurrent
                    ? 'w-5 bg-[#E11D48]'
                    : 'w-2.5 bg-white/25 group-hover:w-4 group-hover:bg-white/75'
                }`}
                aria-hidden="true"
              />
            </button>
          );
        })}
      </aside>

      <main>
        <CinemaApertureIntro
          onHeaderRevealChange={setIsIntroHeaderRevealed}
          onLightStageChange={setIsIntroLightStage}
        />

        <AudioArchiveSection
          activeTrackId={activeTrackId}
          isPlaying={isAudioPlaying}
          onToggleTrack={handleToggleTrack}
        />

        <AuthorCrownStoryStage />

        <ChannelsFooterSection />
      </main>
    </div>
  );
}
