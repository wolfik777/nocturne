export interface CinemaReelFrame {
  id: 'full-body' | 'cinema-video';
  index: string;
  label: string;
  subtitle: string;
  mediaType: 'image' | 'video';
  src: string;
  poster?: string;
  objectPosition: string;
  /** Target scroll progress [0..1] when jumping straight to this frame */
  anchorProgress: number;
}

export type AudioRole = 'Вокал и музыка' | 'Озвучка' | 'Кинозвук';

export interface AudioArchiveTrack {
  id: string;
  index: string;
  title: string;
  role: AudioRole;
  spec: string;
  duration: string;
  keyOrTimbre: string;
  summary: string;
  directorNote: string;
  lines: string[];
  synthPreset: {
    baseFreq: number;
    chordRatios: number[];
    tempoBpm: number;
    filterCutoff: number;
    pulseWave: OscillatorType;
    mood: 'vocal' | 'voice' | 'cinema' | 'horror';
  };
}

export type GameCategory = 'Fortnite' | 'Хорроры' | 'Кооператив';

export interface TwitchGameEntry {
  id: string;
  title: string;
  category: GameCategory;
  wantedStars: 1 | 2 | 3 | 4 | 5;
  tagsLine: string;
  formatLine: string;
  note: string;
}

export interface ScheduleSlot {
  id: string;
  dayShort: string;
  title: string;
  timeWindow: string;
  focus: string;
  detail: string;
  accent: 'teal' | 'orange' | 'crimson' | 'silver';
}

export interface ChannelLinkItem {
  id: string;
  name: string;
  href: string;
  image?: string;
  customIcon?: 'steam-no-box';
  caption: string;
  statusNote?: string;
}

/**
 * Uploaded visual assets & cinema reel media.
 */
export const ARCHIVE_ASSETS = {
  starChrome4pt: 'assets/cinema/star-chrome-4pt.png',
  starRuby: 'assets/cinema/star-ruby.png',
  cardAce3d: 'assets/cinema/card-ace-3d.png',
  gemDiamond3d: 'assets/cinema/gem-diamond-3d.png',
  shardDiamond3d: 'assets/cinema/shard-diamond-3d.png',
  gemRuby3d: 'assets/cinema/shard-ruby-3d.png',
  chromeVictoryCrown: 'assets/cinema/chrome-victory-crown.png',
  authorHeroPortrait: 'src/assets/images/author_dark_hero_pose_1795545350933.jpg',
  darkMirrorPortrait: 'assets/media/Generated_Image_November_24__2026_-_9_30AM_6a737d5b.jpg',
  studioPortrait: 'assets/media/______________2026-08-23_055115_aa3ed147.png',
  parentalAdvisory: 'assets/media/________2_eeea7b48.jpg',
  gtaStars: 'assets/cinema/gta-stars-chrome.png',
  scheduleCalendar: 'assets/cinema/cinema-clock-3d.png',
  cinemaClock3d: 'assets/cinema/cinema-clock-3d.png',
  authorCloseupFinale: 'assets/cinema/author-closeup-finale.png',
  authorCutout: 'assets/cinema/photo1-cutout.webp',
  discord: 'assets/cinema/icons/discord-3d.png',
  soundcloud: 'assets/cinema/icons/soundcloud-3d.png',
  telegram: 'assets/cinema/icons/telegram-3d.png',
  youtube: 'assets/cinema/icons/youtube-3d.png',
  twitch: 'assets/cinema/icons/twitch-3d.png',
  steam: 'assets/cinema/icons/steam-3d.png',
  tiktok: 'assets/cinema/icons/tiktok-3d.png',
} as const;

export interface VoiceDubReel {
  id: string;
  index: string;
  title: string;
  subtitle: string;
  durationLabel: string;
  src: string;
  poster: string;
  layoutNote: string;
  aspect: 'split' | 'cinema';
}

export const VOICE_DUB_REELS: readonly VoiceDubReel[] = [
  {
    id: 'dub-car-dialogue',
    index: '01',
    title: 'Ночной диалог',
    subtitle: 'Живой дубляж сцены · Веб-камера + кадр',
    durationLabel: '00:16',
    src: 'assets/cinema/dub-1.mp4',
    poster: 'assets/cinema/dub-poster-1.webp',
    layoutNote: 'Дубляж · Сцена',
    aspect: 'split',
  },
  {
    id: 'dub-character-monologue',
    index: '02',
    title: 'Монолог персонажа',
    subtitle: 'Эмоциональная озвучка · Ближний микрофон',
    durationLabel: '00:08',
    src: 'assets/cinema/dub-2.mp4',
    poster: 'assets/cinema/dub-poster-2.webp',
    layoutNote: 'Озвучка · Драма',
    aspect: 'split',
  },
  {
    id: 'dub-monochrome-etude',
    index: '03',
    title: 'Кино-этюд · Голос и ритм',
    subtitle: 'Атмосферная озвучка и монохромный монтаж',
    durationLabel: '00:25',
    src: 'assets/cinema/dub-3.mp4',
    poster: 'assets/cinema/dub-poster-3.webp',
    layoutNote: 'Кинозвук · Этюд',
    aspect: 'cinema',
  },
] as const;

export interface EditorialNewsItem {
  id: string;
  tag: string;
  title: string;
  detail: string;
  targetSection: 'audio' | 'twitch' | 'schedule';
}

export const EDITORIAL_NEWS: readonly EditorialNewsItem[] = [
  {
    id: 'news-release',
    tag: 'Музыка',
    title: 'Новые записи',
    detail: 'Свежие треки и демо доступны в разделе с аудио.',
    targetSection: 'audio',
  },
  {
    id: 'news-stream',
    tag: 'Twitch',
    title: 'Стримы недели',
    detail: 'Хорроры в четверг и командный Fortnite в пятницу и субботу.',
    targetSection: 'twitch',
  },
  {
    id: 'news-voice',
    tag: 'Озвучка',
    title: 'Запись голоса',
    detail: 'Озвучка видео, персонажей и коротких сцен.',
    targetSection: 'schedule',
  },
] as const;

export const CINEMA_REEL_FRAMES: readonly CinemaReelFrame[] = [
  {
    id: 'full-body',
    index: '01',
    label: 'Полный рост',
    subtitle: 'Студийный кадр в полный рост',
    mediaType: 'image',
    src: 'assets/cinema/photo1-graded.webp',
    objectPosition: '50% 48%',
    anchorProgress: 0,
  },
  {
    id: 'cinema-video',
    index: '02',
    label: 'Пролёт камеры',
    subtitle: 'Студийное видео',
    mediaType: 'video',
    src: 'assets/media/video_924b1dc8.mp4',
    poster: 'assets/media/image_f5841608.png',
    objectPosition: '50% 46%',
    anchorProgress: 0.34,
  },
] as const;

export const AUDIO_ARCHIVE: AudioArchiveTrack[] = [
  {
    id: 'track-silver-ruby',
    index: '01',
    title: 'Демо-трек 01',
    role: 'Вокал и музыка',
    spec: 'Демо',
    duration: '02:34',
    keyOrTimbre: 'Вокал',
    summary: 'Авторский трек и вокальная запись.',
    directorNote: 'Студийная запись вокала и инструментала.',
    lines: ['Здесь можно разместить текст трека или короткий комментарий автора.'],
    synthPreset: {
      baseFreq: 92.5,
      chordRatios: [1, 1.189, 1.498, 2.0],
      tempoBpm: 118,
      filterCutoff: 1120,
      pulseWave: 'triangle',
      mood: 'vocal',
    },
  },
  {
    id: 'track-voice-broadcast',
    index: '02',
    title: 'Дикторский дубль',
    role: 'Озвучка',
    spec: 'Запись',
    duration: '01:12',
    keyOrTimbre: 'Озвучка',
    summary: 'Спокойная дикторская подача для видео и закадрового голоса.',
    directorNote: 'Чистая запись голоса для роликов, трейлеров и озвучки.',
    lines: ['Пример текста для дикторской озвучки или закадрового голоса.'],
    synthPreset: {
      baseFreq: 65.41,
      chordRatios: [1, 1.5, 2.0, 2.5],
      tempoBpm: 76,
      filterCutoff: 470,
      pulseWave: 'sine',
      mood: 'voice',
    },
  },
  {
    id: 'track-character-dub',
    index: '03',
    title: 'Озвучка сцены',
    role: 'Озвучка',
    spec: 'Запись',
    duration: '01:28',
    keyOrTimbre: 'Персонаж',
    summary: 'Живой диалог и эмоциональная озвучка сцены.',
    directorNote: 'Работа с интонацией и характером персонажа.',
    lines: ['Пример реплики персонажа для озвучки видео или игры.'],
    synthPreset: {
      baseFreq: 55.0,
      chordRatios: [1, 1.059, 1.414, 1.888],
      tempoBpm: 64,
      filterCutoff: 340,
      pulseWave: 'sawtooth',
      mood: 'horror',
    },
  },
  {
    id: 'track-nocturne-score',
    index: '04',
    title: 'Инструментал',
    role: 'Кинозвук',
    spec: 'Демо',
    duration: '01:48',
    keyOrTimbre: 'Звук',
    summary: 'Атмосферный инструментал и работа со звуком.',
    directorNote: 'Фоновая музыка и звуковое оформление.',
    lines: ['Инструментальная зарисовка — здесь можно добавить описание релиза.'],
    synthPreset: {
      baseFreq: 73.42,
      chordRatios: [1, 1.5, 1.78, 2.38],
      tempoBpm: 92,
      filterCutoff: 680,
      pulseWave: 'sawtooth',
      mood: 'cinema',
    },
  },
];

export const TWITCH_GAMES: TwitchGameEntry[] = [
  {
    id: 'game-fortnite',
    title: 'Fortnite',
    category: 'Fortnite',
    wantedStars: 5,
    tagsLine: 'Основная игра',
    formatLine: 'Прямые эфиры на Twitch',
    note: 'Командные и сольные матчи на стримах.',
  },
  {
    id: 'game-psych-horror',
    title: 'Психологические хорроры',
    category: 'Хорроры',
    wantedStars: 4,
    tagsLine: 'Сюжет и атмосфера',
    formatLine: 'Вечерние прохождения',
    note: 'Атмосферные прохождения хорроров вечером.',
  },
  {
    id: 'game-coop-runs',
    title: 'Кооперативные игры',
    category: 'Кооператив',
    wantedStars: 5,
    tagsLine: 'Командная игра',
    formatLine: 'Эфиры с друзьями в Discord',
    note: 'Совместные игры с друзьями и голосовой связью.',
  },
  {
    id: 'game-indie-thrillers',
    title: 'Инди-триллеры',
    category: 'Хорроры',
    wantedStars: 3,
    tagsLine: 'Сюжет',
    formatLine: 'Прохождения на стримах',
    note: 'Короткие сюжетные игры и живое прохождение.',
  },
];

export const WEEKLY_SCHEDULE: ScheduleSlot[] = [
  {
    id: 'mon-wed',
    dayShort: 'ПН · СР',
    title: 'Запись звука',
    timeWindow: '19:00 — 23:00',
    focus: 'Озвучка и музыка',
    detail: 'Запись голоса, работа над треками и дублями.',
    accent: 'orange',
  },
  {
    id: 'thu',
    dayShort: 'ЧТ',
    title: 'Хоррор-стрим',
    timeWindow: '21:30 — 01:00',
    focus: 'Прохождения на Twitch',
    detail: 'Вечерние и ночные прохождения хорроров.',
    accent: 'crimson',
  },
  {
    id: 'fri-sat',
    dayShort: 'ПТ · СБ',
    title: 'Стрим: Fortnite и кооп',
    timeWindow: '20:00 — 02:00',
    focus: 'Прямой эфир на Twitch',
    detail: 'Игры со зрителями и командой в Discord.',
    accent: 'teal',
  },
  {
    id: 'sun',
    dayShort: 'ВС',
    title: 'Монтаж и ролики',
    timeWindow: '17:00 — 21:00',
    focus: 'YouTube и SoundCloud',
    detail: 'Подготовка роликов, нарезок и новых записей.',
    accent: 'silver',
  },
];

export const CHANNEL_LINKS: ChannelLinkItem[] = [
  {
    id: 'telegram',
    name: 'Telegram',
    href: 'https://t.me/jenskij',
    image: ARCHIVE_ASSETS.telegram,
    caption: 'Связь и анонсы',
  },
  {
    id: 'twitch',
    name: 'Twitch',
    href: 'https://twitch.tv/jenskij',
    image: ARCHIVE_ASSETS.twitch,
    caption: 'Прямые эфиры',
  },
  {
    id: 'discord',
    name: 'Discord',
    href: 'https://discord.gg/fDBw53BX2k',
    image: ARCHIVE_ASSETS.discord,
    caption: 'Голос и чат',
  },
  {
    id: 'youtube',
    name: 'YouTube',
    href: 'https://youtube.com/@jenskij',
    image: ARCHIVE_ASSETS.youtube,
    caption: 'Видео и озвучка',
  },
  {
    id: 'soundcloud',
    name: 'SoundCloud',
    href: 'https://soundcloud.com/jenskij',
    image: ARCHIVE_ASSETS.soundcloud,
    caption: 'Музыка',
  },
  {
    id: 'steam',
    name: 'Steam',
    href: 'https://steamcommunity.com/id/jenskij',
    image: ARCHIVE_ASSETS.steam,
    caption: 'Игры',
  },
  {
    id: 'tiktok',
    name: 'TikTok',
    href: 'https://tiktok.com/@jenskij',
    image: ARCHIVE_ASSETS.tiktok,
    caption: 'Короткие видео',
    statusNote: 'Скоро',
  },
];

export const SECTIONS_INDEX = [
  { id: 'intro', index: '00', label: 'Начало' },
  { id: 'audio', index: '01', label: 'Голос' },
  { id: 'twitch', index: '02', label: 'Стримы' },
  { id: 'channels', index: '03', label: 'Ссылки' },
] as const;
