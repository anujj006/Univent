// Smoke test against a running API. Usage: node scripts/smoke.mjs
// Uses the seeded accounts (see APP_SEED_* settings).
const base = process.env.API_BASE ?? 'http://127.0.0.1:8080/api/v1';
const password = process.env.SEED_PASSWORD ?? 'Passw0rd123';

let failures = 0;

async function call(method, path, { token, body } = {}) {
  const response = await fetch(base + path, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { status: response.status, data };
}

function check(name, condition, detail = '') {
  if (condition) {
    console.log(`PASS ${name}`);
  } else {
    failures += 1;
    console.log(`FAIL ${name} ${detail}`);
  }
}

async function login(email) {
  const result = await call('POST', '/auth/login', { body: { email, password } });
  return result.data?.accessToken;
}

const health = await call('GET', '/health');
check('health', health.status === 200 && health.data?.db === 'UP', JSON.stringify(health.data));

const events = await call('GET', '/events?size=5');
check('public event list', events.status === 200 && Array.isArray(events.data?.content),
  `status ${events.status}`);
const event = events.data?.content?.[0];
check('seeded events exist', Boolean(event), 'no published events');

const studentToken = await login('student@univent.local');
check('student login', Boolean(studentToken));

const me = await call('GET', '/users/me', { token: studentToken });
check('current user', me.status === 200 && me.data?.email === 'student@univent.local', `status ${me.status}`);

const first = await call('POST', `/events/${event.id}/registrations`, { token: studentToken });
check('register for event', first.status === 201 || first.status === 409,
  `status ${first.status} ${JSON.stringify(first.data)}`);

const second = await call('POST', `/events/${event.id}/registrations`, { token: studentToken });
check('duplicate registration blocked', second.status === 409 && second.data?.code === 'ALREADY_REGISTERED',
  `status ${second.status} ${second.data?.code}`);

const registrationId = first.status === 201 ? first.data.id : second.data?.code ? null : null;
const mine = await call('GET', '/me/registrations', { token: studentToken });
check('my registrations', mine.status === 200 && Array.isArray(mine.data?.content), `status ${mine.status}`);
const myRegistration = mine.data?.content?.find((row) => row.event.id === event.id) ?? mine.data?.content?.[0];
check('registration appears in dashboard', Boolean(myRegistration), 'not found');

if (myRegistration) {
  const ticket = await call('GET', `/registrations/${myRegistration.id}/ticket`, { token: studentToken });
  check('ticket issued', ticket.status === 200 && typeof ticket.data?.token === 'string',
    `status ${ticket.status}`);
}

const studentToken2 = await login('student@univent.local');
const forbidden = await call('GET', '/admin/summary', { token: studentToken2 });
check('student blocked from admin', forbidden.status === 403, `status ${forbidden.status}`);

const adminToken = await login('admin@univent.local');
const summary = await call('GET', '/admin/summary', { token: adminToken });
check('admin summary', summary.status === 200 && summary.data?.events >= 4, `status ${summary.status}`);

const organizerToken = await login('organizer@univent.local');
const organizer = await call('GET', '/organizer/summary', { token: organizerToken });
check('organizer summary', organizer.status === 200 && Array.isArray(organizer.data),
  `status ${organizer.status}`);

const clubs = await call('POST', '/clubs', { token: studentToken2, body: { name: 'Smoke Club' } });
check('club creation needs admin', clubs.status === 403, `status ${clubs.status}`);

const checkIn = await call('POST', `/events/${event.id}/check-ins`,
  { token: organizerToken, body: { code: 'AAAAAAAA' } });
check('check-in checks the window', [400, 409].includes(checkIn.status), `status ${checkIn.status}`);

console.log(failures === 0 ? 'ALL CHECKS PASSED' : `${failures} CHECK(S) FAILED`);
process.exit(failures === 0 ? 0 : 1);
