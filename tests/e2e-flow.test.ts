import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import {createApp} from '../server/app';
import {InMemoryStore} from '../server/lib/store';

async function startTestServer() {
  const store = new InMemoryStore();
  const app = createApp(store);
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') {
    throw new Error('Failed to bind ephemeral test port');
  }
  const baseUrl = `http://127.0.0.1:${address.port}`;
  return {
    baseUrl,
    close: () => new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve()))),
  };
}

test('End-to-end security, RBAC, attendance, EveCall, and Lost & Found claim flow', async () => {
  const srv = await startTestServer();
  try {
    // 1. Unauthenticated /api/auth/me returns 401
    const unauthMe = await fetch(`${srv.baseUrl}/api/auth/me`);
    assert.equal(unauthMe.status, 401);

    // 2. Protected routes block unauthenticated requests
    const unauthOverview = await fetch(`${srv.baseUrl}/api/overview`);
    assert.equal(unauthOverview.status, 401);

    // 3. Register Student account
    const regStudentRes = await fetch(`${srv.baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json', 'X-Requested-With': 'fetch'},
      body: JSON.stringify({
        email: 'student1@university.edu',
        fullName: 'Student One',
        password: 'password123',
        role: 'student',
      }),
    });
    assert.equal(regStudentRes.status, 201);
    const studentData = (await regStudentRes.json()) as {token: string; user: {role: string}};
    assert.equal(studentData.user.role, 'student');
    const studentHeaders = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${studentData.token}`,
    };

    // 4. Student cannot access Staff-only Got It verification queue (403)
    const studentStaffQueue = await fetch(`${srv.baseUrl}/api/got-it/claims`, {
      headers: studentHeaders,
    });
    assert.equal(studentStaffQueue.status, 403);

    // 5. ClassWork 8/16 attendance math propagates to Overview
    const createCourseRes = await fetch(`${srv.baseUrl}/api/classwork/courses`, {
      method: 'POST',
      headers: studentHeaders,
      body: JSON.stringify({
        code: 'MATH-101',
        title: 'Linear Algebra',
        attendedClasses: 8,
        totalClasses: 16,
      }),
    });
    assert.equal(createCourseRes.status, 201);

    const overviewRes = await fetch(`${srv.baseUrl}/api/overview`, {headers: studentHeaders});
    assert.equal(overviewRes.status, 200);
    const overview = (await overviewRes.json()) as {
      attendance: {percentage: number; classesNeededFor75: number};
    };
    assert.equal(overview.attendance.percentage, 50);
    assert.equal(overview.attendance.classesNeededFor75, 16);

    // 6. EveCall event creation & retrieval
    const createEvRes = await fetch(`${srv.baseUrl}/api/evecall`, {
      method: 'POST',
      headers: studentHeaders,
      body: JSON.stringify({
        title: 'Campus Hackathon Briefing',
        category: 'state',
        date: '2026-12-01',
        location: 'Main Hall',
        description: 'Official kickoff briefing.',
        onRadar: true,
      }),
    });
    assert.equal(createEvRes.status, 201);

    // 7. Got It: Student posts Found item; hiddenTraits must NOT leak on GET /api/got-it
    const postItemRes = await fetch(`${srv.baseUrl}/api/got-it`, {
      method: 'POST',
      headers: studentHeaders,
      body: JSON.stringify({
        itemType: 'found',
        category: 'Electronics',
        title: 'Silver Calculator',
        publicSummary: 'Found near Lecture Hall 2 desk.',
        hiddenTraits: 'Casio fx-991EX with yellow dolphin sticker and initials KT carved on back',
        location: 'Lecture Hall 2',
        date: '2026-11-28',
      }),
    });
    assert.equal(postItemRes.status, 201);
    const postedItem = (await postItemRes.json()) as {item: {id: string; hiddenTraits?: string}};
    assert.equal(postedItem.item.hiddenTraits, undefined);

    const listGotItRes = await fetch(`${srv.baseUrl}/api/got-it`, {headers: studentHeaders});
    const listGotIt = (await listGotItRes.json()) as {
      items: Array<{id: string; hiddenTraits?: string}>;
    };
    assert.equal(listGotIt.items[0].hiddenTraits, undefined);

    // 8. Vague claim is rejected (422)
    const vagueClaimRes = await fetch(`${srv.baseUrl}/api/got-it/${postedItem.item.id}/claim`, {
      method: 'POST',
      headers: studentHeaders,
      body: JSON.stringify({description: "silver calculator, it's mine"}),
    });
    assert.equal(vagueClaimRes.status, 422);

    // 9. Genuine claim matches & queues for staff review (201)
    const genuineClaimRes = await fetch(`${srv.baseUrl}/api/got-it/${postedItem.item.id}/claim`, {
      method: 'POST',
      headers: studentHeaders,
      body: JSON.stringify({
        description:
          'It is a Casio fx-991EX calculator with a yellow dolphin sticker and KT initials.',
      }),
    });
    assert.equal(genuineClaimRes.status, 201);
    const genuineData = (await genuineClaimRes.json()) as {
      claim: {id: string};
      evaluation: {decision: string};
    };
    assert.equal(genuineData.evaluation.decision, 'matched');

    // 10. Register first-run Staff account & approve claim
    const regStaffRes = await fetch(`${srv.baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json', 'X-Requested-With': 'fetch'},
      body: JSON.stringify({
        email: 'staff@university.edu',
        fullName: 'Campus Coordinator',
        password: 'staffpassword123',
        role: 'staff',
      }),
    });
    assert.equal(regStaffRes.status, 201);
    const staffData = (await regStaffRes.json()) as {token: string};
    const staffHeaders = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${staffData.token}`,
    };

    const staffQueueRes = await fetch(`${srv.baseUrl}/api/got-it/claims`, {
      headers: staffHeaders,
    });
    assert.equal(staffQueueRes.status, 200);

    const approveRes = await fetch(
      `${srv.baseUrl}/api/got-it/claims/${genuineData.claim.id}`,
      {
        method: 'PATCH',
        headers: staffHeaders,
        body: JSON.stringify({status: 'approved'}),
      },
    );
    assert.equal(approveRes.status, 200);
    const approvedData = (await approveRes.json()) as {claim: {staffStatus: string}};
    assert.equal(approvedData.claim.staffStatus, 'approved');
  } finally {
    await srv.close();
  }
});
