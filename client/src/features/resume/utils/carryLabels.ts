import type { ResumeLabels } from './scoreResume';

type Bullet = ResumeLabels['bullets'][number];
type Kind = 'roles' | 'projects' | 'education';

/** A resume the person has checked, with the rewrite they were shown for it. */
export interface CheckedResume {
  text: string;
  labels: ResumeLabels;
  edits: { start: number; rewrite: string }[];
}

const KINDS: Kind[] = ['roles', 'projects', 'education'];
const RESULTS = ['none', 'clear', 'measured'];

const plain = (text: string) =>
  text
    .replace(/^[\s•●▪*–-]+|[.\s]+$/g, '')
    .replace(/\s+/g, ' ')
    .toLowerCase();

const better = (a: Bullet, b: Bullet): Bullet => {
  const [best, other] = RESULTS.indexOf(b.result) > RESULTS.indexOf(a.result) ? [b, a] : [a, b];
  return { ...best, startsWithAction: best.startsWithAction || other.startsWithAction };
};

/**
 * The AI can judge the same words differently each time. A line that was already judged keeps
 * that judgement, and a NuvoAI rewrite never counts for less than the line it replaced.
 * `earlier` is oldest first.
 */
export function carryLabels(
  text: string,
  fresh: ResumeLabels,
  earlier: CheckedResume[],
): ResumeLabels {
  const kinds = new Map<string, Kind>();
  const judged = new Map<string, Bullet>();
  const atLeast = new Map<string, Bullet>();

  for (const { text: oldText, labels, edits } of earlier) {
    const lines = oldText.split('\n');
    for (const kind of KINDS) for (const n of labels[kind]) kinds.set(plain(lines[n - 1]), kind);
    for (const bullet of labels.bullets) {
      const key = plain(lines.slice(bullet.start - 1, bullet.end).join(' '));
      const floor = atLeast.get(key);
      const known = judged.get(key) ?? (floor ? better(bullet, floor) : bullet);
      judged.set(key, known);
      const edit = edits.find((e) => e.start === bullet.start);
      if (edit) atLeast.set(plain(edit.rewrite), known);
    }
  }

  const lines = text.split('\n');
  const kindOf = (n: number) => kinds.get(plain(lines[n - 1]));
  const listed = (kind: Kind) =>
    lines.flatMap((line, i) => {
      const known = line.trim() ? kindOf(i + 1) : undefined;
      return (known ? known === kind : fresh[kind].includes(i + 1)) ? [i + 1] : [];
    });
  const bullets = fresh.bullets
    .filter((b) => b.start !== b.end || !kindOf(b.start))
    .map((bullet) => {
      const key = plain(lines.slice(bullet.start - 1, bullet.end).join(' '));
      const floor = atLeast.get(key);
      const known = judged.get(key) ?? (floor ? better(bullet, floor) : bullet);
      return { ...known, start: bullet.start, end: bullet.end };
    });
  lines.forEach((line, i) => {
    const n = i + 1;
    const key = plain(line);
    const known = key ? (judged.get(key) ?? atLeast.get(key)) : undefined;
    if (known && !bullets.some((b) => b.start <= n && n <= b.end))
      bullets.push({ ...known, start: n, end: n });
  });
  return {
    roles: listed('roles'),
    projects: listed('projects'),
    education: listed('education'),
    bullets: bullets.sort((a, b) => a.start - b.start),
  };
}
