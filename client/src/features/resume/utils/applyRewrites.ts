export const markerOf = (line: string) => /^[\s•●▪*–-]*/.exec(line)![0];

/**
 * Puts each rewrite in place of its lines, counted from 1, and leaves the rest of the resume
 * alone. An empty rewrite removes its lines. Added lines go after the line they name.
 */
export function applyRewrites(
  text: string,
  edits: { start: number; end: number; rewrite: string }[],
  added: { after: number; text: string }[] = [],
) {
  const lines = text.split('\n');
  const result: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const edit = edits.find((e) => e.start === i + 1);
    if (!edit) result.push(lines[i]);
    else {
      const stop = lines[edit.end - 1].trimEnd().endsWith('.') && !edit.rewrite.endsWith('.');
      if (edit.rewrite) result.push(markerOf(lines[i]) + edit.rewrite + (stop ? '.' : ''));
      i = edit.end - 1;
    }
    result.push(...added.filter((item) => item.after === i + 1).map((item) => item.text));
  }
  return result;
}
