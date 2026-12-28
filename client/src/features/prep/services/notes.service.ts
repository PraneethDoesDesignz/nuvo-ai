import { inject, Injectable } from '@angular/core';
import { SUPABASE } from '../../../core/network/supabase';

export interface Note {
  id: string;
  title: string;
  body: string;
  pinned: boolean;
  position: number;
}
export type NoteChange = Partial<Omit<Note, 'id'>>;

const COLUMNS = 'id, title, body, pinned, position';

export const inOrder = (notes: Note[]) =>
  [...notes].sort((a, b) => Number(b.pinned) - Number(a.pinned) || a.position - b.position);

/**
 * The position that puts a note at its place in `ids`, among notes that are pinned like it.
 * shortcut: halves the gap each time, so about 50 moves into the same gap use it up. Renumber then.
 */
export function positionIn(ids: string[], id: string, notes: Note[]) {
  const find = (other: string) => notes.find((note) => note.id === other)!;
  const group = ids.filter((other) => find(other).pinned === find(id).pinned);
  const at = group.indexOf(id);
  const before = group[at - 1] && find(group[at - 1]).position;
  const after = group[at + 1] && find(group[at + 1]).position;
  if (typeof before !== 'number') return typeof after === 'number' ? after - 1 : 0;
  return typeof after === 'number' ? (before + after) / 2 : before + 1;
}

@Injectable({ providedIn: 'root' })
export class NotesService {
  private readonly supabase = inject(SUPABASE);

  async all(): Promise<Note[]> {
    const { data, error } = await this.supabase.from('note').select(COLUMNS);
    if (error) throw error;
    return inOrder(data as Note[]);
  }

  async add(position: number): Promise<Note> {
    const { data, error } = await this.supabase
      .from('note')
      .insert({ position })
      .select(COLUMNS)
      .single();
    if (error) throw error;
    return data as Note;
  }

  async update(id: string, change: NoteChange) {
    const { error } = await this.supabase.from('note').update(change).eq('id', id);
    if (error) throw error;
  }

  async remove(id: string) {
    const { error } = await this.supabase.from('note').delete().eq('id', id);
    if (error) throw error;
  }
}
