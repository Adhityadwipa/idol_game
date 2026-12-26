'use client';
import Link from 'next/link';
import { idolTag } from '@/engine/idol';
import { useEffect, useMemo, useState } from 'react';
import { hair as hairCat, makeup as makeupCat, merchItems, outfits, pills } from '@/data/catalog';
import { merchLinesOf, merchSlots, merchUnits } from '@/engine/shop';
import { GroupStick, Logo } from '@/ui/game/assets';
import type { Idol, StatKey } from '@/engine';
import { skillRank } from '@/engine/idol';
import { ConceptSchema, type Outfit } from '@/data/schemas';
import { balance } from '@/engine/core';
import { makeupLayers, GACHA_RARITIES, gachaPool, outfitLine, outfitSprite, owns, type GachaBanner } from '@/engine/style';
import { useGame } from '@/game/store';
import { composeCharacter, DEFAULT_APPEARANCE, type Appearance } from '@/sprites/character';
import { hairForGirl } from '@/sprites/hair';
import { isAccessoryType } from '@/sprites/headwear';
import { SpriteCanvas } from '@/ui/SpriteCanvas';
import { conceptStyle, inkOn } from '@/ui/game/conceptStyle';
import { Card, PageTitle, Portrait, PxIcon, Tag, useGameT } from '@/ui/game/kit';

type TabId = 'gacha' | 'pill' | 'merch' | 'outfit' | 'hair' | 'accessory' | 'makeup';
type Line = 'girl' | 'boy' | 'unisex';
const PER = 24;
const RARITY_COLOR: Record<string, string> = { Common: '#B39DDB', Rare: '#4FA3FF', Epic: '#FF6FA8', Legendary: '#FFC857' };
const LINE_ICON: Record<string, string> = { girl: 'female', boy: 'male', all: 'outfit', unisex: 'fans' };
const MANNEQUIN: Record<'girl' | 'boy', Appearance> = {
  girl: { ...DEFAULT_APPEARANCE, feminine: true, hairStyle: 'long-straight', hairColor: '#3A2418' },
  boy: { ...DEFAULT_APPEARANCE, feminine: false, hairStyle: 'slicked-back', hairColor: '#2B1D16' },
};
const mannequinFor = (o: Outfit) => MANNEQUIN[outfitLine(o) === 'boy' ? 'boy' : 'girl'];

/** Kartu outfit kecil dengan sprite manekin. */
function OutfitThumb({ o, scale = 2 }: { o: Outfit; scale?: number }) {
  const app = mannequinFor(o);
  return <SpriteCanvas cacheKey={`shop|${o.id}|${app.feminine}`} frames={() => [composeCharacter(app, o.sprite, 'idle', 0)]} scale={scale} />;
}

export default function ShopPage() {
  const { t, money } = useGameT();
  const s = useGame((x) => x.state)!;
  const dispatch = useGame((x) => x.dispatch);
  const cash = s.agencies[s.player_agency_id]!.money;
  const [tab, setTab] = useState<TabId>('gacha');
  const [banner, setBanner] = useState<GachaBanner>('girl');
  const [line, setLine] = useState<Line | ''>('');
  const [concept, setConcept] = useState('');
  const [page, setPage] = useState(1);
  const [reveal, setReveal] = useState(0); // naik tiap tarikan agar animasi kartu diputar ulang
  const g = balance.gacha;
  const gs = s.gacha ?? { pulls: 0, pity: 0, last: [] };

  const pool = useMemo(() => gachaPool(banner), [banner]);
  const poolCount = Object.fromEntries(GACHA_RARITIES.map((r) => [r, pool.filter((o) => o.rarity === r).length]));
  const exclusive = pool.filter((o) => o.unlock === 'gacha').length;
  const shopList = useMemo(
    () => outfits().filter((o) => o.unlock === 'shop' && (!line || outfitLine(o) === line) && (!concept || o.concept === concept)).sort((a, b) => a.price - b.price),
    [line, concept],
  );
  const hairList = [...hairCat()].filter((h) => h.rarity !== 'Legendary' && (!line || line === 'unisex' || (hairForGirl(h.sprite.style) ? 'girl' : 'boy') === line)).sort((a, b) => a.price - b.price);
  const isAcc = tab === 'accessory';
  const mkList = makeupCat().filter((m) => isAccessoryType(m.type) === isAcc).sort((a, b) => a.price - b.price);
  const len = tab === 'outfit' ? shopList.length : tab === 'hair' ? hairList.length : mkList.length;
  const pages = Math.max(1, Math.ceil(len / PER));
  const cur = Math.min(page, pages);
  const linePicker = (lines: (Line | '')[]) => (
    <div className="flex gap-1 *:flex-1">
      {lines.map((l) => (
        <button key={l || 'all'} aria-pressed={line === l} className={`px-btn ${line === l ? '' : 'secondary'}`} onClick={() => { setLine(l); setPage(1); }}>
          <PxIcon name={LINE_ICON[l || 'all']!} /> {l ? t(`dr.line.${l}`) : t('dr.fit.all')}
        </button>
      ))}
    </div>
  );
  const slice = <T,>(a: T[]) => a.slice((cur - 1) * PER, cur * PER);
  const ownedOutfits = outfits().filter((o) => owns(s, o.id)).length;

  const pull = (count: 1 | 10) => {
    dispatch({ type: 'gacha_pull', count, banner });
    setReveal((n) => n + 1);
  };
  const BuyBtn = ({ id, price }: { id: string; price: number }) =>
    owns(s, id) ? <Tag tone="mint">✓ {t('shop.owned')}</Tag> : (
      <button className="px-btn secondary w-full" disabled={cash < price} onClick={() => dispatch({ type: 'buy_item', item_id: id })}>{money(price)}</button>
    );

  return (
    <div className="flex flex-col gap-3">
      <PageTitle icon="outfit" right={<Tag tone="gold">{t('shop.collection', { n: ownedOutfits, total: outfits().length })}</Tag>}>{t('nav.shop')}</PageTitle>
      <div className="grid grid-cols-3 gap-1 sm:grid-cols-7" role="tablist">
        {(['gacha', 'pill', 'merch', 'outfit', 'hair', 'accessory', 'makeup'] as TabId[]).map((k) => (
          <button key={k} role="tab" aria-selected={tab === k} data-testid={`shop-tab-${k}`} className={`px-btn ${tab === k ? '' : 'secondary'}`} onClick={() => { setTab(k); setPage(1); }}>
            <PxIcon name={k === 'gacha' ? 'gift' : k === 'pill' ? 'heart' : k === 'merch' ? 'lightstick' : k === 'accessory' ? 'star' : k} /> <span className="text-sm">{t(`shop.tab.${k}`)}</span>
          </button>
        ))}
      </div>
      <Link href="/game/dressing" className="px-btn secondary self-start"><PxIcon name="outfit" /> {t('shop.toDressing')}</Link>

      {tab === 'gacha' && (
        <>
          <div className="grid grid-cols-3 gap-2">
            {(['girl', 'boy', 'all'] as GachaBanner[]).map((b) => (
              <button key={b} data-testid={`gacha-banner-${b}`} aria-pressed={banner === b} onClick={() => setBanner(b)}
                className={`flex flex-col items-center gap-1 border-4 p-2 ${banner === b ? 'border-gold' : 'border-night'}`}
                style={{ background: b === 'girl' ? 'linear-gradient(#FF6FA8,#7A3B8F)' : b === 'boy' ? 'linear-gradient(#4FA3FF,#2E2A6B)' : 'linear-gradient(#FFC857,#B0457A)' }}>
                <PxIcon name={LINE_ICON[b]!} scale={3} />
                <b className="text-snow">{t(`shop.banner.${b}`)}</b>
              </button>
            ))}
          </div>
          <Card>
            <h2 className="mb-2 text-xl font-bold text-gold">{t('shop.rates')}</h2>
            <ul className="flex flex-col gap-1 text-sm">
              {GACHA_RARITIES.map((r) => (
                <li key={r} className="flex items-center gap-2">
                  <span className="px-rarity w-24 font-bold" style={{ color: RARITY_COLOR[r] }}>{r}</span>
                  <span className="h-3 flex-1 bg-night"><span className="block h-3" style={{ width: `${Math.max(2, g.rates[r] * 100)}%`, background: RARITY_COLOR[r] }} /></span>
                  <b className="w-12 text-right">{Math.round(g.rates[r] * 100)}%</b>
                  <span className="w-20 text-right text-xs text-lilac">{t('shop.items', { n: poolCount[r] ?? 0 })}</span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-sm text-lilac">{t('shop.rules', { pity: g.pity_legendary, ex: exclusive })}</p>
            <p className="mt-1 text-sm font-bold text-gold" data-testid="gacha-pity">{t('shop.pity', { n: g.pity_legendary - gs.pity })}</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button className="px-btn secondary" data-testid="gacha-1" disabled={cash < g.cost_single} onClick={() => pull(1)}>{t('shop.pull1')} · {money(g.cost_single)}</button>
              <button className="px-btn gold" data-testid="gacha-10" disabled={cash < g.cost_ten} onClick={() => pull(10)}>{t('shop.pull10')} · {money(g.cost_ten)}</button>
            </div>
          </Card>
          {gs.last.length > 0 && (
            <Card>
              <h2 className="mb-2 text-xl font-bold text-gold">{t('shop.result')}</h2>
              <div key={reveal} className="grid grid-cols-2 gap-2 sm:grid-cols-5" data-testid="gacha-result">
                {gs.last.map((x, k) => {
                  const o = outfits().find((y) => y.id === x.id);
                  if (!o) return null;
                  const c = RARITY_COLOR[x.rarity] ?? '#B39DDB';
                  return (
                    <div key={k} className="flex flex-col items-center gap-1 border-4 bg-night/70 p-2 text-center" style={{ borderColor: c, boxShadow: x.rarity === 'Legendary' || x.rarity === 'Epic' ? `0 0 12px ${c}` : undefined, animation: 'px-pop .35s both', animationDelay: `${k * 90}ms` }}>
                      <span className="px-1 text-xs font-bold" style={{ background: c, color: inkOn(c) }}>{x.rarity}</span>
                      <OutfitThumb o={o} />
                      <span className="text-xs leading-tight">{o.name}</span>
                      {x.dupe ? <span className="text-xs text-lilac">{t('shop.dupe', { m: money(x.refund) })}</span> : <Tag tone="mint">{t('shop.new')}</Tag>}
                    </div>
                  );
                })}
              </div>
            </Card>
          )}
        </>
      )}

      {tab === 'pill' && <PillShop />}
      {tab === 'merch' && <MerchShop />}

      {tab === 'outfit' && (
        <>
          {linePicker(['', 'girl', 'boy', 'unisex'])}
          <div className="flex flex-wrap gap-1">
            {['', ...ConceptSchema.options].map((c) => {
              const col = c ? conceptStyle(c).color : '#3B2F5C';
              return (
                <button key={c || 'all'} aria-pressed={concept === c} onClick={() => { setConcept(c); setPage(1); }}
                  className={`min-h-11 border-4 px-2 text-sm font-bold ${concept === c ? 'border-snow' : 'border-night'}`} style={{ background: col, color: inkOn(col) }}>
                  {c || t('dr.fit.all')}
                </button>
              );
            })}
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {slice(shopList).map((o) => (
              <div key={o.id} className="flex flex-col items-center gap-1 bg-night/60 p-2 text-center">
                <OutfitThumb o={o} />
                <div className="flex flex-wrap justify-center gap-1 text-xs">
                  <span className="px-1 font-bold" style={{ background: conceptStyle(o.concept).color, color: inkOn(conceptStyle(o.concept).color) }}>{o.concept}</span>
                  <span className="px-1 font-bold" style={{ background: RARITY_COLOR[o.rarity], color: inkOn(RARITY_COLOR[o.rarity]!) }}>{o.rarity}</span>
                </div>
                <div className="text-sm leading-tight">{o.name}</div>
                <div className="text-xs text-lilac">{o.usage} · {t('dr.bonus', { c: o.bonus.concept_points, l: o.bonus.look_points })}</div>
                <BuyBtn id={o.id} price={o.price} />
              </div>
            ))}
          </div>
        </>
      )}

      {tab === 'hair' && linePicker(['', 'girl', 'boy'])}
      {tab === 'hair' && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {slice(hairList).map((h) => (
            <div key={h.id} className="flex flex-col items-center gap-1 bg-night/60 p-2 text-center">
              <SpriteCanvas cacheKey={`shoph|${h.id}`} frames={() => [composeCharacter({ ...MANNEQUIN[hairForGirl(h.sprite.style) ? 'girl' : 'boy'], hairStyle: h.sprite.style, hairColor: h.sprite.color }, null, 'idle', 0)]} scale={2} />
              <div className="text-sm leading-tight">{h.style}</div>
              <div className="flex items-center gap-1 text-xs">{h.color.hex.split('/').map((c) => <span key={c} className="inline-block h-3 w-3 border border-night" style={{ background: c }} />)} {h.color.name}</div>
              <BuyBtn id={h.id} price={h.price} />
            </div>
          ))}
        </div>
      )}

      {(tab === 'makeup' || isAcc) && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {slice(mkList).map((m) => (
            <div key={m.id} className="flex flex-col items-center gap-1 bg-night/60 p-2 text-center">
              {isAcc ? (
                <SpriteCanvas cacheKey={`shopa|${m.id}`} frames={() => [composeCharacter({ ...MANNEQUIN.girl, makeup: makeupLayers([m.id]) }, null, 'idle', 0).cropLogical(0, 0, 24, 20)]} scale={3} />
              ) : (
                <PxIcon name="makeup" scale={3} />
              )}
              <div className="text-sm leading-tight">{isAcc ? m.style : `${m.type} · ${m.style}`}</div>
              <div className="text-xs text-lilac">{m.color_label}</div>
              <BuyBtn id={m.id} price={m.price} />
            </div>
          ))}
        </div>
      )}

      {tab !== 'gacha' && pages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button className="px-btn secondary" disabled={cur <= 1} onClick={() => setPage(cur - 1)} aria-label={t('shop.prev')}>◀</button>
          <span>{cur} / {pages}</span>
          <button className="px-btn secondary" disabled={cur >= pages} onClick={() => setPage(cur + 1)} aria-label={t('shop.next')}>▶</button>
        </div>
      )}
    </div>
  );
}

/** Kapsul pixel dua warna. */
function Capsule({ color, tier }: { color: string; tier: number }) {
  return (
    <span className="relative inline-flex h-7 w-14 overflow-hidden border-2 border-night" style={{ borderRadius: 999, boxShadow: tier === 3 ? `0 0 10px ${color}` : undefined }} aria-hidden>
      <span className="h-full w-1/2" style={{ background: color }} />
      <span className="h-full w-1/2 bg-snow" />
      <span className="absolute top-1 left-2 h-1.5 w-3 bg-white/70" />
    </span>
  );
}

const PILL_STATS: StatKey[] = ['vocal', 'dance', 'rap', 'stage', 'charisma', 'variety', 'acting', 'songwriting', 'producing', 'lang_ja', 'lang_en', 'lang_zh'];

/** Bar skill idol; saat pil diminum, bagian yang bertambah tumbuh beranimasi + label "+N". */
function SkillBars({ idol, before, gains }: { idol: Idol; before?: Partial<Record<StatKey, number>>; gains?: Partial<Record<StatKey, number>> }) {
  const { t } = useGameT();
  const [go, setGo] = useState(false);
  useEffect(() => {
    const a = window.setTimeout(() => setGo(true), 80);
    return () => window.clearTimeout(a);
  }, []);
  return (
    <ul className="grid grid-cols-1 gap-x-3 gap-y-1 sm:grid-cols-2" data-testid="pill-bars">
      {PILL_STATS.map((k) => {
        const now = idol.stats[k];
        const pot = idol.potential[k];
        const g = gains?.[k] ?? 0;
        const from = before?.[k] ?? now;
        const shown = g > 0 ? (go ? now : from) : now;
        return (
          <li key={k} className={`grid grid-cols-[6rem_1fr_6.5rem] items-center gap-2 text-sm ${g > 0 ? 'text-mint' : ''}`}>
            <span className="truncate">{t(`stat.${k}`)}</span>
            <span className="relative h-3 bg-night" aria-hidden>
              <span className="absolute inset-y-0 left-0 bg-violet" style={{ width: `${Math.min(100, from)}%` }} />
              <span className="absolute inset-y-0 left-0 bg-mint" style={{ width: `${Math.min(100, shown)}%`, opacity: g > 0 ? 1 : 0, transition: 'width 1.2s cubic-bezier(.2,.8,.2,1)', boxShadow: g > 0 ? '0 0 8px #5ED6A0' : undefined }} />
              <span className="absolute inset-y-0 left-0 bg-violet" style={{ width: `${Math.min(100, g > 0 ? from : now)}%` }} />
              <span className="absolute -top-0.5 h-4 w-0.5 bg-gold" style={{ left: `${Math.min(100, pot)}%` }} title={t('pill.potential')} />
            </span>
            <span className="text-right tabular-nums">
              {g > 0 && <b className="mr-1 inline-block text-xs text-mint" style={{ animation: 'px-rise 1.4s both' }}>+{g}</b>}
              {Math.round(shown)}/{Math.round(pot)}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** Toko pil: pilih idol/trainee lalu minum pil untuk menambah skill seketika (tanpa batas). */
function PillShop() {
  const { t, money } = useGameT();
  const s = useGame((x) => x.state)!;
  const dispatch = useGame((x) => x.dispatch);
  const roster = Object.values(s.idols).filter((i) => i.agency_id === s.player_agency_id && (i.status === 'trainee' || i.status === 'active'));
  const [idolId, setIdolId] = useState(roster[0]?.id ?? '');
  const [anim, setAnim] = useState<{ n: number; before: Partial<Record<StatKey, number>>; gains: Partial<Record<StatKey, number>> } | null>(null);
  const idol = s.idols[idolId];
  const cash = s.agencies[s.player_agency_id]!.money;
  if (!idol) return <p className="text-lilac">{t('tut.recruit')}</p>;
  const take = async (pillId: string) => {
    const before = { ...idol.stats };
    const ok = await dispatch({ type: 'use_pill', idol_id: idol.id, pill_id: pillId });
    const last = useGame.getState().state?.last_pill;
    if (ok && last?.idol_id === idol.id) setAnim((a) => ({ n: (a?.n ?? 0) + 1, before, gains: last.gains }));
  };
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm text-lilac">{t('pill.info2')}</p>
      <div className="flex gap-2 overflow-x-auto pb-1" role="radiogroup">
        {roster.map((i) => (
          <button key={i.id} role="radio" aria-checked={i.id === idolId} className={`flex shrink-0 items-center gap-1 border-4 p-1 ${i.id === idolId ? 'border-pink' : 'border-night'}`} onClick={() => { setIdolId(i.id); setAnim(null); }}>
            <Portrait app={i.appearance} outfit={outfitSprite(i)} scale={1} />
            <span className="flex flex-col text-left text-sm leading-tight">{idolTag(s, i)}<span className="text-xs text-lilac">{t('svi.skill')} {skillRank(i)}</span></span>
          </button>
        ))}
      </div>
      <Card>
        <div className="mb-2 flex items-center gap-2">
          <Portrait app={idol.appearance} outfit={outfitSprite(idol)} scale={2} />
          <div className="flex-1">
            <b className="block text-lg">{idolTag(s, idol)}</b>
            <span className="text-sm text-lilac">{t('pill.progress')}</span>
          </div>
          {anim && <span key={anim.n} className="bg-mint px-2 py-1 text-sm font-bold text-[#1b1429]" style={{ animation: 'px-pop .4s both' }} data-testid="pill-result">{Object.entries(anim.gains).map(([k, v]) => `+${v} ${t(`stat.${k}`)}`).join(' · ') || t('pill.maxed')}</span>}
        </div>
        <SkillBars key={`${idol.id}|${anim?.n ?? 0}`} idol={idol} before={anim?.before} gains={anim?.gains} />
      </Card>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        {[...pills()].sort((a, b) => a.price - b.price).map((p) => {
          const maxed = (Object.keys(p.stats) as StatKey[]).every((k) => idol.stats[k] >= idol.potential[k]);
          return (
            <div key={p.id} className="flex flex-col items-center gap-1 bg-night/60 p-2 text-center" style={{ borderTop: `4px solid ${p.color}` }}>
              <Capsule color={p.color} tier={p.tier} />
              <b className="text-sm leading-tight">{t(`pill.${p.id}`)}</b>
              <div className="flex flex-wrap justify-center gap-1 text-xs">
                {Object.entries(p.stats).map(([k, v]) => <span key={k} className="bg-mint px-1 font-bold text-[#1b1429]">+{v} {t(`stat.${k}`)}</span>)}
              </div>
              <span className="text-xs text-lilac">{'★'.repeat(p.tier)}</span>
              <button className="px-btn secondary w-full" data-testid={`pill-${p.id}`} disabled={maxed || cash < p.price} onClick={() => void take(p.id)}>
                {maxed ? t('pill.maxed') : `${t('pill.use')} · ${money(p.price)}`}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Merchandise per grup: pilih barang yang dijual (slot naik dengan level gedung), lihat perkiraan & penjualan minggu lalu. */
function MerchShop() {
  const { t, money, num } = useGameT();
  const s = useGame((x) => x.state)!;
  const dispatch = useGame((x) => x.dispatch);
  const groups = Object.values(s.groups).filter((g) => g.agency_id === s.player_agency_id && g.status === 'active');
  const [gid, setGid] = useState(groups[0]?.id ?? '');
  const g = s.groups[gid] ?? groups[0];
  if (!g) return <p className="text-lilac">{t('collab.needActive')}</p>;
  const lines = merchLinesOf(s, g.id);
  const slots = merchSlots(s);
  const toggle = (id: string) => dispatch({ type: 'set_merch', group_id: g.id, items: lines.includes(id) ? lines.filter((x) => x !== id) : [...lines, id] });
  const last = (s.merch_last ?? []).filter((x) => x.group_id === g.id);
  const weekProfit = lines.reduce((n, id) => { const m = merchItems().find((x) => x.id === id)!; return n + merchUnits(s, g.id, id) * (m.price - m.cost); }, 0);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2 overflow-x-auto pb-1">
        {groups.map((x) => (
          <button key={x.id} aria-pressed={x.id === g.id} className={`flex min-h-11 shrink-0 items-center border-4 px-2 ${x.id === g.id ? 'border-gold bg-violet' : 'border-night bg-night/70'}`} onClick={() => setGid(x.id)}>
            <Logo name={x.name} color={x.official_colors[0]!} style={x.logo_style} scale={1} />
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <Tag tone="gold">{t('merch.slots', { n: lines.length, max: slots })}</Tag>
        <Tag tone="mint">{t('merch.est', { m: money(weekProfit) })}</Tag>
        <span className="text-lilac">{t('merch.info')}</span>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4" data-testid="merch-grid">
        {merchItems().map((m) => {
          const on = lines.includes(m.id);
          const u = merchUnits(s, g.id, m.id);
          return (
            <button key={m.id} aria-pressed={on} disabled={!on && lines.length >= slots} onClick={() => toggle(m.id)} data-testid={`merch-${m.id}`}
              className={`flex flex-col items-center gap-1 border-4 p-2 text-center disabled:opacity-50 ${on ? 'border-gold bg-violet' : 'border-night bg-night/60'}`}>
              <span className="flex h-12 w-12 items-center justify-center border-2 border-night" style={{ background: g.official_colors[0] }}>
                {m.id === 'lightstick_official' ? <GroupStick g={g} scale={1} /> : <PxIcon name={m.icon} scale={2} />}
              </span>
              <b className="text-sm leading-tight">{t(`merch.${m.id}`)}</b>
              <span className="text-xs text-lilac">{money(m.price)} · {t('merch.margin', { m: money(m.price - m.cost) })}</span>
              <span className="text-xs text-mint">{t('merch.units', { n: num(u) })}</span>
              {on && <span className="bg-gold px-1 text-xs font-bold text-[#1b1429]">✓ {t('merch.selling')}</span>}
            </button>
          );
        })}
      </div>
      {last.length > 0 && (
        <Card>
          <h3 className="mb-1 font-bold text-gold">{t('merch.lastWeek')}</h3>
          <ul className="flex flex-col gap-1 text-sm">
            {last.map((x) => <li key={x.item} className="flex justify-between bg-night/60 px-2 py-1"><span>{t(`merch.${x.item}`)} · {num(x.units)} pcs</span><b className="text-mint">+{money(x.profit)}</b></li>)}
          </ul>
        </Card>
      )}
    </div>
  );
}
