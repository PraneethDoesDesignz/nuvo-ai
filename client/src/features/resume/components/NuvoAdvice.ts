import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ConfirmDialog, LoadingSpinner } from '../../../components';
import type { ResumeAdvice } from '../services/resume.service';
import { applyRewrites } from '../utils/applyRewrites';
import { suggestionsText } from '../utils/copySuggestions';
import { Gap, headingOf, ResumeScore } from '../utils/scoreResume';
import { ResumeChat } from './ResumeChat';

const FIRST_EDITS = 4;
const FIRST_OTHERS = 2;
const FIRST_SKILLS = 8;
const COPIED_MS = 2000;
/** Marks the copy button of the whole resume and of the suggestions. The others use their line. */
const RESUME = 0;
const SUGGESTIONS = -1;

/** The resume as NuvoAI rewrote it, then the reason for each change. The AI writes the words; see adviseResume.ts. */
@Component({
  selector: 'app-nuvo-advice',
  imports: [ConfirmDialog, LoadingSpinner, NgTemplateOutlet, ResumeChat, RouterLink],
  templateUrl: './NuvoAdvice.html',
  styleUrl: './NuvoAdvice.css',
})
export class NuvoAdvice {
  readonly score = input.required<ResumeScore>();
  /** The score of the rewritten resume, once it is known. */
  readonly after = input<ResumeScore>();
  readonly scoring = input(false);
  readonly scoringError = input('');
  readonly text = input.required<string>();
  readonly advice = input<ResumeAdvice>();
  readonly writing = input(false);
  readonly error = input('');
  readonly sending = input(false);
  readonly chatError = input('');
  readonly ask = output();
  readonly rescore = output();
  readonly send = output<string>();

  protected readonly RESUME = RESUME;
  protected readonly SUGGESTIONS = SUGGESTIONS;
  protected readonly confirmingRestart = signal(false);
  protected readonly showAll = signal(false);
  protected readonly copied = signal<{ start: number; label: string } | null>(null);

  private readonly allEdits = computed(() =>
    this.score().gaps.flatMap((gap) => {
      const edit = this.advice()?.edits.find((e) => e.start === gap.start);
      return edit ? [{ ...edit, gap }] : [];
    }),
  );
  protected readonly edits = computed(() =>
    this.showAll() ? this.allEdits() : this.allEdits().slice(0, FIRST_EDITS),
  );
  protected readonly rewritten = computed(() =>
    applyRewrites(this.text(), this.advice()?.edits ?? [], this.advice()?.added).map((text) => ({
      text,
      heading: !!headingOf(text),
    })),
  );
  protected readonly hasLines = computed(
    () =>
      this.score().results.measured + this.score().results.clear + this.score().results.none > 0,
  );
  /** Everything the rewrite has not dealt with, by who can fix it. */
  private readonly others = computed(() =>
    this.score().gaps.filter(
      (gap) => !gap.line || !this.allEdits().some((edit) => edit.start === gap.start),
    ),
  );
  protected readonly groups = computed(() =>
    [
      {
        needs: 'wording',
        name: 'NuvoAI Can Fix These',
        hint: this.advice()
          ? 'Only the wording or layout is missing something. Ask me in the chat.'
          : 'Only the wording or layout is missing something. No new facts needed.',
      },
      {
        needs: 'fact',
        name: 'Facts required from you',
        hint: this.advice()
          ? "NuvoAI won't guess these. Tell me in the chat, or add them to your resume."
          : "NuvoAI won't guess these. Add them to your resume, or tell me in the chat after the rewrite.",
      },
    ]
      .map((group) => {
        const gaps = this.others().filter((gap) => gap.needs === group.needs);
        return {
          ...group,
          count: gaps.length,
          gaps: this.showAll() ? gaps : gaps.slice(0, FIRST_OTHERS),
        };
      })
      .filter((group) => group.count),
  );
  /** Areas the rewrite moved. */
  protected readonly moved = computed(() =>
    (this.after()?.areas ?? []).flatMap(({ name, points, max }, i) => {
      const before = this.score().areas[i].points;
      return points === before ? [] : [{ name, before, points, max }];
    }),
  );
  protected readonly hasMore = computed(
    () =>
      this.allEdits().length > FIRST_EDITS ||
      this.groups().some((group) => group.count > FIRST_OTHERS) ||
      this.score().gaps.some((gap) => (gap.skills?.length ?? 0) > FIRST_SKILLS),
  );

  protected copyAll() {
    return this.copy(
      RESUME,
      this.rewritten()
        .map((row) => row.text)
        .join('\n'),
    );
  }

  protected copySuggestions() {
    return this.copy(SUGGESTIONS, suggestionsText(this.score().gaps));
  }

  protected rewriteAgain() {
    if (this.advice()?.chat?.length) this.confirmingRestart.set(true);
    else this.ask.emit();
  }

  protected restart() {
    this.confirmingRestart.set(false);
    this.ask.emit();
  }

  protected async copy(start: number, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      const done = { start, label: 'Copied' };
      this.copied.set(done);
      setTimeout(() => this.copied.update((now) => (now === done ? null : now)), COPIED_MS);
    } catch {
      this.copied.set({ start, label: "Couldn't copy. Select the text instead." });
    }
  }

  protected skillsOf(gap: Gap) {
    const skills = gap.skills ?? [];
    return this.showAll() ? skills : skills.slice(0, FIRST_SKILLS);
  }

  protected worth({ points }: Gap) {
    const rounded = Math.round(points);
    if (rounded < 1) return 'Worth under 1 point';
    return `Worth ${rounded} ${rounded === 1 ? 'point' : 'points'}`;
  }
}
