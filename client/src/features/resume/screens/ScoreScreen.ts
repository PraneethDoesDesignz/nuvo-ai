import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Breadcrumbs, LoadingSpinner } from '../../../components';
import { AnalysingResume } from '../components/AnalysingResume';
import { NuvoAdvice } from '../components/NuvoAdvice';
import { ScoreDashboard } from '../components/ScoreDashboard';
import { AnalysisError, Resume, ResumeService } from '../services/resume.service';
import { listedSkills, scoreResume } from '../utils/scoreResume';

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

  protected readonly resume = signal<Resume | null | undefined>(undefined);
  protected readonly busy = signal<'loading' | 'analysing' | 'saving' | null>(null);
  protected readonly analysed = signal(false);
  protected readonly error = signal('');
  protected readonly writing = signal(false);
  protected readonly adviceError = signal('');

  protected readonly analysis = computed(() => this.resume()?.content ?? null);
  protected readonly score = computed(() => {
    const analysis = this.analysis();
    return analysis && scoreResume(this.resume()!.parsed_text, analysis.labels);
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
    } finally {
      this.writing.set(false);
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
