import React from 'react';
import {CATEGORY_CONFIG} from '../data/categories';
import {CampusEvent} from '../types';

interface SidebarRailProps {
  radarEvents: CampusEvent[];
  onUnpinRadar: (id: string) => void;
  onExportIcal: () => void;
  isExportingIcal: boolean;
}

function getDayParts(isoDate: string): {dayLabel: string; dayNum: string} {
  if (!isoDate) return {dayLabel: 'TBD', dayNum: '--'};
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return {dayLabel: 'TBD', dayNum: '--'};
  return {
    dayLabel: parsed.toLocaleDateString(undefined, {weekday: 'short'}),
    dayNum: String(parsed.getDate()).padStart(2, '0'),
  };
}

export const SidebarRail: React.FC<SidebarRailProps> = ({
  radarEvents,
  onUnpinRadar,
  onExportIcal,
  isExportingIcal,
}) => {
  return (
    <aside className="lg:col-span-4 flex flex-col gap-space-lg">
      <div className="rounded-xl mirror-card p-6 flex flex-col">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-title-md font-bold text-on-surface flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-title-md">today</span>
            <span>Schedule Radar</span>
          </h3>
          <span className="text-label-sm text-outline tabular-nums">
            {radarEvents.length} pinned
          </span>
        </div>

        {radarEvents.length === 0 ? (
          <div className="p-4 rounded-lg bg-surface-container-low/70 text-center">
            <p className="text-body-sm text-on-surface-variant">
              Pin any EveCall event to track it on your Schedule Radar and export to iCal.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            {radarEvents.map((ev) => {
              const {dayLabel, dayNum} = getDayParts(ev.date);
              const cat = CATEGORY_CONFIG[ev.category];
              return (
                <div
                  key={ev.id}
                  className="flex items-center gap-3 p-2.5 rounded-lg bg-surface-container-low/70"
                >
                  <div className="w-10 h-10 rounded-lg bg-surface-container-lowest flex flex-col items-center justify-center shrink-0 shadow-xs">
                    <span className="text-label-sm uppercase font-bold text-primary leading-none">
                      {dayLabel}
                    </span>
                    <span className="text-headline-sm font-extrabold text-on-surface leading-none mt-0.5 tabular-nums">
                      {dayNum}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className={`w-2 h-2 rounded-full shrink-0 ${cat.dotClass}`} />
                      <h4 className="text-label-lg font-bold text-on-surface truncate">{ev.title}</h4>
                    </div>
                    <p className="text-label-sm text-on-surface-variant truncate">
                      {[ev.time, ev.location].filter(Boolean).join(' · ') || cat.shortLabel}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label={`Remove ${ev.title} from radar`}
                    onClick={() => onUnpinRadar(ev.id)}
                    className="p-1 text-outline hover:text-on-surface transition-colors cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-body-lg">close</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}

        <button
          type="button"
          onClick={onExportIcal}
          disabled={isExportingIcal || radarEvents.length === 0}
          className="mt-4 w-full py-2.5 rounded-lg bg-surface-container-high hover:bg-surface-container-highest text-primary text-label-lg font-semibold transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
        >
          <span className="material-symbols-outlined text-title-md">download</span>
          <span>{isExportingIcal ? 'Exporting...' : 'Export Radar (.ics)'}</span>
        </button>
      </div>
    </aside>
  );
};
