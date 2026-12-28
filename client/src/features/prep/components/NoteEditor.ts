import {
  afterNextRender,
  Component,
  ElementRef,
  inject,
  input,
  output,
  SecurityContext,
  signal,
  viewChild,
} from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { Note, NoteChange } from '../services/notes.service';

const SAVE_AFTER_MS = 800;
/** Icons are from Lucide. A tool with a block turns the paragraph into it, and back again. */
const TOOLS: { name: string; command: string; block?: string; icon: string }[] = [
  {
    name: 'Bold',
    command: 'bold',
    icon: 'M6 12h9a4 4 0 0 1 0 8H7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h7a4 4 0 0 1 0 8',
  },
  { name: 'Italic', command: 'italic', icon: 'M19 4h-9M14 20H5M15 4 9 20' },
  { name: 'Underline', command: 'underline', icon: 'M6 4v6a6 6 0 0 0 12 0V4M4 20h16' },
  {
    name: 'Heading',
    command: 'formatBlock',
    block: 'h3',
    icon: 'M4 12h8M4 18V6M12 18V6m5 6 3-2v8',
  },
  {
    name: 'Subheading',
    command: 'formatBlock',
    block: 'h4',
    icon: 'M4 12h8M4 18V6M12 18V6M21 18h-4c0-4 4-3 4-6 0-1.5-2-2.5-4-1',
  },
  {
    name: 'Bulleted List',
    command: 'insertUnorderedList',
    icon: 'M3 5h.01M3 12h.01M3 19h.01M8 5h13M8 12h13M8 19h13',
  },
  {
    name: 'Numbered List',
    command: 'insertOrderedList',
    icon: 'M11 5h10M11 12h10M11 19h10M4 4h1v5M4 9h2M6.5 20H3.4c0-1 2.6-1.925 2.6-3.5a1.5 1.5 0 0 0-2.6-1.02',
  },
];

/**
 * Rich text that saves by itself while you type, and again when it closes.
 * shortcut: uses document.execCommand, which is deprecated but works in every browser. Move to an
 * editor library if notes need tables, images or links.
 */
@Component({
  selector: 'app-note-editor',
  templateUrl: './NoteEditor.html',
  styleUrl: './NoteEditor.css',
})
export class NoteEditor {
  private readonly sanitizer = inject(DomSanitizer);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly title = viewChild.required<ElementRef<HTMLInputElement>>('title');
  private readonly body = viewChild.required<ElementRef<HTMLElement>>('body');
  private timer?: ReturnType<typeof setTimeout>;

  readonly note = input.required<Note>();
  readonly state = input('');
  readonly changed = output<NoteChange>();
  readonly closed = output<void>();

  protected readonly tools = TOOLS;
  protected readonly active = signal<string[]>([]);

  constructor() {
    afterNextRender(() => {
      // Set once. A binding would replace the text, and the cursor, after every save.
      this.body().nativeElement.innerHTML =
        this.sanitizer.sanitize(SecurityContext.HTML, this.note().body) ?? '';
      this.dialog().nativeElement.showModal();
      document.execCommand('defaultParagraphSeparator', false, 'p');
      document.execCommand('styleWithCSS', false, 'false');
    });
  }

  protected use({ name, command, block }: (typeof TOOLS)[number]) {
    this.body().nativeElement.focus();
    const value = block && (this.active().includes(name) ? 'p' : block);
    document.execCommand(command, false, value);
    this.liftLists();
    this.look();
    this.later();
  }

  /** The browser puts a new list inside the paragraph, which is not valid and adds blank lines. */
  private liftLists() {
    const selection = getSelection()!;
    const { anchorNode, anchorOffset, focusNode, focusOffset } = selection;
    const nested = this.body().nativeElement.querySelectorAll('p:has(> ul, > ol)');
    if (!nested.length || !anchorNode || !focusNode) return;
    nested.forEach((paragraph) => paragraph.replaceWith(...paragraph.childNodes));
    selection.setBaseAndExtent(anchorNode, anchorOffset, focusNode, focusOffset);
  }

  /** Marks the tools that apply where the cursor is. */
  protected look() {
    const block = document.queryCommandValue('formatBlock').toLowerCase();
    this.active.set(
      TOOLS.filter((tool) =>
        tool.block ? tool.block === block : document.queryCommandState(tool.command),
      ).map((tool) => tool.name),
    );
  }

  /** Other sites' colours, fonts and pictures are left behind. */
  protected paste(event: ClipboardEvent) {
    event.preventDefault();
    document.execCommand('insertText', false, event.clipboardData?.getData('text/plain') ?? '');
  }

  protected later() {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.save(), SAVE_AFTER_MS);
  }

  protected finish() {
    clearTimeout(this.timer);
    this.save();
    this.closed.emit();
  }

  private save() {
    const title = this.title().nativeElement.value;
    const text = this.body().nativeElement;
    const body = text.textContent!.trim() ? text.innerHTML : '';
    if (title !== this.note().title || body !== this.note().body)
      this.changed.emit({ title, body });
  }
}
