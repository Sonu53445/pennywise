import { NextRequest } from 'next/server';
import { createClient as createAdminClient } from '@supabase/supabase-js';
import { createServerSupabaseClient } from './server';
import { isSupabaseConfigured } from './client';

export interface AuthorizedActor {
  authorized: boolean;
  isCron: boolean;
  userId: string;
  mode: 'supabase' | 'cron' | 'local_demo';
  error?: string;
}

export function isValidCronAuth(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  const authHeader = req.headers.get('authorization');
  if (!authHeader) return false;
  if (!secret) {
    return authHeader === 'Bearer dev_local_cron_secret';
  }
  return authHeader === `Bearer ${secret}`;
}

/**
 * Resolves the calling actor cleanly:
 * - Valid CRON_SECRET bearer token -> authorized cron actor
 * - Configured Supabase -> requires valid authenticated user from cookie session
 * - Unconfigured Supabase (local demo mode) -> scoped local demo user
 */
export async function resolveAuthorizedActor(
  req: NextRequest,
  fallbackUserId = 'student-demo-user'
): Promise<AuthorizedActor> {
  if (isValidCronAuth(req)) {
    return {
      authorized: true,
      isCron: true,
      userId: fallbackUserId,
      mode: 'cron',
    };
  }

  if (isSupabaseConfigured()) {
    const supabase = await createServerSupabaseClient();
    if (!supabase) {
      return {
        authorized: false,
        isCron: false,
        userId: '',
        mode: 'supabase',
        error: 'Supabase client unavailable',
      };
    }

    const { data, error } = await supabase.auth.getUser();
    if (error || !data?.user) {
      return {
        authorized: false,
        isCron: false,
        userId: '',
        mode: 'supabase',
        error: 'Authentication required to access AI financial endpoints.',
      };
    }

    return {
      authorized: true,
      isCron: false,
      userId: data.user.id,
      mode: 'supabase',
    };
  }

  return {
    authorized: true,
    isCron: false,
    userId: fallbackUserId || 'student-demo-user',
    mode: 'local_demo',
  };
}

export function createServiceRoleClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey || !url.startsWith('http')) {
    return null;
  }
  return createAdminClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
