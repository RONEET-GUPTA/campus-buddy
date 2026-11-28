import React, {useEffect, useRef, useState} from 'react';
import {AttendanceSummary, AuthUser, NavTab, SiteBranding} from '../types';

interface HeaderProps {
  branding: SiteBranding;
  user: AuthUser;
  attendance: AttendanceSummary;
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onOpenBrandEditor: () => void;
  onLogout: () => void;
}

const NAV_ITEMS: Array<{id: NavTab; label: string}> = [
  {id: 'overview', label: 'Overview'},
  {id: 'classwork', label: 'ClassWork'},
  {id: 'evecall', label: 'EveCall'},
  {id: 'got-it', label: 'Got It'},
];

export const Header: React.FC<HeaderProps> = ({
  branding,
  user,
  attendance,
  activeTab,
  onSelectTab,
  onOpenBrandEditor,
  onLogout,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const ringColor =
    attendance.status === 'below_threshold'
      ? 'text-error'
      : attendance.status === 'on_track'
        ? 'text-secondary'
        : 'text-outline';

  const initials = user.fullName
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="fixed top-0 w-full z-40 bg-surface-container-lowest/85 backdrop-blur-xl border-b border-white/80 shadow-[0_1px_12px_rgba(30,64,175,0.05)]">
      <div className="max-w-[1280px] mx-auto h-20 px-margin-mobile lg:px-margin flex items-center justify-between gap-4">
        {/* Zone 1: Editable Website Name & Tagline */}
        <button
          type="button"
          onClick={onOpenBrandEditor}
          title="Customize website name and tagline"
          className="flex items-center gap-2.5 shrink-0 text-left group cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 rounded-lg py-1 min-w-0"
        >
          <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-primary to-primary-container text-on-primary flex items-center justify-center shadow-sm shrink-0 font-extrabold text-label-lg tracking-tight">
            CB
          </div>
          <div className="flex flex-col min-w-0">
            <span className="text-title-md sm:text-headline-sm text-primary font-bold leading-none tracking-tight truncate max-w-[160px] sm:max-w-[220px]">
              {branding.name}
            </span>
            <span className="text-label-sm text-on-surface-variant font-medium tracking-wide mt-1 truncate max-w-[160px] sm:max-w-[220px]">
              {branding.tagline}
            </span>
          </div>
        </button>

        {/* Zone 2: Clean 4-Tab Navigation */}
        <nav
          aria-label="Primary Navigation"
          className="hidden md:flex items-center gap-1 p-1 rounded-full bg-surface-container-low/80"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onSelectTab(item.id)}
                className={`px-4 py-2 rounded-full text-label-lg whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                  isActive
                    ? 'bg-primary-container text-on-primary font-bold shadow-[0_4px_12px_rgba(30,64,175,0.18)]'
                    : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container font-semibold'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Attendance Ring + User Account */}
        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0" ref={menuRef}>
          <button
            type="button"
            onClick={() => onSelectTab('classwork')}
            title={attendance.summaryText}
            className="flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded-full bg-surface-container-lowest/90 shadow-xs hover:shadow-sm transition-all cursor-pointer"
          >
            <div className="relative w-6 h-6 flex items-center justify-center shrink-0">
              <svg className="w-full h-full -rotate-90 transform" viewBox="0 0 36 36">
                <path
                  className="text-surface-container-high"
                  d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3.5"
                />
                <path
                  className={ringColor}
                  d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  fill="none"
                  stroke="currentColor"
                  strokeDasharray={`${attendance.percentage}, 100`}
                  strokeLinecap="round"
                  strokeWidth="3.5"
                />
              </svg>
              <span className={`absolute text-[8px] font-bold tabular-nums ${ringColor}`}>
                {attendance.percentage}%
              </span>
            </div>
            <span className="hidden lg:inline text-label-md font-semibold text-on-surface tabular-nums whitespace-nowrap">
              {attendance.total > 0 ? `${attendance.attended}/${attendance.total}` : 'Attendance'}
            </span>
          </button>

          <div className="relative">
            <button
              type="button"
              aria-label="Account menu"
              onClick={() => setMenuOpen((p) => !p)}
              className="w-9 h-9 rounded-full bg-primary text-on-primary text-label-md font-bold flex items-center justify-center shadow-sm hover:bg-primary-container transition-colors cursor-pointer"
            >
              {initials || 'U'}
            </button>

            {menuOpen && (
              <div className="absolute right-0 mt-2 w-64 rounded-xl mirror-card p-4 shadow-xl z-50">
                <p className="text-title-md font-bold text-on-surface truncate">{user.fullName}</p>
                <p className="text-label-sm text-on-surface-variant truncate">{user.email}</p>
                <div className="mt-2 inline-block px-2.5 py-0.5 rounded-full bg-primary-fixed text-on-primary-fixed text-label-sm font-bold capitalize">
                  {user.role}
                </div>
                <div className="mt-3 pt-3 border-t border-outline-variant/40 flex flex-col gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenBrandEditor();
                    }}
                    className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-surface-container text-label-md text-on-surface font-semibold cursor-pointer"
                  >
                    Edit Site Name &amp; Tagline
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onLogout();
                    }}
                    className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-error-container/60 text-label-md text-error font-semibold cursor-pointer"
                  >
                    Sign Out
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Navigation */}
      <div className="md:hidden px-margin-mobile pb-2.5 flex items-center gap-2 overflow-x-auto scrollbar-none">
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`px-3.5 py-1.5 rounded-full text-label-md whitespace-nowrap shrink-0 transition-all ${
                isActive
                  ? 'bg-primary-container text-on-primary font-bold shadow-sm'
                  : 'bg-surface-container-low text-on-surface-variant font-semibold'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>
    </header>
  );
};
