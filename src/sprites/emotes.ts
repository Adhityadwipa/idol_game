// 10 emote bubble 8×8 (VISUAL_SPEC §3.3), tampil di atas kepala.
import type { SpriteTemplate } from './template';

const E = (id: string, primary: string, rows: string[]): { template: SpriteTemplate; primary: string } => ({
  template: { id: `emote-${id}`, w: 8, h: 8, anchor: [4, 7], frames: [rows], kind: 'ui' },
  primary,
});

export const EMOTES = {
  heart: E('heart', '#FF3E7F', ['........', '.oo.oo..', 'ohpopPo.', 'opppppo.', '.opppo..', '..opo...', '...o....', '........']),
  sweat: E('sweat', '#4FA3FF', ['...o....', '..opo...', '.ohpo...', '.oppPo..', 'ohppPPo.', 'opppPPo.', '.oPPPo..', '..ooo...']),
  anger: E('anger', '#E0475B', ['.op..po.', 'opp..ppo', 'pp....pp', '........', '........', 'pp....pp', 'opp..ppo', '.op..po.']),
  zzz: E('zzz', '#B39DDB', ['pppp....', '..p.....', '.p......', 'pppp....', '....ppp.', '.....p..', '....ppp.', '........']),
  music: E('music', '#FFC857', ['...oooo.', '...pppp.', '...p..p.', '...p..p.', '.ooo.oo.', 'oppp.pp.', '.pp.....', '........']),
  star: E('star', '#FFC857', ['...o....', '..ohp...', '..oppo..', 'oppppppo', '.oppPpo.', '..oPPo..', '.opo.po.', '.oo..oo.']),
  exclaim: E('exclaim', '#FF8C42', ['..ooo...', '..ohpo..', '..oppo..', '..oppo..', '..oPo...', '..ooo...', '..opo...', '..ooo...']),
  question: E('question', '#5ED6A0', ['.oooo...', 'ohpppo..', 'oo..po..', '...opo..', '..opo...', '..ooo...', '..opo...', '..ooo...']),
  lightning: E('lightning', '#FFC857', ['....oo..', '...opo..', '..opo...', '.ohpppo.', '..oppo..', '..opo...', '.opo....', '.oo.....']),
  raincloud: E('raincloud', '#7A5FA3', ['..oooo..', '.ohpppo.', 'ohpppppo', 'oPPPPPPo', '.oooooo.', '.s..s...', '...s..s.', '.s......']),
} as const;

export type EmoteId = keyof typeof EMOTES;
export const EMOTE_IDS = Object.keys(EMOTES) as EmoteId[];
