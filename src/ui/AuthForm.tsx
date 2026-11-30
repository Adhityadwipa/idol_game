'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { browserSupabase } from '@/server/supabase.browser';
import { getAuthMode } from '@/lib/auth';
import { useGameT } from './game/kit';

type Mode = 'login' | 'signup' | 'reset' | 'update';

/** Formulir login/daftar/reset (SPEC §18.1): email + password ≥ 8 karakter atau magic link. */
export function AuthForm({ mode }: { mode: Mode }) {
  const { t } = useGameT();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState<{ key: string; tone: 'good' | 'bad' } | null>(null);
  const [busy, setBusy] = useState(false);
  if (getAuthMode() === 'local')
    return (
      <div className="px-panel mx-auto mt-8 max-w-md p-4">
        <p>{t('mode.local.detail')}</p>
        <Link className="px-btn mt-3 inline-block" href="/">{t('common.back')}</Link>
      </div>
    );
  const sb = browserSupabase()!;
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const run = async (fn: () => Promise<{ error: { message: string } | null }>, okKey: string, go?: string) => {
    setBusy(true);
    setMsg(null);
    const { error } = await fn();
    setBusy(false);
    if (error) setMsg({ key: error.message, tone: 'bad' });
    else {
      setMsg({ key: okKey, tone: 'good' });
      if (go) router.push(go);
    }
  };
  const valid = /^\S+@\S+\.\S+$/.test(email) && (mode === 'reset' || password.length >= 8);
  return (
    <form
      className="px-panel mx-auto mt-8 flex max-w-md flex-col gap-3 p-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (mode === 'login') void run(() => sb.auth.signInWithPassword({ email, password }), 'auth.loggedIn', '/');
        if (mode === 'signup') void run(() => sb.auth.signUp({ email, password, options: { emailRedirectTo: `${origin}/auth/callback` } }), 'auth.checkEmail');
        if (mode === 'reset') void run(() => sb.auth.resetPasswordForEmail(email, { redirectTo: `${origin}/auth/callback?next=/update-password` }), 'auth.resetSent');
        if (mode === 'update') void run(() => sb.auth.updateUser({ password }), 'auth.passwordUpdated', '/');
      }}
    >
      <h1 className="text-3xl font-bold text-pink">{t(`auth.${mode}.title`)}</h1>
      {mode !== 'update' && (
        <label className="flex flex-col gap-1">
          {t('auth.email')}
          <input className="px-input" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
      )}
      {mode !== 'reset' && (
        <label className="flex flex-col gap-1">
          {t('auth.password')}
          <input className="px-input" type="password" minLength={8} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required value={password} onChange={(e) => setPassword(e.target.value)} />
          <span className="text-sm text-lilac">{t('auth.passwordHint')}</span>
        </label>
      )}
      <button className="px-btn" type="submit" disabled={busy || (!valid && mode !== 'update')}>{t(`auth.${mode}.submit`)}</button>
      {mode === 'login' && (
        <button
          type="button"
          className="px-btn secondary"
          disabled={busy || !/^\S+@\S+\.\S+$/.test(email)}
          onClick={() => run(() => sb.auth.signInWithOtp({ email, options: { emailRedirectTo: `${origin}/auth/callback` } }), 'auth.magicSent')}
        >
          {t('auth.magic')}
        </button>
      )}
      {msg && <p className={msg.tone === 'good' ? 'text-mint' : 'text-ruby'} role="status">{t(msg.key)}</p>}
      <div className="flex flex-wrap gap-3 text-sm">
        {mode !== 'login' && <Link className="underline" href="/login">{t('auth.login.title')}</Link>}
        {mode !== 'signup' && <Link className="underline" href="/signup">{t('auth.signup.title')}</Link>}
        {mode !== 'reset' && <Link className="underline" href="/reset-password">{t('auth.reset.title')}</Link>}
      </div>
    </form>
  );
}
