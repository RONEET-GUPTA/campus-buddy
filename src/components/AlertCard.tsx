import React from 'react';
import {CATEGORY_CONFIG} from '../data/categories';
import {CampusEvent} from '../types';

interface AlertCardProps {
  event: CampusEvent;
  onToggleBookmark: (id: string) => void;
  onToggleRadar: (id: string) => void;
  onEdit: (event: CampusEvent) => void;
  onDelete: (id: string) => void;
}

function formatReadableDate(isoDate: string): string {
  if (!isoDate) return 'Date TBD';
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export const AlertCard: React.FC<AlertCardProps> = ({
  event,
  onToggleBookmark,
  onToggleRadar,
  onEdit,
  onDelete,
}) => {
  const cat = CATEGORY_CONFIG[event.category];

  return (
    <article
      data-category={event.category}
      className="relative rounded-xl mirror-card p-6 transition-all duration-200 hover:shadow-lg flex flex-col gap-3"
    >
      {/* Top Row: High-Contrast Visible Category Badge + Actions */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2.5 flex-wrap">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-label-sm font-bold ${cat.badgeClass}`}
          >
            <span className={`w-2 h-2 rounded-full ${cat.dotClass}`} />
            <span>{cat.label}</span>
          </span>
          {event.organizer && (
            <span className="text-label-md text-on-surface-variant">{event.organizer}</span>
          )}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onToggleBookmark(event.id)}
            title={event.bookmarked ? 'Remove from Got It' : 'Save to Got It'}
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
              event.bookmarked
                ? 'text-primary bg-primary-fixed/70'
                : 'text-outline hover:text-on-surface hover:bg-surface-container'
            }`}
          >
            <span
              className={`material-symbols-outlined text-title-md ${
                event.bookmarked ? 'material-symbols-filled' : ''
              }`}
            >
              bookmark
            </span>
          </button>
          <button
            type="button"
            onClick={() => onEdit(event)}
            title="Edit event"
            className="p-1.5 rounded-lg text-outline hover:text-on-surface hover:bg-surface-container transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-md">edit</span>
          </button>
          <button
            type="button"
            onClick={() => onDelete(event.id)}
            title="Delete event"
            className="p-1.5 rounded-lg text-outline hover:text-error hover:bg-error-container/50 transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-md">delete</span>
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div>
        <h2 className="text-headline-md font-bold text-on-surface tracking-tight">
          {event.title}
        </h2>
        <p className="text-body-md text-on-surface-variant mt-1.5 leading-relaxed whitespace-pre-line">
          {event.description}
        </p>
      </div>

      {/* Clean Inline Metadata & Radar Action */}
      <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-outline-variant/25">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-label-md text-on-surface-variant">
          <span className="inline-flex items-center gap-1.5">
            <span className="material-symbols-outlined text-primary text-body-lg">
              calendar_today
            </span>
            <span className="font-semibold text-on-surface">{formatReadableDate(event.date)}</span>
          </span>
          {event.time && (
            <span className="inline-flex items-center gap-1.5">
              <span className="material-symbols-outlined text-primary text-body-lg">schedule</span>
              <span>{event.time}</span>
            </span>
          )}
          {event.location && (
            <span className="inline-flex items-center gap-1.5">
              <span className="material-symbols-outlined text-primary text-body-lg">
                location_on
              </span>
              <span>{event.location}</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 ml-auto">
          {event.linkUrl && (
            <a
              href={event.linkUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-lg bg-surface-container-high hover:bg-surface-container-highest text-primary text-label-md font-semibold transition-colors inline-flex items-center gap-1"
            >
              <span>Details</span>
              <span className="material-symbols-outlined text-body-md">open_in_new</span>
            </a>
          )}
          <button
            type="button"
            onClick={() => onToggleRadar(event.id)}
            className={`px-3.5 py-1.5 rounded-lg text-label-md font-semibold transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
              event.onRadar
                ? 'bg-secondary text-on-secondary'
                : 'bg-surface-container-high hover:bg-surface-container-highest text-primary'
            }`}
          >
            <span className="material-symbols-outlined text-body-md">
              {event.onRadar ? 'check_circle' : 'event_upcoming'}
            </span>
            <span>{event.onRadar ? 'On Radar' : 'Pin to Radar'}</span>
          </button>
        </div>
      </div>
    </article>
  );
};
