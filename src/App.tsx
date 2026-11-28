import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {AlertCard} from './components/AlertCard';
import {AuthGate} from './components/AuthGate';
import {BuddyDrawer} from './components/BuddyDrawer';
import {ClassWorkView, OverviewView} from './components/CompanionViews';
import {GotItScreen} from './components/GotItScreen';
import {Header} from './components/Header';
import {BrandEditorModal, EventFormModal} from './components/Modals';
import {SidebarRail} from './components/SidebarRail';
import {CATEGORY_LIST, DEFAULT_BRANDING} from './data/categories';
import {ApiError, apiRequest, setMemoryAuthToken} from './lib/api';
import {
  AlertFilter,
  AttendanceSummary,
  AuthUser,
  CampusEvent,
  CourseRecord,
  NavTab,
  OverviewData,
  SiteBranding,
  SortOption,
  TaskRecord,
} from './types';

const EMPTY_ATTENDANCE: AttendanceSummary = {
  attended: 0,
  total: 0,
  percentage: 0,
  status: 'empty',
  classesNeededFor75: 0,
  safeToSkip: 0,
  summaryText: 'No classes logged yet.',
};

export default function App() {
  const [authChecked, setAuthChecked] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [branding, setBranding] = useState<SiteBranding>(DEFAULT_BRANDING);

  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [activeFilter, setActiveFilter] = useState<AlertFilter>('all');
  const [sortOrder, setSortOrder] = useState<SortOption>('date');
  const [searchQuery, setSearchQuery] = useState('');

  // Server-backed domain state
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [courses, setCourses] = useState<CourseRecord[]>([]);
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [events, setEvents] = useState<CampusEvent[]>([]);

  // Modals & UI feedback
  const [showBrandModal, setShowBrandModal] = useState(false);
  const [showEventModal, setShowEventModal] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CampusEvent | null>(null);
  const [isExportingIcal, setIsExportingIcal] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(null), 3200);
    return () => clearTimeout(t);
  }, [toastMessage]);

  // Initial auth & branding check
  useEffect(() => {
    apiRequest<{branding: SiteBranding}>('/api/branding')
      .then((res) => setBranding(res.branding))
      .catch(() => {});

    apiRequest<{user: AuthUser}>('/api/auth/me')
      .then((res) => setUser(res.user))
      .catch(() => setUser(null))
      .finally(() => setAuthChecked(true));
  }, []);

  const refreshWorkspace = useCallback(async () => {
    if (!user) return;
    try {
      const [ov, cw, ev] = await Promise.all([
        apiRequest<OverviewData>('/api/overview'),
        apiRequest<{courses: CourseRecord[]; tasks: TaskRecord[]}>('/api/classwork'),
        apiRequest<{events: CampusEvent[]}>('/api/evecall'),
      ]);
      setOverview(ov);
      setCourses(cw.courses);
      setTasks(cw.tasks);
      setEvents(ev.events);
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status === 401) {
        setUser(null);
      }
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      refreshWorkspace();
    }
  }, [user, refreshWorkspace]);

  const handleLogout = async () => {
    await apiRequest('/api/auth/logout', {method: 'POST'}).catch(() => {});
    setMemoryAuthToken(null);
    setUser(null);
    setOverview(null);
    setCourses([]);
    setTasks([]);
    setEvents([]);
  };

  const handleSaveBranding = async (next: SiteBranding) => {
    try {
      const res = await apiRequest<{branding: SiteBranding}>('/api/branding', {
        method: 'PUT',
        body: JSON.stringify(next),
      });
      setBranding(res.branding);
      showToast('Site name and tagline updated.');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Unable to update branding.');
    }
  };

  const handleSaveEvent = async (data: {
    title: string;
    category: CampusEvent['category'];
    date: string;
    time?: string;
    location?: string;
    organizer?: string;
    linkUrl?: string;
    description: string;
    onRadar: boolean;
  }) => {
    try {
      if (editingEvent) {
        await apiRequest(`/api/evecall/${editingEvent.id}`, {
          method: 'PATCH',
          body: JSON.stringify(data),
        });
        setEditingEvent(null);
        showToast('Event updated.');
      } else {
        await apiRequest('/api/evecall', {
          method: 'POST',
          body: JSON.stringify(data),
        });
        showToast('Event published to EveCall.');
      }
      refreshWorkspace();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Could not save event.');
    }
  };

  const handleExportIcal = async () => {
    if (radarEvents.length === 0) return;
    setIsExportingIcal(true);
    try {
      const payload = radarEvents.map((ev) => ({
        id: ev.id,
        title: ev.title,
        description: ev.description,
        location: ev.location || 'Campus',
        startIso: `${ev.date}T09:00:00Z`,
        endIso: `${ev.date}T11:00:00Z`,
      }));
      const blob = await apiRequest<Blob>('/api/ical', {
        method: 'POST',
        body: JSON.stringify({events: payload}),
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'evecall-events.ics';
      a.click();
      URL.revokeObjectURL(url);
      showToast('Exported radar events to evecall-events.ics.');
    } catch {
      showToast('Could not export calendar file.');
    } finally {
      setIsExportingIcal(false);
    }
  };

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = events.filter((ev) => {
      if (activeFilter !== 'all' && ev.category !== activeFilter) return false;
      if (q) {
        const hay =
          `${ev.title} ${ev.description} ${ev.location ?? ''} ${ev.organizer ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortOrder === 'newest') return b.createdAt - a.createdAt;
      if (sortOrder === 'title') return a.title.localeCompare(b.title);
      return a.date.localeCompare(b.date);
    });
  }, [events, activeFilter, searchQuery, sortOrder]);

  const radarEvents = useMemo(
    () => events.filter((e) => e.onRadar).sort((a, b) => a.date.localeCompare(b.date)),
    [events],
  );

  const categoryCounts = useMemo(
    () => ({
      all: events.length,
      state: events.filter((e) => e.category === 'state').length,
      holiday: events.filter((e) => e.category === 'holiday').length,
      classes: events.filter((e) => e.category === 'classes').length,
      club: events.filter((e) => e.category === 'club').length,
    }),
    [events],
  );

  return (
    <div className="min-h-screen relative overflow-x-hidden flex flex-col">
      {/* Subtle Ambient Background */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
        <div
          className="absolute -top-24 -right-24 w-[820px] h-[820px] rounded-full blur-[120px]"
          style={{
            background:
              'radial-gradient(circle, rgba(251, 191, 36, 0.32) 0%, rgba(245, 158, 11, 0.14) 50%, transparent 75%)',
          }}
        />
        <div
          className="absolute -bottom-24 -left-24 w-[820px] h-[820px] rounded-full blur-[120px]"
          style={{
            background:
              'radial-gradient(circle, rgba(37, 99, 235, 0.24) 0%, rgba(30, 64, 175, 0.12) 55%, transparent 75%)',
          }}
        />
        <div
          className="absolute bottom-0 left-0 right-0 h-[280px] blur-[100px]"
          style={{
            background:
              'linear-gradient(to top, rgba(16, 185, 129, 0.22) 0%, rgba(16, 185, 129, 0.08) 50%, transparent 100%)',
          }}
        />
      </div>

      {!authChecked ? (
        <div className="min-h-screen flex items-center justify-center relative z-10 text-body-md text-on-surface-variant">
          Loading workspace...
        </div>
      ) : !user ? (
        <AuthGate branding={branding} onAuthenticated={(u) => setUser(u)} />
      ) : (
        <>
          <Header
            branding={branding}
            user={user}
            attendance={overview?.attendance ?? EMPTY_ATTENDANCE}
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            onOpenBrandEditor={() => setShowBrandModal(true)}
            onLogout={handleLogout}
          />

          <main className="relative z-10 w-full max-w-[1280px] mx-auto flex-1 pt-28 md:pt-24 px-margin-mobile lg:px-margin pb-space-xl">
            {activeTab === 'overview' && (
              <OverviewView
                overview={overview}
                onNavigate={setActiveTab}
                onOpenAddEvent={() => {
                  setEditingEvent(null);
                  setShowEventModal(true);
                }}
              />
            )}

            {activeTab === 'classwork' && (
              <ClassWorkView
                courses={courses}
                tasks={tasks}
                onAddCourse={async (course) => {
                  await apiRequest('/api/classwork/courses', {
                    method: 'POST',
                    body: JSON.stringify(course),
                  });
                  showToast(`Added ${course.code}.`);
                  refreshWorkspace();
                }}
                onUpdateAttendance={async (courseId, attendedClasses, totalClasses) => {
                  await apiRequest(`/api/classwork/courses/${courseId}/attendance`, {
                    method: 'POST',
                    body: JSON.stringify({attendedClasses, totalClasses}),
                  });
                  refreshWorkspace();
                }}
                onDeleteCourse={async (id) => {
                  await apiRequest(`/api/classwork/courses/${id}`, {method: 'DELETE'});
                  refreshWorkspace();
                }}
                onAddTask={async (task) => {
                  await apiRequest('/api/classwork/tasks', {
                    method: 'POST',
                    body: JSON.stringify(task),
                  });
                  showToast('Task added.');
                  refreshWorkspace();
                }}
                onToggleTask={async (id) => {
                  await apiRequest(`/api/classwork/tasks/${id}`, {method: 'PATCH'});
                  refreshWorkspace();
                }}
                onDeleteTask={async (id) => {
                  await apiRequest(`/api/classwork/tasks/${id}`, {method: 'DELETE'});
                  refreshWorkspace();
                }}
              />
            )}

            {activeTab === 'evecall' && (
              <div className="flex flex-col gap-space-lg">
                <section className="pt-space-sm flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div>
                    <h1 className="text-display text-on-surface tracking-tight font-extrabold flex items-center gap-3">
                      <span>EveCall</span>
                      <span className="material-symbols-outlined material-symbols-filled text-secondary text-[2.5rem] select-none">
                        campaign
                      </span>
                    </h1>
                    <p className="text-body-lg text-on-surface-variant mt-1 max-w-2xl">
                      Official event radar, campus alerts, holidays, and club updates.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingEvent(null);
                      setShowEventModal(true);
                    }}
                    className="self-start sm:self-auto px-4 py-2.5 rounded-lg bg-primary text-on-primary hover:bg-primary-container text-label-lg font-semibold shadow-sm flex items-center gap-1.5 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-title-md">add</span>
                    <span>Add Event</span>
                  </button>
                </section>

                {/* Visible Color-Coded Category Filter Bar */}
                <section className="rounded-xl mirror-card p-3 flex flex-col gap-3">
                  <div className="flex items-center gap-2 overflow-x-auto scrollbar-none pb-0.5">
                    <button
                      type="button"
                      onClick={() => setActiveFilter('all')}
                      className={`px-3.5 py-2 rounded-lg text-label-md font-bold whitespace-nowrap transition-all cursor-pointer ${
                        activeFilter === 'all'
                          ? 'bg-primary-container text-on-primary shadow-sm'
                          : 'text-on-surface-variant hover:bg-surface-container'
                      }`}
                    >
                      All Alerts{' '}
                      <span className="ml-1 opacity-80 tabular-nums">({categoryCounts.all})</span>
                    </button>

                    {CATEGORY_LIST.map((cat) => {
                      const isActive = activeFilter === cat.id;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setActiveFilter(cat.id)}
                          className={`px-3.5 py-2 rounded-lg text-label-md font-bold whitespace-nowrap transition-all flex items-center gap-2 cursor-pointer ${
                            isActive ? cat.activeTabClass : cat.inactiveTabClass
                          }`}
                        >
                          <span
                            className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                              isActive ? 'bg-white' : cat.dotClass
                            }`}
                          />
                          <span>{cat.label}</span>
                          <span className="opacity-75 text-label-sm tabular-nums">
                            ({categoryCounts[cat.id]})
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 pt-2 border-t border-outline-variant/30">
                    <div className="relative flex-1 max-w-md">
                      <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-outline text-body-lg pointer-events-none">
                        search
                      </span>
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search events by title, location, or organizer..."
                        className="w-full h-9 pl-9 pr-3 rounded-lg bg-surface-container-low/80 text-body-sm text-on-surface placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-primary/20"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="material-symbols-outlined text-outline text-body-lg">
                        sort
                      </span>
                      <select
                        aria-label="Sort events"
                        value={sortOrder}
                        onChange={(e) => setSortOrder(e.target.value as SortOption)}
                        className="h-9 px-2.5 rounded-lg bg-surface-container-low/80 text-label-md text-on-surface font-semibold focus:outline-none cursor-pointer"
                      >
                        <option value="date">By Event Date</option>
                        <option value="newest">Recently Added</option>
                        <option value="title">Alphabetical (A–Z)</option>
                      </select>
                    </div>
                  </div>
                </section>

                <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter items-start">
                  <div className="lg:col-span-8 flex flex-col gap-space-md">
                    {filteredEvents.length === 0 ? (
                      <div className="rounded-xl mirror-card p-10 text-center flex flex-col items-center">
                        <h2 className="text-headline-sm font-bold text-on-surface">
                          {events.length === 0
                            ? 'No events or alerts published yet'
                            : 'No events match this filter'}
                        </h2>
                        <p className="text-body-sm text-on-surface-variant mt-1 max-w-md">
                          {events.length === 0
                            ? 'Add your real campus events, official holidays, extra classes, or club announcements.'
                            : 'Try switching category filters or clearing your search query.'}
                        </p>
                      </div>
                    ) : (
                      filteredEvents.map((ev) => (
                        <AlertCard
                          key={ev.id}
                          event={ev}
                          onToggleBookmark={async (id) => {
                            await apiRequest(`/api/evecall/${id}`, {
                              method: 'PATCH',
                              body: JSON.stringify({bookmarked: !ev.bookmarked}),
                            });
                            refreshWorkspace();
                          }}
                          onToggleRadar={async (id) => {
                            await apiRequest(`/api/evecall/${id}`, {
                              method: 'PATCH',
                              body: JSON.stringify({onRadar: !ev.onRadar}),
                            });
                            refreshWorkspace();
                          }}
                          onEdit={(item) => {
                            setEditingEvent(item);
                            setShowEventModal(true);
                          }}
                          onDelete={async (id) => {
                            try {
                              await apiRequest(`/api/evecall/${id}`, {method: 'DELETE'});
                              showToast('Event deleted.');
                              refreshWorkspace();
                            } catch (err: unknown) {
                              showToast(
                                err instanceof Error ? err.message : 'Unable to delete event.',
                              );
                            }
                          }}
                        />
                      ))
                    )}
                  </div>

                  <SidebarRail
                    radarEvents={radarEvents}
                    onUnpinRadar={async (id) => {
                      await apiRequest(`/api/evecall/${id}`, {
                        method: 'PATCH',
                        body: JSON.stringify({onRadar: false}),
                      });
                      refreshWorkspace();
                    }}
                    onExportIcal={handleExportIcal}
                    isExportingIcal={isExportingIcal}
                  />
                </section>
              </div>
            )}

            {activeTab === 'got-it' && <GotItScreen user={user} onToast={showToast} />}
          </main>

          <footer className="relative z-10 w-full mt-space-lg bg-surface-container-lowest/70 backdrop-blur-md py-5 border-t border-white/70">
            <div className="max-w-[1280px] mx-auto px-margin-mobile lg:px-margin flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
              <div className="flex items-center gap-2 text-body-sm text-on-surface-variant">
                <span className="font-bold text-primary">{branding.name}</span>
                <span>·</span>
                <span>{branding.tagline}</span>
              </div>
              <button
                type="button"
                onClick={() => setShowBrandModal(true)}
                className="text-label-md text-primary font-semibold hover:underline cursor-pointer"
              >
                Customize Name &amp; Tagline
              </button>
            </div>
          </footer>

          <BuddyDrawer />
        </>
      )}

      {toastMessage && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-inverse-surface text-inverse-on-surface text-label-md shadow-xl flex items-center gap-2">
          <span className="material-symbols-outlined text-secondary-fixed text-body-lg">
            check_circle
          </span>
          <span>{toastMessage}</span>
        </div>
      )}

      {showBrandModal && (
        <BrandEditorModal
          branding={branding}
          onSave={handleSaveBranding}
          onClose={() => setShowBrandModal(false)}
        />
      )}

      {showEventModal && (
        <EventFormModal
          initialEvent={editingEvent}
          onSave={handleSaveEvent}
          onClose={() => {
            setShowEventModal(false);
            setEditingEvent(null);
          }}
        />
      )}
    </div>
  );
}
