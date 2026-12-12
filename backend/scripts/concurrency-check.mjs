// Proves the capacity and duplicate check-in rules against a running API.
// Usage: node scripts/concurrency-check.mjs
const base = process.env.API_BASE ?? 'http://127.0.0.1:8080/api/v1';
const password = process.env.SEED_PASSWORD ?? 'Passw0rd123';

let failures = 0;
function check(name, condition, detail = '') {
  if (condition) {
    console.log(`PASS ${name}`);
  } else {
    failures += 1;
    console.log(`FAIL ${name} ${detail}`);
  }
}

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

async function login(email) {
  const result = await call('POST', '/auth/login', { body: { email, password } });
  return result.data.accessToken;
}

const organizerToken = await login('organizer@univent.local');
const studentToken = await login('student@univent.local');
const secondStudent = await call('POST', '/auth/register', {
  body: { fullName: 'Race Student', email: `race${Date.now()}@univent.local`, password },
});
const raceToken = secondStudent.data.accessToken;

const summary = await call('GET', '/organizer/summary', { token: organizerToken });
const clubId = summary.data[0].id;

const now = Date.now();
const created = await call('POST', `/clubs/${clubId}/events`, {
  token: organizerToken,
  body: {
    title: `Capacity race ${now}`,
    description: 'Automated check',
    location: 'Test lab',
    startAt: new Date(now + 30 * 60 * 1000).toISOString(),
    endAt: new Date(now + 120 * 60 * 1000).toISOString(),
    registrationCloseAt: new Date(now + 20 * 60 * 1000).toISOString(),
    capacity: 1,
  },
});
check('organizer creates draft', created.status === 201, `status ${created.status}`);
const eventId = created.data.id;

const published = await call('POST', `/events/${eventId}/publish`, { token: organizerToken });
check('draft publishes', published.status === 200 && published.data.status === 'PUBLISHED',
  `status ${published.status}`);

const [a, b] = await Promise.all([
  call('POST', `/events/${eventId}/registrations`, { token: studentToken }),
  call('POST', `/events/${eventId}/registrations`, { token: raceToken }),
]);
const statuses = [a.status, b.status].sort();
check('one seat, two parallel requests: exactly one wins', statuses[0] === 201 && statuses[1] === 409,
  `statuses ${a.status}/${b.status}`);
const loser = a.status === 409 ? a : b;
check('loser gets EVENT_FULL', loser.data?.code === 'EVENT_FULL', `code ${loser.data?.code}`);

const detail = await call('GET', `/events/${eventId}`);
check('event is full and consistent', detail.data?.confirmedCount === 1 && detail.data?.seatsLeft === 0,
  JSON.stringify({ count: detail.data?.confirmedCount, left: detail.data?.seatsLeft }));

const winnerToken = a.status === 201 ? studentToken : raceToken;
const mine = await call('GET', '/me/registrations', { token: winnerToken });
const registration = mine.data.content.find((row) => row.event.id === eventId);
check('winner has the registration', Boolean(registration));

const ticket = await call('GET', `/registrations/${registration.id}/ticket`, { token: winnerToken });
check('winner gets a ticket', ticket.status === 200 && Boolean(ticket.data?.token), `status ${ticket.status}`);

const firstScan = await call('POST', `/events/${eventId}/check-ins`,
  { token: organizerToken, body: { token: ticket.data.token } });
check('first scan checks in', firstScan.status === 200 && firstScan.data?.participant?.attended === true,
  `status ${firstScan.status}`);

const secondScan = await call('POST', `/events/${eventId}/check-ins`,
  { token: organizerToken, body: { token: ticket.data.token } });
check('second scan is rejected', secondScan.status === 409 && secondScan.data?.code === 'ALREADY_CHECKED_IN',
  `status ${secondScan.status} ${secondScan.data?.code}`);

const stats = await call('GET', `/events/${eventId}/attendance/stats`, { token: organizerToken });
check('stats show one registration and one attendance',
  stats.data?.registered === 1 && stats.data?.attended === 1, JSON.stringify(stats.data));

const foreignEvent = await call('GET', '/events?size=1');
const otherEvent = foreignEvent.data.content.find((row) => row.id !== eventId);
if (otherEvent) {
  const wrongEvent = await call('POST', `/events/${otherEvent.id}/check-ins`,
    { token: organizerToken, body: { token: ticket.data.token } });
  check('ticket for another event is rejected', [400, 409].includes(wrongEvent.status),
    `status ${wrongEvent.status} ${wrongEvent.data?.code}`);
}

const cancelled = await call('POST', `/events/${eventId}/cancel`, {
  token: organizerToken,
  body: { reason: 'Automated check cleanup' },
});
check('test event cancels cleanly', cancelled.status === 200 && cancelled.data.status === 'CANCELLED',
  `status ${cancelled.status}`);

console.log(failures === 0 ? 'ALL CHECKS PASSED' : `${failures} CHECK(S) FAILED`);
process.exit(failures === 0 ? 0 : 1);
