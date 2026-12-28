const MAX_BYTES = 5 * 1024 * 1024;
const MIN_CHARACTERS = 100;

const TYPES = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

/** Its message is written for the user. */
export class ResumeFileError extends Error {}

export async function readResume(input: File): Promise<{ file: File; text: string }> {
  if (input.size > MAX_BYTES)
    throw new ResumeFileError('This file is larger than 5 MB. Choose a smaller one.');

  const bytes = await input.arrayBuffer();
  const kind = kindOf(new Uint8Array(bytes, 0, Math.min(5, bytes.byteLength)));
  if (!kind) throw new ResumeFileError('Choose a PDF or a Word file ending in .docx.');

  // The upload uses the detected type, because the name and the browser's type can be wrong.
  const name = input.name.replace(/(\.[^.]*)?$/, `.${kind}`);
  const file = new File([input], name, { type: TYPES[kind] });

  let text: string;
  try {
    text = tidy(kind === 'pdf' ? await readPdf(bytes) : await readDocx(bytes));
  } catch (error) {
    throw new ResumeFileError(
      (error as Error)?.name === 'PasswordException'
        ? 'This PDF needs a password. Save a copy without one, then try again.'
        : "Couldn't read this file. It may be damaged. Try saving it again.",
    );
  }
  if (text.replace(/\s/g, '').length < MIN_CHARACTERS)
    throw new ResumeFileError(
      kind === 'pdf'
        ? "This PDF has almost no text, so it's probably a scan. Upload a Word file instead."
        : 'This file has almost no text. Check that you chose the right one.',
    );
  return { file, text };
}

export function kindOf(start: Uint8Array): 'pdf' | 'docx' | null {
  const signature = String.fromCharCode(...start);
  if (signature === '%PDF-') return 'pdf';
  if (signature.startsWith('PK\x03\x04')) return 'docx';
  return null;
}

export function tidy(text: string) {
  return text
    .replaceAll('\0', '') // Postgres rejects null characters.
    .replace(/[^\S\n]+/g, ' ')
    .replace(/ ?\n ?/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Call `destroy()` on the result when done. */
export async function openPdf(bytes: ArrayBuffer) {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = '/assets/pdfjs/pdf.worker.min.mjs';
  return pdfjs.getDocument({ data: bytes });
}

async function readPdf(bytes: ArrayBuffer) {
  const task = await openPdf(bytes);
  try {
    const pdf = await task.promise;
    const pages: string[] = [];
    for (let number = 1; number <= pdf.numPages; number++) {
      const { items } = await (await pdf.getPage(number)).getTextContent();
      pages.push(items.map((i) => ('str' in i ? i.str + (i.hasEOL ? '\n' : '') : '')).join(''));
    }
    return pages.join('\n');
  } finally {
    await task.destroy();
  }
}

async function readDocx(bytes: ArrayBuffer) {
  const { default: mammoth } = await import('mammoth');
  const { value } = await mammoth.extractRawText({ arrayBuffer: bytes });
  return value.replaceAll('\n\n', '\n');
}
