'use client';
import { useEffect, useState } from 'react';
import changelog from '@data/changelog.json';
import { Modal, useGameT } from './kit';

type Entry = { version: string; notes: Record<string, string[]> };
const LOG = changelog as Entry[]; // newest first
const KEY = 'kas-seen-version';
export const APP_VERSION = LOG[0]!.version;

/** Pop-up "Yang baru" sekali per versi baru. */
export function WhatsNew() {
  const { t, locale } = useGameT();
  const [seen, setSeen] = useState<string | null>(APP_VERSION);
  useEffect(() => {
    let v: string | null = null;
    try { v = localStorage.getItem(KEY); } catch { /* storage diblokir: anggap belum pernah lihat */ }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage hanya terbaca setelah hidrasi
    setSeen(v);
  }, []);
  if (seen !== null && parseFloat(seen) >= parseFloat(APP_VERSION)) return null;
  const fresh = LOG.filter((e) => seen === null || parseFloat(e.version) > parseFloat(seen));
  const close = () => {
    try { localStorage.setItem(KEY, APP_VERSION); } catch { /* abaikan */ }
    setSeen(APP_VERSION);
  };
  return (
    <Modal title={t('chg.title', { v: APP_VERSION })} onClose={close} actions={<button className="px-btn gold" onClick={close}>{t('chg.ok')}</button>}>
      <div className="flex flex-col gap-3">
        {(fresh.length ? fresh : LOG.slice(0, 1)).map((e) => (
          <div key={e.version}>
            <div className="font-bold text-gold">V{e.version}</div>
            <ul className="list-disc pl-5">{(e.notes[locale] ?? e.notes.id ?? []).map((n) => <li key={n}>{n}</li>)}</ul>
          </div>
        ))}
      </div>
    </Modal>
  );
}
