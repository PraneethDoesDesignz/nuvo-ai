import { Component, computed, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LoadingSpinner } from '../../../components';
import type { ResumeAdvice } from '../services/resume.service';
import { applyRewrites } from '../utils/applyRewrites';
import { Gap, headingOf, ResumeScore } from '../utils/scoreResume';

const FIRST_EDITS = 4;
const FIRST_WHOLE = 2;
const FIRST_SKILLS = 8;

/** The resume as NuvoAI rewrote it, then the reason for each change. The AI writes the words; see adviseResume.ts. */
@Component({
  selector: 'app-nuvo-advice',
  imports: [LoadingSpinner, RouterLink],
  templateUrl: './NuvoAdvice.html',
  styleUrl: './NuvoAdvice.css',
})
export class NuvoAdvice {
  readonly score = input.required<ResumeScore>();
  readonly text = input.required<string>();
  readonly advice = input<ResumeAdvice>();
  readonly writing = input(false);
  readonly error = input('');
  readonly ask = output();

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
    applyRewrites(this.text(), this.advice()?.edits ?? []).map((text) => ({
      text,
      heading: !!headingOf(text),
    })),
  );
  protected readonly hasLines = computed(
    () =>
      this.score().results.measured + this.score().results.clear + this.score().results.none > 0,
  );
  /** Lines that lost points but have no rewrite. */
  private readonly otherLines = computed(() =>
    this.score().gaps.filter(
      (gap) => gap.line && !this.allEdits().some((edit) => edit.start === gap.start),
    ),
  );
  private readonly wholeResume = computed(() => this.score().gaps.filter((gap) => !gap.line));
  protected readonly others = computed(() =>
    this.showAll()
      ? [...this.wholeResume(), ...this.otherLines()].sort((a, b) => b.points - a.points)
      : this.wholeResume().slice(0, FIRST_WHOLE),
  );
  protected readonly hasMore = computed(
    () =>
      this.allEdits().length > FIRST_EDITS ||
      this.wholeResume().length > FIRST_WHOLE ||
      this.otherLines().length > 0 ||
      this.score().gaps.some((gap) => (gap.skills?.length ?? 0) > FIRST_SKILLS),
  );

  protected copyAll() {
    return this.copy(
      0,
      this.rewritten()
        .map((row) => row.text)
        .join('\n'),
    );
  }

  protected async copy(start: number, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      this.copied.set({ start, label: 'Copied' });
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
