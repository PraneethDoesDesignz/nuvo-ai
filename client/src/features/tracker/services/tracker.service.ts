import { inject, Injectable } from '@angular/core';
import { SUPABASE } from '../../../core/network/supabase';

/** The database allows only these. */
export const STATUSES = [
  'To Contact',
  'Contacted',
  'Replied',
  'In Conversation',
  'No Response',
  'Closed',
] as const;
export type Status = (typeof STATUSES)[number];

export interface Contact {
  id: string;
  source_id: string | null;
  name: string;
  company: string;
  email: string;
  phone: string;
  link: string;
  status: Status;
  /** A date such as 2026-12-28. */
  contacted_on: string | null;
  notes: string;
}
export type ContactChange = Partial<Omit<Contact, 'id' | 'source_id'>>;

const COLUMNS = 'id, source_id, name, company, email, phone, link, status, contacted_on, notes';

@Injectable({ providedIn: 'root' })
export class TrackerService {
  private readonly supabase = inject(SUPABASE);

  async all(): Promise<Contact[]> {
    const { data, error } = await this.supabase
      .from('contact')
      .select(COLUMNS)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data as Contact[];
  }

  async add(contact: Partial<Omit<Contact, 'id'>> = {}): Promise<Contact> {
    const { data, error } = await this.supabase
      .from('contact')
      .insert(contact)
      .select(COLUMNS)
      .single();
    if (error) throw error;
    return data as Contact;
  }

  async update(id: string, change: ContactChange) {
    const { error } = await this.supabase.from('contact').update(change).eq('id', id);
    if (error) throw error;
  }

  async remove(id: string) {
    const { error } = await this.supabase.from('contact').delete().eq('id', id);
    if (error) throw error;
  }
}
