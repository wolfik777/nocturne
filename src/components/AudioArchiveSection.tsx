import { AUDIO_ARCHIVE, type AudioArchiveTrack } from '../data/archiveManifest';
import { DarkMirrorMusicStage } from './DarkMirrorMusicStage';

interface AudioArchiveSectionProps {
  activeTrackId: string;
  isPlaying: boolean;
  onToggleTrack: (track: AudioArchiveTrack) => void;
}

/**
 * Full-screen voice & dark-mirror particle stage emerging directly out of the crystal
 * fly-through and dispersing upward into particles before the Author + Chrome Crown story.
 */
export function AudioArchiveSection({
  activeTrackId,
  isPlaying,
  onToggleTrack,
}: AudioArchiveSectionProps) {
  const activeTrack =
    AUDIO_ARCHIVE.find((t) => t.id === activeTrackId) ?? AUDIO_ARCHIVE[0];

  return (
    <section
      id="audio"
      aria-labelledby="heading-archive-main"
      className="relative z-[2] -mt-[120vh] w-full bg-transparent"
    >
      <DarkMirrorMusicStage
        activeTrack={activeTrack}
        isPlaying={isPlaying}
        onToggleTrack={onToggleTrack}
      />
    </section>
  );
}
