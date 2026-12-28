import { ChangeDetectorRef, Component, computed, inject, OnInit, signal } from '@angular/core';
import { ConfirmDialog, LoadingSpinner } from '../../../components';
import { inOrder, Note, NoteChange, NotesService, positionIn } from '../services/notes.service';
import { dragCard } from './dragCards';
import { NoteEditor } from './NoteEditor';

const STEPS: Record<string, number> = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 };

/** The owner's notes as cards. Pinned ones stay first. */
@Component({
  selector: 'app-notes-board',
  imports: [ConfirmDialog, LoadingSpinner, NoteEditor],
  templateUrl: './NotesBoard.html',
  styleUrl: './NotesBoard.css',
})
export class NotesBoard implements OnInit {
  private readonly service = inject(NotesService);
  private readonly page = inject(ChangeDetectorRef);
  /** A new note that is closed while still empty is not kept. */
  private newId = '';
  private justDragged = false;

  protected readonly notes = signal<Note[] | undefined>(undefined);
  protected readonly openId = signal<string | null>(null);
  protected readonly deleting = signal<Note | null>(null);
  protected readonly busy = signal(false);
  protected readonly state = signal('');
  protected readonly moved = signal('');
  protected readonly error = signal('');
  protected readonly open = computed(() => this.notes()?.find((n) => n.id === this.openId()));

  ngOnInit() {
    return this.load();
  }

  protected load() {
    return this.run("Couldn't load your notes. Check your internet and try again.", async () =>
      this.notes.set(await this.service.all()),
    );
  }

  protected add() {
    return this.run("Couldn't add a note. Try again.", async () => {
      const first = this.notes()!.find((note) => !note.pinned);
      const note = await this.service.add(first ? first.position - 1 : 0);
      this.notes.update((all) => inOrder([...all!, note]));
      this.newId = note.id;
      this.edit(note);
    });
  }

  protected edit(note: Note) {
    if (this.justDragged) return;
    this.state.set('');
    this.openId.set(note.id);
  }

  protected closeEditor(note: Note) {
    this.openId.set(null);
    const latest = this.notes()!.find((n) => n.id === note.id)!;
    if (note.id !== this.newId || latest.title.trim() || latest.body.trim()) return;
    this.deleting.set(null);
    return this.removeNote(note.id);
  }

  /** Shows the change at once. Typed words stay on screen if saving fails; the rest is put back. */
  protected async change(note: Note, change: NoteChange) {
    const before = this.notes()!;
    this.notes.update((all) =>
      inOrder(all!.map((n) => (n.id === note.id ? { ...n, ...change } : n))),
    );
    this.state.set('Saving…');
    this.error.set('');
    try {
      await this.service.update(note.id, change);
      this.state.set('Saved');
    } catch {
      if (!('body' in change)) {
        const old = before.find((n) => n.id === note.id)!;
        const { pinned, position } = old;
        this.notes.update((all) =>
          inOrder(all!.map((n) => (n.id === note.id ? { ...n, pinned, position } : n))),
        );
      }
      this.state.set("Couldn't save. Check your internet and try again.");
      this.error.set("Couldn't save your last change. Check your internet and try again.");
    }
  }

  /** A finger scrolls the page, so on touch only the handle drags. */
  protected async drag(event: PointerEvent, note: Note) {
    const pressed = event.target as HTMLElement;
    const handle = !!pressed.closest('.handle');
    if (event.button || (!handle && (event.pointerType === 'touch' || pressed.closest('.tools'))))
      return;
    const card = pressed.closest<HTMLElement>('li')!;
    const { ids, dragged, clear } = await dragCard(event, card);
    this.justDragged = dragged;
    setTimeout(() => (this.justDragged = false));
    if (!ids) return;
    const saved = this.change(note, { position: positionIn(ids, note.id, this.notes()!) });
    this.page.detectChanges();
    clear();
    await saved;
  }

  protected nudge(event: KeyboardEvent, note: Note) {
    const step = STEPS[event.key];
    if (!step) return;
    event.preventDefault();
    const group = this.notes()!.filter((n) => n.pinned === note.pinned);
    const to = group.indexOf(note) + step;
    if (to < 0 || to >= group.length) return;
    const ids = group.map((n) => n.id).filter((id) => id !== note.id);
    ids.splice(to, 0, note.id);
    const handle = event.target as HTMLElement;
    const saved = this.change(note, { position: positionIn(ids, note.id, this.notes()!) });
    this.moved.set(`Moved to place ${to + 1} of ${group.length}`);
    this.page.detectChanges();
    handle.focus();
    return saved;
  }

  protected askToDelete(note: Note) {
    this.error.set('');
    this.deleting.set(note);
  }

  protected removeNote(id: string) {
    return this.run("Couldn't delete this note. Try again.", async () => {
      await this.service.remove(id);
      this.notes.update((all) => all!.filter((n) => n.id !== id));
      this.deleting.set(null);
    });
  }

  private async run(message: string, action: () => Promise<void>) {
    this.busy.set(true);
    this.error.set('');
    try {
      await action();
    } catch {
      this.error.set(message);
    } finally {
      this.busy.set(false);
    }
  }
}
