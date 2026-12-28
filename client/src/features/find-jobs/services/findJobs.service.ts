import { inject, Injectable } from '@angular/core';
import { Api, ApiError } from '../../../core/network/api';

/** The server returns these shapes; see backend/server/findJobs.ts and findFounders.ts. */
export interface Job {
  id: string;
  title: string;
  company: string;
  place: string;
  remote: boolean;
  salary: string;
  experience: string;
  skills: string[];
  posted: string;
  link: string;
}
export interface Founder {
  id: string;
  person: string;
  company: string;
  about: string;
  place: string;
  india: boolean;
  remote: boolean;
  email: string;
  phone: string;
  contactOf: 'founder' | 'company';
  website: string;
  source: string;
  reasons: string[];
}
export type Role = 'development' | 'design';

/** Names as the job service spells them, busiest first. */
export const CITIES = [
  'Bengaluru',
  'Hyderabad',
  'Chennai',
  'Pune',
  'Mumbai',
  'Delhi',
  'Gurugram',
  'Noida',
  'Kolkata',
  'Ahmedabad',
  'Kochi',
  'Coimbatore',
  'Jaipur',
  'Indore',
  'Chandigarh',
  'Bhubaneswar',
];

export function searchError(error: unknown) {
  const status = error instanceof ApiError ? error.status : -1;
  if (status === 0)
    return "Couldn't reach the NuvoAI server. It may still be starting, so try again in a minute.";
  if (status === 401) return 'Your sign-in has expired. Sign out, then sign in again.';
  return "Couldn't finish this search. Try again in a minute.";
}

@Injectable({ providedIn: 'root' })
export class FindJobsService {
  private readonly api = inject(Api);
  private foundersFound?: Promise<Founder[]>;

  jobs(role: Role, place: string, offset = 0) {
    return this.api.post<{ jobs: Job[]; total: number; next: number | null }>('find/jobs', {
      role,
      place,
      offset,
    });
  }

  /** Kept while the app is open, because the first search reads many websites. */
  founders() {
    this.foundersFound ??= this.api
      .post<{ founders: Founder[] }>('find/founders')
      .then(({ founders }) => founders)
      .catch((error) => {
        this.foundersFound = undefined;
        throw error;
      });
    return this.foundersFound;
  }
}
