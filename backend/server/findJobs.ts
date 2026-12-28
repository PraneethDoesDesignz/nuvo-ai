import { AiError } from './askAi.ts';

export interface Job {
  id: string;
  title: string;
  company: string;
  place: string;
  remote: boolean;
  salary: string;
  experience: string;
  skills: string[];
  posted: string;
  link: string;
}
export interface JobFilters {
  role: keyof typeof ROLES;
  /** 'india', 'remote-india', 'worldwide' or an Indian city. */
  place: string;
  offset: number;
}

const API = 'https://freehire.me/api/v1/jobs/search';
const PAGE = 50;
const ROLES = {
  development: { category: 'software_engineering,frontend,fullstack,mobile,backend' },
  // The design category also holds interior, fashion and mechanical design.
  design: {
    category: 'design',
    q: 'title:UX OR UI OR "product designer" OR "web designer" OR "visual designer"',
  },
};
const PLACES: Record<string, Record<string, string>> = {
  india: { countries: 'in' },
  'remote-india': { countries: 'in', work_mode: 'remote' },
  worldwide: { regions: 'global', work_mode: 'remote' },
};
const CITY = /^\p{L}[\p{L} .-]{1,40}$/u;
const TOO_SENIOR = /\b(senior|sr|lead|principal|staff|head|manager|director|architect|vp)\b/i;
const OTHER_DESIGN =
  /\b(interiors?|fashion|mechanical|civil|jewell?ery|textile|furniture|garment|tool|structural|architectural|rug)\b/i;

export function readJobFilters(body: Record<string, unknown> | null): JobFilters | null {
  const { role, place, offset = 0 } = body ?? {};
  if (typeof role !== 'string' || !Object.hasOwn(ROLES, role)) return null;
  if (typeof place !== 'string' || !(Object.hasOwn(PLACES, place) || CITY.test(place))) return null;
  if (!Number.isInteger(offset) || (offset as number) < 0 || (offset as number) > 5000) return null;
  return { role: role as JobFilters['role'], place, offset: offset as number };
}

export async function findJobs({ role, place, offset }: JobFilters) {
  const query = new URLSearchParams({
    ...ROLES[role],
    ...(PLACES[place] ?? { cities: place }),
    posted_within_days: '14',
    experience_years_max: '3',
    experience_include_unspecified: 'true',
    seniority_exclude: 'senior,lead,staff,principal,c_level',
    posting_language: 'en',
    sort: 'posted_at',
    order: 'desc',
    limit: `${PAGE}`,
    offset: `${offset}`,
  });
  let page: { data?: unknown; meta?: { total?: number } };
  try {
    const response = await fetch(`${API}?${query}`, {
      headers: { 'user-agent': 'personal-job-search/1.0' },
      signal: AbortSignal.timeout(20_000),
    });
    if (!response.ok) throw new Error(`${response.status}`);
    page = await response.json();
  } catch {
    throw new AiError(502, 'The job search service did not answer.');
  }
  const found = Array.isArray(page.data) ? page.data : [];
  const next = offset + PAGE;
  const total = page.meta?.total ?? 0;
  return { jobs: toJobs(found), total, next: next < total ? next : null };
}

const text = (value: unknown, most = 200) =>
  typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, most) : '';

/** Drops senior roles, other kinds of design and repeats. */
export function toJobs(found: any[]): Job[] {
  const seen = new Set<string>();
  return found.flatMap((raw) => {
    const id = text(raw?.public_slug);
    const title = text(raw?.title);
    const company = text(raw?.company);
    const key = `${title}|${company}`.toLowerCase();
    if (!id || !title || !company || seen.has(key)) return [];
    if (TOO_SENIOR.test(title) || OTHER_DESIGN.test(title)) return [];
    seen.add(key);
    const facts = raw.enrichment ?? {};
    const remote = raw.work_mode === 'remote';
    const link = text(raw.apply_url, 1000) || text(raw.url, 1000);
    return [
      {
        id,
        title,
        company,
        place: text(raw.location) || (remote ? 'Remote' : 'Place not listed'),
        remote,
        salary: salaryOf(facts),
        experience: Number.isInteger(facts.experience_years_min)
          ? facts.experience_years_min
            ? `${facts.experience_years_min}+ years`
            : 'No experience needed'
          : '',
        skills: (Array.isArray(raw.skills) ? raw.skills : [])
          .slice(0, 6)
          .map((s: unknown) => text(s, 40)),
        posted: Number.isNaN(Date.parse(raw.posted_at)) ? '' : raw.posted_at,
        link: /^https?:\/\//.test(link)
          ? link
          : `https://freehire.me/jobs/${encodeURIComponent(id)}`,
      },
    ];
  });
}

function salaryOf(facts: Record<string, unknown>) {
  const { salary_min: min, salary_max: max, salary_currency: currency } = facts;
  if (typeof currency !== 'string' || !/^[A-Z]{3}$/.test(currency)) return '';
  const amounts = [...new Set([min, max])].filter((n): n is number => typeof n === 'number');
  if (!amounts.length) return '';
  const locale = currency === 'INR' ? 'en-IN' : 'en-US';
  const money = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  });
  const period = typeof facts.salary_period === 'string' ? ` a ${facts.salary_period}` : '';
  return amounts.map((n) => money.format(n)).join(' to ') + period;
}
