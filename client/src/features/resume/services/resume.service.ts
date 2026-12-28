import { inject, Injectable } from '@angular/core';
import { env } from '../../../core/config/env.config';
import { SUPABASE } from '../../../core/network/supabase';
import { carryLabels } from '../utils/carryLabels';
import { rewriteTargets } from '../utils/rewriteTargets';
import type { ResumeLabels } from '../utils/scoreResume';

/** Its message is written for the user. */
export class AnalysisError extends Error {}

/** Written by the AI. Each edit replaces those lines, counted from 1. */
export interface ResumeAdvice {
  edits: { start: number; end: number; rewrite: string; note: string }[];
}

export interface Resume {
  id: string;
  file_name: string;
  file_path: string;
  parsed_text: string;
  created_at: string;
  /** Missing until the resume is analysed. The score is calculated from it and never stored. */
  content: { labels: ResumeLabels; confirmed: boolean; rewrite?: ResumeAdvice } | null;
}

/** The server refuses more than this. */
const MOST_REWRITES = 40;
const ANALYSIS_FAILED = "The AI couldn't finish this. Try again in a minute.";
const ANALYSIS_ERRORS: Record<number, string> = {
  401: 'Your sign-in has expired. Sign out, then sign in again.',
  413: 'This resume is too long to analyse. Shorten the text and try again.',
  429: 'The free AI limit was reached. Wait a few minutes and try again.',
  503: "The server isn't set up for scoring yet. Add its Groq key.",
};

@Injectable({ providedIn: 'root' })
export class ResumeService {
  private readonly supabase = inject(SUPABASE);
  private readonly files = this.supabase.storage.from('resumes');

  /** The current base resume, or null before the first upload. */
  async current(): Promise<Resume | null> {
    const { data, error } = await this.supabase
      .from('resume')
      .select('id, file_name, file_path, parsed_text, created_at, content')
      .eq('is_current', true)
      .is('base_resume_id', null)
      .maybeSingle();
    if (error) throw error;
    return data;
  }

  async save(file: File, text: string) {
    const { data, error: userError } = await this.supabase.auth.getUser();
    if (userError) throw userError;
    const extension = file.name.split('.').pop()!.toLowerCase();
    const path = `${data.user.id}/${crypto.randomUUID()}.${extension}`;

    const upload = await this.files.upload(path, file, { contentType: file.type });
    if (upload.error) throw upload.error;
    try {
      await this.addVersion(path, file.name, text);
    } catch (e) {
      await this.files.remove([path]);
      throw e;
    }
  }

  /** Saves corrected text as a new version that keeps the original file. */
  saveText(resume: Resume, text: string) {
    return this.addVersion(resume.file_path, resume.file_name, text);
  }

  async analyse(resume: Resume): Promise<Resume> {
    const fresh = await this.askServer<ResumeLabels>('label-resume', resume);
    // "Analyse Again" means the last result looked wrong, so nothing is carried over.
    const labels = resume.content
      ? fresh
      : carryLabels(resume.parsed_text, fresh, await this.checkedVersions());
    return this.saveContent(resume, { labels, confirmed: false });
  }

  /** Asks the AI to rewrite the summary and the work lines it can help. */
  async advise(resume: Resume): Promise<Resume> {
    const targets = rewriteTargets(resume.parsed_text, resume.content!.labels);
    if (!targets.length)
      throw new AnalysisError(
        'Your lines already read well. To score higher, add numbers only you know, such as how many people used your work.',
      );
    const rewrite = await this.askServer<ResumeAdvice>('advise-resume', resume, {
      targets: targets.slice(0, MOST_REWRITES),
    });
    return this.saveContent(resume, { ...resume.content!, rewrite });
  }

  confirmAnalysis(resume: Resume) {
    return this.saveContent(resume, { ...resume.content!, confirmed: true });
  }

  /** Deletes every version and file. Files go first, so a failure can be retried. */
  async deleteAll() {
    const { data, error: userError } = await this.supabase.auth.getUser();
    if (userError) throw userError;
    const folder = data.user.id;
    for (;;) {
      const { data: files, error } = await this.files.list(folder);
      if (error) throw error;
      if (!files.length) break;
      const removed = await this.files.remove(files.map((file) => `${folder}/${file.name}`));
      if (removed.error) throw removed.error;
      if (!removed.data.length) throw new Error('No files were deleted');
    }
    const { error } = await this.supabase.from('resume').delete().eq('user_id', folder);
    if (error) throw error;
  }

  async original(resume: Resume) {
    const { data, error } = await this.files.download(resume.file_path);
    if (error) throw error;
    return data.arrayBuffer();
  }

  async downloadUrl(resume: Resume) {
    const { data, error } = await this.files.createSignedUrl(resume.file_path, 60, {
      download: resume.file_name,
    });
    if (error) throw error;
    return data.signedUrl;
  }

  /** Contact details are removed before the text leaves the browser. */
  private async askServer<T>(route: string, resume: Resume, extra: object = {}): Promise<T> {
    const { removeContactDetails } = await import('../utils/removeContactDetails');
    const { data } = await this.supabase.auth.getSession();
    let response: Response;
    try {
      response = await fetch(`${env.apiUrl}/ai/${route}`, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${data.session?.access_token}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({ text: removeContactDetails(resume.parsed_text), ...extra }),
      });
    } catch {
      throw new AnalysisError(
        "Couldn't reach the NuvoAI server. It may still be starting, so try again in a minute.",
      );
    }
    if (!response.ok) throw new AnalysisError(ANALYSIS_ERRORS[response.status] ?? ANALYSIS_FAILED);
    return response.json();
  }

  /** Earlier versions the person has checked, oldest first. */
  private async checkedVersions() {
    const { data, error } = await this.supabase
      .from('resume')
      .select('parsed_text, content')
      .is('base_resume_id', null)
      .eq('content->>confirmed', 'true')
      .order('created_at', { ascending: false })
      .limit(10)
      .overrideTypes<{ parsed_text: string; content: NonNullable<Resume['content']> }[]>();
    if (error) throw error;
    return data.reverse().map(({ parsed_text, content }) => ({
      text: parsed_text,
      labels: content.labels,
      edits: content.rewrite?.edits ?? [],
    }));
  }

  private async saveContent(resume: Resume, content: NonNullable<Resume['content']>) {
    const { error } = await this.supabase.from('resume').update({ content }).eq('id', resume.id);
    if (error) throw error;
    return { ...resume, content };
  }

  private async addVersion(file_path: string, file_name: string, parsed_text: string) {
    const { error } = await this.supabase.rpc('save_resume', {
      file_path,
      file_name,
      parsed_text,
    });
    if (error) throw error;
  }
}
