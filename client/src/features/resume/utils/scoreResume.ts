/** Line numbers count from 1. The server returns this shape; see backend/server/labelResume.ts. */
export interface ResumeLabels {
  /** The rules the results were judged by. Missing on the first, easier ones. */
  rules?: number;
  roles: number[];
  projects: number[];
  education: number[];
  bullets: {
    start: number;
    end: number;
    result: 'measured' | 'clear' | 'none';
    startsWithAction: boolean;
    tense: 'past' | 'present' | 'other';
    question: string;
  }[];
}

export interface Gap {
  /** The part of the resume to change. */
  where: string;
  /** The resume line it is about. Missing when the gap is about the whole resume. */
  line?: string;
  /** Its line numbers, counted from 1. */
  start?: number;
  end?: number;
  points: number;
  /** "wording" can be fixed with what the resume says. Only the person knows a missing "fact". */
  needs: 'wording' | 'fact';
  fixes: string[];
  /** The listed skills it is about. */
  skills?: string[];
}

export interface ResumeScore {
  total: number;
  areas: { name: string; points: number; max: number }[];
  gaps: Gap[];
  /** Points still to gain from better wording, and from facts only the person knows. With `total` they make 100. */
  reach: Record<Gap['needs'], number>;
  /** How many work lines, or skills, pass each check. */
  checks: { name: string; count: number; of: number }[];
  results: Record<'measured' | 'clear' | 'none', number>;
  skills: { name: string; shown: boolean }[];
}

/** Raise this when the server judges results differently, so old judgements are not mixed in. */
export const RULES = 2;

const HEADINGS = {
  work: /^((work|professional|relevant) )?(experience|employment|history)$|^(work|employment) history$|^internships?$/i,
  projects: /^((personal|selected|key|academic|side) )?projects$/i,
  education: /^(education|academics?|qualifications)( background)?$/i,
  skills: /^((technical|key|core|professional) )?(skills|competencies)( (and|&) \w+)?$/i,
  other:
    /^(professional )?(summary|profile|about( me)?|objective)$|^(certifications?|certificates|awards|achievements|languages|interests|hobbies|publications|volunteering|references|contact)$/i,
};
/** The lines of the opening summary, counted from 1. */
export function summaryOf(lines: string[]) {
  const heading = lines.findIndex((line) =>
    /^(professional )?(summary|profile|about( me)?|objective)[:\s]*$/i.test(line.trim()),
  );
  if (heading < 0) return null;
  const next = lines.findIndex((line, i) => i > heading && headingOf(line));
  let end = next < 0 ? lines.length : next;
  while (end > heading + 1 && !lines[end - 1].trim()) end--;
  let start = heading + 2;
  while (start < end && !lines[start - 1].trim()) start++;
  return start <= end ? { start, end } : null;
}

const EMAIL = /[\w.+-]+@[\w-]+\.[\w.-]+/;
const LINK = /https?:\/\/|www\.|github|gitlab|portfolio|behance|dribbble/i;
const YEAR = /\b(19|20)\d{2}\b/;
const ENOUGH_SKILLS = 8;
const ENOUGH_LINES = 2;
/** Full points for achievements need a result in this share of the lines. */
const ENOUGH_RESULTS = 2 / 3;

export function headingOf(line: string) {
  const text = line.replace(/[:\s]+$/, '').trim();
  return (Object.keys(HEADINGS) as (keyof typeof HEADINGS)[]).find((k) => HEADINGS[k].test(text));
}

export function listedSkills(lines: string[]) {
  const start = lines.findIndex((line) => headingOf(line) === 'skills');
  if (start < 0) return [];
  const length = lines.slice(start + 1).findIndex((line) => headingOf(line));
  const section = lines.slice(start + 1, length < 0 ? undefined : start + 1 + length);
  const skills = section
    .flatMap((line) => line.replace(/^[^:]{1,40}:/, '').split(/[,;|•·●▪]|\s[-–—]\s/))
    .map((skill) => skill.replace(/^[-–—*\s]+|[.\s]+$/g, ''))
    .filter((skill) => skill.length > 0 && skill.length <= 40 && skill.split(' ').length <= 4);
  return [...new Map(skills.map((skill) => [skill.toLowerCase(), skill])).values()];
}

function mentions(text: string, skill: string) {
  const name = skill
    .replace(/\.js$|\(.*\)/gi, '')
    .trim()
    .replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return !!name && new RegExp(`(?<![\\w])${name}(?![\\w+#])`, 'i').test(text);
}

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const share = (list: boolean[]) => (list.length ? list.filter(Boolean).length / list.length : 0);

/** Pure: the same text and labels always give the same score. Every point lost belongs to a gap. */
export function scoreResume(text: string, labels: ResumeLabels): ResumeScore {
  const lines = text.split('\n');
  const { roles, projects, education } = labels;
  const headings = new Set(lines.map(headingOf));
  const starts = [...roles, ...projects].sort((a, b) => a - b);
  const wholeResume: Gap[] = [];
  const lineGaps: Gap[] = [];
  const reach = { wording: 0, fact: 0 };
  const addGap = (needs: Gap['needs'], points: number, where: string, fix: string) => {
    if (points <= 0) return;
    reach[needs] += points;
    wholeResume.push({ where, points, needs, fixes: [fix] });
  };

  const bullets = labels.bullets.map((b) => {
    const content = lines
      .slice(b.start - 1, b.end)
      .join(' ')
      .replace(/^[\s•●▪*–-]+/, '')
      .trim();
    return {
      ...b,
      content,
      words: content.split(/\s+/).filter((word) => /\w/.test(word)).length,
      // The model can call a result measured only when the line has a number.
      result: b.result === 'measured' && !/\d/.test(content) ? ('clear' as const) : b.result,
      entry: starts.filter((line) => line <= b.start).at(-1),
    };
  });
  type Line = (typeof bullets)[number];
  const hasResult = (b: Line) => b.result !== 'none';
  const linesOf = (entry: number) => bullets.filter((b) => b.entry === entry);
  const nameOf = (entry: number) => lines[entry - 1].trim();
  const skills = listedSkills(lines);
  const evidence = [...bullets.map((b) => b.content), ...starts.map(nameOf)].join('\n');
  const unproven = skills.filter((skill) => !mentions(evidence, skill));

  const isProject = (b: Line) => projects.includes(b.entry!);
  const projectLines = bullets.filter(isProject);
  const jobLines = bullets.filter((b) => !isProject(b));

  const thin = roles.filter((entry) => linesOf(entry).length < ENOUGH_LINES);
  const plainProjects = projects.filter(
    (entry) =>
      !skills.some((skill) =>
        mentions([nameOf(entry), ...linesOf(entry).map((b) => b.content)].join('\n'), skill),
      ),
  );
  const worked = roles.length || jobLines.length;
  const experience = worked
    ? 20 * share(jobLines.map(hasResult)) + 5 * share(roles.map((entry) => !thin.includes(entry)))
    : 0;
  const described = projects.length
    ? 10 * share(projectLines.map(hasResult)) +
      5 * share(projects.map((entry) => !plainProjects.includes(entry)))
    : 0;
  const achieved = 15 * Math.min(1, share(bullets.map(hasResult)) / ENOUGH_RESULTS);
  const tasks = bullets.filter((b) => !hasResult(b)).length;

  const passed = { length: 0, action: 0, tense: 0 };
  const results = { measured: 0, clear: 0, none: 0 };
  let clarity = 0;
  for (const b of bullets) {
    const facts: string[] = [];
    const wording: string[] = [];
    let factPoints = 0;
    results[b.result]++;
    if (!hasResult(b)) {
      facts.push(
        `This tells me what you did, but not what came of it. ${b.question || 'Add that if you know it. It need not be a number.'}`,
      );
      factPoints += isProject(b) ? 10 / projectLines.length : 20 / jobLines.length;
      factPoints += (15 - achieved) / tasks;
    }
    const each = 1 / bullets.length;
    let wordingPoints = 0;
    const check = (name: keyof typeof passed, passes: boolean, points: number, fix: string) => {
      if (passes) {
        passed[name]++;
        clarity += points * each;
      } else {
        wording.push(fix);
        wordingPoints += points * each;
      }
    };
    check(
      'length',
      b.words >= 6 && b.words <= 30,
      4,
      b.words < 6
        ? "It's very short, so I'd add a little more detail."
        : "It runs long, so I'd cut it to 30 words or fewer.",
    );
    check('action', b.startsWithAction, 3, "I'd open with an action verb, such as Built or Led.");
    const siblings = bullets.filter((s) => s.entry === b.entry && s.tense !== 'other');
    const past = siblings.filter((s) => s.tense === 'past').length;
    const usual = past * 2 >= siblings.length ? 'past' : 'present';
    check(
      'tense',
      b.tense === 'other' || b.tense === usual,
      3,
      `The other lines here use the ${usual} tense, so I'd match that.`,
    );
    reach.fact += factPoints;
    reach.wording += wordingPoints;
    if (facts.length || wording.length)
      lineGaps.push({
        where: b.entry ? nameOf(b.entry) : 'Your work',
        line: b.content,
        start: b.start,
        end: b.end,
        points: factPoints + wordingPoints,
        needs: facts.length ? 'fact' : 'wording',
        fixes: [...facts, ...wording],
      });
  }

  if (!worked)
    addGap(
      'fact',
      25,
      'Experience',
      "I couldn't find a job or internship. If you've had one, add it.",
    );
  if (!projects.length) addGap('fact', 15, 'Projects', "I'd add a project that shows your skills.");
  if (!bullets.length)
    addGap(
      'fact',
      25,
      'Jobs and projects',
      "I couldn't find any lines about what you did. Under each job or project, add one line for each piece of work.",
    );
  if (roles.length && !jobLines.length)
    addGap(
      'fact',
      20,
      'Experience',
      'Your jobs have no lines about your work yet. Say what you did and what came of it.',
    );
  if (!roles.length && jobLines.length)
    addGap(
      'fact',
      5,
      'Experience',
      "I couldn't tell which job some lines belong to. Put the job title, company and years above them.",
    );
  if (projects.length && !projectLines.length)
    addGap(
      'fact',
      10,
      'Projects',
      'Your projects have no lines about them yet. Say what each one does and who it is for.',
    );
  for (const entry of thin)
    addGap(
      'fact',
      5 / roles.length,
      nameOf(entry),
      `I'd describe at least ${ENOUGH_LINES} pieces of work here.`,
    );
  for (const entry of plainProjects)
    addGap(
      'fact',
      5 / projects.length,
      nameOf(entry),
      "I don't see any of your listed skills here. Which tools did you use?",
    );

  const enough = Math.min(1, skills.length / ENOUGH_SKILLS);
  const skillPoints = skills.length ? 20 * enough * (1 - unproven.length / skills.length / 2) : 0;
  addGap(
    'fact',
    20 * (1 - enough),
    'Skills section',
    skills.length
      ? `I found only ${count(skills.length, 'skill')}. List at least ${ENOUGH_SKILLS} that you really have.`
      : 'I couldn\'t find any skills. List them under a "Skills" heading, separated by commas.',
  );
  if (unproven.length) {
    addGap(
      'fact',
      20 * enough - skillPoints,
      'Skills section',
      `You list ${count(unproven.length, 'skill')} that I don't see in your work or projects. If you used any there, say so.`,
    );
    wholeResume.at(-1)!.skills = unproven;
  }

  /** Checks that pass or fail as a whole. */
  const tally = (
    checks: {
      ok: boolean | number;
      points: number;
      needs: Gap['needs'];
      where: string;
      fix: string;
    }[],
  ) =>
    checks.reduce((points, { ok, points: worth, needs, where, fix }) => {
      const got = worth * Number(ok);
      addGap(needs, worth - got, where, fix);
      return points + got;
    }, 0);
  const heading = (ok: boolean, name: string) => ({
    ok,
    points: 2,
    needs: 'wording' as const,
    where: 'Section headings',
    fix: `I couldn't find ${/^[AEIOU]/.test(name) ? 'an' : 'a'} "${name}" heading. Add one on its own line.`,
  });
  const dated = [...roles, ...education].map((n) =>
    YEAR.test(lines.slice(Math.max(0, n - 2), n + 2).join(' ')),
  );
  // The upload already proved that the text can be read.
  const software =
    2 +
    tally([
      heading(headings.has('work') || headings.has('projects'), 'Experience'),
      heading(headings.has('education'), 'Education'),
      heading(headings.has('skills'), 'Skills'),
      {
        ok: share(dated),
        points: 2,
        needs: 'fact',
        where: 'Jobs and education',
        fix: "I couldn't find a year for every job and education entry. I'd add the missing ones.",
      },
    ]);
  const structure = tally([
    {
      ok: !!summaryOf(lines),
      points: 1,
      needs: 'fact',
      where: 'Summary',
      fix: 'I\'d add a "Summary" heading at the top, with two or three sentences on what you do and your best work.',
    },
    {
      ok: education.length > 0,
      points: 1,
      needs: 'fact',
      where: 'Education',
      fix: "I couldn't find your education, so I'd add it.",
    },
    {
      ok: EMAIL.test(text),
      points: 1.5,
      needs: 'fact',
      where: 'Contact details',
      fix: "I couldn't find your email address, so I'd add it.",
    },
    {
      ok: LINK.test(text),
      points: 1.5,
      needs: 'fact',
      where: 'Contact details',
      fix: "I'd add a link to your portfolio or GitHub.",
    },
  ]);

  const areas = [
    { name: 'Experience and impact', points: experience, max: 25 },
    { name: 'Technical skills', points: skillPoints, max: 20 },
    { name: 'Project descriptions', points: described, max: 15 },
    { name: 'Achievements and results', points: achieved, max: 15 },
    { name: 'Clarity', points: clarity, max: 10 },
    { name: 'Easy for software to read', points: software, max: 10 },
    { name: 'Structure', points: structure, max: 5 },
  ].map((area) => ({ ...area, points: Math.round(area.points) }));
  const total = areas.reduce((sum, area) => sum + area.points, 0);
  const lost = reach.wording + reach.fact;
  // Split from the rounded total, because rounding these on their own can pass 100.
  const wording = lost ? Math.round(((100 - total) * reach.wording) / lost) : 0;
  return {
    total,
    areas,
    gaps: [...wholeResume, ...lineGaps].sort((a, b) => b.points - a.points),
    reach: { wording, fact: 100 - total - wording },
    checks: [
      { name: 'Start with an action verb', count: passed.action, of: bullets.length },
      { name: 'Are a good length', count: passed.length, of: bullets.length },
      { name: 'Keep to one tense', count: passed.tense, of: bullets.length },
    ],
    results,
    skills: skills.map((name) => ({ name, shown: !unproven.includes(name) })),
  };
}
