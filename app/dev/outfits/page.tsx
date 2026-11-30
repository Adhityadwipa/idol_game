'use client';
import { useEffect, useMemo, useState } from 'react';
import { outfits } from '@/data/catalog';
import { ConceptSchema, RaritySchema, UsageSchema, type Outfit } from '@/data/schemas';
import { ANIMATIONS } from '@/sprites/body/anchors';
import { composeCharacter, type Appearance } from '@/sprites/character';
import { loadOverrides } from '@/sprites/overrides';
import { SpriteCanvas } from '@/ui/SpriteCanvas';
import { useT } from '@/ui/settings';

const PER_PAGE = 50;
const RARITY_COLOR: Record<string, string> = { Common: 'text-lilac', Rare: 'text-sky', Epic: 'text-pink', Legendary: 'text-gold' };

const MANNEQUIN: Record<'feminine' | 'masculine', Appearance> = {
  feminine: { skin: 1, height: 1, eyeShape: 'round', eyeColor: 1, hairStyle: 'long-straight', hairColor: '#2B1D16', feminine: true },
  masculine: { skin: 2, height: 2, eyeShape: 'almond', eyeColor: 0, hairStyle: 'comma-hair', hairColor: '#1C1C2E', feminine: false },
};

function Select({ label, value, options, onChange, all }: { label: string; value: string; options: readonly string[]; onChange: (v: string) => void; all: string }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-sm text-lilac">{label}</span>
      <select className="px-input" value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{all}</option>
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </label>
  );
}

function OutfitCard({ o, body }: { o: Outfit; body: 'auto' | 'feminine' | 'masculine' }) {
  const kind = body === 'auto' ? (o.silhouette === 'masculine' ? 'masculine' : 'feminine') : body;
  const app = MANNEQUIN[kind];
  return (
    <article className="flex flex-col items-center gap-1 bg-night/60 p-2 text-center" data-testid="outfit-card">
      <SpriteCanvas
        cacheKey={`outfit-${o.id}-${kind}`}
        frames={() => ANIMATIONS.idle.frames.map((_, f) => composeCharacter(app, o.sprite, 'idle', f))}
        fps={2}
        scale={3}
        title={o.name}
      />
      <h3 className="text-sm leading-tight font-semibold">{o.name}</h3>
      <p className="text-xs text-lilac">
        {o.id} · {o.usage}
      </p>
      <p className={`text-xs ${RARITY_COLOR[o.rarity]}`}>{o.rarity}</p>
      <div className="flex items-center gap-1 text-xs">
        {o.palette.hex.map((h) => (
          <span key={h} className="inline-block h-4 w-4 border-2 border-night" style={{ background: h }} title={h} />
        ))}
        <span className="text-lilac">{o.palette.name}</span>
      </div>
      <p className="text-xs text-lilac">
        {o.sprite.material} · {o.sprite.motif} ({o.sprite.motif_render})
      </p>
    </article>
  );
}

export default function DevOutfits() {
  const t = useT();
  const all = useMemo(() => outfits(), []);
  const [ready, setReady] = useState(false);
  const [q, setQ] = useState('');
  const [concept, setConcept] = useState('');
  const [usage, setUsage] = useState('');
  const [rarity, setRarity] = useState('');
  const [render, setRender] = useState('');
  const [body, setBody] = useState<'auto' | 'feminine' | 'masculine'>('auto');
  const [page, setPage] = useState(1);

  useEffect(() => {
    void loadOverrides().finally(() => setReady(true));
  }, []);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return all.filter(
      (o) =>
        (!concept || o.concept === concept) &&
        (!usage || o.usage === usage) &&
        (!rarity || o.rarity === rarity) &&
        (!render || o.sprite.motif_render === render) &&
        (!s || o.name.toLowerCase().includes(s) || o.id.toLowerCase().includes(s)),
    );
  }, [all, q, concept, usage, rarity, render]);
  const pages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const cur = Math.min(page, pages);
  const shown = filtered.slice((cur - 1) * PER_PAGE, cur * PER_PAGE);
  const reset = <T,>(fn: (v: T) => void) => (v: T) => {
    fn(v);
    setPage(1);
  };

  const pager = (
    <div className="flex flex-wrap items-center gap-3">
      <button className="px-btn secondary" disabled={cur <= 1} onClick={() => setPage(cur - 1)}>
        ◀ {t('dev.outfits.prev')}
      </button>
      <span>{t('dev.outfits.page', { page: cur, pages })}</span>
      <button className="px-btn secondary" disabled={cur >= pages} onClick={() => setPage(cur + 1)}>
        {t('dev.outfits.next')} ▶
      </button>
      <span className="text-lilac">{t('dev.outfits.count', { shown: filtered.length, total: all.length })}</span>
    </div>
  );

  if (!ready) return <p className="p-6">{t('common.loading')}</p>;
  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-4 p-4">
      <h1 className="text-3xl font-bold text-pink">{t('dev.outfits.title')}</h1>
      <div className="px-panel grid grid-cols-2 gap-3 p-4 md:grid-cols-3 lg:grid-cols-6">
        <label className="col-span-2 flex flex-col gap-1 md:col-span-3 lg:col-span-1">
          <span className="text-sm text-lilac">{t('dev.outfits.search')}</span>
          <input className="px-input" value={q} onChange={(e) => reset(setQ)(e.target.value)} />
        </label>
        <Select label={t('dev.outfits.concept')} value={concept} options={ConceptSchema.options} onChange={reset(setConcept)} all={t('dev.outfits.all')} />
        <Select label={t('dev.outfits.usage')} value={usage} options={UsageSchema.options} onChange={reset(setUsage)} all={t('dev.outfits.all')} />
        <Select label={t('dev.outfits.rarity')} value={rarity} options={RaritySchema.options} onChange={reset(setRarity)} all={t('dev.outfits.all')} />
        <Select label={t('dev.outfits.render')} value={render} options={['pattern', 'trim']} onChange={reset(setRender)} all={t('dev.outfits.all')} />
        <label className="flex flex-col gap-1">
          <span className="text-sm text-lilac">{t('dev.outfits.body')}</span>
          <select className="px-input" value={body} onChange={(e) => setBody(e.target.value as typeof body)}>
            <option value="auto">{t('dev.outfits.all')}</option>
            <option value="feminine">{t('dev.outfits.feminine')}</option>
            <option value="masculine">{t('dev.outfits.masculine')}</option>
          </select>
        </label>
      </div>
      {pager}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-10">
        {shown.map((o) => (
          <OutfitCard key={o.id} o={o} body={body} />
        ))}
      </div>
      {pager}
    </div>
  );
}
