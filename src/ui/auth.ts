'use client';
// Status sesi di browser. Mode lokal: pengguna palsu. Mode Supabase: sesi email.
import { create } from 'zustand';
import { browserSupabase } from '@/server/supabase.browser';
import { createLocalClient, createServerClient } from '@/game/client';
import { useGame } from '@/game/store';
import { getAuthMode, LOCAL_USER, type SessionUser } from '@/lib/auth';

interface AuthState {
  ready: boolean;
  user: SessionUser | null;
  init: () => Promise<void>;
  signOut: () => Promise<void>;
}

export const useAuth = create<AuthState>((set) => ({
  ready: false,
  user: null,
  async init() {
    if (getAuthMode() === 'local') {
      useGame.getState().setClient(createLocalClient());
      set({ ready: true, user: LOCAL_USER });
      return;
    }
    const sb = browserSupabase()!;
    const apply = (u: { id: string; email?: string | null } | null | undefined) => {
      useGame.getState().setClient(u ? createServerClient() : createLocalClient());
      set({ ready: true, user: u ? { id: u.id, email: u.email ?? null, mode: 'supabase' } : null });
    };
    const { data } = await sb.auth.getUser();
    apply(data.user);
    sb.auth.onAuthStateChange((_e: string, session: { user?: { id: string; email?: string | null } } | null) => apply(session?.user));
  },
  async signOut() {
    await browserSupabase()?.auth.signOut();
    useGame.getState().exit();
    set({ user: null });
  },
}));
