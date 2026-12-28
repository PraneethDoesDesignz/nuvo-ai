import type { Gap } from './scoreResume';

const linesOf = ({ where, line, fixes, skills }: Gap, i: number) => [
  `${i + 1}. ${where}`,
  ...(line ? [`Line: "${line}"`] : []),
  ...(skills ? [`Skills: ${skills.join(', ')}`] : []),
  `Suggestion: ${fixes.join(' ')}`,
];

/** Where each change belongs and what to change, ready to paste into the chat. */
export const suggestionsText = (gaps: Gap[]) =>
  gaps.map((gap, i) => linesOf(gap, i).join('\n')).join('\n\n');

/** What the person wrote themselves. Pasted suggestions hold examples and limits, not facts. */
export function ownWords(message: string, gaps: Gap[]) {
  const pasted = gaps.flatMap(linesOf).sort((a, b) => b.length - a.length);
  return pasted
    .reduce((rest, line) => rest.replaceAll(line, ''), message)
    .replace(/\s*\n\s*/g, '\n')
    .trim();
}
