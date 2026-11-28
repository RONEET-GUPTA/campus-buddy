export type NavTab = 'overview' | 'classwork' | 'evecall' | 'got-it';

export type UserRole = 'student' | 'staff';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
}

export interface SiteBranding {
  name: string;
  tagline: string;
}

export interface AttendanceSummary {
  attended: number;
  total: number;
  percentage: number;
  status: 'empty' | 'on_track' | 'below_threshold';
  classesNeededFor75: number;
  safeToSkip: number;
  summaryText: string;
}

export interface CourseRecord {
  id: string;
  code: string;
  title: string;
  instructor?: string;
  schedule?: string;
  attendedClasses: number;
  totalClasses: number;
  summary: AttendanceSummary;
}

export interface TaskRecord {
  id: string;
  courseCode: string;
  title: string;
  dueDate?: string;
  completed: boolean;
}

export type EventCategory = 'state' | 'holiday' | 'classes' | 'club';
export type AlertFilter = 'all' | EventCategory;
export type SortOption = 'date' | 'newest' | 'title';

export interface CampusEvent {
  id: string;
  createdBy: string;
  title: string;
  category: EventCategory;
  date: string;
  time?: string;
  location?: string;
  organizer?: string;
  linkUrl?: string;
  description: string;
  bookmarked: boolean;
  onRadar: boolean;
  createdAt: number;
}

export interface LostFoundItem {
  id: string;
  postedBy: string;
  postedByName: string;
  itemType: 'lost' | 'found';
  category: string;
  title: string;
  publicSummary: string;
  hiddenTraits?: string;
  location: string;
  date: string;
  status: 'open' | 'pending_review' | 'resolved';
  createdAt: number;
}

export interface LostFoundClaim {
  id: string;
  itemId: string;
  itemTitle?: string;
  itemHiddenTraits?: string;
  claimantId: string;
  claimantName: string;
  claimantEmail: string;
  claimDescription: string;
  score: number;
  decision: 'matched' | 'needs_review' | 'rejected';
  reason: string;
  staffStatus: 'pending' | 'approved' | 'rejected';
  createdAt: number;
}

export interface OverviewData {
  attendance: AttendanceSummary;
  coursesCount: number;
  openTasksCount: number;
  totalTasksCount: number;
  eventsCount: number;
  radarEvents: CampusEvent[];
  openLostFoundCount: number;
  recentEvents: CampusEvent[];
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  isError?: boolean;
}
