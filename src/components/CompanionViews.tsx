import React, {useState} from 'react';
import {CATEGORY_CONFIG} from '../data/categories';
import {CourseRecord, NavTab, OverviewData, TaskRecord} from '../types';

/* 1. Overview View with Live Attendance 75% Calculator */
export const OverviewView: React.FC<{
  overview: OverviewData | null;
  onNavigate: (tab: NavTab) => void;
  onOpenAddEvent: () => void;
}> = ({overview, onNavigate, onOpenAddEvent}) => {
  const attendance = overview?.attendance;

  return (
    <div className="flex flex-col gap-space-lg">
      <section className="pt-space-sm flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-display text-on-surface tracking-tight font-extrabold">Overview</h1>
          <p className="text-body-lg text-on-surface-variant mt-1">
            Live summary of your attendance progress, coursework, EveCall events, and Got It items.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenAddEvent}
          className="px-4 py-2.5 rounded-lg bg-primary text-on-primary hover:bg-primary-container text-label-lg font-semibold shadow-sm flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
        >
          <span className="material-symbols-outlined text-title-md">add</span>
          <span>Add Event</span>
        </button>
      </section>

      {/* Summary Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-gutter">
        <button
          type="button"
          onClick={() => onNavigate('classwork')}
          className="text-left rounded-xl mirror-card p-5 hover:shadow-lg transition-shadow cursor-pointer"
        >
          <span className="text-label-sm text-outline uppercase">Courses</span>
          <p className="text-headline-lg font-extrabold text-primary mt-1 tabular-nums">
            {overview?.coursesCount ?? 0}
          </p>
          <p className="text-body-sm text-on-surface-variant mt-1">Tracked subjects</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('classwork')}
          className="text-left rounded-xl mirror-card p-5 hover:shadow-lg transition-shadow cursor-pointer"
        >
          <span className="text-label-sm text-outline uppercase">Open Tasks</span>
          <p className="text-headline-lg font-extrabold text-on-surface mt-1 tabular-nums">
            {overview?.openTasksCount ?? 0}
          </p>
          <p className="text-body-sm text-on-surface-variant mt-1">
            {overview?.totalTasksCount ?? 0} total logged
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('evecall')}
          className="text-left rounded-xl mirror-card p-5 hover:shadow-lg transition-shadow cursor-pointer"
        >
          <span className="text-label-sm text-outline uppercase">EveCall Events</span>
          <p className="text-headline-lg font-extrabold text-secondary mt-1 tabular-nums">
            {overview?.eventsCount ?? 0}
          </p>
          <p className="text-body-sm text-on-surface-variant mt-1">
            {overview?.radarEvents.length ?? 0} pinned to radar
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('got-it')}
          className="text-left rounded-xl mirror-card p-5 hover:shadow-lg transition-shadow cursor-pointer"
        >
          <span className="text-label-sm text-outline uppercase">Got It Open</span>
          <p className="text-headline-lg font-extrabold text-on-surface mt-1 tabular-nums">
            {overview?.openLostFoundCount ?? 0}
          </p>
          <p className="text-body-sm text-on-surface-variant mt-1">Lost &amp; Found board</p>
        </button>
      </section>

      {/* Attendance Progress & 75% Target Card */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter">
        <div className="lg:col-span-6 rounded-xl mirror-card p-6 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-headline-sm font-bold text-on-surface">
                Attendance &amp; 75% Target
              </h2>
              <span
                className={`text-headline-sm font-extrabold tabular-nums ${
                  attendance?.status === 'below_threshold'
                    ? 'text-error'
                    : attendance?.status === 'on_track'
                      ? 'text-secondary'
                      : 'text-outline'
                }`}
              >
                {attendance ? `${attendance.percentage}%` : '0%'}
              </span>
            </div>
            <p className="text-body-sm text-on-surface-variant mt-1">
              {attendance?.summaryText ?? 'Add courses and attendance counts in ClassWork.'}
            </p>
          </div>

          <div className="space-y-2">
            <div className="w-full h-3 rounded-full bg-surface-container-high overflow-hidden relative">
              <div
                className={`h-full rounded-full transition-all ${
                  attendance?.status === 'below_threshold' ? 'bg-error' : 'bg-secondary'
                }`}
                style={{width: `${Math.min(100, attendance?.percentage ?? 0)}%`}}
              />
            </div>
            <div className="flex justify-between text-label-sm text-on-surface-variant tabular-nums">
              <span>
                Attended: {attendance?.attended ?? 0} / {attendance?.total ?? 0} classes
              </span>
              {attendance && attendance.classesNeededFor75 > 0 && (
                <span className="font-bold text-error">
                  Need {attendance.classesNeededFor75} more for 75%
                </span>
              )}
              {attendance && attendance.status === 'on_track' && (
                <span className="font-bold text-secondary">
                  Safe to skip: {attendance.safeToSkip}
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('classwork')}
            className="self-start px-4 py-2 rounded-lg bg-surface-container-high hover:bg-surface-container-highest text-primary text-label-md font-semibold cursor-pointer"
          >
            Update Course Attendance
          </button>
        </div>

        {/* Recent EveCall Preview */}
        <div className="lg:col-span-6 rounded-xl mirror-card p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-headline-sm font-bold text-on-surface">Recent EveCall Notices</h2>
            <button
              type="button"
              onClick={() => onNavigate('evecall')}
              className="text-label-md text-primary font-semibold hover:underline cursor-pointer"
            >
              View EveCall
            </button>
          </div>

          {!overview || overview.recentEvents.length === 0 ? (
            <p className="text-body-sm text-on-surface-variant">
              No events added yet. Add a real campus event to track deadlines and holidays.
            </p>
          ) : (
            <div className="space-y-2.5">
              {overview.recentEvents.map((ev) => {
                const cat = CATEGORY_CONFIG[ev.category];
                return (
                  <div key={ev.id} className="p-3 rounded-lg bg-surface-container-low/80">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-label-sm font-bold ${cat.badgeClass}`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${cat.dotClass}`} />
                      {cat.shortLabel}
                    </span>
                    <p className="text-label-lg font-bold text-on-surface mt-1">{ev.title}</p>
                    <p className="text-label-sm text-on-surface-variant">
                      {ev.date}
                      {ev.location ? ` · ${ev.location}` : ''}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};

/* 2. ClassWork View with Real Course Attendance Logging */
export const ClassWorkView: React.FC<{
  courses: CourseRecord[];
  tasks: TaskRecord[];
  onAddCourse: (course: {
    code: string;
    title: string;
    instructor?: string;
    schedule?: string;
    attendedClasses: number;
    totalClasses: number;
  }) => Promise<void>;
  onUpdateAttendance: (courseId: string, attended: number, total: number) => Promise<void>;
  onDeleteCourse: (id: string) => Promise<void>;
  onAddTask: (task: {courseCode: string; title: string; dueDate?: string}) => Promise<void>;
  onToggleTask: (id: string) => Promise<void>;
  onDeleteTask: (id: string) => Promise<void>;
}> = ({
  courses,
  tasks,
  onAddCourse,
  onUpdateAttendance,
  onDeleteCourse,
  onAddTask,
  onToggleTask,
  onDeleteTask,
}) => {
  const [showCourseForm, setShowCourseForm] = useState(false);
  const [code, setCode] = useState('');
  const [courseTitle, setCourseTitle] = useState('');
  const [schedule, setSchedule] = useState('');
  const [attendedClasses, setAttendedClasses] = useState('0');
  const [totalClasses, setTotalClasses] = useState('0');

  const [taskCourse, setTaskCourse] = useState('');
  const [taskTitle, setTaskTitle] = useState('');
  const [dueDate, setDueDate] = useState('');

  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !courseTitle.trim()) return;
    await onAddCourse({
      code: code.trim(),
      title: courseTitle.trim(),
      schedule: schedule.trim() || undefined,
      attendedClasses: Number(attendedClasses) || 0,
      totalClasses: Number(totalClasses) || 0,
    });
    setCode('');
    setCourseTitle('');
    setSchedule('');
    setAttendedClasses('0');
    setTotalClasses('0');
    setShowCourseForm(false);
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    await onAddTask({
      courseCode: taskCourse.trim() || courses[0]?.code || 'General',
      title: taskTitle.trim(),
      dueDate: dueDate || undefined,
    });
    setTaskTitle('');
    setDueDate('');
  };

  return (
    <div className="flex flex-col gap-space-lg">
      <section className="pt-space-sm flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-display text-on-surface tracking-tight font-extrabold">ClassWork</h1>
          <p className="text-body-lg text-on-surface-variant mt-1">
            Manage your real courses, log attended/missed classes, and track deliverables.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCourseForm((p) => !p)}
          className="px-4 py-2.5 rounded-lg bg-primary text-on-primary hover:bg-primary-container text-label-lg font-semibold shadow-sm flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
        >
          <span className="material-symbols-outlined text-title-md">add</span>
          <span>{showCourseForm ? 'Close Form' : 'Add Course'}</span>
        </button>
      </section>

      {showCourseForm && (
        <form
          onSubmit={handleCreateCourse}
          className="rounded-xl mirror-card p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end"
        >
          <div>
            <label className="block text-label-sm font-bold text-on-surface mb-1">Code *</label>
            <input
              type="text"
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="e.g., CS-204"
              className="w-full px-3 py-2 rounded-lg bg-surface-container-low text-body-sm"
            />
          </div>
          <div className="lg:col-span-2">
            <label className="block text-label-sm font-bold text-on-surface mb-1">
              Course Name *
            </label>
            <input
              type="text"
              required
              value={courseTitle}
              onChange={(e) => setCourseTitle(e.target.value)}
              placeholder="Subject title"
              className="w-full px-3 py-2 rounded-lg bg-surface-container-low text-body-sm"
            />
          </div>
          <div>
            <label className="block text-label-sm font-bold text-on-surface mb-1">Attended</label>
            <input
              type="number"
              min={0}
              value={attendedClasses}
              onChange={(e) => setAttendedClasses(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-surface-container-low text-body-sm"
            />
          </div>
          <div>
            <label className="block text-label-sm font-bold text-on-surface mb-1">Total</label>
            <input
              type="number"
              min={0}
              value={totalClasses}
              onChange={(e) => setTotalClasses(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-surface-container-low text-body-sm"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-primary text-on-primary text-label-md font-bold h-10 cursor-pointer"
          >
            Save Course
          </button>
        </form>
      )}

      {/* Courses List */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-gutter">
        {courses.length === 0 ? (
          <div className="md:col-span-2 rounded-xl mirror-card p-8 text-center">
            <p className="text-body-md text-on-surface-variant">
              No courses added yet. Click <strong>Add Course</strong> above to track attendance and
              75% target math.
            </p>
          </div>
        ) : (
          courses.map((c) => (
            <div key={c.id} className="rounded-xl mirror-card p-5 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-label-sm font-bold text-primary">{c.code}</span>
                  <h2 className="text-headline-sm font-bold text-on-surface mt-0.5">{c.title}</h2>
                  {c.schedule && (
                    <p className="text-body-sm text-on-surface-variant mt-0.5">{c.schedule}</p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`text-headline-sm font-extrabold tabular-nums ${
                      c.summary.status === 'below_threshold' ? 'text-error' : 'text-secondary'
                    }`}
                  >
                    {c.summary.percentage}%
                  </span>
                  <button
                    type="button"
                    aria-label="Remove course"
                    onClick={() => onDeleteCourse(c.id)}
                    className="p-1 rounded-lg text-outline hover:text-error cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-title-md">delete</span>
                  </button>
                </div>
              </div>

              <p className="text-label-sm text-on-surface-variant">{c.summary.summaryText}</p>

              <div className="pt-2 border-t border-outline-variant/25 flex items-center justify-between gap-2 flex-wrap">
                <span className="text-label-md font-semibold text-on-surface tabular-nums">
                  {c.attendedClasses} / {c.totalClasses} classes
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateAttendance(c.id, c.attendedClasses + 1, c.totalClasses + 1)
                    }
                    className="px-3 py-1 rounded-lg bg-secondary text-on-secondary text-label-sm font-semibold cursor-pointer"
                  >
                    + Attended
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateAttendance(c.id, c.attendedClasses, c.totalClasses + 1)}
                    className="px-3 py-1 rounded-lg bg-surface-container-high text-on-surface text-label-sm font-semibold cursor-pointer"
                  >
                    + Missed
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </section>

      {/* Deliverables */}
      <section className="rounded-xl mirror-card p-6">
        <h2 className="text-headline-sm font-bold text-on-surface mb-4">Deliverables</h2>
        <form onSubmit={handleCreateTask} className="flex flex-col sm:flex-row gap-2 mb-4">
          <input
            type="text"
            value={taskCourse}
            onChange={(e) => setTaskCourse(e.target.value)}
            placeholder="Course code"
            className="sm:w-36 px-3 py-2.5 rounded-lg bg-surface-container-low text-body-sm"
          />
          <input
            type="text"
            required
            value={taskTitle}
            onChange={(e) => setTaskTitle(e.target.value)}
            placeholder="Assignment or task title..."
            className="flex-1 px-3 py-2.5 rounded-lg bg-surface-container-low text-body-sm"
          />
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="sm:w-44 px-3 py-2.5 rounded-lg bg-surface-container-low text-body-sm"
          />
          <button
            type="submit"
            className="px-4 py-2.5 rounded-lg bg-primary text-on-primary text-label-lg font-semibold cursor-pointer"
          >
            Add Task
          </button>
        </form>

        {tasks.length === 0 ? (
          <p className="text-body-sm text-on-surface-variant">No deliverables added yet.</p>
        ) : (
          <div className="space-y-2">
            {tasks.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between gap-3 p-3 rounded-lg bg-surface-container-low/80"
              >
                <label className="flex items-center gap-3 min-w-0 cursor-pointer flex-1">
                  <input
                    type="checkbox"
                    checked={t.completed}
                    onChange={() => onToggleTask(t.id)}
                    className="h-4 w-4 accent-primary"
                  />
                  <div className="min-w-0">
                    <p
                      className={`text-label-lg font-semibold ${
                        t.completed ? 'line-through text-outline' : 'text-on-surface'
                      }`}
                    >
                      {t.title}
                    </p>
                    <p className="text-label-sm text-on-surface-variant">
                      {t.courseCode}
                      {t.dueDate ? ` · Due ${t.dueDate}` : ''}
                    </p>
                  </div>
                </label>
                <button
                  type="button"
                  aria-label="Delete task"
                  onClick={() => onDeleteTask(t.id)}
                  className="p-1 text-outline hover:text-error cursor-pointer"
                >
                  <span className="material-symbols-outlined text-body-lg">delete</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
