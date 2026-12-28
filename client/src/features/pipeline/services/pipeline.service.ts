import { inject, Injectable } from '@angular/core';
import { SUPABASE } from '../../../core/network/supabase';

/** The database allows only these. */
export const STAGES = ['Saved', 'Applied', 'Screening', 'Interview', 'Offer', 'Closed'] as const;
export type Stage = (typeof STAGES)[number];

export interface SavedJob {
  id: string;
  source_id: string | null;
  title: string;
  company: string;
  place: string;
  salary: string;
  link: string;
  stage: Stage;
  /** A date such as 2026-12-28. */
  applied_on: string | null;
  next_step: string;
  notes: string;
}
export type JobChange = Partial<Omit<SavedJob, 'id' | 'source_id'>>;

const COLUMNS =
  'id, source_id, title, company, place, salary, link, stage, applied_on, next_step, notes';

@Injectable({ providedIn: 'root' })
export class PipelineService {
  private readonly supabase = inject(SUPABASE);

  async all(): Promise<SavedJob[]> {
    const { data, error } = await this.supabase
      .from('job')
      .select(COLUMNS)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data as SavedJob[];
  }

  async add(job: Partial<Omit<SavedJob, 'id'>> = {}): Promise<SavedJob> {
    const { data, error } = await this.supabase.from('job').insert(job).select(COLUMNS).single();
    if (error) throw error;
    return data as SavedJob;
  }

  async update(id: string, change: JobChange) {
    const { error } = await this.supabase.from('job').update(change).eq('id', id);
    if (error) throw error;
  }

  async remove(id: string) {
    const { error } = await this.supabase.from('job').delete().eq('id', id);
    if (error) throw error;
  }
}
