'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { GameState, Group, Idol } from '@/engine';
import { isAdult, outfitPieces, shopAccessories, stylePoints, type Look } from '@/engine/atelier';
import { FLAVOR_BG } from '@/ui/game/conceptStyle';
import { FEMALE_STYLES, groupFans, MALE_STYLES } from '@/engine/idol';
import { members } from '@/engine/group';
import { outfitSprite } from '@/engine/style';
import { useGame } from '@/game/store';
import { crowdStick } from '@/scenes/performance';
import { ATELIER, BACK_ADDONS, composeStick, DEFAULT_STICK, FINISHES, finishColor, FLAVORS, flavorOf, HEAD_ADDONS, SEXY, STICK, STICK_COMBOS, stickLight, type StickDesign, type StickPart } from '@/sprites/atelier';
import { EYE_COLORS, EYE_SHAPE_IDS, SKIN_TONES } from '@/sprites/body/head';
import type { PixelBuffer } from '@/sprites/buffer';
import { composeCharacter, practiceOutfit, type Appearance } from '@/sprites/character';
import { ACCESSORY_IDS } from '@/sprites/clothing/accessories';
import { BOTTOM_IDS } from '@/sprites/clothing/bottoms';
import { SHOE_IDS } from '@/sprites/clothing/shoes';
import { TOP_IDS } from '@/sprites/clothing/tops';
import { MAKEUP_COLORS } from '@/sprites/makeup';
import { SpriteCanvas } from '@/ui/SpriteCanvas';
import { useSettings } from '@/ui/settings';
import { IdolSprite, PxIcon, useGameT } from '@/ui/game/kit';
import { PerformanceView } from '@/ui/game/PerformanceView';

type Outfit = NonNullable<Look['outfit']>;
type Draft = Look & { outfit: Outfit };
interface Fandom { name: string; colors: string[]; stick: StickDesign }
interface State { looks: Record<string, Draft>; fandom: Fandom }
type Tab = 'wear' | 'face' | 'stick' | 'fandom';

const TABS: { id: Tab; icon: string }[] = [{ id: 'wear', icon: 'outfit' }, { id: 'face', icon: 'makeup' }, { id: 'stick', icon: 'lightstick' }, { id: 'fandom', icon: 'heart' }];
const WEAR = ['hair', 'head', 'top', 'bottom', 'shoes', 'acc', 'back', 'motif'] as const;
const FACE = ['skin', 'eyes', 'iris', 'lip', 'cheek', 'eyem', 'brow', 'special'] as const;
const PARTS = Object.keys(STICK) as StickPart[];
type Wear = (typeof WEAR)[number];
type MakeKey = keyof typeof ATELIER.makeup;
const PALETTE = Object.values(MAKEUP_COLORS);
const pick = <T,>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)]!;
const has = (id: string, words: string[]) => words.some((w) => id.includes(w));

const draftOf = (i: Idol): Draft => {
  const a = i.appearance;
  return {
    skin: a.skin, eyeShape: a.eyeShape, eyeColor: a.eyeColor, hairStyle: a.hairStyle, hairColor: a.hairColor,
    makeup: a.makeup ?? [], head: a.headAddon ?? null, back: a.backAddon ?? null, outfit: outfitSprite(i, 'stage') ?? practiceOutfit(a),
  };
};
const appOf = (i: Idol, { head, back, outfit: _outfit, ...face }: Draft): Appearance => ({ ...i.appearance, ...face, headAddon: head ?? undefined, backAddon: back ?? undefined });
const fandomOf = (g?: Group): Fandom => ({ name: g?.fandom_name ?? '', colors: [0, 1, 2].map((k) => g?.official_colors[k] ?? ['#ff4f93', '#f7f4ee', '#ffc94a'][k]!), stick: g?.stick ?? DEFAULT_STICK });
const accsOf = (o: Outfit) => [o.accessory, ...(o.extra ?? [])].filter((x) => x !== 'none');
const withAccs = (o: Outfit, list: string[]): Outfit => ({ ...o, accessory: list[0] ?? 'none', extra: list.slice(1) });
/** Potong bagian yang sedang dipilih; koordinat bingkai 24×32. */
const cut = (b: PixelBuffer, x: number, y: number, w: number, h: number) => b.crop(x + b.pad[0], y + b.pad[1], w, h);
const CUT: Record<Wear, [number, number, number, number]> = { hair: [-2, -4, 28, 24], head: [-4, -11, 32, 28], top: [2, 14, 20, 14], bottom: [2, 16, 20, 16], shoes: [2, 22, 20, 10], acc: [-1, -3, 26, 35], back: [-9, -8, 42, 40], motif: [2, 14, 20, 14] };

function Chips<T extends string>({ items, value, onPick, label, count }: { items: readonly T[]; value: T; onPick: (v: T) => void; label: (v: T) => string; count?: (v: T) => number }) {
  return (
    <div className="flex gap-1.5 overflow-x-auto p-1">
      {items.map((k) => (
        <button key={k} aria-pressed={k === value} onClick={() => onPick(k)} data-testid={`atl-${k}`} className={`flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg px-3 font-bold ${k === value ? 'bg-gold text-[#1b1429]' : 'bg-violet/70'}`}>
          {label(k)}
          {count && <span className="rounded bg-night px-1.5 text-sm text-mist">{count(k)}</span>}
        </button>
      ))}
    </div>
  );
}

function Swatches({ colors, value, onPick, free = true }: { colors: string[]; value?: string; onPick: (c: string) => void; free?: boolean }) {
  const { t } = useGameT();
  return (
    <div className="flex gap-1.5 overflow-x-auto p-1.5">
      {free && (
        <label className="relative h-11 w-11 shrink-0 overflow-hidden rounded-lg" style={{ background: 'conic-gradient(red,yellow,lime,cyan,blue,magenta,red)' }}>
          <input type="color" className="absolute inset-0 h-full w-full cursor-pointer opacity-0" value={value?.slice(0, 7) ?? '#ff4f93'} onChange={(e) => onPick(e.target.value)} aria-label={t('atl.anyColor')} />
        </label>
      )}
      {colors.map((c) => {
        const [a, b] = c.split('/');
        return <button key={c} aria-label={c} aria-pressed={c === value} onClick={() => onPick(c)} className={`h-11 w-11 shrink-0 rounded-lg border-2 border-black/25 ${c === value ? 'outline outline-4 outline-pink' : ''}`} style={{ background: b ? `linear-gradient(${a} 50%,${b} 50%)` : a }} />;
      })}
    </div>
  );
}

function Tile({ on, onClick, label, flavor, children }: { on: boolean; onClick: () => void; label: string; flavor?: number | null; children: React.ReactNode }) {
  const { t } = useGameT();
  return (
    <button aria-pressed={on} aria-label={label} title={label} onClick={onClick} data-testid="atl-item" className={`flex min-h-24 scroll-mt-64 flex-col items-center justify-center overflow-hidden rounded-lg bg-[#fff8ee] text-[#1b1429] ${on ? 'outline outline-4 outline-pink' : ''}`}>
      <span className="flex min-h-[4.5rem] flex-1 items-center justify-center">{children}</span>
      {flavor != null && <b className="w-full text-center text-sm leading-5 text-white" style={{ background: FLAVOR_BG[flavor] }}>{t(`look.${FLAVORS[flavor]}`)}</b>}
    </button>
  );
}

/** Lightstick besar yang menyala sesuai efek cahayanya. */
function LiveStick({ stick, colors, scale }: { stick: StickDesign; colors: string[]; scale: number }) {
  const reduce = useSettings((s) => s.reduceMotion);
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    const paint = () => {
      const l = reduce ? { on: 1, colors } : stickLight(stick, colors, performance.now() / 1000);
      const b = composeStick(stick, l.colors, l.on);
      ctx.putImageData(new ImageData(b.toBytes() as Uint8ClampedArray<ArrayBuffer>, b.w, b.h), 0, 0);
    };
    paint();
    if (reduce) return;
    const id = window.setInterval(paint, 120);
    return () => window.clearInterval(id);
  }, [stick, colors, reduce]);
  return <canvas ref={ref} width={46} height={78} className="pixelated" style={{ width: 46 * scale, height: 78 * scale }} aria-hidden />;
}

export default function AtelierPage() {
  const { t } = useGameT();
  const s = useGame((x) => x.state)!;
  const groups = Object.values(s.groups).filter((g) => g.agency_id === s.player_agency_id && g.status !== 'disbanded' && g.type !== 'unit');
  const pool = Object.values(s.idols).filter((i) => i.agency_id === s.player_agency_id && (i.status === 'trainee' || i.status === 'active' || i.status === 'hiatus') && !groups.some((g) => g.member_ids.includes(i.id)));
  const [gid, setGid] = useState(groups[0]?.id ?? '');
  const g = groups.find((x) => x.id === gid);
  const cast = g ? members(s, g).filter((i) => i.agency_id === s.player_agency_id) : pool;
  return (
    <div className="flex flex-col gap-2">
      <h1 className="sr-only">{t('nav.atelier')}</h1>
      {(groups.length > 1 || (groups.length > 0 && pool.length > 0)) && (
        <Chips items={[...groups.map((x) => x.id), ...(pool.length ? [''] : [])]} value={gid} onPick={setGid} label={(id) => s.groups[id]?.name ?? t('atl.trainees')} />
      )}
      {cast.length ? <Studio key={gid} s={s} g={g} cast={cast} /> : <p className="text-lilac">{t('atl.empty')}</p>}
    </div>
  );
}

function Studio({ s, g, cast }: { s: GameState; g?: Group; cast: Idol[] }) {
  const { t, num } = useGameT();
  const dispatch = useGame((x) => x.dispatch);
  const [d, setD] = useState<State>(() => ({ looks: Object.fromEntries(cast.map((i) => [i.id, draftOf(i)])), fandom: fandomOf(g) }));
  const [past, setPast] = useState<State[]>([]);
  // yang sudah disimpan; pembanding untuk tombol Simpan
  const [saved, setSaved] = useState(d);
  const [sel, setSel] = useState(cast[0]!.id);
  const [tab, setTab] = useState<Tab>('wear');
  const [wear, setWear] = useState<Wear>('hair');
  const [face, setFace] = useState<(typeof FACE)[number]>('skin');
  const [part, setPart] = useState<StickPart>('emblem');
  const [slot, setSlot] = useState(0);
  const idol = cast.find((i) => i.id === sel) ?? cast[0]!;
  const look = d.looks[idol.id]!;
  const fem = idol.appearance.feminine;
  const adult = isAdult(idol);
  const change = (next: State) => { setPast((p) => [...p.slice(-30), d]); setD(next); };
  const setLook = (x: Partial<Draft>) => change({ ...d, looks: { ...d.looks, [idol.id]: { ...look, ...x } } });
  const setOutfit = (x: Partial<Outfit>) => setLook({ outfit: { ...look.outfit, ...x } });
  const setFandom = (x: Partial<Fandom>) => change({ ...d, fandom: { ...d.fandom, ...x } });
  const setStick = (x: Partial<StickDesign>) => setFandom({ stick: { ...d.fandom.stick, ...x } });
  const setColor = (c: string) => setFandom({ colors: d.fandom.colors.map((o, k) => (k === slot ? c : o)) });
  const dirty = JSON.stringify(d) !== JSON.stringify(saved);

  const lists: Record<Wear, (string | null)[]> = useMemo(() => {
    // potongan Sexy hanya ditawarkan untuk member dewasa
    const ok = (x: string) => adult || flavorOf(x) !== SEXY;
    return {
    hair: fem ? FEMALE_STYLES : MALE_STYLES,
    head: [null, ...HEAD_ADDONS],
    top: TOP_IDS.filter(ok).filter((x) => fem || !has(x, ATELIER.boy_skip.top)),
    bottom: BOTTOM_IDS.filter(ok).filter((x) => fem || !has(x, ATELIER.boy_skip.bottom)),
    shoes: SHOE_IDS.filter(ok), acc: ACCESSORY_IDS.filter(ok), back: [null, ...BACK_ADDONS], motif: ATELIER.motifs,
    };
  }, [fem, adult]);
  const accs = accsOf(look.outfit);
  const motifOf = (id: string) => ({ motif: id, motif_render: id === 'minimal' ? ('trim' as const) : ('pattern' as const) });
  /** Hasil bila potongan `id` dipakai. */
  const wearing = (id: string | null): Partial<Draft> => {
    const o = look.outfit;
    switch (wear) {
      case 'hair': return { hairStyle: id! };
      case 'head': return { head: id ? { id, color: look.head?.color ?? o.primary } : null };
      case 'back': return { back: id ? { id, color: look.back?.color ?? o.primary } : null };
      case 'acc': return { outfit: withAccs(o, accs.includes(id!) ? accs.filter((x) => x !== id) : [...accs, id!].slice(-4)) };
      case 'motif': return { outfit: { ...o, ...motifOf(id!) } };
      default: return { outfit: { ...o, [wear]: id! } };
    }
  };
  const isOn = (id: string | null) => {
    const o = look.outfit;
    if (wear === 'hair') return look.hairStyle === id;
    if (wear === 'head' || wear === 'back') return (look[wear]?.id ?? null) === id;
    if (wear === 'acc') return accs.includes(id!);
    return o[wear] === id;
  };
  const colorNow = wear === 'hair' ? look.hairColor : wear === 'head' || wear === 'back' ? look[wear]?.color : wear === 'acc' ? look.outfit.acc_color ?? look.outfit.secondary : wear === 'bottom' ? look.outfit.secondary : look.outfit.primary;
  const setWearColor = (c: string) => {
    if (wear === 'hair') setLook({ hairColor: c });
    else if (wear === 'head' || wear === 'back') { if (look[wear]) setLook({ [wear]: { ...look[wear], color: c } }); }
    else setOutfit(wear === 'acc' ? { acc_color: c } : wear === 'bottom' ? { secondary: c } : { primary: c });
  };
  /** Gambar kecil: rambut pendek supaya baju dan sayap tidak tertutup. */
  const thumb = (id: string | null) => {
    const n = { ...look, ...wearing(id) };
    if (wear === 'acc') n.outfit = withAccs(look.outfit, [id!]);
    if (wear === 'hair') n.head = null;
    if (wear !== 'back') n.back = null;
    if (!['hair', 'head'].includes(wear)) { n.hairStyle = fem ? 'pixie' : 'crew-cut'; n.head = null; }
    const key = JSON.stringify([wear, n, fem]);
    const [x, y, w, h] = CUT[wear];
    return <SpriteCanvas cacheKey={`atl|${key}`} frames={() => [cut(composeCharacter({ ...appOf(idol, n), height: 1 }, n.outfit, 'idle', 0), x, y, w, h)]} scale={Math.min(3.4, 74 / w, 74 / h)} />;
  };
  const faceThumb = (x: Partial<Draft>) => {
    const n = { ...look, ...x, head: null, back: null };
    return <SpriteCanvas cacheKey={`atf|${JSON.stringify([n, fem])}`} frames={() => [cut(composeCharacter({ ...appOf(idol, n), height: 1 }, n.outfit, 'idle', 0), 2, -1, 20, 20)]} scale={3.6} />;
  };
  const mk = face as MakeKey;
  const layerOf = (k: MakeKey) => look.makeup.find((m) => (ATELIER.makeup[k] as string[]).includes(m.overlay));
  const setLayer = (k: MakeKey, overlay: string | null, color?: string): Look['makeup'] => {
    const rest = look.makeup.filter((m) => !(ATELIER.makeup[k] as string[]).includes(m.overlay));
    return overlay ? [...rest, { overlay, color: color ?? layerOf(k)?.color ?? MAKEUP_COLORS[k === 'cheek' ? 'Peach' : 'Cherry']! }] : rest;
  };

  const random = () => {
    if (tab === 'wear') {
      const maybe = (l: (string | null)[], p: number) => { const id = Math.random() < p ? pick(l) : null; return id ? { id, color: pick(ATELIER.colors) } : null; };
      setLook({
        hairStyle: pick(lists.hair)!, hairColor: pick(ATELIER.hair_colors), head: maybe(lists.head, 0.6), back: maybe(lists.back, 0.4),
        outfit: { ...look.outfit, top: pick(lists.top)!, bottom: pick(lists.bottom)!, shoes: pick(lists.shoes)!, accessory: pick(lists.acc)!, extra: [], primary: pick(ATELIER.colors), secondary: pick(ATELIER.colors), acc_color: pick(ATELIER.colors), ...motifOf(pick(ATELIER.motifs)) },
      });
    } else if (tab === 'face') setLook({ eyeShape: pick(EYE_SHAPE_IDS), eyeColor: Math.floor(Math.random() * EYE_COLORS.length), makeup: [...Object.values(ATELIER.makeup).flatMap((l) => (Math.random() < 0.6 ? [{ overlay: pick(l), color: pick(PALETTE) }] : [])), ...shopAccessories(look.makeup)] });
    else if (tab === 'stick') setStick(Object.fromEntries(PARTS.map((k) => [k, pick(STICK[k])])));
    else setFandom({ colors: [...pick(ATELIER.palettes)] });
  };
  const same = () => change({
    ...d,
    looks: Object.fromEntries(cast.map((i) => {
      const o = d.looks[i.id]!;
      if (tab === 'face') return [i.id, { ...o, makeup: [...look.makeup.filter((m) => !shopAccessories([m]).length), ...shopAccessories(o.makeup)] }];
      const sexy = !isAdult(i) && outfitPieces(look.outfit).some((x) => flavorOf(x) === SEXY);
      return i.appearance.feminine === fem && !sexy ? [i.id, { ...o, outfit: look.outfit, head: look.head, back: look.back }] : [i.id, o];
    })),
  });
  const save = async () => {
    const looks = cast.filter((i) => JSON.stringify(d.looks[i.id]) !== JSON.stringify(saved.looks[i.id])).map((i) => {
      const l = d.looks[i.id]!;
      // baju tidak disentuh → kostum toko tetap terpasang
      return { idol_id: i.id, look: { ...l, outfit: JSON.stringify(l.outfit) === JSON.stringify(saved.looks[i.id]!.outfit) ? null : l.outfit } };
    });
    if (looks.length && !(await dispatch({ type: 'save_looks', looks }))) return;
    if (g && JSON.stringify(d.fandom) !== JSON.stringify(saved.fandom) && !(await dispatch({ type: 'update_group', group_id: g.id, fandom_name: d.fandom.name.trim() || g.fandom_name, colors: d.fandom.colors, stick: d.fandom.stick }))) return;
    setSaved(d);
    useGame.getState().toast({ key: 'atl.saved', tone: 'good' });
  };

  const flavors = stylePoints(appOf(idol, look), look.outfit, adult);
  const rival = useMemo(() => {
    const rgb = (h: string) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16));
    const me = rgb(d.fandom.colors[0]!);
    return Object.values(s.groups).filter((x) => x.agency_id !== s.player_agency_id && x.status === 'active' && x.official_colors[0]).sort((a, b) => groupFans(b) - groupFans(a)).slice(0, 30)
      .find((x) => Math.hypot(...rgb(x.official_colors[0]!).map((v, k) => v - me[k]!)) < 45);
  }, [d.fandom.colors, s.groups, s.player_agency_id]);
  const { stick, colors } = d.fandom;
  const shown = colors.map((c) => finishColor(c, stick.finish));

  const colorSlots = (
    <div className="grid grid-cols-3 gap-2">
      {['main', 'second', 'accent'].map((k, n) => (
        <button key={k} aria-pressed={slot === n} onClick={() => setSlot(n)} className={`min-h-14 rounded-lg font-bold text-white ${slot === n ? 'outline outline-4 outline-gold' : ''}`} style={{ background: shown[n], textShadow: '0 0 3px #000, 0 1px 2px #000' }}>{t(`atl.color.${k}`)}</button>
      ))}
    </div>
  );
  const grid = 'grid grid-cols-4 gap-2 p-1 sm:grid-cols-6 lg:grid-cols-8';

  return (
    <div className="flex flex-col gap-2">
      <div className="grid gap-1" role="tablist" style={{ gridTemplateColumns: `repeat(${g ? 4 : 2}, minmax(0, 1fr))` }}>
        {TABS.filter((x) => g || x.id === 'wear' || x.id === 'face').map((x) => (
          <button key={x.id} role="tab" aria-selected={tab === x.id} onClick={() => setTab(x.id)} data-testid={`atl-tab-${x.id}`} className={`flex min-h-12 flex-col items-center justify-center rounded-t-lg text-sm font-bold ${tab === x.id ? 'bg-gold text-[#1b1429]' : 'bg-violet/60'}`}><PxIcon name={x.icon} />{t(`atl.tab.${x.id}`)}</button>
        ))}
      </div>
      <div className="sticky top-0 z-10 overflow-hidden rounded-lg border-2 border-night" data-testid="atl-stage">
        {tab === 'wear' || tab === 'face' ? (
          <div className="px-mirror flex h-40 items-end overflow-x-auto pb-1.5">
            <div className="mx-auto flex items-end px-2">
              {cast.map((i) => (
                <button key={i.id} aria-pressed={i.id === idol.id} aria-label={i.stage_name} onClick={() => setSel(i.id)} data-testid="atl-member" className={`relative flex shrink-0 flex-col items-center ${i.id === idol.id ? 'z-[1]' : 'opacity-90'}`}>
                  <IdolSprite app={appOf(i, d.looks[i.id]!)} outfit={d.looks[i.id]!.outfit} anim={i.id === idol.id ? 'wave' : 'idle'} scale={i.id === idol.id ? 3 : 2.1} />
                  <span className={`max-w-20 truncate rounded px-1.5 text-sm font-bold ${i.id === idol.id ? 'bg-gold text-[#1b1429]' : 'bg-night/80'}`}>{i.stage_name}</span>
                </button>
              ))}
            </div>
          </div>
        ) : tab === 'stick' ? (
          <div className="flex h-40 items-center justify-center" style={{ background: `radial-gradient(circle, ${shown[0]}66, #1a1140 65%) #1a1140` }}><LiveStick stick={stick} colors={colors} scale={2} /></div>
        ) : (
          <div className="relative">
            <PerformanceView key={JSON.stringify([stick, colors])} options={{ backdrop: 'concert', anim: 'dance-2', crowd: 1, accent: shown[0], members: cast.slice(0, 9).map((i) => ({ id: i.id, app: appOf(i, d.looks[i.id]!), outfit: d.looks[i.id]!.outfit })), lightstick: crowdStick({ lightstick: g?.lightstick ?? 'star', official_colors: colors, stick }) }} className="h-40 w-full" />
            <b className="absolute top-2 left-1/2 max-w-[90%] -translate-x-1/2 truncate rounded bg-night/80 px-3 py-1 text-lg" style={{ color: shown[0] }}>{d.fandom.name || g?.fandom_name}</b>
          </div>
        )}
        {tab === 'wear' && (
          <div className="grid grid-cols-4 text-center text-sm font-bold text-white" data-testid="atl-points">{flavors.map((n, k) => <span key={k} className="py-0.5" style={{ background: FLAVOR_BG[k] }}>{t(`look.${FLAVORS[k]}`)} {n}</span>)}</div>
        )}
        <div className="grid grid-cols-4 gap-1 bg-night p-1.5">
          <button className="px-btn secondary !px-1" onClick={random} data-testid="atl-random">{t('atl.random')}</button>
          <button className="px-btn secondary !px-1" disabled={!past.length} onClick={() => { setD(past.at(-1)!); setPast((p) => p.slice(0, -1)); }} data-testid="atl-undo">{t('atl.undo')}</button>
          <button className="px-btn secondary !px-1" disabled={cast.length < 2 || tab === 'stick' || tab === 'fandom'} onClick={same} data-testid="atl-same">{t('atl.same')}</button>
          <button className="px-btn !px-1" disabled={!dirty} onClick={save} data-testid="atl-save">{t('atl.save')}</button>
        </div>
      </div>

      {tab === 'wear' && (
        <>
          <Chips items={WEAR} value={wear} onPick={setWear} label={(k) => t(`atl.wear.${k}`)} count={(k) => lists[k].filter(Boolean).length} />
          {wear !== 'shoes' && <Swatches colors={wear === 'hair' ? ATELIER.hair_colors : ATELIER.colors} value={colorNow} onPick={setWearColor} />}
          <p className="text-sm text-lilac">{t(wear === 'acc' ? 'atl.accHint' : wear === 'shoes' ? 'atl.shoeHint' : 'atl.lookHint')}</p>
          <div className={grid}>{lists[wear].map((id, n) => <Tile key={id ?? '-'} on={isOn(id)} onClick={() => setLook(wearing(id))} label={id ? t('atl.item', { cat: t(`atl.wear.${wear}`), n: lists[wear][0] === null ? n : n + 1 }) : t('atl.none')} flavor={id ? flavorOf(id) : null}>{id ? thumb(id) : t('atl.none')}</Tile>)}</div>
        </>
      )}
      {tab === 'face' && (
        <>
          <Chips items={FACE} value={face} onPick={setFace} label={(k) => t(`atl.face.${k}`)} />
          {mk in ATELIER.makeup && mk !== 'brow' && layerOf(mk) && <Swatches free={false} colors={PALETTE} value={layerOf(mk)!.color} onPick={(c) => setLook({ makeup: setLayer(mk, layerOf(mk)!.overlay, c) })} />}
          <div className={grid}>
            {face === 'skin' && SKIN_TONES.map((_, n) => <Tile key={n} on={look.skin === n} onClick={() => setLook({ skin: n })} label={t('atl.item', { cat: t('atl.face.skin'), n: n + 1 })}>{faceThumb({ skin: n })}</Tile>)}
            {face === 'eyes' && EYE_SHAPE_IDS.map((x, n) => <Tile key={x} on={look.eyeShape === x} onClick={() => setLook({ eyeShape: x })} label={t('atl.item', { cat: t('atl.face.eyes'), n: n + 1 })}>{faceThumb({ eyeShape: x })}</Tile>)}
            {face === 'iris' && EYE_COLORS.map((_, n) => <Tile key={n} on={look.eyeColor === n} onClick={() => setLook({ eyeColor: n })} label={t('atl.item', { cat: t('atl.face.iris'), n: n + 1 })}>{faceThumb({ eyeColor: n })}</Tile>)}
            {mk in ATELIER.makeup && [null, ...ATELIER.makeup[mk]].map((x, n) => <Tile key={x ?? '-'} on={(layerOf(mk)?.overlay ?? null) === x} onClick={() => setLook({ makeup: setLayer(mk, x) })} label={x ? t('atl.item', { cat: t(`atl.face.${face}`), n }) : t('atl.none')}>{faceThumb({ makeup: setLayer(mk, x) })}</Tile>)}
          </div>
        </>
      )}
      {tab === 'stick' && (
        <>
          <Chips items={PARTS} value={part} onPick={setPart} label={(k) => t(`atl.stick.${k}`)} count={(k) => STICK[k].length} />
          <p className="text-sm text-lilac">{t('atl.combos', { n: num(STICK_COMBOS) })}</p>
          {part === 'fx' ? (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{STICK.fx.map((x) => <button key={x} aria-pressed={stick.fx === x} onClick={() => setStick({ fx: x })} className={`flex min-h-14 items-center gap-2 rounded-lg px-2 font-bold ${stick.fx === x ? 'bg-gold text-[#1b1429]' : 'bg-violet/60'}`}><LiveStick stick={{ ...stick, fx: x }} colors={colors} scale={0.6} />{t(`atl.fx.${x}`)}</button>)}</div>
          ) : (
            <div className={grid}>{STICK[part].map((x, n) => {
              const [cx, cy, w, h] = part === 'emblem' || part === 'dome' ? [4, 0, 38, 38] : part === 'deco' ? [3, 0, 40, 66] : [11, 36, 24, 42];
              const v = { ...stick, [part]: x };
              return <Tile key={x} on={stick[part] === x} onClick={() => setStick({ [part]: x })} label={t('atl.item', { cat: t(`atl.stick.${part}`), n: n + 1 })}><SpriteCanvas cacheKey={`ats|${JSON.stringify([part, v, colors])}`} frames={() => [composeStick(v, colors, 0.8).crop(cx!, cy!, w!, h!)]} scale={76 / Math.max(w!, h!)} /></Tile>;
            })}</div>
          )}
          <h2 className="font-bold text-gold">{t('atl.stickColor')}</h2>
          {colorSlots}
          <Swatches colors={ATELIER.colors} value={colors[slot]} onPick={setColor} />
        </>
      )}
      {tab === 'fandom' && g && (
        <>
          <label className="flex flex-col gap-1 font-bold">{t('atl.fandomName')}<input id="atl-fandom" className="px-input" maxLength={24} value={d.fandom.name} onChange={(e) => setFandom({ name: e.target.value })} /></label>
          <h2 className="font-bold text-gold">{t('atl.official')}</h2>
          {colorSlots}
          <Swatches colors={ATELIER.colors} value={colors[slot]} onPick={setColor} />
          <p className={`rounded-lg p-2 ${rival ? 'bg-gold/20 text-gold' : 'bg-night/60 text-mint'}`}>{rival ? t('atl.rival', { fandom: rival.fandom_name, group: rival.name }) : t('atl.unique')}</p>
          <h2 className="font-bold text-gold">{t('atl.finish')}</h2>
          <Chips items={FINISHES} value={stick.finish} onPick={(finish) => setStick({ finish })} label={(k) => t(`atl.fin.${k}`)} />
          <h2 className="font-bold text-gold">{t('atl.palettes')}</h2>
          <div className="grid grid-cols-4 gap-2">{ATELIER.palettes.map((p, n) => <button key={n} aria-label={t('atl.item', { cat: t('atl.palettes'), n: n + 1 })} aria-pressed={p.join() === colors.join()} onClick={() => setFandom({ colors: [...p] })} className={`flex h-12 overflow-hidden rounded-lg ${p.join() === colors.join() ? 'outline outline-4 outline-pink' : ''}`}>{p.map((c) => <span key={c} className="flex-1" style={{ background: c }} />)}</button>)}</div>
        </>
      )}
    </div>
  );
}
