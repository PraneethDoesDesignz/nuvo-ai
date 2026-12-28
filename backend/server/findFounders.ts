import { AiError } from './askAi.ts';

export interface Founder {
  id: string;
  person: string;
  company: string;
  about: string;
  place: string;
  india: boolean;
  remote: boolean;
  email: string;
  phone: string;
  /** Whether the founder gave these details, or they are the company's public ones. */
  contactOf: 'founder' | 'company';
  website: string;
  /** Where the details can be checked. */
  source: string;
  /** Why this person may answer, strongest first. */
  reasons: string[];
}
type Scored = Founder & { score: number };

const YC = 'https://yc-oss.github.io/api/companies/hiring.json';
const HN = 'https://hn.algolia.com/api/v1';
const THREADS = 3;
const REMOTE_STARTUPS = 40;
const AT_ONCE = 16;
const KEEP_MS = 24 * 60 * 60 * 1000;

let kept: { at: number; founders: Promise<Founder[]> } | undefined;

/** Reads about 80 public websites, so the list is kept for a day. It is never written to disk or logs. */
export function findFounders() {
  if (!kept || Date.now() - kept.at > KEEP_MS) {
    const founders = search();
    kept = { at: Date.now(), founders };
    founders.catch(() => (kept = undefined));
  }
  return kept.founders;
}

async function search(): Promise<Founder[]> {
  const results = await Promise.allSettled([fromHiringThreads(), fromStartups()]);
  const found = results.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
  if (!found.length) throw new AiError(502, 'The founder search did not answer.');
  const seen = new Set<string>();
  return found
    .sort((a, b) => b.score - a.score)
    .filter((f) => !seen.has(f.company.toLowerCase()) && seen.add(f.company.toLowerCase()))
    .map(({ score, ...founder }) => founder);
}

async function read(url: string, ms = 15_000) {
  const response = await fetch(url, {
    headers: { 'user-agent': 'personal-job-search/1.0' },
    signal: AbortSignal.timeout(ms),
  });
  if (!response.ok) throw new Error(`${response.status}`);
  return response.text();
}

async function fromHiringThreads() {
  const list = JSON.parse(
    await read(`${HN}/search_by_date?tags=story,author_whoishiring&hitsPerPage=${THREADS * 3}`),
  );
  const threads = list.hits
    .filter((h: { title: string }) => /who is hiring/i.test(h.title))
    .slice(0, THREADS);
  const pages = await Promise.all(
    threads.map(async (h: { objectID: string }) =>
      JSON.parse(await read(`${HN}/items/${h.objectID}`)),
    ),
  );
  return pages.flatMap((page) => page.children.flatMap((post: HiringPost) => fromPost(post) ?? []));
}

interface HiringPost {
  id: number;
  text: string | null;
  created_at: string;
}

const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
const FOUNDER = String.raw`(?:co-?founder|founder|CEO|CTO)`;
const WROTE_IT = new RegExp(String.raw`\bI(?:['’]?m| am)\b[^.\n]{0,60}\b${FOUNDER}\b`, 'i');
const NAMED = [
  /\bI(?:['’]?m| am)\s+(\p{Lu}[\p{L}'-]+(?: \p{Lu}[\p{L}'-]+)?)\s*[,(-]/u,
  /\b(\p{Lu}[\p{L}'-]+ \p{Lu}[\p{L}'-]+)\s*\((?:[^)]{0,20})(?:[Cc]o-?[Ff]ounder|[Ff]ounder|CEO|CTO)/u,
];

/** A hiring post counts only when a founder wrote it, or it names one, and it gives an email. */
export function fromPost(post: HiringPost): Scored | null {
  if (!post.text) return null;
  const text = plain(post.text)
    .replace(/\s*[[(]\s*at\s*[\])]\s*/gi, '@')
    .replace(/\s*[[(]\s*dot\s*[\])]\s*/gi, '.');
  const headline = text.split('\n')[0];
  if (/\b(closed|filled|no longer (hiring|accepting))\b/i.test(headline)) return null;
  const wroteIt = WROTE_IT.test(text);
  const person = NAMED.map((re) => re.exec(text)?.[1]).find(Boolean) ?? '';
  const email = bestEmail(text.match(EMAIL) ?? [], person);
  const parts = headline.split('|').map((part) => part.trim());
  const company = parts[0]
    .replace(/https?:\S+|\(.*?\)/g, '')
    .replace(/[\s:–-]+$/, '')
    .trim();
  if (!email || !(wroteIt || person) || parts.length < 2 || !company || company.length > 60)
    return null;
  const india = /\bindia\b|bengaluru|bangalore|hyderabad|mumbai|\bpune\b|chennai|delhi/i.test(text);
  const remote = /\bremote\b/i.test(headline);
  const worldwide = remote && /worldwide|anywhere|global/i.test(headline);
  const reasons = [
    wroteIt && 'Wrote the hiring post',
    'Gave this email for replies',
    india && 'Mentions India',
    worldwide && 'Hires from anywhere',
  ].filter((reason): reason is string => !!reason);
  return {
    id: `hn-${post.id}`,
    person,
    company,
    about: parts
      .slice(1)
      .join(', ')
      .replace(/https?:\S+/g, '')
      .slice(0, 200),
    place: worldwide ? 'Remote, worldwide' : remote ? 'Remote' : 'See the post',
    india,
    remote,
    email,
    phone: '',
    contactOf: isTheirs(email, person) ? 'founder' : 'company',
    website: /https?:\/\/[^\s)]+/.exec(text)?.[0] ?? '',
    source: `https://news.ycombinator.com/item?id=${post.id}`,
    reasons,
    score: (wroteIt ? 4 : 1) + 2 + (india ? 2 : 0) + (worldwide ? 1 : 0),
  };
}

interface Startup {
  slug: string;
  name: string;
  website: string;
  one_liner: string;
  all_locations: string;
  regions: string[];
  team_size: number | null;
  status: string;
  launched_at: number;
  url: string;
}

async function fromStartups() {
  const all: Startup[] = JSON.parse(await read(YC));
  const small = all.filter(
    (s) => s.status === 'Active' && s.team_size && s.team_size <= 50 && isPublicSite(s.website),
  );
  const inIndia = (s: Startup) => s.regions.includes('India');
  const remote = small
    .filter((s) => !inIndia(s) && s.team_size! <= 20 && s.regions.includes('Fully Remote'))
    .sort((a, b) => b.launched_at - a.launched_at)
    .slice(0, REMOTE_STARTUPS);
  const queue = [...small.filter(inIndia), ...remote];
  const found: Scored[] = [];
  await Promise.all(
    Array.from({ length: AT_ONCE }, async () => {
      for (let s = queue.shift(); s; s = queue.shift()) {
        const founder = await fromStartup(s).catch(() => null);
        if (founder) found.push(founder);
      }
    }),
  );
  return found;
}

const isPublicSite = (url: string) =>
  URL.canParse(url) &&
  /^https?:$/.test(new URL(url).protocol) &&
  /\.[a-z]{2,}$/i.test(new URL(url).hostname);

async function fromStartup(s: Startup): Promise<Scored | null> {
  const page = async (path: string) => read(new URL(path, s.website).href, 8000).catch(() => '');
  const [profile, robots] = await Promise.all([
    read(`https://www.ycombinator.com/companies/${encodeURIComponent(s.slug)}`),
    page('/robots.txt'),
  ]);
  const person = foundersIn(profile)[0] ?? '';
  const paths = ['/', '/contact', '/contact-us', '/about'].filter((path) => allowed(robots, path));
  const html = (await Promise.all(paths.map(page))).join('\n');
  const { email, phone } = contactsIn(html, person, new URL(s.website).hostname);
  if (!email && !phone) return null;
  const india = s.regions.includes('India');
  const own = !!email && isTheirs(email, person);
  const reasons = [
    own && "The founder's own email",
    s.team_size! <= 10 && `Team of ${s.team_size}`,
    phone && 'Lists a phone number',
    india && 'Based in India',
    'Hiring now',
  ].filter((reason): reason is string => !!reason);
  return {
    id: `yc-${s.slug}`,
    person,
    company: s.name,
    about: s.one_liner ?? '',
    place: s.all_locations || (s.regions.includes('Fully Remote') ? 'Remote' : ''),
    india,
    remote: s.regions.some((r) => /remote/i.test(r)),
    email,
    phone,
    contactOf: own ? 'founder' : 'company',
    website: s.website,
    source: s.url,
    reasons,
    score: (own ? 3 : 0) + (s.team_size! <= 10 ? 2 : 0) + (phone ? 1 : 0) + (india ? 2 : 0),
  };
}

/** Active founders named on a Y Combinator company page. */
export function foundersIn(html: string) {
  const text = html.replace(/&quot;/g, '"').replace(/&amp;/g, '&');
  return [...text.matchAll(/"is_active":true,[^{}]*?"full_name":("(?:[^"\\]|\\.)*")/g)].map(
    ([, name]) => JSON.parse(name) as string,
  );
}

const SHARED = [
  'founders?',
  'hello',
  'hi',
  'hey',
  'careers?',
  'jobs?',
  'hiring',
  'hr',
  'talent',
  'team',
  'contact',
  'info',
];
const isTheirs = (email: string, person: string) => {
  const first = person.toLowerCase().split(' ')[0];
  return first.length > 2 && email.toLowerCase().split('@')[0].includes(first);
};

/** The founder's address, else a shared one. Other people's addresses are never used. */
function bestEmail(emails: string[], person: string) {
  const rank = (email: string) => {
    if (isTheirs(email, person)) return 0;
    const at = SHARED.findIndex((name) => new RegExp(`^${name}([+._-].*)?@`, 'i').test(email));
    return at < 0 ? Infinity : at + 1;
  };
  const usable = emails.filter((e) => !/@(example|sentry|email)\./i.test(e));
  return usable.filter((e) => rank(e) < Infinity).sort((a, b) => rank(a) - rank(b))[0] ?? '';
}

/** Only what a company puts on its own site as a link to write to or call. */
export function contactsIn(html: string, person: string, host: string) {
  const domain = host.replace(/^www\./, '');
  const links = [...html.matchAll(/href=["'](mailto|tel):([^"'?]+)/gi)].map(([, kind, value]) => ({
    kind: kind.toLowerCase(),
    value: decode(value).trim(),
  }));
  const emails = links
    .filter((l) => l.kind === 'mailto' && l.value.toLowerCase().endsWith(`@${domain}`))
    .map((l) => l.value);
  const phone = links
    .filter((l) => l.kind === 'tel')
    .map((l) => l.value.replace(/[^\d+ ()-]/g, ''))
    .find((number) => /^\d{8,15}$/.test(number.replace(/\D/g, '')));
  return { email: bestEmail(emails, person), phone: phone ?? '' };
}

const decode = (value: string) => {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
};

/** Follows the rules a site gives to every robot. */
export function allowed(robots: string, path: string) {
  let forAll = false;
  let naming = false;
  for (const line of robots.split('\n')) {
    const [, key, value] = /^\s*([\w-]+)\s*:\s*([^#\s]*)/.exec(line) ?? [];
    if (!key) continue;
    if (/^user-agent$/i.test(key)) {
      forAll = value === '*' || (naming && forAll);
      naming = true;
      continue;
    }
    naming = false;
    if (forAll && /^disallow$/i.test(key) && value && path.startsWith(value)) return false;
  }
  return true;
}

const plain = (html: string) =>
  html
    .replace(/<p>/g, '\n')
    .replace(/<a [^>]*href="([^"]*)"[^>]*>.*?<\/a>/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/&#x2F;/g, '/')
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&gt;/g, '>')
    .replace(/&lt;/g, '<')
    .replace(/&amp;/g, '&');
