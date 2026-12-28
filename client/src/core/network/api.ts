import { inject, Injectable } from '@angular/core';
import { env } from '../config/env.config';
import { SUPABASE } from './supabase';

/** `status` is 0 when the server could not be reached. */
export class ApiError extends Error {
  constructor(readonly status: number) {
    super(`API answered ${status}`);
  }
}

/** The NuvoAI server in backend/server. */
@Injectable({ providedIn: 'root' })
export class Api {
  private readonly supabase = inject(SUPABASE);

  async post<T>(route: string, body: object = {}): Promise<T> {
    const { data } = await this.supabase.auth.getSession();
    let response: Response;
    try {
      response = await fetch(`${env.apiUrl}/${route}`, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${data.session?.access_token}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify(body),
      });
    } catch {
      throw new ApiError(0);
    }
    if (!response.ok) throw new ApiError(response.status);
    return response.json();
  }
}
