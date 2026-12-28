import assert from 'node:assert/strict';
import { test } from 'node:test';
import { allowed, contactsIn, foundersIn, fromPost } from './findFounders.ts';
import { readJobFilters, toJobs } from './findJobs.ts';

test('job filters accept known roles and any city, and nothing else', () => {
  assert.ok(readJobFilters({ role: 'design', place: 'Hyderabad' }));
  assert.ok(readJobFilters({ role: 'development', place: 'worldwide', offset: 50 }));
  for (const bad of [
    null,
    { role: 'chef', place: 'india' },
    { role: 'toString', place: 'india' },
    { role: 'design', place: 'x&limit=1' },
    { role: 'design', place: 'india', offset: -1 },
  ])
    assert.equal(readJobFilters(bad), null);
});

test('jobs are cleaned: no senior roles, other design, repeats or unsafe links', () => {
  const raw = {
    public_slug: 'a',
    title: 'UI Designer',
    company: 'Acme',
    apply_url: 'javascript:alert(1)',
    enrichment: {
      salary_min: 400000,
      salary_max: 700000,
      salary_currency: 'INR',
      salary_period: 'year',
      experience_years_min: 0,
    },
  };
  const jobs = toJobs([
    raw,
    raw,
    { ...raw, title: 'Sr. UI Designer' },
    { ...raw, title: 'Interior Designer' },
    { ...raw, title: '' },
    null,
  ]);
  assert.equal(jobs.length, 1);
  assert.equal(jobs[0].link, 'https://freehire.me/jobs/a');
  assert.match(jobs[0].salary, /4,00,000 to .7,00,000 a year/);
  assert.equal(jobs[0].experience, 'No experience needed');
});

test('only founders who gave an email are taken from hiring posts', () => {
  const post = (text: string) => fromPost({ id: 1, text, created_at: '' });
  const good = post(
    "Acme | Engineer | REMOTE worldwide<p>I'm Asha Rao, founder of Acme. Write to asha [at] acme [dot] example",
  )!;
  assert.equal(good.person, 'Asha Rao');
  assert.equal(good.email, 'asha@acme.example');
  assert.equal(good.place, 'Remote, worldwide');
  assert.equal(post('Acme | Engineer | Remote<p>Write to jobs@acme.example'), null);
  assert.equal(post("Acme | Engineer<p>I'm Asha, founder of Acme."), null);
  assert.equal(post("CLOSED Acme | Engineer<p>I'm Asha, founder. asha@acme.example"), null);
});

test('websites give the founder or a shared contact, never another person', () => {
  const html = `<a href="mailto:ravi@acme.example">a</a><a href="mailto:hello@acme.example?x=1">b</a>
    <a href="mailto:asha@acme.example">c</a><a href="mailto:hello@other.example">d</a>
    <a href="tel:+91%2040%201234%205678">e</a>`;
  assert.deepEqual(contactsIn(html, 'Asha Rao', 'www.acme.example'), {
    email: 'asha@acme.example',
    phone: '+91 40 1234 5678',
  });
  assert.equal(contactsIn(html, 'Meera', 'acme.example').email, 'hello@acme.example');
  assert.equal(contactsIn(html.slice(0, 45), 'Meera', 'acme.example').email, '');
  assert.deepEqual(
    foundersIn(
      '{&quot;is_active&quot;:true,&quot;founder_bio&quot;:&quot;x&quot;,&quot;full_name&quot;:&quot;Asha Rao&quot;}',
    ),
    ['Asha Rao'],
  );
});

test('robots.txt is followed', () => {
  assert.equal(allowed('User-agent: *\nDisallow: /contact', '/contact-us'), false);
  assert.equal(allowed('User-agent: *\nDisallow:', '/'), true);
  assert.equal(allowed('User-agent: Bad\nDisallow: /\n\nUser-agent: *\nAllow: /', '/about'), true);
  assert.equal(allowed('', '/'), true);
});
