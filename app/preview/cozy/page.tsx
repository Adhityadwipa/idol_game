'use client';
// Pratinjau arah desain "cozy": papan karakter + kartu info + kartu bangun, terinspirasi pola UI game manajemen santai.
// Tidak ditautkan dari menu; tidak mengubah tampilan game.
import { useMemo, useState } from 'react';
import { FACILITIES } from '@/engine';
import { makeRng } from '@/engine/core';
import { generateIdol, skillRank } from '@/engine/idol';
import { signingFee } from '@/engine/recruit';
import { outfitSprite } from '@/engine/style';
import { newGame } from '@/engine/world';
import { IdolSprite, useGameT } from '@/ui/game/kit';

const INK = '#2A2238';
const CREAM = '#FFF8EC';
const MINT = '#5FD38A';

export default function CozyPreview() {
  const { t, money } = useGameT();
  const idols = useMemo(() => {
    const s = newGame({ seed: 7, agencyName: 'Preview' });
    return Array.from({ length: 24 }, (_, k) => generateIdol(s, makeRng(100 + k), { quality: 0.3 + (k % 5) * 0.1 }));
  }, []);
  const [pick, setPick] = useState<string | null>(idols[8]!.id);
  const sel = idols.find((i) => i.id === pick);
  const card = { background: CREAM, color: INK, border: `4px solid ${INK}`, borderRadius: 18, boxShadow: `0 5px 0 ${INK}` } as const;

  return (
    <main className="min-h-dvh p-4 text-base" style={{ background: 'linear-gradient(#8FD3E8, #CFEFF5)', color: INK }}>
      <div className="mx-auto flex max-w-4xl flex-col gap-4">
        <div style={card} className="p-3">
          <h1 className="text-2xl font-bold">{t('previewCozy.title')}</h1>
          <p className="text-sm">{t('previewCozy.note')}</p>
          <ul className="mt-2 list-disc pl-5 text-sm">
            {[1, 2, 3, 4, 5].map((n) => <li key={n}>{t(`previewCozy.p${n}`)}</li>)}
          </ul>
        </div>

        {/* 1. Papan trainee bergaya katalog: sel putih bergaris, karakter berdiri penuh */}
        <section className="relative overflow-hidden" style={{ ...card, background: '#fff' }}>
          <div className="grid grid-cols-4 sm:grid-cols-6" style={{ gap: 2, background: '#D9D3E6' }}>
            {idols.map((i) => (
              <button key={i.id} type="button" onClick={() => setPick(i.id)} aria-pressed={pick === i.id} aria-label={i.stage_name}
                className="relative flex min-h-24 items-end justify-center bg-white pt-2"
                style={pick === i.id ? { outline: `4px solid ${MINT}`, outlineOffset: -4, zIndex: 1 } : undefined}>
                <span className="absolute bottom-1 h-1.5 w-10 rounded-full" style={{ background: '#0002' }} />
                <span className="relative"><IdolSprite app={i.appearance} outfit={outfitSprite(i)} scale={3} /></span>
              </button>
            ))}
          </div>
          <div className="pointer-events-none absolute inset-x-0 bottom-0 p-3" style={{ background: 'linear-gradient(transparent, #fff 60%)' }}>
            <div className="text-4xl font-bold leading-none tracking-tight">{t('previewCozy.headline')}</div>
            <div className="text-xl font-bold">{t('previewCozy.sub')}</div>
          </div>
        </section>

        {/* 2. Kartu info kandidat: syarat & isi, tombol aksi hijau besar */}
        {sel && (
          <section className="mx-auto w-full max-w-sm p-4" style={{ ...card, border: `5px solid ${MINT}`, boxShadow: `0 0 0 4px ${INK}, 0 8px 0 4px ${INK}` }}>
            <div className="mb-2 text-center text-2xl font-bold">{sel.stage_name}</div>
            <div className="flex gap-3">
              <div className="flex flex-col items-center">
                <span className="flex size-24 items-end justify-center overflow-hidden rounded-full" style={{ background: '#E9E2F5', border: `3px solid ${INK}` }}>
                  <IdolSprite app={sel.appearance} outfit={outfitSprite(sel)} scale={3} anim="wave" />
                </span>
                <span className="mt-1 rounded-full px-2 text-sm font-bold" style={{ background: '#FF8FB8', color: '#fff', border: `2px solid ${INK}` }}>{t(`market.${sel.nationality}`)}</span>
              </div>
              <ul className="flex-1 text-sm leading-6">
                <li>• {t('stat.vocal')}: <b>{Math.round(sel.stats.vocal)}</b></li>
                <li>• {t('stat.dance')}: <b>{Math.round(sel.stats.dance)}</b></li>
                <li>• {t('stat.rap')}: <b>{Math.round(sel.stats.rap)}</b></li>
                <li>• {t('stat.visual')}: <b>{Math.round(sel.stats.visual)}</b></li>
                <li>• {t('rank.skill')}: <b>{skillRank(sel)}</b> · {sel.age}</li>
              </ul>
            </div>
            <div className="mt-2 flex flex-wrap gap-1">
              {sel.traits.map((tr) => <span key={tr} className="rounded-full px-2 text-sm" style={{ background: '#EFE7D6', border: `2px solid ${INK}` }}>{t(`trait.${tr}`)}</span>)}
            </div>
            <button type="button" className="mx-auto mt-3 flex min-h-12 w-48 flex-col items-center justify-center rounded-2xl font-bold text-white" style={{ background: MINT, border: `3px solid ${INK}`, boxShadow: `0 4px 0 ${INK}` }}>
              <span>{t('previewCozy.recruit')}</span>
              <span className="text-sm">{money(signingFee(sel.stats))}</span>
            </button>
          </section>
        )}

        {/* 3. Kartu bangun fasilitas: ikon besar + tombol hijau */}
        <section style={card} className="p-3">
          <h2 className="mb-2 text-xl font-bold">{t('previewCozy.build')}</h2>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {FACILITIES.slice(0, 5).map((f, k) => (
              <div key={f} className="flex flex-col items-center gap-1 rounded-2xl p-2" style={{ background: '#fff', border: `3px solid ${k === 1 ? '#F5C842' : INK}` }}>
                <span className="flex size-14 items-center justify-center rounded-xl text-3xl" style={{ background: ['#FFD9E6', '#D8F3E3', '#DCE9FF', '#FFF1C9', '#EADFFF'][k] }} aria-hidden>{['💃', '🎤', '🎧', '🎚️', '🛏️'][k]}</span>
                <span className="text-center text-sm font-bold leading-tight">{t(`fac.${f}`)}</span>
                <button type="button" className="mt-auto min-h-11 w-full rounded-xl text-sm font-bold text-white" style={{ background: MINT, border: `3px solid ${INK}` }}>{t('previewCozy.buildBtn')}</button>
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
