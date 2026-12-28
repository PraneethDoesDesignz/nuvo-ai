import { headingOf } from './scoreResume';

const HEADER_LIMIT = 15;
const LINKS =
  /(?:https?:\/\/|www\.)\S+|[\w.+-]+@[\w-]+\.[\w.-]+|\b(?:linkedin|github|gitlab|behance|dribbble|medium)\.com\S*/gi;
const NUMBERS = /\+?\d[\d\s().-]{8,}\d/g;

/** Keeps the number of lines, so line numbers still match the original text. */
export function removeContactDetails(text: string) {
  const lines = text.split('\n');
  const first = lines.findIndex((line) => line.trim());
  const name = lines[first]?.trim() ?? '';
  const heading = lines.findIndex((line) => headingOf(line));
  // Everything above the first heading is a name, contact details or an address.
  const header = heading >= 0 && heading <= HEADER_LIMIT ? heading : 0;

  return lines
    .map((line, i) => (i < header ? '' : line))
    .map((line) => {
      let safe = line.replace(LINKS, '[link]');
      safe = safe.replace(NUMBERS, (match) => {
        const digits = match.replace(/\D/g, '').length;
        return digits >= 10 && digits <= 13 ? '[phone]' : match;
      });
      if (/^[^\d@,|]{3,40}$/.test(name) && name.split(/\s+/).length <= 5 && !headingOf(name))
        safe = safe.replace(
          new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'),
          '[name]',
        );
      return safe;
    })
    .join('\n');
}
