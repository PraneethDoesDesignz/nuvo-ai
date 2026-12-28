import {
  afterNextRender,
  afterRenderEffect,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  Injector,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { LoadingSpinner } from '../../../components';
import type { ChatMessage } from '../services/resume.service';

const LONGEST_MESSAGE = 8000;
const RECENT_MESSAGES = 5;

/** Asks NuvoAI for changes to the rewritten resume. Put extra buttons inside. */
@Component({
  selector: 'app-resume-chat',
  imports: [LoadingSpinner],
  templateUrl: './ResumeChat.html',
  styleUrl: './ResumeChat.css',
})
export class ResumeChat {
  readonly messages = input<ChatMessage[]>([]);
  readonly sending = input(false);
  readonly error = input('');
  readonly send = output<string>();

  protected readonly longest = LONGEST_MESSAGE;
  protected readonly draft = signal('');
  private readonly injector = inject(Injector);
  private readonly thread = viewChild<ElementRef<HTMLElement>>('thread');
  private readonly showAll = signal(false);
  protected readonly shown = computed(() =>
    this.showAll() ? this.messages() : this.messages().slice(-RECENT_MESSAGES),
  );

  constructor() {
    // Opens at the newest message, and goes back there when an answer arrives.
    afterRenderEffect(() => {
      this.messages();
      const thread = this.thread()?.nativeElement;
      if (thread) thread.scrollTop = thread.scrollHeight;
    });
    // The draft stays when sending fails, and clears once the answer arrives.
    effect(() => {
      if (!this.messages().length) this.showAll.set(false);
      this.draft.set('');
    });
  }

  /** The messages on screen stay where they are, and the older ones appear above them. */
  protected loadPrevious() {
    const thread = this.thread()!.nativeElement;
    const below = thread.scrollHeight - thread.scrollTop;
    this.showAll.set(true);
    afterNextRender(
      () => {
        thread.scrollTop = thread.scrollHeight - below;
        thread.focus({ preventScroll: true });
      },
      { injector: this.injector },
    );
  }

  protected submit(event: Event) {
    event.preventDefault();
    const message = this.draft().trim();
    if (message && !this.sending()) this.send.emit(message);
  }
}
