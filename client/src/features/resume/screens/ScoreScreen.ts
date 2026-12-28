import { Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Breadcrumbs, LoadingSpinner } from '../../../components';
import { AnalysingResume } from '../components/AnalysingResume';
import { NuvoAdvice } from '../components/NuvoAdvice';
import { ScoreDashboard } from '../components/ScoreDashboard';
import { AnalysisError, Resume, ResumeService, rewrittenText } from '../services/resume.service';
import { listedSkills, RULES, scoreResume } from '../utils/scoreResume';

/** Long enough to see the progress bar fill up. */
const FULL_BAR_MS = 600;

@Component({
  selector: 'app-resume-score',
  imports: [AnalysingResume, Breadcrumbs, LoadingSpinner, NuvoAdvice, RouterLink, ScoreDashboard],
  templateUrl: './ScoreScreen.html',
  styleUrl: './ScoreScreen.css',
})
export class ScoreScreen implements OnInit {
  private readonly resumes = inject(ResumeService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly resume = signal<Resume | null | undefined>(undefined);
  protected readonly busy = signal<'loading' | 'analysing' | 'saving' | null>(null);
  protected readonly analysed = signal(false);
  protected readonly error = signal('');
  protected readonly writing = signal(false);
  protected readonly adviceError = signal('');
  protected readonly sending = signal(false);
  protected readonly chatError = signal('');
  protected readonly scoring = signal(false);
  protected readonly scoringError = signal('');

  protected readonly analysis = computed(() => this.resume()?.content ?? null);
  protected readonly outdated = computed(() => this.analysis()?.labels.rules !== RULES);
  protected readonly score = computed(() => {
    const analysis = this.analysis();
    return analysis && scoreResume(this.resume()!.parsed_text, analysis.labels);
  });
  /** The score of the rewritten resume. */
  protected readonly after = computed(() => {
    const rewrite = this.analysis()?.rewrite;
    return rewrite?.after
      ? scoreResume(rewrittenText(this.resume()!.parsed_text, rewrite), rewrite.after)
      : undefined;
  });
  protected readonly scoreNote = computed(() => {
    if (!this.analysis()?.rewrite) return '';
    return this.after()
      ? `This is your rewritten version. Your saved resume scores ${this.score()!.total}.`
      : "This is your saved resume. The rewritten version hasn't been scored yet.";
  });
  protected readonly facts = computed(() => {
    const analysis = this.analysis();
    if (!analysis) return [];
    const lines = this.resume()!.parsed_text.split('\n');
    const { roles, projects, education, bullets } = analysis.labels;
    const quote = (numbers: number[]) => numbers.map((n) => lines[n - 1]);
    return [
      { name: 'Jobs', items: quote(roles) },
      { name: 'Projects', items: quote(projects) },
      { name: 'Education', items: quote(education) },
      { name: 'Skills', items: [listedSkills(lines).join(', ')].filter(Boolean) },
      {
        name: 'Work described',
        items: bullets.map((b) => lines.slice(b.start - 1, b.end).join(' ')),
      },
    ];
  });

  ngOnInit() {
    return this.load();
  }

  protected load() {
    return this.run(
      'loading',
      "Couldn't load your resume. Check your internet and try again.",
      async () => this.resume.set(await this.resumes.current()),
    );
  }

  protected analyse() {
    this.analysed.set(false);
    return this.run('analysing', "Couldn't save the result. Try again.", async () => {
      const resume = await this.resumes.analyse(this.resume()!);
      this.analysed.set(true);
      await new Promise((resolve) => setTimeout(resolve, FULL_BAR_MS));
      this.resume.set(resume);
    });
  }

  protected confirm() {
    return this.run('saving', "Couldn't save. Try again.", async () =>
      this.resume.set(await this.resumes.confirmAnalysis(this.resume()!)),
    );
  }

  /** The score stays on screen while the AI writes, and if it fails. */
  protected async advise() {
    this.writing.set(true);
    this.adviceError.set('');
    try {
      this.resume.set(await this.resumes.advise(this.resume()!));
    } catch (e) {
      this.adviceError.set(
        e instanceof AnalysisError ? e.message : "Couldn't save the rewrite. Try again.",
      );
      return;
    } finally {
      this.writing.set(false);
    }
    await this.scoreRewrite();
  }

  /** The person can keep chatting meanwhile. A result for wording that has changed since is not used. */
  protected async scoreRewrite() {
    const asked = this.resume()!;
    const isCurrent = () =>
      !this.destroyRef.destroyed &&
      this.resume()?.content?.rewrite === asked.content!.rewrite &&
      !this.sending() &&
      !this.writing();
    this.scoring.set(true);
    this.scoringError.set('');
    try {
      const after = await this.resumes.labelRewrite(asked);
      if (!isCurrent()) return;
      const saved = await this.resumes.saveRewriteLabels(asked, after);
      if (isCurrent()) this.resume.set(saved);
    } catch (e) {
      this.scoringError.set(
        e instanceof AnalysisError ? e.message : "Couldn't save the new score. Try again.",
      );
    } finally {
      this.scoring.set(false);
    }
  }

  protected async revise(message: string) {
    this.sending.set(true);
    this.chatError.set('');
    try {
      this.resume.set(await this.resumes.revise(this.resume()!, message));
    } catch (e) {
      this.chatError.set(
        e instanceof AnalysisError ? e.message : "Couldn't save the changes. Try again.",
      );
    } finally {
      this.sending.set(false);
    }
  }

  private async run(
    busy: 'loading' | 'analysing' | 'saving',
    message: string,
    action: () => Promise<void>,
  ) {
    this.busy.set(busy);
    this.error.set('');
    try {
      await action();
    } catch (e) {
      this.error.set(e instanceof AnalysisError ? e.message : message);
    } finally {
      this.busy.set(null);
    }
  }
}
