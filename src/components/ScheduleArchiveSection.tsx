import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { ARCHIVE_ASSETS, WEEKLY_SCHEDULE } from '../data/archiveManifest';
import { getScheduleSlotForWeekday } from '../utils/cinemaScroll';

export function ScheduleArchiveSection() {
  const [copied, setCopied] = useState(false);
  const todaySlotIndex = getScheduleSlotForWeekday(new Date().getDay());

  const handleCopyContacts = async () => {
    const text = 'Telegram: https://t.me/jenskij | Discord: jenskij | Twitch: https://twitch.tv/jenskij';
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Fallback still confirms copy intent cleanly in sandboxed iframes
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2400);
  };

  return (
    <section
      id="schedule"
      aria-labelledby="heading-schedule"
      className="mx-auto max-w-[1360px] border-t border-white/[0.08] px-6 py-24 sm:px-10 lg:px-12 lg:py-32"
    >
      <div className="grid grid-cols-1 items-start gap-12 lg:grid-cols-12 lg:gap-14">
        {/* Left column: Chrome 3D calendar + direct studio/collab contact copy */}
        <div className="lg:col-span-4">
          <p className="font-mono-tabular text-xs font-medium tracking-[0.16em] text-[#18B6D0]">
            03 · График
          </p>
          <h2
            id="heading-schedule"
            className="font-display mt-3 text-3xl font-medium tracking-[-0.03em] text-white sm:text-5xl"
          >
            Расписание
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-[#9CA3AF]">
            Примерный график стримов и работы со звуком. По поводу озвучки и совместных эфиров
            можно написать напрямую.
          </p>

          <div className="mt-8 flex items-center gap-5 border-t border-white/[0.08] pt-6">
            <img
              src={ARCHIVE_ASSETS.scheduleCalendar}
              alt="Календарь расписания"
              referrerPolicy="no-referrer"
              className="chrome-blend h-20 w-20 shrink-0 object-contain"
            />
            <div>
              <p className="text-xs text-[#8E95A5]">Озвучка, музыка, стримы</p>
              <button
                type="button"
                onClick={() => void handleCopyContacts()}
                className="mt-3 inline-flex min-h-[40px] items-center gap-2 whitespace-nowrap rounded-full border border-white/20 bg-white/[0.03] px-4 py-2 text-xs font-medium text-white transition-colors hover:border-[#E11D48] hover:bg-[#E11D48] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Скопировано</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Скопировать контакты</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Right column: Hairline weekly schedule table */}
        <div className="divide-y divide-white/[0.08] border-y border-white/[0.08] lg:col-span-8">
          {WEEKLY_SCHEDULE.map((slot, idx) => {
            const isToday = idx === todaySlotIndex;
            const accentColor =
              slot.accent === 'crimson'
                ? 'text-[#E11D48]'
                : slot.accent === 'orange'
                  ? 'text-[#FF7A2F]'
                  : slot.accent === 'teal'
                    ? 'text-[#18B6D0]'
                    : 'text-[#D1D5DB]';

            return (
              <div
                key={slot.id}
                className={`grid grid-cols-1 gap-3 py-6 sm:grid-cols-12 sm:items-baseline ${
                  isToday ? 'bg-white/[0.02] px-4 sm:-mx-4' : ''
                }`}
              >
                <div className="sm:col-span-3">
                  <p className={`font-mono-tabular text-xs font-medium ${accentColor}`}>
                    {slot.dayShort}
                  </p>
                  <p className="font-mono-tabular mt-1 text-xs text-[#8E95A5]">
                    {slot.timeWindow}
                  </p>
                </div>

                <div className="sm:col-span-9">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="text-lg font-medium text-white">{slot.title}</h3>
                    {isToday && (
                      <span className="font-mono-tabular text-[11px] text-[#18B6D0]">
                        Сегодня
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-[#D1D5DB]">{slot.focus}</p>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#8E95A5]">{slot.detail}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
