import { InjectionToken } from '@angular/core';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { env } from '../config/env.config';

export const SUPABASE = new InjectionToken<SupabaseClient>('supabase', {
  factory: () => createClient(env.supabaseUrl, env.supabasePublishableKey),
});
