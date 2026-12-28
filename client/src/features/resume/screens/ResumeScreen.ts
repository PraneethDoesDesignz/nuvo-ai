import { DatePipe } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Breadcrumbs, ConfirmDialog, LoadingSpinner } from '../../../components';
import { DocumentPreview } from '../components/DocumentPreview';
import { Resume, ResumeService } from '../services/resume.service';
import { readResume, ResumeFileError } from '../utils/readResume';

type Busy = 'loading' | 'reading' | 'saving' | 'deleting' | null;

@Component({
  selector: 'app-resume',
  imports: [Breadcrumbs, ConfirmDialog, DatePipe, DocumentPreview, LoadingSpinner],
  templateUrl: './ResumeScreen.html',
  styleUrl: './ResumeScreen.css',
})
export class ResumeScreen implements OnInit {
  private readonly resumes = inject(ResumeService);
  private readonly router = inject(Router);

  protected readonly current = signal<Resume | null | undefined>(undefined);
  protected readonly draft = signal<{ file?: File; text: string } | null>(null);
  protected readonly busy = signal<Busy>(null);
  protected readonly error = signal('');
  protected readonly saved = signal('');
  protected readonly previewing = signal(false);
  protected readonly confirmingDelete = signal(false);

  ngOnInit() {
    return this.load();
  }

  protected load() {
    return this.run(
      'loading',
      "Couldn't load your resume. Check your internet and try again.",
      () => this.refresh(),
    );
  }

  protected choose(input: HTMLInputElement) {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.saved.set('');
    return this.run('reading', "Couldn't read this file. Try again.", async () => {
      this.draft.set(await readResume(file));
    });
  }

  protected edit(resume: Resume) {
    this.saved.set('');
    this.error.set('');
    this.draft.set({ text: resume.parsed_text });
  }

  protected save(event: Event, text: string) {
    event.preventDefault();
    const { file } = this.draft()!;
    return this.run(
      'saving',
      "Couldn't save this resume. Your text is still here. Try again.",
      async () => {
        if (file) await this.resumes.save(file, text.trim());
        else await this.resumes.saveText(this.current()!, text.trim());
        this.draft.set(null);
        this.saved.set(file ? `${file.name} saved.` : 'Resume text saved.');
        await this.refresh();
      },
    );
  }

  protected readonly backToResume = () => {
    if (!this.busy()) this.cancel();
  };

  protected cancel() {
    this.draft.set(null);
    this.error.set('');
  }

  protected openScore() {
    return this.router.navigateByUrl('/resume/score');
  }

  protected askToDelete() {
    this.saved.set('');
    this.error.set('');
    this.confirmingDelete.set(true);
  }

  protected remove() {
    return this.run(
      'deleting',
      "Couldn't delete everything. Check your internet and try again.",
      async () => {
        await this.resumes.deleteAll();
        this.confirmingDelete.set(false);
        this.current.set(null);
        this.saved.set('Resume deleted.');
      },
    );
  }

  protected download(resume: Resume) {
    return this.run(null, "Couldn't download this file. Try again.", async () => {
      location.assign(await this.resumes.downloadUrl(resume));
    });
  }

  private async refresh() {
    this.current.set(await this.resumes.current());
  }

  private async run(busy: Busy, message: string, action: () => Promise<void>) {
    this.busy.set(busy);
    this.error.set('');
    try {
      await action();
    } catch (e) {
      this.error.set(e instanceof ResumeFileError ? e.message : message);
    } finally {
      this.busy.set(null);
    }
  }
}
