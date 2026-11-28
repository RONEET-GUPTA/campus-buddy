import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type {UserRole} from './auth';
import type {MatchDecision} from './matching';

export type EventCategory = 'state' | 'holiday' | 'classes' | 'club';

export interface StoredUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  passwordHash: string;
  createdAt: number;
}

export interface StoredBranding {
  name: string;
  tagline: string;
}

export interface StoredCourse {
  id: string;
  userId: string;
  code: string;
  title: string;
  instructor?: string;
  schedule?: string;
  room?: string;
  attendedClasses: number;
  totalClasses: number;
  createdAt: number;
}

export interface StoredTask {
  id: string;
  userId: string;
  courseCode: string;
  title: string;
  dueDate?: string;
  completed: boolean;
  createdAt: number;
}

export interface StoredEvent {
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
  createdAt: number;
}

export interface StoredEventPin {
  bookmarked: boolean;
  onRadar: boolean;
}

export interface StoredLostFoundItem {
  id: string;
  postedBy: string;
  postedByName: string;
  itemType: 'lost' | 'found';
  category: string;
  title: string;
  publicSummary: string;
  hiddenTraits: string;
  location: string;
  date: string;
  status: 'open' | 'pending_review' | 'resolved';
  createdAt: number;
}

export interface StoredClaim {
  id: string;
  itemId: string;
  claimantId: string;
  claimantName: string;
  claimantEmail: string;
  claimDescription: string;
  score: number;
  decision: MatchDecision;
  reason: string;
  staffStatus: 'pending' | 'approved' | 'rejected';
  reviewedBy?: string;
  createdAt: number;
}

export interface DataStore {
  getBranding(): Promise<StoredBranding>;
  updateBranding(next: StoredBranding): Promise<StoredBranding>;

  findUserByEmail(email: string): Promise<StoredUser | null>;
  countStaffUsers(): Promise<number>;
  createUser(user: Omit<StoredUser, 'id' | 'createdAt'>): Promise<StoredUser>;

  listCourses(userId: string): Promise<StoredCourse[]>;
  createCourse(course: Omit<StoredCourse, 'id' | 'createdAt'>): Promise<StoredCourse>;
  updateCourseAttendance(
    userId: string,
    courseId: string,
    attendedClasses: number,
    totalClasses: number,
  ): Promise<StoredCourse | null>;
  deleteCourse(userId: string, courseId: string): Promise<boolean>;

  listTasks(userId: string): Promise<StoredTask[]>;
  createTask(task: Omit<StoredTask, 'id' | 'createdAt'>): Promise<StoredTask>;
  toggleTask(userId: string, taskId: string): Promise<StoredTask | null>;
  deleteTask(userId: string, taskId: string): Promise<boolean>;

  listEvents(userId: string): Promise<Array<StoredEvent & StoredEventPin>>;
  createEvent(event: Omit<StoredEvent, 'id' | 'createdAt'>, pinOnRadar?: boolean): Promise<StoredEvent & StoredEventPin>;
  updateEvent(
    userId: string,
    role: UserRole,
    eventId: string,
    patch: Partial<Omit<StoredEvent, 'id' | 'createdBy' | 'createdAt'>> & Partial<StoredEventPin>,
  ): Promise<(StoredEvent & StoredEventPin) | null>;
  deleteEvent(userId: string, role: UserRole, eventId: string): Promise<boolean>;

  listLostFoundItems(): Promise<StoredLostFoundItem[]>;
  getLostFoundItem(id: string): Promise<StoredLostFoundItem | null>;
  createLostFoundItem(
    item: Omit<StoredLostFoundItem, 'id' | 'status' | 'createdAt'>,
  ): Promise<StoredLostFoundItem>;
  updateLostFoundStatus(
    id: string,
    status: StoredLostFoundItem['status'],
  ): Promise<StoredLostFoundItem | null>;
  deleteLostFoundItem(userId: string, role: UserRole, id: string): Promise<boolean>;

  listClaimsForItem(itemId: string): Promise<StoredClaim[]>;
  listAllClaims(): Promise<StoredClaim[]>;
  listClaimsByUser(userId: string): Promise<StoredClaim[]>;
  createClaim(claim: Omit<StoredClaim, 'id' | 'createdAt'>): Promise<StoredClaim>;
  reviewClaim(
    claimId: string,
    staffStatus: 'approved' | 'rejected',
    reviewerId: string,
  ): Promise<StoredClaim | null>;
}

interface Snapshot {
  branding: StoredBranding;
  users: StoredUser[];
  courses: StoredCourse[];
  tasks: StoredTask[];
  events: StoredEvent[];
  pins: Record<string, Record<string, StoredEventPin>>;
  lostFoundItems: StoredLostFoundItem[];
  claims: StoredClaim[];
}

export class InMemoryStore implements DataStore {
  private state: Snapshot;
  private persistPath?: string;

  constructor(persistPath?: string) {
    this.persistPath = persistPath;
    this.state = {
      branding: {
        name: 'Campus Buddy',
        tagline: 'Lets do it',
      },
      users: [],
      courses: [],
      tasks: [],
      events: [],
      pins: {},
      lostFoundItems: [],
      claims: [],
    };

    if (this.persistPath && fs.existsSync(this.persistPath)) {
      try {
        const raw = fs.readFileSync(this.persistPath, 'utf8');
        const loaded = JSON.parse(raw) as Partial<Snapshot>;
        this.state = {...this.state, ...loaded};
      } catch {
        // Ignore corrupted snapshot and start clean
      }
    }
  }

  private save(): void {
    if (!this.persistPath) return;
    const dir = path.dirname(this.persistPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, {recursive: true});
    }
    fs.writeFileSync(this.persistPath, JSON.stringify(this.state, null, 2), 'utf8');
  }

  async getBranding(): Promise<StoredBranding> {
    return this.state.branding;
  }

  async updateBranding(next: StoredBranding): Promise<StoredBranding> {
    this.state.branding = next;
    this.save();
    return this.state.branding;
  }

  async findUserByEmail(email: string): Promise<StoredUser | null> {
    const lower = email.trim().toLowerCase();
    return this.state.users.find((u) => u.email.toLowerCase() === lower) ?? null;
  }

  async countStaffUsers(): Promise<number> {
    return this.state.users.filter((u) => u.role === 'staff').length;
  }

  async createUser(user: Omit<StoredUser, 'id' | 'createdAt'>): Promise<StoredUser> {
    const created: StoredUser = {
      ...user,
      id: crypto.randomUUID(),
      createdAt: Date.now(),
    };
    this.state.users.push(created);
    this.save();
    return created;
  }

  async listCourses(userId: string): Promise<StoredCourse[]> {
    return this.state.courses.filter((c) => c.userId === userId);
  }

  async createCourse(course: Omit<StoredCourse, 'id' | 'createdAt'>): Promise<StoredCourse> {
    const created: StoredCourse = {
      ...course,
      id: crypto.randomUUID(),
      createdAt: Date.now(),
    };
    this.state.courses.push(created);
    this.save();
    return created;
  }

  async updateCourseAttendance(
    userId: string,
    courseId: string,
    attendedClasses: number,
    totalClasses: number,
  ): Promise<StoredCourse | null> {
    const target = this.state.courses.find((c) => c.id === courseId && c.userId === userId);
    if (!target) return null;
    target.attendedClasses = Math.max(0, Math.floor(attendedClasses));
    target.totalClasses = Math.max(target.attendedClasses, Math.floor(totalClasses));
    this.save();
    return target;
  }

  async deleteCourse(userId: string, courseId: string): Promise<boolean> {
    const prev = this.state.courses.length;
    this.state.courses = this.state.courses.filter(
      (c) => !(c.id === courseId && c.userId === userId),
    );
    const changed = this.state.courses.length !== prev;
    if (changed) this.save();
    return changed;
  }

  async listTasks(userId: string): Promise<StoredTask[]> {
    return this.state.tasks.filter((t) => t.userId === userId);
  }

  async createTask(task: Omit<StoredTask, 'id' | 'createdAt'>): Promise<StoredTask> {
    const created: StoredTask = {
      ...task,
      id: crypto.randomUUID(),
      createdAt: Date.now(),
    };
    this.state.tasks.unshift(created);
    this.save();
    return created;
  }

  async toggleTask(userId: string, taskId: string): Promise<StoredTask | null> {
    const target = this.state.tasks.find((t) => t.id === taskId && t.userId === userId);
    if (!target) return null;
    target.completed = !target.completed;
    this.save();
    return target;
  }

  async deleteTask(userId: string, taskId: string): Promise<boolean> {
    const prev = this.state.tasks.length;
    this.state.tasks = this.state.tasks.filter((t) => !(t.id === taskId && t.userId === userId));
    const changed = this.state.tasks.length !== prev;
    if (changed) this.save();
    return changed;
  }

  async listEvents(userId: string): Promise<Array<StoredEvent & StoredEventPin>> {
    const userPins = this.state.pins[userId] ?? {};
    return this.state.events.map((ev) => ({
      ...ev,
      bookmarked: userPins[ev.id]?.bookmarked ?? false,
      onRadar: userPins[ev.id]?.onRadar ?? false,
    }));
  }

  async createEvent(
    event: Omit<StoredEvent, 'id' | 'createdAt'>,
    pinOnRadar = false,
  ): Promise<StoredEvent & StoredEventPin> {
    const created: StoredEvent = {
      ...event,
      id: crypto.randomUUID(),
      createdAt: Date.now(),
    };
    this.state.events.unshift(created);
    if (!this.state.pins[event.createdBy]) {
      this.state.pins[event.createdBy] = {};
    }
    this.state.pins[event.createdBy][created.id] = {
      bookmarked: false,
      onRadar: pinOnRadar,
    };
    this.save();
    return {...created, bookmarked: false, onRadar: pinOnRadar};
  }

  async updateEvent(
    userId: string,
    role: UserRole,
    eventId: string,
    patch: Partial<Omit<StoredEvent, 'id' | 'createdBy' | 'createdAt'>> & Partial<StoredEventPin>,
  ): Promise<(StoredEvent & StoredEventPin) | null> {
    const ev = this.state.events.find((e) => e.id === eventId);
    if (!ev) return null;

    if (!this.state.pins[userId]) {
      this.state.pins[userId] = {};
    }
    const currentPin = this.state.pins[userId][eventId] ?? {bookmarked: false, onRadar: false};

    const wantsFieldEdit =
      patch.title !== undefined ||
      patch.category !== undefined ||
      patch.date !== undefined ||
      patch.time !== undefined ||
      patch.location !== undefined ||
      patch.organizer !== undefined ||
      patch.linkUrl !== undefined ||
      patch.description !== undefined;

    if (wantsFieldEdit && ev.createdBy !== userId && role !== 'staff') {
      return null;
    }

    if (patch.title !== undefined) ev.title = patch.title;
    if (patch.category !== undefined) ev.category = patch.category;
    if (patch.date !== undefined) ev.date = patch.date;
    if (patch.time !== undefined) ev.time = patch.time;
    if (patch.location !== undefined) ev.location = patch.location;
    if (patch.organizer !== undefined) ev.organizer = patch.organizer;
    if (patch.linkUrl !== undefined) ev.linkUrl = patch.linkUrl;
    if (patch.description !== undefined) ev.description = patch.description;

    const nextPin: StoredEventPin = {
      bookmarked: patch.bookmarked ?? currentPin.bookmarked,
      onRadar: patch.onRadar ?? currentPin.onRadar,
    };
    this.state.pins[userId][eventId] = nextPin;
    this.save();
    return {...ev, ...nextPin};
  }

  async deleteEvent(userId: string, role: UserRole, eventId: string): Promise<boolean> {
    const ev = this.state.events.find((e) => e.id === eventId);
    if (!ev) return false;
    if (ev.createdBy !== userId && role !== 'staff') return false;
    this.state.events = this.state.events.filter((e) => e.id !== eventId);
    this.save();
    return true;
  }

  async listLostFoundItems(): Promise<StoredLostFoundItem[]> {
    return [...this.state.lostFoundItems].sort((a, b) => b.createdAt - a.createdAt);
  }

  async getLostFoundItem(id: string): Promise<StoredLostFoundItem | null> {
    return this.state.lostFoundItems.find((i) => i.id === id) ?? null;
  }

  async createLostFoundItem(
    item: Omit<StoredLostFoundItem, 'id' | 'status' | 'createdAt'>,
  ): Promise<StoredLostFoundItem> {
    const created: StoredLostFoundItem = {
      ...item,
      id: crypto.randomUUID(),
      status: 'open',
      createdAt: Date.now(),
    };
    this.state.lostFoundItems.unshift(created);
    this.save();
    return created;
  }

  async updateLostFoundStatus(
    id: string,
    status: StoredLostFoundItem['status'],
  ): Promise<StoredLostFoundItem | null> {
    const item = this.state.lostFoundItems.find((i) => i.id === id);
    if (!item) return null;
    item.status = status;
    this.save();
    return item;
  }

  async deleteLostFoundItem(userId: string, role: UserRole, id: string): Promise<boolean> {
    const item = this.state.lostFoundItems.find((i) => i.id === id);
    if (!item) return false;
    if (item.postedBy !== userId && role !== 'staff') return false;
    this.state.lostFoundItems = this.state.lostFoundItems.filter((i) => i.id !== id);
    this.state.claims = this.state.claims.filter((c) => c.itemId !== id);
    this.save();
    return true;
  }

  async listClaimsForItem(itemId: string): Promise<StoredClaim[]> {
    return this.state.claims.filter((c) => c.itemId === itemId);
  }

  async listAllClaims(): Promise<StoredClaim[]> {
    return [...this.state.claims].sort((a, b) => b.createdAt - a.createdAt);
  }

  async listClaimsByUser(userId: string): Promise<StoredClaim[]> {
    return this.state.claims.filter((c) => c.claimantId === userId);
  }

  async createClaim(claim: Omit<StoredClaim, 'id' | 'createdAt'>): Promise<StoredClaim> {
    const created: StoredClaim = {
      ...claim,
      id: crypto.randomUUID(),
      createdAt: Date.now(),
    };
    this.state.claims.unshift(created);
    this.save();
    return created;
  }

  async reviewClaim(
    claimId: string,
    staffStatus: 'approved' | 'rejected',
    reviewerId: string,
  ): Promise<StoredClaim | null> {
    const claim = this.state.claims.find((c) => c.id === claimId);
    if (!claim) return null;
    claim.staffStatus = staffStatus;
    claim.reviewedBy = reviewerId;

    if (staffStatus === 'approved') {
      const item = this.state.lostFoundItems.find((i) => i.id === claim.itemId);
      if (item) item.status = 'resolved';
    }
    this.save();
    return claim;
  }
}
