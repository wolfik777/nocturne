import { useMemo, useState } from 'react';
import { ARCHIVE_ASSETS, TWITCH_GAMES } from '../data/archiveManifest';
import { filterGamesRoster, type GameCategoryFilter } from '../utils/cinemaScroll';

const CATEGORIES: readonly GameCategoryFilter[] = [
  'Все',
  'Fortnite',
  'Хорроры',
  'Кооператив',
] as const;

export function TwitchRosterSection() {
  const [category, setCategory] = useState<GameCategoryFilter>('Все');
  const [onlyFiveStars, setOnlyFiveStars] = useState(false);

  const visibleGames = useMemo(
    () => filterGamesRoster(TWITCH_GAMES, category, onlyFiveStars ? 5 : 1),
    [category, onlyFiveStars],
  );

  return (
    <section
      id="twitch"
      aria-labelledby="heading-twitch"
      className="mx-auto max-w-[1360px] border-t border-white/[0.08] px-6 py-24 sm:px-10 lg:px-12 lg:py-32"
    >
      <div className="flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="font-mono-tabular text-xs font-medium tracking-[0.16em] text-[#FF7A2F]">
            02 · Стримы
          </p>
          <h2
            id="heading-twitch"
            className="font-display mt-3 text-3xl font-medium tracking-[-0.03em] text-white sm:text-5xl"
          >
            Во что играем на эфирах
          </h2>
        </div>

        {/* Uploaded GTA 5 chrome stars integrated seamlessly with screen blend */}
        <div className="flex flex-col items-start md:items-end">
          <img
            src={ARCHIVE_ASSETS.gtaStars}
            alt="Пять звёзд"
            referrerPolicy="no-referrer"
            className="chrome-blend h-10 w-auto object-contain opacity-95 sm:h-12"
          />
          <p className="font-mono-tabular mt-1.5 text-[11px] tracking-[0.12em] text-[#8E95A5]">
            Любимые жанры
          </p>
        </div>
      </div>

      {/* Filter toolbar */}
      <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-y border-white/[0.08] py-4">
        <div role="group" aria-label="Фильтр игровых направлений" className="flex flex-wrap gap-2">
          {CATEGORIES.map((item) => {
            const active = category === item;
            return (
              <button
                key={item}
                type="button"
                aria-pressed={active}
                onClick={() => setCategory(item)}
                className={`min-h-[40px] shrink-0 whitespace-nowrap rounded-md px-3.5 py-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E11D48] ${
                  active
                    ? 'bg-white text-[#050608]'
                    : 'border border-white/10 text-[#9CA3AF] hover:border-white/25 hover:text-white'
                }`}
              >
                {item}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          aria-pressed={onlyFiveStars}
          onClick={() => setOnlyFiveStars((prev) => !prev)}
          className={`min-h-[40px] shrink-0 whitespace-nowrap rounded-md border px-4 py-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E11D48] ${
            onlyFiveStars
              ? 'border-[#E11D48] bg-[#E11D48]/15 text-white'
              : 'border-white/15 text-[#9CA3AF] hover:border-white/30 hover:text-white'
          }`}
        >
          Только 5★
        </button>
      </div>

      {/* Hairline tabular roster */}
      {visibleGames.length === 0 ? (
        <div className="border-b border-white/[0.08] py-12 text-center text-sm text-[#8E95A5]">
          В этом жанре пока нет игр с 5★.
        </div>
      ) : (
        <div className="divide-y divide-white/[0.08] border-b border-white/[0.08]">
          {visibleGames.map((game) => (
            <article
              key={game.id}
              data-testid="game-row"
              className="grid grid-cols-1 items-baseline gap-4 py-7 lg:grid-cols-12"
            >
              <div className="lg:col-span-4">
                <p className="font-mono-tabular text-[11px] tracking-[0.14em] text-[#18B6D0]">
                  {game.category}
                </p>
                <h3 className="mt-1.5 text-xl font-medium text-white">{game.title}</h3>
              </div>

              <div className="lg:col-span-6">
                <p className="text-sm leading-relaxed text-[#D1D5DB]">{game.note}</p>
                <p className="mt-2 text-xs text-[#8E95A5]">
                  {game.tagsLine} · {game.formatLine}
                </p>
              </div>

              <div className="flex items-center lg:col-span-2 lg:justify-end">
                <span
                  aria-label={`${game.wantedStars} из 5 звёзд`}
                  className="font-mono-tabular text-sm tracking-[0.18em]"
                >
                  {Array.from({ length: 5 }, (_, idx) => (
                    <span
                      key={idx}
                      className={idx < game.wantedStars ? 'text-[#E11D48]' : 'text-white/15'}
                    >
                      ★
                    </span>
                  ))}
                </span>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
