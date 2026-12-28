import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, beforeEach, test } from 'node:test';
import { createApp } from './app.ts';
import { addsFacts, parseAdvice } from './adviseResume.ts';
import { parseLabels } from './labelResume.ts';

const ORIGIN = 'https://app.example';
const token = (aal: string) =>
  ['h', Buffer.from(JSON.stringify({ aal })).toString('base64url'), 'good'].join('.');
const bullet = {
  start: 2,
  end: 3,
  result: 'none',
  startsWithAction: true,
  tense: 'past',
  question: 'What changed?',
};
const labels = { roles: [1], projects: [], education: [], bullets: [bullet] };

let replies: { status: number; content?: string }[];
let prompts: string[];
let stub: Server;
let app: Server;
let base: string;
const listen = async (server: Server) => {
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
};

before(async () => {
  stub = createServer(async (req, res) => {
    if (req.url === '/auth/v1/user')
      return res.writeHead(req.headers.authorization?.endsWith('.good') ? 200 : 401).end('{}');
    let body = '';
    for await (const chunk of req) body += chunk;
    prompts.push(JSON.parse(body).messages[1].content);
    const reply = replies.shift()!;
    res
      .writeHead(reply.status)
      .end(JSON.stringify({ choices: [{ message: { content: reply.content } }] }));
  });
  const url = await listen(stub);
  app = createApp('abc123', {
    supabaseUrl: url,
    publishableKey: 'k',
    groqUrl: url,
    groqKey: 'k',
    appOrigin: ORIGIN,
  });
  base = await listen(app);
});
after(() => {
  app.close();
  stub.close();
});
beforeEach(() => {
  prompts = [];
  replies = [{ status: 200, content: JSON.stringify(labels) }];
});

const post = (
  auth: string,
  body = JSON.stringify({ text: 'Job\n\nBuilt a\nthing' }),
  route = 'label-resume',
) => fetch(`${base}/ai/${route}`, { method: 'POST', headers: { authorization: auth }, body });

test('only a signed-in user with MFA can use the AI route', async () => {
  for (const auth of [
    '',
    'Bearer nonsense',
    `Bearer ${token('aal1')}`,
    `Bearer ${token('aal2').replace('good', 'forged')}`,
  ])
    assert.equal((await post(auth)).status, 401);
  assert.equal(prompts.length, 0);
});

test('labels come back, lines keep their numbers and only the app can read the reply', async () => {
  replies = [
    {
      status: 200,
      content: JSON.stringify({ ...labels, bullets: [{ ...bullet, start: 3, end: 4 }] }),
    },
  ];
  const res = await post(`Bearer ${token('aal2')}`);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('access-control-allow-origin'), ORIGIN);
  assert.equal(prompts[0], '<resume>\n1: Job\n3: Built a\n4: thing\n</resume>');
  assert.equal(((await res.json()) as typeof labels).bullets.length, 1);
});

test('an invalid reply is retried once, then reported', async () => {
  replies = [
    { status: 200, content: 'not json' },
    { status: 200, content: JSON.stringify(labels) },
  ];
  assert.equal((await post(`Bearer ${token('aal2')}`)).status, 200);
  replies = [{ status: 400 }, { status: 200, content: '{}' }];
  assert.equal((await post(`Bearer ${token('aal2')}`)).status, 502);
});

test('limits and bad input are reported', async () => {
  const auth = `Bearer ${token('aal2')}`;
  replies = [{ status: 429 }];
  assert.equal((await post(auth)).status, 429);
  assert.equal((await post(auth, 'x')).status, 400);
  assert.equal((await post(auth, JSON.stringify({ text: 'a'.repeat(101 * 1024) }))).status, 413);
});

test('labels outside the resume, too long or overlapping are dropped', () => {
  const lines = ['Job', 'Built a', 'thing', ''];
  const parse = (bullets: object[], roles: unknown[] = []) =>
    parseLabels(JSON.stringify({ ...labels, roles, bullets }), lines)!;
  assert.deepEqual(parse([], [1, 1, 4, 9, '2']).roles, [1]);
  assert.equal(parse([bullet, { ...bullet, start: 3 }]).bullets.length, 1);
  assert.equal(
    parse([
      { ...bullet, end: 9 },
      { ...bullet, result: 'great' },
    ]).bullets.length,
    0,
  );
});

test('advice needs the same sign-in, and lines that are in the resume', async () => {
  const advise = (auth: string, targets: unknown) =>
    post(auth, JSON.stringify({ text: 'Job\nMade a site', targets }), 'advise-resume');
  const target = { start: 2, end: 2, entry: 1, hint: 'No result.' };
  const auth = `Bearer ${token('aal2')}`;
  assert.equal((await advise(`Bearer ${token('aal1')}`, [target])).status, 401);
  for (const bad of [
    undefined,
    [],
    [{ ...target, end: 3 }],
    [{ ...target, hint: 1 }],
    [{ ...target, entry: 3 }],
  ])
    assert.equal((await advise(auth, bad)).status, 400);
  assert.equal(prompts.length, 0);

  const advice = {
    edits: [{ start: 2, end: 2, rewrite: 'Built a site', note: 'Who was it for?' }],
  };
  replies = [{ status: 200, content: JSON.stringify(advice) }];
  const res = await advise(auth, [target]);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), advice);
});

test('lines whose rewrite was refused are asked for once more', async () => {
  const text = 'Job\nMade a site\nFixed bugs';
  const targets = [2, 3].map((n) => ({ start: n, end: n, entry: 1, hint: 'Weak.' }));
  const reply = (...rewrites: [number, string][]) => ({
    status: 200,
    content: JSON.stringify({
      edits: rewrites.map(([start, rewrite]) => ({ start, rewrite, note: 'Why?' })),
    }),
  });
  const ask = async () => {
    const res = await post(
      `Bearer ${token('aal2')}`,
      JSON.stringify({ text, targets }),
      'advise-resume',
    );
    return ((await res.json()) as { edits: { rewrite: string }[] }).edits.map((e) => e.rewrite);
  };
  const first = reply([2, 'Built the site'], [3, 'Fixed 90 bugs']);
  replies = [first, reply([3, 'Found and fixed bugs'])];
  assert.deepEqual(await ask(), ['Built the site', 'Found and fixed bugs']);
  assert.match(prompts[1], /Rewrite these:\n3: Weak\.$/);
  replies = [first, { status: 429 }];
  assert.deepEqual(await ask(), ['Built the site']);
});

test('rewrites that add facts are dropped', () => {
  const lines = [
    'Trail Map',
    'Built maps in React for 40 users',
    'Fixed 12 bugs',
    'Shop',
    'Made a site in Vue',
  ];
  const targets = [
    { start: 2, end: 2, entry: 1, hint: '' },
    { start: 3, end: 3, entry: 1, hint: '' },
    { start: 5, end: 5, entry: 4, hint: '' },
  ].map((target) => ({ ...target, hasResult: false }));
  const parse = (rewrite: string) =>
    parseAdvice(
      JSON.stringify({ edits: [{ start: 3, rewrite, note: 'Which one was hardest?' }] }),
      lines,
      targets,
    );
  const good = 'Found and fixed 12 bugs in the React maps';
  assert.equal(parse(good)!.edits[0].rewrite, good);
  assert.equal(parse(`${good}, improving stability.`)!.edits[0].rewrite, good);
  assert.equal(parse(`${good}, catching regressions early`)!.edits[0].rewrite, good);
  assert.ok(parse('Tidied the maps, fixing 12 bugs')!.edits[0].rewrite.endsWith('12 bugs'));
  for (const invented of [
    'Fixed 12 bugs',
    'Cleared 15 bugs',
    'Cleared 12 bugs for 40 users',
    'Cleared twenty 13 bugs',
    'Cleared two bugs',
    'Cleared forty bugs',
    'Cleared 12 bugs in Angular',
    'Cleared 12 bugs in Vue',
    'Improved the maps by clearing 12 bugs',
    'Cleared 12 bugs for [who?]',
  ])
    assert.equal(parse(invented), null, invented);
  assert.ok(parse('Cleared twelve bugs'), 'twelve is 12');
  assert.equal(addsFacts('Cut time in React.', lines.join('\n')), false);
});

test('rewrites that lose a number, a tool or a stated result are dropped', () => {
  const lines = ['Job', '• Helped move 3 image libraries to Cloudflare, lowering hosting costs.'];
  const kept = (rewrite: string, hasResult = true) =>
    !!parseAdvice(JSON.stringify({ edits: [{ start: 2, rewrite, note: '' }] }), lines, [
      { start: 2, end: 2, entry: 1, hint: '', hasResult },
    ]);
  assert.ok(kept('Moved 3 image libraries to Cloudflare, lowering hosting costs'));
  assert.ok(!kept('Moved 3 image libraries, lowering hosting costs'));
  assert.ok(!kept('Moved image libraries to Cloudflare, lowering hosting costs'));
  assert.ok(!kept('Migrated 3 libraries to Cloudflare'));
  assert.ok(kept('Migrated 3 libraries to Cloudflare', false));
});
