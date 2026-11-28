import {EventCategory, SiteBranding} from '../types';

export const DEFAULT_BRANDING: SiteBranding = {
  name: 'Campus Buddy',
  tagline: 'Lets do it',
};

export interface CategoryStyle {
  id: EventCategory;
  label: string;
  shortLabel: string;
  icon: string;
  dotClass: string;
  badgeClass: string;
  activeTabClass: string;
  inactiveTabClass: string;
  accentBarClass: string;
}

export const CATEGORY_CONFIG: Record<EventCategory, CategoryStyle> = {
  state: {
    id: 'state',
    label: 'State Level Events',
    shortLabel: 'State Event',
    icon: 'emoji_events',
    dotClass: 'bg-blue-600',
    badgeClass: 'bg-blue-100 text-blue-800 border border-blue-300',
    activeTabClass: 'bg-blue-700 text-white shadow-sm',
    inactiveTabClass: 'text-blue-900/80 hover:bg-blue-50 border border-transparent hover:border-blue-200',
    accentBarClass: 'bg-blue-600',
  },
  holiday: {
    id: 'holiday',
    label: 'Official Holidays',
    shortLabel: 'Official Holiday',
    icon: 'event_busy',
    dotClass: 'bg-amber-600',
    badgeClass: 'bg-amber-100 text-amber-900 border border-amber-300',
    activeTabClass: 'bg-amber-600 text-white shadow-sm',
    inactiveTabClass: 'text-amber-900/80 hover:bg-amber-50 border border-transparent hover:border-amber-200',
    accentBarClass: 'bg-amber-500',
  },
  classes: {
    id: 'classes',
    label: 'Extra Classes & Workshops',
    shortLabel: 'Class / Workshop',
    icon: 'school',
    dotClass: 'bg-emerald-600',
    badgeClass: 'bg-emerald-100 text-emerald-900 border border-emerald-300',
    activeTabClass: 'bg-emerald-700 text-white shadow-sm',
    inactiveTabClass: 'text-emerald-900/80 hover:bg-emerald-50 border border-transparent hover:border-emerald-200',
    accentBarClass: 'bg-emerald-600',
  },
  club: {
    id: 'club',
    label: 'Club Events',
    shortLabel: 'Club Event',
    icon: 'groups',
    dotClass: 'bg-violet-600',
    badgeClass: 'bg-violet-100 text-violet-900 border border-violet-300',
    activeTabClass: 'bg-violet-700 text-white shadow-sm',
    inactiveTabClass: 'text-violet-900/80 hover:bg-violet-50 border border-transparent hover:border-violet-200',
    accentBarClass: 'bg-violet-600',
  },
};

export const CATEGORY_LIST: CategoryStyle[] = [
  CATEGORY_CONFIG.state,
  CATEGORY_CONFIG.holiday,
  CATEGORY_CONFIG.classes,
  CATEGORY_CONFIG.club,
];
