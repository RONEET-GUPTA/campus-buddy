import fs from 'node:fs';
import path from 'node:path';

const distDir = path.resolve(process.cwd(), 'dist');
const assetsDir = path.join(distDir, 'assets');
const outFile = path.resolve(process.cwd(), 'website.html');

const indexHtml = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
const files = fs.readdirSync(assetsDir);
const cssFile = files.find((f) => f.endsWith('.css'));
const jsFile = files.find((f) => f.endsWith('.js'));

if (!cssFile || !jsFile) {
  throw new Error('Missing built CSS or JS asset in dist/assets. Run npm run build first.');
}

const css = fs.readFileSync(path.join(assetsDir, cssFile), 'utf8');
const js = fs.readFileSync(path.join(assetsDir, jsFile), 'utf8').replace(/<\/script>/gi, '<\\/script>');

const standaloneShim = `<script>
(function () {
  var origFetch = window.fetch.bind(window);
  var KEY = 'standalone_campus_portal_v1';
  function loadState() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return {
      branding: { name: 'Campus Buddy', tagline: 'Lets do it' },
      users: [],
      currentUser: null,
      courses: [],
      tasks: [],
      events: [],
      items: [],
      claims: []
    };
  }
  function saveState(s) {
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {}
  }
  function jsonRes(status, data) {
    return new Response(JSON.stringify(data), {
      status: status,
      headers: { 'Content-Type': 'application/json' }
    });
  }
  function calcAttendance(att, tot) {
    att = Math.max(0, Math.floor(att || 0));
    tot = Math.max(att, Math.floor(tot || 0));
    if (tot === 0) return { attended: 0, total: 0, percentage: 0, status: 'empty', classesNeededFor75: 0, safeToSkip: 0, summaryText: 'No classes logged yet.' };
    var ratio = att / tot;
    var pct = Math.round(ratio * 100);
    if (ratio < 0.75) {
      var need = Math.max(1, Math.ceil((0.75 * tot - att) / 0.25 - 1e-9));
      return { attended: att, total: tot, percentage: pct, status: 'below_threshold', classesNeededFor75: need, safeToSkip: 0, summaryText: 'Attend the next ' + need + ' consecutive class' + (need === 1 ? '' : 'es') + ' to reach 75%.' };
    }
    var skip = Math.max(0, Math.floor((att - 0.75 * tot) / 0.75 + 1e-9));
    return { attended: att, total: tot, percentage: pct, status: 'on_track', classesNeededFor75: 0, safeToSkip: skip, summaryText: skip > 0 ? 'On track above 75% with a ' + skip + '-class buffer.' : 'Right at the 75% threshold.' };
  }
  var STOP = { the:1,a:1,an:1,is:1,it:1,its:1,my:1,mine:1,this:1,that:1,'with':1,and:1,or:1,'for':1,of:1,'in':1,on:1,at:1,to:1,from:1,was:1,i:1,lost:1,found:1 };
  var GENERIC = { wallet:1,phone:1,bag:1,backpack:1,bottle:1,keys:1,key:1,card:1,id:1,brown:1,black:1,blue:1,red:1,white:1,silver:1,small:1,big:1 };
  function tok(t) { return (t || '').toLowerCase().replace(/[^a-z0-9\\s-]/g,' ').split(/\\s+/).filter(function(w){return w.length>=2 && !STOP[w];}); }
  function evalClaim(item, desc) {
    var raw = (desc || '').trim();
    if (raw.length < 15) return { decision: 'rejected', score: 0, reason: 'Claim description is too short. Provide specific identifying details.' };
    var ct = tok(raw);
    var spec = ct.filter(function(t){ return !GENERIC[t]; });
    if (spec.length < 2) return { decision: 'rejected', score: 10, reason: 'Vague claim rejected. Include brand, stickers, contents, or markings.' };
    var hidden = new Set(tok(item.hiddenTraits + ' ' + item.location));
    var titleT = new Set(tok(item.title + ' ' + item.category));
    var matched = [];
    Array.from(new Set(ct)).forEach(function(t){ if (hidden.has(t) && !GENERIC[t] && !titleT.has(t)) matched.push(t); });
    if (matched.length === 0) return { decision: 'rejected', score: 25, reason: 'Description did not match the private verification traits.' };
    var score = Math.min(100, matched.length * 28 + 25);
    return matched.length >= 2 ? { decision: 'matched', score: score, reason: 'Strong verification match across ' + matched.length + ' traits.' } : { decision: 'needs_review', score: Math.max(45, score), reason: 'Partial match queued for staff verification.' };
  }

  window.fetch = async function (input, init) {
    var url = typeof input === 'string' ? input : input.url;
    if (!url.startsWith('/api/')) return origFetch(input, init);
    var method = (init && init.method || 'GET').toUpperCase();
    var body = {};
    if (init && init.body && typeof init.body === 'string') {
      try { body = JSON.parse(init.body); } catch (e) {}
    }
    var s = loadState();
    var u = s.currentUser;

    if (url === '/api/branding' && method === 'GET') return jsonRes(200, { branding: s.branding });
    if (url === '/api/branding' && method === 'PUT') {
      if (!u) return jsonRes(401, { error: 'Authentication required.' });
      s.branding = { name: (body.name || '').trim() || 'Site Name (TBD)', tagline: (body.tagline || '').trim() || 'Tagline to be decided' };
      saveState(s);
      return jsonRes(200, { branding: s.branding });
    }
    if (url === '/api/auth/bootstrap-status') return jsonRes(200, { staffExists: s.users.some(function(x){return x.role==='staff';}), passcodeRequired: false });
    if (url === '/api/auth/me') return u ? jsonRes(200, { user: u }) : jsonRes(401, { error: 'Not authenticated.' });
    if (url === '/api/auth/logout') { s.currentUser = null; saveState(s); return jsonRes(200, { ok: true }); }
    if (url === '/api/auth/register') {
      var email = (body.email || '').trim().toLowerCase();
      if (!email || !body.fullName || (body.password || '').length < 6) return jsonRes(400, { error: 'Valid email, name, and 6+ char password required.' });
      if (s.users.some(function(x){ return x.email === email; })) return jsonRes(409, { error: 'Account already exists.' });
      var nu = { id: 'u-' + Date.now(), email: email, fullName: body.fullName.trim(), role: body.role === 'staff' ? 'staff' : 'student', password: body.password };
      s.users.push(nu);
      s.currentUser = { id: nu.id, email: nu.email, fullName: nu.fullName, role: nu.role };
      saveState(s);
      return jsonRes(201, { user: s.currentUser, token: 'local-standalone' });
    }
    if (url === '/api/auth/login') {
      var lemail = (body.email || '').trim().toLowerCase();
      var found = s.users.find(function(x){ return x.email === lemail && x.password === body.password; });
      if (!found) return jsonRes(401, { error: 'Invalid email or password.' });
      s.currentUser = { id: found.id, email: found.email, fullName: found.fullName, role: found.role };
      saveState(s);
      return jsonRes(200, { user: s.currentUser, token: 'local-standalone' });
    }
    if (!u) return jsonRes(401, { error: 'Authentication required.' });

    if (url === '/api/overview') {
      var uc = s.courses.filter(function(c){ return c.userId === u.id; });
      var ut = s.tasks.filter(function(t){ return t.userId === u.id; });
      var att = calcAttendance(uc.reduce(function(a,b){return a+b.attendedClasses;},0), uc.reduce(function(a,b){return a+b.totalClasses;},0));
      return jsonRes(200, {
        attendance: att,
        coursesCount: uc.length,
        openTasksCount: ut.filter(function(t){return !t.completed;}).length,
        totalTasksCount: ut.length,
        eventsCount: s.events.length,
        radarEvents: s.events.filter(function(e){return e.onRadar;}),
        openLostFoundCount: s.items.filter(function(i){return i.status !== 'resolved';}).length,
        recentEvents: s.events.slice(0, 4)
      });
    }
    if (url === '/api/classwork' && method === 'GET') {
      var myC = s.courses.filter(function(c){return c.userId===u.id;}).map(function(c){ return Object.assign({}, c, { summary: calcAttendance(c.attendedClasses, c.totalClasses) }); });
      return jsonRes(200, { courses: myC, tasks: s.tasks.filter(function(t){return t.userId===u.id;}) });
    }
    if (url === '/api/classwork/courses' && method === 'POST') {
      var ac = Math.max(0, Math.floor(Number(body.attendedClasses) || 0));
      var tc = Math.max(ac, Math.floor(Number(body.totalClasses) || 0));
      var nc = { id: 'c-' + Date.now(), userId: u.id, code: body.code, title: body.title, schedule: body.schedule, attendedClasses: ac, totalClasses: tc };
      s.courses.push(nc); saveState(s);
      return jsonRes(201, { course: Object.assign({}, nc, { summary: calcAttendance(ac, tc) }) });
    }
    if (url.startsWith('/api/classwork/courses/') && url.endsWith('/attendance')) {
      var cid = url.split('/')[4];
      var cr = s.courses.find(function(c){return c.id===cid && c.userId===u.id;});
      if (!cr) return jsonRes(404, { error: 'Course not found.' });
      cr.attendedClasses = Math.max(0, Math.floor(Number(body.attendedClasses) || 0));
      cr.totalClasses = Math.max(cr.attendedClasses, Math.floor(Number(body.totalClasses) || 0));
      saveState(s);
      return jsonRes(200, { course: cr });
    }
    if (url.startsWith('/api/classwork/courses/') && method === 'DELETE') {
      var dcid = url.split('/')[4];
      s.courses = s.courses.filter(function(c){return !(c.id===dcid && c.userId===u.id);});
      saveState(s); return jsonRes(200, { ok: true });
    }
    if (url === '/api/classwork/tasks' && method === 'POST') {
      var nt = { id: 't-' + Date.now(), userId: u.id, courseCode: body.courseCode || 'General', title: body.title, dueDate: body.dueDate, completed: false };
      s.tasks.unshift(nt); saveState(s); return jsonRes(201, { task: nt });
    }
    if (url.startsWith('/api/classwork/tasks/') && method === 'PATCH') {
      var tid = url.split('/')[4];
      var tr = s.tasks.find(function(t){return t.id===tid && t.userId===u.id;});
      if (tr) { tr.completed = !tr.completed; saveState(s); }
      return jsonRes(200, { task: tr });
    }
    if (url.startsWith('/api/classwork/tasks/') && method === 'DELETE') {
      var dtid = url.split('/')[4];
      s.tasks = s.tasks.filter(function(t){return !(t.id===dtid && t.userId===u.id);});
      saveState(s); return jsonRes(200, { ok: true });
    }
    if (url === '/api/evecall' && method === 'GET') return jsonRes(200, { events: s.events });
    if (url === '/api/evecall' && method === 'POST') {
      var nev = Object.assign({ id: 'ev-' + Date.now(), createdBy: u.id, bookmarked: false, createdAt: Date.now() }, body);
      s.events.unshift(nev); saveState(s); return jsonRes(201, { event: nev });
    }
    if (url.startsWith('/api/evecall/') && method === 'PATCH') {
      var eid = url.split('/')[3];
      var ev = s.events.find(function(e){return e.id===eid;});
      if (!ev) return jsonRes(404, { error: 'Not found' });
      Object.assign(ev, body); saveState(s); return jsonRes(200, { event: ev });
    }
    if (url.startsWith('/api/evecall/') && method === 'DELETE') {
      var deid = url.split('/')[3];
      s.events = s.events.filter(function(e){return e.id!==deid;});
      saveState(s); return jsonRes(200, { ok: true });
    }
    if (url === '/api/ical') {
      var lines = ['BEGIN:VCALENDAR','VERSION:2.0','END:VCALENDAR'];
      return new Response(lines.join('\\r\\n'), { status: 200, headers: { 'Content-Type': 'text/calendar' } });
    }
    if (url === '/api/got-it' && method === 'GET') {
      return jsonRes(200, {
        items: s.items.map(function(i){ var c = Object.assign({}, i); if (u.role !== 'staff') delete c.hiddenTraits; return c; }),
        myClaims: s.claims.filter(function(c){return c.claimantId===u.id;})
      });
    }
    if (url === '/api/got-it' && method === 'POST') {
      var ni = Object.assign({ id: 'it-' + Date.now(), postedBy: u.id, postedByName: u.fullName, status: 'open', createdAt: Date.now() }, body);
      s.items.unshift(ni); saveState(s); return jsonRes(201, { item: ni });
    }
    if (url.startsWith('/api/got-it/') && url.endsWith('/claim')) {
      var iid = url.split('/')[3];
      var item = s.items.find(function(i){return i.id===iid;});
      if (!item) return jsonRes(404, { error: 'Item not found.' });
      var evRes = evalClaim(item, body.description);
      var cl = { id: 'cl-' + Date.now(), itemId: iid, claimantId: u.id, claimantName: u.fullName, claimantEmail: u.email, claimDescription: body.description, score: evRes.score, decision: evRes.decision, reason: evRes.reason, staffStatus: evRes.decision === 'rejected' ? 'rejected' : 'pending', createdAt: Date.now() };
      s.claims.unshift(cl);
      if (evRes.decision !== 'rejected') item.status = 'pending_review';
      saveState(s);
      return jsonRes(evRes.decision === 'rejected' ? 422 : 201, { claim: cl, evaluation: evRes });
    }
    if (url === '/api/got-it/claims') {
      if (u.role !== 'staff') return jsonRes(403, { error: 'Staff required.' });
      return jsonRes(200, { claims: s.claims.map(function(c){ var it = s.items.find(function(i){return i.id===c.itemId;}); return Object.assign({}, c, { itemTitle: it ? it.title : '', itemHiddenTraits: it ? it.hiddenTraits : '' }); }) });
    }
    if (url.startsWith('/api/got-it/claims/') && method === 'PATCH') {
      if (u.role !== 'staff') return jsonRes(403, { error: 'Staff required.' });
      var clid = url.split('/')[4];
      var clm = s.claims.find(function(c){return c.id===clid;});
      if (clm) {
        clm.staffStatus = body.status === 'approved' ? 'approved' : 'rejected';
        if (clm.staffStatus === 'approved') {
          var itm = s.items.find(function(i){return i.id===clm.itemId;});
          if (itm) itm.status = 'resolved';
        }
        saveState(s);
      }
      return jsonRes(200, { claim: clm });
    }
    if (url === '/api/bud') {
      return jsonRes(200, { reply: 'Standalone offline preview is active. Run the full-stack server (npm run dev) with GEMINI_API_KEY configured to use live Gemini AI responses.' });
    }
    return jsonRes(404, { error: 'Not found' });
  };
})();
</script>`;

let html = indexHtml
  .replace(/<link rel="stylesheet"[^>]*>/, `<style>${css}</style>`)
  .replace(/<script type="module"[^>]*><\/script>/, `${standaloneShim}<script type="module">${js}</script>`);

fs.writeFileSync(outFile, html, 'utf8');
console.log(`Generated standalone single-file website at ${outFile} (${(Buffer.byteLength(html) / 1024).toFixed(1)} KB)`);
