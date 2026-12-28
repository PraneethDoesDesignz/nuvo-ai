import type { ResumeAdvice } from '../services/resume.service';
import { markerOf } from './applyRewrites';
import { type ResumeLabels, summaryOf } from './scoreResume';

/** One statement of the rewritten resume, numbered so the AI can point at it. */
export interface Unit {
  id: number;
  text: string;
  entry?: number;
  /** The original lines it covers, counted from 1. Added statements cover none. */
  start?: number;
  end: number;
}
export interface Revision {
  reply: string;
  changes: { id: number; text: string }[];
  added: { after: number; text: string }[];
  refused: number;
}

/** `text` keeps the line numbers of the original resume. */
export function unitsOf(text: string, labels: ResumeLabels, advice: ResumeAdvice): Unit[] {
  const lines = text.split('\n');
  const { bullets, roles, projects } = labels;
  const entries = [...roles, ...projects].sort((a, b) => a - b);
  const summary = summaryOf(lines);
  const units: Unit[] = [];
  const add = (unit: Unit) => {
    if (unit.text) units.push(unit);
  };
  const addedAfter = (line: number, entry?: number) =>
    (advice.added ?? []).forEach((item, i) => {
      if (item.after === line)
        add({ id: lines.length + 1 + i, text: withoutMarker(item.text), entry, end: line });
    });

  for (let n = 1; n <= lines.length; n++) {
    const edit = advice.edits.find((e) => e.start === n);
    const bullet = bullets.find((b) => b.start === n);
    const end = (edit ?? bullet ?? (summary?.start === n ? summary : { end: n })).end;
    const works = !!bullet || entries.includes(n);
    const entry = works ? entries.filter((line) => line <= n).at(-1) : undefined;
    const original = withoutMarker(lines.slice(n - 1, end).join(' '));
    add({ id: n, text: edit ? edit.rewrite : original, entry, start: n, end });
    addedAfter(end, entry);
    n = end;
  }
  // A removed heading must not leave its lines pointing at nothing.
  const ids = new Set(units.map((unit) => unit.id));
  return units.map((unit) => (ids.has(unit.entry!) ? unit : { ...unit, entry: undefined }));
}

const withoutMarker = (text: string) => text.slice(markerOf(text).length).trim();

/** Merges a chat reply into the rewrite, which stays a list of edits to the original resume. */
export function mergeRevision(
  text: string,
  advice: ResumeAdvice,
  units: Unit[],
  { changes, added }: Revision,
): Pick<ResumeAdvice, 'edits' | 'added'> {
  const lines = text.split('\n');
  const textOf = new Map(changes.map((change) => [change.id, change.text]));
  const changed = units.filter((unit) => unit.start && textOf.has(unit.id));
  const edits = [
    ...advice.edits.filter((edit) => !changed.some((unit) => unit.start === edit.start)),
    ...changed.map(({ id, start, end }) => ({
      start: start!,
      end,
      rewrite: textOf.get(id)!,
      note: '',
    })),
  ];
  // Every added line keeps the bullet and full stop its neighbours use.
  const like = (old: string, marker: string, written: string) =>
    marker + written + (old.trimEnd().endsWith('.') && !written.endsWith('.') ? '.' : '');
  const items = (advice.added ?? []).map((item, i) => {
    const id = lines.length + 1 + i;
    const written = textOf.get(id);
    if (written === undefined) return { id, ...item };
    const text = written && like(item.text, markerOf(item.text), written);
    return { id, after: item.after, text };
  });
  for (const { after, text: written } of added) {
    const unit = units.find((u) => u.id === after)!;
    const marker = markerOf(lines[(unit.start ?? unit.end) - 1]) || markerOf(lines[unit.end] ?? '');
    const isWork = !!marker || (!!unit.entry && unit.entry !== unit.id);
    const text = like(isWork ? lines[unit.end - 1] : '', marker, written);
    const at = items.findIndex((other) => other.id === after);
    // Straight after its original line, so before anything added there earlier.
    const first = items.findIndex((other) => other.after === unit.end);
    const place = at >= 0 ? at + 1 : first >= 0 ? first : items.length;
    items.splice(place, 0, { id: 0, after: unit.end, text });
  }
  return {
    edits,
    added: items.filter((item) => item.text).map(({ after, text }) => ({ after, text })),
  };
}

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** What really changed, worked out here so it never depends on what the AI says it did. */
export function changesMade({ changes, added, refused }: Revision) {
  const removed = changes.filter((change) => !change.text).length;
  const reworded = changes.length - removed;
  const parts = [
    reworded && `${count(reworded, 'line')} changed`,
    added.length && `${count(added.length, 'line')} added`,
    removed && `${count(removed, 'line')} removed`,
  ].filter(Boolean);
  const done = parts.length ? `${parts.join(', ')}.` : 'Nothing changed yet.';
  return refused
    ? `${done} ${count(refused, 'suggested change')} left out, because the wording added or dropped a fact.`
    : done;
}
