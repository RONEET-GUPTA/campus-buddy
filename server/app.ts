import express from 'express';
import {GoogleGenAI} from '@google/genai';
import {calculateAttendanceSummary} from './lib/attendance';
import {
  AuthenticatedRequest,
  clearSessionCookie,
  extractAuthUser,
  hashPassword,
  requireAuth,
  requireStaff,
  setSessionCookie,
  signSessionToken,
  UserRole,
  verifyMutationOrigin,
  verifyPassword,
} from './lib/auth';
import {evaluateLostFoundClaim} from './lib/matching';
import type {DataStore, EventCategory} from './lib/store';

function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function toIcsDate(iso: string): string {
  return iso.replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

function escapeIcsText(val: string): string {
  return val.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export function createApp(store: DataStore): express.Express {
  const app = express();
  app.use(express.json({limit: '1mb'}));

  // Security headers
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    if (process.env.NODE_ENV === 'production') {
      res.setHeader(
        'Content-Security-Policy',
        [
          "default-src 'self'",
          "script-src 'self'",
          "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
          "font-src 'self' https://fonts.gstatic.com",
          "img-src 'self' data: https:",
          "connect-src 'self'",
        ].join('; '),
      );
    }
    next();
  });

  app.use('/api', verifyMutationOrigin);

  app.get('/api/health', (_req, res) => {
    res.json({ok: true});
  });

  // Public site branding read
  app.get('/api/branding', async (_req, res) => {
    const branding = await store.getBranding();
    res.json({branding});
  });

  app.put('/api/branding', requireAuth, async (req: AuthenticatedRequest, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 80) : '';
    const tagline =
      typeof req.body?.tagline === 'string' ? req.body.tagline.trim().slice(0, 120) : '';
    const branding = await store.updateBranding({
      name: name || 'Campus Buddy',
      tagline: tagline || 'Lets do it',
    });
    res.json({branding});
  });

  // Auth endpoints
  app.get('/api/auth/bootstrap-status', async (_req, res) => {
    const staffCount = await store.countStaffUsers();
    const passcodeRequired = Boolean(process.env.STAFF_PASSCODE?.trim());
    res.json({
      staffExists: staffCount > 0,
      passcodeRequired,
    });
  });

  app.get('/api/auth/me', (req, res) => {
    const user = extractAuthUser(req);
    if (!user) {
      res.status(401).json({error: 'Not authenticated.'});
      return;
    }
    res.json({user});
  });

  app.post('/api/auth/register', async (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const requestedRole: UserRole = req.body?.role === 'staff' ? 'staff' : 'student';
    const staffPasscode =
      typeof req.body?.staffPasscode === 'string' ? req.body.staffPasscode : '';

    if (!email || !email.includes('@') || !fullName || password.length < 6) {
      res.status(400).json({
        error: 'Valid email, full name, and a password of at least 6 characters are required.',
      });
      return;
    }

    const existing = await store.findUserByEmail(email);
    if (existing) {
      res.status(409).json({error: 'An account with this email already exists.'});
      return;
    }

    if (requestedRole === 'staff') {
      const configuredPasscode = process.env.STAFF_PASSCODE?.trim();
      const existingStaffCount = await store.countStaffUsers();

      if (configuredPasscode) {
        if (staffPasscode !== configuredPasscode) {
          res.status(403).json({error: 'Invalid staff authorization passcode.'});
          return;
        }
      } else if (existingStaffCount > 0) {
        res.status(403).json({
          error:
            'Initial staff account already claimed. Configure STAFF_PASSCODE on the server to invite additional staff.',
        });
        return;
      }
    }

    const created = await store.createUser({
      email,
      fullName,
      role: requestedRole,
      passwordHash: hashPassword(password),
    });

    const authUser = {
      id: created.id,
      email: created.email,
      fullName: created.fullName,
      role: created.role,
    };
    const token = signSessionToken(authUser);
    setSessionCookie(req, res, token);
    res.status(201).json({user: authUser, token});
  });

  app.post('/api/auth/login', async (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      res.status(400).json({error: 'Email and password are required.'});
      return;
    }

    const user = await store.findUserByEmail(email);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({error: 'Invalid email or password.'});
      return;
    }

    const authUser = {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
    };
    const token = signSessionToken(authUser);
    setSessionCookie(req, res, token);
    res.json({user: authUser, token});
  });

  app.post('/api/auth/logout', (req, res) => {
    clearSessionCookie(req, res);
    res.json({ok: true});
  });

  // 1. Overview Endpoint
  app.get('/api/overview', requireAuth, async (req: AuthenticatedRequest, res) => {
    const userId = req.user!.id;
    const [courses, tasks, events, items] = await Promise.all([
      store.listCourses(userId),
      store.listTasks(userId),
      store.listEvents(userId),
      store.listLostFoundItems(),
    ]);

    const totalAttended = courses.reduce((sum, c) => sum + c.attendedClasses, 0);
    const totalScheduled = courses.reduce((sum, c) => sum + c.totalClasses, 0);
    const attendance = calculateAttendanceSummary(totalAttended, totalScheduled);

    res.json({
      attendance,
      coursesCount: courses.length,
      openTasksCount: tasks.filter((t) => !t.completed).length,
      totalTasksCount: tasks.length,
      eventsCount: events.length,
      radarEvents: events.filter((e) => e.onRadar).sort((a, b) => a.date.localeCompare(b.date)),
      openLostFoundCount: items.filter((i) => i.status !== 'resolved').length,
      recentEvents: events.slice(0, 4),
    });
  });

  // 2. ClassWork & Attendance Endpoints
  app.get('/api/classwork', requireAuth, async (req: AuthenticatedRequest, res) => {
    const userId = req.user!.id;
    const [courses, tasks] = await Promise.all([store.listCourses(userId), store.listTasks(userId)]);
    const totalAttended = courses.reduce((sum, c) => sum + c.attendedClasses, 0);
    const totalScheduled = courses.reduce((sum, c) => sum + c.totalClasses, 0);
    const attendance = calculateAttendanceSummary(totalAttended, totalScheduled);

    res.json({
      attendance,
      courses: courses.map((c) => ({
        ...c,
        summary: calculateAttendanceSummary(c.attendedClasses, c.totalClasses),
      })),
      tasks,
    });
  });

  app.post('/api/classwork/courses', requireAuth, async (req: AuthenticatedRequest, res) => {
    const code = typeof req.body?.code === 'string' ? req.body.code.trim().slice(0, 24) : '';
    const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 120) : '';
    const instructor =
      typeof req.body?.instructor === 'string' ? req.body.instructor.trim().slice(0, 80) : '';
    const schedule =
      typeof req.body?.schedule === 'string' ? req.body.schedule.trim().slice(0, 80) : '';
    const attendedClasses = Math.max(0, Math.floor(Number(req.body?.attendedClasses) || 0));
    const totalClasses = Math.max(
      attendedClasses,
      Math.floor(Number(req.body?.totalClasses) || 0),
    );

    if (!code || !title) {
      res.status(400).json({error: 'Course code and title are required.'});
      return;
    }

    const course = await store.createCourse({
      userId: req.user!.id,
      code,
      title,
      instructor: instructor || undefined,
      schedule: schedule || undefined,
      attendedClasses,
      totalClasses,
    });
    res.status(201).json({
      course: {
        ...course,
        summary: calculateAttendanceSummary(course.attendedClasses, course.totalClasses),
      },
    });
  });

  app.post(
    '/api/classwork/courses/:id/attendance',
    requireAuth,
    async (req: AuthenticatedRequest, res) => {
      const attendedClasses = Math.max(0, Math.floor(Number(req.body?.attendedClasses) || 0));
      const totalClasses = Math.max(
        attendedClasses,
        Math.floor(Number(req.body?.totalClasses) || 0),
      );
      const updated = await store.updateCourseAttendance(
        req.user!.id,
        String(req.params.id),
        attendedClasses,
        totalClasses,
      );
      if (!updated) {
        res.status(404).json({error: 'Course not found.'});
        return;
      }
      res.json({
        course: {
          ...updated,
          summary: calculateAttendanceSummary(updated.attendedClasses, updated.totalClasses),
        },
      });
    },
  );

  app.delete('/api/classwork/courses/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
    const deleted = await store.deleteCourse(req.user!.id, String(req.params.id));
    if (!deleted) {
      res.status(404).json({error: 'Course not found.'});
      return;
    }
    res.json({ok: true});
  });

  app.post('/api/classwork/tasks', requireAuth, async (req: AuthenticatedRequest, res) => {
    const courseCode =
      typeof req.body?.courseCode === 'string' ? req.body.courseCode.trim().slice(0, 24) : 'General';
    const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 160) : '';
    const dueDate =
      typeof req.body?.dueDate === 'string' ? req.body.dueDate.trim().slice(0, 20) : undefined;

    if (!title) {
      res.status(400).json({error: 'Task title is required.'});
      return;
    }

    const task = await store.createTask({
      userId: req.user!.id,
      courseCode: courseCode || 'General',
      title,
      dueDate: dueDate || undefined,
      completed: false,
    });
    res.status(201).json({task});
  });

  app.patch('/api/classwork/tasks/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
    const task = await store.toggleTask(req.user!.id, String(req.params.id));
    if (!task) {
      res.status(404).json({error: 'Task not found.'});
      return;
    }
    res.json({task});
  });

  app.delete('/api/classwork/tasks/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
    const deleted = await store.deleteTask(req.user!.id, String(req.params.id));
    if (!deleted) {
      res.status(404).json({error: 'Task not found.'});
      return;
    }
    res.json({ok: true});
  });

  // 3. EveCall Events Endpoints
  app.get('/api/evecall', requireAuth, async (req: AuthenticatedRequest, res) => {
    const events = await store.listEvents(req.user!.id);
    res.json({events});
  });

  app.post('/api/evecall', requireAuth, async (req: AuthenticatedRequest, res) => {
    const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 140) : '';
    const category = req.body?.category as EventCategory;
    const date = typeof req.body?.date === 'string' ? req.body.date.trim() : '';
    const time = typeof req.body?.time === 'string' ? req.body.time.trim().slice(0, 60) : undefined;
    const location =
      typeof req.body?.location === 'string' ? req.body.location.trim().slice(0, 100) : undefined;
    const organizer =
      typeof req.body?.organizer === 'string' ? req.body.organizer.trim().slice(0, 80) : undefined;
    const linkUrl = typeof req.body?.linkUrl === 'string' ? req.body.linkUrl.trim() : '';
    const description =
      typeof req.body?.description === 'string' ? req.body.description.trim().slice(0, 1000) : '';
    const onRadar = Boolean(req.body?.onRadar);

    if (!title || !date || !description || !['state', 'holiday', 'classes', 'club'].includes(category)) {
      res.status(400).json({error: 'Title, valid category, date, and description are required.'});
      return;
    }
    if (linkUrl && !isSafeHttpUrl(linkUrl)) {
      res.status(400).json({error: 'Link URL must start with http:// or https://.'});
      return;
    }

    const event = await store.createEvent(
      {
        createdBy: req.user!.id,
        title,
        category,
        date,
        time: time || undefined,
        location: location || undefined,
        organizer: organizer || undefined,
        linkUrl: linkUrl || undefined,
        description,
      },
      onRadar,
    );
    res.status(201).json({event});
  });

  app.patch('/api/evecall/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
    const linkUrl = typeof req.body?.linkUrl === 'string' ? req.body.linkUrl.trim() : undefined;
    if (linkUrl && !isSafeHttpUrl(linkUrl)) {
      res.status(400).json({error: 'Link URL must start with http:// or https://.'});
      return;
    }

    const patch: Record<string, unknown> = {};
    if (typeof req.body?.title === 'string') patch.title = req.body.title.trim().slice(0, 140);
    if (['state', 'holiday', 'classes', 'club'].includes(req.body?.category)) {
      patch.category = req.body.category;
    }
    if (typeof req.body?.date === 'string') patch.date = req.body.date.trim();
    if (typeof req.body?.time === 'string') patch.time = req.body.time.trim().slice(0, 60);
    if (typeof req.body?.location === 'string') patch.location = req.body.location.trim().slice(0, 100);
    if (typeof req.body?.organizer === 'string') patch.organizer = req.body.organizer.trim().slice(0, 80);
    if (linkUrl !== undefined) patch.linkUrl = linkUrl || undefined;
    if (typeof req.body?.description === 'string') {
      patch.description = req.body.description.trim().slice(0, 1000);
    }
    if (typeof req.body?.bookmarked === 'boolean') patch.bookmarked = req.body.bookmarked;
    if (typeof req.body?.onRadar === 'boolean') patch.onRadar = req.body.onRadar;

    const updated = await store.updateEvent(
      req.user!.id,
      req.user!.role,
      String(req.params.id),
      patch,
    );
    if (!updated) {
      res.status(404).json({error: 'Event not found or access denied.'});
      return;
    }
    res.json({event: updated});
  });

  app.delete('/api/evecall/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
    const deleted = await store.deleteEvent(req.user!.id, req.user!.role, String(req.params.id));
    if (!deleted) {
      res.status(404).json({error: 'Event not found or access denied.'});
      return;
    }
    res.json({ok: true});
  });

  app.post('/api/ical', requireAuth, (req, res) => {
    const events = Array.isArray(req.body?.events) ? req.body.events : [];
    const nowStamp = toIcsDate(new Date().toISOString());
    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//EveCall//Campus Events Export//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
    ];

    for (const ev of events) {
      lines.push(
        'BEGIN:VEVENT',
        `UID:${escapeIcsText(String(ev.id || 'ev'))}@evecall.local`,
        `DTSTAMP:${nowStamp}`,
        `DTSTART:${toIcsDate(String(ev.startIso || new Date().toISOString()))}`,
        `DTEND:${toIcsDate(String(ev.endIso || new Date().toISOString()))}`,
        `SUMMARY:${escapeIcsText(String(ev.title || 'Event'))}`,
        `DESCRIPTION:${escapeIcsText(String(ev.description || ''))}`,
        `LOCATION:${escapeIcsText(String(ev.location || 'Campus'))}`,
        'END:VEVENT',
      );
    }

    lines.push('END:VCALENDAR');
    res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="evecall-events.ics"');
    res.send(lines.join('\r\n'));
  });

  // 4. Got It (Lost & Found + Claim Verification + Staff Panel) Endpoints
  app.get('/api/got-it', requireAuth, async (req: AuthenticatedRequest, res) => {
    const [items, myClaims] = await Promise.all([
      store.listLostFoundItems(),
      store.listClaimsByUser(req.user!.id),
    ]);

    // Never expose hiddenTraits to non-staff callers
    const safeItems = items.map((item) => ({
      id: item.id,
      postedBy: item.postedBy,
      postedByName: item.postedByName,
      itemType: item.itemType,
      category: item.category,
      title: item.title,
      publicSummary: item.publicSummary,
      location: item.location,
      date: item.date,
      status: item.status,
      createdAt: item.createdAt,
      ...(req.user!.role === 'staff' ? {hiddenTraits: item.hiddenTraits} : {}),
    }));

    res.json({items: safeItems, myClaims});
  });

  app.post('/api/got-it', requireAuth, async (req: AuthenticatedRequest, res) => {
    const itemType = req.body?.itemType === 'lost' ? 'lost' : 'found';
    const category =
      typeof req.body?.category === 'string' ? req.body.category.trim().slice(0, 40) : 'Accessories';
    const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 120) : '';
    const publicSummary =
      typeof req.body?.publicSummary === 'string'
        ? req.body.publicSummary.trim().slice(0, 400)
        : '';
    const hiddenTraits =
      typeof req.body?.hiddenTraits === 'string' ? req.body.hiddenTraits.trim().slice(0, 400) : '';
    const location =
      typeof req.body?.location === 'string' ? req.body.location.trim().slice(0, 120) : '';
    const date = typeof req.body?.date === 'string' ? req.body.date.trim() : '';

    if (!title || !publicSummary || !hiddenTraits || !location || !date) {
      res.status(400).json({
        error:
          'Title, public summary, private verification traits, location, and date are all required.',
      });
      return;
    }

    const created = await store.createLostFoundItem({
      postedBy: req.user!.id,
      postedByName: req.user!.fullName,
      itemType,
      category,
      title,
      publicSummary,
      hiddenTraits,
      location,
      date,
    });

    res.status(201).json({
      item: {
        id: created.id,
        postedBy: created.postedBy,
        postedByName: created.postedByName,
        itemType: created.itemType,
        category: created.category,
        title: created.title,
        publicSummary: created.publicSummary,
        location: created.location,
        date: created.date,
        status: created.status,
        createdAt: created.createdAt,
      },
    });
  });

  app.post('/api/got-it/:id/claim', requireAuth, async (req: AuthenticatedRequest, res) => {
    const item = await store.getLostFoundItem(String(req.params.id));
    if (!item) {
      res.status(404).json({error: 'Lost & Found item not found.'});
      return;
    }
    if (item.status === 'resolved') {
      res.status(400).json({error: 'This item has already been resolved and returned.'});
      return;
    }

    const claimDescription =
      typeof req.body?.description === 'string' ? req.body.description.trim().slice(0, 600) : '';
    const evaluation = evaluateLostFoundClaim({
      itemTitle: item.title,
      itemCategory: item.category,
      itemLocation: item.location,
      hiddenTraits: item.hiddenTraits,
      claimDescription,
    });

    const claim = await store.createClaim({
      itemId: item.id,
      claimantId: req.user!.id,
      claimantName: req.user!.fullName,
      claimantEmail: req.user!.email,
      claimDescription,
      score: evaluation.score,
      decision: evaluation.decision,
      reason: evaluation.reason,
      staffStatus: evaluation.decision === 'rejected' ? 'rejected' : 'pending',
    });

    if (evaluation.decision !== 'rejected') {
      await store.updateLostFoundStatus(item.id, 'pending_review');
    }

    res.status(evaluation.decision === 'rejected' ? 422 : 201).json({
      claim,
      evaluation: {
        decision: evaluation.decision,
        score: evaluation.score,
        reason: evaluation.reason,
      },
    });
  });

  app.delete('/api/got-it/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
    const deleted = await store.deleteLostFoundItem(
      req.user!.id,
      req.user!.role,
      String(req.params.id),
    );
    if (!deleted) {
      res.status(404).json({error: 'Item not found or access denied.'});
      return;
    }
    res.json({ok: true});
  });

  // Staff-only Lost & Found verification queue
  app.get('/api/got-it/claims', requireAuth, requireStaff, async (_req, res) => {
    const [claims, items] = await Promise.all([store.listAllClaims(), store.listLostFoundItems()]);
    const itemMap = new Map(items.map((i) => [i.id, i]));
    const enriched = claims.map((c) => ({
      ...c,
      itemTitle: itemMap.get(c.itemId)?.title ?? 'Unknown Item',
      itemHiddenTraits: itemMap.get(c.itemId)?.hiddenTraits ?? '',
    }));
    res.json({claims: enriched});
  });

  app.patch(
    '/api/got-it/claims/:claimId',
    requireAuth,
    requireStaff,
    async (req: AuthenticatedRequest, res) => {
      const decision = req.body?.status === 'approved' ? 'approved' : 'rejected';
      const updated = await store.reviewClaim(
        String(req.params.claimId),
        decision,
        req.user!.id,
      );
      if (!updated) {
        res.status(404).json({error: 'Claim not found.'});
        return;
      }
      res.json({claim: updated});
    },
  );

  // 5. Buddy AI Assistant Endpoint
  app.post('/api/bud', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const userMessage =
        typeof req.body?.message === 'string' ? req.body.message.trim().slice(0, 800) : '';
      if (!userMessage) {
        res.status(400).json({error: 'Message is required.'});
        return;
      }

      const [branding, courses, tasks, events, items] = await Promise.all([
        store.getBranding(),
        store.listCourses(req.user!.id),
        store.listTasks(req.user!.id),
        store.listEvents(req.user!.id),
        store.listLostFoundItems(),
      ]);

      const totalAttended = courses.reduce((s, c) => s + c.attendedClasses, 0);
      const totalScheduled = courses.reduce((s, c) => s + c.totalClasses, 0);
      const attendance = calculateAttendanceSummary(totalAttended, totalScheduled);

      const eventsSummary =
        events.length > 0
          ? events
              .map(
                (e) =>
                  `- [${e.category}] ${e.title} on ${e.date}${e.time ? ` (${e.time})` : ''}${e.location ? ` @ ${e.location}` : ''} — ${e.description}`,
              )
              .join('\n')
          : 'No EveCall events published yet.';

      const coursesSummary =
        courses.length > 0
          ? courses
              .map(
                (c) =>
                  `- ${c.code}: ${c.title} (${c.attendedClasses}/${c.totalClasses} classes)`,
              )
              .join('\n')
          : 'No courses added yet.';

      const openTasksSummary =
        tasks
          .filter((t) => !t.completed)
          .map((t) => `- [${t.courseCode}] ${t.title}${t.dueDate ? ` (due ${t.dueDate})` : ''}`)
          .join('\n') || 'No open tasks.';

      const lostFoundSummary = `${items.filter((i) => i.status !== 'resolved').length} open Lost & Found items on Got It.`;

      const ai = getGeminiClient();
      const systemInstruction = `You are Buddy, the concise campus assistant for ${req.user!.fullName} on "${branding.name}".
Current Attendance Summary: ${attendance.attended}/${attendance.total} (${attendance.percentage}%) — ${attendance.summaryText}

User's Courses:
${coursesSummary}

Open Deliverables:
${openTasksSummary}

EveCall Events:
${eventsSummary}

Got It Lost & Found: ${lostFoundSummary}

Guidelines:
- Only cite real data present above. Never invent courses, events, or items.
- Keep responses crisp (2-4 sentences).`;

      const history = Array.isArray(req.body?.history) ? req.body.history.slice(-6) : [];
      const historyLines = history
        .map(
          (m: {role?: string; text?: string}) =>
            `${m.role === 'user' ? 'User' : 'Buddy'}: ${String(m.text ?? '')}`,
        )
        .join('\n');

      const prompt = historyLines ? `${historyLines}\nUser: ${userMessage}\nBuddy:` : userMessage;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {systemInstruction},
      });

      const reply = response.text?.trim();
      if (!reply) {
        res.status(502).json({error: 'Buddy returned an empty response. Please try again.'});
        return;
      }
      res.json({reply});
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to reach Buddy right now.';
      const status = msg.includes('GEMINI_API_KEY') ? 503 : 500;
      res.status(status).json({error: msg});
    }
  });

  return app;
}
