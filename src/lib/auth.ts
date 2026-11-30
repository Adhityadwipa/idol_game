// Mode auth: Supabase bila .env.local diisi (Fase 4), selain itu "mode lokal" dengan pengguna palsu.
export type AuthMode = 'supabase' | 'local';

export interface SessionUser {
  id: string;
  email: string | null;
  mode: AuthMode;
}

export function isSupabaseConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

export function getAuthMode(): AuthMode {
  return isSupabaseConfigured() ? 'supabase' : 'local';
}

export const LOCAL_USER: SessionUser = { id: 'local-player', email: null, mode: 'local' };

/** Pengguna saat ini. Fase 4 menggantinya dengan sesi Supabase. */
export async function getCurrentUser(): Promise<SessionUser> {
  return LOCAL_USER;
}
