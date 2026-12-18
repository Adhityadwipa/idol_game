'use client';
// Pratinjau desain karakter gaya kartun (garis tinta tebal, kepala besar). Tidak mengubah karakter di game.
import { useMemo, useState } from 'react';
import { makeRng } from '@/engine/core';
import { generateIdol } from '@/engine/idol';
import { outfitSprite } from '@/engine/style';
import { newGame } from '@/engine/world';
import { IdolSprite, useGameT } from '@/ui/game/kit';
import { CartoonIdol, lookFor } from './CartoonIdol';

const INK = '#2A2238';
const card = { background: '#FFF8EC', color: INK, border: `4px solid ${INK}`, borderRadius: 18, boxShadow: `0 5px 0 ${INK}` } as const;

export default function CartoonPreview() {
  const { t } = useGameT();
  const idols = useMemo(() => {
    const s = newGame({ seed: 11, agencyName: 'Preview' });
    return Array.from({ length: 24 }, (_, k) => generateIdol(s, makeRng(300 + k), { quality: 0.5 }));
  }, []);
  const [pick, setPick] = useState(idols[0]!.id);
  const sel = idols.find((i) => i.id === pick)!;
  return (
    <main className="min-h-dvh p-4 text-base" style={{ background: 'linear-gradient(#8FD3E8, #CFEFF5)', color: INK }}>
      <div className="mx-auto flex max-w-4xl flex-col gap-4">
        <div style={card} className="p-3">
          <h1 className="text-2xl font-bold">{t('previewToon.title')}</h1>
          <p className="text-sm">{t('previewToon.note')}</p>
        </div>
        <section style={card} className="flex items-end justify-center gap-6 p-4">
          <div className="flex flex-col items-center"><CartoonIdol app={sel.appearance} look={lookFor(sel.id, sel.appearance)} size={150} /><b>{sel.stage_name}</b><span className="text-sm">{t('previewToon.new')}</span></div>
          <div className="flex flex-col items-center"><IdolSprite app={sel.appearance} outfit={outfitSprite(sel)} scale={6} /><span className="text-sm">{t('previewToon.old')}</span></div>
        </section>
        <section className="overflow-hidden" style={{ ...card, background: '#fff' }}>
          <div className="grid grid-cols-4 sm:grid-cols-6" style={{ gap: 2, background: '#D9D3E6' }}>
            {idols.map((i) => (
              <button key={i.id} type="button" onClick={() => setPick(i.id)} aria-pressed={pick === i.id} aria-label={i.stage_name} className="flex min-h-11 justify-center bg-white pt-1"
                style={pick === i.id ? { outline: '4px solid #5FD38A', outlineOffset: -4 } : undefined}>
                <CartoonIdol app={i.appearance} look={lookFor(i.id, i.appearance)} size={70} />
              </button>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
