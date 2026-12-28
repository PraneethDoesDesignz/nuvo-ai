import { describe, expect, it } from 'vitest';
import { kindOf, readResume, ResumeFileError, tidy } from './readResume';

const bytes = (text: string) => new TextEncoder().encode(text);

describe('readResume', () => {
  it('detects the type from the content, not the name', () => {
    expect(kindOf(bytes('%PDF-'))).toBe('pdf');
    expect(kindOf(bytes('PK\x03\x04\x14'))).toBe('docx');
    expect(kindOf(bytes('hello'))).toBeNull();
    expect(kindOf(bytes(''))).toBeNull();
  });

  it('rejects other files and files over 5 MB', async () => {
    const fake = new File(['not a pdf'], 'resume.pdf', { type: 'application/pdf' });
    await expect(readResume(fake)).rejects.toThrow('Choose a PDF');
    const big = new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'resume.pdf');
    await expect(readResume(big)).rejects.toThrow('larger than 5 MB');
    await expect(readResume(big)).rejects.toBeInstanceOf(ResumeFileError);
  });

  it('tidies spacing and removes characters the database rejects', () => {
    expect(tidy(' A\0  b \n\n\n\n c\t d ')).toBe('A b\n\nc d');
  });
});
