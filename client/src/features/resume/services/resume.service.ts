import { inject, Injectable } from '@angular/core';
import { Api, ApiError } from '../../../core/network/api';
import { SUPABASE } from '../../../core/network/supabase';
import { applyRewrites } from '../utils/applyRewrites';
import type { CheckedResume } from '../utils/carryLabels';
import type { Revision } from '../utils/reviseResume';
import type { ResumeLabels } from '../utils/scoreResume';

/** Its message is written for the user. */
export class AnalysisError extends Error {}

export interface ChatMessage {
  from: 'you' | 'nuvo';
  text: string;
  /** What really changed in the resume. */
  done?: string;
  /** The new wording of each changed or added line. */
  lines?: string[];
}

/** Written by the AI. Each edit replaces those lines, counted from 1. An empty one removes them. */
export interface ResumeAdvice {
  edits: { start: number; end: number; rewrite: string; note: string }[];
  /** New lines, each placed after that original line. */
  added?: { after: number; text: string }[];
  chat?: ChatMessage[];
  /** What the AI found in the rewritten text, for its score. Dropped when the chat changes it. */
  after?: ResumeLabels;
}

/** The whole resume with the rewrite in place. */
export const rewrittenText = (text: string, { edits, added }: ResumeAdvice) =>
  applyRewrites(text, edits, added).join('\n');

export interface Resume {
  id: string;
  file_name: string;
  file_path: string;
  parsed_text: string;
  created_at: string;
  /** Missing until the resume is analysed. The score is calculated from it and never stored. */
  content: { labels: ResumeLabels; confirmed: boolean; rewrite?: ResumeAdvice } | null;
  /** Texts already checked, oldest first, so a new save never loses their results. */
  earlier: CheckedResume[];
}

const judgedBy = (rules: number | undefined, earlier: CheckedResume[]) =>
  earlier.filter((checked) => checked.labels.rules === rules);

/** The server refuses more than this. */
const MOST_REWRITES = 40;
const MOST_EARLIER = 10;
const MOST_MESSAGES = 20;
/** How much of the chat the AI is reminded of. The free plan has little room. */
const REMEMBERED_MESSAGES = 4;
const REMEMBERED_LENGTH = 600;
/** The server refuses more than this. */
const MOST_FACTS = 12_000;
const ANALYSIS_FAILED = "The AI couldn't finish this. Try again in a minute.";
const ANALYSIS_ERRORS: Record<number, string> = {
  0: "Couldn't reach the NuvoAI server. It may still be starting, so try again in a minute.",
  401: 'Your sign-in has expired. Sign out, then sign in again.',
  413: 'This resume is too long to analyse. Shorten the text and try again.',
  429: "Today's free AI limit is used up for now. Try again in about 15 minutes.",
  503: "The server isn't set up for scoring yet. Add its Groq key.",
};

@Injectable({ providedIn: 'root' })
export class ResumeService {
  private readonly supabase = inject(SUPABASE);
  private readonly api = inject(Api);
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
    if (!data) return null;
    const { earlier = [], ...content } = data.content ?? {};
    return { ...data, earlier, content: content.labels ? content : null };
  }

  async save(file: File, text: string) {
    const { data, error: userError } = await this.supabase.auth.getUser();
    if (userError) throw userError;
    const extension = file.name.split('.').pop()!.toLowerCase();
    const previous = await this.current();
    const path = `${data.user.id}/${crypto.randomUUID()}.${extension}`;

    const upload = await this.files.upload(path, file, { contentType: file.type });
    if (upload.error) throw upload.error;
    try {
      await this.store(previous, path, file.name, text);
    } catch (e) {
      await this.files.remove([path]);
      throw e;
    }
    if (previous) await this.files.remove([previous.file_path]);
  }

  /** Saves corrected text and keeps the original file. */
  saveText(resume: Resume, text: string) {
    return this.store(resume, resume.file_path, resume.file_name, text);
  }

  async analyse(resume: Resume): Promise<Resume> {
    const fresh = await this.askServer<ResumeLabels>('label-resume', resume);
    const [{ carryLabels }, { RULES }] = await Promise.all([
      import('../utils/carryLabels'),
      import('../utils/scoreResume'),
    ]);
    // "Analyse Again" means the last result looked wrong, so nothing is carried over.
    const labels = resume.content
      ? fresh
      : carryLabels(resume.parsed_text, fresh, judgedBy(RULES, resume.earlier));
    return this.saveContent(resume, { labels: { ...labels, rules: RULES }, confirmed: false });
  }

  /** Asks the AI to rewrite the summary and the work lines it can help. */
  async advise(resume: Resume): Promise<Resume> {
    const { rewriteTargets } = await import('../utils/rewriteTargets');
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

  /** Reads the rewritten resume the way it would be read if it were saved and analysed. */
  async labelRewrite({ parsed_text, content, earlier }: Resume): Promise<ResumeLabels> {
    const { labels, rewrite } = content!;
    const text = rewrittenText(parsed_text, rewrite!);
    const fresh = await this.askServer<ResumeLabels>('label-resume', { parsed_text: text });
    const { carryLabels } = await import('../utils/carryLabels');
    const now = { text: parsed_text, labels, edits: rewrite!.edits };
    const { rules } = labels;
    return { ...carryLabels(text, fresh, [...judgedBy(rules, earlier), now]), rules };
  }

  saveRewriteLabels(resume: Resume, after: ResumeLabels) {
    const content = resume.content!;
    return this.saveContent(resume, { ...content, rewrite: { ...content.rewrite!, after } });
  }

  /** Changes the rewrite the way the message asks. The saved resume text stays as it is. */
  async revise(resume: Resume, message: string): Promise<Resume> {
    const { labels, rewrite } = resume.content!;
    const chat = rewrite!.chat ?? [];
    const [
      { changesMade, mergeRevision, unitsOf },
      { ownWords },
      { removeContactDetails, hideLinks },
      { scoreResume },
    ] = await Promise.all([
      import('../utils/reviseResume'),
      import('../utils/copySuggestions'),
      import('../utils/removeContactDetails'),
      import('../utils/scoreResume'),
    ]);
    const { gaps } = scoreResume(resume.parsed_text, labels);
    const units = unitsOf(removeContactDetails(resume.parsed_text), labels, rewrite!);
    const recent = chat.slice(-REMEMBERED_MESSAGES);
    const said = [...recent.filter((m) => m.from === 'you').map((m) => m.text), message];
    const revision = await this.ask<Revision>('revise-resume', {
      units: units.map(({ id, text, entry }) => ({ id, text, entry })),
      message: hideLinks(message),
      facts: hideLinks(said.map((text) => ownWords(text, gaps)).join('\n')).slice(-MOST_FACTS),
      history: recent.map(({ from, text }) => ({
        from,
        text: hideLinks(from === 'you' ? ownWords(text, gaps) : text).slice(0, REMEMBERED_LENGTH),
      })),
    });
    return this.saveContent(resume, {
      ...resume.content!,
      rewrite: {
        ...mergeRevision(resume.parsed_text, rewrite!, units, revision),
        chat: [
          ...chat,
          { from: 'you' as const, text: message },
          {
            from: 'nuvo' as const,
            text: revision.reply,
            done: changesMade(revision),
            lines: [...revision.changes, ...revision.added].map((c) => c.text).filter(Boolean),
          },
        ].slice(-MOST_MESSAGES),
      },
    });
  }

  confirmAnalysis(resume: Resume) {
    return this.saveContent(resume, { ...resume.content!, confirmed: true });
  }

  /** Deletes the resume and its files. Files go first, so a failure can be retried. */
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
  private async askServer<T>(
    route: string,
    resume: Pick<Resume, 'parsed_text'>,
    extra: object = {},
  ): Promise<T> {
    const { removeContactDetails } = await import('../utils/removeContactDetails');
    return this.ask<T>(route, { text: removeContactDetails(resume.parsed_text), ...extra });
  }

  private async ask<T>(route: string, body: object): Promise<T> {
    try {
      return await this.api.post<T>(`ai/${route}`, body);
    } catch (e) {
      const status = e instanceof ApiError ? e.status : -1;
      if (status === 413 && route === 'revise-resume')
        throw new AnalysisError(
          'That is too much for the free AI limit in one go. Send fewer suggestions at a time.',
        );
      throw new AnalysisError(ANALYSIS_ERRORS[status] ?? ANALYSIS_FAILED);
    }
  }

  /** Fails when a newer text was saved meanwhile, because these results are about the old one. */
  private async saveContent(resume: Resume, content: NonNullable<Resume['content']>) {
    const { error } = await this.supabase
      .from('resume')
      .update({ content: { ...content, earlier: resume.earlier } })
      .eq('id', resume.id)
      .eq('created_at', resume.created_at)
      .select('id')
      .single();
    if (error) throw error;
    return { ...resume, content };
  }

  /** Updates the one resume in place, or creates it on the first upload. */
  private async store(
    previous: Resume | null,
    file_path: string,
    file_name: string,
    parsed_text: string,
  ) {
    const table = this.supabase.from('resume');
    const values = { file_path, file_name, parsed_text };
    if (!previous) {
      const { error } = await table.insert(values);
      if (error) throw error;
      return;
    }
    const { content } = previous;
    const rewrite = content?.rewrite;
    const checked: CheckedResume[] = content?.confirmed
      ? [{ text: previous.parsed_text, labels: content.labels, edits: rewrite?.edits ?? [] }]
      : [];
    // Saving the rewritten text then gives the score that was shown for it.
    if (rewrite?.after)
      checked.push({
        text: rewrittenText(previous.parsed_text, rewrite),
        labels: rewrite.after,
        edits: [],
      });
    const { error } = await table
      .update({
        ...values,
        created_at: new Date().toISOString(),
        content: { earlier: [...previous.earlier, ...checked].slice(-MOST_EARLIER) },
      })
      .eq('id', previous.id)
      .select('id')
      .single();
    if (error) throw error;
  }
}
