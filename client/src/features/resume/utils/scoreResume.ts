/** Line numbers count from 1. The server returns this shape; see backend/server/labelResume.ts. */
export interface ResumeLabels {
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
  fixes: string[];
  /** The listed skills it is about. */
  skills?: string[];
}

export interface ResumeScore {
  total: number;
  areas: { name: string; points: number; max: number }[];
  gaps: Gap[];
  /** How many work lines, or skills, pass each check. */
  checks: { name: string; count: number; of: number }[];
  results: Record<'measured' | 'clear' | 'none', number>;
  skills: { name: string; shown: boolean }[];
}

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

const share = (list: boolean[]) => (list.length ? list.filter(Boolean).length / list.length : 0);

/** Pure: the same text and labels always give the same score. */
export function scoreResume(text: string, labels: ResumeLabels): ResumeScore {
  const lines = text.split('\n');
  const { roles, projects, education } = labels;
  const headings = new Set(lines.map(headingOf));
  const starts = [...roles, ...projects].sort((a, b) => a - b);
  const wholeResume: Gap[] = [];
  const lineGaps: Gap[] = [];
  const missing = (found: boolean, points: number, where: string, fix: string) => {
    if (!found) wholeResume.push({ where, points, fixes: [fix] });
    return found ? points : 0;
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

  let impact = 0;
  let clarity = 0;
  const passed = { length: 0, action: 0, tense: 0 };
  const results = { measured: 0, clear: 0, none: 0 };
  const each = bullets.length ? 1 / bullets.length : 0;
  for (const b of bullets) {
    const fixes: string[] = [];
    let lost = 0;
    const check = (value: number, points: number, fix: string) => {
      if (value === 1) return points * each;
      fixes.push(fix);
      lost += points * (1 - value) * each;
      return points * value * each;
    };
    results[b.result]++;
    impact += check(
      { measured: 1, clear: 0.5, none: 0 }[b.result],
      30,
      `${b.result === 'clear' ? 'I can see what changed here, but a number would make it stronger.' : 'This tells me what you did, but not what came of it.'} ${b.question || 'Add that if you know it.'}`,
    );
    const goodLength = b.words >= 6 && b.words <= 30;
    if (goodLength) passed.length++;
    clarity += check(
      goodLength ? 1 : 0,
      5,
      b.words < 6
        ? "It's very short, so I'd add a little more detail."
        : "It runs long, so I'd cut it to 30 words or fewer.",
    );
    if (b.startsWithAction) passed.action++;
    clarity += check(
      b.startsWithAction ? 1 : 0,
      5,
      "I'd open with an action verb, such as Built or Led.",
    );
    const siblings = bullets.filter((s) => s.entry === b.entry && s.tense !== 'other');
    const past = siblings.filter((s) => s.tense === 'past').length;
    const usual = past * 2 >= siblings.length ? 'past' : 'present';
    const sameTense = b.tense === 'other' || b.tense === usual;
    if (sameTense) passed.tense++;
    clarity += check(
      sameTense ? 1 : 0,
      5,
      `The other lines here use the ${usual} tense, so I'd match that.`,
    );
    if (fixes.length)
      lineGaps.push({
        where: b.entry ? lines[b.entry - 1].trim() : 'Your work',
        line: b.content,
        start: b.start,
        end: b.end,
        points: lost,
        fixes,
      });
  }
  if (!bullets.length)
    wholeResume.push({
      where: 'Jobs and projects',
      points: 45,
      fixes: [
        "I couldn't find any lines about what you did. Under each job or project, add one line for each piece of work.",
      ],
    });

  const worked = headings.has('work') || headings.has('projects');
  clarity += missing(
    worked,
    5 / 3,
    'Section headings',
    'I\'d add a standard heading such as "Experience" or "Projects", so software can find your work.',
  );
  clarity += missing(
    headings.has('education'),
    5 / 3,
    'Section headings',
    'I couldn\'t find an "Education" heading. Add one on its own line.',
  );
  clarity += missing(
    headings.has('skills'),
    5 / 3,
    'Section headings',
    'I couldn\'t find a "Skills" heading. Add one on its own line.',
  );

  const skills = listedSkills(lines);
  const evidence = [...bullets.map((b) => b.content), ...starts.map((n) => lines[n - 1])].join(
    '\n',
  );
  const unproven = skills.filter((skill) => !mentions(evidence, skill));
  const enough = Math.min(1, skills.length / ENOUGH_SKILLS);
  const skillPoints = skills.length ? 25 * enough * (1 - unproven.length / skills.length / 2) : 0;
  if (enough < 1)
    wholeResume.push({
      where: 'Skills section',
      points: 25 * (1 - enough),
      fixes: [
        skills.length
          ? `I found only ${skills.length} ${skills.length === 1 ? 'skill' : 'skills'}. List at least ${ENOUGH_SKILLS} that you really have.`
          : 'I couldn\'t find any skills. List them under a "Skills" heading, separated by commas.',
      ],
    });
  if (unproven.length)
    wholeResume.push({
      where: 'Skills section',
      points: 25 * enough - skillPoints,
      skills: unproven,
      fixes: [
        `You list ${unproven.length} ${unproven.length === 1 ? 'skill' : 'skills'} that I don't see in your work or projects. If you used any there, say so.`,
      ],
    });

  const dated = [...roles, ...education].map((n) =>
    YEAR.test(lines.slice(Math.max(0, n - 2), n + 2).join(' ')),
  );
  const undated = 1 - share(dated);
  const readable =
    5 + // The upload already proved that the text can be read.
    missing(
      [...headings].filter((h) => h && h !== 'other').length >= 2,
      5,
      'Section headings',
      "I couldn't find enough standard section headings. Put each one on its own line.",
    ) +
    5 * (1 - undated);
  if (undated)
    wholeResume.push({
      where: 'Jobs and education',
      points: 5 * undated,
      fixes: [
        "I couldn't find a year for every job and education entry. I'd add the missing ones.",
      ],
    });

  const complete =
    missing(
      EMAIL.test(text),
      2,
      'Contact details',
      "I couldn't find your email address, so I'd add it.",
    ) +
    missing(LINK.test(text), 2, 'Contact details', "I'd add a link to your portfolio or GitHub.") +
    missing(
      roles.length > 0,
      2,
      'Experience',
      "I couldn't find a job or internship. If you've had one, add it.",
    ) +
    missing(
      education.length > 0,
      2,
      'Education',
      "I couldn't find your education, so I'd add it.",
    ) +
    missing(projects.length > 0, 2, 'Projects', "I'd add a project that shows your skills.");

  const areas = [
    { name: 'Impact and results', points: impact, max: 30 },
    { name: 'Skills', points: skillPoints, max: 25 },
    { name: 'Clarity and structure', points: clarity, max: 20 },
    { name: 'Easy for software to read', points: readable, max: 15 },
    { name: 'Completeness', points: complete, max: 10 },
  ].map((area) => ({ ...area, points: Math.round(area.points) }));
  return {
    total: areas.reduce((sum, area) => sum + area.points, 0),
    areas,
    gaps: [...wholeResume, ...lineGaps].sort((a, b) => b.points - a.points),
    checks: [
      { name: 'Start with an action verb', count: passed.action, of: bullets.length },
      { name: 'Are a good length', count: passed.length, of: bullets.length },
      { name: 'Keep to one tense', count: passed.tense, of: bullets.length },
    ],
    results,
    skills: skills.map((name) => ({ name, shown: !unproven.includes(name) })),
  };
}
