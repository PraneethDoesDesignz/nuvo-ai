/** Puts each rewrite in place of its lines, counted from 1, and leaves the rest of the resume alone. */
export function applyRewrites(
  text: string,
  edits: { start: number; end: number; rewrite: string }[],
) {
  const lines = text.split('\n');
  const result: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const edit = edits.find((e) => e.start === i + 1);
    if (!edit) {
      result.push(lines[i]);
      continue;
    }
    const marker = /^[\s•●▪*–-]*/.exec(lines[i])![0];
    const stop = lines[edit.end - 1].trimEnd().endsWith('.') && !edit.rewrite.endsWith('.');
    result.push(marker + edit.rewrite + (stop ? '.' : ''));
    i = edit.end - 1;
  }
  return result;
}
